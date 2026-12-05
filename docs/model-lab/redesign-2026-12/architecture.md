# K. A scalable, reusable experiment pipeline for the Model Lab (architecture advice, 2026-12-05)

Analyst K, read-only. Nothing was edited, committed or pushed in any repo. Nothing was created, edited or commented in Linear, Notion or GitHub.

Evidence base: the ten analyst reports (A–J), plus my own reading of the code at these HEADs: finance-backend `f7e5334`, finance-research-orchestrator `c89db1f`, finance-frontoffice `498eb39`, finance-infra `6d467b9`, and the ml-lab, strategy-lab, backtest, feature-store and data-ops checkouts as cloned. "Verified" below means I opened the file. "Per A–J" means I rely on an analyst.

Abbreviations: BE = finance-backend, ORCH = finance-research-orchestrator, ML = finance-ml-lab, SL = finance-strategy-lab, BT = finance-backtest, FS = finance-feature-store, DO = finance-data-ops, FO = finance-frontoffice, INFRA = finance-infra.

---

## 0. The answer in one page

**Why additions come one by one.** The engines are general. The layer that admits a run is not. "What can be configured" is written as code, by hand, in about ten places across four repos, and the translation from a user's choices to an engine job is written twice (backend and worker) and must match byte for byte. Every new option therefore needs matching hand edits in the backend, the orchestrator and an infra binding, released in a fixed order behind a flag. The experiment itself is modelled as a sentence with 28 settings, so a new kind of experiment (a new target type, a second model stage, a feature study) has no slot and becomes a new compiler, a new template and a new worker policy.

**The cure already exists in the codebase, for one corner.** The hyperparameter catalogue of 04/12 (B4.8) is one versioned JSON file, pinned by sha256 to the worker, read by the backend, the worker and the composer, with generic rules and no hyperparameter named in code. Its own docstring says "Label, rules, sizing and costs can later be sections of their own" (BE `app/model_lab_settings.py:16-18`). My recommendation is to finish that idea, not to invent a new one.

**Target shape, six parts.**
1. A **feature catalogue** (feature-store owns it) that states, per feature, what it is, how it is timed and what it may be used for.
2. One **capability catalogue**: every kind of run, target, model, validation scheme, rule, cost setting and limit, each with its availability (available, preview, needs data, needs decision, needs engine) and the reason.
3. One explicit **experiment specification** (target, features, model, validation, decision, portfolio, execution, evaluation). The thesis sentence becomes a way to read a specification, not the specification.
4. One **compiler package** that the backend and the worker both run. The worker still rebuilds every job from the user's declarative choices, so the safety property stays. The second hand-written copy goes.
5. A run is a **plan of stages** (a small graph), not a fixed chain. Shared training and the stage keys already built are its first version. Two model stages (meta-labelling), stored-model reuse and panels become plans, not new job shapes.
6. A **results contract per task type**: each block of a report says whether it applies, so a 3-class, regression, ranking or feature-study run gets its own honest report instead of a page of "not evaluated".

**What I advise against:** passing engine configuration through from the user, user code, a general workflow engine, a new service, or a home-made mapping language. Each solves less than it costs for a small team run by agents.

**First three increments** (section 3): (1) fix four stale or wrong items; (2) the backend serves the capability catalogue and the composer draws itself from it, with no worker change; (3) features and the plain settings move into the pinned catalogue, which unlocks individual features, saved feature sets and a minimum-move target with one last three-repo change.

---

## 1. Diagnosis: why the current shape forces one-by-one additions

Ten structural causes. All file references are verified unless marked.

### C1. The vocabulary is code, and it is copied

The list of settings, options, ranges and defaults exists in at least these places:

| # | Where | What it repeats |
|---|---|---|
| 1 | BE `app/model_lab_compiler.py:35-40` | `Who`, `Universe`, `Does`, `Benchmark`, `Condition`, `Family` as `Literal` types |
| 2 | BE `app/model_lab_compiler.py:59-88` | `PARAMS`: 28 settings with range, sweep flag, default. Its comment says it mirrors FO `params.ts` |
| 3 | BE `app/model_lab_compiler.py:90-92, 200-208` | model ids → engine types, benchmark → symbol, family → columns, who → family |
| 4 | BE `configs/model-lab-pricing.json` (`layers`, `barrier_only`) | the setting names again, grouped by stage, to price them |
| 5 | BE `app/model_lab_signal_compiler.py:53` | a closed `Literal` of the 12 columns, for the signal test |
| 6 | ORCH `model_lab_policy.py:18-44` | `NUMERIC`, `CHOICES`, `ORDER`, `SINGLE`, `MODEL_TYPES`, `BENCHMARKS`, `FAMILIES`, `WHO`: the same lists, retyped |
| 7 | ORCH `model_lab_signal_policy.py:28` | `SIGNALS`, derived from its own `FAMILIES` |
| 8 | ORCH `tests/fixtures/model-lab-policy-contract*.json` (10 files) | exported backend vectors the worker must reproduce |
| 9 | FO `lib/model-lab/params.ts:97-126` | the 28 settings again, with labels, hints, units, presets and depth |
| 10 | FO `lib/model-lab/thesis-sentence.ts:11-53` | the five option lists of the sentence again, with their wording |

Adding one option means finding and editing every copy. Nothing fails loudly when one is missed: the composer simply offers something the quote refuses, or hides something the backend accepts.

### C2. The translation to an engine job is written twice and must match exactly

- BE `_apply` (`app/model_lab_compiler.py:792-932`) turns a draft into the three engine configs.
- ORCH `apply_choice` (`model_lab_policy.py:309-415`) is the same function retyped. I compared them line by line for the label, model, split, signal, sizing and backtest branches: they are the same code in two styles.
- The worker then requires `canonical(config) == canonical(expected)` (`model_lab_policy.py:546`) and refuses anything else.

The purpose is sound: the worker runs engine commands, so it never trusts a configuration it cannot derive from declarative choices and a pinned template. The cost is that every capability is two implementations, one fixture export (`BE tests/export_model_lab_policy_contract.py`), one infra binding (`INFRA deploy/research-datasets/reviewed-runtimes.json` pins the orchestrator sha, the engine lock, the template sha, the settings sha and the signal template sha), and a release order where the worker must be installed first. FO `docs/model-lab/README.md` rule 2 records the incident (B0.4) where this order was missed and the worker refused every run.

### C3. Each rollout needs its own flag, and the flags leak into the product

BE carries eight phase flags as module constants: `CONFIG_RUN_FACTS`, `PLACEBO_SUITE_ENABLED`, `HOLDOUT_ENABLED`, `JOB_CONTRACT_V2_ENABLED`, `BENCHMARK_SERIES_ENABLED`, `MODEL_SETTINGS_ENABLED` (`model_lab_compiler.py:111-171`), `SHARED_TRAINING_PRICED` (`model_lab_pricing.py:42`), `SIGNAL_TEST_ENABLED` (`model_lab_signal_compiler.py:43`). Each exists only because the backend cannot know what the installed worker rebuilds. `run_facts` is at version 3 for the same reason. FO then keeps its own copies, which are already stale: `PLACEBO_OFFERED = false` and `HOLDOUT_OFFERED = false` (`lib/model-lab/check-policy.ts:60,68`) while the backend has both on.

### C4. The experiment is modelled as a sentence, not as an experiment

- The task type is implicit. `model = ridge` silently means regression; `does = barrier` silently means 3-class (`model_lab_compiler.py:830-846`). No field says "direction", "magnitude" or "ranking".
- Label, market condition and benchmark must equal the sentence (`:321-323`), so they cannot be compared in one run although `PARAMS` marks them sweepable.
- `who` does three unrelated jobs: it adds input columns (`:476-478`), it writes the sentence, and it keys the trial family used for the luck correction (`app/model_lab_durable.py:390-397`).
- A new target type has no slot. It needs a new branch in the `if/elif` at `:830`, in both repos.

### C5. The job shape is fixed

ORCH `models.py:24-29` names five steps, and `config.py:351-355` allows one `ml_lab` and one `strategy_lab` per experiment. The signal test, which trains nothing, therefore needed a second executor (`model-lab-signal-v1`), a second template, a second backend compiler (407 lines), a second worker policy module and a second infra pin. Meta-labelling (two model stages), reuse of a stored model (R4 unit U7) and panels would each repeat that cost. Per F §1.8 and §1.13, both are described in the docs as "a new job shape".

### C6. Availability is scattered through `if` statements

What is blocked, and why, lives in `preflight` as strings (`model_lab_compiler.py:540-594`): `needs_data`, `needs_decision`, `not_available`, `invalid`. There is no list a person or a screen can read. The composer offers blocked options as normal ones and learns the refusal only from the quote (FO `thesis-sentence.ts`, per B §1a). F needed `git log -S` on reason strings to rebuild the table of what is blocked and why.

### C7. Features have no identity in the product

- Six family names map to a fixed 12 columns (`model_lab_compiler.py:200-204`), copied in ORCH (`model_lab_policy.py:40-43`).
- The check for missing columns reads only the technical table (`:559-561`), so a cross-sectional or macro column would be wrongly refused. `DATASET_FAMILIES` (`:206`) names two tables that do not exist (per I §2c; I confirmed the constant).
- The feature-store already has what is needed: a registry of 151 active features where each entry carries `family`, `description`, `asof_timing`, `minimum_lag_days`, `lookback_days` and `status` (FS `feature_store/catalog/contracts.py:22-48`), and a CLI that prints it (`registry.py:1485`). The dataset manifest lists the columns of each table (BE `model_lab_compiler.py:347-349`). The Lab uses neither.
- No feature-set object exists. ML records only a `feature_set_fingerprint` hash per run (per I §3).

### C8. Analysis results are by-products that are thrown away

Feature scout, importance suite and decay diagnostics write to the per-attempt database, which the worker drops after the job (ORCH `platform_market.py:323`). The export reads only seed-variance and placebo rows from `ml_runs.research_diagnostics` (`platform_exports.py:175-185`). A kept model has no trained artefact: `final_model.enabled` is forced off (`model_lab_compiler.py:820`). So nothing a run learns about features or models can be reused by a later run or by another user.

### C9. The results contract assumes a two-class timing model

The prediction block answers `not_binary` for 3-class runs (per A §7). Keep requires every guard to be `holds`, and "does not apply" is reported as "not evaluated", which is why a no-benchmark run can never be kept (`app/model_lab_envelope.py:227`, `app/model_lab_keep.py:48-60`). A new task type would produce a report that is mostly "not evaluated" and could not be kept.

### C10. There are five pipelines where there should be one

| Pipeline | Where | State |
|---|---|---|
| Model Lab strategy run | executor `model-lab-v1` | live |
| Model Lab signal test | executor `model-lab-signal-v1` | built, off |
| Analyst cross-sectional research | BE `app/research_cross_sectional.py`, `app/presets/cross_sectional_global/`, `app/research_capabilities.py` | routes removed on 17/10; code orphaned (per I §3). It already validated individual features and swept feature sets (`research_cross_sectional.py:146-230`, verified) |
| Synthetic comparison | BE `app/research_self_service.py`, FO `/dashboard/research/synthetic` | a predecessor still on disk |
| Production inference | legacy `finance-model-registry` + BE production V3 | schedule paused (per J §5) |

The one model that has ever been served in production is a cross-sectional rank ridge (per J §5), a kind the Lab cannot build. Internal research, user runs and production do not share a specification.

### Signs that the team already sees the cure

- B4.8: one catalogue, pinned bytes, generic rules on both sides, the composer drawn from data (`model_lab_settings.py`, ORCH `model_lab_policy.py:95-165`, FO `lib/model-lab/settings.ts`).
- `ml-lab capabilities --json` prints the engine's label, model, split and task types (ML `ml_lab/cli.py:114-150`). `feature-store catalog` prints the features. BE `research_capabilities.py:19-36` was written to read both artefacts.
- Stage keys already describe a run as a graph of eight stages with parents (BE `app/model_lab_stage_keys.py:44-52`), and shared training already runs one training for many variants (ORCH `platform_shared_training.py`).
- Linear ENG-342 ("the worker should accept the template the job names") and ENG-329 ("retire the phased flags after launch") are the same problem seen from two sides (per G §2).

---

## 2. Target architecture

### 2.1 Principles

1. **One declared vocabulary.** What can be configured is data, in one versioned, hashed place. Backend, worker, composer, pricing and documentation read it. No other list exists.
2. **One explicit experiment language.** A specification names the target, the features, the model, the validation, the decision rule, the portfolio, the execution and the evaluation. The sentence is a rendering of it.
3. **One compiler.** The same package compiles a specification in the backend (to price, validate and hash it) and in the worker (to rebuild and run it).
4. **A run is a plan of stages.** A stage is computed once per distinct key. Kinds of run differ in their plan, not in their executor.
5. **Results are typed.** A report is a list of blocks. Each block states whether it applies to this task type.
6. **Guards are not settings.** Point-in-time and honesty rules are invariants the compiler writes last and the worker re-checks. The catalogue cannot name them.
7. **Everything durable is content-addressed.** Datasets already are. Catalogues, feature sets, analysis results, model artefacts and specifications get the same treatment.
8. **Availability is a computed fact**, from the catalogue's own state, the installed worker, the dataset and the plan.

### 2.2 The layers and who owns each

| Layer | Owner | What it holds | Changes today → target |
|---|---|---|---|
| Sources and features | DO, FS | Tables, feature definitions, timing | FS publishes a **feature catalogue** artefact with timing class and allowed uses |
| Frozen datasets | BE (publication), FS (builds) | Manifest: tables, columns, symbols, shards, sha256 | Manifest adds per-column first date and coverage; dataset tables become a list in the catalogue, not two code constants (BE `platform_datasets.py:41-48`, ORCH `platform_market.py:30-32`) |
| Capability catalogue + compiler ("experiment kit") | BE (as a sub-package, see 2.3) | Catalogue JSON, recipes, invariants, conformance vectors | New |
| Admission | BE | Identity, plan, quota, price, trial ledger, availability, durable record | Reads the kit; loses `PARAMS`, `_apply`, flags |
| Execution | ORCH | Pull, isolate, run plan nodes, export | Loads the pinned kit; loses `apply_choice` and its lists |
| Engines | ML, SL, BT | Labels, estimators, routes, simulation | No structural change. Each keeps a `capabilities --json` output used by a conformance test |
| Results | ORCH (export), BE (read-time statistics) | Bundles, blocks, intervals, checks | Blocks gain `applies` and a profile per task type |
| Registry and live | BE (`registry_domain`, production V3) | Families, versions, composites, slots | Writers (ENG-201/203) take `task_type` from the catalogue |
| Interface | FO | Composer, report, compare | Rendered from the capability payload |

### 2.3 Where the single source of truth lives, and why

Three options.

| Option | For | Against |
|---|---|---|
| A. Catalogue file in BE; worker reads pinned bytes; each side keeps its own interpreter (today's B4.8 pattern) | Exists and works. No new dependency | Covers only plain settings. Structural choices (target type, route, plan) still need code twice |
| B. A new repo `finance-experiment-kit` that BE and ORCH both install at a pinned commit | One implementation, clean ownership | A twelfth repo. Every change is three PRs again (kit, backend pin, infra pin) |
| **C. A pure-Python sub-package inside finance-backend** (`packages/experiment_kit/`, its own `pyproject`, no imports from `app`), added to the worker's runtime lock as a git dependency on the backend commit | One implementation. No new repo. A change is one backend PR plus one binding PR, and the orchestrator repo is not touched. The binding already pins `backend_merge_sha` and copies backend-owned bytes to the worker (`INFRA deploy/research-datasets/market-template.json`, `model-lab-settings.json`) | The worker installs a package that lives in the backend repo. It must stay free of backend imports (an import-linter rule; BE already uses import-linter) |

**I recommend C**, reached in two steps: first extend option A (it needs no new mechanism, increment 3), then move the compile logic into the sub-package (increment 4). If the sub-package later needs its own release rhythm, extracting it to a repo is mechanical.

**Does one shared compiler weaken the worker's guard?** No. The guard is: the worker never runs a configuration it did not derive itself, from declarative choices, using code and templates pinned by the infra binding. That stays true. What is lost is having two independent implementations that can catch each other's bugs. In practice that redundancy has produced outages (B0.4), not caught defects, and semantic correctness is tested elsewhere (engine tests, the G0 chain test). I would keep the exported vectors as a conformance test of the kit against the engines' own config models.

**Alternatives rejected.**
- *Let the worker trust a backend-signed configuration.* Simplest, but a compromised backend could then send any engine configuration to a machine that runs commands. Keep the rebuild.
- *Generate the orchestrator policy from the backend code.* Code generation of logic is fragile and still ships two artefacts.
- *A fully declarative mapping language inside the catalogue.* Plain settings map declaratively already (`target`, `key`, `library` in the settings catalogue). Structural choices need conditions and arithmetic (for example `embargo_pct = days / total days`). A small registry of named recipe functions in code is clearer than a home-made language.

### 2.4 The feature catalogue

Owner: feature-store. Basis: the existing `FeatureDefinition` plus five fields.

```jsonc
{
  "schema": "vesconte.feature-catalogue", "version": "2026-12-xx.1",
  "features": [{
    "id": "ret_20d",                       // the closed id a specification may name
    "table": "feature_store.technical_features_daily",
    "family": "technical", "group": "momentum",          // descriptive grouping for the picker
    "label": "20-day return", "plain": "How much it moved over the last 4 weeks", "unit": "%",
    "grain": "asset_day",                  // asset_day | market_day | static
    "timing": {"asof": "close_t", "minimum_lag_sessions": 1,
               "class": "price_derived"},  // price_derived | release_timed | filing_dated | cache_dated | latest_only
    "uses": ["model_input", "signal_test", "condition"],   // what the Lab may do with it
    "comparable_across_assets": true,      // false for raw slopes and share volumes
    "lookback_sessions": 20, "status": "active"
  }]
}
```

Rules that follow from it, enforced by the compiler and not by the composer:
- Only `price_derived`, `release_timed` and `filing_dated` features may be model inputs. `cache_dated` features (today's valuation metrics, whose history starts when caching began, per F §1.1) are inputs only from their first cached date. `latest_only` features (analyst consensus, ownership, per I §2b) are never inputs.
- The lag of a run is at least the largest `minimum_lag_sessions` of its features.
- `market_day` features (macro, VIX) are offered as conditions first. They become model inputs when each row carries its own availability time (the reason TR gives for refusing macro as an input, per F §1.4). The catalogue carries that reason as data.
- `comparable_across_assets: false` (for example `slope_sma_200_20` and `adv_20`, per C §1) produces a warning when the universe pools several stocks.

What a run can actually use is `feature catalogue ∩ dataset manifest columns ∩ allowed use`. The dataset manifest adds, per column, the first date and the share of missing values, so "needs data" is computed per request instead of written by hand.

### 2.5 The capability catalogue

One file per version, immutable, hashed, in the kit. It generalises `configs/model-lab-settings/v1.json`.

```jsonc
{
  "schema": "vesconte.experiment.catalogue", "version": 2,
  "kinds": [
    {"id": "strategy",          "plan": "train_rules_backtest", "report": "strategy"},
    {"id": "signal_test",       "plan": "snapshot_signal",      "report": "signal"},
    {"id": "feature_analysis",  "plan": "snapshot_scout",       "report": "features"},
    {"id": "score_validation",  "plan": "snapshot_signal",      "report": "signal"},
    {"id": "composite",         "plan": "members_rules_backtest","report": "strategy"}
  ],
  "sections": [
    {"id": "target", "stage": "labels", "choose": "one", "entries": [
      {"id": "direction.up", "task_type": "direction", "classes": 2,
       "label": "Goes up", "phrase": "will go up over {horizon}",
       "params": [
         {"id": "horizon", "kind": "integer", "min": 1, "max": 120, "unit": "sessions",
          "default": [10], "presets": [5, 10, 20], "sweep": true, "level": "essential"},
         {"id": "min_move", "kind": "number", "min": 0, "max": 50, "unit": "%",
          "default": [0], "sweep": true, "level": "standard"},
         {"id": "relative_to", "kind": "ref", "ref": "benchmarks", "optional": true, "level": "essential"}],
       "recipe": "target.direction_binary",
       "requires": {"ml_lab.label_types": ["binary_forward_return"]},
       "report_profile": "direction.binary",
       "availability": {"state": "available"}},
      {"id": "direction.band", "task_type": "direction", "classes": 3,
       "recipe": "target.direction_band",
       "requires": {"ml_lab.label_types": ["fixed_horizon_3class"], "strategy_lab.routes": ["three_class_long_flat"]},
       "report_profile": "direction.multiclass",
       "availability": {"state": "needs_engine", "reason": "The prediction-quality block reads two classes only.", "tracking": "ENG-…"}},
      {"id": "relative.fall_less", "task_type": "direction",
       "availability": {"state": "needs_decision", "reason": "How \"falls less\" is measured is not decided.", "decision": "D-fall-less"}}
    ]},
    {"id": "features", "stage": "features", "source": "feature_catalogue",
     "limits": {"max_columns": 128}, "curated_sets": ["vesconte/momentum@1", "vesconte/volatility@1", "vesconte/liquidity@1"]},
    {"id": "model", "stage": "training", "entries": "…today's settings catalogue, unchanged…"},
    {"id": "validation", "stage": "training", "entries": ["walk_forward_rolling", "walk_forward_expanding"], "…": "…"},
    {"id": "decision", "stage": "rules", "…": "side, threshold, hysteresis, smoothing, holds, condition, reliability"},
    {"id": "portfolio", "stage": "rules", "…": "per-asset target, equal weight, top-K"},
    {"id": "execution", "stage": "simulation", "…": "timing, costs, slippage, cash"},
    {"id": "evaluation", "stage": "evaluation", "…": "benchmark: none | symbol | basket | model; rigor; hold-out"}
  ],
  "constraints": [
    {"when": {"target": "direction.barrier"}, "forbid": {"model.estimator": ["ridge"]},
     "message": "Ridge predicts a return, so it cannot test a gain before a loss."},
    {"when": {"model.output": ["score", "return"]}, "forbid": {"portfolio.sizing": ["conviction"]},
     "message": "Scaling with confidence needs a probability model."}
  ],
  "limits": {"max_variants": 64, "max_values": 8, "max_assets": 100},
  "pricing": {"classes": {"training.gbm": 3, "training.logit": 1, "rules": 0.05, "simulation": 0.02, "analysis.scout": 0.5}},
  "protected_paths": ["ml_lab.config.timing", "ml_lab.config.diagnostics.strict", "…"]
}
```

Points that matter:
- **Each entry carries its stage.** Pricing ("training dominates, rules are cheap"), stage keys and the composer's "what this change costs" tag are derived from it. `model-lab-pricing.json` no longer lists setting names.
- **Each entry carries `requires`.** A conformance test in the kit checks every `requires` against the pinned engines' `capabilities --json`. An entry whose engine support is missing cannot be marked available.
- **Each entry carries `level`** (`essential`, `standard`, `expert`), which replaces the role-gated depth (see 4c).
- **`constraints` replace the hand-written "invalid" rules** in `preflight`. The composer greys out a forbidden combination with the same message the backend would give.
- **`phrase` templates** let the sentence be generated for any target, including future ones.

### 2.6 Availability, declared once and consumed everywhere

States: `available`, `preview` (internal plan only), `needs_data`, `needs_decision`, `needs_engine`, `retired`. Each with `reason`, and where useful `tracking` (a Linear id) or `decision` (a decision id).

Effective availability of an entry for one user and one request is the most restrictive of four facts:

| Fact | Source | Replaces |
|---|---|---|
| The entry's own state | catalogue | `block(...)` strings in `preflight` |
| The installed worker can rebuild it | the worker reports the catalogue versions and engine lock it holds when it registers or polls; the backend stores them | the eight `*_ENABLED` flags and the "merge only after install" rule |
| The dataset has what it needs | manifest: columns, symbols, first dates | hand checks at `model_lab_compiler.py:546-594` |
| The plan allows it | `app/platform_features.py` release states, `app/platform_plans.py` | scattered `internal_plan_required` checks for composer options |

The backend serves the result as `GET /v1/model-lab/capabilities` (catalogue + feature list for the current dataset + effective availability + limits for the viewer's plan). The composer, a future MCP server (ENG-348) and the documentation all read that one payload. The quote keeps returning per-request findings, in the same vocabulary.

Consequence: when the server agent installs a binding that carries catalogue version N+1, the options that depend on it become available with no backend merge and no flag flip.

### 2.7 The experiment specification

```jsonc
{
  "spec": "vesconte.experiment/2",
  "catalogue": {"version": 2},
  "kind": "strategy",
  "thesis_id": null,
  "universe":  {"type": "picks", "assets": ["AAPL", "MSFT", "COST"]},
  "data":      {"history_years": 6},
  "features":  {"set": "vesconte/momentum@1", "add": ["cs_rank_ret_20d"], "lag": 1},
  "target":    {"id": "direction.up", "horizon": [10, 20], "min_move": [0], "relative_to": "SPY"},
  "model":     {"estimator": ["gbm"], "preset": "prudent", "settings": {"gbm.max_depth": [3, 5]}, "calibration": "none"},
  "validation":{"scheme": "walk_forward_rolling", "train": [504], "test": [63], "embargo": [5],
                "holdout": {"months": 12}, "rigor": "standard"},
  "decision":  {"side": "long_flat", "enter": [55], "exit": [50], "smooth": [5], "min_hold": [0],
                "condition": {"id": "vix_regime", "keep": "low"}, "if_fading": "ignore"},
  "portfolio": {"construction": "per_asset_target", "sizing": "constant", "max_exposure": [100]},
  "execution": {"timing": ["next_close"], "cost_bps": [5], "slippage_bps": [2], "cash": "scale"},
  "evaluation":{"benchmark": {"type": "symbol", "symbol": "SPY"}}
}
```

Rules:
- Every leaf the catalogue marks `sweep` may hold a list of up to `max_values`. A set is still the Cartesian product, enumerated in catalogue order, capped by `max_variants`. Benchmark and condition become sweepable or not by a catalogue flag, not by a validator.
- **Set generators beyond the Cartesian sweep** are operators on a specification, each producing variants that share stages: *ablation* (remove one section or one feature group at a time), *replication* (the same specification on several universes). These are the founder's own habits in the old repo (q32, q33, q42 in FO `docs/model-lab/old-frontend-lessons.md` §7), and they need no new engine work, only a generator and a report view.
- Feature ids are closed catalogue ids. This keeps the PRD-68 rule ("only declarative choices; never column names, paths or commands from the client"): an id is a choice from a closed list, exactly like the signal test's 12-column `Literal` today.
- **The trial family is defined explicitly**, as a function of the specification written in the kit: same assets, same target id and reference. Features, model and rules are not in it, so swapping feature sets cannot reset the count. (Today the family is `assets + does + who`.)
- The old `Draft` stays readable. A fixed adapter maps a version-1 draft to a version-2 specification, and runs admitted before the change keep recompiling with the frozen version-1 path, as the settings catalogue already does for drafts without `hyper`.

### 2.8 Compilation: recipes, invariants, plan

```
compile(spec, catalogue, feature_catalogue, dataset_manifest) -> Plan
  1. validate    shape, ranges, constraints, limits, availability        (pure)
  2. expand      variants in catalogue order
  3. for each variant: start from the protected base template
       apply generic settings   (target path + library value, as B4.8 does today)
       apply recipes            (named functions: target.*, decision.*, portfolio.*, validation.*)
       finalize                 (write the invariants last; assert no protected path was touched)
  4. key         one stage key per stage (today's model_lab_stage_keys, moved into the kit)
  5. plan        merge variants into a graph of distinct nodes; hash it
```

A recipe is a short pure function, for example `target.direction_band(params) -> patch`. Adding a target type the engine already supports is one catalogue entry, one recipe of about twenty lines and one golden vector, in one repo.

**The plan.**

```jsonc
{
  "plan": "vesconte.plan/1", "definition_hash": "…",
  "nodes": [
    {"id": "n1", "stage": "data",       "op": "snapshot",  "key": "…", "inputs": []},
    {"id": "n2", "stage": "training",   "op": "ml.train",  "key": "…", "inputs": ["n1"], "config": {…}},
    {"id": "n3", "stage": "rules",      "op": "strategy",  "key": "…", "inputs": ["n2"], "config": {…}},
    {"id": "n4", "stage": "simulation", "op": "backtest",  "key": "…", "inputs": ["n3"], "config": {…}},
    {"id": "n5", "stage": "evaluation", "op": "export",    "key": "…", "inputs": ["n4"]}
  ],
  "variants": [{"name": "v001", "path": ["n1", "n2", "n3", "n4", "n5"]}]
}
```

- Today's chain is a plan with one path. A set is a plan where variants share early nodes. This is what stage keys count and what shared training executes today.
- **Meta-labelling** is a plan with two `ml.train` nodes: the second reads the first one's out-of-fold predictions (ML `StageConfig.parent_run_id`, `ml_lab/config.py:512-530`) and a strategy node with the `chained_side_meta_long_flat` route. The invariant "the child may read only out-of-fold or out-of-sample parent predictions" (`strict_parent_fold_safety`, `require_parent_oof_or_oos`) is written by `finalize`, not chosen by the user.
- **"Try new rules" (reuse, U7)** is a plan whose training node key matches a stored node. The worker's `StepAction.reuse` already exists (ORCH `models.py:32-35`).
- **Panels and composites** are plans whose first nodes load the stored prediction panels of kept models, followed by a strategy node with SL `panel_consensus` (library only today, per J §5).
- **A signal test or a feature analysis** is a plan with a snapshot node and one analysis node. The separate `model-lab-signal-v1` executor and template fold into the same mechanism.
- **Final training at submit-to-live** (ENG-350) is one more node kind, `ml.final_fit`.

**Execution stays simple.** The worker runs nodes in topological order inside one attempt, one after the other, reusing a node's stored result when its key repeats. That is exactly what `platform_shared_training.py` does for two stages. I advise against a general scheduler, parallel node execution or a workflow engine at this size.

**The worker's check.** The job payload carries the specification, the catalogue version and hash, the dataset reference and the variant. The worker loads its pinned kit and catalogue, compiles, and compares its `definition_hash` with the admitted one. A catalogue version the worker does not hold is refused, as today.

### 2.9 Guards that cannot be bypassed

| Guard | Where it is enforced in the target |
|---|---|
| Frozen, hashed dataset | unchanged (BE `platform_datasets.py`, ORCH `platform_market.py`) |
| Only closed catalogue ids from the client | specification schema, `extra=forbid`, as today |
| Timing class and minimum lag per feature | feature catalogue + compiler (2.4) |
| Strict availability contract, look-ahead and causality audits on | protected base template + `finalize`; listed in `protected_paths`; a kit test fails if any catalogue entry or recipe targets a protected path |
| Purge when a label overlaps the test window; minimum embargo | `finalize`, computed from horizon, not offered as a setting that can be zero when unsafe |
| Parent-fold safety for chained models | `finalize` |
| Sealed hold-out, opened once | unchanged (BE hold-out, ORCH `platform_holdout.py`) |
| Trial ledger counts every served result | BE; extended to analyses and signal tests (they are looks at the data too) |
| Duplicates refused | plan keys |
| Selection after seeing results caps claims | BE (R5 D6), extended to feature sets born from an analysis (2.11) |
| Worker rebuild | unchanged in principle (2.3) |
| Survivorship named on the result | a named limit on any universe that is not point-in-time, shown in the report, never silent |

The design rule is: an invariant is written after every user choice and every recipe, and the catalogue has no entry that can express turning it off.

### 2.10 Results contract per task type

A result is an envelope plus a list of blocks. Each block has an id from a closed registry and one of four states.

```jsonc
{"id": "prediction.calibration", "state": "ok", "data": {…}}
{"id": "prediction.calibration", "state": "not_applicable", "reason": "regression_target"}
{"id": "benchmark.priced_every_day", "state": "not_applicable", "reason": "no_benchmark"}
{"id": "stress.other_seeds", "state": "not_evaluated", "reason": "seed_variance_off"}
{"id": "honesty.intervals", "state": "locked", "reason": "plan"}
```

- **`not_applicable` is new and is not `not_evaluated`.** Keep requires every *applicable* guard to hold. This removes the no-benchmark keep refusal as a class of bug.
- **Profiles**, named by the catalogue entry's `report_profile`:

| Profile | Prediction-quality blocks |
|---|---|
| `direction.binary` | AUC, Brier, reliability bins, skill above base rate (today's block) |
| `direction.multiclass` | one-vs-rest AUC per class, multiclass log-loss, confusion table, reliability of P(up), class balance per fold |
| `expected_return` | rank IC per fold, staircase of realised return by predicted bucket, out-of-sample R² against a zero forecast, sign hit rate |
| `ranking` | rank IC per date and its ratio, top-minus-bottom spread, bucket monotonicity, top-K turnover (ML `training/cross_sectional_metrics.py`, per H §3) |
| `risk_event` | base rate, precision and recall at the chosen threshold, reliability, lead time |
| `signal` (signal test, score validation) | staircase, IC by horizon, IC over time, by sector and size |
| `features` (feature analysis) | screen table, families, stability, redundancy |

- **Portfolio blocks** (equity, drawdown, exposure, costs, stress, regimes, episodes) apply to every kind that simulates positions and are unchanged. Long and short legs appear when the side is long/short.
- **Honesty blocks** (ledger, intervals, chance line, hold-out, placebo, set statistics) apply to every kind and are unchanged.
- **Frontoffice parser rule to change.** Today an unknown value fails the whole results page (FO README rule 3). Target: strict inside a known block, tolerant of unknown block ids, which render through a generic "table and metrics" block. Then a new block can ship backend-first without breaking the page.

### 2.11 Feature analysis as a stored, reusable product

- **Kind** `feature_analysis`. Specification: universe, data, features (a set or a list), target definition, horizons, and which studies to run (screen, families, stability, importance).
- **Engine.** A thin `ml-lab research feature-scout` command beside the existing `ml-lab research signal-test`, wrapping modules that already exist and are tested: `feature_scout.py` (IC, corrected p-values, correlation clusters, a representative per cluster, family stability), `feature_statistics.py` (VIF, mutual information), `feature_lab.py` (rolling IC, time decay), `importance_suite.py` (per I §1a). Linear ENG-306 fixed a crash in it and still waits for a production proof (per G §2).
- **Export.** One bundle, `research_feature_bundle.v1`: tables `feature_screen`, `clusters`, `family_stability`, `redundancy_pairs`, `rolling_ic`, `lead_lag`. The signal test's `research_signal_bundle.v1` is the model to copy.
- **Storage.** A durable backend record keyed by content: dataset sha, universe sha, feature fingerprint, target definition, catalogue version, engine lock. Identical requests are served from the record, for any user.
- **Two tiers.**
  - *House analysis*: run by an internal account on Vesconte universes for each dataset publication, readable by every user at no cost. It is the same computation for everyone, so it should be computed once.
  - *User analysis*: on the user's own stocks, a cheap job, private.
- **From analysis to feature set.** "Make a set from this analysis" stores a feature set whose `origin` names the analysis.
- **The honesty rule.** Choosing features after looking at how they relate to the target on the same dates is selection. Two measures: (1) an analysis never sees the stretch a hold-out would take (the most recent max(12 months, 20%)), enforced by the compiler; (2) a strategy run that uses a set born from an analysis gets the hold-out on by default and carries the mark `inputs_chosen_after_analysis`, which caps claims at "unclear" until the hold-out is opened, the same way R5 D6 treats a variant picked after results. Each analysis is a counted look in the ledger.

### 2.12 Feature sets: versioned and shared

```jsonc
{
  "id": "fs_7c1e…", "owner": "account:…" | "vesconte", "name": "My momentum mix",
  "version": 3, "members": ["ret_20d", "rsi_14", "cs_rank_ret_20d"],
  "fingerprint": "sha256 of the sorted members", "feature_catalogue_version": "2026-12-xx.1",
  "origin": {"type": "manual" | "analysis" | "curated", "analysis_id": null},
  "visibility": "private" | "public_vesconte", "created_at": "…"
}
```

- Versions are immutable. Editing creates the next version. A run records the id, the version and the fingerprint (ML already stores `feature_set_fingerprint`).
- Stored in the backend's platform schema, because it is user-owned product state. The feature-store keeps owning what a feature *is*.
- Today's three runnable families become three curated sets owned by Vesconte. That deletes `TECHNICAL_FAMILIES`, `WHO_FAMILY` and their copies, and keeps every old thesis readable.
- Sharing: a customer's sets are private, like a customer's models (founder direction of 02/11, per F §2.15). Vesconte's sets are public. Team sharing can follow the same admin-to-admin rule as theses.

### 2.13 One pipeline for user runs, internal research and production

The specification and the plan are the same. Three things differ, and all three are data:

| | User Lab run | Internal research | Production model |
|---|---|---|---|
| Account class | user | internal | production (no owning account, per registry V3) |
| Universe types allowed | picks (later watchlist, point-in-time presets) | any, including presets with a named limit | published presets |
| Availability | `available` | `available` + `preview` | `available` + `preview`, after review |
| Cost | credits | internal budget | not charged (ADR: live inference costs no credits, per H §2) |
| After the run | keep → hold-out → propose | keep → submit | registry version, deployment, daily `ml.predict` plans in production V3 |

- `task_type` in the catalogue uses the registry's vocabulary exactly: `ranking`, `direction`, `expected_return`, `risk_event`, `regime`, `portfolio` (BE `app/registry_domain/domain/enums.py:20-27`). A kept model then maps to a registry version without translation.
- A composite specification maps to registry `composite_components` with roles `member`, `gate`, `selector`, `stacker`. The Lab's "panel" is a composite with members and a k-of-n rule (ADR, per H §2).
- The production cross-sectional rank model should be re-expressed as a specification. If the Lab's own pipeline cannot express the one model Vesconte serves, the pipeline is not yet "usable by everyone".

### 2.14 Quotas, cost and plans

- **Price is computed from the plan**: the sum over distinct nodes of a class price (per estimator, per analysis) times a size factor (assets × sessions × features) times the rigor factor. Shared stages are charged once by construction, which is what `SHARED_TRAINING_PRICED` is trying to reach with a flag.
- **Limits live in the catalogue per plan**: variants per run, values per setting, assets, features per set, analyses per month, stored models, live slots (already free 1, Pro 3, Premium 5 in `app/platform_plans.py`).
- **Plans gate capacity and visibility of results, not knobs.** An entry may carry a `feature_key` for the rare case where a capability is a paid feature. The composer shows it locked, with the plan that opens it.
- **The legal gate stays where it is**: which result blocks a plan may see (`internal_plan_required`) is a results-side rule pending counsel. It should not be mixed with composer availability.

### 2.15 What to delete or merge

| Remove | Replaced by |
|---|---|
| ORCH `apply_choice`, `NUMERIC`, `CHOICES`, `ORDER`, `SINGLE`, `FAMILIES`, `WHO`, `SIGNALS`, and the 10 policy fixture files | the pinned kit and its conformance vectors |
| BE `PARAMS`, the six `Literal` vocabularies, `TECHNICAL_FAMILIES`, `DATASET_FAMILIES`, `WHO_FAMILY`, `_apply`, the hand-written `preflight` blocks | catalogue, recipes, constraints, computed availability |
| BE phase flags (eight) and `run_facts` version branching | worker-reported catalogue versions (ENG-329 asks for this) |
| BE `configs/model-lab-pricing.json` `layers` lists | `stage` on each catalogue entry |
| Second executor `model-lab-signal-v1`, its template, compiler and policy | kind `signal_test` in the same specification |
| BE `research_cross_sectional.py`, `presets/cross_sectional_global/`, `research_capabilities.py` (orphaned since 17/10) | target `ranking` + portfolio `top_k` in the catalogue |
| BE `research_self_service.py` synthetic comparison and FO `/dashboard/research/synthetic` | a synthetic dataset run through the same specification (DEV keeps synthetic data per the environments ADR) |
| FO `params.ts` `PARAMS`, `thesis-sentence.ts` option lists, the role check in `context.ts:22-26`, `HOLDOUT_OFFERED`, `PLACEBO_OFFERED`, the `registerCandidate` checkbox | the capability payload |
| Draft fields `register_candidate`, `reuse_test_id`, `diagnostics.lookahead` | removed (always blocked or always on) |
| `finance-model-registry` (legacy library) | frozen; registry V3 in the backend, as ENG-205 plans |

---

## 3. Phased migration from today's code

Each increment keeps the product working and is shippable alone. "Repos" lists where content changes.

### Increment 0 — Clean the four known faults (days; no architecture)

| Item | Repo | Unblocks |
|---|---|---|
| Turn on the hold-out and placebo controls the backend already serves (`HOLDOUT_OFFERED`, `PLACEBO_OFFERED`) | FO | Hold-out and placebo usable from the composer |
| Remove the "Register as candidate" checkbox and the "Try new rules" action that are always refused | FO | No dead ends |
| Guard state "does not apply" for the benchmark guard when there is no benchmark | BE (and FO parser first, per README rule 3) | No-benchmark runs can be kept |
| Fix the column check to read the owning table; correct or drop `DATASET_FAMILIES`; remove the stale "quick uses standard checks" warning | BE | Prepares increment 2 |

### Increment 1 — The capability read model (BE then FO; no worker change)

- BE adds `GET /v1/model-lab/capabilities`, **generated from today's code**: `PARAMS`, the settings catalogue, the family map, and a small table that restates each `preflight` block as an entry with a state and a reason (F's table is the content). It includes the feature list of the current dataset joined to the feature-store catalogue (label, description, group).
- FO draws the composer's lists, ranges, defaults, hints and availability from that payload. `params.ts` keeps only what is presentation (control kind per `kind`, layout).
- Nothing about admission or compilation changes, so there is no binding and no risk to running jobs.

Unblocks: blocked options are shown as blocked, with the reason and what would unblock them; the composer can no longer drift from the backend; **the UI redesign (ENG-347) can be built against the schema it will keep**. This is the increment the frontend team should wait for, or build against a fixture of.

### Increment 2 — Features and plain settings become pinned data (BE + ORCH + INFRA, once)

- Settings catalogue version 2 gains sections for the plain numeric and choice settings and a `features` section. The worker's generic rules (the B4.8 mechanism) rebuild them from pinned bytes. ORCH loses `NUMERIC`, `CHOICES`, `FAMILIES`, `WHO`.
- The worker reports the catalogue versions it holds; the backend computes availability from that. New flags stop being added.
- BE adds feature sets (table, routes) and seeds the three curated sets.
- Draft version 1 keeps compiling for admitted runs.

Unblocks for users: **choose individual features** among the 45 technical and 10 cross-sectional rank columns already in every dataset; **save and reuse feature sets**; a **minimum-move threshold** on "goes up"; macro columns as conditions; watchlist as a universe (it resolves to a list of tickers, per F §1.12). From here, a new plain setting or a new feature is a catalogue version plus a binding, with no orchestrator code.

### Increment 3 — Specification version 2 and the single compiler (BE sub-package + ORCH loader + INFRA lock)

- The kit (catalogue, recipes, `finalize`, stage keys, conformance vectors) becomes a sub-package of the backend and enters the worker's runtime lock. ORCH `apply_choice` is deleted.
- The specification gains explicit `target`, `decision.side`, `portfolio` and `evaluation.benchmark`. The sentence is generated from `phrase` templates.
- Result blocks gain `not_applicable` and the profiles `direction.multiclass` and `expected_return`.

Unblocks: **3-class with a neutral band**, ATR-scaled barriers, **regression with every estimator** (magnitude), expanding walk-forward, "no benchmark" as an explicit choice, comparing targets or benchmarks in one set. Each is a recipe and a catalogue entry in one repo.

### Increment 4 — Analysis kinds (BE + ORCH + ML + FO)

- Turn the signal test on (its three open conditions are in FO README).
- Kind `feature_analysis`: the `feature-scout` command, the bundle, the durable record, the honesty rule, "make a set from this analysis".
- Kind `score_validation` reuses the signal-test plan with a stored score as the signal (needs increment 6's data for most ratings; the Short-term reading can start earlier, see 4g).

Unblocks: **"Explore features" in the Lab**; the old Feature Lab's useful views on stored data.

### Increment 5 — Plans (ORCH + kit)

- The worker executes a plan (topological, sequential, keyed reuse). Shared training becomes the general case.
- Unblocks: **"Try new rules" on a stored model** (U7), placebo once per distinct training (R5 D4), seed variance as extra nodes, **meta-labelling** (internal preview first), ablation and replication sets.

### Increment 6 — Data-dependent kinds (DO + FS + BE)

Short rate, market-trend and drawdown columns, point-in-time fundamentals, versioned scorecard history (order in 4h). Each lands as feature-catalogue entries and dataset tables; the capability entries that were `needs_data` become available without code in the Lab.

Unblocks: outperform cash; rising, falling and pullback conditions; Value, Quality and Growth sets; ratings as signals and features; later ranking and top-K on a point-in-time universe.

### Increment 7 — Registry, composites, live (BE + ORCH)

Registry V3 writers, model artefacts, final training node, composites and panels, live slots, production models expressed as specifications. This is the existing Phase 5 and 6 work (ENG-197, 199, 201, 203, 350, 276), now with one specification to store.

**Sequencing note.** Increments 0 and 1 need no server install. Increment 2 is the last time a capability needs hand edits in three repos. If the team can do only one thing before the UI redesign, it should be increment 1.

---

## 4. Recommendations on the pending decisions

### (a) Let users choose individual features and save feature sets — **Yes**

- It does not break the "declarative choices only" rule: a feature id is a choice from a closed, published list.
- 55 more per-stock columns are already in every dataset and unused (per I §2c). The cost is contract work, not data work.
- Defaults matter more than freedom. A novice picks one or more named sets. An expert opens the list. Both produce the same thing: a list of ids with a fingerprint.
- Conditions: a cap (128, the feature-store's own snapshot limit per I §4), the timing rules of 2.4, the trial family independent of features (2.7), and plain descriptions from the feature-store registry for every feature.
- Rename "Signal families" to "Inputs" (or "Clues the model can use"), and drop `who` as a hidden input switch. C §0 shows that today "recent winners" and "quiet stocks" train on the same 14 inputs by default.

### (b) Make feature analysis part of the Lab — **Yes, as its own kind of run with stored results**

- Start with the signal test (built, off), then the feature scout export (increment 4).
- Three views carry most of the value of the old Feature Lab (FO `old-frontend-lessons.md` §1.5 and §2): the **staircase** with the hit-versus-miss overlap for one feature; **families** (which features say the same thing, with one representative each); **stability** (rolling IC, first half against second half, and a look-ahead-safe split by market condition). A per-feature dossier collects them.
- Keep two of its sanity guards as product rules: flag an effect that is implausibly large ("check for look-ahead"), and say that a negative relation can be as useful as a positive one.
- Defer the interactions grid. With N features it tests N² pairs, which is a multiple-comparison problem the ledger cannot yet express.
- Apply the honesty rule of 2.11. Without it, "explore, pick the best ten, backtest" is the fastest way to overfit that the product could offer.

### (c) End admin-only Full depth; show every setting to everyone — **Yes**

- There is no technical reason for the gate: the backend accepts all nine hidden settings from any plan (per F §1.17). The founder's decision of 04/12 already says "no variable is locked" (`model_lab_settings.py:3-5`).
- Replace depth-as-permission with three things:
  1. `level` on each catalogue entry (`essential`, `standard`, `expert`). The composer shows essentials by default and "all settings" on request, for everyone. It is a view preference, stored per user.
  2. **Presets** per section, as the hyperparameter catalogue already has ("Prudent", "Standard"). A novice changes a preset; an expert changes values. Any value that differs from the preset is marked, so an expert sees at a glance what is non-standard.
  3. **One composer rendered from the capability payload**: a control per `kind` (number track, choice, reference picker, list of ids), sections in pipeline order, the cost tag from `stage`, constraints applied live.
- For experts, add "copy / paste specification" (JSON). It costs almost nothing once the specification exists, and it is what an MCP client (ENG-348) will send anyway.
- Things that stay internal are marked `preview` in the catalogue. That is a statement about maturity, not about the user's skill.

### (d) Task types to support first

| Order | Task type | Why this position | What it needs |
|---|---|---|---|
| 1 | Timing, 2 classes, with a minimum move and an explicit "no benchmark" | Already runs. Two small fields remove two founder complaints | Increment 2 |
| 2 | Timing, 3 classes with a neutral band | Engine and routes exist (per J §1.1). The most asked-for missing shape | Increment 3: recipe + multiclass prediction block |
| 3 | Magnitude (regression) with every estimator | Engine exists; today it is hidden behind "ridge" | Increment 3: recipe + `expected_return` profile + a threshold rule on predicted return |
| 4 | "Do our ratings predict returns" | The founder's own question; no model to train | Increment 4 kind + versioned score history (4g). Internal preview first, with the limit "today's companies only" named on the result |
| 5 | Risk event (large drawdown or volatility spike within the horizon) | Labels exist in ML. Useful to non-traders ("when to be careful") | A decision rule that reduces exposure, the `risk_event` profile, a product decision on thresholds |
| 6 | Ranking and top-K | Vesconte's own production model is of this kind. The honest version needs a universe without survivorship bias | Internal preview on the covered universe with the named limit; public after delisting data |
| 7 | Panels and composites | Need stored artefacts and registry writers | Increment 7 |

### (e) Long/short and meta-labelling

- **Long/short: not for customers yet. Internal preview after a borrow-cost model.** BT has no borrow or financing cost; the only mention of borrowing in the engine is a comment that it would need an assumption (`backtest/metrics/performance.py:231`, verified; costs are bps of turnover only per J §1.2). A short-side result without it is overstated. Add an annual borrow rate on short notional (it needs the short rate of 4h as its base) and a "can it be shorted" limit named on the result. In the specification it is one field, `decision.side`, with `long_short` in state `needs_engine` until then. Shorting also raises the bar of the counsel questions that are parked.
- **Meta-labelling: defer to increment 5, internal preview first.** It is two trained stages, so it needs plans. It doubles the selection surface, so both stages count as trials, and the parent-fold invariant must be written by the compiler. For customers, present it later as one expert option: "filter my signals with a second model".

### (f) The meaning of "fall less than the benchmark"

Linear holds the founder's intent of 07/11: "lose less than the benchmark on the days it falls" (per G §3). The compiler still says "not decided" because nobody turned that into a measurable definition. I recommend two separate things, because the phrase mixes a property of a *result* with a *prediction target*.

1. **As a claim about any strategy (ship first; backend read-time only).** "Fell less" holds when, over the test period, on the windows in which the benchmark's return was negative, the strategy's average return was higher than the benchmark's, with an interval, together with the downside-capture ratio (strategy loss ÷ benchmark loss in those windows) below 1, and the depth of the strategy's fall in each named benchmark drawdown episode. All of it is computable from daily series the backend already stores. It becomes a claim check any run can carry, like "ahead of the benchmark after costs".
2. **As a target (later; one small engine addition).** Label = the stock's return minus the benchmark's over the horizon is positive, **trained and scored only on rows whose benchmark forward return is negative**. The model then answers "if the market falls over the next h sessions, will this stock fall less?". The honest caveat must be on the result: the model does not know in advance whether the market will fall, so the trading rule applies its score every day, and the report shows both the down-market windows (the claim) and all windows (the cost of holding it when the market rises). This needs a label-side row filter in ML, which I did not find (ML has `sample_weight`, `config.py:622`; a filter is new).

Do not define it as "smaller maximum drawdown than the benchmark": one episode decides it, and the interval would be meaningless.

### (g) Our own scorecards as data, targets or benchmarks

| Role | Recommendation | Reason |
|---|---|---|
| A signal under test ("does a higher rating come before better returns?") | **Yes, first** (kind `score_validation`) | The repo itself says the curves are "hand-drawn, and unvalidated" (per D §1.1). This is the highest-value internal use of the Lab |
| Model inputs | **Raw measurements yes; composite scores only as a labelled group** | Decision OD-38 (per H): train on raw measurements, never on curve outputs. Offer the readings as a set marked "derived score" so nobody mistakes it for raw data |
| Targets | **No** | Predicting our own score is circular. A later exception: "rating change" as an event |
| Benchmarks | **Yes, later**: "the top N by Long-term rating" as a comparison strategy | Matches the 07/11 intent that a benchmark may be a basket or another model (per G §3). It needs the basket-benchmark capability |

Preconditions, all in the feature-store: a methodology version on every stored row (the contract version has stayed "1.0" through several method changes, per D §1.4); a point-in-time recompute over a long window, starting with the Short-term reading, which needs only price-derived inputs; scores as columns in a dataset table instead of JSON. Results on today's 686 companies must carry the limit "today's companies only" until delisting data exists.

### (h) Data priorities while licences are paused

Ordered by value per unit of effort, free sources first.

| # | Item | Source and cost | Unlocks |
|---|---|---|---|
| 0 | Restart the feature build (prices stop at 11/11, ENG-261) | internal | Every result is stale without it. The founder deferred it "to the end"; I would not, because every run and every analysis inherits the gap |
| 1 | **Short rate** (3-month T-bill) | FRED, free; data-ops already ingests FRED series with release timing (verified in DO tests) | Outperform cash; excess-return Sharpe; cash yield in the backtest; the base for a borrow cost |
| 2 | **Regime columns**: market above or below its 200-day average, per-stock drawdown from an N-day high | derived from prices in FS, free | Rising, falling and pullback conditions (blocked since 02/11) |
| 3 | **Scorecard history, versioned, Short-term first** | recompute from stored technicals | Decision (g) |
| 4 | **Point-in-time fundamentals for US companies** from SEC filings with their acceptance dates | SEC EDGAR, free; statement tables and SEC selection already exist in FS and DO | Quality, Value and Growth as real sets; Long-term and Health ratings testable. For other markets, the conservative legal-deadline lag the founder chose (ENG-83, per H §2) |
| 5 | Earnings event instants and "days since report" | R6 units; partly free | "After earnings" |
| 6 | **Delistings** | paused with the licences | Cross-sectional kinds for customers. Until then: keep retaining names that delist from now on (Q-09, per H), and name the limit on every multi-stock result |
| 7 | History before 2017 for macro and composites | rebuild | Tests that include 2008 |

### (i) Recording this work in Linear — recommended structure (not created)

- **One Linear project**, for example "Model Lab — scalable pipeline", with one milestone per increment (0–7). Today no project is dedicated to the Lab and almost every issue is a comment on three hub issues, one of them marked Done (per G). That is the tracking equivalent of the problem in the code.
- **One Notion ADR**, "Experiment specification and capability catalogue", since Notion holds architecture and decisions (AGENTS.md). It should record decisions (a)–(h) in the founder's words once taken, each with an id the catalogue can cite in `availability.decision`.
- **Issues**, one per repo per increment, each small:

| Increment | Issue | Repo |
|---|---|---|
| 0 | Offer hold-out and placebo; remove candidate checkbox and dead reuse action | FO |
| 0 | Guard state "does not apply"; keep with no benchmark; column check; stale warning | BE |
| 1 | `[Gap] REQ-0NN` Capabilities route (catalogue, features, availability) | BE (gap raised by FO, per FO AGENTS.md) |
| 1 | Composer reads capabilities | FO |
| 2 | Catalogue v2: plain settings and features as pinned data; worker reports catalogue versions | BE, ORCH, INFRA |
| 2 | Feature catalogue artefact with timing class and allowed uses | FS |
| 2 | Feature sets (store, routes, curated sets) | BE, then FO |
| 3 | Experiment kit sub-package; specification v2; delete the worker mirror | BE, ORCH, INFRA |
| 3 | Result blocks: applicability and task-type profiles | BE, FO |
| 4 | Feature analysis: command, bundle, durable record, honesty rule | ML, ORCH, BE, FO |
| 5 | Plan execution; reuse; meta-labelling preview | ORCH, BE |
| 6 | Short rate; regime columns; scorecard history; SEC point-in-time fundamentals | DO, FS |
| 6 | Borrow cost on short positions | BT |

- **Link, do not duplicate**: ENG-342 and ENG-329 (closed by increments 2–3), ENG-306 (feature scout proof), ENG-275 (peers, cash), ENG-276 (panels), ENG-82, ENG-83, ENG-261, ENG-264 (data), ENG-197/199/201/203/350 (registry and live), ENG-347 (UI pass, should depend on increment 1), ENG-348 (MCP, should consume the capabilities route and the specification).
- Stop using ENG-259 as a hub. It is Done.

---

## 5. Implications for the Model Lab UI redesign

The rule: **the frontend contains renderers, never lists.** No setting name, option, model, feature, target or family is written in frontend code.

### 5.1 What the composer must be able to express

| The interface needs to express | Because |
|---|---|
| A **kind of run** chosen first (test a strategy, test one signal, explore features, test our ratings, combine models) | Kinds have different sections and different reports |
| **Sections in pipeline order**, taken from the catalogue (universe, data, inputs, target, model, validation, decision, portfolio, execution, evaluation) | A new section must appear without a redesign |
| **One control per parameter `kind`**: number on a track, integer, choice, reference to a catalogue list (benchmark, feature set), list of ids (features), and a nested entry that brings its own parameters (a target with its horizon and band) | The catalogue will grow by entries, not by control types |
| **"Compare several values"** on any parameter flagged `sweep`, including target and benchmark | Sweeps become a catalogue flag |
| **Level** (essential, standard, expert) as a view filter, and **presets** with "differs from preset" marks | Replaces Guided / Advanced / Full |
| **Availability on every entry and option**: available, preview, needs data, needs decision, needs engine, locked by plan, each with one line of reason | Blocked options are shown honestly and are not selectable; the roadmap is visible in the product |
| **Live constraints**: an option greyed out with the catalogue's message when another choice forbids it | Replaces refusals discovered at the quote |
| **A target designer**: task type (direction, magnitude, ranking, risk event), number of classes, band or barriers, horizon, relative to what | The founder's "2-class / 3-class / regression" complaint (per B §1f) |
| **An inputs picker**: named sets first, then individual features grouped by the catalogue's `group`, each with its plain description, its timing class as a small mark, and an "analysed" badge when an analysis exists | Decision (a) and (b) |
| **Benchmark as its own choice**, including "none" | Today it disappears for two of three targets (per B §1a) |
| **The sentence, generated** from the specification with the catalogue's phrase templates | A new target gets a sentence without frontend work |
| **"What runs"** drawn from the plan: distinct trainings, rule sets, simulations, later several model stages | Works unchanged for meta-labelling and panels |
| **Price lines from the plan's stages** | Unchanged in look; no setting names in pricing |
| **Copy / paste specification** at expert level | Experts and agents |

### 5.2 What the report, compare and model card must be able to express

- **A report is an ordered list of blocks.** The order comes from the report profile. A block renders by id; an unknown id renders as a generic table with metrics; a block can be `ok`, `not_applicable` (hidden or one quiet line), `not_evaluated` (shown, with the reason) or `locked`.
- **The eight fixed chapters stay** (claim, outcome, how sure, when, why, tradability, data, receipt, FO `old-frontend-lessons.md` §6.2). What changes per task type is the content of "how sure" and "why". The fixed order was the strongest property of the founder's old interface.
- **Check counts read "N of M that apply".**
- **Compare is a difference of two specifications** (generic, section by section) plus the paired difference when the comparability facts hold. It must work for any two runs of the same kind, and say plainly when two kinds cannot be compared.
- **A model card is a rendering of the specification, the durable record and the ledger.** It needs no per-kind design.
- **Feature analysis and signal-test reports** are block lists too (staircase, IC by horizon, families, stability).
- **Lists of runs need metrics per run** served by the backend from the durable record (per F §1.20). Design for them, but do not fan out reads from the browser.

### 5.3 What the redesign should not do

- Do not design around the six family chips, the `who` phrase, or the three depths. All three go away.
- Do not design a control for a specific setting. Design the control kinds and the section layout, and test them against a capability fixture that contains more than today's catalogue (a 3-class target, a ranking target, 55 features, a second model stage). If the layout survives that fixture, it will not need a redesign when the capabilities arrive.
- Do not show a capability the payload does not carry. FO `frame.md` principle 12 already says "do not let the screen outrun the store".

---

## 6. Risks, open questions, and what I could not verify

### Risks

| Risk | Mitigation |
|---|---|
| Over-building the catalogue before a second consumer needs it | Increment 1 is generated from today's code and adds no mechanism. Each later increment unlocks a user-visible capability |
| The kit as a backend sub-package in the worker's lock: packaging detail may not fit the current `uv` lock and release gate | Fall back to option B (own repo) or stay on option A (two generic interpreters) for longer. The catalogue design does not depend on it |
| More choice means more ways to overfit | The ledger counts analyses and signal tests; hold-out on by default for sets born from analysis; feature count shown beside the number of independent test windows |
| Novices face too much | Levels, presets and curated sets; the essentials view is no bigger than today's Guided |
| Migration breaks recompilation of admitted runs | Version-1 drafts keep their frozen compile path, as drafts without `hyper` do today; conformance vectors for both versions |
| Worker-reported capabilities could be spoofed | The report only widens what the backend *offers*; the worker still refuses what it cannot rebuild, so a false report causes refusals, not unsafe runs |
| A shared house analysis leaks nothing private but can steer everyone to the same features | It is descriptive; keep it on Vesconte universes; the ledger rule applies to the user's own runs |
| Showing blocked capabilities raises expectations | Each carries a reason; `needs_decision` items are the founder's own queue |

### Open questions for the founder

1. Is the trial family "same stocks, same target" (my proposal), or should the benchmark or the horizon be part of it?
2. Does an analysis count as one look or as one per feature examined? I propose one per analysis run, with the number of features shown.
3. May customers see house analyses on universes they cannot yet run strategies on?
4. Which plan limits apply to analyses and stored feature sets?
5. For "fall less": is the claim form (4f, point 1) enough for the first release?
6. Should the essentials view show the model choice? Today a Guided run is gradient boosting without saying so (per B §1f).

### What I could not verify

- **The earlier Finance-main sessions.** I listed the 40 cloud sessions visible to this account. None is titled after Finance-main, Feature Lab or a frontend sweep. "Modelo frontoffice" (15–21/10) ported the Model Lab *prototype* into frontoffice PR #81; its final message does not mention Finance-main, and I read only its last result and two empty pages of earlier events, so its first messages are unread. Two session ids found in commit trailers (`session_01FbKHJsndV8mjU1dJVkT2yA`, `session_014T9EdgkBapMRetN9P9MAsK`) return "not found". The tags filter is not available to this caller. The one session I opened further ("Orquestração de agentes", 02–03/12) is about agent orchestration, not the Lab.
- **What I used instead.** FO `docs/model-lab/old-frontend-lessons.md` (written by a research sub-agent on 02/12, moved from a temporary scratchpad in commit `7a43809`) is the surviving output of that study, and FO `docs/model-lab/frame.md` §5.2 is its brief. Finance-main itself is in no repo here. The engine half of the old Feature Lab was ported to `finance-ml-lab/ml_lab/research/` in May (per I §0); the interface half was not.
- **Engine behaviour.** I read configuration models and policies, and ran nothing. That the listed engine capabilities work end to end on the platform worker (3-class routes, chained stages, long/short) rests on J and on engine tests I did not run.
- **Production facts.** No database was read. Coverage, history depth, the scorecard's date range and what is installed are taken from the docs and from G and H.
- **Linear and Notion.** I did not read them directly; I rely on G and H.
- **A label-side row filter in ML** (needed for the "fall less" target): not found by a quick search; not proven absent.
- **Free delisting sources.** I name none, because I could not check one.
- **Legal.** Whether long/short, analyses or ratings tests change the counsel questions is outside what I can judge.
