import assert from 'node:assert/strict'
import test from 'node:test'
import { camelizeKeys } from '../lib/model-lab/case'
import { ModelLabError, type DetailFold, type FailureCodes, type Run, type TestPeriods } from '../lib/model-lab/contract'
import { fixtureId } from '../lib/model-lab/fixtures/random'
import { DEFAULT_FIXTURE_STATE, FixtureSource, resetFixtureWorld, type FixtureState } from '../lib/model-lab/fixtures/source'
import { parseHoldOut, parseTestResults, parseVariantDetail, reasonText } from '../lib/model-lab/results'
import { holdOutRefusal } from '../lib/model-lab/backend-source'
import { holdOutRefusedText, noNumbersWhy, sealedMetricRows } from '../lib/model-lab/holdout'
import { baseRateView, periodsView, settingGrid } from '../lib/model-lab/results-view'
import { parseRunIndex } from '../lib/model-lab/run-index'
import { runMissing } from '../lib/model-lab/runs-view'
import { REASON_NOT_RECORDED, WHY, failedWhy, leftOutLines, periodCountText, periodNotScored, periodReasonText, readRun, readTestPeriods, variantFailedWhy } from '../lib/model-lab/test-periods'

/*
 * ENG-1570, ENG-1695: the count of a run's test periods, and why a period, a variant, a run or a
 * hold-out has no numbers, in the snake_case finance-backend sends (`app/model_lab_periods.py`,
 * `app/research_failures.py`). Every field is optional on the wire: absent
 * stays absent (an older backend), null keeps its reason, and a shape that does not fit makes that
 * one part null, never a failed page.
 */

const BLOCK = { version: 1, planned: 120, scored: 117, left_out: 3, reasons: [{ reason: 'outcome_missing_in_learning', count: 2 }, { reason: 'unknown', count: 1 }] }
const READ: TestPeriods = { version: 1, planned: 120, scored: 117, leftOut: 3, reasons: [{ reason: 'outcome_missing_in_learning', count: 2 }, { reason: 'unknown', count: 1 }] }
const UNREADABLE = [
  { ...BLOCK, version: 2 }, { ...BLOCK, planned: 121 }, { ...BLOCK, scored: '117' }, { ...BLOCK, left_out: undefined }, { ...BLOCK, planned: -1 },
  { ...BLOCK, reasons: null }, { ...BLOCK, reasons: [] }, { ...BLOCK, reasons: [{ reason: 4, count: 3 }] }, { ...BLOCK, reasons: [{ reason: 'unknown', count: 2.5 }] }, 'three', [],
]

const NOT_BUILT = { status: 'not_available', reason: 'not_built' }
const variant = (patch: Record<string, unknown> = {}) => ({
  id: 'v001', values: { conf: 60 }, excess_points: 7.5, net_return: 10, sharpe: 1.2, hit_rate: 0.5, series: [1.01, 1.1], dates: null, benchmark_series: null,
  benchmark_symbol: 'SPY', benchmark_days_missing: 0, benchmark_days_total: 2, unavailable: {}, ...patch,
})
const results = (patch: Record<string, unknown> = {}) => parseTestResults(camelizeKeys({
  id: 't', thesis_id: 'th', statement: 'A thesis', status: 'completed', dimensions: [{ id: 'conf', label: 'How sure', values: [55, 60], labels: ['55%', '60%'] }],
  variants: [variant()], dates: ['2026-01-02', '2026-01-05'], benchmark_series: [1.005, 1.025], unavailable: {}, receipt: { total: 2, naive_total: 4, findings: [] },
  hold_out: { ...NOT_BUILT, applied: false }, grids: NOT_BUILT, ...patch,
}))
const detail = (patch: Record<string, unknown> = {}) => parseVariantDetail(camelizeKeys({
  id: 't', thesis_id: 'th', variant_id: 'v001', status: 'completed', values: null, return_basis: 'price_return', matches_label_basis: null, benchmark_symbol: 'SPY',
  dates: null, series: null, monthly: null, calendar_years: null, drawdown_episodes: null, drawdown_episode_count: null, findings: [], folds: null, fold_metrics: null,
  importance: null, training_rows: null, cost_grid: null, signal_actions: null, unavailable: {}, ...patch,
}))
const OPENED = {
  status: 'opened', reason: 'opened_once', applied: true, months: 12, from: '2025-12-01', to: '2026-11-30', seen_before: false,
  opened: { test_id: 't', variant_id: 'v001', keep_index: 1, opened_by: 'u', opened_at: '2026-12-04T15:00:00Z', from: '2025-12-01', to: '2026-11-30', configurations_seen: 2, seen_before: false },
}
const sealed = (patch: Record<string, unknown>) => ({ ...OPENED, results: { variant_id: 'v001', trading_days: 250, metrics: { sharpe: 0.8 }, ...patch } })
const hold = (patch: Record<string, unknown>) => parseHoldOut(camelizeKeys(sealed(patch))).results!

test('the count is read whole or not at all', () => {
  assert.deepEqual(readTestPeriods(camelizeKeys(BLOCK)), READ)
  assert.deepEqual(readTestPeriods(camelizeKeys({ version: 1, planned: 4, scored: 4, left_out: 0, reasons: [] }))?.reasons, [])
  // Every period left out is a count like any other.
  assert.equal(readTestPeriods(camelizeKeys({ version: 1, planned: 2, scored: 0, left_out: 2, reasons: [{ reason: 'no_test_days', count: 2 }] }))?.scored, 0)
  for (const block of UNREADABLE) assert.equal(readTestPeriods(camelizeKeys(block)), null, JSON.stringify(block))
})

test('results, detail and the opened hold-out: served, null with its reason, malformed, and absent from an older backend', () => {
  const reads: readonly ((patch: Record<string, unknown>) => { testPeriods?: TestPeriods | null; unavailable?: Readonly<Partial<Record<string, string>>> })[] = [
    (patch) => results({ variants: [variant(patch)] }).variants[0],
    (patch) => detail(patch),
    hold,
    (patch) => results({ hold_out: sealed(patch) }).holdOut.results!,
  ]
  for (const read of reads) {
    assert.deepEqual(read({ test_periods: BLOCK }).testPeriods, READ)
    const none = read({ test_periods: null, unavailable: { test_periods: 'not_exported' } })
    assert.equal(none.testPeriods, null)
    assert.equal(none.unavailable?.testPeriods, 'not_exported')
    const bad = read({ test_periods: { ...BLOCK, scored: 118 }, unavailable: { sharpe: 'not_recorded' } })
    assert.equal(bad.testPeriods, null)
    assert.deepEqual(bad.unavailable, { sharpe: 'not_recorded', testPeriods: 'detail_part_unreadable' })
    const old = read({})
    assert.equal('testPeriods' in old, false)
    assert.equal(periodsView(old), null)
  }
  // An older backend's hold-out carries no `unavailable` at all; the rest of the block is unchanged.
  assert.deepEqual(hold({}), { variantId: 'v001', tradingDays: 250, metrics: { sharpe: 0.8 } })
  assert.equal(hold({ test_periods: { ...BLOCK, version: 9 } }).unavailable?.testPeriods, 'detail_part_unreadable')
})

test('the view: a count, or the reason it is not known', () => {
  assert.deepEqual(periodsView({ testPeriods: READ }), { kind: 'value', periods: READ })
  assert.deepEqual(periodsView({ testPeriods: null, unavailable: { testPeriods: 'bundle_v1' } })?.kind, 'missing')
  assert.equal(periodCountText(READ), '117 of 120')
  assert.equal(periodCountText({ ...READ, planned: 1200, scored: 1197 }), '1,197 of 1,200')
  // Every reason the platform gives for a null count has words of its own.
  const unknown = reasonText(undefined)
  for (const code of ['bundle_v1', 'not_exported', 'no_folds', 'export_invalid', 'storage_unavailable', 'daily_series_not_exported', 'no_model_trained', 'results_expired', 'not_recorded', 'counts_inconsistent', 'detail_part_unreadable']) {
    assert.notEqual(reasonText(code), unknown, code)
  }
})

/** finance-backend `app/research_failures.py` `FAILURE_CODES`, whole and in its order. A code added there is added here, and fails until it has words. */
const FAILURE_CODES = [
  'policy_rejected', 'dataset_download_failed', 'dataset_verification_failed', 'scratch_unavailable', 'disk_floor', 'features_failed', 'training_failed', 'strategy_failed',
  'backtest_failed', 'results_invalid', 'timeout', 'cancelled', 'internal_error', 'request_refused', 'evidence_time_limit', 'evidence_memory_limit', 'evidence_prices_unmatched',
  'question_memory_limit', 'question_time_limit', 'question_refused',
]
/** Its `QUESTION_REASONS`, whole and in their order: why a worker did not take a question. */
const QUESTION_REASONS = [
  'not_complete', 'another_name', 'unknown_definition', 'another_manifest', 'broken_header', 'broken_block', 'file_of_no_publication', 'not_your_forecast',
]
/** A code that an older backend sends. */
const OLDER_CODES = ['already_opened_elsewhere']
/** finance-backend `app/model_lab_periods.py` `EngineReason`, whole and in its order. */
const ENGINE_REASONS = [
  'no_learning_days', 'no_test_days', 'outcome_missing_in_learning', 'outcome_seen_once', 'no_usable_inputs', 'settings_search_failed', 'model_fit_failed', 'step_after_learning_failed',
  'no_periods_planned', 'look_ahead_check_failed', 'machine_ran_out', 'not_enough_time', 'periods_differ', 'other_error',
]
/** Not codes of the lists, or not text at all: none is ever shown. */
const NOT_CODES = ['not_recorded', 'unknown', 'a_newer_code', 'toString', '', null, 7, ['timeout'], { code: 'timeout' }]
/** Sentences for the reader: whole ones, no code in them, and nothing that asks, apologises or speaks for "us". */
const READS = (text: string) => {
  assert.match(text, /^[A-Z][^_]*\.$/, text)
  assert.doesNotMatch(text, /\b(we|our|us|sorry|please|oops|you|your)\b/i, text)
  for (const sentence of text.split(/(?<=\.) /)) assert.ok(sentence.split(' ').length <= 20, sentence)
}

test('every failure code and every reason of the closed lists has its own words', () => {
  const codes = [...FAILURE_CODES, ...OLDER_CODES].map((code) => failedWhy({ failureCode: code })!)
  const reasons = ENGINE_REASONS.map((reason) => failedWhy({ failureCode: 'training_failed', failureReason: reason })!)
  const questions = QUESTION_REASONS.map((reason) => failedWhy({ failureCode: 'question_refused', failureReason: reason })!)
  const all = [...codes, ...reasons, ...questions]
  assert.equal(new Set(all).size, FAILURE_CODES.length + OLDER_CODES.length + ENGINE_REASONS.length + QUESTION_REASONS.length)
  for (const text of all) {
    assert.notEqual(text, REASON_NOT_RECORDED)
    READS(text)
  }
  // And the table holds no word for a code that is in neither list.
  assert.deepEqual(Object.keys(WHY).sort(), [...FAILURE_CODES, ...OLDER_CODES, ...ENGINE_REASONS, ...QUESTION_REASONS, 'no_outcomes_yet'].sort())
  // The same words wherever a reason is read: a period, a run, a variant or a hold-out.
  assert.deepEqual(ENGINE_REASONS.map(periodReasonText), reasons)
})

test('the words claim no more than the code does', () => {
  // The check also fails when it could not look at an input: that is not a proof that one saw the future.
  assert.equal(periodReasonText('look_ahead_check_failed'), 'The check that no input uses information from the future did not pass.')
  // Memory, disk or database room: the code does not say which.
  assert.equal(periodReasonText('machine_ran_out'), 'The server ran out of room before the work was done. This is a limit of the server, not a mistake in the run.')
  // A signal test's own step carries this code and trains no model.
  assert.doesNotMatch(failedWhy({ failureCode: 'training_failed' })!, /model|train/i)
  // The search also ends here when it tried every setting and none got a score.
  assert.equal(periodReasonText('settings_search_failed'), 'No settings could be scored on the learning days.')
  // It words a whole run as well as one period.
  assert.doesNotMatch(periodReasonText('model_fit_failed'), /this period/)
})

test('a code this site does not know reads as not recorded, never as the code', () => {
  for (const code of NOT_CODES) {
    assert.equal(periodReasonText(code), REASON_NOT_RECORDED, String(code))
    assert.equal(failedWhy({ failureCode: code } as FailureCodes), REASON_NOT_RECORDED, String(code))
  }
  // Codes that read the same are one line, and the lines stay the most common first.
  assert.deepEqual(leftOutLines({ version: 1, planned: 9, scored: 2, leftOut: 7, reasons: [{ reason: 'no_test_days', count: 3 }, { reason: 'unknown', count: 2 }, { reason: 'a_newer_reason', count: 2 }] }), [
    { text: REASON_NOT_RECORDED, count: 4 }, { text: 'No test day was left to score.', count: 3 },
  ])
})

const FOLD = { fold_index: 0, train_start: '2024-01-02', train_end: '2024-12-20', test_start: '2025-01-02', test_end: '2025-01-31', status: 'skipped', train_rows: null, test_rows: null }
const PREDICTION = (fold: Record<string, unknown>) => ({ version: 1, folds: [{ ...fold, base_rate_in_sample: null, base_rate_out_of_sample: null, metrics: [] }], importance_ranges: null, importance_folds: null, reliability: null })

test('a period says why it has no score; the reason is read alone', () => {
  const read = (patch: Record<string, unknown>) => {
    const d = detail({ folds: [{ ...FOLD, ...patch }], prediction: PREDICTION({ ...FOLD, ...patch }), unavailable: { 'prediction.importance_ranges': 'bundle_v1', 'prediction.reliability': 'bundle_v1' } })
    assert.ok(d.folds && d.prediction?.folds, 'the period keeps its row')
    assert.equal(d.folds[0].reason, d.prediction.folds[0].reason)
    return d.folds[0]
  }
  assert.deepEqual(periodNotScored(read({ reason: 'no_learning_days' })), { word: 'Not scored', detail: 'No learning day was left to use.' })
  assert.equal(periodNotScored(read({ reason: 'a_newer_reason' }))?.detail, REASON_NOT_RECORDED)
  // Malformed, null and absent (an older backend) still say the period was not scored.
  for (const patch of [{ reason: { code: 'x' } }, { reason: 4 }, { reason: null }, {}]) assert.deepEqual(periodNotScored(read(patch)), { word: 'Not scored', detail: REASON_NOT_RECORDED })
  // A scored period is not left out, whatever comes with it; one without outcomes yet says so.
  assert.equal(periodNotScored(read({ status: 'completed', reason: null })), null)
  assert.equal(periodNotScored(read({ status: 'completed' })), null)
  assert.equal(periodNotScored(read({ status: 'completed', test_rows: 0, reason: 'no_outcomes_yet' }))?.word, 'Not calculated')
})

test('the status decides: a period that failed after it was scored keeps no number of its own', () => {
  const scored = { base_rate_in_sample: 0.54, base_rate_out_of_sample: 0.51, metrics: [{ metric_name: 'roc_auc', in_sample: 0.61, out_of_sample: 0.52, gap: 0.09 }] }
  const reliability = { base_rate: 0.52, count: 10, skipped_rows: 0, folds: 2, bins: [] }
  const folds = [
    { ...FOLD, status: 'completed', train_rows: 900, test_rows: 60, reason: null, ...scored },
    { ...FOLD, fold_index: 1, status: 'failed', train_rows: 960, test_rows: 60, reason: 'step_after_learning_failed', ...scored },
    { ...FOLD, fold_index: 2, status: 'completed', train_rows: 1020, test_rows: 0, reason: 'no_outcomes_yet', ...scored, base_rate_out_of_sample: null },
  ]
  const d = detail({ prediction: { version: 1, folds, importance_ranges: null, importance_folds: null, reliability }, unavailable: { 'prediction.importance_ranges': 'no_importance' } })
  const view = baseRateView(d)
  assert.ok(view.kind === 'value')
  assert.deepEqual(view.folds.map((f) => f.value), [0.51, null, null])
  assert.deepEqual(view.folds.map((f) => f.missing?.detail ?? null), [null, 'A step after the learning failed.', 'No outcome has happened yet on its test days.'])
})

test('a failed run says why it failed, or that it is not recorded; without a code or a reason it says nothing', () => {
  const base = { stage: 'Model', message: 'No complete result was stored.', refunded: true }
  const why = (served: Record<string, unknown>) => failedWhy(readRun({ failure: { ...base, ...served } } as unknown as Run).failure!)
  assert.equal(why({}), null)
  // The training's own reason, then where it stopped.
  assert.equal(why({ code: 'training_failed', reason: 'outcome_seen_once', unavailable: {} }), periodReasonText('outcome_seen_once'))
  assert.equal(why({ code: 'timeout', reason: null, unavailable: { reason: 'not_a_training_failure' } }), 'The time limit was reached before the work was done.')
  // A training without a reason says so too; a signal test trains no model and reads the same way.
  for (const reason of ['not_recorded', 'no_model_trained']) assert.equal(why({ code: 'training_failed', reason: null, unavailable: { reason } }), 'It failed during its main calculation. The reason was not recorded.', reason)
  assert.equal(why({ code: 'training_failed', reason: null, unavailable: { reason: 'results_expired' } }), 'It failed during its main calculation. Its details were removed after the retention period.')
  // Where it stopped is kept after the results are gone.
  assert.equal(why({ code: 'timeout', reason: null, unavailable: { reason: 'results_expired' } }), 'The time limit was reached before the work was done.')
  // Once they are deleted, the code goes with them (`stored_failure` reads the same row): it was recorded, so the page does not say it was not.
  assert.equal(why({ code: null, reason: null, unavailable: { reason: 'results_expired' } }), 'Its details were removed after the retention period.')
  // An older worker reported no code.
  assert.equal(why({ code: null, reason: null, unavailable: { reason: 'not_a_training_failure' } }), REASON_NOT_RECORDED)
  // Every malformed shape is read where the run enters the site.
  for (const served of [{ reason: 3 }, { reason: 'a_newer_reason' }, { reason: null }, { reason: null, unavailable: 'x' }, { code: ['timeout'] }, { code: 'toString', reason: null, unavailable: { reason: 'toString' } }]) {
    assert.equal(why(served), REASON_NOT_RECORDED, JSON.stringify(served))
  }
})

test('what stopped a run has one name in the site, whichever of the two the platform sends', () => {
  const run = (failure: unknown) => readRun({ id: 'r', state: 'failed', failure } as unknown as Run)
  const base = { stage: 'Model', message: 'No complete result was stored.', refunded: true }
  const read = { ...base, failureCode: 'training_failed', failureReason: null, unavailable: { failureReason: 'not_recorded' } }
  // `GET /runs/{id}` names them apart from every other answer; the page sees one.
  assert.deepEqual(run({ ...base, code: 'training_failed', reason: null, unavailable: { reason: 'not_recorded' } }), { id: 'r', state: 'failed', failure: read })
  assert.deepEqual(run(camelizeKeys({ ...base, failure_code: 'training_failed', failure_reason: null, unavailable: { failure_reason: 'not_recorded' } })).failure, read)
  assert.deepEqual(run({ ...base, code: 'timeout', reason: 'outcome_seen_once', unavailable: {} }).failure, { ...base, failureCode: 'timeout', failureReason: 'outcome_seen_once', unavailable: {} })
  // An older backend sends neither, and a run that did not fail has nothing to read.
  assert.deepEqual(run(base).failure, base)
  assert.equal(run(null).failure, null)
  // Read again, it is the same: the browser gets what the server read.
  assert.deepEqual(run(read).failure, read)
})

test('failed variants: each says why, the reason is optional, a stage may be null, and a malformed reason keeps the variant', () => {
  const read = (patch: Record<string, unknown>) => results({ failed_variants: [{ variant_id: 'v002', failure_code: 'training_failed', failure_stage: 'training', ...patch }] }).failedVariants![0]
  assert.deepEqual(read({}), { variantId: 'v002', failureCode: 'training_failed', failureStage: 'training' })
  // An older backend sends the code alone.
  assert.equal(variantFailedWhy(read({})), 'It failed during its main calculation.')
  assert.equal(read({ failure_stage: null }).failureStage, null)
  assert.equal(variantFailedWhy(read({ failure_reason: 'no_usable_inputs', unavailable: {} })), 'No input was left to learn from.')
  assert.equal(variantFailedWhy(read({ failure_reason: null, unavailable: { failure_reason: 'not_recorded' } })), 'It failed during its main calculation. The reason was not recorded.')
  assert.equal(variantFailedWhy(read({ failure_reason: ['x'] })), 'It failed during its main calculation. The reason was not recorded.')
  assert.equal(variantFailedWhy(read({ failure_code: 'backtest_failed', failure_reason: null, unavailable: { failure_reason: 'not_a_training_failure' } })), 'The simulation could not be completed.')
  assert.equal(variantFailedWhy(read({ failure_code: 'a_newer_code' })), REASON_NOT_RECORDED)
  assert.throws(() => read({ failure_stage: 4 }), ModelLabError)
})

/* ---------- the variants without hold-out numbers ---------- */

const ROW = { variant_id: 'v001', failure_code: 'timeout', failure_stage: 'ml_run', failure_reason: null, unavailable: { failure_reason: 'not_a_training_failure' } }
const OLD_ROW = { variant_id: 'v001', failure_code: null, failure_stage: null, failure_reason: null, unavailable: { failure_reason: 'not_recorded' } }
const SEALED = { status: 'sealed', reason: 'not_opened', applied: true, months: 12, from: '2025-12-01', to: '2026-11-30', seen_before: false, opened: null, results: null }
const BAD_ROWS: readonly unknown[] = [
  null, 'v001', { ...ROW, variant_id: null }, { ...ROW, failure_code: 4 }, { ...ROW, failure_code: undefined }, { ...ROW, failure_stage: undefined }, { ...ROW, failure_reason: ['x'] },
  { ...ROW, unavailable: undefined }, { ...ROW, unavailable: { failure_reason: 3 } },
  // A null reason always says why it is null.
  { ...ROW, unavailable: {} },
]

test('the hold-out names each variant without numbers: absent from an older backend, strict where it is served', () => {
  const read = (patch: Record<string, unknown>) => [parseHoldOut(camelizeKeys({ ...SEALED, ...patch })), results({ hold_out: { ...SEALED, ...patch } }).holdOut]
  for (const old of read({})) {
    assert.equal('notScored' in old, false)
    assert.equal(noNumbersWhy(old, 'v001'), null)
  }
  for (const all of read({ not_scored: [] })) assert.equal(noNumbersWhy(all, 'v001'), null)
  for (const one of read({ not_scored: [ROW] })) {
    assert.equal(noNumbersWhy(one, 'v001'), 'The time limit was reached before the work was done.')
    // Only the variant it names: another one still has its numbers to open.
    assert.equal(noNumbersWhy(one, 'v002'), null)
  }
  for (const both of read({ not_scored: [OLD_ROW, { ...ROW, variant_id: 'v002', failure_code: 'training_failed', failure_reason: 'machine_ran_out', unavailable: {} }] })) {
    assert.equal(noNumbersWhy(both, 'v001'), REASON_NOT_RECORDED)
    assert.equal(noNumbersWhy(both, 'v002'), periodReasonText('machine_ran_out'))
  }
  for (const not_scored of [null, {}, 'none', ...BAD_ROWS.map((row) => [ROW, row])]) {
    assert.throws(() => parseHoldOut(camelizeKeys({ ...SEALED, not_scored })), ModelLabError, JSON.stringify(not_scored))
    assert.throws(() => results({ hold_out: { ...SEALED, not_scored } }), ModelLabError, JSON.stringify(not_scored))
  }
})

test('a refused opening says why the variant has no numbers, where the backend says it', () => {
  const refusal = (patch: Record<string, unknown>) => holdOutRefusal({ reason: 'holdout_results_missing', opened: null, ...patch })
  const text = (patch: Record<string, unknown>) => {
    const outcome = refusal(patch)
    assert.ok(outcome?.outcome === 'refused')
    return holdOutRefusedText(outcome)
  }
  assert.deepEqual(refusal({}), { outcome: 'refused', reason: 'holdout_results_missing', opened: null })
  assert.equal(text({}), 'There are no hold-out numbers to open.')
  assert.equal(text({ not_scored: null }), 'There are no hold-out numbers to open.')
  assert.equal(text({ not_scored: ROW }), 'There are no hold-out numbers to open. The time limit was reached before the work was done.')
  assert.equal(text({ not_scored: OLD_ROW }), 'There are no hold-out numbers to open. The reason was not recorded.')
  assert.equal(text({ reason: 'holdout_already_opened', opened: OPENED.opened, not_scored: null }), 'It was already opened for these stocks, rule and dates. Opened Dec 4, 2026.')
  // A row that does not fit is not a refusal this page can word: the opening reads as failed.
  for (const row of BAD_ROWS.slice(1)) assert.equal(refusal({ not_scored: row }), null, JSON.stringify(row))
})

test('the run index carries the reason of a failed run, or none from an older backend', () => {
  const row = (patch: Record<string, unknown>) => parseRunIndex({
    job: 'beat', counts: { total: 1, by_job: { beat: 1 } }, next_cursor: null,
    items: [{
      test_id: 't', run_id: 'r', thesis_id: 'a', thesis_title: 'A', statement: 'A', job: 'beat', universe: { kind: 'one', count: 1 }, at: '2026-12-03T10:00:00Z', finished_at: null, status: 'failed', failure_code: 'training_failed',
      variants: 1, kept: false, cost: 1, numbers: { return_after_costs: null, benchmark_return: null, worst_fall: null, unavailable: { return_after_costs: 'not_completed', benchmark_return: 'not_completed', worst_fall: 'not_completed' } },
      unavailable: {}, ...patch,
    }],
  }).items[0]
  assert.equal('failureReason' in row({}), false)
  assert.equal(row({ failure_reason: 'model_fit_failed' }).failureReason, 'model_fit_failed')
  const none = row({ failure_reason: null, unavailable: { failure_reason: 'not_recorded' } })
  assert.equal(none.failureReason, null)
  assert.equal(none.unavailable.failureReason, 'not_recorded')
  assert.equal(row({ failure_reason: 12 }).failureReason, null)
  // In the place of its number: why the run failed, whatever the number's own reason. Any other run keeps the number's reason.
  assert.deepEqual(runMissing(row({}), 'not_completed'), { word: 'Failed', detail: 'It failed during its main calculation.' })
  assert.deepEqual(runMissing(row({ failure_code: 'timeout', failure_reason: null, unavailable: { failure_reason: 'not_a_training_failure' } }), 'test_is_a_set'), { word: 'Failed', detail: 'The time limit was reached before the work was done.' })
  assert.equal(runMissing(row({ failure_code: null }), 'not_completed').detail, REASON_NOT_RECORDED)
  // Any other run without a result: never that it failed, and never "not finished yet" of one that is over.
  assert.deepEqual(runMissing(row({ status: 'cancelled', failure_code: null }), 'not_completed'), { word: 'Not finished', detail: 'This run has no complete result.' })
})

test('the period counts an older backend leaves among the sealed numbers are not shown as metrics', () => {
  const results = hold({ metrics: { sharpe: 0.8, total_return: 0.1, test_periods_planned: 3, test_periods_left_out: 1, left_out_outcome_seen_once: 1 } })
  assert.deepEqual(sealedMetricRows(results).map((r) => r.key), ['totalReturn', 'sharpe'])
  assert.deepEqual(sealedMetricRows({ ...results, metrics: { test_periods_planned: 3, left_out_unknown: 1, sharpe: 1 } }).map((r) => r.key), ['sharpe'])
  assert.equal(periodsView(results), null)
})

/* ---------- the fixtures play the contract ---------- */

const SINGLE = fixtureId('test:one-2')
const SET = fixtureId('results:set-1')
const make = (patch: Partial<FixtureState>) => {
  resetFixtureWorld()
  return new FixtureSource({ ...DEFAULT_FIXTURE_STATE, plan: 'internal', detail: 'v2', ...patch })
}

test('fixtures: the count adds up the same periods the list shows, and the reader takes it', async () => {
  const source = make({ periods: 'left-out' })
  const v = (await source.getTestResults(SINGLE)).variants[0]
  const d = parseVariantDetail(await source.getVariantDetail(SINGLE, v.id))
  assert.deepEqual(readTestPeriods(v.testPeriods), v.testPeriods)
  assert.deepEqual(d.testPeriods, v.testPeriods)
  assert.equal(d.folds?.length, v.testPeriods?.planned)
  assert.equal(d.folds?.filter((f) => f.status !== 'completed').length, v.testPeriods?.leftOut)
  assert.ok(v.testPeriods!.leftOut > 0)
  // The base-rate marks of a left-out period say its own reason.
  const rows = baseRateView(d)
  const left = d.folds!.findIndex((f: DetailFold) => f.status !== 'completed')
  assert.ok(JSON.stringify(rows).includes(periodReasonText(d.folds![left].reason)))
  const old = (await make({}).getTestResults(SINGLE)).variants[0]
  assert.equal('testPeriods' in old, false)
  const missing = (await make({ periods: 'missing' }).getTestResults(SINGLE)).variants[0]
  assert.equal(periodsView(missing)?.kind, 'missing')
})

test('the empty cell of a set names the failure only when every failed variant gives the same reason', async () => {
  const grid = async (periods: FixtureState['periods']) => {
    const r = await make({ set: 'partial', periods }).getTestResults(SET)
    return { r, cells: settingGrid(r)!.cells.flat().filter((c) => c.failed) }
  }
  const named = await grid('left-out')
  for (const cell of named.cells) assert.equal(cell.why, 'One outcome never happened on the learning days.')
  // An older backend, and a variant that failed after its training: where it stopped.
  for (const periods of ['absent', 'all'] as const) {
    const plain = await grid(periods)
    assert.equal(plain.cells.length, named.cells.length)
    for (const cell of plain.cells) assert.equal(cell.why, 'The simulation could not be completed.')
  }
  // Two failed variants with two reasons: neither is put in a cell that could be the other's.
  const { r } = named
  const [first, ...rest] = r.variants
  const two = settingGrid({ ...r, variants: rest, failedVariants: [...r.failedVariants!, { variantId: first.id, failureCode: 'timeout', failureStage: null }] })!.cells.flat().filter((c) => c.failed)
  assert.deepEqual(two.map((c) => c.why), [null, null])
})

test('fixtures: a hold-out without numbers names its variant, and its opening is refused with the reason', async () => {
  const source = make({ holdout: 'missing' })
  const single = await source.getTestResults(SINGLE)
  const [only] = single.variants
  assert.equal(noNumbersWhy(single.holdOut, only.id), 'The time limit was reached before the work was done.')
  const refused = await source.openHoldOut(SINGLE, only.id)
  assert.ok(refused.outcome === 'refused')
  assert.equal(holdOutRefusedText(refused), 'There are no hold-out numbers to open. The time limit was reached before the work was done.')
  const three = await source.getTestResults(fixtureId('results:set-three'))
  assert.deepEqual(three.variants.map((v) => noNumbersWhy(three.holdOut, v.id)), [periodReasonText('machine_ran_out'), null, null])
  // The older backend of the other scenarios says nothing.
  assert.equal('notScored' in (await make({ holdout: 'kept' }).getTestResults(SINGLE)).holdOut, false)
})
