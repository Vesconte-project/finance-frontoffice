# R4: which setting changes which stage, and what one run can reuse from another

Research only. No code changed. Written 2026-12-04 (night of 03/12) by a research sub-agent (Fable 5.2) for ENG-259 and ENG-339, unit `eng259/settings-reuse-design/r1`.

**The question.** A set runs many variants of one thesis. Today the worker runs the whole chain for every variant, and the quote charges one training per variant (finance-backend #160). The founder's point (03/12): what defines a training is the label and its inputs, not the benchmark used to judge the result. "Above SPY in 10 days" puts the benchmark in the label. "Above today's price in 10 days" does not, so one trained model could serve every benchmark. This note generalises that.

**Coverage.**

| Read | What |
|---|---|
| In full | `README.md` and `plan.md` in this folder. finance-backend `model_lab_compiler.py`, `model_lab_pricing.py`, `model_lab_execution.py`, `configs/model-lab-pricing.json`, `configs/research-market-template.json`, `compile_variants` in `research_self_service.py`. finance-research-orchestrator `platform_child.py`, `model_lab_policy.py`. ENG-339: the description and 41 of its 42 comments. |
| In part | ENG-339's decisions comment (23:11 UTC): sections 1 to 8 read, the end of its summary table not. ENG-259: the 12 latest comments only (02/12 to 03/12), not the description or older comments. `frame.md`, `repo-survey.md`, `ia-and-checks.md`, `old-frontend-lessons.md`: searched for reuse and shared training, not re-read. finance-backend `model_lab_statistics.py` (chance line), `model_lab_envelope.py` (ledger query), `model_lab_keep.py`, `model_lab_stress.py`, `model_lab_seed_variance.py` (headers and the parts cited). finance-ml-lab `training/dataset.py`, `reproducibility/fingerprint.py`, `models/factory.py`, `splits/purged.py`, `research/seed_variance.py`. finance-strategy-lab and finance-backtest `config.py`, backtest `robustness/stress.py` (header). Orchestrator `config.py` (the `existing_run_id` fields). |
| Not read | Notion. The Phase 3 hold-out design in Linear (30/11) and its unit's work in progress. finance-feature-store code. The strategy-lab and backtest engines beyond their config models. The frontoffice composer code. Production state. |

**How claims are marked.** *(ran)* means I ran the backend compiler on its own test fixtures (`tests/test_model_lab_compiler.py`) and counted distinct engine configs. *(read)* means I read the code. *(judgment)* means my reasoning, not checked. The prior art in section 6 is cited from memory; I did not re-fetch the papers or the tools' documents tonight.

---

## 1. Findings in short

1. **The chain is a tree, and the set walks it leaf by leaf.** A sweep of three models, three confidence levels and three costs is 27 variants. It holds 3 distinct trainings, 9 distinct rule sets and 27 simulations *(ran)*. The worker trains 27 times.
2. **Some variants are exact duplicates.** A parameter that does not apply still multiplies the set. `model: [gbm, logit] × alpha: 3 values × trees: 2 values` is 12 variants and 5 distinct configs. `knn × alpha: 3 × trees: 3` is 9 variants and 1 distinct config *(ran)*. All are trained, charged and counted as trials.
3. **The benchmark is the founder's case, and it is true in the code.** With the label `rise` or `barrier` the benchmark only sets `backtest.benchmark.symbol`. With `outperform` it also sets the label's reference price *(read)*. Two smaller couplings exist: the benchmark is in the common-history start date, and it cannot be swept inside one set today (section 3).
4. **No hash that exists today can key a reuse.** `definition_hash` covers the whole draft, including the sibling values of the sweep, the thesis id and the rigor. The same variant in two different sets has two different hashes *(read)*.
5. **The cheapest reuse needs no contract change.** The worker can share one training between the variants of a set by itself, because the orchestrator already accepts `existing_run_id` for each step. The compiled job stays the same, so the B0.4 vectors stay byte-identical. It needs a worker binding only *(read, feasibility to confirm in the unit)*.
6. **Reuse must not change the trial count, but it tells us how the trials are related.** A trial is a result the researcher got to see. 27 variants on 3 trainings are still 27 trials. They are not 27 independent trials, and the stage tree says which ones move together.
7. **Cheap variants are the dangerous ones.** Costs, execution timing and the benchmark are the cheapest settings to vary and the easiest way to flatter a result. The answer is to show all of them at once, never to let the reader pick one.

## 2. The chain and its stages

| # | Stage | Engine | What it produces | Kept after the run |
|---|---|---|---|---|
| 1 | Data snapshot | orchestrator, feature-store | The rows for the chosen stocks and dates | No (scratch database, one per attempt) |
| 2 | Features | feature-store, ml-lab | The input columns, lagged | No |
| 3 | Labels | ml-lab | What each row is asked to predict | No |
| 4 | Training | ml-lab | One fitted model per walk-forward fold | No |
| 5 | Predictions | ml-lab | The out-of-fold prediction panel | Yes, `predictions.ndjson` in the bundle |
| 6 | Signals and rules | strategy-lab | A target position per stock and day | Yes, `strategy.ndjson` |
| 7 | Positions and backtest | backtest | Daily equity, costs, positions | Yes, `backtest-daily.ndjson` and others |
| 8 | Evaluation | backtest, backend | Benchmark, excess, stress, intervals, chance line | Partly computed at read time by the backend |

One attempt loads the dataset once into one scratch database and then runs stages 1 to 8 for each variant in turn (`platform_child.execute`) *(read)*. So the variants of a set already share a database. They share nothing else.

## 3. Inventory: every setting and the earliest stage it changes

"Stage by effect" is the earliest stage whose output really changes. "In the config of" is where the compiler writes it today. The two differ in several rows, and each difference is either a duplicate we pay for or a reuse we cannot take yet.

### 3.1 Draft fields

| Setting | Stage by effect | In the config of | Notes |
|---|---|---|---|
| `assets` | 1 Data | feature-store, ml-lab | Also a model input: `entity_identity: one_hot`. The first ticker in sorted order is the calendar symbol. Adding one stock changes everything |
| `sentence.universe` | 1 Data | n/a | Only `picks` runs |
| `sentence.who`, `families` | 2 Features | feature-store, ml-lab | The feature list. `who` is also stored as the ledger's `family_rules`, which is a misleading name: it is the input family |
| `sentence.does` (`label`) | 3 Labels | ml-lab, strategy-lab | `barrier` also changes the task and the rules route. Cannot be swept: the sentence holds one value |
| `sentence.horizons` | 3 Labels | ml-lab | Also sets the purge of overlapping labels and the effective n of the intervals |
| `sentence.gains`, `losses` | 3 Labels, **only with `barrier`** | ml-lab | Not enumerated for other labels |
| `sentence.benchmark` (`bench`) | **3 Labels with `outperform`; 8 Evaluation otherwise** | feature-store and ml-lab (reference price), backtest | See 3.4. Cannot be swept inside one set |
| `sentence.condition` (`regime`) | 6 Rules by effect | feature-store, ml-lab, strategy-lab | Adds the VIX flag as a context column to the matrix and the panel. ml-lab says context columns never remove a row (`training/dataset.py`), so the model should be the same. Today the whole config differs *(ran)*. Cannot be swept |
| `rigor` | None today. With the placebo suite on: extra refits beside stage 4 | metadata; ml-lab diagnostics | Changes no stage output. Multiplies the training price |
| `diagnostics.scout`, `decay`, `robust` | None: side reports of stage 4 | ml-lab diagnostics | To confirm that no report changes the predictions |
| `diagnostics.lookahead` | None | n/a | Ignored: the audits are always on |
| `reuse_test_id`, `register_candidate` | n/a | n/a | Blocked at preflight |
| `thesis_id` | None (ledger scope) | metadata | It is inside `definition_hash` |

### 3.2 Swept values (`draft.values`)

| Key | Stage by effect | Applies only when | Notes |
|---|---|---|---|
| `history` | 1 Data | always | Sets the start date. Not sweepable |
| `lag` | 2 Features | always | Also lags the regime flag. Not sweepable |
| `horizon`, `label`, `gain`, `loss` | 3 Labels | see 3.1 | |
| `model` | 4 Training | always | `ridge` also changes the label (a return, not a class) and the rules route |
| `train`, `test` | 4 Training | always | `test` is also the step. Both move the out-of-sample period, so they also change **which dates are evaluated** |
| `embargo` | 4 Training | always | Written as a fraction of the window's calendar days, so its meaning in days depends on `history` |
| `alpha` | 4 Training | `logit`, `ridge` | **Dead for the other four models** |
| `trees` | 4 Training | `forest`, `gbm` | **Dead for the other four models** |
| `calib` | 5 Predictions | classifiers | Applied after the fit. One fit could serve several calibrations. Not sweepable |
| `conf` | 6 Rules | probability models, `barrier` | Dead by effect with `ridge`, but still written into the rules config *(ran)* |
| `exitgap` | 6 Rules | probability models and `exitgap < conf` | Otherwise hysteresis is off and the value is still written *(ran)* |
| `smooth` | 6 Rules | `smooth > 1` | |
| `minhold`, `cool` | 6 Rules | always | |
| `decay` | 6 Rules | always | `reduce` and `suppress` need the decay report from stage 4, so they switch a diagnostic on in the ml-lab config: 3 values give 2 ml-lab configs *(ran)* |
| `sizing` | 6 Rules | probability models | `conviction` reads `conf`. Not sweepable |
| `maxexp` | 6 Rules **and** 7 Backtest | always | Written to both the sizing and the portfolio |
| `exec`, `pmode`, `cash` | 7 Backtest | always | |
| `cost`, `slip` | 7 Backtest | always | B2.4 already re-simulates these on the same signals (the cost grid, costs ×2) |
| `bench` | 8 Evaluation, or 3 | see 3.4 | |

### 3.3 What the compiled job adds

| Fact | Stage | Notes |
|---|---|---|
| Dataset sha, cutoff, selected shards | 1 | The identity of the data |
| Snapshot version | 1, identity only | Built from the submission id and the variant name. It makes every snapshot unique, so nothing is shared even inside one set |
| Seed 42 (`random_seed`, `random_state`) | 4 | Changes the fit for `forest`. `gbm` ignores it with the default settings, and for `svm` it only moves the probabilities (ENG-339, 22:06) |
| Template values: `signal_to_return_lag_days`, `return_basis`, timing contract, `entity_identity` | 2, 4, 7 | Fixed by the pinned template; part of every key through the template sha |
| Engine commits (runtime lock) and library versions | all | Part of every key |
| `run_facts`, `public_request`, `model_lab_choice` | none | Descriptive. They are inside `definition_hash` |
| Bundle contract v1 or v2 | export only | |

### 3.4 Settings whose stage depends on another setting

| Setting | Depends on | Rule |
|---|---|---|
| `bench` | `label` | `outperform`: labels. `rise`, `barrier`: evaluation only |
| `bench` | the dataset | The benchmark symbol is in `_needed_symbols`, and the start date is the first day on which every needed symbol has prices. A benchmark with a shorter history than the stocks moves the start date, and then it changes stage 1. With SPY, QQQ, VTI and IWM and at most 10 years this should be rare *(judgment)*. The key must use the effective start date, not the benchmark name |
| `alpha`, `trees`, `calib` | `model` | Apply to some models only |
| `conf`, `exitgap`, `sizing` | `model`, `label` | Off for `ridge` and `barrier` |
| `gain`, `loss` | `label` | `barrier` only |
| `embargo` | `history`, dataset | A fraction of the window |
| `decay` | a stage 4 side report | A rules setting with an upstream need |
| `regime` | context column | A rules setting that changes the matrix |
| `maxexp` | n/a | Two stages at once |
| `train`, `test`, `history` | n/a | Change the evaluated dates. Two variants that differ here are judged on different days |
| Hold-out (Phase 3) | fold layout | If the hold-out is the last folds of the same walk-forward, it changes stage 8 only (what is shown). If it shortens the data, it changes stage 1 |
| Placebo, seed variance (Phase 4) | `rigor`, `model` | Side work of stage 4. Their natural unit is the training, not the variant |

## 4. The reuse model

### 4.1 One key per stage

Each stage gets a key: the hash of the settings that take effect at that stage, the key of the stage before it, and the engine commit. Settings that are dead for this variant are left out. Descriptive metadata is left out.

| Key | Made of |
|---|---|
| `data` | Dataset sha; stocks; effective start and end; columns read; reference symbol if any |
| `features` | `data`; feature list; lag; entity identity; timing contract; feature-store commit |
| `labels` | `data`; label type; horizon; thresholds or barriers; price column; reference symbol |
| `training` | `features`; `labels`; task; model type; **only the hyperparameters that apply**; train, test, step, embargo in days; seed; ml-lab commit; runtime lock |
| `predictions` | `training`; calibration; context columns |
| `rules` | `predictions`; the rules config with switched-off parts removed; strategy-lab commit |
| `simulation` | `rules`; price basis; execution; portfolio; cash; costs; backtest commit |
| `evaluation` | `simulation`; benchmark symbol and type; statistics version |

ml-lab already computes eight fingerprints per run (`config`, `data_snapshot`, `feature_set`, `label`, `split`, `preprocessing`, `model`, `run`) *(read)*. They are the right idea in the wrong place: its data fingerprint uses the snapshot's name and version, which are unique per variant. The keys above must be computed from content.

### 4.2 What can be shared

| Shared object | Serves | Today |
|---|---|---|
| One snapshot and feature panel | Every variant with the same stocks, dates, features and lag | Rebuilt per variant |
| One training and prediction panel | Every rules, backtest and evaluation variant on it | Retrained per variant |
| One rule set | Every backtest variant on it | Rebuilt per variant |
| One simulation | Every benchmark and every statistic | The benchmark is fixed in the run |
| One fold's model | The same thesis run again on a later dataset | Not possible: fold dates move with the cutoff (idea N6) |

### 4.3 Three kinds of reuse, three kinds of proof

| Kind | What it is | Is the result identical? |
|---|---|---|
| **A. Inside one attempt** | Compute a stage once, feed it to every variant that has the same key | It is the same object, so there is nothing to compare. The only question is whether the variants' own outputs equal what they were before sharing. Prove it once per binding (section 8) |
| **B. From a stored run** | A later run starts from the stored prediction panel of an earlier one | Identical to the stored run by construction. Not provably identical to a fresh retraining unless the stage is deterministic |
| **C. Read time** | The backend derives a new evaluation from stored daily rows | Arithmetic on stored rows. Deterministic |

**The receipt should state lineage, never claim re-run equality.** "Predictions from training `T` of run `R`" is always true. "The same as if we had trained again" is only true for some models.

| Model | A fresh retraining gives | Why |
|---|---|---|
| `ridge`, `knn` | The same numbers on the same runtime | Closed form; no random draw |
| `logit` | The same on the same runtime and thread count *(judgment)* | Iterative solver; floating-point sums can depend on threads |
| `forest` | The same with the same seed | Seeded |
| `gbm` | The same on CPU with the same thread count *(judgment, to test)* | The seed is ignored with default settings; histogram sums can depend on threads. Do not assume |
| `svm` | The same since the seed fix (ml-lab #19); before it, the probabilities differed run to run | Probability calibration draws at random |
| Any model on a later dataset | Statistically close, never identical | Adjusted closes are restated when a dividend is paid, so old rows change in the last digits |

Walk-forward makes this finer: each fold is its own fit, so a mismatch can be located to a fold.

## 5. What this does to the science

### 5.1 What a trial is

The chance line asks: how good would the best of N tries look if none had skill? A try is **a distinct result the researcher saw and could have picked**. It is counted when it is evaluated, not when something is trained.

| Case | Trainings | Trials | Why |
|---|---|---|---|
| 27 variants: 3 models × 9 rule sets | 3 | 27 | 27 different return series were seen |
| 12 variants, 5 distinct configs (dead `alpha`, `trees`) | 5 | **5** | Seeing the same number twice gives no extra choice. Today the ledger counts 12 |
| `rise` thesis shown against 4 benchmarks | 1 | 1 for the Sharpe line; 4 for any claim about excess | The chance line uses the net Sharpe with a null of 0, and the benchmark is not in it *(read)*. But choosing the benchmark that flatters is a choice |
| A stress scenario (costs ×2) | 0 | 0 | Declared before the result, shown always, never picked |

So the rule is: **count trials per distinct `simulation` key for claims on the strategy's own return, and per distinct `evaluation` key for claims against a benchmark.** Never per training.

### 5.2 Sharing changes the dependence, not the count

Variants on one prediction panel move together. The chance line assumes independent trials, so with 27 correlated trials it sets the bar too high. That is the safe direction, but it will turn real results into "Unclear" (plan risk 1).

The stage tree gives the structure for free: the trainings are the clusters. Bailey and López de Prado give a correction for an average correlation between trials, and López de Prado and Lewis cluster the trials' return series to count the independent ones. We would not need to discover the clusters: we know them.

Proposal, in order of cost:

1. **Show both numbers.** "27 trials · 3 trainings". Keep the chance line on N = 27 and its label "assuming independent trials". No statistics change.
2. **Estimate the effective number** from the correlation of the variants' daily net returns, and show a second line. The daily series live in the bundles, which expire. **So the pairwise correlations, or the effective number, must be recorded at settlement** in the durable record. This cannot be added later for old sets.
3. **Test the whole set at once** with a bootstrap of the best result over all variants' daily series (White's reality check, Hansen's SPA). It handles any dependence and needs no formula. It costs nothing in the worker once the series are stored.

### 5.3 The cheapest settings are the easiest to abuse

The pricing note says instant adjustments cost nothing because they never reach the quote. If they also never reach the ledger, a reader can move a cost slider until the result looks good, at no price and with no trace. Reuse makes this worse, because more settings become instant.

Two rules close it:

- **Price by compute, count by looks.** A result shown is a trial whatever it cost.
- **Assumptions are shown as a surface, not chosen.** Costs, execution timing and, for `rise` theses, the benchmark describe the world, not the idea. Show the result under all of them at once: four benchmark lines, the cost grid, the three execution timings. The claim is judged on the one declared before the run. This is what B2.4 already does for costs ×2 and a day's delay. Nothing was picked, so nothing is added to the trial count.

This splits settings by role, which is a second axis beside the stage:

| Role | Settings | A change is |
|---|---|---|
| Hypothesis | stocks, inputs, label, horizon | A new thesis version |
| Estimator | model, hyperparameters, windows | A trial (tuning) |
| Decision | rules, sizing | A trial (tuning), strongly tied to its siblings |
| Assumption | costs, slippage, execution, cash, benchmark for `rise` | A stress, shown always |
| Replicate | seed | Never picked: summarised (B4.4) |
| Depth | rigor, diagnostics | Not a result at all |

### 5.4 Each piece of the plan

| Item | Effect of sharing |
|---|---|
| **B2.2 chance line, deflated Sharpe** | Count unchanged in principle; fix the duplicates; add the cluster count; later the effective number. The trial Sharpe variance across a set is lowered by duplicates today |
| **Trial ledger (B0.3)** | Record the `training`, `simulation` and `evaluation` keys per variant. The family key (`assets`, `does`, `who`) does not hold the benchmark, so a benchmark change stays in the family: correct |
| **B2.6 keep** | A keep should record its training key and how many siblings share it. Phase 5's Model object then has a natural identity: **the model is the training key; a kept variant is a model plus a rule set plus assumptions** |
| **B2.4 stress** | Already reuse at the rules key. It is the pattern to copy |
| **B2.9 compare** | Two variants on one panel can be compared with the same bootstrap draws, so the difference between two rule sets is measured without model noise. Much tighter intervals |
| **Phase 3 hold-out** | Seal at stage 8, not at stage 4. If the hold-out is the last folds of the same walk-forward, it costs no extra training and a hold-out run shares everything with a normal run. A stored panel must carry "predicted through" and "labels used through" dates, so a later reuse cannot show sealed days. Opening the hold-out for one variant tells the reader a lot about its siblings on the same panel. `seen_before` by family and dates already covers this, because a family is wider than a training |
| **Phase 4 placebo, seed variance** | They test the model, not the rules. Run them **once per training key**. Decision 1 (ENG-339) refuses `thorough` sets of more than one variant because of cost: about 5 fits per variant. Per training, a 27-variant set with 3 trainings needs 3 suites, not 27 |
| **Guard "same dates across variants"** | Variants with the same training key have the same out-of-sample dates by construction |
| **Pricing (B2.10)** | Section 9, founder's decision |

### 5.5 What the researcher should see

- **In the quote:** "27 variants · 3 trainings · 9 rule sets · 27 simulations". The four counts already exist in the quote's response (`variants`, `trainings`, `rule_sets`, `simulations`) and are all equal today.
- **In the composer:** each setting says what it costs to change: "retrains", "re-runs the rules", "re-simulates", "changes the comparison only". A sweep on a dead setting is refused with the reason.
- **On the set's dot strip:** dots grouped by training. The eye then sees whether the spread is between models or inside one.
- **Beside the chance line:** "27 trials on 3 trainings".
- **On a run:** "Model trained in this run" or "Predictions from run R". Never silent.
- **For a `rise` thesis:** all benchmarks drawn together, the declared one in ink.

## 6. Prior art

Cited from memory, not re-fetched tonight. Check before quoting outside this folder.

| Source | What it does | What we take |
|---|---|---|
| Build systems (Bazel, Nix) | Every step is keyed by the hash of its inputs; a step whose key exists is not run again | The whole model of section 4 |
| DVC pipelines | Stages declared with their params and inputs; a stage with unchanged inputs is skipped | Keys per stage with **only that stage's parameters** |
| scikit-learn `Pipeline(memory=…)`; dask-ml grid search | Cache fitted early steps; a grid search over a late step does not refit the early ones | Exactly "one training, many rule sets". dask-ml merges shared prefixes of the grid automatically |
| Qlib (Microsoft) | A model run stores its prediction as a record; strategy and backtest records are separate and read it | Stored predictions as the hand-over between training and rules |
| vectorbt | Signals as arrays; thousands of parameter sets simulated on one price and signal set | Rules and cost sweeps are array work, not jobs |
| Zipline Pipeline, Alphalens, LEAN's alpha / portfolio / execution modules | Signal, portfolio and execution are separate layers | The same layering as stages 5 to 7; Alphalens is our K1 |
| MLflow, Weights & Biases | Record parameters and lineage; do not skip repeated work | Lineage on the receipt; not a cache |
| Bailey and López de Prado, "The Deflated Sharpe Ratio" (2014) | The Sharpe bar rises with the number of trials; gives a correction for correlated trials | Count per evaluation; the effective number |
| Bailey, Borwein, López de Prado and Zhu, "The Probability of Backtest Overfitting" (2014 to 2017) | Uses the full matrix of every trial's returns | Needs every variant's daily series: keep them |
| López de Prado and Lewis, "Detection of False Investment Strategies Using Unsupervised Learning Methods" (2019) | Clusters trials to count the independent ones | Our clusters are known from the tree |
| White, "A Reality Check for Data Snooping" (2000); Hansen, "A Test for Superior Predictive Ability" (2005); Romano and Wolf (2005) | Bootstrap the best of many correlated strategies jointly | Option 3 in 5.2 |
| Harvey, Liu and Zhu (2016); Harvey and Liu, "Backtesting" (2015) | Higher bars for published factors; Sharpe haircuts | Supports counting every look |
| Simonsohn, Simmons and Nelson, "Specification Curve Analysis" (2020); Steegen and others, "Multiverse Analysis" (2016); Gelman and Loken, "The Garden of Forking Paths" (2013) | Show the result under every defensible choice instead of one | The assumption surface of 5.3 |

## 7. Ideas we had not thought of

Each is new to the plan as far as I read it. Each has a cheap test.

| # | Idea | Why it matters | Cheap test |
|---|---|---|---|
| N1 | **Dead settings make duplicate variants.** Refuse or collapse them | We charge and count trials that are copies. The ledger is wrong today | Done *(ran)*: 12 → 5 and 9 → 1. Next: compile every draft in the durable record and count |
| N2 | **Benchmarks at read time.** Export the daily series of all four benchmark ETFs with each run. The backend then compares a `rise` or `barrier` run with any of them with no job at all | The founder's example needs no worker reuse, no training, no price. It also removes benchmark shopping, because all four are shown | On the canary's bundle, recompute excess against its own benchmark in the backend and compare with the engine's figure |
| N3 | **The worker can share trainings without a contract change.** Group the admitted variants by training key inside the attempt and use `existing_run_id` | Most of the saving with the smallest change: no compiled-job change, so no B0.4 risk | In dev, run one 9-variant rules sweep with sharing off and on; compare the bundles (section 8) |
| N4 | **Count by looks, price by compute.** Free adjustments still enter the ledger | Otherwise the cheapest path to a good-looking result leaves no trace | Read the composer: do slider results reach the ledger today? (not checked) |
| N5 | **Where does the spread come from?** Split the variance of the set's results by stage: between trainings, between rule sets, between assumptions | A result that depends on the rules and not on the model is fragile in a way the reader should see. It also says which trials are really independent | On any stored set of 9 or more variants, compute the three shares from the stored scalars |
| N6 | **Anchor the folds to the calendar.** Fold boundaries on fixed sessions, not counted back from the dataset's cutoff | Tomorrow's dataset would then reuse every old fold and train only the new one. This is what scheduled re-tests (Phase 6) need | Compile the same draft on two cutoffs and compare the fold dates |
| N7 | **Recompute one cache hit in N.** Now and then, compute a shared stage again and compare it bit for bit with the stored one | A standing proof that reuse is identical, and an alarm for nondeterminism | Train the canary twice in dev per model type and diff the predictions |
| N8 | **Placebo and seeds per training.** | Unblocks `thorough` sets: 3 suites, not 27 | Arithmetic on decision 1's own numbers |
| N9 | **The hold-out as sealed last folds.** | The hold-out costs no extra training and reuses fully | Check the Phase 3 design against this (not read) |
| N10 | **The Model object is the training key.** | Phase 5 gets its identity from this work; "reuse a trained model" becomes "start from model M" | None needed: a naming decision |
| N11 | **Paired draws between siblings.** | Rule-set differences get tight intervals | In B2.9, compare two variants of one set with shared resampling and see the interval shrink |
| N12 | **Record the correlations at settlement.** | The effective number of trials cannot be rebuilt after the bundles expire | Size it: 64 variants give 2,016 pairs per set |
| N13 | **Always carry the regime flag in the panel.** | Then the market condition is a pure rules setting, and one training serves "any", "calm" and "volatile" | Train with and without the context column; the predictions must be identical |

## 8. Plan

### 8.1 Units and order

| # | Unit | Repos | Changes the compiled job? | Binding or migration | B0.4 proof |
|---|---|---|---|---|---|
| U1 | **Stage keys in the backend.** A pure function from a compiled config to the eight keys, with dead settings normalised. The quote returns true distinct counts. Preflight warns on a sweep over a dead setting. The read side reports trials as distinct `simulation` keys beside the raw count | backend | No | None. Keys computed from stored configs; persisted with the next migration | Export vectors byte-identical to `main` |
| U2 | **Worker shares inside one attempt**, behind a worker flag, off by default. Group the plan by training key; run snapshot and ml-lab once per group; run rules and backtest per variant on the shared run. Later the same for the rules key | orchestrator | No | Worker binding | Backend vectors unchanged; the orchestrator's policy tests pass unchanged; plus the identity proof of 8.2 |
| U3 | **Price what execution now does** | backend | No | None | Vectors unchanged. After the founder's decision |
| U4 | **Benchmarks at read time (N2).** A bundle member with the four benchmark series; the selection loads their shards; the backend serves every benchmark for `rise` and `barrier` runs | orchestrator, backend, then frontoffice | **Yes** (dataset selection) | Worker binding; frontoffice parser first if any checked value set grows | New vectors exported; orchestrator policy tests run against them before merge |
| U5 | **Dependence in the statistics.** Correlations or effective number recorded at settlement; second chance line; placebo and seed variance per training key | backend, ml-lab, orchestrator | Placebo part: yes | Migration (ride with Phase 3's); binding | For the placebo part |
| U6 | **Screens.** Quote tree, grouped dot strip, lineage line, benchmark overlay, composer hints | frontoffice | No | Vercel | n/a. Design units with the usual visual review |
| U7 | **Start from a stored model** (`reuse_test_id`). A job with no training step that loads a stored prediction panel as its input | backend, orchestrator | **Yes** (new job shape) | Binding; durable storage and retention for panels | Full: new template or request contract, like K1 |

Order: U1, then U2 and U6 in parallel, then U3 when the founder has decided, then U4, U5, and U7 last. U1 is the base for all of them and is backend-only.

Not in scope for now: sharing between accounts (a privacy and pricing question with little gain), and conditional enumeration that drops dead settings from the product (it changes the worker's variant count rule; the preflight warning in U1 covers most of it).

### 8.2 How to prove results stay identical

1. **Golden set.** One fixed draft per model type, each with a rules sweep and a cost sweep (for example 3 × 3).
2. **Run it twice in dev on the same worker build:** sharing off, then on.
3. **Compare every variant's bundle member by member.** Daily equity, positions, predictions and strategy rows must be byte-identical. Run ids, timestamps and paths are the only allowed differences, and the comparison lists them by name.
4. **A model type that fails step 3** is not shared until its cause is known. It keeps training per variant, and the reason is recorded.
5. **Run sharing off twice** as well. If that already differs, the model is not deterministic and the question is not about sharing.
6. **After install,** N7 keeps checking: one group in N is computed both ways.

The same golden set proves U1: the keys must predict exactly which variants come out identical in step 5.

### 8.3 Risks

| Risk | Cheapest test |
|---|---|
| A diagnostic or a context column changes the predictions, so a key that leaves it out is wrong | Step 3 above with `decay` and `regime` variants |
| The export or the lineage check assumes one ml-lab run per variant | Read `platform_exports.py` and the lineage check before U2; run one shared set in dev |
| A failed shared training fails many variants at once | Expected and correct. Check that B2.3 records each with the same code |
| Cheaper rule sweeps mean more trials and more "Unclear" results | Measure trials per thesis before and after; this is what 5.2 is for |
| The benchmark changes the start date | U1's `data` key uses the effective start date; test with a benchmark listed late |

## 9. Decisions for the founder

Only these need him. The rest I decided above with reasons, and each has a test that would show it wrong.

1. **Price of a shared training.** (a) Charge each distinct training once, as the 03/11 to 07/11 structure intended: a 27-variant rules sweep on one model pays 1 training, not 27. (b) Keep charging per variant. (c) Charge once and add a small fee per extra variant on it. Recommendation: (a), together with "count by looks". Exploring gets cheap; claiming stays hard.
2. **Benchmarks at read time are free and uncounted?** Recommendation: yes, because all are shown at once and none is picked. If one benchmark could be chosen for the headline after the run, it should count as a trial.
3. **Set size limit.** 64 variants per run is a compute limit. With sharing, 64 rule variants on one model are cheap. Keep 64 as a limit on trials per run, or raise it? Recommendation: keep it until the effective-number line (U5) is on screen.
4. **`thorough` on sets.** With placebo per training (N8), may decision 1's condition 5 be replaced by "one suite per distinct training"? It still needs the measurement in condition 3.

---

Token use for this note (an estimate): about 2.5M tokens processed over about 40 tool calls, most of it re-read context; about 190k of fresh reading and about 12k written. Within the research budget of the plan.
