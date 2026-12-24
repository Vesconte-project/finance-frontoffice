import assert from 'node:assert/strict'
import test from 'node:test'
import { camelizeKeys } from '../lib/model-lab/case'
import { ModelLabError, type DetailFold, type TestPeriods } from '../lib/model-lab/contract'
import { fixtureId } from '../lib/model-lab/fixtures/random'
import { DEFAULT_FIXTURE_STATE, FixtureSource, resetFixtureWorld, type FixtureState } from '../lib/model-lab/fixtures/source'
import { parseHoldOut, parseTestResults, parseVariantDetail, reasonText } from '../lib/model-lab/results'
import { sealedMetricRows } from '../lib/model-lab/holdout'
import { baseRateView, periodsView, settingGrid } from '../lib/model-lab/results-view'
import { parseRunIndex } from '../lib/model-lab/run-index'
import { REASON_NOT_RECORDED, failedWhy, leftOutLines, periodCountText, periodNotScored, periodReasonText, readTestPeriods, runFailedWhy, variantFailedWhy } from '../lib/model-lab/test-periods'

/*
 * ENG-1570: the count of a run's test periods and why some were left out, in the snake_case
 * finance-backend sends (`app/model_lab_periods.py`). Every field is optional on the wire: absent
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

test('every reason of the closed list has its own words; a code this site does not know reads as not recorded', () => {
  const closed = ['no_learning_days', 'no_test_days', 'outcome_missing_in_learning', 'outcome_seen_once', 'no_usable_inputs', 'settings_search_failed', 'model_fit_failed', 'step_after_learning_failed']
  assert.equal(new Set(closed.map(periodReasonText)).size, closed.length)
  for (const code of closed) assert.notEqual(periodReasonText(code), REASON_NOT_RECORDED, code)
  for (const code of ['not_recorded', 'unknown', 'a_newer_reason', 'toString', null, undefined, 7]) assert.equal(periodReasonText(code), REASON_NOT_RECORDED, String(code))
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

test('a failed run says why its training stopped, or why that is not known; an older backend says nothing', () => {
  const base = { stage: 'Training', message: 'No complete result was stored.', refunded: true }
  assert.equal(runFailedWhy(null), null)
  assert.equal(runFailedWhy(base), null)
  assert.deepEqual(runFailedWhy({ ...base, reason: 'outcome_seen_once', unavailable: {} }), { text: periodReasonText('outcome_seen_once'), missing: null })
  assert.equal(runFailedWhy({ ...base, reason: null, unavailable: { reason: 'not_recorded' } })?.missing?.detail, REASON_NOT_RECORDED)
  assert.equal(runFailedWhy({ ...base, reason: null, unavailable: { reason: 'results_expired' } })?.missing?.word, 'Not reported')
  // It did not stop in a training, or it trains no model: nothing is missing, so nothing is said.
  for (const reason of ['not_a_training_failure', 'no_model_trained']) assert.equal(runFailedWhy({ ...base, reason: null, unavailable: { reason } }), null, reason)
  // `Run` reaches the page as served, so every malformed shape is read here.
  for (const served of [{ reason: 3 }, { reason: 'a_newer_reason' }, { reason: null }, { reason: null, unavailable: 'x' }, { reason: null, unavailable: { reason: 'toString' } }]) {
    assert.equal(runFailedWhy({ ...base, ...served } as never)?.missing?.word, 'Not recorded', JSON.stringify(served))
  }
  assert.equal(failedWhy(undefined, 'not_recorded'), null)
})

test('failed variants: the reason is optional, a stage may be null, and a malformed reason keeps the variant', () => {
  const read = (patch: Record<string, unknown>) => results({ failed_variants: [{ variant_id: 'v002', failure_code: 'training_failed', failure_stage: 'training', ...patch }] }).failedVariants![0]
  assert.deepEqual(read({}), { variantId: 'v002', failureCode: 'training_failed', failureStage: 'training' })
  assert.equal(variantFailedWhy(read({})), null)
  assert.equal(read({ failure_stage: null }).failureStage, null)
  assert.equal(variantFailedWhy(read({ failure_reason: 'no_usable_inputs', unavailable: {} }))?.text, 'No input was left to learn from.')
  assert.equal(variantFailedWhy(read({ failure_reason: null, unavailable: { failure_reason: 'not_recorded' } }))?.missing?.word, 'Not recorded')
  assert.equal(variantFailedWhy(read({ failure_reason: ['x'] }))?.missing?.word, 'Not recorded')
  assert.equal(variantFailedWhy(read({ failure_code: 'backtest_failed', failure_reason: null, unavailable: { failure_reason: 'not_a_training_failure' } })), null)
  assert.throws(() => read({ failure_stage: 4 }), ModelLabError)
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
  // An older backend, and a variant that failed after its training: no reason of a period to name.
  for (const periods of ['absent', 'all'] as const) {
    const plain = await grid(periods)
    assert.equal(plain.cells.length, named.cells.length)
    for (const cell of plain.cells) assert.equal(cell.why, null)
  }
})
