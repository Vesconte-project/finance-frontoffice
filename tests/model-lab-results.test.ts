import assert from 'node:assert/strict'
import test, { beforeEach } from 'node:test'
import { camelizeKeys } from '../lib/model-lab/case'
import { ModelLabError, errorFromResultsStatus, errorFromStatus, statusFromError, type TestResults } from '../lib/model-lab/contract'
import { DEFAULT_FIXTURE_STATE, FixtureSource, resetFixtureWorld } from '../lib/model-lab/fixtures/source'
import { resultsId } from '../lib/model-lab/fixtures/sets'
import { specId } from '../lib/model-lab/fixtures/theses'
import { chartGroups, noBenchmarkAtAll, parseTestResults, reasonText } from '../lib/model-lab/results'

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
