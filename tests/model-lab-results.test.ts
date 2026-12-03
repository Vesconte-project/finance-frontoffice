import assert from 'node:assert/strict'
import test, { beforeEach } from 'node:test'
import { camelizeKeys, snakeizeKeys } from '../lib/model-lab/case'
import { ModelLabError, errorFromResultsStatus, errorFromStatus, statusFromError, type TestResults } from '../lib/model-lab/contract'
import { DEFAULT_FIXTURE_STATE, FixtureSource, resetFixtureWorld } from '../lib/model-lab/fixtures/source'
import { resultsId } from '../lib/model-lab/fixtures/sets'
import { specId } from '../lib/model-lab/fixtures/theses'
import { chartGroups, noBenchmarkAtAll, parseTestResults, parseVariantDetail, reasonText, reasonWord } from '../lib/model-lab/results'
import { foldTable, importanceRanges } from '../lib/model-lab/fixtures/detail'
import { guardThreshold, guardValue } from '../lib/model-lab/guards'

/*
 * The shapes below follow finance-backend `GET /v1/model-lab/tests/{id}/results`
 * (PR #121, head 30786d4), in the snake_case it sends. Numbers are synthetic.
 */

const NOT_BUILT = { status: 'not_available', reason: 'not_built' }

function variant(patch: Record<string, unknown> = {}) {
  return {
    id: 'v001', values: { conf: 60 }, excess_points: 7.5, net_return: 10, sharpe: 1.2, hit_rate: 0.5,
    series: [1.01, 1.1], dates: null, benchmark_series: null, benchmark_symbol: 'SPY',
    benchmark_days_missing: 0, benchmark_days_total: 2, unavailable: {}, ...patch,
  }
}

function payload(patch: Record<string, unknown> = {}) {
  return {
    id: 't', thesis_id: 'th', statement: 'A thesis', status: 'completed',
    dimensions: [{ id: 'conf', label: 'How sure before acting', values: [55, 60], labels: ['55%', '60%'] }],
    variants: [variant()], dates: ['2026-01-02', '2026-01-05'], benchmark_series: [1.005, 1.025], unavailable: {},
    receipt: { total: 2, naive_total: 4, findings: [] },
    hold_out: { ...NOT_BUILT, applied: false }, grids: NOT_BUILT, ...patch,
  }
}

const parse = (body: unknown) => parseTestResults(camelizeKeys(body))

function refused(body: unknown) {
  assert.throws(() => parse(body), (error: unknown) => error instanceof ModelLabError && error.code === 'upstream')
}

beforeEach(() => resetFixtureWorld())

test('the platform answer is read with its units and without changing a number', () => {
  const results = parse(payload())
  assert.equal(results.thesisId, 'th')
  assert.equal(results.variants[0].excessPoints, 7.5)
  assert.equal(results.variants[0].benchmarkSymbol, 'SPY')
  assert.deepEqual(results.benchmarkSeries, [1.005, 1.025])
  assert.deepEqual(results.holdOut, { status: 'not_available', reason: 'not_built', applied: false })
  assert.equal(results.grids.status, 'not_available')
})

test('missing numbers stay null, with the reason under the same field name', () => {
  const results = parse(payload({
    benchmark_series: null,
    unavailable: { benchmark_series: 'benchmark_incomplete' },
    variants: [variant({
      excess_points: null, net_return: null, sharpe: null, hit_rate: null, benchmark_symbol: null,
      unavailable: { excess_points: 'benchmark_is_cash', net_return: 'not_recorded', sharpe: 'not_recorded', hit_rate: 'no_active_positions', benchmark_series: 'benchmark_is_cash' },
    })],
  }))
  const [only] = results.variants
  assert.deepEqual([only.excessPoints, only.netReturn, only.sharpe, only.hitRate], [null, null, null, null])
  assert.equal(only.unavailable.hitRate, 'no_active_positions')
  assert.equal(only.unavailable.excessPoints, 'benchmark_is_cash')
  assert.equal(results.unavailable.benchmarkSeries, 'benchmark_incomplete')
})

test('an expired test has no variants, and a purged one no receipt', () => {
  const expired = { status: 'expired', variants: [], dates: null, benchmark_series: null }
  assert.equal(parse(payload(expired)).status, 'expired')
  const purged = parse(payload({ ...expired, receipt: null, unavailable: { receipt: 'test_purged' } }))
  assert.equal(purged.receipt, null)
  assert.equal(purged.unavailable.receipt, 'test_purged')
})

test('an answer that does not fit the contract is refused instead of drawn', () => {
  refused(null)
  refused(payload({ status: 'running' }))
  refused(payload({ variants: [] }))
  refused(payload({ status: 'expired' }))
  refused(payload({ hold_out: undefined }))
  refused(payload({ grids: null }))
  refused(payload({ unavailable: undefined }))
  // An absent number is not the same as null.
  refused(payload({ variants: [variant({ sharpe: undefined })] }))
  refused(payload({ variants: [variant({ net_return: '10' })] }))
  refused(payload({ variants: [variant({ benchmark_days_missing: undefined })] }))
  refused(payload({ variants: [variant({ benchmark_days_total: 1.5 })] }))
  // Lines that do not match their dates cannot be placed in time.
  refused(payload({ variants: [variant({ series: [1] })] }))
  refused(payload({ dates: null, benchmark_series: null }))
  refused(payload({ benchmark_series: [1] }))
})

test('variants over different periods are drawn apart, each against its own benchmark', () => {
  const results = parse(payload({
    dates: null, benchmark_series: null,
    unavailable: { dates: 'variants_use_different_periods', benchmark_series: 'variants_use_different_benchmarks_or_periods' },
    variants: [
      variant({ dates: ['2026-01-02', '2026-01-05'], benchmark_series: [1, 1.1] }),
      variant({ id: 'v002', dates: ['2026-02-02', '2026-02-03'], benchmark_series: [1, 1.2] }),
      variant({ id: 'v003', dates: ['2026-01-02', '2026-01-05'], benchmark_series: [1, 1.3], benchmark_symbol: 'QQQ' }),
      variant({ id: 'v004', series: null, dates: null, benchmark_symbol: null, unavailable: { series: 'daily_series_not_exported' } }),
    ],
  }))
  const groups = chartGroups(results, results.variants, (v) => v.id)
  assert.deepEqual(groups.map((g) => g.variants.map((line) => line.variantId)), [['v001', 'v003'], ['v002']])
  assert.deepEqual(groups[0].benchmarks.map((line) => line.name), ['Benchmark (SPY)', 'Benchmark (QQQ)'])
  assert.deepEqual(groups[1].benchmarks[0].series, [1, 1.2])
})

test('variants on a shared axis share one chart and one benchmark line', () => {
  const results = parse(payload({ variants: [variant(), variant({ id: 'v002' })] }))
  const groups = chartGroups(results, results.variants, (v) => v.id)
  assert.equal(groups.length, 1)
  assert.equal(groups[0].variants.length, 2)
  assert.deepEqual(groups[0].benchmarks.map((line) => line.series), [[1.005, 1.025]])
})

test('a result with no benchmark series anywhere says why and keeps its points against it', () => {
  const missing = { benchmark_series: null, unavailable: { benchmark_series: 'benchmark_series_invalid' } }
  const results = parse(payload({
    benchmark_series: null,
    unavailable: { benchmark_series: 'benchmark_incomplete' },
    variants: [variant(missing), variant({ ...missing, id: 'v002' })],
  }))
  assert.equal(noBenchmarkAtAll(results), reasonText('benchmark_series_invalid'))
  assert.equal(results.variants[0].excessPoints, 7.5)
  assert.deepEqual(chartGroups(results, results.variants, (v) => v.id)[0].benchmarks, [])
  assert.equal(noBenchmarkAtAll(parse(payload())), null)
})

test('every reason code of the platform has words, and an unknown code is not printed', () => {
  // The reason table of finance-backend docs/model-lab-api.md at the head above.
  const codes = [
    'benchmark_is_cash', 'benchmark_completeness_unknown', 'benchmark_days_missing', 'benchmark_series_invalid',
    'undefined_no_volatility', 'no_activity', 'benchmark_incomplete', 'daily_series_incomplete', 'variants_use_different_periods',
    'variants_use_different_benchmarks_or_periods', 'daily_series_not_exported', 'daily_series_invalid', 'no_active_positions',
    'symbol_summary_invalid', 'test_purged', 'not_recorded', 'not_built',
  ]
  const unknown = reasonText(undefined)
  for (const code of codes) assert.notEqual(reasonText(code), unknown, code)
  assert.equal(reasonText('something_new'), unknown)
})

test('missing benchmark days are said with their count', () => {
  const days = { benchmarkDaysMissing: 3, benchmarkDaysTotal: 250 }
  assert.match(reasonText('benchmark_days_missing', days), /no price on 3 of 250 days/)
  assert.equal(reasonText('benchmark_days_missing', { benchmarkDaysMissing: null, benchmarkDaysTotal: null }), reasonText('benchmark_days_missing'))
  assert.equal(reasonText('not_recorded', days), reasonText('not_recorded'))

  const gone = (id: string, missing: number) => variant({
    id, excess_points: null, benchmark_days_missing: missing, benchmark_days_total: 250,
    unavailable: { benchmark_series: 'benchmark_days_missing', excess_points: 'benchmark_days_missing' },
  })
  const none = (...variants: unknown[]) => noBenchmarkAtAll(parse(payload({ benchmark_series: null, unavailable: { benchmark_series: 'benchmark_incomplete' }, variants })))
  assert.match(none(gone('v001', 3), gone('v002', 3))!, /3 of 250 days/)
  assert.equal(none(gone('v001', 3), gone('v002', 4)), reasonText('benchmark_days_missing'))
})

test('a 500 on results is permanent, while a 503 and other failures can be tried again', () => {
  assert.equal(errorFromResultsStatus(500).code, 'failed-verification')
  assert.equal(statusFromError(errorFromResultsStatus(500)), 500)
  assert.equal(errorFromResultsStatus(503, 7).code, 'unavailable')
  assert.equal(errorFromResultsStatus(503, 7).retryAfter, 7)
  assert.equal(errorFromResultsStatus(502).code, 'upstream')
  assert.equal(errorFromResultsStatus(409).code, 'conflict')
  // Elsewhere a 500 stays the general failure.
  assert.equal(errorFromStatus(500).code, 'upstream')
})

test('the fixtures cover the real cases and satisfy the same check as the platform', async () => {
  const source = new FixtureSource(DEFAULT_FIXTURE_STATE)
  const read = async (key: string): Promise<TestResults> => parseTestResults(await source.getTestResults(resultsId(key)))

  const full = await read('set-1')
  assert.equal(full.holdOut.applied, false)
  assert.ok(full.variants.every((v) => v.excessPoints !== null && v.dates === null))

  const gaps = await read('set-gaps')
  assert.equal(gaps.dates, null)
  assert.equal(gaps.benchmarkSeries, null)
  for (const reason of ['benchmark_is_cash', 'daily_series_not_exported', 'not_recorded', 'no_active_positions', 'no_activity', 'undefined_no_volatility', 'benchmark_days_missing', 'symbol_summary_invalid'])
    assert.ok(gaps.variants.some((v) => Object.values(v.unavailable).includes(reason)), reason)
  assert.equal(chartGroups(gaps, gaps.variants, (v) => v.id).length, 2)

  const plain = await read('set-no-benchmark')
  assert.ok(plain.dates && noBenchmarkAtAll(plain))

  const unproven = await read('set-unproven')
  assert.ok(unproven.variants.every((v) => v.excessPoints === null && v.netReturn !== null))
  assert.equal(noBenchmarkAtAll(unproven), reasonText('benchmark_completeness_unknown'))

  await assert.rejects(source.getTestResults(resultsId('set-unverifiable')), (error: unknown) => error instanceof ModelLabError && error.code === 'failed-verification')

  const expired = await read('set-expired')
  assert.equal(expired.status, 'expired')
  assert.equal(expired.receipt, null)

  const listed = (await source.getThesis(specId('quiet'))).tests
  assert.ok(listed.some((t) => t.status === 'expired' && t.cost === null))
})

/*
 * The run envelope and guards v1 (finance-backend #145, merge baa569a), in the
 * snake_case `app/model_lab_envelope.py` sends. The guard row is the doc's own example.
 */
const SHA = 'a'.repeat(64)
const GUARD = { id: 'benchmark_priced_every_day', family: 'guard', state: 'holds', value: 0, threshold: 0, comparison: 'eq', scale: 'days', sample_size: 251, evidence: 'benchmark_observations', reason: null }
const NOT_EVALUATED = { id: 'traded_after_signal', family: 'guard', state: 'not_evaluated', value: null, threshold: 0, comparison: 'eq', scale: 'trades', sample_size: null, evidence: 'signal_to_execution_audit', reason: 'signal_execution_timestamps_not_exported' }
const VARIANT_ENVELOPE = {
  kind: 'strategy_backtest', layers: ['data', 'prediction', 'signal', 'portfolio'], panel_shape: 'basket',
  assumptions: { benchmark_symbol: 'SPY', benchmark_type: 'price', costs_enabled: true, transaction_cost_bps: 5, slippage_bps: 2, execution_mode: 'next_close', cash_rate: 0 },
  requested_period: { start: '2023-01-02', end: '2026-01-02' },
  effective_period: { start: '2023-02-01', end: '2026-01-02', trading_days: 731, entities: 12 },
  return_basis: 'price_return',
  receipt: {
    config_hash: SHA, definition_hash: SHA, execution_config_hash: null, dataset_sha256: SHA, dataset_cutoff: '2026-01-02',
    lifecycle_revision: SHA, engine_shas: { 'finance-ml-lab': 'b'.repeat(40), 'finance-strategy-lab': null, 'finance-backtest': 'c'.repeat(40) },
    backend_code_sha: 'd'.repeat(40), seed: 42,
  },
  unavailable: { 'receipt.execution_config_hash': 'not_recorded', 'receipt.engine_shas.finance-strategy-lab': 'not_reported' },
}
const TEST_ENVELOPE = { operator: 'single', ledger: { trial_index_in_thesis: 3, set_size: 1, thesis: { completed: 29, failed: 1 }, family: null }, unavailable: { 'ledger.family': 'family_ingredients_not_recorded' } }

test('the run envelope, ledger, receipt and guards are read as served', () => {
  const results = parse(payload({ envelope: TEST_ENVELOPE, variants: [variant({ envelope: VARIANT_ENVELOPE, checks: { version: 1, guards: [GUARD, NOT_EVALUATED] } })] }))
  assert.equal(results.envelope?.ledger.trialIndexInThesis, 3)
  assert.deepEqual(results.envelope?.ledger.thesis, { completed: 29, failed: 1 })
  assert.equal(results.envelope?.unavailable['ledger.family'], 'family_ingredients_not_recorded')
  const [only] = results.variants
  assert.equal(only.envelope?.effectivePeriod.tradingDays, 731)
  assert.equal(only.envelope?.assumptions.transactionCostBps, 5)
  // Engine names keep their hyphens; the reason paths are camelized like every key.
  assert.equal(only.envelope?.receipt?.engineShas?.['finance-ml-lab'], 'b'.repeat(40))
  assert.equal(only.envelope?.unavailable['receipt.engineShas.finance-strategy-lab'], 'not_reported')
  assert.equal(only.envelope?.unavailable['receipt.executionConfigHash'], 'not_recorded')
  assert.equal(only.checks?.guards[0].sampleSize, 251)
  assert.equal(only.checks?.guards[1].reason, 'signal_execution_timestamps_not_exported')
})

test('an older backend without the envelope, and another plan with null, both still read', () => {
  const older = parse(payload())
  assert.equal(older.envelope, undefined)
  assert.equal(older.variants[0].checks, undefined)
  const other = parse(payload({ envelope: null, unavailable: { envelope: 'internal_plan_required' }, variants: [variant({ envelope: null, checks: null, unavailable: { envelope: 'internal_plan_required', checks: 'internal_plan_required' } })] }))
  assert.equal(other.variants[0].checks, null)
  assert.equal(other.variants[0].unavailable.checks, 'internal_plan_required')
})

test('a guard or envelope that does not fit the contract is refused', () => {
  const withGuards = (guards: unknown[]) => payload({ variants: [variant({ checks: { version: 1, guards } })] })
  refused(withGuards([{ ...GUARD, id: 'made_up' }]))
  refused(withGuards([{ ...GUARD, state: 'partly' }]))
  // Not evaluated has a reason and no value; evaluated has a value and no reason.
  refused(withGuards([{ ...NOT_EVALUATED, value: 0 }]))
  refused(withGuards([{ ...GUARD, value: null }]))
  refused(payload({ variants: [variant({ checks: { version: 2, guards: [] } })] }))
  refused(payload({ variants: [variant({ envelope: { ...VARIANT_ENVELOPE, layers: ['data', 'magic'] } })] }))
  refused(payload({ variants: [variant({ envelope: { ...VARIANT_ENVELOPE, effective_period: { start: 'soon', end: null, trading_days: 1, entities: 1 } } })] }))
  refused(payload({ envelope: { ...TEST_ENVELOPE, ledger: { ...TEST_ENVELOPE.ledger, set_size: -1 } } }))
})

test('fixture runs carry the served envelope, and their guards read their own numbers', async () => {
  const source = new FixtureSource(DEFAULT_FIXTURE_STATE)
  const thesis = await source.getThesis(specId('quiet'))
  const single = thesis.tests.find((t) => t.kind === 'single')!
  const results = await source.getTestResults(single.id)
  // A fixture answer goes through the same check as the platform's.
  parseTestResults(results)
  const [only] = results.variants
  const byId = Object.fromEntries((only.checks?.guards ?? []).map((g) => [g.id, g]))
  assert.equal(Object.keys(byId).length, 6)
  assert.equal(byId.benchmark_priced_every_day.value, only.benchmarkDaysMissing)
  assert.equal(byId.benchmark_priced_every_day.sampleSize, only.benchmarkDaysTotal)
  assert.equal(byId.traded_after_signal.state, 'not_evaluated')
  assert.equal(only.envelope?.effectivePeriod.tradingDays, results.dates?.length)
  const asked = only.envelope!.requestedPeriod
  const used = only.envelope!.effectivePeriod
  assert.equal(byId.period_used_vs_asked.value, Number(asked.start !== used.start) + Number(asked.end !== used.end))
  // The trial index counts the thesis's runs, oldest first.
  assert.equal(results.envelope?.ledger.trialIndexInThesis, thesis.tests.length - thesis.tests.indexOf(single))
  const evidence = await source.getEvidence(specId('quiet'))
  assert.equal(evidence.snapshot?.datasetSha256, only.envelope?.receipt?.datasetSha256)
})

test('the period guard v2 reads in sessions and an unknown per-guard version is ignored', () => {
  const PERIOD = { id: 'period_used_vs_asked', family: 'guard', state: 'does_not_hold', value: 240, threshold: 252, comparison: 'eq', scale: 'sessions', sample_size: 252, evidence: 'short_common_history', reason: null, definition_version: 2 }
  const results = parse(payload({ envelope: TEST_ENVELOPE, variants: [variant({ envelope: VARIANT_ENVELOPE, checks: { version: 1, guards: [GUARD, PERIOD] } })] }))
  const period = results.variants[0].checks?.guards[1]
  assert.ok(period)
  assert.equal(guardValue(period), '240 of 252 sessions covered')
  assert.equal(guardThreshold(period), 'needs all')
})

/*
 * Intervals and the chance line v1 (finance-backend #148, merge 26c1ce6), in the
 * snake_case `app/model_lab_statistics.py` sends. Numbers are synthetic.
 */
const INTERVALS = {
  version: 1, method: 'stationary_block_bootstrap', seed: 259, resamples: 512, mean_block_length_days: 9,
  mean_block_length_rule: 'ceil_cube_root_trading_days',
  effective_n: { trading_days: 731, label_horizon_days: 10, independent_horizon_windows: 73, unavailable: {} },
  net_return: { point: 10, interval_90: [-2.1, 21.4], point_unavailable: null, interval_unavailable: null },
  excess_points: { point: null, interval_90: null, point_unavailable: 'benchmark_is_cash', interval_unavailable: 'benchmark_is_cash' },
  sharpe: { point: 1.2, interval_90: [0.1, 2.3], point_unavailable: null, interval_unavailable: null },
}
const SCOPE = { completed_trials: 27, trial_sharpe_observations: 27, trial_sharpe_variance: 0.12, expected_best_sharpe: 0.68, reason: null, deflated_sharpe_probability: null, probability_unavailable: 'no_kept_variant' }
const CHANCE = { version: 1, assumption: 'assuming independent trials', null_sharpe: 0, thesis: SCOPE, family: { ...SCOPE, completed_trials: 1, trial_sharpe_observations: 1, trial_sharpe_variance: null, expected_best_sharpe: 0, reason: 'one_trial_null' } }

test('intervals, effective n and the chance line are read as served', () => {
  const results = parse(payload({ chance_line: CHANCE, variants: [variant({ intervals: INTERVALS })] }))
  const iv = results.variants[0].intervals
  assert.deepEqual(iv?.netReturn.interval90, [-2.1, 21.4])
  assert.equal(iv?.effectiveN.independentHorizonWindows, 73)
  assert.equal(iv?.meanBlockLengthDays, 9)
  // A missing number keeps its reason, never a zero.
  assert.equal(iv?.excessPoints.point, null)
  assert.equal(iv?.excessPoints.pointUnavailable, 'benchmark_is_cash')
  assert.equal(results.chanceLine?.thesis.expectedBestSharpe, 0.68)
  assert.equal(results.chanceLine?.thesis.probabilityUnavailable, 'no_kept_variant')
  assert.equal(results.chanceLine?.family.reason, 'one_trial_null')
  assert.equal(reasonText('no_kept_variant'), 'No variant of this set has been kept.')
})

test('an older backend without intervals, and another plan with null, both still read', () => {
  const older = parse(payload())
  assert.equal(older.chanceLine, undefined)
  assert.equal(older.variants[0].intervals, undefined)
  const other = parse(payload({ chance_line: null, unavailable: { chance_line: 'internal_plan_required' }, variants: [variant({ intervals: null, unavailable: { intervals: 'internal_plan_required' } })] }))
  assert.equal(other.chanceLine, null)
  assert.equal(other.variants[0].unavailable.intervals, 'internal_plan_required')
})

test('intervals or a chance line that do not fit the contract are refused', () => {
  refused(payload({ variants: [variant({ intervals: { ...INTERVALS, version: 2 } })] }))
  refused(payload({ variants: [variant({ intervals: { ...INTERVALS, mean_block_length_rule: 'square_root' } })] }))
  refused(payload({ variants: [variant({ intervals: { ...INTERVALS, net_return: { ...INTERVALS.net_return, interval_90: [21.4, -2.1] } } })] }))
  // A missing point says why.
  refused(payload({ variants: [variant({ intervals: { ...INTERVALS, sharpe: { point: null, interval_90: null, point_unavailable: null, interval_unavailable: 'x' } } })] }))
  refused(payload({ chance_line: { ...CHANCE, assumption: 'assuming correlated trials' } }))
  refused(payload({ chance_line: { ...CHANCE, thesis: { ...SCOPE, deflated_sharpe_probability: 1.5, probability_unavailable: null } } }))
  refused(payload({ chance_line: { ...CHANCE, thesis: { ...SCOPE, expected_best_sharpe: null, reason: null } } }))
})

test('fixture runs carry intervals around their headline figures and a chance line', async () => {
  const source = new FixtureSource(DEFAULT_FIXTURE_STATE)
  const thesis = await source.getThesis(specId('quiet'))
  const single = await source.getTestResults(thesis.tests.find((t) => t.kind === 'single')!.id)
  parseTestResults(single)
  const [only] = single.variants
  const iv = only.intervals!
  assert.equal(iv.netReturn.point, only.netReturn)
  assert.ok(iv.netReturn.interval90 && iv.netReturn.interval90[0] <= only.netReturn! && only.netReturn! <= iv.netReturn.interval90[1])
  assert.equal(iv.resamples, 512)
  assert.equal(iv.meanBlockLengthDays, Math.ceil(Math.cbrt(iv.effectiveN.tradingDays!)))
  assert.equal(single.chanceLine?.thesis.completedTrials, single.envelope?.ledger.thesis?.completed)
  // A single variant gets a probability on 0 to 1; a set has no kept variant yet.
  const p = single.chanceLine?.thesis.deflatedSharpeProbability
  assert.ok((p !== null && p !== undefined && p >= 0 && p <= 1) || single.chanceLine?.thesis.probabilityUnavailable)
  const set = await source.getTestResults(thesis.tests.find((t) => t.kind !== 'single')!.id)
  parseTestResults(set)
  assert.equal(set.chanceLine?.thesis.deflatedSharpeProbability, null)
  assert.equal(set.chanceLine?.thesis.probabilityUnavailable, 'no_kept_variant')
})

/*
 * The prediction block as finance-backend #153 serves it (tests/test_model_lab_detail.py,
 * B27_FOLDS, B27_METRICS, B27_IMPORTANCE, B27_PREDICTIONS), in its snake_case.
 */
const FOLD = { status: 'completed', train_rows: 504, test_rows: 63 }
const B27_PREDICTION = {
  version: 1,
  folds: [
    { ...FOLD, fold_index: 0, train_start: '2023-01-03', train_end: '2025-01-02', test_start: '2025-01-02', test_end: '2025-03-31', base_rate_in_sample: 0.52, base_rate_out_of_sample: 0.54,
      metrics: [{ metric_name: 'accuracy', in_sample: 0.7, out_of_sample: 0.55, gap: 0.7 - 0.55 }, { metric_name: 'rank_ic', in_sample: null, out_of_sample: 0.03, gap: null }] },
    { ...FOLD, fold_index: 1, train_start: '2023-01-03', train_end: '2025-04-01', test_start: '2025-04-01', test_end: '2025-06-30', base_rate_in_sample: 0.51, base_rate_out_of_sample: 0.5,
      metrics: [{ metric_name: 'accuracy', in_sample: 0.68, out_of_sample: null, gap: null }] },
  ],
  importance_ranges: [
    { feature: 'vol_20d', source: 'feature_importances_', folds_reported: 2, median: 0.3, min: 0.2, max: 0.4, sign_kept_folds: null },
    { feature: 'ret_20d', source: 'feature_importances_', folds_reported: 3, median: 0.3, min: 0.1, max: 0.5, sign_kept_folds: null },
  ],
  importance_folds: 3,
  reliability: {
    bins: Array.from({ length: 10 }, (_, i) => {
      const filled: Record<number, [number, number, number]> = { 0: [2, 0.065, 0.5], 5: [1, 0.55, 0], 9: [2, 0.975, 1] }
      const [count, mean, observed] = filled[i] ?? [0, null, null]
      return { lower: i / 10, upper: (i + 1) / 10, count, mean_predicted: mean, observed_frequency: observed }
    }),
    count: 5, skipped_rows: 1, folds: 2, base_rate: 0.6,
  },
}

async function detailWith(prediction: unknown, unavailable: Record<string, string>) {
  const source = new FixtureSource({ ...DEFAULT_FIXTURE_STATE, detail: 'v2' })
  const results = await source.getTestResults(resultsId('set-1'))
  const raw = snakeizeKeys(await source.getVariantDetail(results.id, results.variants[0].id)) as Record<string, unknown>
  return camelizeKeys({ ...raw, prediction, unavailable })
}

test('the prediction block is read as served, with its reasons under prediction.<part>', async () => {
  const body = await detailWith(B27_PREDICTION, { 'prediction.importance_sign': 'importance_unsigned' })
  const d = parseVariantDetail(body)
  assert.equal(d.prediction?.folds?.[0].metrics[0].metricName, 'accuracy')
  assert.equal(d.prediction?.folds?.[0].baseRateOutOfSample, 0.54)
  assert.equal(d.prediction?.importanceRanges?.[0].feature, 'vol_20d')
  assert.equal(d.prediction?.reliability?.bins[1].meanPredicted, null)
  assert.equal(d.unavailable['prediction.importanceSign'], 'importance_unsigned')
  for (const reason of ['bundle_v1', 'importance_unsigned', 'oof_predictions_not_exported', 'predictions_too_large', 'no_folds', 'not_binary', 'several_model_roles', 'probabilities_not_reported', 'importance_sources_differ', 'no_importance'])
    assert.notEqual(reasonText(reason), 'No reason given.', reason)
  // An older backend has no field at all; a v1 bundle has no folds or weights, each with its reason.
  const older = (await detailWith(undefined, {})) as Record<string, unknown>
  delete older.prediction
  assert.equal(parseVariantDetail(older).prediction, undefined)
  const v1 = parseVariantDetail(await detailWith({ ...B27_PREDICTION, folds: null, importance_ranges: null, importance_folds: null }, { 'prediction.folds': 'bundle_v1', 'prediction.importance_ranges': 'bundle_v1' }))
  assert.equal(v1.unavailable['prediction.importanceRanges'], 'bundle_v1')
  assert.equal(reasonWord('bundle_v1'), 'Not recorded')
})

test('a prediction block that does not fit is refused instead of drawn', async () => {
  const refusedDetail = async (prediction: unknown) => {
    const body = await detailWith(prediction, {})
    assert.throws(() => parseVariantDetail(body), (error: unknown) => error instanceof ModelLabError && error.code === 'upstream')
  }
  await refusedDetail({ ...B27_PREDICTION, version: 2 })
  const folds = B27_PREDICTION.folds
  await refusedDetail({ ...B27_PREDICTION, folds: [{ ...folds[0], metrics: [{ metric_name: 'accuracy', in_sample: 0.7, out_of_sample: null, gap: 0.1 }] }] })
  await refusedDetail({ ...B27_PREDICTION, folds: [{ ...folds[0], base_rate_out_of_sample: 1.4 }] })
  const bins = B27_PREDICTION.reliability.bins
  await refusedDetail({ ...B27_PREDICTION, reliability: { ...B27_PREDICTION.reliability, bins: [{ ...bins[1], mean_predicted: 0.15 }, ...bins.slice(2)] } })
  await refusedDetail({ ...B27_PREDICTION, importance_ranges: [{ ...B27_PREDICTION.importance_ranges[0], min: 0.35 }] })
})

test('the fixture derives the block with the backend rules: pooled rows, no base rate pair, median descending', () => {
  const folds = [{ foldIndex: 1, trainStart: '2023-01-03', trainEnd: '2025-04-01', testStart: '2025-04-01', testEnd: '2025-06-30', status: 'completed', trainRows: 1, testRows: 1 },
    { foldIndex: 0, trainStart: '2023-01-03', trainEnd: '2025-01-02', testStart: '2025-01-02', testEnd: '2025-03-31', status: 'completed', trainRows: 1, testRows: 1 }]
  const m = (foldIndex: number | null, split: string, metricName: string, metricValue: number | null, entityId: string | null = null) => ({ foldIndex, split, entityId, metricName, metricValue })
  const table = foldTable(folds, [m(0, 'train', 'accuracy', 0.7), m(0, 'train', 'base_rate', 0.52), m(0, 'train', 'row_count', 504), m(0, 'train', 'class_balance_class_1', 0.52),
    m(0, 'test', 'accuracy', 0.55), m(0, 'test', 'base_rate', 0.54), m(0, 'test', 'rank_ic', 0.03), m(1, 'train', 'accuracy', 0.68), m(1, 'test', 'accuracy', null),
    m(0, 'test', 'accuracy', 0.9, 'ACME'), m(null, 'test', 'accuracy', 0.6)])
  assert.deepEqual(table.map((f) => f.foldIndex), [0, 1])
  assert.deepEqual(table[0].metrics.map((p) => p.metricName), ['accuracy', 'rank_ic'])
  assert.ok(Math.abs(table[0].metrics[0].gap! - 0.15) < 1e-9)
  assert.equal(table[0].metrics[1].gap, null)
  assert.equal(table[0].baseRateOutOfSample, 0.54)
  assert.equal(table[1].metrics[0].gap, null)
  const imp = (foldIndex: number, feature: string, importance: number) => ({ foldIndex, feature, importance, source: 'feature_importances_' })
  const { ranges, folds: n } = importanceRanges([imp(0, 'ret_20d', 0.3), imp(1, 'ret_20d', 0.5), imp(2, 'ret_20d', 0.1), imp(0, 'vol_20d', 0.2), imp(2, 'vol_20d', 0.4)])
  assert.equal(n, 3)
  // (0.2 + 0.4) / 2 is a hair above 0.3 in floating point, so vol_20d leads, as in the backend's own test.
  assert.deepEqual(ranges.map((r) => [r.feature, r.foldsReported, r.median, r.min, r.max]), [['vol_20d', 2, (0.2 + 0.4) / 2, 0.2, 0.4], ['ret_20d', 3, 0.3, 0.1, 0.5]])
})
