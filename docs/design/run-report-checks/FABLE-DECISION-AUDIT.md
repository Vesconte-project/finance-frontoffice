# Fable decision: lead-lag guard at long horizons, and the placebo family verdicts

Date: 06/12/2026. Read-only review of finance-ml-lab (66940f6), finance-backend (61c59eb),
finance-research-orchestrator (c89db1f) and the frontoffice reader. Nothing was edited.
Simulations: `/tmp/claude-0/s/804574487318/scratchpad/planted/sim2.py` and
`/tmp/claude-0/s/804574487318/scratchpad/planted/sim3.py`. `ml_lab` cannot be imported in this
sandbox (`pydantic_settings` is missing), so the scripts recompute the audit's correlations
(per-entity shift, pooled rank correlation) rather than call `run_lead_lag_audit`. No ml-lab test
was run.

---

## Decision 1: fix the guard at its source

**Decision.** Yes. The audit compares lag 0 with the first lags whose label window no longer
overlaps: lags `h .. h + max_lag - 1`, where `h` is the label horizon in sessions. At `h = 1` this is
lags 1..3, exactly today's rule. Thresholds stay 0.2 and 0.05. Do not scale the threshold with `h`:
at h = 20 it would sit at noise level.

**Answer to the founder ("Porque é que é diferente para um intervalo de 10 ou mais?").** It should
not be. Labels of 10 sessions taken on consecutive days share 9 of their 10 days, so a column that
reads the future is almost as correlated with yesterday's label as with today's. The guard only
looked 1 to 3 sessions back, saw no drop, and said nothing. That is a limit of where the guard
looks. Looking one full horizon back, the drop is the same at every horizon.

### Evidence

Planted column (label + noise 1.5), 6 entities x 750 sessions, 10 panels per horizon:

| h | lag-0 corr | current rule: drop, caught | proposed rule: drop (minimum), caught |
|---|---|---|---|
| 1 | 0.54 | 0.52, 100% | 0.52 (0.50), 100% |
| 5 | 0.54 | 0.11, 100% | 0.52 (0.50), 100% |
| 10 | 0.53 | 0.053, 80% | 0.51 (0.49), 100% |
| 20 | 0.54 | 0.028, 0% | 0.52 (0.49), 100% |
| 60 | 0.54 | 0.010, 0% | 0.50 (0.46), 100% |
| 120 | 0.53 | 0.005, 0% | 0.49 (0.43), 100% |

On the placebo test's own panel (`horizon_panel`, seed 7, planted seed 45): the current rule gives a
drop of 0.045 at h = 10 (not caught, the pinned value); the proposed rule gives 0.447, 0.400, 0.514,
0.502 and 0.382 at h = 1, 5, 10, 20 and 60, all caught.

False positives on legitimate trailing inputs:

- **Return labels, ordinary price inputs** (20-day momentum, 5-day momentum, daily return, iid
  returns): |lag-0 corr| is 0.01 to 0.04, far below 0.2. Flagged 0% under both rules at every
  horizon from 1 to 120. Autocorrelation of the input does not matter, because the 0.2 gate is on
  its correlation with the label. The Model Lab's labels are all of this kind (`forward_return`,
  `triple_barrier`, `binary_forward_return`).
- **A legitimate input with an unusually strong link to the label (|corr| >= 0.2) that decays within
  one horizon** is raw-flagged more often. A slow state (AR 0.98) with corr 0.27: 0% today; 0%, 50%,
  90%, 70% at h = 5, 10, 20, 60 under the new rule. A fast state (AR 0.70) is flagged 100% under
  both.
- **Volatility labels with trailing-volatility inputs** (GARCH returns, corr 0.37 to 0.48): 0% today,
  70 to 100% at h >= 5 under the new rule. No rule on lag correlations separates these from a leak:
  the planted column on a volatility label drops by the same share, because the label itself
  persists.

This is acceptable because the correlation pattern is only a screen. Severity comes from the
availability contract (`_classify_finding_severity`): with a proven contract a raw flag is an
informational finding, as trailing returns already are at h = 1.

### What changes for runs

- **Strict runs (every Model Lab run; the template sets `diagnostics.strict: true`): what blocks a
  run does not change.** Reading `run_lead_lag_audit` and `diagnostics/runner.py` line 1020: a strict
  run stops when the audit's status is not `ok` or it has a fail-level finding. A raw flag becomes
  fail-level only when the input's contract is missing, blocked or declares future data, and each of
  those cases already makes the status not `ok` with no flag at all. With every contract proven, raw
  flags are informational. So the new rule can only add informational findings.
- One edge is new by my choice (see spec, point 5): a run where no comparison lag reaches
  `min_samples` is `not_available` instead of `ok`. It needs fewer than 20 pooled pairs at lag `h`.
  At h = 120 that is a single entity with under about 260 rows, which cannot run a walk-forward
  anyway.
- **Non-strict runs with an input that has no contract**: a new raw flag is a fail-level finding
  (status `warning` instead of `not_available`), and the orchestrator's `build_audit_summary` counts
  it as failed. That is the guard doing its job, but it is a visible change for research templates
  outside the Model Lab.
- **`planted_future_input.caught`** becomes true at long horizons. This is the only number a Model
  Lab user sees change.
- Model results are unaffected: the audit does not touch training.

### Callers and configuration (found)

- `ml_lab/diagnostics/runner.py::_execute_lead_lag`: the run's audit. Defaults `max_lag 3,
  min_samples 20, include_leads True`, overridden by `cfg.diagnostics.lead_lag_audit.parameters`.
- `ml_lab/research/placebo_suite.py::_planted`: reads the same `lead_lag_audit.parameters`.
- `ml_lab/research/feature_scout.py` (`FeatureScoutConfig.max_lag` etc.) and
  `ml_lab/research/feature_lab.py` (function defaults).
- Every template and preset sets only `lead_lag_audit: {enabled: true}`, with no parameters:
  `finance-backend/configs/research-market-template.json`, `configs/synthetic-eng147-template.json`,
  `app/presets/cross_sectional_global/ml_lab.yml`, and the ml-lab example configs. The backend
  compiler and the orchestrator's `model_lab_policy.py` never set lead-lag parameters.

So the horizon must be resolved inside ml-lab from the run itself. **The backend and the
orchestrator pass nothing new, and the compiled job does not change.**

### Change spec (finance-ml-lab)

1. `lookahead_audit.py`
   - `LEAD_LAG_AUDIT_VERSION = 2`.
   - `run_lead_lag_audit(..., label_horizon: int = 1)`, keyword-only, in sessions. Raise
     `ValueError` below 1. Default 1 keeps every existing caller and test unchanged.
   - Comparison lags: `range(label_horizon, label_horizon + max_lag)`. `best_lag` / `best_corr` are
     taken over these only. Thresholds and the finding's `reason` text are unchanged.
   - Lags computed: the leads as today (`-max_lag..-1`), lag 0, the near lags `1..max_lag` (kept in
     `lag_correlation_rows` so the plateau is visible; not used by the rule when h > 1), and the
     comparison lags. Row columns unchanged. Cost: at most `max_lag` more correlations per input.
   - Lead check: unchanged.
   - Summary gains `audit_version`, `label_horizon`, `comparison_lags`.
   - `complete` also requires, per input, at least one comparison lag with
     `sample_count >= min_samples`. An audit that compared nothing is not complete.
2. `diagnostics/runner.py`
   - `_execute_lead_lag` passes `label_horizon=_label_horizon(prepared, cfg)` (the helper exists at
     line 420) and records `label_horizon` and `comparison_lags` in the diagnostic's `parameters`.
     A `label_horizon` in `spec.parameters` wins, so a config can pin it.
   - `_execute_feature_scout` passes the same horizon (new field
     `FeatureScoutConfig.label_horizon: int = 1`), so the scout filters with the run's rule.
     `feature_lab.py` has no horizon in its config and stays at 1; follow-up, not part of this change.
3. `placebo_suite.py`
   - `_planted(prepared, lead_lag, *, seed, noise, min_rows, horizon)`; `run_placebo_suite` passes
     its `horizon`. It calls the audit with `label_horizon=horizon`.
   - The planted row sets `shift_days = horizon` (the first comparison lag). It is null today. This
     is how the backend tells a row made by the fixed audit from an older one without a new column:
     `TEST_COLUMNS` stays as it is, so the orchestrator's export and the bundle contract do not change.
   - `audited` becomes: lag 0 finite and at least one comparison lag finite; otherwise
     `audit_not_available`.
   - `PLACEBO_SUITE_VERSION = 2`.
   - Docstring: replace the "Known limit (h >= 10)" paragraph with "Horizon. The audit compares lag 0
     with the first lags whose label window does not overlap (`h` to `h + max_lag - 1`), so a planted
     column is caught at every horizon; `shift_days` is that first lag. Rows written before audit
     version 2 have no `shift_days` and compared lags 1 to 3: at overlapping horizons they could not
     see the column." Remove "The audit is shared with the run's own look-ahead guard and is not
     changed here." In the `planted_future_input` bullet, keep "a power check of the guard, not of
     the model".
4. Tests
   - `tests/test_research_placebo_suite.py`: rename
     `test_at_h10_the_lead_lag_audit_does_not_catch_the_planted_input` to
     `test_the_lead_lag_audit_catches_the_planted_input_at_every_horizon`; the pin becomes
     `for horizon in (1, 5, 10, 20): caught is True`, `shift_days == horizon`, `observed > 0.5`.
     Keep the old behaviour as a regression pin on the audit itself: `label_horizon=1` on the h = 10
     panel does not flag the column.
   - `tests/test_research_lookahead_selector.py`: add (a) `label_horizon=1` equals the result with
     the parameter omitted; (b) a 20-day trailing momentum against a 10- and 20-session return label
     is not raw-flagged; (c) the summary carries `audit_version`, `label_horizon`, `comparison_lags`;
     (d) a panel too short for any comparison lag is `not_available`.
   - The existing audit tests pass no horizon and must stay green untouched.

### Reproducibility and versioning

- The audit had no version. From this change the run's diagnostic record states `audit_version: 2`,
  `label_horizon` and `comparison_lags` in its summary and parameters, which reach the artifact
  manifest (`_diagnostic_manifest_summary` copies the summary). Records without `audit_version` are
  version 1 (lags 1..3).
- Not verified: whether an orchestrator lineage scan objects to the new summary keys. Its forbidden
  tokens (`artifacts.py` line 13) do not match `label_horizon`, `comparison_lags` or
  `audit_version`, but run the orchestrator suite against a manifest from the new ml-lab before the
  pin.
- Re-running an old definition under the new pin gives the same model and the same block/no-block
  outcome; only the audit record and the planted row differ.

### Server re-pin (through the server agent)

Exactly one thing: **the worker's finance-infra binding re-pins the finance-ml-lab commit** (the
`finance-ml-lab` entry of `RESEARCH_RUNTIME_LOCK`) to the merge commit of the change, and the
worker is reinstalled. Not needed: a market-template pin, a settings-catalogue pin, an orchestrator
pin (no orchestrator code changes), a backend change, or a policy-contract export (the compiled job
is byte-identical).

Side effect to state in the pin request: the shared-training key includes the ml-lab commit
(`platform_shared_training.training_key`), so trainings cached under the old pin are not reused.

Acceptance after install: one thorough single-variant run at horizon 10 or more shows, in
`leakage_audit`, `planted_future_input` with `shift_days` equal to the horizon and `caught: true`,
and the run's lead-lag diagnostic with `audit_version: 2`.

### Risks

- Informational findings grow at long horizons for strongly predictive inputs (mostly volatility
  labels). Manifest size grows a little; no gate reads them.
- The scout rejects more candidates at long horizons when a frame has no availability manifest.
- The lead side is still a short window (`-max_lag..-1`). I left it: it already flags trailing
  returns at h = 1 and the contract classifies them. A separate question if anyone wants it.

---

## Decision 2: the placebo family (backend B4.1)

**Decision.** Five checks, one per question, in a family that is counted alone and stays out of the
run's "n of m". Policy version 3. Thresholds below.

These thresholds were set from the engine's documented behaviour and the simulations above. I did
not open any real run's `leakage_audit`, so "fixed before any real result was read" holds as of
06/12; runs with a placebo suite have existed since 04/12.

### The checks

| id | engine row | value | passes when | below the bar |
|---|---|---|---|---|
| `skill_beats_permutation` | `permutation` | `p_value` | <= 0.05 | `does_not_hold` |
| `shuffled_labels_at_chance` | `shuffled_labels` | `p_value` | > 0.05 | `does_not_hold` |
| `shifted_label_at_chance` | `label_shift` | `p_value` | > 0.05 | `does_not_hold` |
| `skill_survives_input_delay` | `input_delay` at the horizon delay | `skill_retained` | >= 0.5 | `unclear` |
| `planted_input_caught` | `planted_future_input` | 1 if `caught` else 0 | >= 1 | `does_not_hold` |

All five: `basis: point`, `interval_90: null`, `hurdle = threshold`, `hurdle_source: threshold`,
`trials: null`, `sample_size = n_rows`, `reason: no_interval` when judged, `evidence:
leakage_audit.tests[<test>]`. Scales: `p_value`, `p_value`, `p_value`, `share_of_skill`, `caught`.

- **One alpha, 0.05, read the same way everywhere**: p <= 0.05 means "distinguishable from chance".
  That is good for the permutation and bad for the two placebos. It is the backend's existing
  `SKILL_P_VALUE` with its existing `<=`. This needs one new comparison value, `lte`, on
  `FamilyCheck.comparison`; with `lt` the check would disagree with the skill gate at p = 0.05
  exactly.
- **Resolution guard**: a p-value from fewer than 19 draws cannot reach 0.05. Then the check is
  `not_evaluated` with `too_few_draws`. With the compiled 200 and 100 draws this never fires; it
  stops the check from being silently unable to fail.
- **`skill_survives_input_delay`**: the `input_delay` row with the largest `shift_days`, which must
  equal the config's label horizon (else `not_evaluated`, `delay_not_at_horizon`). The one-session
  delay row at h > 1 is data, not a check: this is why the family has 5 checks while the audit can
  serve 6 rows.
  - `skill_retained` null with `no_skill_to_retain` gives `not_evaluated` with that reason.
  - Below 0.5 the state is `unclear` with `reason: skill_lost_under_delay`, never `does_not_hold`.
    The test cannot tell a leak from an honest fast signal. The engine's own test panel shows it: a
    legitimate AR(0.8) signal predicting a 10-session label keeps about 11% of its skill when
    delayed 10 sessions (0.8^10). High retention is evidence against a leak; low retention is not
    evidence of one.
  - Why 0.5: for a model whose skill is all leak, `skill_retained` is noise around 0 with spread
    about 1/z, where z is how far the run's score sits above chance. A false `holds` then has
    probability about 20% at the edge of the skill gate (z near 1.65), 6.5% at z = 3 and 0.6% at
    z = 5; a real leak produces a large z. At 0.25 the same figures are roughly 34%, 23% and 10%.
- **`planted_input_caught`** is a power check of the guard, not a finding about the run. Its
  `does_not_hold` means "the guard would not have seen a planted future column on this panel".
  - Rows with `shift_days` set (audit version 2, after Decision 1): judged at every horizon.
  - Rows with `shift_days` null (engine before the fix): `caught: true` is `holds`. `caught: false`
    is `does_not_hold` only when the config's horizon is 1; above 1 it is `not_evaluated` with
    `audit_compared_overlapping_lags`, because that miss says nothing.
  - If Decision 1 is not built, this last rule applies to every run and the check is close to
    useless above h = 1. Build Decision 1 first.

### States for missing numbers

- Engine row `status: not_available`: `not_evaluated` with the engine's `reason` as served
  (`too_few_rows`, `refit_limit`, `over_compute_budget`, `no_fold_fitted`, `label_not_shiftable`,
  `label_rebuilt_by_fitter`, `not_walk_forward`, `metric_undefined`, `audit_not_available`,
  `engine_error`, `no_prediction_rows`).
- Row absent from the audit, or `ok` without the number: `not_evaluated`, `not_recorded`.
- Suite requested but `leakage_audit` null: all five `not_evaluated` with the reason in
  `unavailable.leakage_audit` (`not_exported`, `export_invalid`), as stress does without its members.
  Nothing passes by default.
- Suite not requested (quick, standard, a thorough set of several variants, or the flag off):
  `placebo: null`, `unavailable.placebo: not_requested`. `not_built` is retired once the flag is on.
- `does_not_apply` stays empty for now: no placebo check is structurally impossible on a Model Lab
  run (always walk-forward, labels the fitter does not rebuild).
- `picked_after_results` (D6) does not apply: the suite runs on one variant only.

### Counting

- The family has its own `counts`, as claim and stress do. It is **not** added to the run's guard
  "n of m" (`checks` v1) and not to any cross-family total; the existing rule "counts never cross
  families" already says so. I agree with the design's recommendation, for three reasons: the family
  exists only on thorough single-variant runs, so the run total would stop being comparable; two of
  the five "hold" on absence of evidence; and one is a check of the guard, not of the run.
- "Placebo and leakage · 3 of 5 hold" is `counts.holds` of `counts.checks`.

### Policy version 3 and admission

- `CHECK_POLICY_VERSION = 3`, `POLICY_VERSIONS = (1, 2, 3)`, `THRESHOLDS_V3 = {**THRESHOLDS_V2,
  'skill_beats_permutation': 0.05, 'shuffled_labels_at_chance': 0.05, 'shifted_label_at_chance':
  0.05, 'skill_survives_input_delay': 0.5, 'planted_input_caught': 1}`.
- The policy gains `placebo_checks` (the five ids, or `[]`) and `placebo_minimum_draws: 19`.
  `check_policy(rigor, *, placebo: bool = False)`; `model_lab_pricing.price` passes
  `PLACEBO_SUITE_ENABLED and placebo_applies(draft)`, so the policy lists the checks only when the
  quote compiles the suite.
- `CheckPolicy.version: Literal[1, 2, 3]`; `CheckThresholds` gains the five optional fields;
  `placebo_checks: list[...] | None = None`; `FamilyCheck.comparison` gains `lte`.
  `FAMILIES_VERSION` stays 1 (same family shape, the reserved slot is filled).
- **Runs admitted under v1 or v2** (including the suite runs since 04/12): judged by v3's placebo
  thresholds, and each placebo row says `criteria_fixed_at_admission: false`. Same precedent as the
  prediction checks in B2.12. Under v3 with `source: admission` it is `true`. The family is drawn
  for an older run only when its config asked for the suite.
- As before, the policy is not sent to the worker and is not in `config_hash`: no binding, and the
  policy-contract exports stay byte-identical.
- Plan gate: the family follows `check_families` (pro and above). I did not make
  `skill_beats_permutation` a luck row: `leakage_audit` already serves that p-value on every plan.

### Judgment calls the founder should see

1. **0.5 for `skill_survives_input_delay`.** No threshold existed. Alternative 0.25 passes more
   honest fast signals and more leaks (figures above).
2. **Low retention reads `unclear`, not `does_not_hold`.** This is a second exception to "a point
   check is never unclear" (the first is the D6 cap). The alternative, `does_not_hold`, would mark
   honest fast signals at long horizons as failing a leakage check.
3. **Alpha 0.05 on the two placebos.** The engine documents its null as slightly liberal (about 5 to
   7% of sound frames at p <= 0.05), so roughly 1 sound thorough run in 8 to 10 shows one of the two
   as `does_not_hold` by chance. The alternative 0.01 cuts that to a few percent but needs the
   refit to beat every one of the 100 draws, so a moderate leak passes. I chose sensitivity and the
   existing constant.
4. **`planted_input_caught` sits beside the run's checks but judges the guard.** The wording on the
   page should say so.
5. **`skill_beats_permutation` is not adjusted for the number of trials.** It lives in this family,
   not in claim, so it does not raise or bypass the claim hurdle; the page should not present it as
   the claim.
6. **Old suite runs (04/12 to the re-pin) at horizon above 1** show `planted_input_caught` as
   `not_evaluated` unless it was caught.

### Risks

- The frontoffice's `parseCheckPolicy` accepts only versions 1 and 2 and returns null for anything
  else (`lib/model-lab/check-policy.ts` line 87): a v3 quote served before the reader is updated
  loses its thresholds text on the price. Hence the order below.
- `comparison` is a closed union in the frontoffice contract (`'gt' | 'gte' | 'lt'`); `lte` must be
  read before it is served.
- "Holds" on the placebos is absence of evidence; the family should not be summarised as "no leak".

---

## Build order

1. **finance-ml-lab**: Decision 1 (audit version 2, placebo suite version 2, tests, docstrings).
   No flag: nothing a strict run is blocked on changes.
2. **Server agent**: re-pin the worker binding's finance-ml-lab commit and reinstall; run the
   acceptance check above. Nothing else is pinned.
3. **finance-frontoffice, reader only**: accept policy version 3 and `placebo_checks`, the five ids
   and their words, `comparison: lte`, a non-null `placebo` family, the new reasons. No rendering
   change yet. Ship to production.
4. **finance-backend**: policy v3 and the placebo family behind a flag, off by default
   (`PLACEBO_CHECKS_ENABLED = False`): off, quotes stay v2 and `placebo` stays null with
   `not_built`, byte-identical to today. Update `docs/model-lab-api.md` (the line-684 paragraph, the
   threshold table, `shift_days` on the planted row), `docs/openapi.json` and
   `docs/api-contract.json`. Turn the flag on only after step 3 is live.
5. **finance-frontoffice**: draw the Guards row "Placebo and leakage · n of 5 hold" from the served
   family, with the founder's wording for points 2, 4 and 5 above.

Steps 3 and 4 do not depend on steps 1 and 2 to be correct (old rows have a defined reading), but
the planted check is only meaningful above h = 1 after step 2.
