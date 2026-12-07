# N. Decisions for the Model Lab redesign (2026-12-05, night)

Decision agent, read-only. Nothing was edited, committed, pushed or run against production. Nothing was created in Linear or Notion. Authority: Francisco's message "para decisoes que sejam precisas eu autorizo lançares o agente de fable para ele investigar e seguimos com a recomendação dele". Spending, legal, credentials, merges to `main` and production stay with him and are marked **waits for Francisco**.

Abbreviations: BE = finance-backend (`f7e5334`), FO = finance-frontoffice (`498eb39`), ORCH = finance-research-orchestrator (`c89db1f`), INFRA = finance-infra (`6d467b9`), ML / SL / BT = ml-lab / strategy-lab / backtest, FS = feature-store. K, M, F, J = the analyst reports named in the task.

## Summary

| # | Question | Decision | Reversible | Waits for Francisco |
|---|---|---|---|---|
| 1 | Job field | Yes: one closed `job` per thesis, run and model. Today it is **derived** from the stored `sentence.does`, not added to the draft (the installed worker refuses unknown draft keys). Vocabulary is catalogue data. Compare needs the same job; panels need job, stocks and horizon | Yes (a read field) | No |
| 2 | Universe | Store `rule` beside `resolved` tickers, outside the draft. Every rule resolves to today's `picks`, so no worker change. Wire watchlist first, then sector and ETF-only (one resolver), country last. Rule universes carry the named limit "Today's members only". UI shows one run-size meter in stock-years | Yes | Data licences for delistings only |
| 3 | Rotation | Keep "Needs a decision". Reclassify it: rotation is a rule of the ranking job over any list, not a universe kind. Recommended model: one pooled relative model, hold the top N, cash not a leg by default | Yes | Confirm the recommended model |
| 4 | Panels | Later (K increment 7). One tagged row in Models, no nav item, no working flow. Eligibility: same job, same resolved stocks, same horizon; probability models only. One panel is one live slot | Yes | Member-slot rule (ENG-276 / ENG-199) |
| 5 | Statistics for all | Design them for every Lab user. Keep the backend gate. Blocks the plan cannot see are drawn "Locked · plan", with no upgrade button | Yes | **Yes: counsel** |
| 6 | Feature Lab | v1 = Catalogue, Dossier, Sets, all read-only, at `/lab/features`. It reads the capabilities payload; no route of its own | Yes | No |
| 7 | Rebound, fair value | Show both as "Needs a decision" rows. Rebound has a path (gain-before-loss after a pullback). Fair value has none today | Yes | Definitions of both |
| 8 | Cash keep bug | Add guard state `not_applicable`; keep requires every applicable guard to hold. Frontoffice reader first, then backend | Yes | Merge only |
| 9 | Tags | Keep the five words. Add one mapping from backend states, and one rule for "Locked · plan" | Yes | No |
| 10 | Order for tomorrow | K increments 0 and 1 plus the job and run-list read models. Surfaces: composer, run report, home and runs first. Dev server runs in fixture mode fed by the backend's own exported contract; the real local stack needs Docker and test keys | Yes | Clerk and Stripe **test keys** for the real local stack |

Design facts that must change tonight (all in `r3/gen/shared.py`, one line each): `size` becomes "Not yet" (decision 1); the `rotation` universe row moves to the `rank` job (decision 3); the watchlist example "Tech watch · 23" becomes "My watchlist" (decision 2); the ETF example drops GLD until its presence is confirmed (decision 2).

## What waits for Francisco

1. **Counsel** on showing run statistics, and any Model Lab result, outside the `internal` plan (decision 5). His standing decision ML-2026-12-03-C keeps the Lab on `internal`.
2. **Test keys** (Clerk Development, Stripe test) to run the real local stack on his machine (decision 10).
3. **Merges to `main`** and the production install order for every unit below, including one schema migration (decision 2, unit BE-6).
4. **Data licences** for delisting data. Until then every rule universe carries a named limit (decision 2).
5. Product confirmations, none blocking tomorrow: the rotation model (3), the member-slot rule for panels (4), what "rebound" and "fair value" mean (7).

## Coverage

- **Read in full:** the three team skills and `reading-and-coverage.md`; FO `AGENTS.md`; FV-32 to FV-35; K-architecture; M-universe-jobs; `BRIEF-r3.md`; `shared.py`; FO `docs/model-lab/README.md`; INFRA `platform-local/README.md`.
- **Read in part:** F-why-blocked (§0, §1.10–1.21, §2–4); J-engines (§1, §5–7); CRITIC-r2 (verdict, founder decisions, not verified); G-linear (§1–6, first 290 lines); H-notion (§2, §4–6); FO `plan.md` (UI pass, phases 5–6, §6); `ia-and-checks.md` (the run-list rule only).
- **Code opened by me** (every file:line below is from my own reading unless marked "per M / F / J / K").
- **Not read:** Linear and Notion directly (I rely on G and H); `r3-counsel-questions.md` beyond one line; the round-3 boards themselves.
- **Run:** one thing only. I called the backend's two pure functions for decision 8 in the existing virtual environment, with no file written. No engine, no server and no test suite was run. Analyst O (`analysis/r4/O-impl-map.md`, read in part: §1.1, §2, §6) reports FO `npm run verify` and BE `pytest` passing at these HEADs.
- **Effect:** decisions 1, 2, 8 and 10 rest on code I opened. Decisions 3, 4 and 7 rest partly on J and M for engine behaviour. Decision 5 is not a legal judgment.

---

## 1. Job field

**Decision.** Yes. Every thesis, run, variant and kept model has exactly one `job` from a closed list. The list is data in the capability catalogue, so it grows without a redesign.

- **Stored where, today:** nowhere new. The job is a pure function of fields the backend already keeps for ever: `job_of(draft)` reads `sentence.does`. The same value is already a column on every run (`family_label`). The backend serves `job` as an additive read field.
- **Not in the draft yet.** The draft is copied into the compiled job, and the installed worker requires the draft's key set to match exactly. A new key would make it refuse every run.
- **Later (K increment 3):** specification v2 names the target; each target entry carries its `job`. Then a `job text` column with an index is added and backfilled by the same function.

**Why.**
- The worker check is exact: `require(set(request) - {'holdout','hyper'} == {'sentence','assets','rigor','values','families','diagnostics','reuse_test_id','thesis_id','register_candidate'})` (ORCH `finance_research_orchestrator/model_lab_policy.py:216-217`). This is the B0.4 incident class (FO `docs/model-lab/README.md`, rule 2).
- The source already exists. `model_lab_tests.draft` survives the job purge (BE `sql/migrations/platform/V10__model_lab.sql`, "the test stays"), thesis versions store `sentence` and `assets`, and the ledger stores `family_label = draft.sentence.does` (BE `app/model_lab_durable.py:390-397`, read at `app/model_lab_api.py:597`).
- Compare has no job guard today. Its four facts are period, snapshot, benchmark and costs (BE `app/model_lab_compare.py:28`, `:209-229`), so "go up" and "gain before loss" pair as comparable (per M §4.2).

**Vocabulary (version 1).**

| `job` | Question | Registry `task_type` | Derived today from | Tag |
|---|---|---|---|---|
| `beat` | Will it do better than the benchmark? | `direction` | `does = outperform` | Available |
| `rise` | Will it rise? | `direction` | `does = rise` | Available |
| `barrier` | Will it gain X before losing Y? | `direction` | `does = barrier` | Available |
| `size` | How far will it move? | `expected_return` | nothing (see below) | **Not yet** |
| `crash` | Will it fall 20% or more? | `risk_event` | — | Not yet |
| `risk` | Will it swing more than usual? | `risk_event` | — | Not yet |
| `rank` | Which stocks lead? (includes rotation, decision 3) | `ranking` | — | Not yet |
| `signal` | Does this feature come before returns? | none (no model) | `kind = signal_test` | Not yet (built, off) |
| `rating` | Do our scores predict returns? | none | — | Needs data |
| `rebound` | Will it bounce after a fall? | `direction` | — | Needs a decision |
| `fair` | Is the price above fair value? | none | — | Needs a decision |

- `job` is finer than the registry's `TaskType` (BE `app/registry_domain/domain/enums.py:21-27`): `beat` and `rise` are both `direction`. Each catalogue entry carries both, so a kept model maps to the registry without translation.
- **`size` changes from "Available" to "Not yet".** Today a return-size model exists only as "choose ridge" (BE `app/model_lab_compiler.py:830-834`), and `model` can be swept with classifiers in one run (`:62`, sweep flag true). Its report is the trading report; "Predicted vs actual" and "Error by size" do not exist. So ridge stays a model choice inside `beat` and `rise`, and `size` as a purpose arrives with the `expected_return` profile (K §3, increment 3). This also keeps "one run, one job" true for every old run.
- "Fall less" is not a job. K §4f makes it a claim any run can carry. No run with `does = fall-less` exists, because preflight blocks it (`model_lab_compiler.py:567`).

**Rules.**

| Surface | Must match | Named as differences, not blockers |
|---|---|---|
| Thesis | One job and one universe for life. Changing the question starts a new thesis. The thesis page (`/lab/theses/{id}`) stays as the group page the Runs index links to | — |
| Compare | Same job, plus today's four facts | Stocks, horizon, model, features: listed first under "What changed" |
| Runs index | Always opened on one job (a segment per job with its count; no "All") | Grouped by thesis, paged, sorted by date only |
| Panels | Same job, same resolved stocks, same horizon (decision 4) | — |

- Same universe and horizon are **not** required for compare. Variants of one set already differ in horizon (`horizon` is sweepable, `model_lab_compiler.py:61`), and "same thesis on other stocks" is a real question. The paired difference stays valid on shared dates.
- The runs index honours both FV-35 ("never all runs") and the older IA rule that a flat list invites ranking (FO `docs/model-lab/ia-and-checks.md:155`): no cross-thesis sort by a result.

**Alternatives rejected.**
- *Add `job` to the draft now.* Refused by the installed worker for every run.
- *Use the registry `TaskType` as the job.* Too coarse; it would pair "beat SPY" with "go up".
- *Derive `size` from "every model is ridge".* Mixed sets would have two jobs in one run.
- *Require same universe and horizon in compare.* It would forbid comparing two variants of one set.

**Changes in the design.** `JOBS['size'].avail = 'wire'`; `RUN_INDEX.by_job` loses `size` (move its 37 runs to the other three); add `signal`; the Runs board opens on one job; Compare shows the job guard as the fifth fact.

**Changes in code.**
- BE: new `app/model_lab_jobs.py` (`job_of`, `variant_job`); additive `job` on `GET /theses`, `/theses/{id}` (summary and `tests[]`), `/tests/{id}/results`, variant detail, `/models`, model card; compare gains fact `job`. `docs/model-lab-api.md`, `docs/api-contract.json` and `docs/openapi.json` regenerated.
- FO: `lib/model-lab/contract.ts` (`Job`), `lib/model-lab/compare.ts:34` (`FACTS` gains `job`), parsers, fixtures. Composer step 1 sets `sentence.does`; the draft is unchanged.
- Order: new response fields are ignored by today's FO parser (README rule 3). The compare fact is a new value in a closed set, so the FO reader ships first.

**What would change this.** If Francisco wants a ridge run to count as its own purpose today, `size` goes back to "Available" with a constraint that forbids mixing ridge and classifiers in one run.

---

## 2. Universe

**Decision.**
1. A universe is two things, stored together: the **rule** (how the list was chosen) and the **resolved** tickers (what ran).
2. Every rule resolves, at accept time, to a plain list of at most 100 tickers. The engine still sees `picks`. No worker change.
3. Wiring order: **watchlist**, then **sector** and **ETF-only** together, then **country**. Whole platform stays "Needs a decision".
4. Stance: resolved once, frozen with the run, never re-evaluated over time. Rule universes carry the named limit "Today's members only".
5. The UI shows one meter, in stock-years, fed by the quote.

**Shape.**

```jsonc
"universe": {
  "rule":     {"kind": "one|list|watchlist|sector|country|etf|platform", "ref": "Technology", "cap": {"by": "market_cap", "n": 100}},
  "resolved": {"count": 87, "as_of": "2026-12-05", "dataset_sha256": "…", "universe_sha256": "…", "membership": "chosen|current"}
}
```

- **Where.** Request: a sidecar key `universe_rule` beside `account_id` in the quote and run bodies, stripped before the draft is parsed, exactly as `account_id` is today (BE `app/model_lab_api.py:330`, `:473`). Storage: nullable `universe_rule jsonb` on `platform.model_lab_thesis_versions` and `platform.model_lab_tests` (migration V23; renumbered from V22 on 2026-12-07, when finance-backend gave V22 to the trial-Sharpe migration and moved the panels design from V23 to V24). The tickers stay where they are (`Draft.assets`, `universe_sha256` at `app/platform_datasets.py:327`).
- **The server resolves.** For a derived kind the backend recomputes the list from the rule and refuses a body whose `assets` differ. The client never asserts "Technology sector" for an arbitrary list.
- **Old runs.** `universe_rule` is null and is served as `one` (one ticker) or `list`. Nothing is backfilled.

**Why.**
- Only resolved tickers and their hash are stored today; no field says how a list was chosen (per M §1.4; I confirmed `assets` and `sentence.universe` at `model_lab_compiler.py:35`, `:267`).
- The worker requires `sentence['universe'] == 'picks'` and 1 to 100 assets (ORCH `model_lab_policy.py:227`, `:236`). Resolving to `picks` is therefore the only step that needs no binding. It also fits the founder's standing rule "keep building on `picks` universes" (FO README, founder decisions).
- The attributes exist upstream: `sector`, `industry`, `country`, `home_country`, `market_cap` in `feature_store.entity_attributes_static`, which the backend already reads (`app/platform_datasets.py:125-131`; `app/scorecard_rankings.py:118` per M). They are current values, not point-in-time.

**Wiring order and tags.**

| Kind | Tag tonight | What wiring needs | Notes |
|---|---|---|---|
| One stock, My list | Available | nothing | 1 to 100 tickers |
| ETFs typed by hand | Available | nothing | Only ETFs in the research data. Linear says "only 4 ETFs" on 03/11 (per G); M infers more. GLD is **unverified**: do not use it as the example |
| Watchlist | Not yet → first | BE reads `personal_watchlist` for the owner (`app/platform_watchlist_store.py`); FO adds one option | One watchlist per user, no named lists. A user-chosen list, so no membership limit |
| Sector | Not yet → second | one resolver over `entity_attributes_static` ∩ dataset symbols | Over 100 names: the user narrows, or picks "Largest 100 today", stored in `rule.cap` |
| ETF-only | Not yet → second | same resolver, `ticker_registry.instrument_type` | An ETF cannot be both asset and benchmark (`model_lab_compiler.py:505`) |
| Country | Not yet → last | same resolver | Thin outside the US (Portugal 6 to 9, per M). Non-dollar stocks cannot use `beat` against US ETFs (`:523-528`) |
| Whole platform | Needs a decision | higher run limits, point-in-time membership, ranking job | Does not fit one run even for one year |

**Survivorship and point-in-time stance.**
- A rule universe is **today's members**, resolved on the accept date. The run stores rule, tickers, date and dataset hash. Running again resolves again and shows what joined or left.
- Every result on a rule universe names the limit: "Today's members only. Stocks that left or were delisted are missing." K §2.9 already asks for this ("named on the result, never silent"). The fact is `resolved.membership = 'current'`.
- No claim cap is added for it. A hand list of today's winners has the same bias and is allowed today. This is my judgment; Francisco may prefer a cap.
- Ranking across a rule universe stays "Not yet" for customers until delisting data exists (B4.5 is paused; licences are his).
- **One calendar per rule universe for now.** The snapshot follows the alphabetically first ticker's calendar (`model_lab_compiler.py:805`), and alignment across exchanges is unverified (per M). Sector v1 is therefore US-listed dollar names; a country is one market.

**Symbol-year cap in the UI.**
- The real ceiling is 2,000 shards, 10 million rows and 512 MiB per run (`app/platform_datasets.py:58`), with three per-stock tables (`:41-48`). That is about 660 stock-years. 100 stocks over 10 years does not fit.
- Show one meter in the Stocks step and in Review: "Run size · 480 of 660 stock-years". Over the limit: "Too large. Fewer stocks or fewer years." (the existing finding, `model_lab_compiler.py:977`).
- The numbers come from the backend: `limits` in the capabilities payload for the estimate, and an additive `size: {used, limit}` on the quote for the exact figure. Never the word "shards". Never a hard-coded 686: the count comes from the dataset manifest.

**Alternatives rejected.**
- *Add universe kinds to `sentence.universe`.* Needs the worker mirror and a binding; refused until then.
- *Put sector and country in the dataset manifest.* A publication change the worker reads; not needed when the backend resolves.
- *Re-evaluate membership over time.* Needs point-in-time membership that does not exist.
- *Hide rule universes until delisting data.* Contradicts FV-35; the named limit is the honest middle.

**Changes in the design.** Watchlist row reads "My watchlist"; ETF example without GLD; the Stocks step gains the meter and the "Today's members only" line on rule kinds; the `rotation` row leaves this list (decision 3).

**Changes in code.**
- BE: `GET /v1/model-lab/universes` (kinds, options, counts, availability) and `POST /v1/model-lab/universes/resolve` (rule → tickers, dropped names, size). Later: V23 and the `universe_rule` sidecar. V23 needs an INFRA registration and the server agent before the backend code that reads it is merged.
- FO: `lib/platform-client.ts:21-22` allowlist; `StockPicker` becomes a universe picker; `UNIVERSE_OPTIONS` (`lib/model-lab/thesis-sentence.ts:21-28`) is replaced by the payload.
- Gap records: FO `AGENTS.md` asks for a Linear `[Gap] REQ-0NN` per missing backend support. I created none. Three are needed: capabilities, runs index, universe resolver.

**What would change this.** A live manifest read showing far fewer symbols with sector data, or ETFs absent, would move sector or ETF-only to "Needs data".

---

## 3. Rotation

**Decision.** Keep it "Needs a decision" tonight: nothing in the Lab builds it. But move it. Rotation is not a kind of universe. The universe is the list (`NVDA, QQQ`); rotation is how capital moves inside it. It belongs to the **ranking job** as the rule "hold the top N".

**Recommendation for Francisco (to confirm, not blocking):**
- **One pooled relative model**, not one model per asset. For two assets the target is "A beats B over the horizon". For more it is the cross-sectional rank.
- **Rule:** hold the top N by score (N = 1 for a pair), with the engine's rank hysteresis.
- **Cash is not a leg by default.** The comparison is then "hold all of them equally". An optional rule "hold cash when none leads" comes later and states that cash earns nothing in tests.

**Why.**
- The engine pieces exist and match this shape: relative labels through `reference_price_column` (ML `ml_lab/config.py:128-131`), `cross_sectional_rank` labels (per J §1.1), and `allocation.mode: top_k` with `max_positions` (SL `strategy_lab/config.py:568`, `:597`). The backend emits none of them.
- One model per asset is two runs plus a combiner. That is the panel machinery, which needs stored model artefacts (decision 4).
- A pooled "go up" model with today's `equal_weight_active` gives two independent positions, not a switch (BT `backtest/config.py:112`; per M §3).
- Cash as a holding is already in every run at 0% (`CASH_RATE = 0.0`, `model_lab_compiler.py:188`). Cash as a target is blocked for lack of a rate (`:499`). So cash can be an optional rule, not a ranked asset: it has no features and no label.
- Prior art agrees on the two layers: relative strength picks the leader; an absolute filter against T-bills moves to cash (Antonacci's dual momentum). Learning-to-rank work argues for a ranking target over sorted per-asset forecasts (Poh et al.).

**Smallest honest path, in two steps.**
1. *Any-symbol benchmark* on the `beat` job: "Will NVDA beat QQQ?" It is flat (cash) when not ahead, so it is honest timing, not rotation. Needs the benchmark list as catalogue data (K increment 2 or 3).
2. *Top-N allocation* on the `rank` job: true rotation. Needs a compiler recipe that emits `allocation.top_k` and a ranking report profile.

**Alternatives rejected.** One model per asset (needs panels); pooled absolute model (not rotation); cash as a third ranked asset (no label; and no rate yet).

**Changes in the design.** Remove `rotation` from `UNIVERSES`. Rename job `rank` to "Rank and rotate · Which one leads?" (tag "Not yet"). In the Rules step show "Hold the top N" (Not yet) and "Cash when none leads" (Needs a decision). A list with an ETF is just "My list".

**Changes in code.** None tomorrow. Later: one target recipe and one portfolio recipe in the catalogue (BE), mirrored by the worker until K increment 3 removes the mirror.

**What would change this.** If the founder wants stock-versus-gold specifically and GLD is not in the research data, the pair example needs data first. If he wants separate specialist models per asset, rotation waits for panels.

---

## 4. Panels

**Decision.** Later, with K increment 7. In version 1 the Lab has no Panels destination and no working panel flow. Models carries one honest row, "Combine models · Not yet", which opens one tagged board that states the eligibility rule.

**Eligibility rule.**
- Same job. For `beat`, the same benchmark.
- Same stocks: the same resolved list, compared by `universe_sha256`.
- Same horizon.
- Probability models only; votes are "buy" only (ENG-276, per G).
- A model with another job (risk, crash) can later sit in a **gate** slot: it switches members on or off and does not vote. Draw it as one "Not yet" line or leave it out.

**Slots.** A live slot holds one model version. A panel is one composite version, so it takes one slot. Plan ceilings are free 1, Pro 3, Premium 5 (BE `app/platform_plans.py:26-28`). A full account never loses a model silently: replacing means naming the slot (`app/registry_domain/application/live_slots.py:52-61`). Whether members must also be live is undecided (ENG-276 with ENG-199): **waits for Francisco**.

**Why.**
- The rule is the backend's own invariant: members and stackers share task type, horizon and universe; gates and selectors may differ; all share a calendar (BE `app/registry_domain/domain/composites.py:21-26`, `:103-109`). The Lab's rule is stricter (job, not task type).
- Nothing serves panels: `not_built (Fase 6)` (per F §1.19); a kept model has no trained artefact (`final_model` off, `model_lab_compiler.py:820` per K); SL `panel_consensus` is library only (per J §5).
- Plan decision 8: navigation shows only collections with a backend (FO `docs/model-lab/plan.md` §6). FV-34: what is not built is shown honestly. One tagged row satisfies both.

**Alternatives rejected.** Panels in version 1 on fixtures (a product that does not exist); hiding them entirely (the founder asked about them in FV-33).

**Changes in the design.** Keep `PanelBuild` as the tagged explainer, reached from Models. Keep `PanelToday` out of the first implementation wave. `PANEL_R3` is already correct; add "probability models only".

**Changes in code.** None tomorrow. The FO panel routes under `app/(app)/lab/panels/` stay out of navigation.

**What would change this.** Model export (ENG-197, P3a) and registry writers (ENG-203) landing would start the real work.

---

## 5. Statistics for all users or "Locked · plan"

**This needs counsel: waits for Francisco.** I do not decide who may see backtest statistics.

**Interim decision (design and code only).**
1. Design every statistic (luck checks, PBO, ranges, set results, the paired difference) as part of the report for **every** Lab user.
2. Keep the backend gate exactly as it is.
3. Where the backend withholds a block, the frontoffice draws its frame, its title and the tag **"Locked · plan"**. No upgrade button, no plan name, no blurred fake numbers.
4. A headline return shown without its statistics carries one line: "Luck not checked on this plan." A number never stands alone.
5. "Keep" follows the same gate and is drawn the same way.

**Why.**
- The gate is a plan gate in code. Everything except `internal` gets `internal_plan_required` for the envelope, checks, intervals, chance line and set results (BE `app/model_lab_api.py:676-678`, `:848-854`), for compare (`:1254-1267`) and for keep (`:1327-1329`).
- Plan decision 5 (02/12): "ask [counsel] before any result is shown outside the `internal` plan". Counsel is parked by the founder; "Nothing goes public before the answers" (per G §4); the Lab stays on `internal` (ML-2026-12-03-C, per H §4).
- "Locked · plan" is true in every outcome of the legal answer, because it only says the plan does not include the block. "Not yet" would promise a release.
- Prior art: under the SEC Marketing Rule, backtests are hypothetical performance; showing them to a general audience needs policies tied to the intended audience, and the 2023 sweep fined advisers for website backtests. Whether that binds Vesconte is counsel's question. General knowledge and one search, not legal advice.

**One inconsistency for Francisco and counsel.** Paid plans already receive the headline numbers (return, Sharpe, equity) while the honesty layer is withheld (same lines, per F §1.18). Either both are gated or both are released. I recommend no change until counsel answers.

**Alternatives rejected.** Drop statistics from the reader's report (the design would then be redrawn after counsel); open them now (a legal decision); tag "Not yet" (a promise).

**Changes in the design.** None beyond rule 3 and line 4. Draw both states of `RunReport-Checks`: internal (full) and locked.

**Changes in code.** FO only: one renderer for a block in state `locked`. The fixture switcher already has a `checks` state (`served`, `trials`, `absent`; FO `lib/model-lab/fixtures/source.ts:123`), so both drawings are visible tomorrow. One gap to close in unit FO-0: the frontoffice knows only the plans `free` and `pro` (`lib/model-lab/contract.ts:24`), while the backend has `free`, `pro`, `premium` and `internal` (BE `app/platform_plans.py:25-29`). Add the two missing values to the reader before any screen names a plan.

---

## 6. Feature Lab

**Decision.**
- **Scope of version 1:** Catalogue, Dossier and Sets, all read-only. Map and Builder stay on the one "not in version one" board.
- **Placement:** inside the Lab, at `/lab/features` (Catalogue), `/lab/features/{id}` (Dossier) and `/lab/features/sets`. Reached from the Lab home and from the composer's Features step.
- **Data:** the same capabilities payload as the composer. No route of its own.

| Page | Shows in version 1 | Tagged |
|---|---|---|
| Catalogue | Every feature in the dataset: name, family, plain description, timing, lookback, "runs today" | The 126 features a run cannot use yet: Not yet |
| Dossier | What it is, when it is known, minimum lag, which sets and theses use it | Signal, decay, substitutes: Not yet (signal test is built and off) |
| Sets | The three Vesconte sets that are today's families | "New set", save and share: Not yet (K increment 2) |

**Why.**
- The data exists: 151 active definitions with family, description, `asof_timing`, `minimum_lag_days` and `lookback_days` (FS `feature_store/catalog/contracts.py:22-48`), and 140 columns in every frozen dataset (per I; tables at BE `app/platform_datasets.py:41-48`). A run uses 14.
- Choosing single features needs the draft, the worker mirror and a binding (K increment 2). Until then a writable Feature Lab would be a mock.
- Analysis views need the signal test on (three open conditions, FO README) and the feature-analysis kind (K increment 4).
- The founder left placement open (FV-34: "poderá ser outra coisa … ou pode fazer parte"). Inside `/lab` is the cheapest and matches plan decision 1. Moving it later is one redirect.

**Alternatives rejected.** A top-level `/features` (new header item for a read-only list); all five boards as drawn (mostly "Not yet", critic D4b); no Feature Lab until increment 2 (the composer's Features step needs the Catalogue anyway).

**Changes in the design.** None; round 3 already draws this scope. Take counts from the payload: 140 in the dataset, 14 runnable.

**Changes in code.** BE: the capabilities payload joins dataset columns to a committed export of the feature-store catalogue (the `feature-store catalog` command; an artefact file in BE, so no cross-repo call at request time). FO: three routes and renderers.

**What would change this.** If the signal test is turned on this week (server agent's count, founder's OK), the Dossier's signal section moves into version 1.

---

## 7. Rebound and fair value

**Decision.** Show both, as "Needs a decision" rows in the Job step. They cannot be selected. One line of reason each.

| Job | Row text | Smallest honest engine path |
|---|---|---|
| Rebound | "Needs a definition of the fall and the bounce." | The `barrier` job (gain before loss), run only on days after a pullback. Needs: Francisco's presets (how deep a fall, over how long); a per-stock "drop from its N-day high" column in the feature-store, derived from prices at no cost (K §4h item 2); the `pullback` condition unblocked (`model_lab_compiler.py:586-587`) |
| Fair value | "No definition of fair value yet, and no dated fundamentals." | **None today.** No fair-value code exists in any repo (per M §4.1). Value measures are not point-in-time (per F §1.1). The nearest honest step is Value features as inputs to `beat` or `rank`, after SEC point-in-time fundamentals (K §4h item 4) |

**Why.**
- The founder named both in FV-35, so they are his queue, not speculative ideas. FV-34's rule is "shown honestly, never hidden and never pretended".
- K §4g advises against predicting our own score as a target. A fair-value job needs a definition before any engine work, which is why it is a decision and not "Needs data".

**Alternatives rejected.** Hide them (he would ask where they went); tag them "Not yet" (implies a build is under way).

**Changes in the design.** None; `shared.JOBS` already has both as `decide` with no blocks.

**Changes in code.** Two catalogue entries with `availability.state = needs_decision` in the capabilities payload.

---

## 8. The cash-benchmark keep bug

**Decision.** Fix it at the contract: a guard can be `not_applicable`. Keep requires every **applicable** guard to hold. This is K's increment 0 item, in its order: frontoffice reader first, backend writer second.

**Confirmed by reading, and step 3 to 4 observed.** Calling `_benchmark`, `_guard` and `refusal` for a no-benchmark envelope returns `('guard_not_evaluated', [{'id': 'benchmark_priced_every_day', 'state': 'not_evaluated', 'reason': 'benchmark_is_cash'}])`.
1. A run with no benchmark is admitted: `bench = cash` passes preflight for `rise` and `barrier` (`model_lab_compiler.py:579-582`), and compiles to `backtest.benchmark = {'enabled': False}` (`:918-919`). The worker accepts it (ORCH `model_lab_policy.py:236-238`).
2. The envelope calls that benchmark type `cash` (BE `app/model_lab_envelope.py:119`).
3. The guard returns a reason, `benchmark_is_cash` (`:226-227`), and any reason becomes `not_evaluated` (`:170-171`).
4. Keep refuses every guard whose state is not `holds` (`app/model_lab_keep.py:53-59`).
5. Tests assert steps 3 and 4 separately (`tests/test_model_lab_envelope.py:80`, `tests/test_model_lab_keep.py:54-57`); none keeps a no-benchmark run.

**Change.**
- BE `app/model_lab_envelope.py`: `_benchmark` marks the no-benchmark case; `_guard` gives state `not_applicable`, value null, reason `benchmark_is_cash` (the existing word, so no second new value). `GuardCheck.state` (`:416`) gains the value.
- BE `app/model_lab_keep.py`: blocking guards are those not in `holds` or `not_applicable`; at least one guard must hold.
- BE tests: "a run without a benchmark can be kept"; update `test_model_lab_envelope.py:80`. `docs/model-lab-api.md`.
- FO: `GuardState` (`lib/model-lab/contract.ts:513`), the strict checks at `lib/model-lab/results.ts:88-93` and `lib/model-lab/models.ts:212-215`, `guardCount` (`lib/model-lab/guards.ts:54-58`, to read "5 of 5 that apply"), fixtures, and one quiet line "Does not apply: no benchmark".

**Rollout order.** Today's FO parser fails the whole results page on an unknown guard state (README rule 3). So: FO reader deployed to production → BE merged. The BE pull request stays unmerged until then and says so. Urgency is low: keep is `internal`-plan only (`model_lab_api.py:1327`), so the bug reaches admins only.

**Alternatives rejected.**
- *Allowlist the reason inside keep only.* No contract change, but the page would still say "not evaluated" for something that does not apply, and K's contract needs the state anyway.
- *Report the guard as holding.* False, and a reason on a holding guard also fails the FO parser.
- *Drop the guard from the list.* The report could no longer say why five guards and not six.

**Changes in the design.** Remove the note "keeping a no-benchmark run is a likely backend bug". Check counts read "N of M that apply". A no-benchmark kept model may appear in fixtures once the fix exists.

---

## 9. Availability tags

**Decision.** Keep the five words and the ink shapes: Available · Not yet · Needs data · Needs a decision · Locked · plan.

**Add one mapping, in one frontoffice function** (`availability(state, viewer)`):

| Backend state | Tag |
|---|---|
| `available` | Available |
| `needs_engine`, today's `not_available` | Not yet |
| `needs_data` | Needs data |
| `needs_decision` | Needs a decision |
| plan withholds it (`internal_plan_required`, `locked`) | Locked · plan |
| `retired` | not shown |
| `preview` (none exists yet) | decide when the first one appears |

**Two rules.**
1. "Locked · plan" on a statistic never carries an upgrade button until counsel answers (decision 5).
2. Every tag has one line of reason from the catalogue. A tag never appears alone.

**Why.** The five words already match the backend's closed reasons (`Reason`, `model_lab_compiler.py:335`) and K's states (K §2.6). The critic's finding was the colour and the phrase "Coming soon", both already fixed. "Needs a decision" reads as an internal state, which is right while the Lab is on the `internal` plan; because the mapping is one function, collapsing it to "Not yet" for customers at a public launch is a one-line change.

**Alternatives rejected.** A sixth tag for "in review" (a legal status in the UI); merging "Needs data" into "Not yet" now (loses the roadmap the founder wants to see).

**Changes in the design.** None. **In code:** the one function, in the first FO unit.

---

## 10. Implementation order for tomorrow

### 10.1 How the dev server reaches a backend today

| Mode | Command | Backend | Needs | Verified |
|---|---|---|---|---|
| **Fixtures** | `MODEL_LAB_FIXTURES=true` with `next dev` (the Playwright server does exactly this) | None. `FixtureSource` implements the same `ModelLabSource` interface in memory | Nothing. Never active on Vercel Production | Code: FO `lib/model-lab/mode.ts:16-19`, `lib/model-lab/server.ts:13-18`, `playwright.config.ts:23-27` |
| **Real local stack** | `npm run dev:platform` | Docker Compose from INFRA `platform-local`: Postgres, backend on `127.0.0.1:18095`, research worker, object store, Stripe listener. Then Next on `localhost:3000` with `BACKEND_BASE_URL` set and `NEXT_PUBLIC_PLATFORM_API_ENABLED=true` | Docker with Compose, Python 3.12, Stripe CLI, about 6 GB RAM, sibling checkouts, Clerk Development keys in `.env.local`, and `platform-local/.state/dev-input.json` with Clerk and Stripe **test** keys | Code: FO `scripts/dev-platform.mjs`; INFRA `platform-local/README.md`, `local.py:32-50` |
| Identity-only stack | `npm run dev:local` | Docker; no research execution | Docker, Clerk Development keys | README only |
| Production or preview | Vercel | `BACKEND_BASE_URL` plus Cloudflare Access headers (FO `.env.example`) | Francisco's configuration | Not checked |

Facts that shape the plan:
- **The backend cannot run in this cloud session.** The Docker client is installed but no daemon is running, there is no `.env.local`, and there is no `platform-local/.state`. The keys are credentials: **waits for Francisco**.
- The real local stack holds synthetic data only: two invented symbols, ACME and GLOB (BE `configs/research-market-presets.json:11-15`). Runs are real but slow, and a universe picker cannot be exercised on two symbols.
- The local worker enables the `market` executor, which admits `model-lab-v1` (INFRA `platform-local/runtime.py:147`; ORCH `execution_policy.py:212`). A Model Lab run completing on this profile is **not proven**: its validation file covers the older market comparison only.
- The backend has no documented non-Docker path. It needs Postgres with the platform schema and roles, and Clerk token verification. Its tests use in-memory SQLite, with separate Postgres tests.
- The local stack mounts the sibling checkouts, so backend branch work is live there with no release.

### 10.2 Decision

Tomorrow's target is the **real Next application on a dev server**, every screen driven by the new contracts, in **fixture mode whose data is the backend's own exported JSON**. The backend work is built and tested on a branch in parallel against the same contract. The real local stack is the stretch goal on Francisco's machine, once he supplies test keys.

This is not skeleton mode: the pages, the route handler, the validation and the parsers are the production code path. Only the source object is swapped, behind an interface that already exists.

- **K increments:** 0 (all four faults) and 1 (capability read model). Plus two read models K lists as needs but does not schedule: the job field and the run index with per-run numbers (K §5.2; F §1.20).
- **Not tomorrow:** K increment 2 and later (features as pinned data, feature sets, specification v2). They need the worker and a binding the server agent installs.
- **Surfaces, in order:** composer → run report → home and runs index → compare → models → Feature Lab. Panels: none.

### 10.3 Units

Each unit is on a branch. Nothing merges to `main` without Francisco. One owner per overlapping file.

**Wave 0 (first, one owner, blocks everything)**

| Unit | Repo | Scope | Depends on |
|---|---|---|---|
| **C0 Contract freeze** | BE (file) + FO (copy) | One JSON for `GET /v1/model-lab/capabilities` version 1: `jobs`, `universes`, `sections` with settings, `features`, `limits`, availability per entry. Plus the shapes for `job` fields, guard `not_applicable`, compare fact `job`, the run index, universe resolve and the result-block list. Two files: one generated from today's code, one richer fixture (a 3-class target, a ranking target, 55 features), as K §5.3 asks | Decisions 1, 2, 8, 9 |

**Wave 1 (parallel: three backend owners, three frontoffice owners)**

| Unit | Repo | Scope | Depends on | Parallel with |
|---|---|---|---|---|
| **BE-1 Capabilities route** | BE | `GET /v1/model-lab/capabilities`, generated from `PARAMS`, the settings catalogue, the family map, a table restating each preflight block, the feature join, `jobs`, `universes`, `limits`. An export script writes the JSON the FO fixture uses. Regenerate the API contract files. No worker change | C0 | all |
| **BE-2 Job read model** | BE | `app/model_lab_jobs.py`; additive `job` on theses, tests, results, variants, models; compare fact `job` | C0 | all |
| **BE-3 Increment 0, backend** | BE | Guard `not_applicable` and keep (decision 8); the column check reads the owning table and `DATASET_FAMILIES` is corrected (`model_lab_compiler.py:206`, `:559-561`); remove the stale "standard checks" warning (`:594`) | C0 | all |
| **BE-4 Run index** | BE | `GET /v1/model-lab/runs` with `job` (required), `universe_kind`, `kept`, `q`, cursor; per-run numbers from the durable record; the same numbers on a thesis's `tests[]` | BE-2 | BE-1, BE-3 |
| **FO-0 Reader first** | FO | Parsers accept `job`, `not_applicable`, compare fact `job`, and unknown block ids (drawn as a generic table). Route allowlist gains capabilities, run index, universes (`lib/platform-client.ts:21-22`). Increment 0: offer hold-out and placebo (`lib/model-lab/check-policy.ts:60`, `:68`); remove the candidate checkbox (`components/model-lab/Composer.tsx:148`, `:397-403`) and the dead "Try new rules" action. The tag function (decision 9) | C0 | all |
| **FO-1 Sources** | FO | `ModelLabSource` gains `capabilities()`, `listRuns()`, `resolveUniverse()`. `BackendSource` and `FixtureSource` both implement them. Fixtures load C0's JSON; a 486-run account for the index | C0 | BE units |
| **FO-2 Lab frame** | FO | The page system from FV-35: step rail, tab row in the ticker-page style, family mark, block frame, tag. Routes: `/lab`, `/lab/runs`, `/lab/new`, `/lab/runs/{id}`, `/lab/compare`, `/lab/models`, `/lab/features` | Round-3 boards | FO-0, FO-1 |
| **FO-9 One command** | FO | `npm run dev:lab`: starts the fixture backend stub (so the ticker search works) and `next dev` with `MODEL_LAB_FIXTURES=true` and `NEXT_PUBLIC_CLERK_KEYLESS_DISABLED=true` | none | all |

**Wave 2 (parallel: one owner per surface; shared files are frozen after wave 1)**

| Unit | Repo | Scope | Depends on |
|---|---|---|---|
| **FO-3 Composer** | FO | Seven steps drawn from the payload: Job → Stocks → Target → Features → Model → Rules → Review. The live sentence and the settings edit each other. The run-size meter. Still sends today's draft | FO-1, FO-2 |
| **FO-4 Run report** | FO | Tabs Overview, Checks, Variants. Blocks per job with four states (ok, does not apply, not evaluated, locked) | FO-0, FO-2 |
| **FO-5 Home and Runs** | FO | Home grouped by job; Runs opened on one job, grouped by thesis, searched, filtered, paged | FO-1, FO-2 |
| **FO-6 Compare** | FO | "What changed" first; the job guard; the named pairs | FO-0, FO-2 |
| **FO-7 Models** | FO | Kept models grouped by job, each against its own measure; the "Combine models · Not yet" row | FO-2 |
| **FO-8 Feature Lab** | FO | Catalogue, Dossier, Sets, read-only (decision 6) | FO-1, FO-2 |
| **BE-5 Universe resolver** | BE | The two universe routes; watchlist first, then sector and ETF-only | BE-1 |

**Wave 3**

| Unit | Scope |
|---|---|
| **QA** | `npm run verify` and `npm run qa:browser` in FO (never a hand-started QA server); backend `pytest` for the touched modules; the consumer tests in 10.4 |
| **Critic** | One independent pass with `vesconte-ui-critic` on the running app, both themes, phone and desktop |
| **Later, needs the server agent** | **BE-6**: migration V23 and the `universe_rule` sidecar (decision 2) |

**Cut line if the day is short.** Must: C0, BE-1, BE-2, FO-0, FO-1, FO-2, FO-3, FO-4, FO-5, FO-9. Should: FO-6, BE-3, BE-4. Could: FO-7, FO-8, BE-5.

**Process rules the units must follow** (FO `AGENTS.md`): read `docs/design/playbook.md` and `founder-verdicts.md` and load the `vesconte-ui-*` skills before any UI work; read the matching guide in `node_modules/next/dist/docs/` before changing Next.js code; record these decisions in the implementation packet; no commit, push or pull request unless asked. Round 3 has not been accepted by the founder yet, so build the data-driven structure first: it survives a visual verdict.

### 10.4 Rollout order (first who reads, then who writes)

| New thing | Writer | Reader, and what it does with the unknown | Order |
|---|---|---|---|
| `job` and other new response fields | BE | FO parser ignores new fields | Any |
| Guard state `not_applicable` | BE | FO parser fails the whole page; BE `GuardCheck` refuses | FO reader in production → BE |
| Compare fact `job` | BE | FO `FACTS` is closed | FO reader in production → BE |
| New routes | BE | FO allowlist is closed; BE contract check in CI | BE may ship first; FO allowlist after |
| `universe_rule` in the request body | FO | BE strips only `account_id`; any other key is an invalid draft | BE reader installed → FO sends |
| V23 columns | BE code | The database | Migration registered and installed → BE code |
| Any new key inside the draft | BE | The worker refuses the run | Not now. With specification v2, worker first |

Consumer tests to run before any backend merge, and to name in the pull request:
- FO: `npm run verify` against the JSON exported by BE-1 and BE-2.
- ORCH: export `tests/export_model_lab_policy_contract.py` from BE and run `tests/test_model_lab_policy.py` and its siblings. BE-3 must show the compiled job is unchanged.
- "Merged" is not "installed": check the `finance-prod/<component>/…` check on the merged commit (BE `AGENTS.md`), and the Vercel deployment for FO.

### 10.5 What the founder runs

- Tomorrow: in `finance-frontoffice`, `npm run dev:lab` (unit FO-9), then `http://localhost:3000/lab`. The preview panel switches role, plan (Pro, Free) and the fixture states (`components/model-lab/PreviewStates.tsx`).
- With his test keys: `npm run dev:platform`. Real backend, real runs on ACME and GLOB.
- A Vercel Preview with `MODEL_LAB_FIXTURES=true` is the review surface FO `AGENTS.md` names. Setting that variable there is his configuration.

**What would change this plan.** If Francisco is at his machine with Docker and keys early, start BE units against the real stack and move BE-5 up. If round 3 is rejected visually, waves 0 and 1 are unaffected.

---

## Prior art consulted

Searches used generic descriptions only. One search each; primary texts not opened unless stated. Treat as orientation, not proof.

- Learning to rank for cross-sectional strategies: [Poh, Lim, Zohren, Roberts (2020)](https://arxiv.org/abs/2012.07149). Sector-level pooling: [Miao and Polak (2023)](https://arxiv.org/abs/2304.09947v1).
- Dual momentum, relative leg plus absolute filter to T-bills: [Alpha Architect summary](https://alphaarchitect.com/2015/02/13/asset-allocation-horserace-robust-asset-allocation-raa-vs-dual-momentum/), [A Wealth of Common Sense](https://awealthofcommonsense.com/my-thoughts-on-gary-antonaccis-dual-momentum/).
- Survivorship in universe selection: [QuantConnect forum 17834](https://www.quantconnect.com/forum/discussion/17834/survivor-bias-in-stock-filter-backtesting/), [13894](https://www.quantconnect.com/forum/discussion/13894/survivorship-bias-issues-in-universe-selection-equities/). A fixed universe is acceptable when its limit is stated; a dynamic one needs delisted names.
- Hypothetical performance: [SEC sweep, September 2023](https://sec.gov/news/press-release/2023-173), [Troutman on the Marketing Rule](https://www.troutman.com/insights/the-secs-new-marketing-rule-practically-speaking-hypothetical-performance.html).
- Probability of backtest overfitting: [Bailey, Borwein, López de Prado, Zhu](https://papers.ssrn.com/abstract=2326253).
- No search found how other platforms present luck statistics to users, or a platform with a "job" field. Those two decisions rest on this codebase and the founder's verdicts.

## Not verified

- The live symbol count, which ETFs are in the research data (GLD in particular), and sector coverage inside the dataset. All need a manifest read by the server agent.
- That a Model Lab run completes on the local stack.
- That `/lab` renders in fixture mode without Clerk keys: not run by me. Analyst O reads the code as needing none (the fixture viewer does not call Clerk) and gives the minimum command `MODEL_LAB_FIXTURES=true NEXT_PUBLIC_CLERK_KEYLESS_DISABLED=true npm run dev`.
- Engine behaviour for top-N allocation, relative labels between two arbitrary assets, and risk-event labels on the platform worker (per J; not run).
- How many existing runs mix ridge with classifiers (none would break; they list under their sentence's job).
- Whether today's FO parser rejects an unknown `unavailable` reason word (I read the guard and compare checks, not `checkReasons`).
