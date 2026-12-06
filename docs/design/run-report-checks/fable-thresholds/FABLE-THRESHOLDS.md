# Fable investigation: thresholds and states of the placebo check family

Date: 06/12/2026. Asked by the founder in FV-41: the skill-retained threshold, the placebo alpha and
"Unclear" for low retention are to be investigated, and the investigated answer is what gets built.
Nothing in any repository was edited. This document replaces the judgment calls 1 to 3 and 5 of
Decision 2 in `FABLE-DECISION.md` (same folder). Decision 1 (lead-lag audit at the label horizon,
branch `wt/guard-horizon`) stands and is assumed built.

## 1. The answer

The family has **four** judged checks, not five. The label-shift test is not a placebo and is no
longer judged on its own.

| Check | Value | Holds | Unclear | Does not hold |
|---|---|---|---|---|
| `skill_beats_permutation` | permutation p-value | p ≤ 0.05 / N, N = completed trials of the thesis | 0.05 / N < p ≤ 0.05 (only when N ≥ 2) | p > 0.05 |
| `shuffled_labels_at_chance` | shuffled-label refit p-value | p > 0.05 | 0.01 < p ≤ 0.05 | p ≤ 0.01 |
| `skill_survives_input_delay` | skill retained, measured from the null's centre | retained ≥ 0.5 **and** the delayed model's own p ≤ 0.05 | anything else | never |
| `planted_input_caught` | 1 if caught | caught | never | not caught |

Five findings changed the earlier proposal:

1. **The label-shift test measures the same thing as the input delay, and "at chance" is not its
   good outcome.** A signal that lasts predicts the label one horizon later. Under the earlier rule,
   51% of honest runs with real skill showed `does_not_hold` on it (77 to 81% for the slowest
   signals). It becomes evidence inside the delay check.
2. **Skill retained was measured from the wrong zero.** With several stocks, the shuffled-label
   distribution is not centred on 0.5, and the part above 0.5 survives any delay. Measured from 0.5,
   a run whose skill is partly a leak passed the 0.5 bar in 46% of cases. Measured from the null's
   centre, 13%; with the second condition, 8%.
3. **Low retention stays `unclear`.** An honest signal that fades within the horizon loses its skill
   exactly as a leak does. Retention cannot separate them at any threshold, at any horizon.
4. **The shuffled-label refit is not liberal.** A sound run reaches p ≤ 0.05 in about 1 to 6% of
   cases depending on the run, and p ≤ 0.01 in 0.2%. The "1 sound run in 8 to 10" estimate came from
   the label-shift test, which is now out. A sound run with real skill shows a false
   `does_not_hold` in 0.4% of cases under these rules, against 52% under the earlier ones.
5. **The permutation p-value needs the trial count, and 200 draws cannot carry it** beyond 10
   trials. The compiled suite should draw 2,000.

No real run's `leakage_audit` could be read from this sandbox (section 7). Every rate below comes
from simulated runs put through the real engine.

## 2. Method

### What was read

- Engine: `finance-ml-lab/ml_lab/research/placebo_suite.py` and `mcpt.py`, at 66940f6 and on
  `wt/guard-horizon` (c84ec5d). The p-value is `(k + 1) / (n + 1)`, one-sided, from a synchronized
  date-block permutation with blocks of `max(5, 3h)` dates. A null with fewer than 7 date blocks is
  withheld (`too_few_rows`). The compiled suite draws 200 times for the permutation and 100 for each
  refit (`finance-backend/app/model_lab_compiler.py`, `PLACEBO_SUITE`).
- Lab runs: `model_lab_compiler.py` and `docs/model-lab-capabilities.v1.json`. Three jobs are
  available (beat a benchmark, go up, gain before loss). Labels are `binary_forward_return`,
  `triple_barrier` and `forward_return`. Horizon 1 to 120 sessions, default 10. History 1 to 10
  years, default 3. Walk-forward with 504 calendar days of training and 63 of test. 1 to 100 assets.
  Models: logistic, ridge, k nearest neighbours, SVM, forest, gradient boosting (default).
- Inputs a run can use today: 14 columns, all from the stock's own prices and volume.
  `daily_return`, `log_return` (in every run); Momentum: `ret_5d`, `ret_10d`, `ret_20d`,
  `dist_sma_200`, `slope_sma_200_20`, `rsi_14`; Volatility: `rolling_vol_20`, `rolling_vol_60`,
  `atr_norm_14`, `bb_width_20_2`; Liquidity: `relative_volume_20`, `adv_20`. Value, Growth and
  Quality are not available (`needs_data`, `not_yet`). The template adds one column per stock
  (`entity_identity: one_hot`).
- Backend: `app/model_lab_checks.py` (policy v2, states, the trial hurdle of the claim checks) and
  `app/model_lab_detail.py` (`leakage_audit`, `_skill_retained`, `SKILL_P_VALUE = 0.05`).

### The simulation

`thr/harness.py` builds a panel and runs it as a thorough single-variant run: the engine's own
`fit_for_date_window` on every fold, then the engine's own `run_placebo_suite`, with the compiled
200 and 100 draws. `ml_lab` was imported read-only from `/home/user/wt/guard-horizon` in a virtual
environment under `thr/venv`; the engine's 30 placebo tests pass there.

- World: daily returns of N stocks with a shared market move and changing volatility. The model
  reads nine of the Lab's inputs computed from the simulated prices and volume, plus the one-hot
  stock columns. Label: 1 if the return over the next h sessions is above 0. Split: 504 / 63
  calendar days, embargo 5, as the compiler writes it.
- Honest signals, each a small predictable drift driven by what one input measures:
  one-day reversal, 5-day reversal, 20-day momentum, 200-day trend, volatility (half-life 34
  sessions), volume shock (half-life 3 sessions), a slow state (half-life 138 sessions, a stand-in
  for fundamentals, which the Lab does not have yet), and a fixed drift per stock.
- Leaks: a column that is the label plus noise (three strengths); every input read one session
  early (the common alignment bug); a column that reads two horizons ahead; and leaks on top of
  an honest signal.
- Strength: the driver's daily correlation with the next return is 0.05, 0.10 or 0.20. These are
  strong by market standards; weaker signals are never detected at these sample sizes.

Runs:

| Grid | File | Runs | Content |
|---|---|---|---|
| g1 | `thr/out_g1.jsonl` | 816 | no signal and 8 honest signals, 2 strengths, h = 1, 5, 10; 5 stocks, 3 years; 16 per cell |
| g2 | `thr/out_g2.jsonl` | 594 | 9 leak cells, h = 1, 5, 10; 5 stocks, 3 years; 22 per cell |
| g4 | `thr/out_g4.jsonl` | 216 | 6 honest signals at strength 0.20, h = 1, 5, 10; 12 per cell |
| g3 | `thr/out_g3.jsonl`, `thr/out_g3r.jsonl` | 318 | 1 stock; 20 stocks; gradient boosting; 10 years at h = 20 and 60; purge off |
| power | `thr/out_power_knn_classifier.jsonl` | 90 | label leaks with k nearest neighbours, h = 10 |

2,034 runs in all. g1, g2 and g4 use logistic regression. For each delayed-input refit
`thr/run_grid.py` also computes, from the frame the engine's own `_refit` returned, what the engine
does not compute today: the same null for the delayed score.

Large-sample retention (`thr/population.py`, `thr/population_retention.csv`): the same worlds with
40 stocks and 6,000 sessions, so the share of skill left after a delay is read with almost no noise.

### Limits of the method

- Simulated data only. The decay profiles are mine, chosen to match what each input measures.
- Binary labels and AUC. Triple-barrier and ridge runs score by rank correlation and were not run.
  The rules use p-values and a ratio measured from the null, so they do not depend on the metric,
  but that is not verified.
- The machine was shared, so the grids are smaller than planned: 16 to 22 runs per cell, and the
  robustness grid has 5 to 16 per cell. Rates per cell are rough; pooled rates carry intervals.
- Balanced panels only, at most 20 stocks.

## 3. `skill_survives_input_delay`

### An honest fast signal and a leak look the same

Share of skill left when every input is one horizon older, large sample
(`thr/population_retention.csv`):

| Honest signal | h = 1 | h = 5 | h = 10 | h = 20 | h = 60 |
|---|---|---|---|---|---|
| One-day reversal | 0.18 | too weak to measure at h ≥ 5 | | | |
| 5-day reversal | 0.84 | 0.09 | 0.33 | 0.08 | below 0 |
| Volume shock (3 sessions) | 0.78 | 0.29 | 0.27 | 0.20 | below 0 |
| 20-day momentum | 0.95 | 0.84 | 0.58 | 0.07 | below 0 |
| Volatility (34 sessions) | 0.97 | 0.91 | 0.80 | 0.69 | 0.25 |
| 200-day trend | 1.00 | 1.00 | 0.99 | 0.99 | 0.94 |
| Slow state (138 sessions) | 0.99 | 0.98 | 0.99 | 0.93 | 0.76 |
| Fixed drift per stock | 1.00 | 1.00 | 1.00 | 1.00 | 1.00 |

A leak inside the horizon leaves 0. So does a one-day reversal at h = 1, a 5-day reversal at h = 5
and a 20-day momentum at h = 20. Retention falls below one half once the horizon is longer than
roughly half the signal's memory. This agrees with what is known about these effects: reversal
lives for a week to a month (Lehmann 1990; Jegadeesh 1990), momentum for 3 to 12 months
(Jegadeesh and Titman 1993).

**So low retention is `unclear`, not `does_not_hold`**, at every threshold. Honest fading signals
with skill found: 61 gated runs, 79% below 0.5.

### No horizon rule, no family rule

What matters is the signal's memory against the horizon, and the engine cannot see the memory.
The family is not a proxy: Momentum holds `ret_5d` (fades in days) and `dist_sma_200` (lasts
months), and the two return columns are in every run. A threshold that falls with the horizon would
not help either: at longer horizons the binding limit is the number of independent windows, not the
ratio (the delayed model's own p-value fails first). One rule for all horizons.

### Measure from the null's centre

The backend computes `(observed − chance) / (baseline − chance)` with `chance` = 0.5. The
permutation null moves dates, not stocks, so a model that has learned which stocks rise more often
scores above 0.5 under every shuffle. Median null centre on sound runs (`thr/analysis_main.txt`):
0.50 with no signal, 0.52 for drift per stock and slow state, 0.56 for the 200-day trend (90th
percentile 0.59 to 0.76). That part is not what the permutation test calls skill, and no delay
removes it. Measured from 0.5 it sits in both the numerator and the denominator and lifts the ratio
of a leaking run towards 1.

New definition: `(delayed score − delayed row's null mean) / (permutation score − permutation
row's null mean)`.

### The rule, against the alternatives

Runs with skill found (permutation p ≤ 0.05), 5 stocks, 3 years (`thr/rules_by_z.txt`). Share that
reads `holds`:

| Rule | Honest, lasting (171) | Honest, fading (61) | Leak within the horizon (206) | Leak plus honest (196) | Leak longer than the horizon (33) |
|---|---|---|---|---|---|
| Earlier proposal: retained from 0.5, ≥ 0.5 | 89% | 21% | 3.9% | 46% | 97% |
| Retained from the null, ≥ 0.5 | 83% | 21% | 3.9% | 13% | 97% |
| **Retained from the null ≥ 0.5 and delayed p ≤ 0.05** | **69%** | **11%** | **1.9%** | **8.2%** | **91%** |
| Same with ≥ 0.33 | 70% | 13% | 2.4% | 9.7% | 91% |
| Same with ≥ 0.67 | 60% | 8% | 1.0% | 6.1% | 82% |
| Same, read from the label-shift row | 64% | 10% | 2.4% | 7.7% | 88% |

By strength of the run's own skill (z = how far the score sits above its null, in null standard
deviations):

| | z ≤ 2.5 | 2.5 to 4 | 4 to 8 | above 8 |
|---|---|---|---|---|
| Leak within the horizon, ratio alone | 13% | 13% | 0% | 0% |
| Leak within the horizon, ratio and p | 4% | 8% | 0% | 0% |
| Honest lasting, ratio alone | 72% | 84% | 96% | 100% |
| Honest lasting, ratio and p | 44% | 78% | 96% | 100% |

- **0.5 stays.** Lower gains 1 point of honest runs and lets more leaks through. Higher costs 9
  points of honest runs for 2 points of leaks. It also has a plain reading: at least half the skill
  is left.
- **The second condition is what makes `holds` evidence.** With the ratio alone, a model whose skill
  is all leak passes about 1 time in 8 when its skill is weak, because the ratio divides by a small
  number. With the delayed model's own test, the pass rate of a pure leak is bounded by that test's
  size at any strength. The cost falls on honest runs with weak skill, which read `unclear` more
  often. That is the correct reading of a weak run.
- A leak mixed with an honest lasting signal still passes when most of the skill is honest. That is
  by design: the check says "at least half survives", not "none is leaked".
- A column that reads further ahead than the delay passes (91%). This check cannot see it.

Robustness (`thr/robustness.txt`, `thr/robustness_extra.txt`): with one stock and weak skill, 5 of
36 leaking runs passed (14%, interval 6 to 29%). With 20 stocks, gradient boosting and 10 years,
too few runs found skill to give a rate.

### Rule

- Row: the `input_delay` row whose `shift_days` equals the label horizon. The one-session row at
  h > 1 is data.
- Value: skill retained as defined above. Threshold 0.5, comparison `gte`. Second criterion: the
  delayed row's `p_value` ≤ 0.05.
- `holds`: both. Otherwise `unclear`, with one of three reasons:
  `skill_lost_under_delay` (ratio below 0.5, p above 0.05), `skill_partly_lost_under_delay` (ratio
  below 0.5, p at or below 0.05), `delayed_skill_inconclusive` (ratio at or above 0.5, p above 0.05).
- Never `does_not_hold`.
- `not_evaluated`: `no_skill_to_retain` (permutation p > 0.05, or its score not above its null
  mean; the plain 0.05, not the trial hurdle); the permutation row's own reason when it has no null
  (`too_few_rows`); the delayed row's reason when it is `not_available`; `delay_not_at_horizon`;
  `not_recorded`.
- Rows from an engine without a null on the delayed row (every suite run so far): the label-shift
  row stands in for both numbers, `(label-shift score − its null mean) / (permutation score − its
  null mean)` and the label-shift p-value. The two refits measure the same thing: their scores
  correlate 0.989 over 1,626 runs. The check row says which row it read.

## 4. The label-shift test

The engine's docstring says the inputs "cannot know that label". They can, whenever the signal
lasts longer than the horizon. Predicting the label of t+h to t+2h from inputs at t is the same
pairing as predicting t to t+h from inputs at t−h. Among honest runs with skill found, the
label-shift p-value was at or below 0.05 in 118 of 232 (51%, interval 44 to 57%); by signal, 94%
for 20-day momentum at h = 1, 88% for the slow state at h = 5, 5% for one-day reversal
(`thr/analysis_main.txt`). The earlier rule would have marked the best honest runs as failing a
leakage check, and it could never agree with the delay check: a run that keeps its skill fails one,
a run that loses it is unclear on the other. The engine's own test already notes that the label
shift "cannot tell it from a leak".

**Decision:** `shifted_label_at_chance` is not a check. The row stays in `leakage_audit` as data,
is shown as the second reading under the delay check, and is the fallback above.

## 5. Alpha

### Draws and resolution (`thr/tables.py`)

| Draws | Smallest p | p ≤ 0.05 means | p ≤ 0.01 means |
|---|---|---|---|
| 100 | 0.0099 | at most 4 shuffles as good | none as good |
| 200 | 0.0050 | at most 9 | at most 1 |
| 2,000 | 0.0005 | at most 99 | at most 19 |

### `shuffled_labels_at_chance`

Sound runs (no label leak), share at or below each level:

| Runs | p ≤ 0.05 | p ≤ 0.01 |
|---|---|---|
| 5 stocks, logistic (1,032) | 1.2% (0.7 to 2.0%) | 0.1% |
| 1 stock, logistic (96) | 6% (3 to 13%) | 1 of 96 |
| Gradient boosting, purge on (40) | 2 of 40 | 0 of 40 |
| Every sound run (1,210) | 1.5% (0.9 to 2.3%) | 0.2% (0 to 0.6%) |

The refit on shuffled labels scores on average 0.015 AUC below the centre of its null (0.008 at
h = 1, 0.023 at h = 10), so with several stocks the test is conservative.

Power, k nearest neighbours, h = 10, 30 runs each (`thr/power_extra.py`):

| Label leak | Effect on the run's AUC | p ≤ 0.05 | p ≤ 0.01 |
|---|---|---|---|
| The fit reads its own test rows | 0.49 to 0.92 | 30 of 30 | 30 of 30 |
| Label purge off (embargo 0, no `hyper` block) | +0.012 (se 0.002) | 2 of 30 | 1 of 30 |
| None | | 0 of 30 | 0 of 30 |

A gross leak beats every shuffle, so 0.01 loses no power against it. A small leak is invisible at
either level. Moving the fail line from 0.05 to 0.01 therefore cuts false alarms about 8 times at no
cost. With a low prior of a split bug (say 1 run in 100), a fail at 0.05 would be wrong more often
than right; at 0.01 it is right about 5 times in 6.

**Rule:** `holds` p > 0.05. `unclear` 0.01 < p ≤ 0.05, reason `borderline_p_value`.
`does_not_hold` p ≤ 0.01. `not_evaluated` below 99 draws (`too_few_draws`), or with the row's
reason. 100 draws stay.

### `skill_beats_permutation`

- One test: p ≤ 0.05, the backend's existing `SKILL_P_VALUE` and the claim family's convention
  (deflated Sharpe at 0.95). On no-signal runs the test passed 6 of 108 (5.6%), in line with the
  engine's documented 4.5 to 7%. The page should say "about 1 in 18" rather than hide it.
- **Trials.** The run can be the chosen one of many. The claim checks already raise their hurdle
  with `chance_line.thesis.completed_trials`, and R5 D4 fixed the convention for this suite: the
  p-value multiplied by the number of trainings. So the hurdle is `0.05 / N` (Bonferroni, valid
  whatever the dependence between trials). Between the hurdle and 0.05 the row is `unclear` with
  `why: hurdle_rose_with_trials`: it beats chance as a single test and not as the best of N.
- **Draws.** With 200 draws the smallest p is 1/201, so the check could never hold above 10 trials:
  a 12-variant set followed by a thorough run of the pick already has 13. With 2,000 it holds up to
  100. Cost of 2,000 draws on this machine while shared: 10 s at 2,000 rows, 41 s at 42,000, 212 s
  at 212,000. No refit is involved.
- `not_evaluated`: row reason (`too_few_rows`, `no_prediction_rows`, `metric_undefined`);
  `chance_line_not_served` when the trial count is missing; `draws_cannot_resolve_trials` when
  `1 / (n_draws + 1) > 0.05 / N`; `too_few_draws` below 19.

### The family's own false-alarm rate

Holm across the five tests is the wrong tool: the tests do not share a direction. One is a claim
(small p is good), one is an alarm (small p is bad), one never fails, one is a yes or no about the
guard. After the changes above there is a single random alarm, so nothing is left to correct.

Honest runs with skill found, 232 runs (`thr/final_rules.txt`):

| | Earlier rules (5 checks) | These rules (4 checks) |
|---|---|---|
| Any false `does_not_hold` | 52% | 0.4% (1 of 232) |
| Every check holds, lasting signals | 18 to 22% | 73 to 89% |
| Every check holds, volatility | 41% | 47% |
| Every check holds, one-day reversal | 16% | 8% |

A run with no skill reads: permutation `does_not_hold` (96%), delay `not_evaluated`, the other two
hold. That is the right picture of such a run.

## 6. Prior art

- **The p-value formula.** Phipson and Smyth (2010) show `(b + 1) / (m + 1)` is the valid p-value
  for randomly drawn permutations and that dropping the +1 understates it. The engine uses it.
  scikit-learn's `permutation_test_score` uses the same formula with 100 permutations by default
  and states the best possible p-value as `1 / (n + 1)`; it implements Test 1 of Ojala and Garriga
  (2010).
- **Permutation under dependence.** Romano and Tirlea (2022) show a permutation test is exact only
  for independent data and can miss its nominal level badly under serial dependence. This is why
  the engine permutes blocks and why its size is 5 to 7%, not 5%.
- **A placebo that passes is absence of evidence.** Hartman and Hidalgo (2018) argue that a
  non-significant placebo does not show the design is valid. Eggers, Tuñón and Dafoe (2023) define
  a placebo test as one that is informative only under extra assumptions. Both support wording a
  `holds` as "no sign of" and never as "no leak", and both support dropping a placebo whose
  assumption (the inputs cannot know the shifted label) is false.
- **Stricter evidence before a strong claim.** Benjamin et al. (2018) propose 0.005 for new
  discoveries and "suggestive" between 0.005 and 0.05. The two-level reading of the shuffled-label
  check follows the same shape at the resolution 100 draws allow.
- **Trials.** Bailey and López de Prado (2014) correct the Sharpe ratio for the number of trials;
  Harvey, Liu and Zhu (2016) ask for t above 3 for a new factor; White (2000) and Hansen (2005)
  test the best of many models against a benchmark by bootstrap; Arnott, Harvey and Markowitz
  (2019) ask that every variable and combination tried be counted. Holm (1979) is the standard
  step-down correction and is at least as powerful as Bonferroni. Bonferroni is used here because
  only one p-value is judged.
- **Shuffled targets.** Elder's target shuffling and Masters' Monte Carlo permutation tests are the
  practitioner versions of the same idea.
- **Label overlap.** López de Prado's purged cross-validation removes training rows whose label
  overlaps the test window (secondary sources only; I did not read the book's text). The purge-off
  finding in section 8 is that leak.
- **Leakage taxonomy.** Kapoor and Narayanan (2023) list eight kinds of leakage, temporal leakage
  among them. I found no published rule for a retained-skill threshold under an input delay; the
  0.5 here rests on the simulations only.

Sources are listed at the end. Where a search returned only a summary, the entry says so.

## 7. Real data

None. I searched the repositories under `/home/user` for `leakage_audit`, `skill_retained`,
`shuffled_labels` and `ml-placebo`. What exists is contract documentation, synthetic test rows
(`finance-backend/tests/test_model_lab_leakage_audit.py`,
`finance-research-orchestrator/tests/test_platform_exports_v2.py`) and a generated frontoffice
fixture (`lib/model-lab/fixtures/detail.ts`, `auditOf(seed, …)`). No bundle or response captured
from a real run is in the sandbox, and I did not call any production service. The thresholds are
therefore fixed before any real result was read. The first real suite runs should be compared with
section 5's sizes before the family is shown widely.

## 8. What must be built

### Engine (finance-ml-lab, with or right after Decision 1)

1. **A null on the input-delay rows.** After the refit, run the same synchronized null on the
   delayed scored frame (`placebo_permutations` draws, a stated seed) and fill `p_value`, `n_draws`,
   `null_mean`, `null_std`, `null_quantiles`, `null_draws`. As on the other rows, `observed` and
   `n_rows` become those of the rows the null moves; `baseline` stays the run's score on all rows.
   No new column: `TEST_COLUMNS` is unchanged, so the export contract is unchanged. The `seed`
   column keeps the model's seed; the null's seed goes in the diagnostic parameters.
2. **Draws kept above 200.** With 2,000 draws `null_draws` is dropped today (`max_null_draws`).
   Keep 200 evenly spaced order statistics so the page still has a distribution to draw; `n_draws`
   states the real count.
3. Docstring: the label-shift paragraph should say the inputs can know that label when the signal
   lasts, and that the row is a second reading of the delay.
4. `PLACEBO_SUITE_VERSION = 3`.

### Compiler and worker policy

5. `PLACEBO_SUITE.parameters.n_permutations`: 200 to 2,000, in `model_lab_compiler.py` and in the
   orchestrator's `model_lab_policy.PLACEBO_SUITE`. The orchestrator must admit both values, since
   an accepted job recompiles with what it stated. This rides the same worker binding as the
   ml-lab re-pin.
6. **A warning before the run.** The nulls need 21 × h test sessions per stock (7 blocks of 3h).
   Longest horizon with a p-value at the default 504 / 63 split: 3 years of history, 18; 5 years,
   41; 10 years, 101. Above it three of the four checks come back `not_evaluated`. The quote should
   say so for a thorough draft.

### Backend (policy v3)

7. `placebo_checks`: the four ids. Thresholds: `skill_beats_permutation: 0.05`,
   `shuffled_labels_at_chance: 0.05`, `shuffled_labels_fail_at: 0.01`,
   `skill_survives_input_delay: 0.5`, `delayed_skill_p_value: 0.05`, `planted_input_caught: 1`.
   `placebo_minimum_draws: {permutation: 19, shuffled_labels: 99}`. `comparison: lte` as in
   Decision 2.
8. `leakage_audit` version 2: `skill_retained` measured from the null means, with
   `skill_retained_source` (`input_delay` or `label_shift`). Null with `no_skill_to_retain` or
   `not_recorded` as today, plus `null_not_available`.
9. `skill_beats_permutation` reads `chance_line.thesis.completed_trials` and serves `hurdle`,
   `hurdle_source: best_of_n_by_chance`, `trials` and `why: hurdle_rose_with_trials`, as
   `sharpe_above_chance` does.
10. The contract sentence "a check judged on a point is never unclear" gains three named
    exceptions: the trial band, the borderline placebo band and the delay check.
11. Everything else in Decision 2 stands: the family is counted alone, runs admitted under v1 or v2
    carry `criteria_fixed_at_admission: false`, the planted-input rule for rows without
    `shift_days`, the flag and the build order. The frontoffice reader must accept four checks, the
    new reasons and `unclear` on these rows before the backend serves them.

### A defect found on the way

12. A draft without a `hyper` block and with embargo 0 compiles `purge.enabled: false`, so training
    rows whose label ends inside the test window are kept. At h = 10 this inflated the AUC of a
    no-signal run by 0.012 (k nearest neighbours, se 0.002) and 0.014 (gradient boosting, se 0.010).
    The shuffled-label check does not see it. It needs its own fix or its own guard; it is not part
    of this family.

## 9. Wording

State words are the contract's: Holds, Unclear, Does not hold, Not evaluated.

**Does the model beat a shuffle of its own answers?** (`skill_beats_permutation`)
- Plain: "We shuffled the dates of the real outcomes {n} times and scored the same predictions each
  time."
- Holds: "Beat {n − k} of {n} shuffles (p = {p})." With trials: "The bar is {hurdle}, set for the
  {N} tests of this thesis."
- Unclear: "Beats chance as a single test (p = {p}), not as the best of {N} tests (bar {hurdle})."
- Does not hold: "{k} of {n} shuffles scored as well (p = {p}). Not distinguishable from chance."
- Expert: "One-sided date-block permutation, blocks of {block} dates, every stock moved together.
  p = (k + 1) / (n + 1). About 1 no-skill run in 18 reaches p ≤ 0.05."

**Does it score at chance when trained on shuffled answers?** (`shuffled_labels_at_chance`)
- Plain: "We shuffled the answers, trained the model again and scored it. A sound setup scores at
  chance."
- Holds: "At chance (p = {p}). No sign that test answers reach the training. This does not test
  whether an input reads the future."
- Unclear: "Higher than most shuffles (p = {p}), not enough to call. Between 1 and 6 sound runs in
  100 land here."
- Does not hold: "Trained on shuffled answers, it still beat every shuffle (score {observed},
  shuffles {q05} to {q95}). Test answers are reaching the training. Do not rely on this run."
- Expert: "Refit on labels shuffled in blocks within each stock, scored on those labels, 100 draws.
  Catches a fit that sees test rows. Does not catch a small overlap at fold boundaries."

**Is the skill still there when every input is {h} sessions older?** (`skill_survives_input_delay`)
- Plain: "We trained the model again with every input one horizon late. A signal that lasts keeps
  its skill. An input that reads the future loses it, and so does an honest signal that fades fast."
- Holds: "Kept {r}% of its skill and still beats chance (p = {pd}). The skill does not come mainly
  from an input reading up to {h} sessions ahead."
- Unclear, lost: "After the delay the model is no longer distinguishable from chance (kept {r}%).
  A look-ahead input does this. So does an honest signal that fades within {h} sessions. This test
  cannot tell them apart."
- Unclear, partly lost: "Still beats chance after the delay, but kept {r}% of its skill (bar 50%)."
- Unclear, inconclusive: "Kept {r}% of its score, but on its own the delayed model is not
  distinguishable from chance (p = {pd}). The run's skill is too weak to settle this."
- Not evaluated: "The model did not beat chance, so there is no skill to keep."
- Expert: "Retained = (delayed score − its null mean) / (score − its null mean). Holds at ≥ 0.5
  with the delayed model's own permutation p ≤ 0.05. A model whose skill is all look-ahead within
  the horizon passes about 2 times in 100. An input reading further ahead than {h} sessions is not
  tested. Second reading, the label moved one horizon later: score {shift}, p = {ps}."

**Would the look-ahead guard catch a planted future column?** (`planted_input_caught`)
- Plain: "We added a fake input built from the answer and ran the look-ahead guard on it. This
  tests the guard on this data, not the model."
- Holds: "Caught."
- Does not hold: "Not caught. On this data the guard would miss an input like this one."

Not evaluated, too little data: "Needs {21h} test sessions per stock (7 blocks of {3h}). This run
has {x}."

Family line: "Placebo and leakage · {n} of 4 hold". Never "no leak found".

## 10. Residual risks

1. **No real data.** Every rate is simulated. The decay profiles and strengths are assumptions.
2. **Look-ahead longer than the horizon** passes the delay check (91% in simulation). Only the
   availability contracts and the lead-lag audit cover it.
3. **Weak skill.** With z at or below 2.5 an honest lasting signal reads `unclear` 56% of the time,
   and with one stock a leak passed 5 times in 36. The check is informative mostly above z = 4.
4. **Most runs will not reach the delay check.** At 5 stocks and 3 years, signals with a daily
   correlation of 0.05 were found 0 to 13% of the time. The usual picture is permutation
   `does_not_hold` and delay `not_evaluated`.
5. **Shuffled labels see only gross leaks.** A purge left off is not caught (item 12).
6. **The shuffled-label size depends on the run**: about 1% with 5 stocks, about 6% with one, and
   2 of 40 with gradient boosting. The 0.01 fail line holds at 0.2% across all of them, on few
   boosting and one-stock runs.
7. **Long horizons.** At h = 20 and 60 on 10 years none of 4 honest runs with skill held: too few
   independent windows. Above the coverage limit nothing is evaluated.
8. **Bonferroni is conservative** when the trials are near copies of each other. Above 100 trials
   the check is `not_evaluated` even with 2,000 draws.
9. **Not simulated:** triple-barrier and ridge runs, unbalanced or multi-exchange panels (the null
   then runs on a sub-panel), more than 20 stocks, SVM and forest.
10. **The 5.6% size of the permutation test** stays in the engine; the trial hurdle does not
    correct it.

## 11. Files

All under `/tmp/claude-0/s/804574487318/scratchpad/planted/thr/`.

| File | Role |
|---|---|
| `harness.py` | the simulated world and one run through the engine |
| `run_grid.py` | runs a grid, adds the delayed row's null, writes JSON lines |
| `make_grids.py`, `make_g3.py` | the grids (g3 and g4 were then cut down inline; the files below are what ran) |
| `grid_g1b.jsonl`, `grid_g2.jsonl`, `grid_g3.jsonl`, `grid_g4.jsonl` | the tasks that ran, with seeds (g2 was stopped at 22 per cell) |
| `out_g1.jsonl`, `out_g2.jsonl`, `out_g3.jsonl`, `out_g3r.jsonl`, `out_g4.jsonl` | one line per run |
| `analyze.py` → `analysis_main.txt`, `t1_main.csv`, `runs_main.pkl` | per-cell tables, p-value sizes, threshold sweep (g1, g2, g4) |
| `rules_by_z.py` → `rules_by_z.txt` | the delay rules compared, by kind of run and by z |
| `final_rules.py` → `final_rules.txt` | every check's state under the earlier and the new rules |
| `robustness.py` → `robustness.txt`, `robustness_extra.txt`, `runs_g3.pkl` | grid g3 |
| `power_extra.py` → `out_power_knn_classifier.jsonl` | label-leak power |
| `population.py` → `population_retention.csv` | large-sample retention |
| `tables.py` | draws, trial hurdles, coverage by history and horizon |
| `interim.txt` | the running state of conclusions |

`analyze.py` writes `runs.pkl` and `t1_cells.csv`; the copies named above are the main-grid ones.
`robustness_extra.txt` came from an inline script whose text is not saved as a file.

## Sources

- [Phipson and Smyth, Permutation P-values Should Never Be Zero](https://arxiv.org/abs/1603.05766) (abstract read; the formula's statement from secondary sources)
- [Ojala and Garriga, Permutation Tests for Studying Classifier Performance, JMLR 2010](https://www.jmlr.org/papers/v11/ojala10a.html)
- [scikit-learn, permutation_test_score](https://scikit-learn.org/stable/modules/generated/sklearn.model_selection.permutation_test_score.html)
- [Romano and Tirlea, Permutation Testing for Dependence in Time Series](https://arxiv.org/abs/2009.03170v2)
- [Hartman and Hidalgo, An Equivalence Approach to Balance and Placebo Tests](https://dspace.mit.edu/handle/1721.1/126115) (abstract)
- [Eggers, Tuñón and Dafoe, Placebo Tests for Causal Inference](https://knowledge.uchicago.edu/record/7447/files/Placebo-Tests-for-Causal-Inference.pdf) (abstract)
- [Benjamin et al., Redefine statistical significance](https://dx.doi.org/10.1038/s41562-017-0189-z)
- [Bailey and López de Prado, The Deflated Sharpe Ratio](https://papers.ssrn.com/abstract=2460551)
- [Harvey, Liu and Zhu, … and the Cross-Section of Expected Returns](https://nber.org/papers/w20592)
- [Hansen, A Test for Superior Predictive Ability](https://typeset.io/pdf/a-test-for-superior-predictive-ability-1fbgz05jht.pdf) and White's Reality Check (summaries)
- [Arnott, Harvey and Markowitz, A Backtesting Protocol in the Era of Machine Learning](https://papers.ssrn.com/abstract=3275654) (summary)
- [Holm–Bonferroni method](https://en.wikipedia.org/wiki/Holm%E2%80%93Bonferroni_method) (secondary)
- [Purged cross-validation](https://en.wikipedia.org/wiki/Purged_cross-validation) (secondary)
- [Kapoor and Narayanan, Leakage and the reproducibility crisis in ML-based science](https://pmc.ncbi.nlm.nih.gov/articles/PMC10499856)
- [Elder Research, Target Shuffling](https://www.elderresearch.com/white-papers/evaluate-the-validity-of-your-discovery-with-target-shuffling/)
- [Masters, Permutation and Randomization Tests for Trading System Development](https://link.springer.com/chapter/10.1007/978-1-4842-4173-8_7) (listing only)
- [Lehmann, Fads, Martingales, and Market Efficiency](https://www.nber.org/papers/w2533); [Jegadeesh 1990](https://econpapers.repec.org/RePEc:bla:jfinan:v:45:y:1990:i:3:p:881-98); [Jegadeesh and Titman 1993](https://econpapers.repec.org/RePEc:bla:jfinan:v:48:y:1993:i:1:p:65-91) (abstracts)
