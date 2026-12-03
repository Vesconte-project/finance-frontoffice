# Model Lab: the understanding frame (2026-12-02)

Purpose: the shared frame for the agents who will survey our repos and design the product. It says what a run is, what a researcher must be able to ask of it, what the backend must store for those questions to have answers, and how the answers are drawn.

Basis: reasoning from quantitative research practice. I read directory listings of the six engine repos, the first screen of five READMEs, `finance-frontoffice/docs/api/model-lab.md` (lines 1–80) and the head of the wave brief, only to match vocabulary. I read no engine code, no Linear or Notion, nothing in finance-backend or finance-data-ops, and only file names in Finance-main. Every statement below about what our code does is a hypothesis for the survey, not a finding.

## 0. The core idea

**A run is a claim plus the evidence for it.** The claim is the thesis sentence. The evidence is everything that lets a reader decide how far to believe it. A screen that shows a return and nothing else shows the claim twice and the evidence not at all.

**The "countless possibilities" reduce to a small algebra.** Every run is one cut of the same chain, wrapped in one operator.

The chain (our repos in brackets):

`data snapshot → features [feature-store] → labels + model → prediction panel [ml-lab] → signal panel / target exposure [strategy-lab] → positions, costs, returns [backtest] → candidate, bundle, active pointer [model-registry]`

Four evidence layers follow from it:

| Layer | What it measures | Typical evidence |
|---|---|---|
| Data | What went in | Coverage, missing rates, universe membership, timing of each input |
| Prediction | Does the model know anything | Rank correlation with outcomes (IC), calibration, per-fold scores |
| Signal | What the rules do with it | Time invested, switches, turnover, rows suppressed by gates |
| Portfolio | What an investor would have got | Net returns against a benchmark, drawdowns, costs |

The operators: **single**, **sweep** (many variants), **walk-forward** (many periods), **conditioned** (by regime or episode), **compare** (pairs), **live** (forward in time).

Consequences for design:

- The backend needs one base envelope, one block per layer, and one extension per operator. It does not need a contract per run type.
- The frontend needs one block library keyed by layer. A page assembles the blocks the run has, and marks the absent ones with a reason.
- A run must declare which layers it exercised. A good backtest with no prediction-layer evidence is a different object from one where the model's skill is visible.

**Two panel shapes change everything downstream.** The survey must say which each engine supports.

- *Single-asset timing* (hold SPY or cash): one time series. Cross-sectional statistics do not exist; the honest comparator is the benchmark at the same average exposure.
- *Cross-sectional selection* (pick stocks from a universe): rank statistics, quantile portfolios, listing lifecycle and capacity all become central.
- *Allocation basket* (weights across a few assets) sits between the two.

## 1. Kinds of runs

Each kind names the question it answers, what goes in, what must come out, and how it goes wrong.

### K1. Signal or factor test (no trained model)
- **Question:** does this measurable thing relate to later returns?
- **Inputs:** point-in-time universe, feature definition and version, horizon(s), forward-return definition, period, rebalance frequency, number of buckets, optional neutralisation (sector, size).
- **Outputs:** rank IC per date and its mean, t-statistic and ratio to its own volatility; bucket returns over time and top-minus-bottom spread; monotonicity across buckets; IC by horizon (decay curve); rank autocorrelation (implied turnover); coverage per date; breakdown by sector and size.
- **Failure modes:** overlapping forward returns inflate t-statistics by roughly the square root of the horizon; universe built with today's membership; fundamentals used before publication; microcaps or outliers carry the spread; a spread nobody can trade (illiquid short leg); single-asset data forced into a cross-sectional statistic.

### K2. ML training and evaluation
- **Question:** can a model predict the label out of sample, and is it calibrated?
- **Inputs:** dataset snapshot, feature list, label spec (horizon, gain and loss barriers, reference price), split scheme with purge and embargo, model family and hyperparameters, preprocessing, class weights, seed.
- **Outputs:** out-of-fold prediction panel; per-fold metrics (log loss, Brier, AUC, IC) beside the base rate; train-versus-test gap; calibration bins; score distribution over time; feature importance per fold (permutation or SHAP); confusion counts at the operating threshold; decay of skill with model age.
- **Failure modes:** label windows straddling the train/test boundary; scalers or feature selection fitted on the whole sample; hyperparameters tuned on the test folds; accuracy quoted without the base rate; importances that flip between folds; effective sample far smaller than the row count because labels overlap; results that change with the seed; good classification scores with no economic value.

### K3. Strategy backtest
- **Question:** what would an investor following these rules have earned and endured?
- **Inputs:** signal panel (`timestamp, entity_id, target_exposure`), price source, execution timing (`signal_close`, `next_close`, `signal_open`, `next_open`), cost and slippage model, cash rule, portfolio mode, benchmark, start capital convention.
- **Outputs:** daily gross return, cost, net return, benchmark return; equity and drawdown series; exposure (gross and net); positions and trades; turnover; metric table with intervals; drawdown episodes; calendar table.
- **Failure modes:** signal uses the bar it trades on; fills at prices that were not available; zero costs; missing prices forward-filled silently; delisted names vanish with no final return; price-only benchmark against a total-return strategy (or the reverse); idle cash earning nothing or an unstated rate; a short series annualised into a large number.

### K4. Walk-forward, out-of-sample and hold-out studies
- **Question:** does it survive on data that played no part in building it?
- **Inputs:** fold schedule (expanding or rolling, train length, test length, step), retrain cadence, purge and embargo, what is re-chosen per fold (parameters, features, thresholds), a final hold-out period and its access rule.
- **Outputs:** per-fold in-sample and out-of-sample metrics side by side; the stitched out-of-sample series; degradation ratio; parameter and importance drift across folds; hold-out access log (who opened it, when, how many times).
- **Failure modes:** hold-out opened repeatedly until something passes; design choices made on the full sample before the folds start; a smooth stitched curve hiding that two folds carry everything; too few folds to say anything; folds that all share one market regime.
- Our contract today reports `hold_out.applied: false` and `grids: not_built`. This kind does not exist yet.

### K5. Parameter sweeps
- **Question:** how does the result move when settings move, and is the chosen setting on a plateau?
- **Inputs:** base draft, dimensions and values (our Cartesian set of 1–64 variants), the metric used to choose, fixed period and data for all members.
- **Outputs:** per-variant metric table on identical dates; the response surface per dimension; neighbour spread around the chosen cell; number of trials; distribution of the metric across variants; a selection-adjusted figure for the best one.
- **Failure modes:** reporting the best cell as the result; an isolated peak; variants on different periods or snapshots; correlated variants counted as independent evidence; failed variants silently dropped from the grid; trial count reset when the user re-runs with a new grid.

### K6. Regime and stress analyses
- **Question:** when does it work, when does it fail, and how bad is the bad case?
- **Inputs:** regime definition with its own timing contract (our `calm`/`volatile` on a lagged VIX flag), named historical episodes, stress settings (cost multiplier, execution delay, gap shocks).
- **Outputs:** per-regime metrics with days in regime and number of separate spells; behaviour around transitions; episode table (strategy, benchmark, exposure during each); stressed metrics beside the base case.
- **Failure modes:** thresholds computed from the full sample; regimes too rare to measure; the regime filter is itself a tuned parameter that nobody counted as a trial; an episode list chosen after seeing the results; rows suppressed for a missing regime flag reported as "no position" without a count.

### K7. Comparisons and ablations
- **Question:** is A better than B, and which part of the system earns its place?
- **Inputs:** a baseline and one or more variants that differ in a stated, minimal way; identical data, period, costs and benchmark.
- **Outputs:** config difference; paired daily difference series; interval on the difference; per-period win table; for ablations, the contribution of each component removed one at a time (and added one at a time, since order matters).
- **Failure modes:** unpaired comparison of two headline numbers; differing periods or snapshots; several things changed at once; interaction effects read as additive; baseline quietly changed between rounds; difference well inside noise presented as an improvement.

### K8. Live, paper and monitoring
- **Question:** is the frozen model behaving as its test said it would?
- **Inputs:** a registered bundle (model, config, feature list, data contract), a daily feature feed with as-of times, the backtest expectation to compare against, alert rules.
- **Outputs:** dated predictions and signals stamped with when the inputs were known; paper returns; live-minus-backtest tracking difference; feature freshness and drift; score-distribution drift; alert log including the alerts that did not work out; retrain and rollback events.
- **Failure modes:** live code path differs from the backtest path; history restated after the fact so replays look better than reality; a missing feature silently filled; retraining replaces the model without a new version; the alert record shows only the hits; paper period too short to say anything, read as confirmation.

### K9. Panel or ensemble consensus (ours: `panels`)
- **Question:** do several tested models agree, and is the agreement worth more than any one of them?
- **Inputs:** member models from the library, agreement rule, hold period, alert settings.
- **Outputs:** member score correlation; agreement frequency; panel result against each member and against the average member; marginal effect of removing each member; today's flags with the members behind each.
- **Failure modes:** members that are near-copies give false agreement; members picked after seeing their results (selection at the panel level, another uncounted trial); replays computed with later data.

Composition rule: K4, K5, K6 and K7 are operators over K1–K3. A walk-forward sweep is a legitimate request. The contract must let children carry the same blocks as a single run and let the parent carry the cross-child tables.

## 2. What it means to understand a run

The questions a serious researcher asks. **M** = must-have before the Model Lab can be called functional. **N** = nice-to-have, add when the M set is answerable.

### Performance
- **P1 (M)** What did it return after costs, against which benchmark, over which exact period?
- **P2 (M)** Is the excess distinguishable from zero? Interval and number of observations, not a point value.
- **P3 (M)** Gross against net: how much do costs take?
- **P4 (M)** How much of the time was it invested, and does it beat the benchmark held at the same average exposure? For long/flat timing this is the real test.
- **P5 (M)** Is the gain broad or does it come from a handful of days, months or names?
- **P6 (N)** Risk-adjusted family: Sharpe, Sortino, Calmar, information ratio, alpha and beta.
- **P7 (N)** Does prediction-layer skill (IC, calibration) explain the portfolio result, or did the result arrive without skill?

### Risk and drawdown
- **D1 (M)** Deepest loss from a peak: depth, length, time to recover, beside the benchmark's in the same window.
- **D2 (M)** The full underwater profile: how often and how long below the previous high.
- **D3 (M)** Volatility and the worst day, month and year.
- **D4 (M)** Exposure, leverage and concentration over time.
- **D5 (N)** Beta and correlation to the benchmark during the benchmark's own drawdowns.
- **D6 (N)** Tail measures (expected shortfall) and whether the observed worst drawdown is lucky against a resampled distribution.

### Robustness and stability
- **S1 (M)** Does it hold in each sub-period and each calendar year, or only overall?
- **S2 (M)** Neighbouring settings: plateau or peak?
- **S3 (M)** One more day of execution delay, and doubled costs: does it survive?
- **S4 (M)** Out-of-sample against in-sample: how much is lost?
- **S5 (N)** Does it transfer to other assets, sectors or universes?
- **S6 (N)** Start-date sensitivity; rolling-window metrics.
- **S7 (N)** Seed variance for trained models.

### Overfitting, data snooping and multiple testing
- **O1 (M)** How many variants were tried to reach this one: in this set, in this thesis, across related theses?
- **O2 (M)** Was a hold-out kept? Has it been opened, and how many times?
- **O3 (M)** Is the chosen variant's figure adjusted for having been chosen?
- **O4 (M)** Was any choice (features, thresholds, regime rule, period) made with sight of the test period?
- **O5 (N)** Probability of backtest overfitting; in-sample rank against out-of-sample rank across variants.
- **O6 (N)** Number of independent bets against number of free parameters.

### Leakage, look-ahead and survivorship
- **L1 (M)** For every input: when was it known, and when was it acted on? Feature lag, publication lag, execution timing.
- **L2 (M)** Is universe membership point-in-time? Does it include companies later delisted, merged or suspended?
- **L3 (M)** What happens to a held position on suspension or delisting: which return is applied, and how many such events occurred?
- **L4 (M)** Are label windows purged and embargoed at every boundary, and is preprocessing fitted on training data only?
- **L5 (M)** Fundamentals as first reported or as restated? Price adjustments as of which date?
- **L6 (N)** Placebo checks: shuffled labels, an extra day of lag, a deliberately future feature that must be caught.
- **L7 (N)** Benchmark priced on every day (our contract already tracks this); index membership as of the date.

### Costs, turnover and capacity
- **C1 (M)** The cost model in plain terms and the yearly drag it causes.
- **C2 (M)** Turnover (definition stated), average holding period, number of trades.
- **C3 (M)** Break-even cost: the cost level at which the excess reaches zero.
- **C4 (N)** Capacity: position size against traded volume, with an impact model.
- **C5 (N)** Borrow for shorts, financing, cash yield, dividends, taxes.
- **C6 (M for cross-sectional, N for single-asset)** Share of the result from illiquid names.

### Regimes
- **G1 (M)** Result by market state, with time in state and number of spells.
- **G2 (M)** Behaviour in named historical episodes.
- **G3 (M)** Are regime labels point-in-time?
- **G4 (N)** Behaviour around regime changes; conditioning on rates and inflation.
- **G5 (N)** Is the result a single regime bet in disguise (for example, long market in a rising decade)?

### Attribution and explainability
- **A1 (M)** Which assets and which periods contributed, and how concentrated is it?
- **A2 (M)** Which inputs drive the predictions, in which direction, and is that stable across folds?
- **A3 (M)** Long side against short side; exposure (market) against selection or timing.
- **A4 (N)** Regression on standard factors.
- **A5 (N)** Why this name is flagged today: per-decision attribution.
- **A6 (N)** Which stage adds value: model, gate, sizing, overlay.

### Data quality and coverage
- **Q1 (M)** Coverage over time: entities with data per date, missing rate per feature.
- **Q2 (M)** Period actually used against period requested; rows dropped and why.
- **Q3 (M)** Benchmark completeness, price gaps, stale prices.
- **Q4 (N)** Feature drift, outliers, clipping applied.
- **Q5 (N)** Source per field and restatement history.

### Reproducibility and provenance
- **V1 (M)** The fully resolved configuration and its hash. Could this be re-run to the same result?
- **V2 (M)** Data snapshot identity and as-of time, engine code versions, seeds.
- **V3 (M)** Lineage: which ML run fed which signal run fed which backtest; which thesis version.
- **V4 (M)** Registry state: artifact identity, lifecycle stage, who moved it and when.
- **V5 (N)** Determinism verified by an actual re-run.
- **V6 (N)** What survives purge (`expired`, `test_purged`): the numbers a reader needs to cite a result later.

## 3. The minimum data contract

Frontoffice rule FV-06 forbids computing amounts in the browser. So every derived series below (drawdown, rolling metrics, intervals, differences) is a **backend** obligation. Keep the existing convention: a field without a source is `null` with a reason code in `unavailable`.

### 3.1 Base envelope (every run, every kind)

| Group | Fields |
|---|---|
| Identity | run id, kind, operator, layers exercised, parent and child ids, thesis id and version, variant id, status, stage timings, cost charged |
| Claim | the sentence, submitted config, resolved config, `config_hash`, `execution_config_hash` |
| Period | requested start and end, effective start and end, trading days, entities, rows, **effective independent observations** |
| Assumptions | execution timing, cost and slippage model, cash rate, benchmark symbol and type (price or total return), currency, calendar, portfolio mode |
| Provenance | data snapshot id, as-of time and content hash; feature definition versions; commit per engine repo (`runtime-lock`); contract versions; seeds; artifact checksums |
| Trial ledger | index of this trial in its thesis, trials in this set, trials on this thesis to date, hold-out status and access count |
| Findings | machine-readable warnings with counts (for example `regime_suppressed_rows`, `benchmark_days_missing`) |
| Unavailable | reason code for every null |

### 3.2 Layer blocks

| Block | Series | Tables | Answers |
|---|---|---|---|
| **Data** | entities per date; missing rate per feature per period; universe entries and exits per period | lifecycle events (suspended, delisted, merged) with the return applied; dropped rows by reason; timing contract per input (known-at, used-at) | Q1–Q3, L1–L3, L5 |
| **Prediction** | score distribution per period; IC per date; skill by model age | per-fold metrics with train and test values and base rate; calibration bins with counts; importance per feature per fold | P7, A2, S4, S7, L4 |
| **Signal** | target exposure; signal state; turnover per period | entries and exits; rows suppressed per gate; holding-period distribution; IC by horizon; bucket returns | P4, C2, K1 outputs |
| **Portfolio** | daily gross, cost, net, benchmark, excess; equity; drawdown; gross and net exposure; rolling return, volatility and Sharpe | metric table **with interval and n per metric**; drawdown episodes; calendar-year and month table; per-entity contribution; trades or position changes | P1–P6, D1–D4, A1, C1 |
| **Robustness** | bootstrap distribution of the main metric | sub-period table; cost multiplier table and break-even cost; delay table; neighbour table | P2, S1–S3, C3, D6 |
| **Regime** | regime label per date (as known that day) | per-regime metrics with days and spells; episode table | G1–G3 |

### 3.3 Operator extensions

| Operator | Extra the parent must carry |
|---|---|
| Sweep (K5) | dimension definitions; one metric row per variant including failed ones; common dates flag; distribution of the metric over variants; selection-adjusted figure for the best; which variant the user chose and when |
| Walk-forward (K4) | fold table (train window, test window, purge, embargo, what was re-chosen); in-sample and out-of-sample metric per fold; stitched out-of-sample series; hold-out access log |
| Compare (K7) | comparability verdict as facts (same period, snapshot, benchmark, costs: yes/no each); config diff; paired difference series; interval on the difference |
| Conditioned (K6) | regime definition and timing contract; stress settings; base case alongside every stressed case |
| Live (K8) | bundle id and registry pointer; inputs-known-at timestamp per prediction; expected-versus-realised series; drift statistics per feature; alert log with outcomes; retrain and rollback events |
| Panel (K9) | member list with versions; pairwise score correlation; agreement series; per-member marginal effect |

### 3.4 Minimum per kind

| Kind | Required blocks |
|---|---|
| K1 | Envelope, Data, Signal (IC, buckets), Robustness (sub-periods) |
| K2 | Envelope, Data, Prediction |
| K3 | Envelope, Data, Signal, Portfolio, Robustness (costs, delay, sub-periods) |
| K4 | As the wrapped kind, plus walk-forward extension |
| K5 | Portfolio metric table per variant, plus sweep extension; full blocks for the chosen variant |
| K6 | As K3, plus Regime block |
| K7 | Compare extension; full blocks reachable for each side |
| K8 | Envelope, Data (freshness), Signal, Portfolio (paper), live extension |
| K9 | Envelope, Signal, Portfolio, panel extension |

### 3.5 What early systems almost always lack

Check each of these first. They are listed by how often they are missing and how much they matter.

1. **The trial ledger.** Nothing counts how many things were tried. Without it, O1–O3 cannot be answered and every result is overstated.
2. **Intervals and n.** Metrics are stored as bare scalars.
3. **Gross and cost series stored separately.** Only net is kept, so cost questions cannot be answered after the fact.
4. **Effective period and dropped rows.** The run says 2005–2025; warm-up and missing data mean it tested 2008–2024.
5. **The timing contract as data.** Lags live in code and config, never in the result.
6. **Listing lifecycle events.** Delisted and suspended names are absent from the source, or present with no final return and no count.
7. **Exposure series and the same-exposure comparator.**
8. **Per-fold in-sample figures.** Only out-of-sample is saved, so degradation cannot be shown.
9. **Failed and abandoned variants.** They disappear, which flatters the survivors.
10. **Hold-out discipline.** No reserved period, or one with no access record.
11. **Snapshot identity strong enough to re-run.** A date instead of a content hash.
12. **Benchmark type.** Price or total return is not recorded.
13. **Read paths.** Artifacts exist on disk or in engine schemas but no route serves them. The canary's empty screen is this case until proved otherwise.

## 4. What users need to see

Standing rules, already founder verdicts: numbers against thresholds and never a verdict or a forecast; no colour that reads as buy or sell; colour for direction or category and never for magnitude; quantities by position and length; every return names its benchmark and period; every count names its scale; a missing value is a dashed mark with its reason; dates month first, in UTC; less text, with the charts carrying the information.

### 4.1 Question → encoding → anti-pattern

| Question | Best encoding | Avoid |
|---|---|---|
| P1 return vs benchmark | Growth lines for strategy (net) and benchmark on one log axis, same start, period named in the axis. A thin gross line when costs matter | A lone equity curve; linear axis over decades; no benchmark; gross shown as the result |
| P2 is it real | Point with interval whisker on a scale that includes zero; n beside it. For novices: a strip of resampled outcomes as dots with the observed one marked | A single Sharpe to two decimals; stars or "significant" labels |
| P3/C1/C3 costs | Gross, cost, net as one stacked bar per year; a break-even marker on a cost axis showing where excess crosses zero and where the assumed cost sits | A cost-free curve; cost in a footnote |
| P4 time invested | Exposure strip under the equity chart on the same time axis; second comparator line "benchmark at same average exposure" | Comparing a 50%-invested strategy with a 100%-invested benchmark on return alone |
| P5/A1 concentration | Sorted contribution bars (by name, or by year) with a cumulative line; "top 5 days carry X of the total" as one figure | A pie; a table of 500 rows |
| D1/D2 drawdown | Underwater area below the equity chart, shared time axis, benchmark underwater as an outline. Episode table: depth, length, recovery, each as a bar | Max drawdown as one number; drawdown without duration |
| D3 distribution | Histogram of monthly returns with zero marked and benchmark outline; worst month and year called out | Mean and standard deviation alone |
| S1 sub-periods | One bar per calendar year for excess, signed, with the benchmark's year as a tick. Small multiples for thirds of the sample | Only the full-period number; rolling Sharpe with an unexplained window |
| S2 plateau or peak | One small line chart per dimension: metric against the setting, other settings as faint lines, chosen value marked, with its neighbours' range as a bracket. For two dimensions, a grid of cells each holding a bar (length = value) | A colour heat map (breaks our magnitude rule and hides variance); 3-D surfaces; showing only the winner |
| S3 fragility | Slope chart: base → +1 day delay → 2× costs, one line per metric | Sensitivities buried in a table |
| S4/K4 in vs out of sample | Paired dots per fold (in-sample, out-of-sample) joined by a line, on a fold timeline that draws the train and test windows as bars | The stitched out-of-sample curve alone |
| O1–O3 trials | A dot strip of every variant's metric with the chosen one ringed, the count in words ("1 of 64 tried"), and the level a best-of-64 would reach by chance drawn as a line | Hiding the count; presenting the best variant as "the result" |
| O2 hold-out | The period bar with the reserved stretch hatched, and a mark for each time it was opened | A hold-out nobody can see was reused |
| L1 timing | A small timeline per input: measured → published → used → traded, on one day axis | Prose about "no look-ahead" |
| L2/L3/Q1 universe and lifecycle | Area of entities per date with entries and exits as ticks; count of delisted and suspended names held, and the return applied | "Universe: S&P 500" with no date |
| G1/G2 regimes | Regime bands as hairline-bounded spans behind the equity chart; per-regime bars with days and spells as counts; episode rows with strategy and benchmark bars | Per-regime metrics with no n; shaded washes of colour |
| A2 drivers | Horizontal dot-and-range per feature: median importance with the range across folds; sign of effect as direction | A single-fold importance bar chart; SHAP beeswarm for novices |
| P7 calibration | Predicted probability against observed frequency, point size by count, the diagonal drawn | AUC alone; accuracy without base rate |
| K7 A vs B | Difference series (A minus B) with interval band around zero; config diff listing only fields that differ | Two equity curves overlaid and eyeballed; different periods re-based to look alike |
| V1–V4 provenance | A compact "receipt": snapshot, engines, config hash, seed, lineage chain as linked steps; copyable ids | A JSON dump; nothing |

Missing evidence is itself information. A block the run cannot support stays in place as a dashed mark with its reason ("no hold-out was kept"). Hiding it makes a thin run look complete.

### 4.2 User levels

One page, three depths. The numbers never change between depths; only how much is shown.

| Level | Wants | Sees |
|---|---|---|
| **Reader** (self-directed investor, new to testing) | "Did it beat just holding? How bad did it get? How sure can anyone be?" | The claim; growth against benchmark after costs; worst drop with its length; the outcome-range strip; time invested; the count of things tried; at most five marks for cautions |
| **Practitioner** | Stability, costs, regimes, what drove it | Adds calendar-year bars, cost break-even, sub-periods, regime bars, contributions, parameter slices, fold pairs |
| **Quant** (our admin "Lab" depth) | To try to break it | Adds prediction-layer evidence, calibration, per-fold tables, timing contract, lifecycle events, selection-adjusted figures, full config and lineage, raw series export |

Teaching happens through the charts. A reader learns what a drawdown is by seeing the underwater area under the curve, not from a paragraph. Each term gets one short definition on demand, in the place it appears.

### 4.3 Screens

**Run list.** One row per run, grouped by thesis. Per row: the sentence; a kind mark; status; a **period bar on a shared time axis** (differing periods become visible at once); a small net-against-benchmark line; excess with whisker; worst drop as a bar; "trial n of m"; snapshot date; caution marks as ink shapes. Default order is recency. No ranking by performance and no leaderboard; sorting by a metric is an explicit action and shows the trial count while active. Runs that failed or were cancelled stay in the list.

**Run detail.** Fixed order, the same for every kind, with absent blocks marked:
1. *Claim and assumptions strip*: sentence, universe, period used, benchmark, costs, timing, snapshot.
2. *Outcome*: equity, underwater and exposure on one shared time axis.
3. *How sure*: interval, trials, hold-out, in versus out of sample.
4. *When*: calendar years, regimes, episodes.
5. *Why*: contributions, drivers, prediction-layer skill.
6. *Tradability*: costs, turnover, break-even, capacity.
7. *Data*: coverage, lifecycle events, dropped rows.
8. *Receipt*: provenance and lineage.

A sweep's detail opens on the set view (dot strip, slices) and each variant opens the same eight blocks.

**Compare runs.** First state comparability as four facts (period, snapshot, benchmark, costs). When they match: overlaid lines, the difference series with its band, paired year bars, config diff. When they do not: separate charts side by side, no difference figure, and the mismatched fact marked. Never re-base to force alignment (the results contract already takes this position).

**Model card.** The durable identity of a tested model, what the library and the registry point to. Contents: what it predicts and for which universe and horizon; intended use and limits; training window and data snapshot; out-of-sample evidence summary; known weak regimes; drivers and their stability; trial history behind it; version lineage; registry lifecycle stage; what monitoring watches. It is a summary of evidence, never a score.

**Candidate review** (admins). The evidence a reviewer needs to challenge a selection: each required check as number-against-threshold with its scale ("4 of 6 hold"); hold-out result and access count; trial ledger for the whole thesis; stress and break-even; provenance completeness (every M item in group V present or marked); difference against the current active model as a paired comparison; lifecycle position (`research_candidate → validated_candidate → paper_candidate → …`). Selecting is not approving; the screen reports the backoffice decision and makes none.

## 5. Investigation checklist

For the agents surveying our repos and Finance-main. Read code only as far as needed to answer these. Report facts with file paths; mark anything inferred.

### 5.1 First: trace the canary

Before any breadth, follow run e9cba75a from request to stored bytes.
- What did each engine write (tables, artifact files, manifests), where, and under which ids?
- Which of the blocks in §3.2 exist for it, in any form?
- For the evidence and admin/candidates routes: is the 404 a route that was never built, a route present but not installed, or data that does not exist to serve?
- Which run kind in §1 was it, on which panel shape?

This one trace calibrates everything else.

### 5.2 Per repo

**finance-ml-lab** (`ml_lab/{splits,labels,timing,training,evaluation,diagnostics,decay,comparison,reproducibility,predictions,governance}`)
- Split schemes available; purge and embargo implemented and recorded in results?
- Per-fold train and test metrics both persisted? Base rate? Calibration bins?
- Feature importance: method, per fold or once?
- What `reproducibility/fingerprint` covers: data, code, config, seed?
- Does `decay` produce skill-by-age series? Does `comparison` do paired statistics?
- Effective sample size or overlap handling anywhere?
- Single-asset and cross-sectional both supported?

**finance-strategy-lab** (`signals, controls, routing, overlays, allocation, sweeps, variants, diagnostics, candidates`)
- What `diagnostics/signal_quality` computes (IC? bucket returns? turnover?) and whether it is stored.
- What `sweeps` and `variants` persist per member; do failed members leave a record?
- Regime overlays: where the regime label comes from and whether its timing is recorded per row.
- Suppression counts per gate.
- Can a signal test (K1) run without an ML run upstream?

**finance-backtest** (`engine, metrics, robustness, comparison, market_data`)
- Daily series stored: gross, cost, net, benchmark, exposure, positions, trades?
- `metrics/performance`: which metrics, any intervals, annualisation convention, turnover definition.
- `robustness/workflow`: sub-periods, bootstrap, cost and delay stress, or something else?
- `comparison/workflow`: paired or side by side?
- Missing prices, suspended and delisted names: what the engine does and what it records.
- Benchmark handling: price or total return, cash rate, same-exposure comparator.

**finance-research-orchestrator**
- Which run kinds the compiler can express today (the README shows Cartesian sets and two regime conditions; `falling`, `rising`, `pullback` refused).
- Is there any walk-forward, hold-out or stress orchestration?
- What lineage it writes linking the three engines' runs.
- Whether a trial count per thesis exists anywhere.

**finance-model-registry**
- What a candidate record and bundle manifest require as evidence (readiness reports, robustness age).
- Whether the monitoring contract surfaces map onto K8 outputs.
- What provenance fields are mandatory for promotion.

**finance-feature-store** (`snapshots, quality, validate, catalog, entities`)
- Snapshot identity: id, as-of, content hash?
- Point-in-time guarantees per feature: publication lag, restatement handling.
- Universe and entity lifecycle: are suspended, delisted and merged companies kept, with dates?
- Coverage and quality metrics available per date.

**finance-data-ops**
- Price history for dead tickers; delisting returns; corporate-action adjustment as-of; fundamentals as first reported or latest.
- Benchmark and cash-rate series, total-return availability.

**finance-backend** (`docs/model-lab-api.md`, `docs/api-contract.json`)
- For each route in the frontoffice table: served, stubbed or absent.
- How results are assembled: read from engine schemas, from artifacts, or recomputed?
- Where purge and expiry remove data, and what is kept.
- Whether the draft schema can express each kind in §1, or only one.

**finance-frontoffice** (`lib/model-lab/contract.ts`, fixtures)
- Which blocks in §3 the TypeScript contract already has a place for; which fixtures imply data the backend has no source for.

**Finance-main** (old repo; untrusted, read only, run nothing)
- `ui/experiments/inspector_*.py`: seven facets (construction, context, drivers, narrative, outcome, robustness, signal). This is the founder's earlier answer to "what does understanding a run mean". List each facet's charts and tables and map them to §2.
- `ui/feature_lab/tabs`: `global_scan, families, interactions, regime_time, dossier, comparison`. This is K1 as he practised it. List the statistics shown.
- `configs/experiments/questions/q01…q42`: a catalogue of real research questions (costs after fees, horizon robustness, time stability, macro stress, ablation, cross-asset validation, execution bands). **Use it as the coverage test**: classify each into §1 kinds and say whether today's draft schema and compiler can express it.
- `docs/research` (pipeline contracts, insights, `research_note_template.md`): the shape of a finished finding, and the vocabulary to keep.
- `artifacts/live_models/prod_baseline_spy` (`current.json`, bundle folder): what a deployed bundle contained; compare with the registry's bundle manifest and active pointer.
- `flows/live_pipeline.py`: K8 as it existed.

### 5.3 The questions that decide support per kind

Answer yes, partly or no, with evidence.

| Kind | Deciding questions |
|---|---|
| K1 | Can a feature be tested against forward returns with no model? Is IC or bucket output stored? |
| K2 | Are out-of-fold predictions, per-fold train/test metrics and calibration persisted and readable by run id? |
| K3 | Are gross, cost, net, benchmark and exposure daily series persisted? Is the timing contract in the result? |
| K4 | Does any engine produce fold tables with in- and out-of-sample values? Can a period be reserved and its access logged? |
| K5 | Do all members share dates and snapshot by construction? Are failed members recorded? Is there a count of trials per thesis? |
| K6 | Are regime labels stored per date with their own lag? Can the backtest report per regime with day counts? Any stress settings? |
| K7 | Can two runs be proved comparable from stored facts? Is a paired difference computed anywhere? |
| K8 | Is there a forward path that runs a frozen bundle daily and stores predictions with known-at times? Any expected-versus-realised comparison? |
| K9 | Can a panel be loaded from stored runs (the API note says this wiring is not built)? |

### 5.4 How to report gaps

One row per (kind, block or field). Use this ladder for status; it tells the planner the size of the work:

1. **Served**: a route returns it today.
2. **Stored, not served**: persisted with a stable id; needs a read path only.
3. **Computed, not stored**: exists in memory or logs during the run.
4. **Derivable**: computable from stored data without re-running.
5. **Needs engine work**: requires a new computation in a run.
6. **Needs data**: impossible until a source exists (for example delisting returns).

Columns: kind · block/field · question ids it unlocks (§2) · status 1–6 · evidence (repo path and line, or table name) · owning repo · M or N · note. Then a short list of contradictions between repos, and of places where a README claims more than the code does. No recommendations in the survey; those come after.

## 6. Pitfalls and principles

1. **Uncertainty is part of the number.** Twenty years at a Sharpe of 0.5 has a 95% interval of roughly 0.0 to 1.0. Show it every time. Where an interval cannot be computed, say so in place.
2. **Count the trials and show the count.** The best of 64 variants of pure noise over ten years typically shows a Sharpe near 0.7–0.8. The product must keep a ledger per thesis that the user cannot reset, display it beside every chosen result, and adjust the headline for selection. This is the single most important safeguard for non-experts.
3. **Protect the hold-out by construction.** Reserve the most recent stretch by default, reveal it once on request, and log every look. A hold-out that can be re-opened freely is just more in-sample data.
4. **After costs, against a named benchmark, at matched exposure.** Gross results and unmatched comparisons are available as detail and never as the headline.
5. **Timing is a contract, not a promise.** Each input carries known-at and used-at. The engine refuses what it cannot prove (as the backtest already does for open-price execution and the orchestrator for unproven regimes).
6. **Dead companies count.** A universe without delisted and suspended names overstates returns. If the data cannot support this yet, the result says so on its face as a named limit.
7. **No verdicts, no forecasts.** Evidence against thresholds, with scales. Past results are described in the past tense. Nothing reads as an instruction to trade.
8. **Absence is shown.** A missing block, a null metric, a failed variant, an alert that did not work out: all stay visible with a reason.
9. **Comparisons are paired or they are not made.** The backend states comparability as facts; the frontend never re-bases to manufacture it.
10. **One truth across depths.** A novice and a quant see the same figures. Simplifying means showing less, never rounding the caution away.
11. **Reproducibility is a feature the user can touch.** Every result carries a receipt sufficient to re-run it; a result that cannot be re-run is labelled as such.
12. **Do not let the screen outrun the store.** Fixtures that show evidence the backend cannot source teach the team a product that does not exist. Every designed block names its source field.
13. **Beware precision theatre.** Two decimals on a Sharpe, a probability to the percent, a capacity figure from an untested impact model: each claims more than is known. Round to what the interval supports.
14. **Regime filters and panels are trials too.** Any choice made after seeing results adds to the ledger, including which regime rule to apply and which models join a panel.

## Suggested order of work (for the planner, not the survey)

1. Read paths for the one run that exists: envelope plus Portfolio block, so the canary shows something true.
2. Trial ledger, intervals, effective period, gross and cost series: cheap to store, impossible to add retroactively.
3. Robustness block (sub-periods, cost and delay stress) and sweep extension, since sets already run.
4. Hold-out and walk-forward.
5. Prediction-layer and Data blocks at Lab depth; lifecycle events when the data allows.
6. Compare, model card, candidate review; then live and monitoring.
