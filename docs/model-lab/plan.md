# Model Lab: plan to finish it end to end (2026-12-02, night)

Plan only. No code changed, no PR, no station reservation (written as a scratchpad deliverable for the parent thread; moved to this folder on 2026-12-03). Author: design sub-agent (Fable 5.2).

**Read in full:** `frame.md` (frame), `old-frontend-lessons.md` (lessons), `repo-survey.md` (survey), `ia-and-checks.md` (IA), the unit restart brief, the critic and builder preambles, the playbook's "Cost discipline", and the memory notes on the restart, the programme and delegate cost.
**Spot-checked:** the diff stat and commit list of the two frontoffice branches (local only, not on origin); backend branch `codex/eng259-evidence-4ba36da3` (docstring and function list of `model_lab_evidence.py`, one line of `_summary`); the compiler's `history` bounds (1–10 years, default 3).
**Not read:** Linear, Notion, `founder-verdicts.md` beyond its headings, any engine code, the wave brief, production state. Every claim about code below comes from the survey unless marked *(spot-check)* or *(my judgment)*.

Sizes follow the survey: **S** ≤ 2 days, **M** ≤ 1 week, **L** > 1 week of one agent. Ladder steps 1–6 are the frame's (§5.4).

---

## 1. North star

A finished Model Lab lets a person write a belief as a testable sentence, run it, and decide how far to believe the result. Every run, whatever its kind, opens as the same page of eight blocks in the same order, and each block either shows evidence drawn from stored data or says why it cannot. The reader sees what was earned after costs against a named benchmark, how uncertain that figure is, how many things were tried to reach it, when it worked and when it did not, why, whether it could be traded, what data it rests on, and a receipt that lets it be re-run. The same figures show at every depth; depth only changes how much is on screen. Nothing reads as a verdict, a forecast or an instruction.

Three things make it trustworthy:

1. **Uncertainty and selection travel with every number.** An interval and n on each headline, a trial ledger the user cannot reset, a hold-out that opens once, and a claim judged against what the best of N reaches by chance.
2. **The screen never outruns the store.** Every block names its source field; a durable record outlives the 30-day purge; an absent block, a failed variant and a null metric stay visible with a reason.
3. **Admissibility is enforced by the platform.** Guards (timing, purge and embargo, same dates across variants, benchmark priced) are computed by the backend, are never optional and never a paid extra, and a result that fails one is marked and cannot be kept.

## 2. Contradictions between the inputs, resolved

| # | Contradiction | Resolution | Reason |
|---|---|---|---|
| 1 | Frame: "K4 does not exist yet". Survey: every run already trains walk-forward (train 504, test 63, step 63); only the hold-out is missing. | Walk-forward is a property of every trained run, not a new kind. K4 as product = serve the fold table (Phase 2) + build the hold-out (Phase 3). | The survey read the compiler; the frame says its code claims are hypotheses. |
| 2 | IA worked examples A (factor test on "US stocks") and B (classifier with no backtest) read as near-term. Survey: one chain only (model → rules → backtest), universe `picks` only, cross-sectional needs data that does not exist (ladder 6). | Three steps. Now: one chain, and each run declares `layers` and `panel_shape`. Phase 2: the K2 view is the Prediction block of the same run. Phase 4: K1 **on the user's picks** (staircase and IC by horizon over time). Cross-sectional K1 waits for delisting data (Phase 6). | *(my judgment)* K1 on picks needs no new data and carries the named limit "tickers you chose". Fixtures must not show example A until then (frame principle 12). |
| 3 | Lessons and survey Q1 keep "N of M checks hold". IA: counts never cross families; "1/5" is a score. Founder verdict 3 rejected the checks. | IA wins. The evidence route serves `checks: []` with `not_built` until the check contract exists. No total across families anywhere, including home, alerts and review. | Newest input, and it answers a founder verdict. The in-progress backend fix already does this *(spot-check)*. |
| 4 | Survey P0 builds evidence **per thesis**. IA: evidence belongs to a run and variant; a thesis only has a standing. | Keep the thesis route as a Phase 0 stopgap because it names `test_id` and `variant_id` and never picks a variant for a set *(spot-check)*. From Phase 1 evidence is read per run; the thesis route shrinks to the standing pointer. | Makes the canary visible now without hiding selection. |
| 5 | Lessons mark thesis summaries and `admin/candidates` as served. Survey: `_summary` hard-codes zeros; candidates has no route and no table. | Survey wins on every "served" claim. Candidates returns an empty list until Phase 5, and the table is keyed by model (test + variant), not by thesis. | The survey read the code; the lessons read only the frontoffice doc. |
| 6 | Ledger scope. Frame and IA: per thesis. Survey: a null `thesis_id` opens a new thesis and resets the count, so use a family key. | Record three scopes at admission (set, thesis, family) plus the family key's raw ingredients. Show thesis and family counts. Decision 4 picks which one the hurdle uses. | Recording is cheap and cannot be done later; the display rule can change. |
| 7 | IA example C shows a hold-out "reserved, opened 0 times" on 251 days. Survey: with defaults (3 years, train 504) out-of-sample is about 250 sessions, so a 12-month hold-out leaves no tuning period. | No hold-out by default until the default history is raised. Until then the guard reads "not evaluated: not built" and never a pass. Decision 3. | Arithmetic from the compiler's defaults. |
| 8 | IA: after an opening, the hold-out guard fails "for later runs on that version". Survey's Linear design: `seen_before` by overlapping dates and universe. | Key exposure to (family, date range), not to the thesis version. | Otherwise a new thesis buys a fresh hold-out, the same reset as in row 6. |
| 9 | Same-exposure comparator. Frame: benchmark at the same **average** exposure. Survey Q6: headline = benchmark held on the **days the model was invested**. | Headline = constant mix: benchmark × average exposure, cash at 0%, stated. The invested-days version is a second figure, shown only when the held assets differ from the benchmark. | *(my judgment)* When the strategy times the benchmark asset itself, "benchmark on invested days" equals the strategy's own gross return, so it tests nothing. |
| 10 | Where derived figures are computed. Frame and survey P3: backend, from stored daily rows. Survey Q10 and P5: engines own metric definitions; export the robustness report. | Statistics (intervals, Sharpe, episodes, stress tables) come from the engine summary. The backend only slices and accumulates stored daily rows (drawdown from equity, calendar sums), and does that for runs that predate the export. | One definition per metric; FV-06 holds either way. |
| 11 | Order. Frame: read paths first, then ledger. Survey: durable storage before anything that adds fields. IA: navigation first. | Phase 0 does read path **and** durable record together. The IA shell is frontoffice-only and runs in parallel. | They do not compete for the same agent or repo. |
| 12 | IA puts Models and Panels in the one tab row from step 1. Survey: library, panels and registry have no backend. | The Lab bar ships with what has a backend: Theses, and Review for admins. Models and Panels appear in the phase that serves them. Decision 8. | Frame principle 12. A bar with one collection also removes the stacked-tabs flaw outright. |
| 13 | Frame and lessons: run list is a screen. IA: no separate run list. | IA wins: the run list is the Runs block of a thesis, and the home is one row per thesis. | A flat list of every run invites ranking across theses, which the frame also forbids. |
| 14 | IA: guards include "failed variants recorded", "shuffled labels at chance", "planted future input caught". Survey: a failed variant fails the whole job; no placebo code exists; `mcpt` exists but is never enabled. | Those guards read "not evaluated" with the reason until Phase 2 (failed variants) and Phase 4 (placebo). The causality and lead-lag audits are already forced and stored, so they ship as real guards in Phase 1. | Not-evaluated is never a pass (IA §3.2). |
| 15 | IA assumes one id reaches progress and results. Survey: jobs are purged; `model_lab_tests` rows are permanent and exist from admission. | The run id in routes is the **test id**. The job id stays internal. | It is the only id that survives. |
| 16 | Absent blocks stay as dashed marks (frame, lessons). Checks that do not apply are not drawn (IA). | A block whose **layer was not exercised** collapses to one line ("no positions were simulated"). A block that applies but has no data keeps its place as a dashed mark. | *(my judgment)* Otherwise a K2 run is a page of five dashed panels. |

## 3. Phased plan

Kind coverage by phase: K3 single → Phase 1 · K5, K2 view, K6 (calm/volatile), K7 → Phase 2 · K4 hold-out → Phase 3 · K1 on picks, leakage guards → Phase 4 · models, cards, review → Phase 5 · K8, K9, cross-sectional → Phase 6.

### Phase 0 — Visible and durable

**Goal.** The canary shows in production, and no run after this loses what cannot be rebuilt.
**Outcome.** The canary thesis reads "tested" with its return, benchmark, worst fall, equity line, contributions and snapshot. Checks read "not built".

| Id | Item | Repo | Size | Depends on |
|---|---|---|---|---|
| B0.1 | Finish the in-progress fix: evidence route, `tested` status, candidates route. On the branch `_summary` still returns 0/0 checks and a null return *(spot-check, one line)*: fill return, benchmark and sparkline from the latest single-variant test, or leave null with a reason | backend | S–M | in progress |
| B0.2 | Durable record: migration `V14`, table `model_lab_variant_results` keyed by (test, variant): outcome, failure code, effective start and end, trading days, entities, gross, cost and net totals, benchmark total, max drawdown, mean exposure, turnover, config and execution hashes, dataset sha and cutoff, lifecycle revision, engine and backend SHAs, seed, audit counts. Written at `complete` | backend, orchestrator (`raw_result` fields) | M | server-agent review of grants and deletion-with-account |
| B0.3 | Ledger columns on `model_lab_tests`, set under the existing thesis lock: `trial_index_in_thesis`, `set_size`, account running count, and the family ingredients (sorted assets, label type, rules family) | backend | S | same migration as B0.2 |
| B0.4 | Facts recorded per run: explicit seed in the compiled config, benchmark type `price`, cash rate 0, `panel_shape`, `layers`, dataset exclusions | backend, orchestrator | S | — |
| B0.5 | Fix the metric whitelist names (`annualized_volatility`, `hit_rate_daily`) and add gross, cost and cost drag | backend | S | — |
| B0.6 | Backfill the unpurged jobs (the three canaries) into the new table at install. Hold Model Lab bundle expiry until B1.2 is installed | backend, server config | S | decision 6 |
| F0.1 | On `main`, today's UI: read the evidence statuses (`available`, `untested`, `expired`, `test_is_a_set`); never show "0/5"; link a single test's results from the run page; show `failure.code` | frontoffice | S | B0.1 |

**Status on 2026-12-03** (merged is not installed; the install order is in [ENG-338](https://linear.app/financestocks/issue/ENG-338)):

| Id | Status |
|---|---|
| B0.1 | **Done.** finance-backend #129 (`b597c33`) |
| B0.2 | **Done in code, not installed.** finance-backend #131 (`443c400`), migration V14. V14 is not yet registered in finance-infra, and every backend release from `main` waits for it |
| B0.3 | **Done in code, not installed.** Same PR #131 |
| B0.4 | **Held.** Merged in finance-backend #132 (`ab89841`), but the worker refused the changed job payload (the B0.4 incident). Hotfix #136 (`b7112ca`) keeps the run facts off compiled configs. They return with finance-backend #137 once orchestrator #40 is installed |
| B0.5 | **Done.** finance-backend #132 |
| B0.6 | **Held.** The backfill script is merged with #131. The run itself, and the hold on bundle expiry, are server-agent steps (ENG-338 step 4) |
| F0.1 | **Superseded** by the Phase 1 frontoffice work below |

Also merged, not in the table: the return basis served and guarded at admission (finance-backend #133, from research R1, step 0). The backtest on total return (finance-backend #134 with finance-infra #257) is held.

**Record now (cannot be added later).** Per-test outcome; per-variant scalars and hashes; effective period; trial indexes and family ingredients; seed; benchmark type and cash assumption; exclusions and lifecycle revision; audit counts.
**Exit criteria the founder can check.**
1. In production, after the `finance-prod/backend` check shows installed (merge is not install), the canary thesis shows the outcome above and no 404.
2. A new one-variant run made after install has a row in `model_lab_variant_results` with seed, hashes and effective period.
3. Purge drill in dev: force a purge, reload the thesis. Scalars and receipt still show; series read "expired" with a reason.

### Phase 1 — A run you can read (K3, single run)

**Goal.** One run page that is true for the kind that already works, under the new IA.
**Outcome.** One tab row in the whole Lab. `/lab/runs/{id}` shows progress, then results at the same address: claim strip, outcome (equity net and gross, benchmark, same-exposure line, underwater, exposure on one time axis), cost drag per year, turnover, benchmark completeness, the receipt, the guard checks with real numbers, and "trial 1 of 1 · n on this thesis".

| Id | Item | Repo | Size | Depends on |
|---|---|---|---|---|
| B1.1 | Serve what is stored: gross, cost, exposure, drawdown and turnover series; monthly returns; calendar-year table; drawdown episodes; `findings[]` | backend | M | B0.1 |
| B1.2 | Export what is computed and dropped as bundle members: backtest robustness report, per-fold train and test metrics with base rate, importance per fold, training row counts per filter, gate and regime suppression counts | orchestrator, ml-lab, backtest, strategy-lab | M | B0.2 |
| B1.3 | Run envelope read by test id: kind, operator, layers, panel shape, assumptions, requested and effective period, receipt from the durable record, ledger counts | backend | M | B0.2, B0.3 |
| B1.4 | Same-exposure comparator (constant mix, cash 0%) in the backtest summary | backtest, orchestrator | S–M | B1.2 |
| B1.5 | Check contract v1, **guards only**, from stored facts: inputs known before use (audit counts), traded after the signal, costs charged, benchmark priced every day, period used against asked, snapshot by content hash | backend | M | B1.3 |
| F1.0 | Integration base: one branch from `main` with tonight's two branches merged (section 4). No visual change | frontoffice | S | — |
| F1.1 | IA shell: `/lab` layout with the single Lab bar, the path component, redirects from `/models/*`, Alerts moved to `/alerts`, the renames and the glossary | frontoffice | M | F1.0; decisions 1, 2 (built as constants) |
| F1.2 | Thesis as one page: Standing, Runs, Notes. No tabs. Schedule block absent until Phase 6 | frontoffice | M | F1.1 |
| F1.3 | Run page: progress and results merged; blocks 1, 2, 8; `CheckRow` and `CheckStrip` for guards; absent blocks marked | frontoffice | M–L | F1.1, B1.1, B1.3 |
| F1.4 | Run page blocks 6 and 7 from served data; home rows re-encoded (period bar, worst fall, trial count, no check total) | frontoffice | M | F1.3, B1.1 |

**Status on 2026-12-03:**

| Id | Status |
|---|---|
| B1.1 | **Done for one variant.** finance-backend #138 (`65966f9`) |
| B1.2 | **Backend side done.** #138 accepts bundle v2 members. Orchestrator #41 (bundle v2) still needs review, merge and one runtime binding; the backend asks for v2 at admission in a later PR (ENG-338 steps 5 and 7) |
| B1.3, B1.4, B1.5 | **Done in code, not installed** (updated 04/12). finance-backend #145 (`baa569a`) and #146 (`fcefe7a`), backtest #23 (`36e2754`); worker binding finance-infra #265 |
| F1.0 | **Done.** The two branches were merged into one integration branch, which became finance-frontoffice #166 |
| F1.1 | **Done.** finance-frontoffice #166 (`3d8211e`): `/lab` routes, redirects, Alerts at `/alerts`, and no Lab bar at all (option A, FV-29) |
| F1.2 | **Done.** #166: the thesis is one page |
| F1.3, F1.4 | **Built as far as served data goes.** #166 has the single run page. Blocks without a served source are marked absent, and the guard rows wait for B1.5 |

The composer (#167), the panels on fixtures (#168) and the polish round (#169) also merged. None of it is installed yet.

**Record now.** Everything in B1.2: these are computed on every run today and thrown away with the scratch database.
**Exit criteria.**
1. No Lab screen shows two rows of navigation; the word "Alerts" appears once in navigation (account menu).
2. The canary's run page shows the gross line beside net, the underwater area, the exposure strip and the same-exposure line, and each guard row shows a count against a threshold.
3. The receipt lists dataset sha, three engine SHAs, config hash and seed, each copyable.
4. Fixture-truth test passes: no rendered field lacks a served source.

### Phase 2 — How sure (sets, intervals, stress, fold evidence, compare)

**Goal.** A reader can tell a result from luck and a peak from a plateau.
**Outcome.** Every headline has a whisker and n. A set opens on the dot strip with the chance line and failed variants as dashed dots. Block 3 shows the outcome-range strip, the ledger line and in- against out-of-sample fold pairs. Block 4 shows calendar years and calm/volatile with days and spells. Block 6 shows break-even cost and the delay slope. Claim and stress checks have states. Two runs can be compared as a paired difference.

| Id | Item | Repo | Size | Depends on |
|---|---|---|---|---|
| B2.1 | Block-bootstrap intervals for return, excess and Sharpe; effective n; stop returning 0 for undefined metrics | backtest, orchestrator, backend | M | B1.2 |
| B2.2 | Chance line: the level the best of N completed trials reaches by chance, labelled "assuming independent trials" | backend | M | B2.1, B0.3 |
| B2.3 | Partial sets: completed variants publish, failed ones are recorded | orchestrator, backend | M | — |
| B2.4 | Stress by re-simulation from stored predictions (rules and backtest only): costs ×2, one day late; break-even from the cost grid; sub-period table | orchestrator, backtest | M–L | B1.2 |
| B2.5 | Check contract v2: claim and stress families; thresholds fixed at quote time and inside the config hash; `rigor` mapped to the stress set and priced | backend | L | B2.1, B2.4 |
| B2.6 | Keep a variant: table, ledger event, thesis standing. Needs all guards to hold | backend | S–M | B1.5 |
| B2.7 | Prediction block served: fold table, importance ranges, reliability bins computed from the out-of-fold predictions | backend | M | B1.2 |
| B2.8 | Regime block: label per date as known that day, days and spells, suppressed rows | strategy-lab, backtest, backend | M | B1.2 |
| B2.9 | Compare route: four comparability facts, config diff, paired difference with interval | backend | M | B2.1 |
| B2.10 | Settle quote against execution: the quote prices shared training, execution trains every variant | backend, orchestrator | M | — |
| F2.1 | Run blocks 3 and 4, and the set view on the run page | frontoffice | L (two units) | B2.1, B2.2, B2.7, B2.8 |
| F2.2 | Claim and stress check rows under their charts; block 6 complete | frontoffice | M | B2.4, B2.5 |
| F2.3 | Composer: "Checks" section replaces "Extra checks" and "How careful" (the paused composer unit resumes here) | frontoffice | M | B2.5 |
| F2.4 | Compare runs page; thesis compare deleted | frontoffice | M | B2.9 |
| B2.11 | Luck or signal per fold: the no-signal band for each fold's AUC, and pooled AUC and Brier with intervals, from the out-of-fold predictions ([ENG-346](https://linear.app/financestocks/issue/ENG-346), added 04/12) | backend | M | B2.7 |
| B2.12 | Prediction checks: "Skill above the base rate", "Calibrated", "Skill positive per fold" (ENG-346) | backend | M | B2.11 |
| F2.5 | Fold block: a saturated in-sample reads as a sentence, not a gap; the noise band; the base rate beside accuracy. Built inside the UI pass ([ENG-347](https://linear.app/financestocks/issue/ENG-347)) | frontoffice | S | B2.11 |

**Status on 2026-12-04** (merged is not installed; the install order is in [ENG-338](https://linear.app/financestocks/issue/ENG-338)):

| Id | Status |
|---|---|
| B2.1, B2.2 | **Done in code, not installed.** finance-backend #148 (`26c1ce6`). The measured coverage of the 90% range is about 89%; measuring and correcting it is open |
| B2.3, B2.4 | **Done in code, not installed.** Orchestrator #49 (`a0f75c0`), backtest #24 (`ed4e79e`), finance-backend #158 (`7c1ea6f`). Worker binding finance-infra #269 |
| B2.5 | **Done in code, not installed.** finance-backend #163 (`3b3eaab`) |
| B2.6 | **Done in code, not installed.** finance-backend #155 (`22052fc`), platform V15 |
| B2.7 | **Done in code, not installed.** finance-backend #153 (`a242a9c`) |
| B2.8 | **Done in code, flag off.** strategy-lab #28 (`9465716`), orchestrator #54 (`e5cf91c`), finance-backend #172 (`4934b33`) behind `JOB_CONTRACT_V2_ENABLED`. Turned on by finance-backend #174 after binding #274 is installed |
| B2.9 | **Done in code, not installed.** finance-backend #156 (`683967e`) |
| B2.10 | **Done in code, not installed.** finance-backend #160 (`1678d11`) |
| F2.1 | **Done, in production.** finance-frontoffice #177, #179 and #181 |
| F2.2 | **Done, in production.** finance-frontoffice #188 |
| F2.3 | **Done, in production.** finance-frontoffice #186 |
| F2.4 | **Done, in production.** finance-frontoffice #180 |

**Record now.** Bootstrap seed and block length; thresholds in the config hash; every keep with the trial count at that moment; failed variants; stress settings.
**Exit criteria.**
1. A 27-variant set shows "27 of n trials", a chance line, and the kept variant ringed; killing one variant in dev leaves 26 results and one dashed dot.
2. The same value moves from Holds to Unclear when the trial count grows, and the row says why.
3. No screen shows a sum across check families.
4. Comparing two runs on different periods shows side-by-side charts and no difference figure.

### Phase 3 — Hold-out (K4)

**Goal.** One stretch of data that played no part, opened once, with a log.
**Outcome.** The period bar shows the reserved stretch hatched. "Open hold-out" is offered on the kept variant only; the claim is judged a second time; every look is logged and shown.

| Id | Item | Repo | Size | Depends on |
|---|---|---|---|---|
| B3.1 | Hold-out per the existing Linear design (30/11): dates fixed at admission and in the definition hash, sealed bundle, reveal route, reveal and explored-points tables, `seen_before` by family and dates, excluded from downloads | backend, orchestrator, ml-lab | L | decision 3; B0.3; B2.6 |
| B3.2 | Longer default history where a hold-out is asked for, priced in the quote | backend | S | decision 3 |
| F3.1 | Hold-out bar, the open action as a PromptPanel dialog, claim rows judged twice | frontoffice | M | B3.1 |

**Status on 2026-12-04** (merged is not installed):

| Id | Status |
|---|---|
| B3.1 | **Done in code, not installed.** finance-backend #162 (`d7b07b4`), platform V16; orchestrator #52 and #53 (`8e58fb6`), worker binding finance-infra #272. finance-backend #170 documents the sealed metrics. finance-backend #171 turns the hold-out on and is merged only after #272 is installed |
| B3.2 | **Done in code, not installed.** In finance-backend #162 |
| F3.1 | **Done, in production.** finance-frontoffice #190 |

**Record now.** Hold-out dates at admission; every opening (who, when, which variant). Until Phase 3 ships, the durable record's effective end date is what lets `seen_before` be computed for today's runs.
**Exit criteria.** A run with a hold-out shows "kept, not opened"; opening it once changes the mark and a second open is refused; a later run on the same family and dates shows "hold-out seen before".

### Phase 4 — Try to break it (leakage guards, K1 on picks, data block)

**Goal.** The Full depth can attack a result, and a signal can be tested without training a model.
**Outcome.** Guards for shuffled labels and a planted future input; a timing row per input (measured → published → used → traded); coverage and dropped rows; a "signal test" run kind on the user's picks with the staircase and IC by horizon.

| Id | Item | Repo | Size | Depends on |
|---|---|---|---|---|
| B4.1 | Enable permutation test under `rigor`; add placebo label shift and lag stress; serve counts | ml-lab, backend | M | B2.5 |
| B4.2 | Timing contract and row counts per filter served as data | backend, ml-lab | S–M | B1.2 |
| B4.3 | K1 on picks: draft discriminator, compiler path that skips the model, bucket and horizon statistics | backend, orchestrator, ml-lab | L | B2.1 |
| B4.4 | Seed variance; fixed, versioned list of named episodes | ml-lab, backend | M | B2.8 |
| B4.5 | Delisting dates and terminal returns: scope the source (research first) | data-ops | S, then L | — |
| F4.1 | Block 5 complete, block 7 complete, the signal-test page variant | frontoffice | L (two units) | B4.1–B4.3 |
| B4.6 | Purge counted in sessions, and the embargo the composer asks for (ENG-346, added 04/12). Changes results; needs a binding | ml-lab, infra | S | — |
| B4.7 | Calibration fitted on predictions the model did not see (ENG-346) | ml-lab, infra | M | — |
| B4.8 | Prudent fixed defaults for `gbm` and `forest` on few rows, with no tuner. **Founder decision:** it changes every result of these models and the compiled job (ENG-346) | backend, orchestrator, infra | M | founder |

**Status on 2026-12-04** (merged is not installed; the install order is in [ENG-338](https://linear.app/financestocks/issue/ENG-338)):

| Id | Status |
|---|---|
| B4.1 | **Done in code, not installed.** ml-lab #21 (`31924c5`) adds the placebo suite: permutation, shuffled labels, label shift, input delay and a planted future input. Its null shuffles synchronized date blocks of max(block, 3 × horizon). ml-lab #25 (`800eb6f`) gives the run's robustness MCPT the same null. With no signal, about 6–7% of frames pass at h ≥ 10, against 13–45% before. Orchestrator #46 (`e2d3557`) admits the suite on thorough drafts. finance-backend #152 (`fc3cbe3`) serves it as `leakage_audit`, behind `PLACEBO_SUITE_ENABLED` (off) |
| B4.2 | **Done in code, not installed.** finance-backend #149 (`66c5bb3`) serves the timing per input and the rows per filter. ml-lab #24 (`4d4b810`) records the rows lost to the label and to the lag. Serving those new steps is a backend follow-up |
| B4.3 | **Done in code, flag off.** The engine is ml-lab #20 (`0023583`) and #23 (`6b2f9a4`). Orchestrator #48 (`f355741`) holds the signal-test job and its pinned template. finance-backend #150 (`4de2834`), #157 (`62ffa1c`) and #161 (`5307e5b`) add the draft, the compiler, the price, the settlement and the served results. `SIGNAL_TEST_ENABLED` stays off. Before it is turned on: the signal template in the worker (Francisco, finance-infra #249), the founder's OK, and the follow-ups listed in ENG-339 |
| B4.4 | **Done in code, not installed.** ml-lab #22 (`37c129b`) and orchestrator #47 (`c9cf010`) add the seed variance. finance-backend #151 (`b13e1af`) and #154 (`ab18b55`) serve the named episodes and the seed variance |
| B4.5 | **Paused** by the founder |
| F4.1 | **Done, in production.** finance-frontoffice #178 (`7506d90`) completes blocks 5 and 7. They show what the installed backend serves and mark the rest as absent. #182 (`9648d56`) adds the signal-test page, which no run reaches until `SIGNAL_TEST_ENABLED` is on. Before that flag is turned on, the IC chart's axis must line up at 320–390 px |

Worker runtime: finance-infra main already binds ml-lab `670b2da`, which carries B4.1 #21, B4.2 #24, B4.3 #23 and B4.4 #22. The rest is orchestrator #50 (`e8229df`, pin ml-lab `800eb6f`, for #25), bound by finance-infra #268. Installing #268 is the server agent's step, with Francisco's merge.

**Record now.** Known-at and used-at per input; null distributions with their seeds.
**Exit criteria.** A deliberately leaky feature in dev turns a guard to "does not hold" and blocks Keep. A signal test on three tickers shows a staircase and reads "9 checks do not apply: no model was trained, no positions were simulated".

### UI pass — before Phase 5 ([ENG-347](https://linear.app/financestocks/issue/ENG-347), added 04/12)

**Why.** Phases 1–4 built each screen block by block from served data. The founder (04/12): "em termos de ui ainda temos que mudar imenso. não está bom assim como está."
**How.**
- First the founder's list of what is wrong, screen by screen: `/lab`, thesis, run, set, compare, composer. Nothing starts without it.
- Then units per screen, following the playbook, the founder verdicts and the `vesconte-ui-*` skills, with a visual review before each PR. F2.5 is built here.
**Exit.** The founder reviews each screen live and accepts it.

### Phase 5 — Models, cards and review

**Goal.** A kept variant has a durable identity that an admin can challenge.
**Outcome.** `/lab/models` and the model card; `/lab/review/{candidateId}` with required checks, the ledger, the hold-out log and the paired difference against the active model; the ablation ladder.

| Id | Item | Repo | Size | Depends on |
|---|---|---|---|---|
| B5.1 | Model object and card read (from the kept variant's durable record and blocks) | backend | M | B2.6 |
| B5.2 | Candidates table keyed by model; put-forward needs the claim judged on the hold-out | backend | M | B3.1 |
| B5.3 | Registry link with durable ids (not scratch ids); read the registry ADR first | backend, model-registry, orchestrator | L | ENG-199 |
| F5.1 | Models list and card; Review list and candidate page (replaces `/models/admin`) | frontoffice | L (two units) | B5.1, B5.2 |

**Record now.** Who kept, put forward and moved each model, and when; durable report ids the registry can cite.
**Exit criteria.** A card shows no score; every line has a source or a dashed mark. Review reports the backoffice decision and offers no approve button.

### Phase 6 — Over time (schedule, triggers, live, panels, cross-sectional)

**Goal.** A frozen model is watched, and several models can vote.
**Items.** Schedule and re-test runs; triggers that name their check; `/alerts` gets real content; daily inference with known-at stamps and live-against-tested; panels loaded from stored models (the paused panels unit resumes here); cross-sectional universe once B4.5 has delivered. Owners: orchestrator, strategy-lab, ml-lab, backend, data-ops, frontoffice. All **L**. Depends on Phase 5 and ENG-201.
**Record now.** Each prediction's inputs-known-at time; alerts that did not work out; retrain and rollback events. Live history cannot be restated.
**Exit criteria.** An alert reads "Costs ×2 no longer holds", links to its check row, and is listed in one place only.

## 4. Tonight's thesis and home branches

Facts *(spot-check)*: `codex/model-lab-thesis-r2-e4376d7e` @ `51db87d` (28 files, +2190/−805) and `codex/model-lab-home-r2-bc8fa8a4` @ `3ea188d` (27 files, +1987/−421). Both start from the foundation commit `cf8cbb2`. Both exist **only locally**; neither is on origin. They overlap in `ui.tsx`, `Problem.tsx`, `contract.ts`, `state-copy.ts`, `fixtures/source.ts`, `PreviewStates.tsx`, the flow spec and the copy-lint baseline.

**Recommendation: do not merge either to `main` as a page. Merge both into one integration branch (F1.0) and reshape there.**

| Piece | Action |
|---|---|
| Foundation (ink marks, catalog error prompts), `EquityChart`, `Problem`, `ResultStates`, `RetryDialog`, `ShareWithAdmins`, `Glossary`, `Sparkline`, `Allowance`, `FirstUse`, `SelectCandidate` dialog, the `state-copy` blocks, the fixtures, the state assertions in the specs | **Keep as built.** None depends on the IA |
| `SetResults`, `RunProgress`, `TestsTab` (bars and counts), `ThesisList` rows, `NotesTab` | **Keep, move.** They become the set view, the top of the run page, the Runs block, the home rows and the Notes block |
| `EvidenceTab`, `WatchingTab`, `LabNav`, `models/layout.tsx`, `AlertsFeed`, the admin page | **Reshape** per IA §4: split, rename, or hide until its backend exists |
| The five-check card, `CompareResults` and `ComparePicker` (theses compared, findings per check), `LineageTab` as a tab | **Drop.** Compare of theses is what the frame forbids; the picker's selection mechanics may be reused |

Reasons. (1) Merging as pages would put the structure the founder rejected on `main`, then change the same files again a few days later: two reviews for one result. (2) Most of the spend is in components and states, and those carry over whole. (3) One integration branch settles the overlap once, mechanically, before any design work starts on top.
Risk. The work is on a laptop the founder calls temporary. The design gate forbids pushing before he has seen the contact sheets, so the first step after his review is to publish both branches.

## 5. Agent execution plan

**Rules that hold for every unit.** One unit per page or per backend item; the orchestrating thread launches each one directly; no lead agents; no polling, one blocking wait; a fresh agent for each fix round; a fresh critic each round with brief, verdicts, diff and capture list only; at most two fix rounds; every report ends with its token use. Caps: at most 3 agents at once, at most 2 heavy UI units (dev server plus Playwright).

**Model placement (dated 2026-12-02; the tiers are stable, the names are swappable).**

| Tier | Used for | Today |
|---|---|---|
| Judgment | Contract design (durable record, check contract, hold-out), plan revisions | Fable 5.2 high (authorized through the night of 03/12), else Opus 5.5 high |
| Build and critique | Backend items, UI builders, critics, independent code review | Opus 5.5 high |
| Mechanical | Branch merge, captures, CI and publish, fixture edits | Sonnet 5.5 medium |

Never `xhigh` or `max`. Codex only if Claude runs out or the founder asks.

**Budgets.** UI unit about 25M tokens, stop at 40M or at 2 hours without a contact sheet. Backend S about 5M, M about 12M, L split into M units. Research about 3M. Critic about 6M.

**Critic requirements for UI units** (the first five are new, from IA §5):
1. Count navigation rows between the site header and the first content. Two rows of one control style is severity 3.
2. Sweep every nav label, tab, title and status word across the site's navigation sources. One word, one object, one route.
3. One object, one home: a second list of alerts, runs or checks is a finding unless it is a filtered link.
4. Walk the path from the open account menu to the object. A unit captured without its parent chrome is "not verified" for IA.
5. One thing, one name, one mark along that path.
6. Fixture truth: every rendered field traces to a served field or an open backend PR. A check total across families is severity 3.
7. The brief carries a "site map delta" line: labels and routes added, renamed or removed.

**Backend review.** Each backend PR gets an independent code review by a fresh agent. B0.2 and B3.1 (migrations, grants, deletion) also need the server agent's review before merge. Merge on green applies otherwise; install is a separate gate and is only observed.

**What can run without the founder (tonight and tomorrow).**

| Unit | Why it is safe | Stops at |
|---|---|---|
| B0.1 finish | Already authorized and in progress | Merged on green |
| B0.3–B0.5 | Additive columns and facts; ledger scope left open by storing ingredients | PR; merge on green |
| B0.2 | Additive table | PR open; merge after server-agent review |
| B1.1, B1.2 | Serve and export what already exists; no product choice | PR; merge on green |
| R1 research: the `close` against `adj_close` label mismatch | Read-only; could change what the canary means | Linear comment |
| R2 research: years of price history in the published shards; source options for delisting returns | Read-only; feeds decision 3 and B4.5 | Linear comment |
| R3: a one-page question list for counsel | No legal claim made | Draft for the founder |
| F1.0 integration base | Mechanical; local branch | Local commit, verify green |
| F1.1 IA shell, built on the recommended names as constants | Reversible; the founder sees a contact sheet | Contact sheet; **no push, no PR** |

**What waits for the founder.** F0.1 can be built, but any frontoffice push waits for his look (the design gate). B0.6's expiry hold (production config). Phase 3. The composer and panels units. Anything that shows results to customers beyond the `internal` plan (decision 5).

## 6. Decisions for the founder

> **Decided 2026-12-02** (founder: "vai como achares melhor"; the orchestrator chose the recommendations):
>
> 1. **Route:** `/lab`, with redirects from `/models/*`.
> 2. **Noun:** "run".
> 3. **Hold-out:** off until Phase 3, then on by default with at least 6 years of history.
> 4. **Trial ledger:** scope as recommended (b): thesis and family, with the hurdle on the family count.
> 5. **Counsel:** ask before any result is shown outside the `internal` plan.
> 6. **Retention:** as recommended (a). Keep scalars and hashes until the account is deleted, and hold bundle expiry until B1.2 is installed.
> 7. **Branches:** one integration branch.
> 8. **Navigation:** shows only collections with a backend.
>
> Data licences, counsel itself and other spending stay with the founder (see `README.md`).

| # | Decision | Options | Recommendation |
|---|---|---|---|
| 1 | Route rename | (a) `/lab`, with redirects from `/models/*` · (b) keep `/models` | **(a).** `/models` lists theses, and a real Model object would sit at `/models/models/{id}`. The API path stays `/v1/model-lab` |
| 2 | The noun for one execution | (a) "run"; "test" stays only as a verb on buttons · (b) keep "test" | **(a).** Today one thing has five names and two ids. Reversible: one glossary constant |
| 3 | Hold-out policy | (a) off until Phase 3, then on by default with history ≥ 6 years, cost shown in the quote; unsealed results only on plan `internal` · (b) on by default at 3 years (leaves no tuning period) · (c) opt-in for ever | **(a).** Test: if more than half of runs come back with no hold-out applied, change the defaults, not the rule |
| 4 | Trial-ledger scope | (a) thesis only · (b) thesis and family, hurdle on the family count · (c) account-wide | **(b).** Count completed variants; record failed ones separately; do not count quotes; never resettable. The family key resets when the asset list changes, so the account count is stored too |
| 5 | Legal check on backtested performance | (a) ask counsel before any Model Lab result is shown outside the `internal` plan · (b) ship and ask later | **(a).** The SEC Marketing Rule treats backtests as hypothetical performance, and mass-audience use is read as generally non-compliant; whether it binds Vesconte depends on its status. EU rules on simulated past performance may apply as well (general knowledge, not checked tonight). Not legal advice |
| 6 | Durable record and purge | (a) keep scalars and hashes until the account is deleted; bundles still expire; hold bundle expiry until B1.2 is installed · (b) keep the 30-day purge of everything | **(a).** Without it the ledger and every cited result vanish |
| 7 | Tonight's two branches | (a) one integration branch, reshape, ship once · (b) merge both to `main` now · (c) discard | **(a)**, section 4 |
| 8 | Navigation scope | (a) the Lab bar shows only collections with a backend (Theses; Review for admins) · (b) show Models and Panels now on fixtures | **(a).** A tab that leads to data the store cannot source teaches a product that does not exist |

Decided without asking, under the delegated-definitions rule (say so if you disagree): same-exposure comparator = constant mix with cash at 0%; run id = test id; guards always on and never priced; named episodes come from a fixed versioned list.

## 7. Risks and the cheapest early tests

| # | Risk | Cheapest test that would show the plan is wrong |
|---|---|---|
| 1 | Almost every claim reads "Unclear". With about 250 out-of-sample days and a 15% tracking error, the 95% interval on annual excess is roughly ±30 points *(my arithmetic, tracking error assumed)*. An honest product could look empty | Run B2.1 on the canary before building block 3. If the whisker spans more than ±20 points, raise the default history before any check row is designed, and design "too short to tell" as a first-class state |
| 2 | The data cannot give long histories for the tickers users pick | R2: read the shard manifest's first day per symbol. One read |
| 3 | The durable record misses a field needed later | The purge drill (Phase 0 exit 3): render the run page from the durable record alone and list every dashed mark |
| 4 | Stress by re-simulation does not reproduce the original run | Re-run rules and backtest from the canary's stored predictions in dev; the equity series must match the original exactly |
| 5 | The chance line is wrong because variants are correlated | In dev, run one 64-variant set on shuffled labels and compare the observed best with the formula |
| 6 | The check contract is too heavy to serve | B1.5 is the test: six guards end to end before the other families are specified |
| 7 | A single long page fails on a phone | The F1.1 contact sheet at 390 px with a canary-shaped fixture, before blocks 3–7 are built |
| 8 | The label mixes `close` and `adj_close`, so the canary's figures are off | R1, read-only, tonight |
| 9 | Fixtures drift ahead of the backend again | The fixture-truth test from Phase 1 exit 4 runs in CI |
| 10 | Export members exceed the bundle size limit on large sets | Export a 27-variant set in dev and read the member sizes |
| 11 | "Merged" is read as "live" | Each phase's exit is checked against the `finance-prod` check on the merged commit, never against the merge |
| 12 | Spend grows without something to show | Each phase ends in founder-checkable criteria; a unit past 40M tokens stops and reports |
| 13 | ENG-259 reads "Done" while most of it is unbuilt | After this review, open one Linear issue per phase and correct the state |

---

Token use for this plan: about 1.3M tokens processed over 9 tool calls (about 190k of fresh reading, the rest re-read context; about 14k written). Well under the 12M budget.
