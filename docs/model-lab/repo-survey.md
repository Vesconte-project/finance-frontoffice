# Model Lab repo survey (2026-12-02)

Read-only survey of the canonical clones on `main`. No repo edited, no PR, no production data, nothing executed except `grep`, `sed` and `python3 -I` on local JSON. Inputs: `frame.md` (§5 checklist, ladder §5.4) and `old-frontend-lessons.md` (§6).

Heads read: backend `d6f2ea1` (installed `33bb980`; the delta is #127, lifecycle ranking only) · orchestrator `c5b3b38` · ml-lab `6c27ea2` · strategy-lab `21a4a3b` · backtest `a825759` · feature-store `334ac6b` · model-registry `a4d519a` · data-ops `036b5b4` · frontoffice `079e67f`.

Ladder (frame §5.4): **1** served · **2** stored, not served · **3** computed, not stored · **4** derivable from stored data · **5** needs engine work · **6** needs data.

## 0. What I read

| Source | Depth |
|---|---|
| Frame, old-frontend study | Full |
| Linear ENG-259 | Description full. Comments: first page (50, 30/11–01/12) full; second page (50, 08/11–30/11) headings of all 50 and 5 comments in full (30/11 hold-out design and review, wave status, regime fix, calm/volatile). Third page (older than 08/11) **not read**. |
| Root `AGENTS.md`, each repo's `AGENTS.md` (head, "deliver and stop" block) | Backend, orchestrator, backtest, ml-lab, frontoffice read; the other four only skimmed by file listing. `agent-startup.md` **not read**; I took no station reservation because the brief says research only. |
| READMEs | Orchestrator full; ml-lab full; backtest full; strategy-lab headings and grep; model-registry lines 43–244; feature-store lines 57–196 and 725–763; backend, frontoffice, data-ops READMEs **not read** (used `docs/` instead). |
| Backend | `app/model_lab_api.py`, `model_lab_results.py`, `model_lab_runs.py`, `model_lab_execution.py`, `model_lab_pricing.py`, `model_lab_compiler.py` all full. `platform_artifacts.py` lines 1–60 and 160–300. `sql/.../V10__model_lab.sql` full, V13 grep. `docs/model-lab-api.md` lines 60–283, `docs/model-lab-translation.md` lines 1–60, `docs/listing-lifecycle-publication.md` first 50 lines. `docs/api-contract.json` and `docs/openapi.json` by route grep. |
| Orchestrator | `platform_exports.py`, `platform_child.py` full; `platform_market.py` lines 1–200; `worker.py`, `adapters.py` by grep and short ranges; `docs/runtime_composition.md` first 120 lines. |
| ml-lab | `training/metrics.py`, `cross_sectional_metrics.py`, `splits/purged.py` (head), `config.py` (diagnostics, split, purge), `diagnostics/runner.py` (diagnostic list and mcpt), `training/runner.py` lines 1360–1430 plus greps. Not read: `decay/service.py` beyond greps, `preprocessing`, `labels`, `predictions`, `inference`. |
| strategy-lab | `diagnostics/signal_quality.py` first 150 lines, README by headings. Not read: `signals/construct.py`, `exposure_state`, `sweeps`. |
| backtest | `metrics/performance.py` full, `market_data/prices.py` full, `robustness/workflow.py` and `cli.py` (robustness report builder, lines 1300–1470) in part, `engine/returns.py` by grep. Not read: `engine/simulator.py`, `comparison/workflow.py` bodies. |
| feature-store / data-ops | Snapshot contract and lifecycle selection (feature-store); lifecycle and market-history docs by grep (data-ops). Code of builders **not read**. |
| model-registry | README sections only; `src/` **not read**; the ADR in Notion **not read**. |
| Frontoffice | `docs/api/model-lab.md` full, `lib/model-lab/contract.ts` full, `backend-source.ts` full, thesis page and test page (head), `RunProgress`/`TestsTab` by grep. Fixtures **not read**. |
| Finance-main | Not in this brief; I rely on the old-frontend study for it. |

---

## 1. Canary trace (`e9cba75a-1182-4a0e-8604-331f284c33b6`)

**What it was.** Test "rise, my stocks (EUA), two weeks" (Linear 01/12 21:16: "Run test (rise, my stocks EUA, two weeks)"). The earlier canaries used `["AAPL"]`, 15 `contract_features`, horizon 10, model forest (comments 01/12 13:08 and 13:52); the third canary's exact tickers and model are not in the comments, so I assume the same shape. One variant. **Kind: K2 + K3 chained** (trained walk-forward model, then rules, then a backtest). **Panel shape: single-asset timing** (hold AAPL or cash). The draft schema only allows `universe='picks'` (`model_lab_compiler.py:345-352`), so a cross-sectional panel cannot be requested at all. I did not read production data, so I cannot confirm anything about this job beyond what the Linear comments record (complete at 21:20:49, bundle POST 200, no `platform_attempt_failed`).

**Hop by hop**

| # | Hop | Evidence | What it produces |
|---|---|---|---|
| 1 | Browser → BFF → backend `POST /v1/model-lab/runs` | `model_lab_api.py:316-375`; draft parsed by `Draft` (`model_lab_compiler.py:139-188`) | Idempotent admission, quote receipt, reservation |
| 2 | Compile | `compile_model_lab` (`:623-641`), `_apply` (`:464-575`) | One orchestrator config per variant: feature snapshot → ml-lab walk-forward (`:526-529`, purge from `embargo` `:529`) → strategy-lab route → backtest (`:563-572`). Diagnostics set at `:534-538`; causality and lead-lag audits forced strict (`:603-605`) |
| 3 | Persist | `attach_test` (`model_lab_runs.py:39-82`), `V10__model_lab.sql:44-61` | Thesis, immutable version, test row with the **draft jsonb** and pricing receipt. `execution_json` (full configs, dataset selection, template sha, backend code sha) goes on `platform.jobs` |
| 4 | Pull worker claims, downloads shards, loads scratch DB | `platform_child.py:execute_market`, `platform_market.py:153-173` | Attempt-only Postgres; **dropped after the attempt** |
| 5 | Engines run in the scratch DB | `platform_child.py:181-189` (loop over variants, each a full chain) | `ml_runs.*` (folds, per-fold train and test metrics, calibration, diagnostics, decay), `strategy_runs.*`, `backtest_runs.*` incl. a **robustness report** (`adapters.py:266` calls `finance-backtest robustness report` after every backtest) |
| 6 | Callback `variants` | `platform_child.py:70-96` | `raw_result`: ids, hashes, `audit_summary`, `runtime_lock`, `input_dataset_sha256`, `metrics_summary_json` filtered to finite numbers |
| 7 | Backend stores public result | `platform_artifacts.py:182-191` | `job_variant_results.public_result = {variant, hashes, metrics, audit_summary, dataset}`. **Metrics whitelist**: `sharpe, total_return, max_drawdown, annualized_return, volatility, win_rate, trade_count, benchmark_total_return, benchmark_days_missing, benchmark_days_total`. ML and robustness summaries are dropped here. `private_lineage` keeps ids, `snapshot_request`, `runtime_lock`, `backend_code_sha`, `template_sha256`, `input_dataset_sha256`, `execution_config_hash` |
| 8 | Export bundle | `platform_exports.py:35-85`, `:186-236` | One private zip per variant (`execution_bundle`): `predictions` (out-of-fold, with fold index, probabilities, event start/end), `strategy` (the whole signal panel with every gate column), `backtest-daily` (gross, net, costs, exposure, turnover, drawdown, equity, **plus benchmark return/equity/observed**), `backtest-positions`, `backtest-symbol-summary`, manifest with sha256 and row counts |
| 9 | Complete | `platform_artifacts.py` `complete` requires `model_summary` and `execution_bundle` per variant | Job `completed`; results expire `post_access_retention_seconds` after last access (30 days in the Nov period, Linear 30/11 20:38) |
| 10 | Read path | `GET /tests/{id}/results` (`model_lab_api.py:447-516`, `model_lab_results.py`) | Per variant: `net_return`, `sharpe`, `excess_points`, `hit_rate`, equity `series`, `dates`, `benchmark_series`, `benchmark_days_*`, reasons. **Nothing else of what steps 5–8 stored is read** (only `backtest-daily.equity/benchmark_*` and the symbol summary) |
| 11 | Frontoffice | thesis page `app/(app)/models/theses/[id]/page.tsx:46` calls `getEvidence`; `backend-source.ts:88` → `/theses/{id}/evidence`; admin candidates at `:41` and `backend-source.ts:112` | Default tab is Evidence |

**Where the chain breaks.** At hop 11, and only there.
- `GET /v1/model-lab/theses/{id}/evidence` and `GET /v1/model-lab/admin/candidates` are **routes never built**. `docs/openapi.json` and `docs/api-contract.json` list exactly nine `/v1/model-lab` routes: viewer, theses, theses/{id}, share, quotes, runs, runs/{id}, runs/{id}/cancel, tests/{id}/results. The module docstring says so (`model_lab_api.py:7-8`). Not "installed late", not "data missing".
- `admin/candidates` also has **no table**: V10 and V13 contain no candidate table, and there is no selection state anywhere in the backend.
- `evidence` has **partial data** behind it (ladder section 3): about half of `ThesisEvidence` can be filled from what is stored today, the rest has no source.
- A second break the 404 hides: the thesis page and list are built from `_summary` (`model_lab_api.py:117-123`), which hard-codes `checks_holding: 0`, `checks_total: 0`, `return_after_costs: null`, `benchmark_return: null`, `sparkline: null`, and the thesis `status` is never moved to `tested` (no `UPDATE ... status` exists; V10 allows only `draft`/`tested`, while the frontoffice type also has `watching`, `contract.ts:46`). So even with evidence served, the thesis list shows an untested thesis.
- A third: for a **single** (non-set) test the run page shows "Compare the variants" only when `run.isSet` (`RunProgress.tsx:141`). The only link to a single test's results is the thesis page's Tests tab (`TestsTab.tsx:32`), not the default tab. `/models/tests/[id]` itself works against a served route; I could not verify that it renders for the canary (no production read, and the Linear 01/12 21:25 comment says the page was not seen calling it).

**Which blocks of frame §3.2 exist for the canary, in any form**

| Block | Exists as | Where |
|---|---|---|
| Envelope: identity, claim, resolved config, hashes | Yes, **until the job is purged** | `jobs.execution_json`; `model_lab_tests.draft` (permanent) |
| Envelope: provenance | Yes, private, until purge | `job_variant_results.private_lineage` |
| Portfolio: net/gross/cost/exposure/drawdown daily | Yes, in the bundle | `backtest-daily.ndjson` |
| Portfolio: metric table | Point values only | `public_result.metrics` |
| Robustness | Computed, **thrown away** | backtest robustness report in the scratch DB |
| Prediction | Per-fold train and test metrics computed, thrown away; OOF predictions exported | `ml_runs.training_run_metrics`; `predictions.ndjson` |
| Data (coverage, dropped rows) | Computed, thrown away | `ml_runs.training_run_diagnostics` |
| Signal | Full panel exported; summary diagnostics computed and thrown away | `strategy.ndjson`; `compute_signal_diagnostics` |
| Regime | Not requested (condition `any`) | – |
| Trial ledger, hold-out | Do not exist | – |

**After retention** only `model_lab_tests` survives (draft, variant count, pricing receipt, reserved and charged cost). `job_variant_results.public_result` is overwritten with `{}` (`platform_artifacts.py:116,160,343`); the thesis API then reports every such test as `expired` (`model_lab_api.py:175`), including tests that had failed or been cancelled. **No metric, hash or provenance survives purge.**

---

## 2. Run-kind matrix

Draft grammar today: one sentence of seven closed fields, one universe (`picks`), values per parameter (1–8 values, Cartesian, ≤64 variants), diagnostics toggles, `reuse_test_id` and `register_candidate` (both blocked by preflight, `model_lab_compiler.py:392-395`), `rigor` (anything but `standard` is only a warning, `:396-397`). Every draft is the **same chain**: model → rules → backtest. There is no draft that omits the model.

| Kind | Supported today? | Ladder step | Evidence |
|---|---|---|---|
| **K1 signal / factor test (no model)** | **No.** Building blocks only | 5 (engine + compiler) and 6 for cross-sectional (needs a survivorship-safe universe) | The old Feature Lab statistics were ported into `ml_lab/research/*` (`feature_lab.py`, `feature_diagnostics.py`, `feature_scout.py`, `feature_statistics.py`: correlations, KPSS, Hurst, MI, redundancy, rolling metrics, lead-lag, causality). They run only as diagnostics **inside a training run** (`diagnostics/runner.py:499-600`) and their output lands in the scratch DB. Rank IC and top-minus-bottom exist only when `task.type='ranking'` or `label.type='cross_sectional_rank'` (`cross_sectional_metrics.py:32-35`); the compiler never emits those. IC per date needs ≥2 entities, so single-asset panels cannot have it. |
| **K2 ML training and evaluation** | **Partly.** Runs, nothing but the backtest figures is read | 3 (per-fold train/test metrics, importance, calibration) and 2 (OOF predictions in the bundle) | `training/runner.py:1376-1397` persists train and test metrics per fold; `fitting.py:352` per-fold importance; calibration bins only when `calib != none` (default `none`, `compiler :67`); purge/embargo on by default (`embargo=5`, `fitting.py:112-123`); decay by model age exists (`decay/service.py:567-600`) when `diagnostics.decay`. No base rate, no effective sample size, no seed variance (`random_seed` defaults to 42 in `config.py:547`, the compiler never sets it). |
| **K3 strategy backtest** | **Yes, with gaps** | 1 for net equity and benchmark; 2 for gross, cost, exposure, drawdown, turnover, positions; 3 for robustness report and period tables | `backtest-daily` columns (`platform_exports.py:75-77`); `compute_performance_metrics` (`performance.py:17-139`); results route reads `equity` only (`model_lab_results.py:177-190`). Timing: `exec` ∈ {signal_close, next_close, next_open}, `lag` 1–5 (`compiler :61,79`). Costs: bps both sides, analytic. |
| **K4 walk-forward, out-of-sample, hold-out** | **Walk-forward yes (inside every run); hold-out no** | 3 for fold table; 5 for hold-out | `split.type=walk_forward`, train 504, test 63, step 63 (`compiler :526-529`); fold table in `ml_runs.training_folds` (scratch). Strategy reads only `walk_forward_test` predictions. `hold_out={not_available, not_built, applied:false}` (`model_lab_results.py:62-63`). No code in orchestrator, engines or backend mentions a hold-out (grep, empty). |
| **K5 parameter sweeps** | **Yes** (Cartesian, 1–64) | 1 per-variant net/Sharpe/excess; 5 for trial accounting, selection adjustment, plateau/neighbour, failed variants | `variants_of` (`compiler :444-448`); sweep dimensions served (`results.dimensions`). A sweep is N independent chains (`platform_child.py:181`), failure of one fails the job (`orchestrator README`), so no failed-member record. Variants share dates by construction only when shards are shared; `shared_axes` checks (`model_lab_results.py:335-360`). |
| **K6 regime and stress** | **Partly** | 1 regime filter on/off (`calm`, `volatile`); 3 per-regime performance and cost grid; 5 for stress runs, episodes, days/spells | `vix_regime_high` overlay with the run's own feature lag (`compiler :263-276`, orchestrator README "Day D never uses the VIX of day D"). `falling/rising/pullback` blocked (`:388-390`). Backtest report builds per-regime tables (`cli.py:1335-1400`, track-B) and cost/slippage grid (`workflow.py:78-170`) but only via a flat regime state, and nothing is exported. No `+1 day delay` or named-episode stress. Regime days/spells not recorded; suppressed rows counted (`strategy_lab/signals/regime.py:210`) but dropped with the scratch DB. |
| **K7 comparisons and ablations** | **No** | 4 for A-vs-B on stored equity series; 5 for paired difference, intervals, config diff, ablation ladder | `reuse_test_id` blocked. ml-lab `compare` and backtest `comparison` rank runs by one metric (`ml_lab/comparison/service.py`, `backtest/comparison/workflow.py`); neither is paired. Draft cannot express "remove one component" except by sweeping a parameter. |
| **K8 live, paper, monitoring** | **No for Model Lab** | 5 | Orchestrator has `DailyInferenceWorkerPayload` (`worker.py:143`) and ml-lab has `inference/service.py`, but Model Lab never registers (`_check_compiled` `:587-588`), frontoffice watch/alerts routes are absent, registry is deferred (Linear 01/12 13:10: "o registry está adiado por decisão do Francisco"). ENG-199/201 not built. |
| **K9 panel / consensus** | **No** | 5 | `strategy_lab/routing/panel_consensus.py` exists; the frontoffice doc itself says orchestrator wiring to load a panel from stored runs is not built (`docs/api/model-lab.md`, "Engine pieces"). `/panels`, `/library` absent. |

**Panel shapes.** Single-asset timing: supported (`picks`, pooled model across the chosen tickers with one-hot identity, `template :entity_identity`). Allocation basket: `pmode ∈ {target, equal}` over the picks, not an optimiser. Cross-sectional selection: **not supported** (only `picks`; `us/eu/apac/covered/watchlist` are blocked `compiler :351-352`; the translation doc notes the only preset "tem viés de sobrevivência, ENG-82", `model-lab-translation.md:35`).

**Old q-series coverage (from the old-frontend study §7, rechecked against the compiler's `PARAMS`).** Expressible now: q01 a/c, q02, q09–q11 (confidence rules), q16/q17 (hysteresis via `exitgap`), q25 (horizon), q30/q31 (decay gate `decay`), q04 a/e partly (`calm`/`volatile`, `lag`/`exec`). **Not expressible** (strategy-lab has the control, compiler has no parameter): action bands q13–q19 (`action_trigger`), vol-conditioned exposure scaling q22–q24 (`exposure_state`), core+overlay q40, state persistence q41, reliability proxy q28–q34, adaptive/environment bands q19/q20, ablation ladder q33, per-asset replication q32/q42 (a pooled model is trained once; replication means N tests), PnL by size of change q35–q39 (positions are exported, so ladder step 4, no block exists).

---

## 3. Data-contract coverage

One row per item. "Produced / stored / served" in that order. Owner = repo that has to change.

### 3.1 The things early systems lack (frame §3.5)

| Item (questions) | Produced | Stored | Served | Ladder | Evidence | Owner | M/N |
|---|---|---|---|---|---|---|---|
| **Trial ledger** (O1–O3) | Test rows at admission: thesis, version, draft, `variant_count`, time | `model_lab_tests` (survives purge) | No | **4**, but incomplete: no per-thesis counter, a null `thesis_id` opens a new thesis and resets any count; quotes not counted; outcome (failed/cancelled) is lost at purge (`model_lab_api.py:175`); no "family" key linking related theses; proposed `model_lab_explored_points` table (Linear 30/11 10:47) **not written**; no selection-adjusted figure anywhere | backend (migration), orchestrator (set outcomes) | M |
| **Hold-out reservation and access log** (O2, S4) | – | – | `not_built` | **5** | Design in Linear 30/11 10:47/10:54 (dates at admission, sealed `holdout_bundle`, reveal route, two tables); decisions A and B for the founder still open. With defaults (`history=3` years, `train=504`) out-of-sample is about 250 sessions, so the proposed minimum (max of 12 months and 20% of test) leaves **no tuning period** and `applied=false` is the default outcome *(inferred from `compiler :55,61,526-527`)* | backend + orchestrator + ml-lab | M |
| **Intervals and n** (P2) | Point estimates; MCPT p-value and robustness suite exist but are off (`mcpt` never enabled by compiler); subsample/perturbation null baseline in `robustness_validation.py:106-` | – | No | **5** | `performance.py:17-139`: every metric a scalar. Undefined values become 0: `_safe_float` (`:9-14`) and `sharpe = 0.0` (`:41`); the backend then withholds with a reason (`model_lab_results.py:244-254`) | backtest (bootstrap), ml-lab | M |
| **Effective independent observations** (P2) | No | No | No | **5**, trivially derivable as `days / horizon` once the horizon and effective days are stored | grep for effective sample/HAC/Newey/deflated in the three engines: nothing | backtest | M |
| **Gross and cost series** (P3, C1) | Yes, daily | Yes, in the bundle | No (equity only) | **2** | `backtest-daily` columns `gross_portfolio_return, transaction_cost, slippage_cost, total_cost` (`platform_exports.py:76-77`); totals `gross_portfolio_return`, `total_cost`, `total_cost_drag` in the engine metrics (`performance.py:120-127`) but dropped by the whitelist (`platform_artifacts.py:185-186`) | backend | M |
| **Effective period and dropped rows** (Q2) | Effective first/last date: yes (daily rows). Rows lost to warm-up, label horizon, price gaps: computed (`training_run_diagnostics.rows_after_*`) | Dates in bundle; counts only in the scratch DB | `dates` served | **4** for period, **3** for dropped rows | `returns.py:89` silently `dropna`s rows with no forward return; no count anywhere | ml-lab export, backend | M |
| **Timing contract as data** (L1) | Yes in config | `draft.values` (`lag`, `exec`, `embargo`), `execution_json` | No | **2** (draft is permanent, resolved config until purge) | `compiler :530,564,529`; `ml timing` block `decision_time_policy`, `feature_lag_days`, availability suffix in template | backend | M |
| **Listing lifecycle events, delisting return** (L2, L3) | Lifecycle registry (data-ops) with suspensions and reasons | Registry; `excluded_entities` and `lifecycle_revision` in the dataset manifest | Not in results | **6** | `listing-lifecycle-publication.md`: "No delisting, last-session or listing date exists yet (gap 3 is deferred)". Publisher excludes suspended names from **new** datasets (`platform_datasets.py:258`), e.g. the six US names suspended on 30/11, and the exclusion list is **not kept** in the per-run context (`model_lab_execution.py:32-37`). Engine: a name with no forward price is dropped, no terminal return (`returns.py:89`) | data-ops, backend | M for cross-sectional |
| **Exposure series, same-exposure comparator** (P4) | Exposure daily (`gross_exposure`, `net_exposure`, `active_symbol_count`); comparator not computed | Exposure in bundle | No | Exposure **2**; comparator **4–6** (derivable from stored exposure and benchmark return, but "cash earns 0" is a decision and there is no cash-rate series) | `platform_exports.py:76`; no cash rate in `source_cache.market_price_daily` | backtest, backend | M |
| **Failed and abandoned variants** | Failure code and stage for the whole job | `jobs.result_json.failure` | `failure.code` on run and thesis tests | **1** for job; **5** for per-variant (a set stops at the first failing variant, `platform_child.py:181-189`) | `model_lab_api.py:178`; set contract (orchestrator README) | orchestrator | N |
| **Snapshot identity strong enough to re-run** (V2) | Dataset sha256, universe sha256, cutoff, `runtime_lock` (3 engine SHAs), backend code SHA, template sha, execution hash | `private_lineage` until purge | Not served; frontoffice `Lineage` type exists, backend returns `lineage: null` (`model_lab_api.py:186`) | **2** until purge, then lost | `platform_artifacts.py:192-214`. Feature-store snapshot id is a name+version; row-level content hash is the dataset sha (`feature-store README` data_contract; export sidecar `data_sha256`) | backend | M |
| **Benchmark type** (price vs total return) | Backtest uses `price_column='close'` for strategy and benchmark (`template`), the `outperform` label uses `adj_close` for the benchmark leg (`reference_price.py:24`) | Not recorded | Not served | **5** (record) | Price vs total return is not stated anywhere in the result. `adj_close` is the dividend-adjusted series in the feature-store (README line "Analytical price series use `adj_close`"). **Possible inconsistency** (stock `close` vs benchmark `adj_close` inside one label): needs a check by the ml-lab/orchestrator owner. Marked *inferred*. | backtest, orchestrator | M |
| **Read paths** | – | – | – | see §1 | `evidence`, `notes`, `watch`, `library`, `panels`, `alerts`, `admin/*` absent | backend | M |

### 3.2 Old-frontend §6 views

| View / block | Needs | Status | Evidence |
|---|---|---|---|
| Run list: effective period bar | effective start/end, days | **4** (dates in bundle until purge) → needs durable summary | `results.dates` |
| Run list: excess with whisker, worst drop | interval; `max_drawdown` | worst drop **2** (`max_drawdown` is whitelisted and stored, not served); whisker **5** | `platform_artifacts.py:185` |
| Run list: "trial n of m", snapshot date, cautions | ledger; dataset cutoff; `findings[]` | ledger **4**; cutoff **2**; findings **5** (envelope has no `findings`) | §3.1 |
| Block 1 claim strip: sentence, universe, period used, benchmark, costs, timing | draft and config | **2/4** (draft permanent) | `model_lab_tests.draft` |
| Block 2 outcome: equity, benchmark, gross dotted, drawdown, exposure, same-exposure, monthly histogram | daily series | equity/benchmark **1**; gross, drawdown, exposure **2**; monthly **3** (backtest report) and **4**; same-exposure **4–6** | `platform_exports.py:75-77`, `cli.py:1306-1308` |
| Block 3 how sure: interval + n, strip of resampled outcomes, ledger, hold-out bar, in vs out per fold | | interval **5**; resampled strip **5** (MCPT/bootstrap off); ledger **4**; hold-out **5**; per-fold train/test **3** | `runner.py:1376-1397` |
| Block 3: `ordering` (rank IC, stability, top−bottom bps, positive periods, permutation p) | cross-sectional metrics | **5** for the model types we run; orchestrator even filters them into the worker result (`worker.py:38-45`) and the backend discards them (`docs/model-lab-api.md`: "não fazem parte de TestResults e o backend não as guarda") | |
| Block 3: checks that tried to break it (placebo, causality, lag stress, counts) | audit counts | causality + lead-lag audit **2** (`public_result.audit_summary`, `validated=True` required to publish, `research_audit_projection.py`); placebo label shift **not found** in ml-lab (grep: no `placebo`/`shuffle`); lag stress **5** | `platform_artifacts.py:177-181,191` |
| Block 4 when: calendar years, regimes, episodes | daily + regime labels | calendar years **3/4**; per-regime **3** (flat state only); regime days/spells **5**; episodes (named) **6** (need list) | `workflow.py:333-420`, `cli.py:1335-1400` |
| Block 5 why: contributions, importance per fold, calibration, IC by horizon, top-days share | | contributions **2** (`symbol_summary` in bundle: `total_contribution`, `hit_rate_when_active`); importance per fold **3**; calibration **3** only if `calib` set, else **5**; IC by horizon **5**; top-day share **4** | `performance.py:233-274`, `fitting.py:352` |
| Block 6 tradability: gross/cost/net per year, break-even cost, delay slope, turnover | | cost grid **3** (computed, dropped: `compute_cost_slippage_scenarios`); break-even **4** from the grid; delay **5** (`exec` sweep only as a user dimension); turnover **2** (`turnover`, `total_turnover`, `avg_turnover`); capacity **6** (no volume/impact model in results) | |
| Block 7 data: entities per date, lifecycle, dropped rows, benchmark completeness | | benchmark completeness **1** (`benchmark_days_missing/total`); coverage per date **4** (price shards days bitmap in manifest, `compiler _sessions`); lifecycle **6**; dropped rows **3** | `model_lab_results.py:197-214` |
| Block 8 receipt: config hash, snapshot, commits, seeds, lineage, registry stage | | **2** until purge; seeds implicit (42); lineage stage ids point at scratch-DB rows that no longer exist; registry **absent** | `platform_artifacts.py:192-214` |
| Sweep set view: dot strip, chance line, plateau, failed members, PBO | | strip **1** (per-variant `net_return`, `sharpe`); chance line **5**; plateau **4** (needs neighbour definition); failed members **5**; PBO **5** | |
| Compare | comparability facts, paired difference | facts **4** (dates, benchmark symbol, dataset sha, cost choices in stored data); difference **4**; interval **5** | |
| Model card, candidate review | evidence summary, registry state | **5** and absent tables | `V10`, `V13` |

### 3.3 Permutation p-values and causality checks the old engine had

| Old capability | In our code | Used by Model Lab? |
|---|---|---|
| Monte-Carlo permutation (label/block) p-value | `ml_lab/research/mcpt.py`, diagnostic `mcpt` (`diagnostics/runner.py:415-460`); persists `mcpt_p_value` metric (`runner.py:465-478`) | **No.** Compiler turns on `feature_scout`, `decay_analysis`, `robustness_suite` only; the causality and lead-lag audits are forced. `mcpt` is not enabled, and its p-value is filtered out by the backend whitelist |
| Bootstrap / perturbation / subsample / temporal-split robustness | `robustness_validation.py:106-187` (suite incl. null baseline) | Only if `diagnostics.robust=true`; result stays in scratch |
| Feature causality audit (recompute on truncated data) | `research/causality_audit.py`, `lookahead_audit.py`; forced **strict** (`compiler :603-605`) | **Yes.** A run cannot publish unless `audit_summary.validated` (`platform_artifacts.py:177-181`). Counts are stored in `public_result.audit_summary`; never served |
| Placebo label shift, lag stress | Not found | No |
| Timing contract + effective dates | `timing` block in config, strict availability contract (`template`); feature lag applied to the regime flag | In config; not in any result |

---

## 4. Things that cannot be added later

Everything below is lost when the job is purged (30 days after last access, Nov policy) or was never computed at run time. Rows marked **now?** say whether we record it today.

| Field | Why it cannot be rebuilt | Recorded now? |
|---|---|---|
| Per-test **outcome** (completed / failed / cancelled / failure code) and the set outcome per variant | After purge the test reads `expired` and the job row is gone (`model_lab_api.py:175`, `V10 job_id ON DELETE SET NULL`) | **No** (only in `jobs`) |
| Per-variant **metric summary** (total, gross, cost, net, benchmark total, drawdown, Sharpe, days, turnover, exposure mean) | `public_result` is blanked at purge (`platform_artifacts.py:116,160,343`) | Until purge only |
| **Effective period**, trading days, rows before/after each filter | Dates only in the bundle; row counts only in the scratch DB | Dates until purge; counts **no** |
| **Trial ledger fields**: trial index in thesis and in family, set size, outcome, key linking related theses | A later migration can number existing rows by `created_at`, but it cannot recover tests whose job was purged (outcome lost) or quotes viewed | Partly (`variant_count`, `created_at`, `draft`) |
| **Hold-out dates** and each time they are opened | They exist only if fixed at admission and in the definition hash (Linear 30/11 10:54 point 1) | **No** |
| **Provenance durable copy**: dataset sha, cutoff, `excluded_entities`/`lifecycle_revision`, runtime lock (3 SHAs + orchestrator), backend code SHA, template sha, `execution_config_hash`, explicit seed | `private_lineage` goes with the job; manifest exclusions are dropped from the retained context (`model_lab_execution.py:32-37`); seed is the ml-lab default 42, not in `config_json` | Until purge |
| **Benchmark type** (price vs total) and cash assumption | A fact about the run, nowhere in the result | **No** |
| **Per-fold train and test metrics**, base rate, importance per fold, calibration bins, decay report | Scratch DB, dropped with the attempt (`platform_market.py:333`) | **No** (OOF predictions in the bundle let test-side metrics be rebuilt until purge; train side cannot) |
| **Backtest robustness report** (cost grid, monthly/quarterly, drawdown episodes, time slices, concentration, per-regime) | Computed after every backtest (`adapters.py:266`); stored only in the scratch DB and attempt directory | **No** |
| **Audit counts** (causality/lead-lag tests, failures, unchecked) | In `public_result.audit_summary` | Until purge |
| **Regime suppressed rows, regime flag per date** | `strategy.ndjson` has `regime_label/regime_action` | Until purge (in bundle) |
| Gate/suppression counts per rule | `strategy.ndjson` columns | Until purge |
| **Dataset exclusions and lifecycle state at run time** (survivorship fact: "these names were suspended on this date") | Lifecycle is current-state; the manifest is per publication | Dataset manifest only |
| **Registry linkage** (candidate id, bundle id) | `V10` comment says versions live in the registry linked by `(job_id, variant)`; the compiler forbids registry (`:587-588`); registry deferred | **No** |

Rule of thumb for the planner: the **bundle** is the right place for bulky series (it already expires and costs storage); the **durable table** is the right place for everything on this list (scalars, hashes, counts, outcome).

---

## 5. Recommended backend build order

Size: S ≤ 2 days, M ≤ 1 week, L > 1 week of one agent. Owning repo first. The frame's order (read path → ledger and record → robustness → hold-out → prediction and data → compare/card/review) holds; I only move durable storage ahead of everything that adds fields, because §4 loses data with every run.

| Phase | Items | Owner(s) | Size | Depends on |
|---|---|---|---|---|
| **P0 Make the canary visible** | (a) `GET /theses/{id}/evidence` minimal: asOf, snapshot id/hash and cutoff from `private_lineage`, `performance.series` from the bundle (net, benchmark; baseline = null with reason), `stats` from the whitelisted metrics (`total_return`, `max_drawdown`, `sharpe`, `benchmark_total_return`), `contributions` from `symbol_summary`, `coverage` from selection symbols, `checks=[]`/`limits` named, `ordering=null`, `history=[]`, `watch` defaults. (b) `GET/POST admin/candidates` returning an empty list until the table exists (`candidates: []` is truthful; POST stays 501/404 and the frontoffice marks it). (c) Move thesis `status` to `tested` and fill `_summary` (`return_after_costs`, `benchmark_return`, `sparkline`) at completion. (d) Link single tests to results in the run page. Another agent owns the 404 fix; **coordinate rather than duplicate** | backend; frontoffice (d) | S–M | none |
| **P1 Durable run record** | New platform migration (`V14`, discuss with server agent as in Linear 01/12): `model_lab_variant_results` keyed by (test, variant): outcome, failure code, effective start/end, trading days, entities, rows before/after filters, gross/cost/net totals, benchmark total and type, max drawdown, exposure mean, turnover, `config_hash`, `execution_hash`, dataset sha/cutoff/`lifecycle_revision`, runtime-lock SHAs, backend SHA, seed, audit counts. Written by the backend at `complete` from data it already has; orchestrator adds the few missing fields to `raw_result` | backend (migration + writer), orchestrator (`raw_result` fields) | M | server-agent review of grants and deletion with thesis/account |
| **P2 Trial ledger** | Columns on `model_lab_tests` (`trial_index_in_thesis`, `family_key`, `set_size`) assigned in `attach_test` under the existing thesis `FOR UPDATE` lock; `trials_on_thesis`, `trials_in_family` served on thesis/results; never decremented; outcome preserved by P1. Selection-adjusted figure (deflated Sharpe style) needs the interval from P4 | backend | M | P1 |
| **P3 Serve what is stored** | Extend `read_bundle` and the results model with gross, cost, exposure, drawdown and turnover series, `max_drawdown`, `annualized_return`, drawdown episodes and calendar-year/month tables computed **in the backend from the stored daily rows** (FV-06 requires backend), same-exposure comparator with a stated definition (§6 Q6). Add `findings[]` (benchmark days missing, dropped rows, regime suppressed rows) | backend | M | P0 |
| **P4 Intervals and n** | Block bootstrap (documented block length, seed recorded) for total return, excess and Sharpe; effective n = days / horizon overlap; stop returning 0 for undefined (`performance.py:9-14,41`); export as `backtest-summary.json` bundle member | backtest (compute), orchestrator (export), backend (validate and serve) | M | P1 |
| **P5 Export the computed-and-dropped** | Add bundle members for: backtest robustness report (already built), ml-lab per-fold train/test metrics and base rate, per-fold importance, calibration bins (turn `calib` bookkeeping on when diagnostics ask), decay-by-age report, training diagnostics (`rows_after_*`), strategy gate counts. No new computation except base rate | orchestrator (`platform_exports.py` DATASETS), ml-lab/backtest/strategy-lab (stable JSON output), backend (size limit `MAX_MEMBER_BYTES`) | M | P1 |
| **P6 Hold-out + reveal** | Admission records dates in `execution_json` and definition hash; worker writes `holdout_bundle` separately; results show `hold_out={status:sealed,…}`; reveal route and `model_lab_holdout_reveals`/`explored_points` tables per Linear design; `seen_before` by overlapping dates and universe; exclusion from artifact download routes. Needs decisions A/B and the longer default history (§6 Q3) | backend, orchestrator, ml-lab (split with reserved tail) | L | P2, P1; founder A/B |
| **P7 Robustness and sweep extension** | Cost multiplier and break-even table (from the stored grid, S); delay stress and `exec`-neighbour (re-run only rules and backtest on stored predictions: orchestrator re-entry, M–L); sub-period table (derivable); sweep: failed-variant rows, neighbour table, distribution, selection-adjusted headline | backtest, orchestrator, backend | M–L | P3, P4, P2 |
| **P8 Data block and survivorship** | Keep `excluded_entities` and lifecycle revision in the retained context; `named limit` string "universe is a list of tickers you chose, built from today's registry" in the envelope (S); delisting dates and terminal returns (source needed: **data-ops gap 3**); point-in-time index membership (no source today) | backend (S), data-ops (L), feature-store | S now, L later | P1 |
| **P9 Regime block** | Regime label per date (`regime_label`), days and spells per regime, suppressed rows, transitions; `falling/rising/pullback` need market-level flags in the feature-store (`❌ coluna`) | strategy-lab/backtest (per-regime report exists), backend, feature-store | M | P3, P5 |
| **P10 Compare** | `GET compare?a=&b=` with comparability facts (period, dataset sha, benchmark symbol/type, cost and timing choices), config diff of two drafts, paired daily difference and interval | backend (reads P1, P3, P4) | M | P3, P4 |
| **P11 Prediction layer for cross-sectional / K1** | Feature-lab as a draft kind that skips the model (staircase buckets, IC by date, IC by horizon, coverage) and a survivorship-safe universe; compiler `Draft` discriminator, new orchestrator step list | ml-lab, backend compiler, orchestrator, data-ops | L | P8 (universe), P4 |
| **P12 Candidates, model card, registry link** | `model_lab_candidates` table (selection, review, checks); registry registration from a completed variant (`source_backtest_run_id`, `source_robustness_report_id` must point at durable objects, not scratch ids); ADR read first | backend, model-registry, orchestrator | L | P1, P5, ENG-199 |
| **P13 Live and panels** | Library from stored runs, panel loader in orchestrator, daily inference with known-at stamps, drift and alerts; `DailyInferenceWorkerPayload` is the starting point | orchestrator, strategy-lab, ml-lab, backend | L | P12, ENG-201 |

Also small and independent: **S** — fix the `volatility/win_rate/trade_count` whitelist names (backtest emits `annualized_volatility`, `hit_rate_daily`, no `trade_count`; `platform_artifacts.py:185` vs `performance.py:83-126`), and map the run `failure.code` into the frontoffice `Run` type.

---

## 6. Open questions that need a product decision

| # | Question | Recommendation |
|---|---|---|
| 1 | The route `evidence` mixes frame blocks and the old five "checks". Which checks are real now? | Serve only checks we can compute from stored series (costs drag vs benchmark, sub-periods, recent window), mark `robust` and `baseline` as `not_available` with the reason until P4/P7, and render "N of M checks hold" with M = the checks that exist, never 5. Do not fake the others. |
| 2 | Durable summary after purge (30 days from last access). Keep indefinitely? | Yes, scalars and hashes only, deleted with the account. The bulky bundle keeps expiring. Without it the ledger and every cited result vanish (§4). |
| 3 | Hold-out defaults (Linear decisions A and B). The default draft leaves about 250 out-of-sample sessions, so a 12-month minimum can never be met. | A: `applied=false` with the warning, as proposed. Add: raise the **default history** to ≥ 6 years for any run that wants a hold-out, and show the cost in the quote. B: serve unsealed results only on plan `internal`, labelled "tuning result, optimistic", hold-out mandatory before `research.ai` is `released`. Falsification: if > 50% of runs come back `applied=false`, change the defaults, not the rule. |
| 4 | Scope of the trial ledger: thesis, account or family? | Family key = hash of (account, asset set, label type, rules family), so a new thesis for the same idea does not reset the count. Count submitted variants including failed ones; do not count quotes. Not user-resettable. Show raw count; show effective count only after correlated-variant clustering exists. |
| 5 | Which panel shapes will the Model Lab promise? | Declare `panel_shape` in the envelope now (`single_asset_timing` for `picks` with one ticker, `basket` for several). State plainly that cross-sectional statistics do not exist yet. Build K1 and rank statistics only after the universe has delisting data (P8, P11). |
| 6 | Same-exposure comparator definition (P4 in the frame). | Two figures, both labelled: (a) the benchmark held on the days the model was invested (isolates timing skill) and (b) the benchmark scaled to the average exposure with cash at 0% (stated). Pick (a) as the headline comparator for long/flat timing. Needs no new data; the cash-rate version waits for a cash series. |
| 7 | Price versus total return. Backtest uses `close`, one label leg uses `adj_close`. | Record the benchmark type on every run now (`price`). Ask the ml-lab/orchestrator owner to confirm or fix the label mismatch before the next canary. Offer total return only when the strategy side can use `adj_close` too. |
| 8 | What does `rigor` mean? It is accepted and ignored today. | Map it to the diagnostic set: quick = audits only, standard = + robustness suite and mcpt, thorough = + bootstrap intervals, cost/delay stress. Price it in the quote. Stops the user paying for checks that are not run. |
| 9 | Stress and delay runs: re-train or re-simulate? | Re-simulate from the stored predictions (rules and backtest only). It is cheap, honest about what is stressed, and avoids a second training. Requires an orchestrator re-entry path (P7). |
| 10 | Where do derived metrics live? | In the engines (backtest owns metric definitions), exported as one summary object; the backend validates and serves, derives only slices of stored daily rows. Keeps FV-06 and avoids two metric definitions. |
| 11 | Registry linkage while the registry is deferred. | Record durable identifiers now (variant row id, bundle sha, report object) so the registry's `source_backtest_run_id` and `source_robustness_report_id` can later refer to something that exists. Right now they would point at dropped scratch rows. |
| 12 | Sets: one variant failing fails the job, and pricing assumes shared training. | Decide whether a partial set is publishable (frame: failed variants must stay visible). Recommend publishing completed variants with the failed ones recorded. Separately reprice or implement shared training: the quote charges per distinct model (`model_lab_pricing.py:1-9,53-60`) while execution trains each variant (`platform_child.py:181`). |

---

## 7. Contradictions between repos, and places where a README claims more than the code

1. **Quote prices shared training, execution does not share it.** `model_lab_pricing.py` charges "per distinct model trained in the variant tree" and computes a `naive_total`; `execute` runs a complete chain per variant, and `reuse_test_id` is blocked (`compiler :392-393`).
2. **Metric names.** The backend whitelist keeps `volatility`, `win_rate`, `trade_count` (`platform_artifacts.py:185-186`); the backtest emits `annualized_volatility`, `hit_rate_daily`, and no trade count (`performance.py`). These keys are always absent.
3. **Thesis status.** Frontoffice `ThesisStatus` includes `watching`; V10 allows only `draft`/`tested`; nothing ever sets `tested`.
4. **V10 header comment** says a test's model versions live in the registry, linked by `(job_id, variant)`. No code does that and the compiler forbids it (`_check_compiled`). The orchestrator README says it "optionally registers"; Model Lab never does.
5. **Lineage ids.** `private_lineage` keeps `ml_run_id`, `strategy_run_id`, `backtest_run_id`, but those rows live in a scratch database dropped after the attempt; the frontoffice `Lineage.stages[].id` and the registry's `source_*_id` fields cannot resolve.
6. **ENG-259 is "Done" in Linear** while evidence, notes, watch, library, panels, alerts, admin shared/candidates/pipeline are unbuilt. The frontoffice doc states it correctly; the issue state does not.
7. **ml-lab README** ("frozen"): the cross-sectional metrics (`rank_ic`, `mcpt_p_value`, …) are wired through the orchestrator (`worker.py:38-45`) and the frontoffice `OrderingMeasures` type, but no run the compiler can produce computes them.
8. **Hold-out.** The frontoffice says nothing is held back; the backend `docs/model-lab-api.md` says the same (`applied:false`). Consistent, but the product copy of the thesis ("out of sample") should not be read as a hold-out.
9. **Backtest robustness report** runs after every backtest (`adapters.py:266`), and the registry's `validated_candidate` requires `source_robustness_report_id`; the Model Lab throws that report away. Wasted compute and a missing evidence object.
10. **Universe.** Translation doc: the only preset is survivorship-biased (ENG-82). The publisher now also excludes suspended names from new datasets, so dead companies are being removed from the research universe, not added.
11. **Seed.** Reproducibility fingerprints exist in ml-lab (`reproducibility/fingerprint.py`) but the compiled config never sets `random_seed`; the seed is the library default.

---

## 8. Gaps by kind (ladder rows for the planner)

| Kind | Block / field | Questions | Status | Owner | M/N |
|---|---|---|---|---|---|
| K3 | gross, cost, exposure, drawdown, turnover series | P3, P4, D2, D4, C1, C2 | 2 | backend | M |
| K3 | metric table with interval, n | P2 | 5 | backtest | M |
| K3 | same-exposure comparator | P4 | 4–6 | backtest/backend | M |
| K3 | calendar year, monthly, episodes | S1, D1, D3 | 3 | backtest → bundle | M |
| K3 | cost grid, break-even | C1, C3, S3 | 3 | backtest → bundle | M |
| K3 | delay stress | S3 | 5 | orchestrator | M |
| K3 | benchmark type, cash assumption | P1 | 5 (record) | backtest | M |
| K2 | per-fold train and test, base rate | S4, L4 | 3 | ml-lab → bundle | M |
| K2 | importance per fold | A2 | 3 | ml-lab → bundle | M |
| K2 | calibration bins | P7 | 3 (only if `calib`) | ml-lab | N |
| K2 | seed variance | S7 | 5 | ml-lab | N |
| K2 | effective sample | P2 | 5 | ml-lab/backtest | M |
| K4 | fold table with in/out side by side | S4 | 3 | ml-lab → bundle | M |
| K4 | hold-out reservation and access log | O2 | 5 | backend + orchestrator | M |
| K5 | trial count, selection-adjusted figure | O1, O3 | 4 / 5 | backend | M |
| K5 | failed members | O1 | 5 | orchestrator | N |
| K5 | plateau / neighbour | S2 | 4 | backend | M |
| K6 | regime days, spells, label per date | G1, G3 | 4 / 5 | strategy-lab, backend | M |
| K6 | named episodes | G2 | 6 (list) | product | M |
| K7 | comparability facts, paired difference | K7 | 4 | backend | M |
| K1 | IC, buckets, IC by horizon, coverage | K1 | 5 / 6 | ml-lab, data-ops | M |
| K8, K9 | all | – | 5 | orchestrator, strategy-lab | N |
| all | provenance, outcome, ledger durable | V1–V4, O1 | 2→lost at purge | backend | M |
| all | lifecycle, delisting | L2, L3 | 6 | data-ops | M (cross-sectional) |

---

Token use: roughly 0.9M tokens processed over about 110 tool calls (fresh reading ≈ 250k, the rest re-read context); well under the 15M budget.
