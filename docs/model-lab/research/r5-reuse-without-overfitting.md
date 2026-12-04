# R5: reuse without overfitting. The map of risks, the guards, the decisions and the plan

Written 2026-12-04 by a research sub-agent (Fable 5.2, high effort) for ENG-259 and ENG-339, unit `eng259/reuse-guards-r5/r1`. Follows [`r4-settings-and-reuse.md`](r4-settings-and-reuse.md). No code changed.

**The mandate.** On 04/12 the founder, through the coordinator, delegated the four open decisions of R4 and the plan to make the pipeline efficient and cheaper. His words reached me paraphrased. His hard constraint: efficiency must never create overfitting by accident. He named the final training, and said he is sure other places exist. He also said that settings which do not change the training are valuable on screen: they show how a result moves across a setting's range. Every decision below is his to revoke.

**The answer in one paragraph.** Walk-forward protects exactly one stage: the model. The prediction panel is out-of-sample for the model and in-sample for everything chosen after looking at it: rules, costs, timing, benchmark, period. Reuse makes those choices almost free, so it multiplies the unprotected part. The same reuse also pays for the cure: with one panel and many cheap simulations, the platform can pick rules using only the past, measure how often the best variant fails later, and count every result shown. So the plan ships each saving behind the guard it needs, and the guards themselves are built from the shared data.

## 0. Coverage, and a correction to R4

| Read | What |
|---|---|
| In full | Everything listed in R4. ENG-259 comments of 03/11 (reuse of training; instant adjustments; investigation (f) to (n); the founder's answers 1 to 16; decision 14 and what happens on submit; live places; the server agent's six answers), and of 30/11 (minimal design for hold-out and grids, and its review). finance-backend `model_lab_holdout.py` and the hold-out parts of the compiler, pricing and the V16 migration (#162, merged as `d7b07b4`). ENG-339: the 8 newest comments |
| In part | ENG-259: the rest of its 26-part export was searched, not read. ml-lab: `training/calibration.py`, `fit_final_model`, the walk-forward runner around the final fit, `decay/service.py` (the status rule only). strategy-lab: `ml_lab/decay.py` and `signals/reliability_gates.py` (the parts cited). Team Skills selected `compatibility-ordered-rollout`, `prior-art-before-design`, `production-faithful-integration-proofs` and `topic-investigation-depth`; read as returned by the selector, without their reference files |
| Not read | The B2.5 work in progress: its branch has no commit beyond `main`, so its quote changes cannot be seen. The Phase 3 worker side (not written yet). The Notion ADR for the Model Registry (only its summary in ENG-259). finance-feature-store. Production state |

**What R4 missed.** The founder set this direction on 03/11, and R4 did not read those comments. Already decided then, and confirmed by him:

- variants run as a tree: one training per distinct model, rules and backtests from the same predictions (answer 9, "agreed in principle");
- price per stage: training expensive, rules and backtest cheap, instant adjustments free (answer 10);
- instant adjustments from stored series or grids computed by the worker; costs and slippage analytic; the benchmark from a stored return series;
- a hold-out the sliders never touch, opened on submit; a counter of configurations explored;
- on submit, the final model is trained again on all data up to the newest dataset, once, with no walk-forward.

So R4's ideas N2 (benchmarks at read time) and N3 (the worker shares trainings), and its decision 1, were not new. R4 added the exact inventory, the duplicate variants, the stage keys and the dependence between trials. Backend #160 (B2.10) moved the quote away from the 03/11 structure only because sharing was not built.

*(ran)*, *(read)* and *(judgment)* mark claims as in R4. Prior art was checked by web search this time, except where marked.

## 1. The map: every path from efficiency to overfitting

"M" is a mechanical guard: the platform enforces it. "D" is disclosure: the screen says it and the reader must care. "Today" says whether the guard exists.

### 1.1 Choosing on the same days

| # | Path | Guard | Type | Today |
|---|---|---|---|---|
| P1 | **Rules chosen on the panel they are judged on.** Thresholds, smoothing, holding rules, sizing. One training makes each try almost free | G1 counted looks; G2 picked-forward line and overfitting probability; G4 hold-out | M | The ledger counts variants. Nothing else |
| P2 | **Assumption shopping.** Costs, slippage, execution timing, cash rule moved until the result looks good | The declared values are fixed at admission and are the headline. All others are shown together as a range, never picked | M + D | Stress shows costs ×2 and a day's delay. The declared values are in the definition hash |
| P3 | **Benchmark shopping** on `rise` and `barrier` theses | Headline benchmark is the admitted one. The others are drawn together. No control changes the headline | M | The benchmark is in the definition |
| P4 | **Period shopping.** `history`, `train` and `test` change which days are evaluated | G1; the same-dates guard; selection only among variants on the same days | M | Compare refuses different periods |
| P5 | **Conditioning after the fact.** The reader sees "it worked in calm markets" in the regime, sub-period or stress table, then adds that condition | The new run is a counted trial in the same family. No automatic picker may read stress or sub-period results. The claim's thresholds are fixed at quote time (B2.5) | M + D | Planned in B2.5 |
| P6 | **Diagnostics used to tune.** Reliability bins suggest the threshold; importances suggest the inputs | G1; the hold-out | M + D | n/a |
| P7 | **Stopping early and failed variants.** Cancel a set after the first results; variants that fail are not counted | Count every result that was served, also in a cancelled or failed test. Count variants that failed at simulation or later | M | The ledger counts whole completed tests only *(read)* |
| P8 | **Re-rolls.** Train the same recipe again and keep the better number | The same training key returns the stored result. Trials are identified by their result (G1), so a copy is one look | M | Seeds are fixed; nothing is stored |
| P9 | **A new family for a fresh start.** One ticker more, and the ledger and the hold-out reset | Hold-out exposure by overlap of assets, not equality. A run that starts from a stored panel inherits its parent's family | M | Built with equality *(read)*; the 30/11 review asked for overlap |
| P10 | **Another user or account.** The ledger is per owner | No sharing of stored work between accounts. The rest is disclosure | D | n/a |
| P17 | **A grid served whole.** The counter only sees clicks, but the browser got every point | Count what the API serves, at the first fetch | M | The table exists (`model_lab_explored_points`); nothing writes to it yet |
| P22 | **Weights between models** in a composite, tuned on the same panel | Same as P1. A learned combination needs its own walk-forward (03/11) | M | Phase 6 |

### 1.2 Leaks through shared or cached work

| # | Path | Guard | Type | Today |
|---|---|---|---|---|
| P11 | **A fitted object shared between folds.** A scaler, an encoder, a calibrator or a feature choice fitted once on all rows | Only stages with no fitted state may be shared across folds. A fitted object's key includes its training window. Proof: G0 | M | Each fold fits its own *(read)* |
| P12 | **A feature that reads the future.** One feature panel is cut into folds; this is safe only if each value uses data up to its own day | The strict causality audit; G0 on the feature panel | M | The audit exists. The lead-lag audit is blind at horizons of 10 days or more (ENG-339, 03/12) |
| P14 | **A whole-run report used as a rule.** **Found in the code:** with `decay: reduce` or `suppress`, strategy-lab reads one status for the run and applies it to every day. ml-lab sets that status from the last 63 days against the whole run *(read)*. A model that ends badly is switched off from the first day, which hides the loss | Block the two values at preflight until the status is dated. G0 on the rules stage catches this class | M | **Open today.** Not caused by reuse; found by asking which rule reads an upstream report |
| P15 | **One placebo for many variants.** The test covers the model, not the rules picked on top. Three trainings are three chances to pass | The p-value is adjusted for the number of trainings in the set. The screen attaches it to the model | M + D | Placebo is off |
| P16 | **A read-time computation that reads sealed days.** Benchmarks, grids, correlations, the picked-forward line | The public run ends the day before the hold-out, so its files do not hold those days. Any single-pass shortcut must prove G0 | M | Built this way in #162 |
| P24 | **A wrong bar.** Duplicates and near-copies raise the trial count but shrink the spread between trials. The chance line can end too low as well as too high | Identify trials by result; then test the set jointly (G2) | M | "Assuming independent trials" |

### 1.3 The final training and after

| # | Path | Guard | Type | Today |
|---|---|---|---|---|
| P18a | **The recipe drifts at the final training.** Any setting changed on submit has no evidence behind it | The final training uses the kept variant's recipe, equal byte for byte except the end date. Checked by hash on submit | M | Not built (Phase 5) |
| P18b | **The final model is judged on days it learned from.** Its curve over history is in-sample and always looks good. ml-lab already fits this model at the end of every run, on all rows *(read)* | No result is ever computed from a final model on days up to its training end. Its evidence is the walk-forward of the same recipe, the hold-out, and its live record | M | The backend only serves out-of-fold predictions *(read)* |
| P18c | **Submitting again until it looks better.** Tweak, submit, open, repeat | The hold-out opens once per owner, family and dates. Opening and submitting are one step in one direction | M | Open-once is built |
| P18d | **Choices that need data, made at the final training.** Early stopping, tree count, calibration picked on the newest days | Any such choice must be part of the recipe and run the same way inside every fold | M | No early stopping or search exists *(read)* |
| P19 | **Scheduled retraining picks the better version** on days the new one learned from | Versions are compared only on days after both were trained | M | Phase 6 |
| P20 | **Many stored models tried on new days,** and the best one kept | Each try on new days is a counted look for its family and dates. Only the first is called a forward test | M | U7 |
| P21 | **The platform picks the best of all users' models** for production | Put-forward needs the claim judged on the hold-out (B5.2). Review shows how many models were tried platform-wide | M + D | Planned |
| P23 | **Guard thresholds tuned after the fact** | Thresholds fixed at quote time and inside the hash (B2.5) | M | In progress |

Not caused by reuse, listed so nobody thinks it was forgotten: the stocks are chosen today with hindsight (the `picks` limit, shown on screen), and adjusted prices are restated when dividends are paid.

## 2. The guards

| Id | Guard | What it does | Built from |
|---|---|---|---|
| **G0** | **Truncation proof** | Run the chain on data cut at day D. Every public output dated up to D, from folds complete by D, must equal the full run's output, byte for byte. Applied to features, predictions, rules and equity. It proves no stage reads the future, and it is the test that would have caught P14 | A dev-only test on the golden set of R4 §8.2. Required for every sharing unit and for the hold-out's worker pass |
| **G1** | **Counted looks** | A trial is a distinct result that was served. Identity is the hash of the variant's daily net returns on public days, not its config. It is counted when served: variants, grid points, range views. Copies count once. Configs are only a prediction of which results will be equal | Backend, from the bundle at settlement. The stage keys of R4 predict it and name the clusters |
| **G2** | **Honest set results** | Three numbers for every set of two or more distinct results. (a) **Picked-forward line:** for each fold, take the variant that was best on the earlier folds and use its returns in this fold; the first folds use the base variant. This is what "always pick the best so far" would have earned. (b) **Probability that the best fails:** split the days into blocks, pick the best on half, rank it on the other half, over all splits. (c) **A joint bar:** the best of the set against a bootstrap of the best over all variants' series resampled together | Backend at read time, from the daily series the bundles already hold. No worker change. The set's numbers are stored at settlement because bundles expire |
| **G3** | **The base variant** | The first value of every swept setting defines the base: it is `v001`. It is declared by the draft before any result exists. Headlines show the base and the picked-forward line. The best variant is shown, never as the headline | No contract change: `v001` is already the product of the first values |
| **G4** | **Hold-out rules for shared work** | Grids, range views and every read-time number use public days only. A stored panel carries its "labels used through" and "predicted through" dates. `seen_before` uses overlap of assets. A variant that was picked after results can only reach "Holds" on a claim through the hold-out | Phase 3 (#162) plus the changes in §4 |
| **G5** | **Final-training lock** | P18a to P18d as one rule: same recipe, no in-sample results, one-way submit, no data-dependent choice outside the folds | The registry's recipe hash (Phase 5) |
| **G6** | **Surfaces, not choices** | Assumptions and benchmarks are drawn as a range around the declared value. No control makes another point the headline | Frontoffice rule plus a fixture test |
| **G7** | **No re-roll** | Inside one account, the same training key gives the stored result while it is retained. Never shared between accounts | U2 inside a run; U7 between runs |

**Why G2 and not only a counter.** A counter with a formula is right only if the trials are independent. Hundreds of grid points on one panel are not. The honest alternatives are to estimate the dependence or to avoid needing it. G2 avoids it: (a) measures the picking procedure directly, (b) and (c) use every variant's series together. All three need the full matrix of daily returns, and sharing one panel is what makes that matrix cheap.

**What stays disclosure.** P5, P6, P10 and part of P21. For these the platform can count and mark, not prevent. The hold-out is the only guard that does not depend on the reader's good faith, so it must be the default before results leave the `internal` plan (decision 3 of the plan already says so).

## 3. Decisions

Each has a reason and a test that would show it wrong.

| # | Decision | Reason | It is wrong if |
|---|---|---|---|
| D1 | **Charge each distinct training once.** Rules, simulations and checks stay per variant. It takes effect only when U2 is installed and G1, G2 and G3 are on screen | It is the founder's structure of 03/11, and the quote must charge what execution does. The guards come first because the lower price invites more tries | Once 20 hold-outs have been opened: if more than 15% of them fall below the lower end of the 90% interval shown for the kept variant, the guards are not holding. Then sweeps are capped at 8 rule sets per training until G2 is fixed |
| D2 | **Benchmarks at read time are free and not counted,** only for `rise` and `barrier`, only drawn all together, with the admitted benchmark as headline. For `outperform` the benchmark is the hypothesis and needs a run | Nothing is picked, so nothing is selected | A fixture test finds any screen or route where a benchmark other than the admitted one feeds a headline, a check or a keep |
| D3 | **Limits.** 64 results per run stays. Grid points and range views are counted looks (G1), counted when served. A range view moves one setting around the base, at most 15 points (the 03/11 grid). No cap on looks per family: the bar rises instead | The founder wants ranges on screen as analysis. A range around a declared point shows plateau or peak, which is evidence. Picking the peak is selection, so the points are counted | In dev, a 64-variant set on shuffled labels: the joint bar of G2 must be passed by the best variant in at most 10% of 200 repeats. If more, the bar is too low and ranges stay off |
| D4 | **`thorough` on sets: one placebo suite per distinct training,** with the p-value multiplied by the number of trainings in the set. This replaces condition 5 of the Phase 4 decision 1. Conditions 1 to 4 and 6 stay | The suite tests the model. R4 showed 27 variants can be 3 models | Shuffled-label sets with 3 trainings: any training passes at the adjusted 5% in more than 6.5% of sets |
| D5 | **A trial is a distinct served result** (G1). Exact copies are refused at preflight where the config shows them, and counted once where only the result shows them | Config hashes can be wrong in both directions. The result cannot | Two variants with different daily series get the same identity, or the same series gets two |
| D6 | **A set's headline is its base variant and its picked-forward line** (G3, G2). A claim on a variant that was not the base, in a set with more than one distinct result, reads "picked after results" on public days and can hold only on the hold-out | This is the mechanical answer to P1. It lets cheap sweeps exist without making their best result a claim | On shuffled labels the picked-forward line's 90% interval excludes zero in more than 10% of sets |
| D7 | **Final training is locked** (G5) | The founder's named case. The final model has no test of its own; any freedom there is unmeasured | A submitted model's recipe hash differs from its kept variant's in anything but the end date, or any served number comes from a final model on days it learned from |
| D8 | **`decay: reduce` and `suppress` are refused at preflight** until strategy-lab reads a status dated day by day | A look-ahead in the rules today (P14) | G0 on a run with those values shows equal positions before D with and without the later data. Then the block was not needed |
| D9 | **G0 is a required proof** for U2, for the hold-out's worker pass and for any later cache | It is the only test that catches a leak nobody thought of | n/a: it is the test |
| D10 | **No re-roll, no sharing between accounts** (G7) | P8 and P10 | n/a |
| D11 | **Hold-out exposure by overlap:** `seen_before` is true when another opening or test of the same owner and label shares more than half of the assets and any hold-out day. A run from a stored panel inherits the parent's exposure | P9. The 30/11 review asked for overlap; the code compares for equality | In the durable record, count families that differ by one or two tickers and overlap in dates. If there are none after a month of use, equality was enough |
| D12 | **Research runs do not fit the final model.** It is fitted once, on submit | Every variant pays for a fit on all rows that nothing reads *(read)*, and its existence invites P18b | A consumer of the final artifact is found in the Model Lab chain |

Decided by me and open to the coordinator: I did **not** start U1. The founder's standing note is that this model is for framing and research, not implementation, and the B2.5 work in the same files cannot be inspected. U1 is the first unit of the plan and is cut so that half of it cannot collide (§4).

## 4. The plan

"Guard first" is a dependency, not a wish: a unit lists the guard that must be **installed** before it turns on.

| # | Unit | Repos | Needs installed first | Compiled job changes? | Binding, migration | Proof |
|---|---|---|---|---|---|---|
| **1** | **U1a Stage keys.** A new module: compiled config → the eight keys of R4, dead settings removed. Preflight refuses exact copies (D5) and `decay` ≠ `ignore` (D8). Nothing else is wired | backend | — | No | Release only | Policy export byte-identical to `main` for every draft that still passes; the R4 counts (27 → 3/9/27, 12 → 5, 9 → 1) as tests |
| **2** | **U2 Worker tree,** behind a worker flag, off. Group the admitted variants by training key; one snapshot and one training per group; rules and backtest per variant on it | orchestrator | — (it changes no result, no price, nothing on screen) | No | Worker binding | **G0**, and the identity proof of R4 §8.2: sharing off and on give byte-identical members per variant. A model type that fails keeps training per variant |
| **3** | **G1 + U1b Counted looks.** Result hash per variant at settlement; ledger and chance line count distinct results, also in cancelled and partly failed tests (P7); the quote returns true `trainings`, `rule_sets`, `simulations` | backend | U1a | No | **Migration** (result hash, training key, set numbers). Ride with the next platform migration after V16 | Start after B2.5 merges: same files (quote, admission). Vectors unchanged |
| **4** | **G2 Honest set results.** Picked-forward line, probability that the best fails, joint bar; stored at settlement | backend (`model_lab_statistics.py`) | Unit 3 | No | Same migration as 3 | D3's and D6's shuffled-label tests in dev, on the synthetic dataset |
| **5** | **Screens for 3 and 4.** "27 variants · 3 trainings"; dots grouped by training; base and picked-forward as headlines; "picked after results" on claims | frontoffice | 3, 4 merged; parser first for any new checked value | No | Vercel | Design unit with visual review. Coordinate the claim state with B2.5 |
| **6** | **U3 Price** (D1) | backend | 2 installed and on; 3, 4, 5 live | No | Release only | Vectors unchanged. Jobs admitted earlier settle as quoted |
| **7** | **One contract round for three job changes.** (a) the four benchmark series in the selection and the bundle (D2); (b) the market-context column in every job, which B2.8 regimes also needs and which makes the market condition a pure rules setting (R4 N13); (c) no final fit in research runs (D12) | backend, orchestrator, ml-lab | G6 rule in the frontoffice for (a) | **Yes** | One worker binding | New vectors exported; the orchestrator's policy tests run against them before the backend merges; reader before writer: worker first, then the backend flag |
| **8** | **Hold-out worker pass that reuses folds.** The sealed pass fits only the folds that start in the hold-out; the earlier ones are the public run's | orchestrator, ml-lab (with the Phase 3 unit) | #162 installed | Yes (Phase 3's own) | Phase 3's binding | **G0**: the public run equals a run on truncated data. Then lower `holdout_factor` from 1.0 to the measured share |
| **9** | **D11** overlap in `seen_before` and lineage | backend | #162 | No | Possibly none (query change) | Tests in `test_model_lab_holdout.py` |
| **10** | **Grids and range views** (the 03/11 design): worker grids on the tuning period; `explored_points` written when served (P17) | orchestrator, backend, frontoffice | 3, 4, 8 installed | Yes | Binding | D3's test; a grid fetch raises the count by its points |
| **11** | **Placebo and seed variance per training** (D4) | ml-lab, orchestrator, backend (cloud Phase 4) | 2 installed; ml-lab #21 and #25 merged | Yes | The Phase 4 binding or the next | D4's test |
| **12** | **Dated decay status,** then lift the block of D8 | ml-lab, strategy-lab, backend | — | No (config unchanged) | Binding | G0 on a `decay` run |
| **13** | **G5 final-training lock** and **U7 start from a stored panel** | backend, registry, orchestrator | Phase 5 (ENG-199); 9 | Yes | Both | G0; recipe-hash equality test |

**What can start now, in parallel:** 1 and 2. They touch different repos, change nothing a user sees, and neither needs a guard beyond its own proof. **What must wait:** 3 for B2.5; 6 for 2 to 5; 10 for the hold-out.

**Coordination.**

| With | What |
|---|---|
| B2.5 (`eng259/b25-checks-v2/r1`) | Two requests: the claim reason "picked after results" (D6), and no check may take a non-declared assumption or benchmark as input (D2). Unit 3 waits for its merge. Any new checked value ships in the frontoffice first |
| Phase 3 (`eng259/p3-holdout/r1`) | Three requests: D11 overlap; G0 as the proof of the worker pass; decide whether the sealed pass carries the rules' state over the boundary or starts flat, and say so on screen. Unit 8 is an optimisation of its worker pass, not a different design: the public run stays "a run on data that ends the day before" |
| Cloud Phase 4 (ENG-339) | D4 replaces condition 5 once unit 2 is installed. Nothing changes for #21 and #25 |
| Pricing (#160) | Stays as it is until unit 6. #160 already charges what execution does, which is the right rule; unit 2 changes what execution does |
| Server agent | Units 2, 7, 8, 10, 11 and 12 reach production through bindings; unit 3 through a migration. Try to group 2 with the next binding already planned, and 3's migration with the next one |

**Savings, in order of size** *(judgment; to measure on the first real set)*: unit 2 removes most trainings in any sweep of rules or costs (27 → 3 in the example). Unit 8 removes most of the second training a hold-out costs today. Unit 7c removes one fit on all rows per variant. Unit 7a removes whole runs whose only change is the benchmark.

## 5. Prior art checked for this note

| Source | Use here |
|---|---|
| Bailey, Borwein, López de Prado and Zhu, "The Probability of Backtest Overfitting", Journal of Computational Finance 20(4), 2017 ([SSRN](https://papers.ssrn.com/abstract=2326253)) | G2 (b): combinatorially symmetric cross-validation on the matrix of trial returns |
| Bailey and López de Prado, "The Deflated Sharpe Ratio", Journal of Portfolio Management 40(5), 2014 ([SSRN](https://papers.ssrn.com/abstract=2460551)) | The chance line in use today. Its count is of independent trials; later work clusters trials to estimate that count. The averaging formula quoted in R4 §5.2 was **not** confirmed by the search: check the paper before using it |
| Cawley and Talbot, "On Over-fitting in Model Selection and Subsequent Selection Bias in Performance Evaluation", JMLR 11, 2010 ([JMLR](https://www.jmlr.org/papers/v11/cawley10a.html)) | P1 stated in general: selection overfits too, and the cure is a second, outer loop. G2 (a) is that outer loop for rules |
| Dwork, Feldman, Hardt, Pitassi, Reingold and Roth, "The reusable holdout: Preserving validity in adaptive data analysis", 2015 ([arXiv](https://arxiv.org/abs/1506.02629)) | Why a hold-out that is read many times stops working, and why ours opens once. Their method answers many queries by adding noise; we chose the simpler rule |
| Blum and Hardt, "The Ladder: A Reliable Leaderboard for Machine Learning Competitions", ICML 2015 ([PMLR](https://proceedings.mlr.press/v37/blum15.html)) | A ledger of best-so-far results that resists repeated tries. Close to our trial ledger; worth reading before unit 10 |
| White, "A Reality Check for Data Snooping" (2000); Hansen, "A Test for Superior Predictive Ability" (2005) | G2 (c). From memory, not re-checked |
| Walk-forward optimisation as practised in trading-system design (Pardo) | G2 (a) is this, applied to rules on stored predictions. From memory |

## 6. What I am not sure of

- **P14** is from reading two files, not from a run. Unit 1's block is cheap and unit 12's proof settles it.
- **Unit 2** assumes the export and the lineage check accept several variants on one ml-lab run. Read `platform_exports.py` first.
- **G2 (a)** ignores the cost of switching variant at a fold boundary and the rules' state at that moment. State the approximation on screen, or charge one full turnover at each switch.
- **D11's "more than half"** is a first number. Its test says when to change it.
- **Whether results are visible before a set completes** was not checked. If they are, P7's count matters more.
- The savings are estimates. Nothing here was measured on the worker.

---

Token use for this note (an estimate): about 6M tokens processed over about 45 tool calls, most of it re-read context; about 150k of fresh reading and about 9k written.
