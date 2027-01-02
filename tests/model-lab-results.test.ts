import assert from 'node:assert/strict'
import test, { beforeEach } from 'node:test'
import { camelizeKeys, snakeizeKeys } from '../lib/model-lab/case'
import { ModelLabError, errorFromResultsStatus, errorFromStatus, statusFromError, type CheckFamilies, type StressBlock, type TestResults } from '../lib/model-lab/contract'
import { DEFAULT_FIXTURE_STATE, FixtureSource, resetFixtureWorld } from '../lib/model-lab/fixtures/source'
import { FAMILY_EXTRA_TRIALS } from '../lib/model-lab/fixtures/checks'
import { CHANCE_HURDLE_CHECKS, hurdleScopeOf, markedHurdleScope, servedHurdleScope, whyLine } from '../lib/model-lab/checks'
import { resultsId } from '../lib/model-lab/fixtures/sets'
import { specId, testId } from '../lib/model-lab/fixtures/theses'
import { parseTestResults, parseVariantDetail, reasonText, reasonWord, sameExposureWithheld, storedWarnings } from '../lib/model-lab/results'
import { SEVERAL_WARNINGS, SURVIVORSHIP_WARNING } from '../lib/model-lab/fixtures/warnings'
import { isSignalProgress, isSignalRun, methodFacts, notExercised, notExercisedWords, priceBasisWords, signalDataFacts, signalKeys, signalTickers, signalWhy, stairScale, icScale } from '../lib/model-lab/signal-view'
import { servedSignalBlock, signalTestId } from '../lib/model-lab/fixtures/signal'
import { barWords, timeUnitWords, timingClocks, asWritten, auditRan, periodDaysWhy, auditReasonWords, auditScales, decisionWords, lastSession, scaleKey, timingGroups, trackPlaces } from '../lib/model-lab/why-data'
import { foldTable, importanceRanges } from '../lib/model-lab/fixtures/detail'
import { guardThreshold, guardValue } from '../lib/model-lab/guards'
import { extraDetail, missingName } from '../lib/missing-value'
import { bAhead, baseRateView, reliabilityCounts, unscoredTailLine, costBar, fallText, pointsCell, servedBenchmarkReturn, shareText, why, headlineBars, holdUpLines, luckLines, percentText, rangeHoldsZero, pointsBySetting, pointsText, settingGrid, stressBars, symmetricScale, worstFall } from '../lib/model-lab/results-view'
import { NOT_SERVED, parseRunIndex } from '../lib/model-lab/run-index'
import { readRepoFile } from './copy-scan'
import { parseComparison } from '../lib/model-lab/compare'
import { searchedText, searchTrialsOf } from '../lib/model-lab/set-honesty'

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

test('every reason code of the platform has words, and an unknown code is not printed', () => {
  // The reason table of finance-backend docs/model-lab-api.md at the head above.
  const codes = [
    'benchmark_is_cash', 'benchmark_completeness_unknown', 'benchmark_days_missing', 'benchmark_series_invalid',
    'undefined_no_volatility', 'no_activity', 'benchmark_incomplete', 'daily_series_incomplete', 'variants_use_different_periods',
    'variants_use_different_benchmarks_or_periods', 'daily_series_not_exported', 'daily_series_invalid', 'no_active_positions',
    'symbol_summary_invalid', 'test_purged', 'not_recorded', 'not_built', 'long_short_not_comparable',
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
  assert.equal(new Set(gaps.variants.flatMap((v) => (v.dates ? [v.dates.join()] : []))).size, 2, 'two periods')

  const plain = await read('set-no-benchmark')
  assert.ok(plain.dates && plain.benchmarkSeries === null && plain.variants.every((v) => v.benchmarkSeries === null))

  const unproven = await read('set-unproven')
  assert.ok(unproven.variants.every((v) => v.excessPoints === null && v.netReturn !== null))
  assert.ok(unproven.variants.every((v) => v.unavailable.benchmarkSeries === 'benchmark_completeness_unknown'))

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
 * The variant detail's Phase 4 members, in the snake_case finance-backend sends:
 * `timing` and `rows_by_filter` (#149, merged), `leakage_audit` (#152, open). They are
 * read field by field: absent stays absent, a shape that does not fit makes that one
 * field null with its reason, and words-only values the page does not know are kept.
 */
function detailPayload(patch: Record<string, unknown> = {}) {
  return {
    id: 't', thesis_id: 'th', variant_id: 'v001', status: 'completed', values: null, return_basis: 'price_return', matches_label_basis: null,
    benchmark_symbol: 'SPY', dates: null, series: null, monthly: null, calendar_years: null, drawdown_episodes: null, drawdown_episode_count: null,
    findings: [], folds: null, fold_metrics: null, importance: null, training_rows: null, cost_grid: null, signal_actions: null, unavailable: {}, ...patch,
  }
}
const STOP = (session: number, at: string, source: string) => ({ session, at, source })
const TIMING = {
  version: 1, feature_lag_sessions: 1, execution_mode: 'next_open', signal_to_return_lag_sessions: 1, label_horizon_sessions: 10,
  decision_time_policy: 'observation_timestamp', decision_timezone: 'America/New_York', strict_availability: true, fail_closed_missing_timestamp: true,
  inputs: [
    { name: 'momentum_20d', role: 'feature', measured: STOP(0, 'close', 'row_session_convention'), published: null, used: STOP(1, 'decision', 'ml_lab.timing.feature_lag_days'), traded: STOP(2, 'open', 'backtest.timing.execution_mode'), unavailable: { published: 'availability_not_exported' } },
    { name: 'rsi_14', role: 'feature', measured: STOP(0, 'close', 'row_session_convention'), published: null, used: STOP(1, 'decision', 'ml_lab.timing.feature_lag_days'), traded: STOP(2, 'open', 'backtest.timing.execution_mode'), unavailable: { published: 'availability_not_exported' } },
    { name: 'spy_trend_200d', role: 'context', measured: STOP(0, 'close', 'row_session_convention'), published: null, used: STOP(1, 'decision', 'ml_lab.timing.feature_lag_days'), traded: null, unavailable: { published: 'availability_not_exported', traded: 'not_recorded' } },
  ],
  sources: { feature_lag_sessions: 'ml_lab.timing.feature_lag_days' },
  unavailable: {},
}
const ROWS_BY_FILTER = [
  { filter: 'feature_selection', rows_in: 9000, rows_out: 9000, dropped: 0, reason: 'entity_not_in_run', unavailable: null },
  { filter: 'incomplete_rows', rows_in: 9000, rows_out: 8907, dropped: 93, reason: 'missing_feature_label_or_lag', unavailable: null },
  { filter: 'test_windows', rows_in: 8907, rows_out: null, dropped: null, reason: 'not_in_a_completed_test_window', unavailable: 'counts_inconsistent' },
]
const AUDIT = {
  version: 1,
  counts: { tests: 3, evaluated: 2, not_available: 1 },
  tests: [
    { test: 'permutation', shift_days: null, n_rows: 1800, n_folds: 5, n_draws: 3, seed: 7, metric: 'roc_auc', observed: 0.53, baseline: 0.53, chance: 0.5, p_value: 0.01, skill_retained: null,
      null: { mean: 0.5, std: 0.01, quantiles: { q01: 0.48, q05: 0.49, q50: 0.5, q95: 0.51, q99: 0.52 }, draws: [0.49, 0.5, 0.51] }, caught: null, status: 'ok', reason: null, unavailable: {} },
    { test: 'shuffled_labels', shift_days: null, n_rows: null, n_folds: null, n_draws: null, seed: null, metric: null, observed: null, baseline: null, chance: null, p_value: null, skill_retained: null,
      null: null, caught: null, status: 'not_available', reason: 'over_compute_budget', unavailable: {} },
    { test: 'input_delay', shift_days: 1, n_rows: 1800, n_folds: 5, n_draws: null, seed: null, metric: 'roc_auc', observed: 0.51, baseline: 0.53, chance: 0.5, p_value: null, skill_retained: null,
      null: null, caught: null, status: 'ok', reason: null, unavailable: { skill_retained: 'no_skill_to_retain' } },
  ],
}
const parseDetail = (body: unknown) => parseVariantDetail(camelizeKeys(body))

/* Timing contract v2 (R6 C1/C4, ENG-339): v1 plus the bar, the unit, and each stop's part and resolution. */
const STOP2 = (session: number, at: string, part: string | null, source: string) => ({ session, at, part, instant: null, resolution: 'day', source })
const CLOCK = (part: string | null, localTime: string | null, timezone: string | null, resolution: string, source: string) => ({ part, local_time: localTime, timezone, resolution, source })
const TIMING_V2 = {
  ...TIMING,
  version: 2,
  bar: { frequency: '1d', session: 'regular', close: 'official', source: 'dataset_default' },
  time_unit: 'session',
  instants: {
    measured_at: CLOCK('close', null, null, 'day', 'row_session_convention'),
    published_at: CLOCK(null, null, null, 'unknown', 'availability_not_exported'),
    available_at: CLOCK(null, null, null, 'day', 'feature_store.available_at'),
    decided_at: CLOCK('night', '00:00', 'America/New_York', 'day', 'ml_lab.timing.decision_time_policy'),
    traded_at: CLOCK('open', null, null, 'day', 'backtest.timing.execution_mode'),
  },
  inputs: [
    { name: 'momentum_20d', role: 'feature', measured: STOP2(0, 'close', 'close', 'row_session_convention'), published: null, used: STOP2(1, 'decision', 'night', 'ml_lab.timing.feature_lag_days'), traded: STOP2(2, 'open', 'open', 'backtest.timing.execution_mode'), unavailable: { published: 'availability_not_exported' } },
  ],
}

test('the variant detail reads timing, rows by filter and the leakage audit as served', () => {
  const d = parseDetail(detailPayload({ timing: TIMING, rows_by_filter: ROWS_BY_FILTER, leakage_audit: AUDIT }))
  assert.equal(d.timing?.featureLagSessions, 1)
  assert.equal(d.timing?.inputs?.[0].used?.session, 1)
  assert.equal(d.timing?.inputs?.[0].published, null)
  assert.equal(d.timing?.inputs?.[2].unavailable.traded, 'not_recorded')
  assert.equal(d.rowsByFilter?.[1].dropped, 93)
  assert.equal(d.rowsByFilter?.[2].unavailable, 'counts_inconsistent')
  assert.deepEqual(d.leakageAudit?.counts, { tests: 3, evaluated: 2, notAvailable: 1 })
  assert.equal(d.leakageAudit?.tests[0].null?.quantiles?.q95, 0.51)
  assert.equal(d.leakageAudit?.tests[2].unavailable.skillRetained, 'no_skill_to_retain')
  assert.deepEqual(d.unavailable, {})
})

test('an older backend without the Phase 4 members, and null with a reason, both still read', () => {
  const old = parseDetail(detailPayload())
  assert.equal('timing' in old, false)
  assert.equal('rowsByFilter' in old, false)
  assert.equal('leakageAudit' in old, false)
  const none = parseDetail(detailPayload({ timing: null, rows_by_filter: null, leakage_audit: null, unavailable: { timing: 'not_recorded', rows_by_filter: 'not_exported', leakage_audit: 'not_requested' } }))
  assert.equal(none.leakageAudit, null)
  assert.equal(none.unavailable.rowsByFilter, 'not_exported')
  assert.equal(reasonText(none.unavailable.leakageAudit), 'Asked for on thorough runs only.')
})

test('a Phase 4 member that does not fit becomes null with its reason, and the rest of the run still reads', () => {
  const bad = parseDetail(detailPayload({
    timing: { ...TIMING, feature_lag_sessions: '1' },
    rows_by_filter: [{ ...ROWS_BY_FILTER[0], rows_in: -3 }],
    leakage_audit: { ...AUDIT, tests: [{ ...AUDIT.tests[0], null: { mean: 'x' } }] },
    benchmark_symbol: 'QQQ',
  }))
  assert.equal(bad.timing, null)
  assert.equal(bad.rowsByFilter, null)
  assert.equal(bad.leakageAudit, null)
  assert.equal(bad.benchmarkSymbol, 'QQQ')
  assert.deepEqual(bad.unavailable, { timing: 'detail_part_unreadable', rowsByFilter: 'detail_part_unreadable', leakageAudit: 'detail_part_unreadable' })
  // The older members keep the strict check: a wrong shape there is still refused.
  assert.throws(() => parseDetail(detailPayload({ importance: [{ fold_index: 0 }] })), (e: unknown) => e instanceof ModelLabError && e.code === 'upstream')
})

/*
 * Every set finance-backend declares closed (`Literal`) is closed here: one value outside
 * it nulls that one member with `detail_part_unreadable`, never the page, never a label
 * the page made up. The other Phase 4 members and the older members read as before.
 */
const CLOSED: readonly (readonly [string, 'timing' | 'rowsByFilter' | 'leakageAudit', Record<string, unknown>])[] = [
  ['timing version', 'timing', { timing: { ...TIMING, version: 3 } }],
  ['v2 session part', 'timing', { timing: { ...TIMING_V2, instants: { ...TIMING_V2.instants, traded_at: { ...CLOCK('open', null, null, 'day', 'x'), part: 'auction' } } } }],
  ['v2 resolution', 'timing', { timing: { ...TIMING_V2, instants: { ...TIMING_V2.instants, measured_at: CLOCK('close', null, null, 'minute', 'x') } } }],
  ['v2 bar session', 'timing', { timing: { ...TIMING_V2, bar: { ...TIMING_V2.bar, session: 'overnight' } } }],
  ['v2 time unit', 'timing', { timing: { ...TIMING_V2, time_unit: 'calendar_day' } }],
  ['v2 instant on a date-only stop', 'timing', { timing: { ...TIMING_V2, inputs: [{ ...TIMING_V2.inputs[0], measured: { ...TIMING_V2.inputs[0].measured, instant: '2026-12-03T16:00:00-05:00' } }] } }],
  ['v2 instant without an offset', 'timing', { timing: { ...TIMING_V2, inputs: [{ ...TIMING_V2.inputs[0], measured: { ...TIMING_V2.inputs[0].measured, resolution: 'second', instant: '2026-12-03T16:00:00' } }] } }],
  ['v2 missing instants', 'timing', { timing: { ...TIMING_V2, instants: undefined } }],
  ['execution_mode', 'timing', { timing: { ...TIMING, execution_mode: 'next_vwap' } }],
  ['role', 'timing', { timing: { ...TIMING, inputs: [{ ...TIMING.inputs[0], role: 'macro' }] } }],
  ['at', 'timing', { timing: { ...TIMING, inputs: [{ ...TIMING.inputs[0], used: STOP(1, 'auction', 'ml_lab.timing.feature_lag_days') }] } }],
  ['filter', 'rowsByFilter', { rows_by_filter: [{ ...ROWS_BY_FILTER[0], filter: 'liquidity_floor' }] }],
  ['rows reason', 'rowsByFilter', { rows_by_filter: [{ ...ROWS_BY_FILTER[0], reason: 'below_volume_floor' }] }],
  ['rows unavailable', 'rowsByFilter', { rows_by_filter: [{ ...ROWS_BY_FILTER[2], unavailable: 'not_exported' }] }],
  ['test', 'leakageAudit', { leakage_audit: { ...AUDIT, tests: [{ ...AUDIT.tests[1], test: 'block_bootstrap' }] } }],
  ['status', 'leakageAudit', { leakage_audit: { ...AUDIT, tests: [{ ...AUDIT.tests[1], status: 'queued' }] } }],
  ['metric', 'leakageAudit', { leakage_audit: { ...AUDIT, tests: [{ ...AUDIT.tests[0], metric: 'r2' }] } }],
]

for (const [name, member, patch] of CLOSED) {
  test(`an unknown ${name} nulls only its member, with its reason`, () => {
    const full = { timing: TIMING, rows_by_filter: ROWS_BY_FILTER, leakage_audit: AUDIT, importance: [{ fold_index: 0, feature: 'rsi_14', importance: 0.2, source: 'feature_importances_' }] }
    const d = parseDetail(detailPayload({ ...full, ...patch }))
    assert.equal(d[member], null)
    assert.deepEqual(d.unavailable, { [member]: 'detail_part_unreadable' })
    assert.equal(reasonText(d.unavailable[member]), 'This part of the run cannot be read.')
    for (const other of (['timing', 'rowsByFilter', 'leakageAudit'] as const).filter((m) => m !== member)) assert.ok(d[other], `${name}: ${other}`)
    assert.equal(d.importance?.[0].importance, 0.2)
  })
}

test("the backend's open text is kept: audit reasons, decision policy, time zone, config paths", () => {
  const d = parseDetail(detailPayload({
    timing: { ...TIMING, decision_time_policy: 'exchange_calendar_cutoff', decision_timezone: 'Europe/Lisbon', sources: { feature_lag_sessions: 'ml_lab.timing.some_new_path' }, inputs: [{ ...TIMING.inputs[0], measured: STOP(0, 'close', 'a_new_convention') }] },
    leakage_audit: { ...AUDIT, tests: [{ ...AUDIT.tests[1], reason: 'brand_new_reason' }] },
  }))
  assert.equal(decisionWords(d.timing!.decisionTimePolicy!), 'exchange calendar cutoff')
  assert.equal(d.timing?.decisionTimezone, 'Europe/Lisbon')
  assert.equal(d.timing?.inputs?.[0].measured?.source, 'a_new_convention')
  const t = d.leakageAudit!.tests[0]
  assert.equal(auditRan(t), false)
  assert.equal(auditReasonWords(t.reason), 'brand new reason')
  assert.deepEqual(d.unavailable, {})
})

test('every audit reason the engine writes today has plain words, never the code', () => {
  const engine = ['not_walk_forward', 'no_prediction_rows', 'too_few_rows', 'metric_undefined', 'over_compute_budget', 'refit_limit', 'no_fold_fitted', 'label_not_shiftable', 'audit_not_available', 'engine_error', 'label_rebuilt_by_fitter']
  for (const reason of engine) {
    const words = auditReasonWords(reason)
    assert.notEqual(words, asWritten(reason), reason)
    assert.doesNotMatch(words, /refit|fold|fitter|engine|audit|metric|walk.forward|label/i, reason)
  }
  assert.equal(auditReasonWords('label_rebuilt_by_fitter'), 'Outcome is rebuilt in each window')
})

test('audit reasons keep one term per reason (FV-19): the specific words go in the detail', () => {
  // A row that did not run is "Not tested"; the engine's reason is the detail, in words.
  assert.equal(reasonWord('not_requested'), 'Not tested')
  // No skill to keep is not calculated, through the same reason table as every other code.
  assert.equal(reasonWord('no_skill_to_retain'), 'Not calculated')
  assert.equal(reasonText('no_skill_to_retain'), 'The run had no edge over chance to keep.')
})

test('the audit scale places chance only where a row serves it', () => {
  const row = (over: Record<string, unknown>) => ({
    test: 'planted_future_input', shiftDays: null, nRows: 900, nFolds: null, nDraws: null, seed: 1, metric: 'spearman', observed: 0.9,
    baseline: null, chance: null, pValue: null, skillRetained: null, null: null, caught: true, status: 'ok', reason: null, unavailable: {}, ...over,
  }) as Parameters<typeof auditScales>[0][number]
  // The planted input serves no chance: its rank-correlation track starts at exactly its zero origin, never a padded -0.07.
  const planted = auditScales([row({})]).get('inputs:spearman')!
  assert.ok(planted.lo === 0 && planted.hi > 0.9)
  // A served value below zero still gets its margin.
  assert.ok(auditScales([row({ observed: -0.2 })]).get('inputs:spearman')!.lo < -0.2)
  // An AUC row's track reaches only what it serves: with chance served, chance is inside it.
  const auc = auditScales([row({ test: 'input_delay', shiftDays: 1, metric: 'roc_auc', observed: 0.53, baseline: 0.54, chance: 0.5 })]).get('inputs:roc_auc')!
  assert.ok(auc.lo < 0.5 && auc.hi > 0.54)
  const noChance = auditScales([row({ test: 'input_delay', shiftDays: 1, metric: 'roc_auc', observed: 0.53, baseline: 0.54 })]).get('inputs:roc_auc')!
  assert.ok(noChance.lo > 0.5)
})

test('timing axis: a session keeps the served order, measured → used → traded, and no two marks share a place', () => {
  const at = (session: number, a: 'close' | 'open' | 'decision') => ({ session, at: a, source: 'x' })
  const order = (p: ReturnType<typeof trackPlaces>) => (['measured', 'used', 'traded'] as const).filter((s) => p[s] !== undefined).sort((a, b) => p[a]! - p[b]!)
  // Lag 0, next close: measured and used in session 0, in that order; traded in session 1.
  const lag0 = trackPlaces({ measured: at(0, 'close'), used: at(0, 'decision'), traded: at(1, 'close') })
  assert.deepEqual(order(lag0), ['measured', 'used', 'traded'])
  assert.ok(lag0.measured! > 0 && lag0.used! < 1 && lag0.traded! > 1 && lag0.traded! < 2)
  // Lag 0, signal close: all three in session 0; measured and traded are both at the close and still apart.
  const close = trackPlaces({ measured: at(0, 'close'), used: at(0, 'decision'), traded: at(0, 'close') })
  assert.deepEqual(order(close), ['measured', 'used', 'traded'])
  assert.equal(new Set(Object.values(close)).size, 3)
  assert.ok(Object.values(close).every((x) => x > 0 && x < 1))
  // Lag 1, next open: one mark per session, each in the middle of its own.
  assert.deepEqual(trackPlaces({ measured: at(0, 'close'), used: at(1, 'decision'), traded: at(2, 'open') }), { measured: 0.5, used: 1.5, traded: 2.5 })
  // A missing mark is not placed, and the others keep their order.
  assert.deepEqual(order(trackPlaces({ measured: at(0, 'close'), used: at(0, 'decision'), traded: null })), ['measured', 'used'])
})

test('timing: inputs with the same four moments share a row, features first, and the axis reaches the last session', () => {
  const d = parseDetail(detailPayload({ timing: TIMING }))
  const groups = timingGroups(d.timing!.inputs!)
  assert.deepEqual(groups.map((g) => [g.role, g.names]), [['feature', ['momentum_20d', 'rsi_14']], ['context', ['spy_trend_200d']]])
  assert.equal(groups[0].missing.published, 'availability_not_exported')
  assert.equal(groups[1].missing.traded, 'not_recorded')
  assert.equal(lastSession(groups), 2)
})

test('the base rate reads prediction.reliability.base_rate and each step\'s out-of-sample base rate; Being built only where prediction is not served', async () => {
  // Served: the fixture's v2 bundle carries the prediction block, as finance-backend #153 serves it.
  const source = new FixtureSource({ ...DEFAULT_FIXTURE_STATE, detail: 'v2' })
  const results = await source.getTestResults(resultsId('set-1'))
  const d = parseVariantDetail(await source.getVariantDetail(results.id, results.variants[0].id))
  const view = baseRateView(d)
  assert.equal(view.kind, 'value')
  if (view.kind !== 'value') return
  assert.equal(view.all, d.prediction!.reliability!.baseRate)
  assert.equal(shareText(view.all), '53.0%')
  assert.deepEqual(view.folds.map((f) => f.value), d.prediction!.folds!.map((f) => f.baseRateOutOfSample))
  assert.ok(view.folds.length > 0)
  // A step served with no out-of-sample base rate says the served reason.
  const holed = baseRateView({ ...d, prediction: { ...d.prediction!, folds: d.prediction!.folds!.map((f, i) => (i === 0 ? { ...f, baseRateOutOfSample: null } : f)) }, unavailable: { ...d.unavailable, 'prediction.folds': 'bundle_v1' } })
  assert.equal(holed.kind === 'value' && holed.folds[0].missing?.word, reasonWord('bundle_v1'))
  // Served but null: its reason, never a made-up rate.
  const none = baseRateView({ ...d, prediction: { ...d.prediction!, reliability: null }, unavailable: { ...d.unavailable, 'prediction.reliability': 'no_model_trained' } })
  assert.deepEqual(none, { kind: 'missing', why: { word: reasonWord('no_model_trained'), detail: reasonText('no_model_trained') } })
  assert.deepEqual(baseRateView({ ...d, prediction: null, unavailable: { prediction: 'no_model_trained' } }), none)
  // Not served at all (a backend before #153), or no detail: Being built.
  const { prediction: _p, ...before } = d
  void _p
  assert.deepEqual(baseRateView(before as typeof d), { kind: 'being-built' })
  assert.deepEqual(baseRateView(null), { kind: 'being-built' })
})

test('the benchmark bar reads stress, then benchmarks.series total_return, then the run index; never worked out from the benchmark equity', () => {
  const benchmarks = { version: 1, declared: 'SPY', basis: 'price', counted_as_trials: false, series: [
    { symbol: 'QQQ', choice: 'big-tech', declared: false, equity: [1, 1.3], total_return: 30, excess_points: null, days_missing: 0 },
    { symbol: 'SPY', choice: 'market', declared: true, equity: [1, 1.18], total_return: 18.2, excess_points: null, days_missing: 0 },
  ] }
  const series = { net_equity: [1, 1.1], gross_equity: null, benchmark_equity: [1, 1.125], drawdown: null, gross_exposure: null, net_exposure: null, turnover: null, cost: null }
  const dates = ['2026-01-02', '2026-01-05']
  // 1. The as-run stress row wins.
  assert.equal(servedBenchmarkReturn(parseDetail(detailPayload({ stress: STRESS, benchmarks, dates, series })), 24), 6.4)
  // 2. The declared line of benchmarks.series (PERCENT), not another line.
  assert.equal(servedBenchmarkReturn(parseDetail(detailPayload({ benchmarks, dates, series })), 24), 18.2)
  // 3. The run index row's benchmark_return.
  assert.equal(servedBenchmarkReturn(parseDetail(detailPayload({ dates, series })), 24), 24)
  // Only the benchmark equity served: null (the bar stands as Being built), never (last − 1) × 100 (FV-37).
  assert.equal(servedBenchmarkReturn(parseDetail(detailPayload({ dates, series })), null), null)
  assert.equal(headlineBars(parse(payload()).variants[0], parseDetail(detailPayload({ dates, series })), null).benchmark, null)
  // None served: null.
  assert.equal(servedBenchmarkReturn(parseDetail(detailPayload()), null), null)
  assert.equal(servedBenchmarkReturn(null, null), null)
  assert.equal(headlineBars(parse(payload()).variants[0], parseDetail(detailPayload({ benchmarks })), null).benchmark, 18.2)
})

test('the fixture bundles satisfy the same check, and the audit sits on one scale per score', async () => {
  for (const detail of ['v1', 'v2', 'audit', 'no-lag', 'no-series'] as const) {
    const source = new FixtureSource({ ...DEFAULT_FIXTURE_STATE, detail })
    const results = await source.getTestResults(resultsId('set-1'))
    const d = parseVariantDetail(await source.getVariantDetail(results.id, results.variants[0].id))
    assert.ok(d.timing && d.timing.inputs?.length, detail)
    assert.equal(d.rowsByFilter === null, ['v1', 'no-lag', 'no-series'].includes(detail), detail)
    if (detail === 'no-series') {
      // No daily series in the results or in the detail: the totals stand, each absence with its reason.
      const { netReturn, series, unavailable } = results.variants[0]
      assert.deepEqual([netReturn !== null, series, d.series, d.dates], [true, null, null, null])
      assert.deepEqual([unavailable.series, d.unavailable['series.netEquity'], d.unavailable.leakageAudit], Array(3).fill('daily_series_not_exported'))
      continue
    }
    if (detail === 'no-lag') {
      // No recorded lag: used and traded stay off the axis, each with its reason.
      const [group] = timingGroups(d.timing!.inputs!)
      assert.equal(group.stops.used, null)
      assert.equal(group.missing.used, 'not_recorded')
      assert.equal(d.timing!.featureLagSessions, null)
      assert.equal(d.timing!.unavailable.featureLagSessions, 'not_recorded')
    }
    assert.equal(d.leakageAudit === null, detail !== 'audit', detail)
    if (d.leakageAudit) {
      assert.equal(d.leakageAudit.counts.tests, d.leakageAudit.tests.length)
      const scales = auditScales(d.leakageAudit.tests)
      assert.deepEqual([...scales.keys()].sort(), ['inputs:roc_auc', 'inputs:spearman', 'null:roc_auc'])
      for (const t of d.leakageAudit.tests) if (t.test !== 'input_delay') assert.equal('skillRetained' in t.unavailable, false, t.test)
      for (const t of d.leakageAudit.tests) {
        if (!t.metric) continue
        const scale = scales.get(scaleKey(t))!
        for (const v of [t.observed, t.baseline, t.chance]) if (v !== null) assert.ok(v > scale.lo && v < scale.hi)
      }
    } else {
      assert.equal(d.unavailable.leakageAudit, 'not_requested')
    }
  }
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

/* Intervals v2 (ENG-346 coverage, 04/12): an expanded percentile, same shape plus three fields. */
const INTERVALS_V2 = { ...INTERVALS, version: 2, interval_rule: 'expanded_percentile', independent_blocks: 12, interval_tail: 0.0303 }

test('intervals v2 are read, with or without resamples', () => {
  const iv = parse(payload({ variants: [variant({ intervals: INTERVALS_V2 })] })).variants[0].intervals
  assert.equal(iv?.version, 2)
  assert.equal(iv?.intervalTail, 0.0303)
  assert.deepEqual(iv?.netReturn.interval90, [-2.1, 21.4])
  const none = parse(payload({ variants: [variant({ intervals: { ...INTERVALS_V2, resamples: 0, mean_block_length_days: null, independent_blocks: null, interval_tail: null } })] }))
  assert.equal(none.variants[0].intervals?.independentBlocks, null)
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
  refused(payload({ variants: [variant({ intervals: { ...INTERVALS, version: 3 } })] }))
  refused(payload({ variants: [variant({ intervals: { ...INTERVALS_V2, interval_rule: 'bca' } })] }))
  refused(payload({ variants: [variant({ intervals: { ...INTERVALS_V2, interval_tail: 0.2 } })] }))
  refused(payload({ variants: [variant({ intervals: { ...INTERVALS_V2, independent_blocks: 40 } })] }))
  refused(payload({ variants: [variant({ intervals: { ...INTERVALS, mean_block_length_rule: 'square_root' } })] }))
  refused(payload({ variants: [variant({ intervals: { ...INTERVALS, net_return: { ...INTERVALS.net_return, interval_90: [21.4, -2.1] } } })] }))
  // A missing point says why.
  refused(payload({ variants: [variant({ intervals: { ...INTERVALS, sharpe: { point: null, interval_90: null, point_unavailable: null, interval_unavailable: 'x' } } })] }))
  refused(payload({ chance_line: { ...CHANCE, assumption: 'assuming correlated trials' } }))
  refused(payload({ chance_line: { ...CHANCE, thesis: { ...SCOPE, deflated_sharpe_probability: 1.5, probability_unavailable: null } } }))
  refused(payload({ chance_line: { ...CHANCE, thesis: { ...SCOPE, expected_best_sharpe: null, reason: null } } }))
})

test('fixture runs carry intervals around their headline figures and a chance line', async () => {
  // The chance line is the luck block: served on the internal plan only (ENG-352).
  const source = new FixtureSource({ ...DEFAULT_FIXTURE_STATE, plan: 'internal' })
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

test('ENG-1005: a long-short detail without the same-exposure line still reads, with its reason under the key the run view reads', async () => {
  const source = new FixtureSource({ ...DEFAULT_FIXTURE_STATE, detail: 'v2' })
  const results = await source.getTestResults(resultsId('set-1'))
  const raw = snakeizeKeys(await source.getVariantDetail(results.id, results.variants[0].id)) as Record<string, Record<string, unknown>>
  const body = camelizeKeys({
    ...raw,
    series: { ...raw.series, same_exposure_benchmark_equity: null },
    unavailable: { ...raw.unavailable, 'series.same_exposure_benchmark_equity': 'long_short_not_comparable' },
  })
  const d = parseVariantDetail(body)
  assert.equal(d.unavailable['series.sameExposureBenchmarkEquity'], 'long_short_not_comparable')
  assert.equal(sameExposureWithheld(d.unavailable), 'long_short_not_comparable')
  // A long-only run, or any other reason, keeps the not-built line.
  assert.equal(sameExposureWithheld({ 'series.sameExposureBenchmarkEquity': 'not_exported' }), null)
  assert.equal(sameExposureWithheld({}), null)
  assert.notEqual(reasonText('long_short_not_comparable'), reasonText(undefined))
  assert.ok(d.series?.netEquity)
})

test('the prediction block is read as served, with its reasons under prediction.<part>', async () => {
  const body = await detailWith(B27_PREDICTION, { 'prediction.importance_sign': 'importance_unsigned' })
  const d = parseVariantDetail(body)
  assert.equal(d.prediction?.folds?.[0].metrics[0].metricName, 'accuracy')
  assert.equal(d.prediction?.folds?.[0].baseRateOutOfSample, 0.54)
  assert.equal(d.prediction?.importanceRanges?.[0].feature, 'vol_20d')
  assert.equal(d.prediction?.reliability?.bins[1].meanPredicted, null)
  assert.equal(d.unavailable['prediction.importanceSign'], 'importance_unsigned')
  for (const reason of ['bundle_v1', 'importance_unsigned', 'oof_predictions_not_exported', 'predictions_too_large', 'predictions_busy', 'bundle_read_deadline', 'no_folds', 'not_binary', 'several_model_roles', 'probabilities_not_reported', 'importance_sources_differ', 'no_importance'])
    assert.notEqual(reasonText(reason), 'No reason given.', reason)
  // An older backend has no field at all; a v1 bundle has no folds or weights, each with its reason.
  const older = (await detailWith(undefined, {})) as Record<string, unknown>
  delete older.prediction
  assert.equal(parseVariantDetail(older).prediction, undefined)
  const v1 = parseVariantDetail(await detailWith({ ...B27_PREDICTION, folds: null, importance_ranges: null, importance_folds: null }, { 'prediction.folds': 'bundle_v1', 'prediction.importance_ranges': 'bundle_v1' }))
  assert.equal(v1.unavailable['prediction.importanceRanges'], 'bundle_v1')
  assert.equal(reasonWord('bundle_v1'), 'Not recorded')
  // ENG-696: scored rows with no label yet are not a model that gave no probabilities.
  assert.equal(reasonText('labels_not_matured'), 'No prediction has a label yet.')
  assert.equal(reasonWord('labels_not_matured'), 'Not calculated')
  assert.equal(reasonText('probabilities_not_reported'), 'The model gave no probabilities.')
  // Too many runs read at once: it did not load now, and the page says to open it again.
  assert.equal(reasonWord('predictions_busy'), 'Not loaded')
  assert.equal(reasonText('predictions_busy'), 'Other runs are being read right now. Open this page again in a minute.')
})

test('rows without a probability and rows without a label yet are read and named apart (ENG-664)', async () => {
  const split = { ...B27_PREDICTION, reliability: { ...B27_PREDICTION.reliability, skipped_rows: 3, rows_without_probability: 1, rows_without_label: 2 } }
  const reliability = parseVariantDetail(await detailWith(split, {})).prediction!.reliability!
  assert.equal(reliability.rowsWithoutProbability, 1)
  assert.equal(reliability.rowsWithoutLabel, 2)
  assert.deepEqual(reliabilityCounts(reliability), [['Without a probability', 1], ['No label yet', 2]])
  // Zero counts are not shown.
  assert.deepEqual(reliabilityCounts({ ...reliability, rowsWithoutProbability: 0 }), [['No label yet', 2]])
  // An older backend serves only the sum: it parses, and the sum is not labelled as either count.
  const older = parseVariantDetail(await detailWith(B27_PREDICTION, {})).prediction!.reliability!
  assert.equal(older.rowsWithoutProbability, undefined)
  assert.deepEqual(reliabilityCounts(older), [])
  const refused = async (reliability: unknown) => {
    const body = await detailWith({ ...B27_PREDICTION, reliability }, {})
    assert.throws(() => parseVariantDetail(body), (error: unknown) => error instanceof ModelLabError && error.code === 'upstream')
  }
  await refused({ ...split.reliability, rows_without_probability: -1 })
  await refused({ ...split.reliability, rows_without_label: 'two' })
})

test('the sessions no fold scores before the run ends are counted on the same line, and the data ends when the run does (ENG-616)', async () => {
  const tail = { version: 1, reason: 'data_end', last_session: '2026-01-07', last_booked_session: '2026-01-05', sessions_without_return: 2, signal_rows_without_return: 4, last_labelled_session: '2026-01-06', sessions_without_label: 1, prediction_rows_without_label: 2 }
  const covered = { ...tail, run_end_session: '2026-01-12', sessions_without_prediction: 3, without_prediction_reason: 'test_window_past_run_end' }
  const read = async (unscored_tail: unknown, unavailable: Record<string, string> = {}) => parseVariantDetail(camelizeKeys({ ...(snakeizeKeys(await detailWith(B27_PREDICTION, {})) as Record<string, unknown>), unscored_tail, unavailable }))
  const d = await read(covered)
  assert.equal(d.unscoredTail?.runEndSession, '2026-01-12')
  assert.equal(d.unscoredTail?.sessionsWithoutPrediction, 3)
  assert.equal(d.unscoredTail?.withoutPredictionReason, 'test_window_past_run_end')
  // The data ends at the run's end, not at the last scored session.
  assert.deepEqual(unscoredTailLine(d.unscoredTail), { value: '2 without a return · 1 without a label · 3 without a prediction', why: 'Data ends Jan 12, 2026 · next test window runs past it' })
  assert.deepEqual(unscoredTailLine((await read({ ...covered, reason: 'hold_out_cut', sessions_without_label: 0 })).unscoredTail), { value: '2 without a return · 3 without a prediction', why: 'Hold-out kept apart after Jan 12, 2026 · next test window runs past it' })
  // Only the fold gap: the line is still drawn, from the run's end.
  assert.deepEqual(unscoredTailLine((await read({ ...covered, reason: null, sessions_without_return: 0, sessions_without_label: 0 })).unscoredTail), { value: '3 without a prediction', why: 'Run ends Jan 12, 2026 · next test window runs past it' })
  // The line names no noun, so one session reads the same way.
  assert.equal(unscoredTailLine((await read({ ...covered, sessions_without_prediction: 1 })).unscoredTail)?.value, '2 without a return · 1 without a label · 1 without a prediction')
  // Zero says nothing new, but the run's end still dates the data.
  assert.deepEqual(unscoredTailLine((await read({ ...covered, sessions_without_prediction: 0, without_prediction_reason: null })).unscoredTail), { value: '2 without a return · 1 without a label', why: 'Data ends Jan 12, 2026' })
  assert.equal(unscoredTailLine((await read({ ...covered, reason: null, sessions_without_return: 0, sessions_without_label: 0, sessions_without_prediction: 0, without_prediction_reason: null })).unscoredTail), null)
  // Null (a run that recorded nothing) and absent (an older backend) read the same as before.
  const before = { value: '2 without a return · 1 without a label', why: 'Data ends Jan 7, 2026' }
  assert.deepEqual(unscoredTailLine((await read({ ...tail, run_end_session: null, sessions_without_prediction: null, without_prediction_reason: null })).unscoredTail), before)
  assert.deepEqual(unscoredTailLine((await read(tail)).unscoredTail), before)
  // A plan that does not match what was scored, or a bad export: no number is guessed, and the reason is kept.
  for (const reason of ['coverage_mismatch', 'export_invalid']) {
    const off = await read({ ...tail, run_end_session: null, sessions_without_prediction: null, without_prediction_reason: null }, { 'unscored_tail.coverage': reason })
    assert.deepEqual(unscoredTailLine(off.unscoredTail), before)
    assert.equal(off.unavailable['unscoredTail.coverage'], reason)
  }
  // New fields that do not fit are dropped alone: the rest of the line still shows.
  for (const wrong of [{ sessions_without_prediction: -1 }, { sessions_without_prediction: 1.5 }, { run_end_session: 'January' }, { without_prediction_reason: 'later' }]) {
    const bad = await read({ ...covered, ...wrong })
    assert.equal(bad.unscoredTail?.sessionsWithoutPrediction, null)
    assert.equal(bad.unscoredTail?.runEndSession, null)
    assert.equal(bad.unavailable['unscoredTail.coverage'], 'detail_part_unreadable')
    assert.deepEqual(unscoredTailLine(bad.unscoredTail), before)
  }
})

test('the last sessions without a return or a label are read and said in a few words, with why (ENG-667)', async () => {
  const tail = { version: 1, reason: 'data_end', last_session: '2026-01-07', last_booked_session: '2026-01-05', sessions_without_return: 2, signal_rows_without_return: 4, last_labelled_session: '2026-01-06', sessions_without_label: 1, prediction_rows_without_label: 2 }
  const read = async (unscored_tail: unknown, unavailable: Record<string, string> = {}) => parseVariantDetail(camelizeKeys({ ...(snakeizeKeys(await detailWith(B27_PREDICTION, {})) as Record<string, unknown>), unscored_tail, unavailable }))
  const d = await read(tail)
  assert.equal(d.unscoredTail?.sessionsWithoutReturn, 2)
  assert.equal(d.unscoredTail?.lastSession, '2026-01-07')
  assert.deepEqual(unscoredTailLine(d.unscoredTail), { value: '2 without a return · 1 without a label', why: 'Data ends Jan 7, 2026' })
  assert.deepEqual(unscoredTailLine((await read({ ...tail, reason: 'hold_out_cut', sessions_without_label: 0 })).unscoredTail), { value: '2 without a return', why: 'Hold-out kept apart after Jan 7, 2026' })
  assert.deepEqual(unscoredTailLine((await read({ ...tail, sessions_without_return: 0, last_booked_session: '2026-01-07' })).unscoredTail)?.value, '1 without a label')
  // Nothing is said when no session is left out, when the block is unavailable, or on an older backend.
  assert.equal(unscoredTailLine((await read({ ...tail, reason: null, sessions_without_return: 0, sessions_without_label: 0 })).unscoredTail), null)
  const off = await read(null, { unscored_tail: 'daily_series_not_exported' })
  assert.equal(off.unscoredTail, null)
  assert.equal(unscoredTailLine(off.unscoredTail), null)
  const older = (await detailWith(B27_PREDICTION, {})) as Record<string, unknown>
  delete older.unscoredTail
  assert.equal(unscoredTailLine(parseVariantDetail(older).unscoredTail), null)
  // A block that does not fit is unavailable, never a failed page or a guessed line.
  const bad = await read({ ...tail, reason: 'later' })
  assert.equal(bad.unscoredTail, null)
  assert.equal(bad.unavailable.unscoredTail, 'detail_part_unreadable')
  assert.equal((await read({ ...tail, sessions_without_return: -1 })).unscoredTail, null)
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

/*
 * Stress (finance-backend B2.4, app/model_lab_stress.py) and check families (B2.5, #163,
 * app/model_lab_checks.py) on the variant detail, `failed_variants` (#158) on the results and
 * a keep refusal (#155), in the snake_case the backend sends. Numbers are synthetic.
 */
const SCENARIO = (scenario: string, excess: number | null, k = 1) => ({
  scenario, transaction_cost_bps: 5 * k, slippage_bps: 2 * k, delay_days: scenario === 'delay_1d' ? 1 : 0, days: 251, first_date: '2025-10-14', last_date: '2026-10-14',
  net_return: 9.1, annualized_return: 9.0, sharpe: 0.9, max_drawdown: -12.4, cost_drag_points: 1.1 * k, benchmark_return: 6.4, excess_points: excess, reason: excess === null ? 'simulation_failed' : null,
})
const STRESS = {
  version: 1,
  scenarios: [SCENARIO('base', 2.7), SCENARIO('costs_x2', 1.4, 2), SCENARIO('delay_1d', -0.6)],
  break_even: { cost_bps: 24.5, assumed_cost_bps: 7, grid_max_cost_bps: 50, reason: null },
  sub_periods: [1, 2, 3].map((period) => ({ period, first_date: null, last_date: null, days: 84, net_return: 3, benchmark_return: 2, excess_points: period === 2 ? -0.4 : 1.2, reason: null })),
}
const CHECK = (id: string, family: string, patch: Record<string, unknown>) => ({
  id, family, state: 'holds', value: 1, interval_90: null, threshold: 0, hurdle: 0, hurdle_source: 'threshold', comparison: 'gt', scale: 'points', basis: 'point',
  sample_size: null, trials: null, evidence: 'x', reason: 'no_interval', why: null, ...patch,
})
const FAMILY = (family: string, checks: unknown[], patch: Record<string, unknown> = {}) => ({
  family, judged_on: 'test_periods', hold_out_kept: false, checks, counts: { holds: 1, does_not_hold: 0, unclear: 1, not_evaluated: 0, checks: 2 }, does_not_apply: [], not_requested: [], ...patch,
})
const FAMILIES = {
  version: 1,
  policy: { version: 1, rigor: 'standard', claim_checks: ['excess_after_costs', 'sharpe_above_chance', 'deflated_sharpe'], stress_checks: ['costs_x2', 'one_day_late', 'break_even_cost', 'each_sub_period'],
    thresholds: { excess_after_costs: 0, sharpe_above_chance: 0, deflated_sharpe: 0.95, costs_x2: 0, one_day_late: 0, break_even_cost: 3, each_sub_period: 3, other_seeds_agree: 0.5 },
    seed_metric: 'mean_fold_roc_auc', seed_minimum: 4, sha256: 'a'.repeat(64), source: 'admission' },
  claim: FAMILY('claim', [
    CHECK('excess_after_costs', 'claim', { value: 2.7, interval_90: [-4.1, 9.5], basis: 'interval', state: 'unclear', reason: null, sample_size: 251 }),
    // Exit criterion 2: the same Sharpe moves to unclear when the chance hurdle rises with the trials, and says why.
    CHECK('sharpe_above_chance', 'claim', { value: 0.9, interval_90: [0.2, 1.6], basis: 'interval', scale: 'sharpe', state: 'unclear', hurdle: 0.82, hurdle_source: 'best_of_n_by_chance', trials: 57, reason: null, why: 'hurdle_rose_with_trials' }),
  ]),
  stress: FAMILY('stress', [
    CHECK('costs_x2', 'stress', { value: 1.4 }),
    CHECK('other_seeds_agree', 'stress', { state: 'not_evaluated', value: null, scale: 'roc_auc', reason: 'too_few_seeds' }),
  ], { does_not_apply: [{ id: 'other_seeds_agree', reason: 'model_seed_has_no_effect' }], not_requested: ['each_sub_period'] }),
  placebo: null,
  unavailable: { placebo: 'not_built' },
}

test('stress and the claim and stress check families are read as served', () => {
  const d = parseDetail(detailPayload({ stress: STRESS, check_families: FAMILIES }))
  assert.deepEqual(d.stress?.scenarios.map((s) => [s.scenario, s.excessPoints]), [['base', 2.7], ['costs_x2', 1.4], ['delay_1d', -0.6]])
  assert.equal(d.stress?.breakEven.costBps, 24.5)
  assert.equal(d.stress?.breakEven.assumedCostBps, 7)
  const f = d.checkFamilies!
  assert.equal(f.policy.source, 'admission')
  assert.deepEqual(f.claim.checks.map((c) => [c.id, c.state, c.why]), [['excess_after_costs', 'unclear', null], ['sharpe_above_chance', 'unclear', 'hurdle_rose_with_trials']])
  assert.deepEqual(f.claim.checks[0].interval90, [-4.1, 9.5])
  assert.deepEqual(f.claim.counts, { holds: 1, doesNotHold: 0, unclear: 1, notEvaluated: 0, checks: 2 })
  assert.deepEqual(f.stress.doesNotApply, [{ id: 'other_seeds_agree', reason: 'model_seed_has_no_effect' }])
  assert.equal(f.placebo, null)
  assert.equal(f.unavailable.placebo, 'not_built')
})

test('an older backend without stress or checks, and null with a reason, both still read', () => {
  const old = parseDetail(detailPayload())
  assert.equal(old.stress, undefined)
  assert.equal(old.checkFamilies, undefined)
  const none = parseDetail(detailPayload({ stress: null, check_families: null, unavailable: { stress: 'not_exported', check_families: 'internal_plan_required' } }))
  assert.equal(none.stress, null)
  assert.equal(none.checkFamilies, null)
  assert.equal(none.unavailable.checkFamilies, 'internal_plan_required')
})

/*
 * Founder decision 2026-12-07: the luck hurdle is judged on the larger of the thesis's and the
 * family's trial counts. The luck rows add `hurdle_scope`, `thesis_trials` and `family_trials`;
 * without them every reading is today's, byte for byte.
 */
test('the luck rows read their hurdle scope and both counts; absent, the row is today\'s', () => {
  const plain = parseDetail(detailPayload({ check_families: FAMILIES })).checkFamilies!
  // Absent: no key is added, and the row serialises exactly as it was sent.
  for (const c of plain.claim.checks) {
    assert.ok(!('hurdleScope' in c) && !('thesisTrials' in c) && !('familyTrials' in c))
    const sent = (camelizeKeys(FAMILIES) as { claim: { checks: unknown[] } }).claim.checks.find((x) => (x as { id: string }).id === c.id)
    assert.equal(JSON.stringify(c), JSON.stringify(sent))
  }
  assert.equal(servedHurdleScope(plain), null)
  assert.equal(hurdleScopeOf(plain), 'thesis')
  assert.equal(hurdleScopeOf(null), 'thesis')
  assert.equal(hurdleScopeOf(undefined), 'thesis')

  const scoped = (patch: Record<string, unknown>) => ({
    ...FAMILIES,
    claim: FAMILY('claim', [
      CHECK('excess_after_costs', 'claim', { value: 2.7, interval_90: [-4.1, 9.5], basis: 'interval', state: 'unclear', reason: null, sample_size: 251 }),
      CHECK('sharpe_above_chance', 'claim', { value: 0.9, interval_90: [0.2, 1.6], basis: 'interval', scale: 'sharpe', state: 'unclear', hurdle: 0.82, hurdle_source: 'best_of_n_by_chance', trials: 140, reason: null, why: 'hurdle_rose_with_trials', evidence: 'intervals.sharpe', ...patch }),
      CHECK('deflated_sharpe', 'claim', { value: 0.81, threshold: 0.95, hurdle: 0.95, comparison: 'gte', scale: 'probability', state: 'does_not_hold', trials: 140, evidence: 'chance_line.family.deflated_sharpe_probability', ...patch }),
    ]),
  })
  const family = parseDetail(detailPayload({ check_families: scoped({ hurdle_scope: 'family', thesis_trials: 3, family_trials: 140 }) })).checkFamilies!
  const sharpe = family.claim.checks[1]
  assert.deepEqual([sharpe.hurdleScope, sharpe.thesisTrials, sharpe.familyTrials, sharpe.trials], ['family', 3, 140, 140])
  assert.equal(family.claim.checks[2].evidence, 'chance_line.family.deflated_sharpe_probability')
  assert.equal(servedHurdleScope(family), 'family')
  assert.equal(hurdleScopeOf(family), 'family')
  // The chip marks the scope only when the counts differ, or one is unknown; never on a tie or absent.
  assert.equal(markedHurdleScope(family), 'family')
  assert.equal(markedHurdleScope(plain), null)
  assert.equal(markedHurdleScope(parseDetail(detailPayload({ check_families: scoped({ hurdle_scope: 'thesis', thesis_trials: 21, family_trials: 21 }) })).checkFamilies), null)
  assert.equal(hurdleScopeOf(parseDetail(detailPayload({ check_families: scoped({ hurdle_scope: 'thesis', thesis_trials: 21, family_trials: 21 }) })).checkFamilies), 'thesis')
  assert.equal(markedHurdleScope(parseDetail(detailPayload({ check_families: scoped({ hurdle_scope: 'family', thesis_trials: null, family_trials: 140 }) })).checkFamilies), 'family')
  // Rows that disagree on the scope: none is believed, no chip, the thesis's level.
  const split = { ...FAMILIES, claim: FAMILY('claim', [
    CHECK('sharpe_above_chance', 'claim', { scale: 'sharpe', hurdle_scope: 'family', thesis_trials: 3, family_trials: 140 }),
    CHECK('deflated_sharpe', 'claim', { scale: 'probability', threshold: 0.95, hurdle: 0.95, comparison: 'gte', hurdle_scope: 'thesis', thesis_trials: 3, family_trials: 140 }),
  ]) }
  const mixed = parseDetail(detailPayload({ check_families: split })).checkFamilies
  assert.equal(servedHurdleScope(mixed), null)
  assert.equal(markedHurdleScope(mixed), null)
  assert.equal(hurdleScopeOf(mixed), 'thesis')
  // Served as the thesis, or as null (no chance line), the thesis keeps the bar.
  assert.equal(hurdleScopeOf(parseDetail(detailPayload({ check_families: scoped({ hurdle_scope: 'thesis', thesis_trials: 140, family_trials: 3 }) })).checkFamilies), 'thesis')
  const unknown = parseDetail(detailPayload({ check_families: scoped({ hurdle_scope: null, thesis_trials: null, family_trials: null }) })).checkFamilies!
  assert.equal(servedHurdleScope(unknown), null)
  assert.equal(hurdleScopeOf(unknown), 'thesis')

  // Malformed: each field reads as null, the row and the run still read.
  const bad = parseDetail(detailPayload({ check_families: scoped({ hurdle_scope: 'sector', thesis_trials: -1, family_trials: 2.5 }) }))
  assert.notEqual(bad.checkFamilies, null)
  assert.equal(bad.unavailable.checkFamilies, undefined)
  const row = bad.checkFamilies!.claim.checks[1]
  assert.deepEqual([row.hurdleScope, row.thesisTrials, row.familyTrials, row.state, row.trials], [null, null, null, 'unclear', 140])
  assert.equal(hurdleScopeOf(bad.checkFamilies), 'thesis')
})

test('the bar-rose line says whose trials only when the same stocks and rule set the bar', () => {
  const words = (code: string) => code
  const row = { id: 'sharpe_above_chance', family: 'claim', state: 'unclear', value: 0.9, interval90: [0.2, 1.6], threshold: 0, hurdle: 0.82, hurdleSource: 'best_of_n_by_chance', comparison: 'gt', scale: 'sharpe', basis: 'interval', sampleSize: null, trials: 57, evidence: 'intervals.sharpe', reason: null, why: 'hurdle_rose_with_trials' } as const
  const today = 'The bar rose from 0.00 to 0.82 with 57 trials.'
  // Absent, null or the thesis: today's sentence, unchanged.
  assert.equal(whyLine(row, words), today)
  assert.equal(whyLine({ ...row, hurdleScope: null }, words), today)
  assert.equal(whyLine({ ...row, hurdleScope: 'thesis', thesisTrials: 57, familyTrials: 9 }, words), today)
  assert.equal(whyLine({ ...row, trials: null }, words), 'The bar rose from 0.00 to 0.82 with the trials.')
  const family = { ...row, hurdleScope: 'family', thesisTrials: 3, familyTrials: 57 } as const
  const line = whyLine(family, words)!
  assert.equal(line, 'The bar rose from 0.00 to 0.82 with 57 trials on the same stocks and rule.')
  assert.ok(line.split(' ').length <= 20)
  assert.equal(whyLine({ ...family, trials: null }, words), 'The bar rose from 0.00 to 0.82 with the trials on the same stocks and rule.')
})

test('the fixture judges luck on the larger trial count, and its family state lets the family set the bar', async () => {
  resetFixtureWorld()
  for (const checks of ['served', 'trials', 'family'] as const) {
    const source = new FixtureSource({ ...DEFAULT_FIXTURE_STATE, plan: 'internal', detail: 'v2', checks })
    const results = await source.getTestResults(resultsId('set-1'))
    const line = results.chanceLine!
    const d = parseVariantDetail(snakeAndBack(await source.getVariantDetail(results.id, results.variants[0].id)))
    const luck = d.checkFamilies!.claim.checks.filter((c) => CHANCE_HURDLE_CHECKS.includes(c.id))
    assert.equal(luck.length, 2, checks)
    for (const c of luck) {
      assert.equal(c.thesisTrials, checks === 'trials' ? 57 : line.thesis.completedTrials, checks)
      // The family includes this thesis: never fewer trials than it.
      assert.equal(c.familyTrials, Math.max(line.family.completedTrials!, c.thesisTrials!), checks)
      assert.ok(c.familyTrials! >= c.thesisTrials!, checks)
      // The rule: the larger count is the N used, and its scope is named; the thesis on a tie.
      const scope = c.familyTrials! > c.thesisTrials! ? 'family' : 'thesis'
      assert.equal(c.hurdleScope, scope, checks)
      assert.equal(c.trials, Math.max(c.thesisTrials!, c.familyTrials!), checks)
    }
    const deflated = luck.find((c) => c.id === 'deflated_sharpe')!
    assert.equal(deflated.evidence, `chance_line.${hurdleScopeOf(d.checkFamilies)}.deflated_sharpe_probability`)
    assert.equal(deflated.value, line[hurdleScopeOf(d.checkFamilies)].deflatedSharpeProbability)
    if (checks === 'family') {
      assert.equal(hurdleScopeOf(d.checkFamilies), 'family')
      assert.equal(line.family.completedTrials, line.thesis.completedTrials! + FAMILY_EXTRA_TRIALS)
      const sharpe = luck.find((c) => c.id === 'sharpe_above_chance')!
      assert.equal(sharpe.hurdle, Math.max(0, line.family.expectedBestSharpe!))
    } else assert.equal(hurdleScopeOf(d.checkFamilies), 'thesis')
  }
})

test('a stress block or check family outside its closed sets becomes null with its reason; the run still reads', () => {
  const bad = [
    { stress: { ...STRESS, scenarios: [SCENARIO('costs_x3', 1)] } },
    { stress: { ...STRESS, break_even: { ...STRESS.break_even, reason: 'new_reason' } } },
    { check_families: { ...FAMILIES, claim: FAMILY('claim', [CHECK('excess_after_costs', 'claim', { state: 'partly' })]) } },
    { check_families: { ...FAMILIES, claim: FAMILY('claim', [CHECK('new_claim', 'claim', {})]) } },
    { check_families: { ...FAMILIES, stress: FAMILY('stress', [CHECK('costs_x2', 'stress', { scale: 'percent' })]) } },
    // Not evaluated says why; a check judged on a point is never unclear.
    { check_families: { ...FAMILIES, stress: FAMILY('stress', [CHECK('costs_x2', 'stress', { state: 'not_evaluated', value: null, reason: null })]) } },
    { check_families: { ...FAMILIES, stress: FAMILY('stress', [CHECK('costs_x2', 'stress', { state: 'unclear', basis: 'point' })]) } },
    { check_families: { ...FAMILIES, claim: { ...FAMILIES.claim, judged_on: 'hold_out' } } },
  ]
  for (const patch of bad) {
    const d = parseDetail(detailPayload(patch))
    const key = 'stress' in patch ? 'stress' : 'checkFamilies'
    assert.equal(d[key], null, JSON.stringify(patch).slice(0, 80))
    assert.equal(d.unavailable[key], 'detail_part_unreadable')
  }
  // A built placebo family is not drawn under words it does not have yet.
  const placebo = parseDetail(detailPayload({ check_families: { ...FAMILIES, placebo: FAMILY('placebo', []), unavailable: {} } }))
  assert.equal(placebo.checkFamilies?.placebo, null)
  assert.equal(placebo.checkFamilies?.unavailable.placebo, 'detail_part_unreadable')
})

test('failed variants are read as served; a malformed entry is refused', () => {
  const r = parseTestResults(camelizeKeys(payload({ failed_variants: [{ variant_id: 'v002', failure_code: 'backtest_failed', failure_stage: 'backtest' }] })))
  assert.deepEqual(r.failedVariants, [{ variantId: 'v002', failureCode: 'backtest_failed', failureStage: 'backtest' }])
  assert.equal(parseTestResults(camelizeKeys(payload())).failedVariants, undefined)
  assert.throws(() => parseTestResults(camelizeKeys(payload({ failed_variants: [{ variant_id: 'v002' }] }))), ModelLabError)
})

test('every reason a check, a stress row or a refused keep carries has words', () => {
  const codes = ['no_rows', 'simulation_failed', 'no_benchmark', 'excess_negative_at_zero_cost', 'beyond_grid', 'too_few_days', 'intervals_not_served', 'chance_line_not_served',
    'no_interval', 'too_few_seeds', 'no_assumed_cost', 'model_seed_has_no_effect', 'no_model_trained', 'check_policy_invalid', 'check_policy_version_unknown', 'not_requested',
    'run_not_completed', 'results_expired', 'internal_plan_required', 'guard_does_not_hold', 'guard_not_evaluated', 'guards_incomplete']
  const unknown = reasonText(undefined)
  for (const code of codes) assert.notEqual(reasonText(code), unknown, code)
})

test('fixture checks and stress satisfy the same check as the platform; trials raise the bar with a why', async () => {
  resetFixtureWorld()
  for (const checks of ['served', 'trials'] as const) {
    // The luck rows (sharpe above chance) are judged on the internal plan only (ENG-352).
    const source = new FixtureSource({ ...DEFAULT_FIXTURE_STATE, plan: 'internal', detail: 'v2', checks })
    const results = await source.getTestResults(resultsId('set-1'))
    const d = parseVariantDetail(snakeAndBack(await source.getVariantDetail(results.id, results.variants[0].id)))
    assert.ok(d.stress && d.checkFamilies, checks)
    const families = d.checkFamilies
    for (const f of [families.claim, families.stress]) assert.equal(f.counts.checks, f.checks.length)
    if (checks === 'trials') {
      const sharpe = families.claim.checks.find((c) => c.id === 'sharpe_above_chance')!
      assert.notEqual(sharpe.state, 'holds')
      assert.equal(sharpe.why, 'hurdle_rose_with_trials')
      assert.equal(sharpe.hurdleSource, 'best_of_n_by_chance')
    }
  }
  // Bundle v1 has no stress members: every stress check is not evaluated, never a pass.
  const v1 = new FixtureSource({ ...DEFAULT_FIXTURE_STATE, detail: 'v1' })
  const results = await v1.getTestResults(resultsId('set-1'))
  const d = await v1.getVariantDetail(results.id, results.variants[0].id)
  assert.equal(d.stress, null)
  assert.ok(d.checkFamilies?.stress.checks.every((c) => c.state === 'not_evaluated'))
})

test('a fixture keep is judged on the guards, recorded once, and becomes the standing', async () => {
  resetFixtureWorld()
  const id = (await new FixtureSource().getThesis(specId('cheap'))).tests[0].id
  // Keeping stays on the internal plan (finance-backend `MINIMUM_PLAN.keep`): Free and Pro are refused with main's word.
  for (const plan of ['free', 'pro'] as const) {
    const gated = await new FixtureSource({ ...DEFAULT_FIXTURE_STATE, plan, detail: 'v2' }).keepVariant(id, 'v001')
    assert.deepEqual(gated, { outcome: 'refused', reason: 'internal_plan_required', guards: [] })
  }
  const refused = await new FixtureSource({ ...DEFAULT_FIXTURE_STATE, plan: 'internal', detail: 'v1' }).keepVariant(id, 'v001')
  assert.equal(refused.outcome, 'refused')
  assert.ok(refused.outcome === 'refused' && refused.reason !== 'guard_does_not_hold' ? refused.guards.some((g) => g.id === 'traded_after_signal') : true)
  const source = new FixtureSource({ ...DEFAULT_FIXTURE_STATE, plan: 'internal', detail: 'v2' })
  const guards = (await source.getTestResults(id)).variants[0].checks!.guards
  const kept = await source.keepVariant(id, 'v001')
  if (guards.every((g) => g.state === 'holds')) {
    assert.equal(kept.outcome, 'kept')
    assert.equal((await source.keepVariant(id, 'v001')).outcome === 'kept' && !(await source.keepVariant(id, 'v001') as { created: boolean }).created, true)
    assert.equal((await source.getThesis(specId('cheap'))).standing?.variantId, 'v001')
    assert.equal((await source.getTestResults(id)).kept?.variantId, 'v001')
  } else {
    assert.equal(kept.outcome, 'refused')
  }
})

function snakeAndBack(value: unknown) {
  return camelizeKeys(JSON.parse(JSON.stringify(snakeizeKeys(value))))
}

/*
 * The signal test (kind K1, finance-backend B4.3 `SignalTestBlock`, contract signal_test.v1),
 * in the snake_case `app/model_lab_signal.signal_test_block` serves. No route serves it yet:
 * the parser reads it from the variant detail and the envelope's kind, additively.
 */
const BACKEND_EXAMPLE = {
  contract: 'signal_test.v1',
  method: { buckets: 10, bucketing: 'trailing_percentile_per_ticker', rank_ic: 'time_series_per_ticker', pooled_rank_ic: 'mean_over_tickers', forward_return: 'close_to_close', independent_windows: 'distinct_dates_over_horizon', sample: 'same_rows_as_staircase' },
  horizons: [{
    horizon_days: 5, rank_ic: 0.174, rank_ic_interval: null, observations: 996, independent_windows: 66, first_date: '2020-03-30', last_date: '2021-07-06', top_minus_bottom: 1.341, top_minus_bottom_interval: null, monotonicity: 0.964,
    tickers: [
      { ticker: 'AAA', rank_ic: 0.181, observations: 332, independent_windows: 66, first_date: '2020-03-30', last_date: '2021-07-06' },
      { ticker: 'DDD', rank_ic: null, observations: 0, independent_windows: 0, first_date: null, last_date: null },
    ],
  }],
  staircase: [{ horizon_days: 5, bars: Array.from({ length: 10 }, (_, k) => ({
    bucket: k + 1, lower_percentile: k / 10, upper_percentile: (k + 1) / 10, observations: k === 9 ? 0 : 100, dates: k === 9 ? 0 : 88,
    mean_forward_return: k === 9 ? null : -0.828 + k * 0.15, mean_forward_return_interval: null, median_forward_return: k === 9 ? null : -1.028 + k * 0.1, hit_rate: k === 9 ? null : 0.37,
  })) }],
  does_not_apply: { layers: ['prediction', 'portfolio'], reason: 'no_model_trained_no_positions_simulated' },
  unavailable: {
    'horizons.rank_ic_interval': 'intervals_not_built', 'horizons.top_minus_bottom_interval': 'intervals_not_built', 'staircase.mean_forward_return_interval': 'intervals_not_built',
    'horizons[h=5].tickers[DDD].rank_ic': 'no_observations', 'staircase[h=5].bars[b=10].stats': 'no_observations',
  },
}
type Block = typeof BACKEND_EXAMPLE
const withBlock = (patch: (b: Block) => unknown) => parseDetail(detailPayload({ signal_test: patch(structuredClone(BACKEND_EXAMPLE)) }))

test('a signal test envelope is read; a strategy envelope reads as before; another kind is still refused', () => {
  const signal = { ...VARIANT_ENVELOPE, kind: 'signal_test', layers: ['data', 'signal'] }
  const read = parse(payload({ envelope: TEST_ENVELOPE, variants: [variant({ envelope: signal, series: null, unavailable: { series: 'not_exported' } })], dimensions: [] }))
  assert.equal(read.variants[0].envelope?.kind, 'signal_test')
  assert.deepEqual(read.variants[0].envelope?.layers, ['data', 'signal'])
  assert.equal(parse(payload({ variants: [variant({ envelope: VARIANT_ENVELOPE })] })).variants[0].envelope?.kind, 'strategy_backtest')
  refused(payload({ variants: [variant({ envelope: { ...VARIANT_ENVELOPE, kind: 'factor_test' } })] }))
})

test('the signal test block is read as served, with every reason under its own key', () => {
  const d = withBlock((b) => b)
  const sig = d.signalTest!
  assert.deepEqual(d.unavailable, {})
  assert.equal(sig.contract, 'signal_test.v1')
  assert.equal(sig.method?.pooledRankIc, 'mean_over_tickers')
  assert.equal(sig.horizons?.[0].rankIc, 0.174)
  assert.equal(sig.horizons?.[0].independentWindows, 66)
  assert.equal(sig.horizons?.[0].tickers[1].rankIc, null)
  assert.equal(sig.staircase?.[0].bars.length, 10)
  assert.equal(sig.staircase?.[0].bars[9].meanForwardReturn, null)
  assert.deepEqual(sig.doesNotApply, { layers: ['prediction', 'portfolio'], reason: 'no_model_trained_no_positions_simulated' })
  assert.equal(signalWhy(sig, signalKeys.stats(5, 10)), 'no_observations')
  assert.equal(reasonWord(signalWhy(sig, signalKeys.stats(5, 10))), 'Not calculated')
  assert.deepEqual(signalTickers(sig.horizons!), ['AAA', 'DDD'])
  // A strategy detail carries no block and reads exactly as before.
  assert.equal('signalTest' in parseDetail(detailPayload()), false)
})

test('slice 4 method facts read in words at every depth: the price basis, the day it is as of, the lag', () => {
  const served = { ...BACKEND_EXAMPLE, method: { ...BACKEND_EXAMPLE.method, price_basis: 'total_return_adjusted_close', price_adjusted_as_of: '2021-07-06', lag_days: 1 } }
  const sig = parseDetail(detailPayload({ signal_test: served })).signalTest!
  const facts = Object.fromEntries(methodFacts(sig.method!).map((f) => [f.key, [f.label, f.value]]))
  assert.deepEqual(facts.priceBasis, ['Prices', 'Close adjusted for splits and dividends (total return)'])
  assert.deepEqual(facts.priceAdjustedAsOf, ['Adjusted as of', 'Jul 6, 2021'])
  assert.deepEqual(facts.lagDays, ['Input known', '1 trading day before'])
  assert.equal(priceBasisWords(sig.method), 'close adjusted for splits and dividends, as of Jul 6, 2021')
  // Only what is served: no date without one, nothing without a basis.
  assert.equal(priceBasisWords({ priceBasis: 'total_return_adjusted_close' }), 'close adjusted for splits and dividends')
  assert.equal(priceBasisWords({ priceAdjustedAsOf: '2021-07-06' }), null)
  assert.equal(priceBasisWords(null), null)
})

test('every reason slice 4 serves, or keeps on the durable row, has words', () => {
  const served = ['not_exported', 'not_built', 'not_recorded', 'durable_result_not_recorded', 'internal_plan_required', 'not_reported', 'entities_not_recorded', 'no_observations', 'results_expired', 'detail_part_unreadable', 'bundle_unavailable', 'bundle_unreadable', 'bundle_read_deadline', 'bundle_not_published', 'engine_default_not_recorded']
  const durable = ['no_model_trained', 'no_model_audit', 'no_positions_simulated', 'distinct_dates_not_exported']
  for (const reason of [...served, ...durable]) assert.notEqual(reasonText(reason), 'No reason given.', reason)
  assert.equal(reasonWord('no_positions_simulated'), 'No positions')
  assert.equal(reasonText('no_model_trained'), 'No model was trained in this run.')
})

test('the signal fixture is the shape slice 4 serves, and the strict parsers read it', async () => {
  const source = new FixtureSource(DEFAULT_FIXTURE_STATE)
  const results = parseTestResults(await source.getTestResults(signalTestId()))
  const v = results.variants[0]
  assert.equal(v.returnBasis, 'total_return')
  assert.equal(v.envelope?.returnBasis, 'total_return')
  // The finer reasons of decision 5, served in place of `not_exported` (finance-backend #161, fix round 1).
  const vWhy = v.unavailable as Record<string, string>
  assert.equal(vWhy.matchesLabelBasis, 'no_model_trained')
  for (const figure of ['excessPoints', 'netReturn', 'grossReturn', 'sharpe', 'hitRate', 'series', 'benchmarkDaysTotal']) assert.equal(vWhy[figure], 'no_positions_simulated', figure)
  assert.equal(results.unavailable.dates, 'no_positions_simulated')
  assert.equal(v.envelope?.receipt?.seed, null)
  assert.equal(v.envelope?.unavailable['receipt.seed'], 'no_model_trained')
  assert.equal(v.envelope?.effectivePeriod.tradingDays, null)
  assert.equal(v.envelope?.unavailable['effectivePeriod.tradingDays'], 'distinct_dates_not_exported')
  for (const k of ['benchmarkSymbol', 'benchmarkType', 'costsEnabled', 'transactionCostBps', 'slippageBps', 'executionMode', 'cashRate']) assert.equal(v.envelope?.unavailable[`assumptions.${k}`], 'no_positions_simulated', k)
  assert.equal(vWhy.checks, 'not_built')
  assert.equal(vWhy.intervals, 'not_built')
  assert.equal(results.unavailable.benchmarkSeries, 'no_positions_simulated')
  assert.equal(results.unavailable.chanceLine, 'not_built')
  assert.ok(!Object.values(v.envelope!.unavailable).includes('not_exported'))
  assert.ok(!Object.values(vWhy).includes('not_exported'))
  assert.equal(v.envelope?.effectivePeriod.entities, 3)
  assert.equal(results.receipt?.total, 0.1)
  assert.match(results.statement, /^Signal test: /)
  const d = parseVariantDetail(await source.getVariantDetail(results.id, v.id))
  assert.equal(d.returnBasis, 'total_return')
  const expected: Record<string, string> = {
    monthly: 'no_positions_simulated', calendarYears: 'no_positions_simulated', drawdownEpisodes: 'no_positions_simulated', costGrid: 'no_positions_simulated',
    signalActions: 'no_positions_simulated', timing: 'no_positions_simulated', namedEpisodes: 'no_positions_simulated', stress: 'no_positions_simulated',
    folds: 'no_model_trained', importance: 'no_model_trained', trainingRows: 'no_model_trained', prediction: 'no_model_trained',
    rowsByFilter: 'no_model_trained', seedVariance: 'no_model_trained', matchesLabelBasis: 'no_model_trained',
    leakageAudit: 'no_model_audit', 'series.netEquity': 'no_positions_simulated',
  }
  for (const [member, reason] of Object.entries(expected)) assert.equal(d.unavailable[member], reason, member)
  for (const member of ['rowsByFilter', 'timing', 'leakageAudit', 'prediction'] as const) assert.equal(d[member], null)
  // No strategy field is left on the generic reason, and every finer one has words.
  assert.ok(!Object.values(d.unavailable).includes('not_exported'))
  for (const reason of new Set([...Object.values(d.unavailable), ...Object.values(vWhy), ...Object.values(v.envelope!.unavailable)])) assert.notEqual(reasonText(reason), 'No reason given.', reason)
  assert.deepEqual(Object.keys(d.signalTest!.method!).slice(-3), ['priceBasis', 'priceAdjustedAsOf', 'lagDays'])
})

test('every value finance-backend declares closed for the block is read, with words', () => {
  for (const layers of [['prediction'], ['portfolio'], ['prediction', 'portfolio'], []]) {
    const d = withBlock((b) => ({ ...b, does_not_apply: { ...b.does_not_apply, layers } }))
    assert.deepEqual(d.signalTest?.doesNotApply?.layers, layers)
  }
  assert.equal(notExercisedWords(withBlock((b) => b).signalTest, ['prediction', 'portfolio']), 'No model was trained, no positions were simulated.')
  for (const reason of ['no_observations', 'insufficient_observations', 'constant_signal', 'constant_return', 'intervals_not_built']) {
    const d = withBlock((b) => ({ ...b, unavailable: { ...b.unavailable, 'horizons[h=5].tickers[DDD].rank_ic': reason } }))
    const why = signalWhy(d.signalTest!, signalKeys.ticker(5, 'DDD'))
    assert.equal(why, reason)
    assert.notEqual(reasonText(why), 'No reason given.', reason)
  }
  assert.equal(reasonWord('intervals_not_built'), 'Not built yet')
})

/* One value outside a closed set, or a part that does not fit, nulls only that part. */
const SIGNAL_BROKEN: readonly (readonly [string, 'method' | 'horizons' | 'staircase' | 'doesNotApply', (b: Block) => unknown])[] = [
  ['layer', 'doesNotApply', (b) => ({ ...b, does_not_apply: { ...b.does_not_apply, layers: ['execution'] } })],
  ['does-not-apply reason', 'doesNotApply', (b) => ({ ...b, does_not_apply: { ...b.does_not_apply, reason: 'no_model_trained' } })],
  ['bucket', 'staircase', (b) => { b.staircase[0].bars[3].bucket = 7; return b }],
  ['bar count', 'staircase', (b) => { b.staircase[0].bars.pop(); return b }],
  ['bar with half its statistics', 'staircase', (b) => { (b.staircase[0].bars[0] as Record<string, unknown>).hit_rate = null; return b }],
  ['rank IC above 1', 'horizons', (b) => { b.horizons[0].rank_ic = 1.4; return b }],
  ['interval shape', 'horizons', (b) => { (b.horizons[0] as Record<string, unknown>).rank_ic_interval = { lower: 0.1, upper: 0.2 }; return b }],
  ['ticker count', 'horizons', (b) => { b.horizons[0].tickers[0].observations = -1; return b }],
  ['method value', 'method', (b) => ({ ...b, method: { ...b.method, buckets: 10.5 } })],
]

for (const [name, part, patch] of SIGNAL_BROKEN) {
  test(`signal test: an unknown ${name} nulls only ${part}, with its reason`, () => {
    const d = withBlock(patch)
    const sig = d.signalTest!
    assert.equal(sig[part], null)
    assert.equal(sig.unavailable[part], 'detail_part_unreadable')
    assert.equal(reasonText(signalWhy(sig, part)), 'This part of the run cannot be read.')
    for (const other of (['method', 'horizons', 'staircase', 'doesNotApply'] as const).filter((p) => p !== part)) assert.ok(sig[other], `${name}: ${other}`)
    assert.deepEqual(d.unavailable, {})
  })
}

test('signal test: another contract version or a broken reason map nulls the block only, never the page', () => {
  for (const patch of [(b: Block) => ({ ...b, contract: 'signal_test.v2' }), (b: Block) => ({ ...b, unavailable: { 'horizons.rank_ic_interval': 3 } }), () => 'block']) {
    const d = parseDetail(detailPayload({ signal_test: patch(structuredClone(BACKEND_EXAMPLE)), benchmark_symbol: 'QQQ' }))
    assert.equal(d.signalTest, null)
    assert.deepEqual(d.unavailable, { signalTest: 'detail_part_unreadable' })
    assert.equal(d.benchmarkSymbol, 'QQQ')
  }
  // Null with its reason, as a route would serve a block it could not build.
  assert.equal(parseDetail(detailPayload({ signal_test: null, unavailable: { signal_test: 'bundle_unreadable' } })).unavailable.signalTest, 'bundle_unreadable')
})

test('signal test: a reason outside the closed set is not printed; it reads as an unreadable part', () => {
  const d = withBlock((b) => ({ ...b, unavailable: { ...b.unavailable, 'staircase[h=5].bars[b=10].stats': 'bucket_skipped' } }))
  assert.equal(signalWhy(d.signalTest!, signalKeys.stats(5, 10)), 'detail_part_unreadable')
  assert.equal(d.signalTest!.unavailable[signalKeys.ticker(5, 'DDD')], 'no_observations')
  assert.ok(d.signalTest!.staircase && d.signalTest!.horizons)
})

test('signal test: null intervals say intervals_not_built; a served pair is read and kept on the scale', () => {
  const sig = withBlock((b) => b).signalTest!
  for (const key of [signalKeys.barInterval, signalKeys.icInterval, signalKeys.spreadInterval]) assert.equal(sig.unavailable[key], 'intervals_not_built', key)
  assert.deepEqual([signalKeys.barInterval, signalKeys.icInterval, signalKeys.spreadInterval], ['staircase.meanForwardReturnInterval', 'horizons.rankIcInterval', 'horizons.topMinusBottomInterval'])
  assert.equal(sig.horizons![0].rankIcInterval, null)
  assert.equal(sig.staircase![0].bars[0].meanForwardReturnInterval, null)
  const served = withBlock((b) => {
    (b.horizons[0] as Record<string, unknown>).rank_ic_interval = [0.05, 0.41];
    (b.staircase[0].bars[0] as Record<string, unknown>).mean_forward_return_interval = [-3.5, 0.4]
    return b
  }).signalTest!
  assert.deepEqual(served.horizons![0].rankIcInterval, [0.05, 0.41])
  assert.ok(stairScale(served.staircase!).lo <= -3.5)
  assert.ok(icScale(served.horizons!, false) >= 0.41)
  assert.equal(withBlock((b) => { (b.horizons[0] as Record<string, unknown>).rank_ic_interval = [0.4, 0.1]; return b }).signalTest!.horizons, null)
})

test('signal test: each null per-ticker rank IC has its own reason, under the key the edge camelizes', () => {
  const sig = withBlock((b) => {
    b.horizons[0].tickers.push({ ticker: 'brk_b', rank_ic: null, observations: 40, independent_windows: 1, first_date: '2020-03-30', last_date: '2020-05-27' })
    return { ...b, unavailable: { ...b.unavailable, 'horizons[h=5].tickers[brk_b].rank_ic': 'insufficient_observations' } }
  }).signalTest!
  assert.equal(signalWhy(sig, signalKeys.ticker(5, 'DDD')), 'no_observations')
  assert.equal(reasonText(signalWhy(sig, signalKeys.ticker(5, 'DDD'))), 'No rows fell here.')
  // A ticker with an underscore is camelized inside the key exactly as the edge does it.
  assert.equal(signalWhy(sig, signalKeys.ticker(5, 'brk_b')), 'insufficient_observations')
  assert.equal(signalWhy(sig, signalKeys.ticker(5, 'AAA')), 'not_recorded')
})

test('the signal fixture is the backend shape: it passes the same edge and parser, and its run reads as K1', async () => {
  const served = servedSignalBlock()
  const direct = parseDetail(detailPayload({ signal_test: served })).signalTest!
  assert.deepEqual(direct.unavailable, Object.fromEntries(Object.entries(camelizeKeys<Record<string, unknown>>({ x: served.unavailable }).x as Record<string, string>)))
  for (const h of direct.horizons!) {
    // One sample per horizon: the bars, the stocks and the pooled row count the same rows.
    const bars = direct.staircase!.find((s) => s.horizonDays === h.horizonDays)!.bars
    assert.equal(bars.reduce((a, b) => a + b.observations, 0), h.observations)
    assert.equal(h.tickers.reduce((a, t) => a + t.observations, 0), h.observations)
    for (const t of h.tickers) assert.equal(t.rankIc === null, signalWhy(direct, signalKeys.ticker(h.horizonDays, t.ticker)) !== 'not_recorded')
  }
  const source = new FixtureSource(DEFAULT_FIXTURE_STATE)
  const results = parseTestResults(camelizeKeys(snakeizeKeys(await source.getTestResults(signalTestId()))))
  const v = results.variants[0]
  assert.equal(v.envelope?.kind, 'signal_test')
  const detail = parseVariantDetail(await source.getVariantDetail(results.id, v.id))
  assert.ok(detail.signalTest?.staircase?.length === 3)
  assert.ok(isSignalRun(v.envelope, detail))
  assert.deepEqual(notExercised(detail.signalTest, v.envelope), ['prediction', 'portfolio'])
  assert.equal(isSignalRun((await source.getTestResults(resultsId('set-1'))).variants[0].envelope, null), false)
})

/* Block 7 of a signal test: the lag, the past-only percentile and the separate windows, in one reading (decision 6, condition 1; FV-38). */
test('a signal test’s data facts are served values with their notes and samples, in one reading for every reader', async () => {
  const source = new FixtureSource(DEFAULT_FIXTURE_STATE)
  const results = parseTestResults(await source.getTestResults(signalTestId()))
  const block = parseVariantDetail(await source.getVariantDetail(results.id, results.variants[0].id)).signalTest!
  const why = () => 'not_recorded'
  const facts = Object.fromEntries(signalDataFacts(block, why).map((f) => [f.key, f]))
  assert.deepEqual(Object.keys(facts), ['lag', 'percentile', 'windows'])
  assert.equal(facts.lag.value, '1 trading day before')
  assert.equal(facts.percentile.value, 'From past values only')
  assert.equal(facts.windows.value, '5 days 66 · 20 days 15 · 60 days 4')
  for (const f of Object.values(facts)) assert.equal(f.reason, null, f.key)
  // What the Full mode alone used to add is in the one reading: the notes and each horizon's sample.
  assert.equal(facts.lag.note, null)
  assert.equal(facts.percentile.note, 'each stock’s own, up to that day, in 10 steps')
  assert.equal(facts.windows.note, 'Distinct days ÷ horizon')
  assert.deepEqual(facts.windows.horizons, [{ horizonDays: 5, windows: 66, observations: 996 }, { horizonDays: 20, windows: 15, observations: 951 }, { horizonDays: 60, windows: 4, observations: 308 }])
})

test('a missing data fact carries its reason: the lag not served, the method or the horizons unreadable, no block', () => {
  const noLag = withBlock((b) => b).signalTest!
  assert.equal(noLag.method?.lagDays, undefined)
  const [lag, percentile] = signalDataFacts(noLag, () => 'detail_part_unreadable')
  assert.equal(lag.value, null)
  assert.equal(lag.reason, 'not_recorded')
  assert.equal(percentile.value, 'From past values only')
  // `method` is open text: another bucketing is shown as written, never as "past values only".
  const other = withBlock((b) => ({ ...b, method: { ...b.method, bucketing: 'whole_sample' } })).signalTest!
  assert.equal(signalDataFacts(other, () => 'not_recorded')[1].value, 'whole sample')
  assert.equal(signalDataFacts(other, () => 'not_recorded')[1].note, null)
  const broken = withBlock((b) => ({ ...b, method: { ...b.method, buckets: 10.5 }, horizons: [{ ...b.horizons[0], rank_ic: 2 }] })).signalTest!
  assert.equal(broken.method, null)
  assert.equal(broken.horizons, null)
  const facts = signalDataFacts(broken, (part) => broken.unavailable[part] ?? 'not_recorded')
  for (const f of facts) {
    assert.equal(f.value, null, f.key)
    assert.equal(f.reason, 'detail_part_unreadable', f.key)
    assert.equal(f.note, null, f.key)
  }
  for (const f of signalDataFacts(null, () => 'envelope_not_served')) assert.equal(f.reason, 'envelope_not_served', f.key)
})

/* FV-19 on "Period used", for every run kind: a day count, or the mark with its reason. */
test('the period used names why it has no day count, on a strategy run and on a signal test', async () => {
  const strategy = parse(payload({ variants: [variant({ envelope: VARIANT_ENVELOPE })] })).variants[0]
  assert.equal(periodDaysWhy(strategy.envelope, strategy.unavailable), null)
  const noCount = parse(payload({ variants: [variant({ envelope: { ...VARIANT_ENVELOPE, effective_period: { ...VARIANT_ENVELOPE.effective_period, trading_days: null }, unavailable: { 'effective_period.trading_days': 'trading_days_not_recorded' } } })] })).variants[0]
  assert.equal(noCount.envelope?.effectivePeriod.tradingDays, null)
  assert.equal(periodDaysWhy(noCount.envelope, noCount.unavailable), 'trading_days_not_recorded')
  const unnamed = parse(payload({ variants: [variant({ envelope: { ...VARIANT_ENVELOPE, effective_period: { ...VARIANT_ENVELOPE.effective_period, trading_days: null } } })] })).variants[0]
  assert.equal(periodDaysWhy(unnamed.envelope, unnamed.unavailable), 'not_recorded')
  // An older backend serves no envelope: the range comes from the dates, and the count's reason is the envelope's.
  const older = parse(payload({ variants: [variant({})] })).variants[0]
  assert.equal(older.envelope ?? null, null)
  assert.equal(periodDaysWhy(older.envelope, older.unavailable), older.unavailable.envelope ?? 'envelope_not_served')
  const source = new FixtureSource(DEFAULT_FIXTURE_STATE)
  const signal = parseTestResults(await source.getTestResults(signalTestId())).variants[0]
  const why = periodDaysWhy(signal.envelope, signal.unavailable)
  assert.equal(why, 'distinct_dates_not_exported')
  assert.equal(reasonText(why!), 'Only separate windows were counted, not days.')
})

test('a run in progress reads as a signal test from its stages, never as a trained model', () => {
  const stage = (index: number, name: string) => ({ index, name, owner: name, detail: '', skipped: false })
  assert.equal(isSignalProgress({ stages: [stage(0, 'Data'), stage(1, 'Signal test'), stage(2, 'Results')] }), true)
  assert.equal(isSignalProgress({ stages: ['Data', 'Model', 'Rules', 'Simulation', 'Results'].map((name, i) => stage(i, name)) }), false)
  assert.equal(isSignalProgress({ stages: [] }), false)
})

/* ---------- hold-out (finance-backend #162, B3.1; plan F3.1) ---------- */

const OPENING = {
  test_id: 't', variant_id: 'v001', keep_index: 1, opened_by: 'u', opened_at: '2026-12-04T10:00:00+00:00',
  from: '2025-10-01', to: '2026-09-30', configurations_seen: 4, seen_before: false,
}
const SEALED = { status: 'sealed', reason: 'not_opened', applied: true, months: 12, from: '2025-10-01', to: '2026-09-30', seen_before: false, opened: null, results: null }

test('the hold-out reads strictly what it serves and stays additive for older answers', () => {
  // An older backend: only status, reason and applied.
  assert.equal(parse(payload()).holdOut.applied, false)
  const sealed = parse(payload({ hold_out: SEALED })).holdOut
  assert.equal(sealed.status, 'sealed')
  assert.equal(sealed.from, '2025-10-01')
  assert.equal(sealed.seenBefore, false)
  const opened = parse(payload({ hold_out: { ...SEALED, status: 'opened', reason: 'opened_once', opened: OPENING, results: { variant_id: 'v001', trading_days: 251, metrics: { sharpe: 1.5, total_return: 0.04, excess_points: null } } } })).holdOut
  assert.equal(opened.opened?.configurationsSeen, 4)
  assert.equal(opened.results?.metrics.sharpe, 1.5)
  assert.equal(opened.results?.metrics.totalReturn, 0.04)
  // A run that asked for one but had too little history keeps nothing apart and says so.
  assert.equal(parse(payload({ hold_out: { status: 'not_available', reason: 'not_enough_history', applied: false, months: 12, from: null, to: null, seen_before: null, opened: null, results: null } })).holdOut.reason, 'not_enough_history')
  // A field present in the wrong shape, or a known status that disagrees with its fields, fails the page.
  refused(payload({ hold_out: { ...SEALED, from: 'soon' } }))
  refused(payload({ hold_out: { ...SEALED, seen_before: 'yes' } }))
  refused(payload({ hold_out: { ...SEALED, applied: false } }))
  refused(payload({ hold_out: { ...SEALED, status: 'opened', reason: 'opened_once' } }))
  refused(payload({ hold_out: { ...SEALED, status: 'opened', reason: 'opened_once', opened: { ...OPENING, configurations_seen: -1 } } }))
  refused(payload({ hold_out: { ...SEALED, results: { variant_id: 'v001', trading_days: 1, metrics: { sharpe: 'high' } } } }))
})

test('a hold-out opened by a run deleted since stays opened, and names no run', async () => {
  const { holdOutRefusal } = await import('../lib/model-lab/backend-source')
  const { holdOutPhase, openings } = await import('../lib/model-lab/holdout')
  const nobody = { ...OPENING, test_id: null, variant_id: null, keep_index: null }
  const holdOut = parse(payload({ hold_out: { ...SEALED, status: 'opened', reason: 'opened_once', opened: nobody } })).holdOut
  assert.equal(holdOutPhase(holdOut), 'opened')
  assert.deepEqual(openings(holdOut).map((o) => [o.testId, o.variantId, o.keepIndex, o.openedAt]), [[null, null, null, OPENING.opened_at]])
  // Asking to open it again says the day it was opened, as it does for a run that is still there.
  const again = holdOutRefusal({ reason: 'holdout_already_opened', opened: nobody })
  assert.ok(again?.outcome === 'refused' && again.opened?.openedAt === OPENING.opened_at && again.opened.testId === null)
  for (const odd of [{ test_id: 7 }, { variant_id: 7 }, { keep_index: -1 }, { opened_at: null }, { configurations_seen: null }]) refused(payload({ hold_out: { ...SEALED, status: 'opened', reason: 'opened_once', opened: { ...nobody, ...odd } } }))
  const { keep_index, ...absent } = OPENING
  assert.equal(keep_index, 1)
  refused(payload({ hold_out: { ...SEALED, status: 'opened', reason: 'opened_once', opened: absent } }))
})

test('a claim is judged a second time on the sealed numbers, one point against the plain threshold', async () => {
  const { secondJudgment, holdOutPhase, periodBar, holdOutShown } = await import('../lib/model-lab/holdout')
  const check = { id: 'sharpe_above_chance', family: 'claim', state: 'unclear', value: 0.9, interval90: [0.1, 1.6], threshold: 0, hurdle: 1.1, hurdleSource: 'best_of_n_by_chance', comparison: 'gt', scale: 'sharpe', basis: 'interval', sampleSize: 500, trials: 9, evidence: 'intervals.sharpe', reason: null, why: 'hurdle_rose_with_trials' } as const
  const results = { variantId: 'v001', tradingDays: 251, metrics: { sharpe: 0.5 } }
  // Below the raised hurdle, above the plain threshold: the hold-out is one look, so no trial count raises it.
  assert.deepEqual(secondJudgment(check, results), { value: 0.5, state: 'holds', text: '0.50', why: null })
  assert.equal(secondJudgment(check, { ...results, metrics: { sharpe: -0.2 } }).state, 'does_not_hold')
  assert.equal(secondJudgment(check, { ...results, metrics: {} }).state, 'not_evaluated')
  assert.equal(secondJudgment({ ...check, id: 'deflated_sharpe', scale: 'probability', comparison: 'gte', threshold: 0.95 }, results).state, 'not_evaluated')
  assert.equal(secondJudgment(check, null).state, 'not_evaluated')
  const h = { status: 'sealed', reason: 'not_opened', applied: true, from: '2025-10-01', to: '2026-09-30' }
  assert.equal(holdOutPhase(h), 'sealed')
  assert.equal(holdOutPhase({ ...h, status: 'opened' }), 'unread')
  assert.equal(holdOutPhase({ status: 'not_available', reason: 'not_built', applied: false }), 'none')
  const bar = periodBar(h, '2019-10-01')!
  assert.ok(bar.holdShare > 0.13 && bar.holdShare < 0.15 && Math.abs(bar.publicShare + bar.holdShare - 1) < 1e-9)
  assert.equal(periodBar(h, '2026-01-01'), null)
  assert.equal(holdOutShown('fixtures'), true)
  // The backend takes a hold-out (K increment 0): the run page shows it on the platform too.
  assert.equal(holdOutShown('backend'), true)
})

test('a fixture hold-out opens once, on the kept variant only, and a later run of the family is refused', async () => {
  resetFixtureWorld()
  const kept = new FixtureSource({ ...DEFAULT_FIXTURE_STATE, plan: 'internal', holdout: 'kept' })
  const single = (await kept.getThesis(specId('winners'))).tests.find((t) => t.kind === 'single')!.id
  const before = await kept.getTestResults(single)
  assert.equal(before.holdOut.status, 'sealed')
  assert.equal(before.kept?.variantId, 'v001')
  // Opening stays on the internal plan (`MINIMUM_PLAN.hold_out_open`): Pro is refused with main's word.
  const pro = new FixtureSource({ ...DEFAULT_FIXTURE_STATE, plan: 'pro', holdout: 'kept' })
  assert.deepEqual(await pro.openHoldOut(single, 'v001'), { outcome: 'refused', reason: 'internal_plan_required', opened: null })
  const other = await new FixtureSource({ ...DEFAULT_FIXTURE_STATE, plan: 'internal', holdout: 'other' }).openHoldOut(single, 'v001')
  assert.equal(other.outcome === 'refused' && other.reason, 'variant_not_kept')
  const opened = await kept.openHoldOut(single, 'v001')
  assert.ok(opened.outcome === 'opened' && opened.created && opened.holdOut.status === 'opened' && opened.holdOut.results?.metrics.sharpe !== undefined)
  // The sealed numbers are the internal plan's (`MINIMUM_PLAN.hold_out_results`): Pro reads the opening without them.
  const proView = (await pro.getTestResults(single)).holdOut
  assert.equal(proView.status, 'opened')
  assert.equal(proView.results, null)
  const again = await kept.openHoldOut(single, 'v001')
  assert.ok(again.outcome === 'opened' && !again.created)
  // The set of the same thesis shares its family: its kept variant is refused with the opening that stands.
  const set = resultsId('set-1')
  const setKept = (await kept.getTestResults(set)).kept!.variantId
  assert.equal((await kept.getTestResults(set)).holdOut.seenBefore, true)
  const refusedOpen = await kept.openHoldOut(set, setKept)
  assert.ok(refusedOpen.outcome === 'refused' && refusedOpen.reason === 'holdout_already_opened' && refusedOpen.opened?.testId === single)
  const none = await new FixtureSource({ ...DEFAULT_FIXTURE_STATE, plan: 'internal' }).openHoldOut(single, 'v001')
  assert.equal(none.outcome === 'refused' && none.reason, 'holdout_not_kept')
})

test('timing v2 is read: bar, unit, instants with their resolution, and parts on each stop', () => {
  const d = parseDetail(detailPayload({ timing: TIMING_V2 }))
  assert.equal(d.timing?.version, 2)
  assert.deepEqual(d.timing?.bar, { frequency: '1d', session: 'regular', close: 'official', source: 'dataset_default' })
  assert.equal(d.timing?.timeUnit, 'session')
  assert.equal(d.timing?.instants?.decidedAt.localTime, '00:00')
  assert.equal(d.timing?.instants?.decidedAt.resolution, 'day')
  assert.equal(d.timing?.instants?.publishedAt.resolution, 'unknown')
  assert.equal(d.timing?.inputs?.[0].measured?.part, 'close')
  assert.equal(d.timing?.inputs?.[0].measured?.instant, null)
  assert.deepEqual(d.unavailable, {})
})

test('timing v2 keeps a precise instant only at second resolution, with its offset', () => {
  const measured = { ...TIMING_V2.inputs[0].measured, resolution: 'second', instant: '2026-12-03T21:00:00Z' }
  const d = parseDetail(detailPayload({ timing: { ...TIMING_V2, bar: { ...TIMING_V2.bar, frequency: '5m' }, inputs: [{ ...TIMING_V2.inputs[0], measured }] } }))
  assert.equal(d.timing?.inputs?.[0].measured?.instant, '2026-12-03T21:00:00Z')
  assert.equal(d.timing?.bar?.frequency, '5m')
})

test('timing v2 in words on the Checks page: the bar, the unit, each instant and how precisely it is known', () => {
  const d = parseDetail(detailPayload({ timing: TIMING_V2 }))
  assert.equal(barWords(d.timing!.bar!), 'Daily bars · regular session · official close')
  assert.equal(barWords({ frequency: '5m', session: 'extended', close: 'last_trade', source: 'dataset_manifest' }), '5-minute bars · extended hours · last trade as the close')
  // A frequency outside the backend's form is shown as written, never guessed.
  assert.equal(barWords({ frequency: '1mo', session: 'all', close: 'official', source: 'x' }), 'Bars of 1mo · all hours · official close')
  assert.equal(timeUnitWords('session'), 'Sessions: the stock’s own trading days')
  const clocks = timingClocks(d.timing!)!
  assert.deepEqual(clocks.map((c) => [c.label, c.when, c.resolution, c.convention]), [
    ['Measured', 'At the close', 'Date only', false],
    ['Published', null, 'Time not known', false],
    ['Available', null, 'Date only', false],
    // A clock time beside a date-only source is a convention (backend `resolution` "day").
    ['Decided', 'Before the open · 00:00, New York time', 'Date only', true],
    ['Traded', 'At the open', 'Date only', false],
  ])
  assert.equal(timingClocks(parseDetail(detailPayload({ timing: TIMING })).timing!), null)
})

test('timing v1 still reads, without the v2 fields', () => {
  const d = parseDetail(detailPayload({ timing: TIMING }))
  assert.equal(d.timing?.version, 1)
  assert.equal(d.timing && 'instants' in d.timing, false)
  assert.equal(d.timing?.inputs?.[0].measured?.part, undefined)
})

/* ---------- R5 units 1, 3 and 4 (finance-backend #164, #166, #173) ---------- */

const STAGE_COUNTS = { version: 1, variants: 27, data: 1, features: 1, labels: 1, trainings: 3, predictions: 3, rule_sets: 9, simulations: 27, evaluations: 27, distinct_variants: 27, duplicates: [] }
const SET_RESULTS = {
  version: 1, base_variant_id: 'v001', distinct_results: 25, kept_variant_id: 'v014', kept_picked_after_results: true,
  picked_forward: {
    method: 'expanding_window_best_net_return', first_step: 'base_variant', switching_costs: 'not_charged', step_days: 63,
    picks: [{ from_date: '2026-04-01', variant_id: 'v014' }], switches: 1, series: [1, 1.02],
    net_return: { point: 4.1, interval_90: [-9.3, 17.2] }, sharpe: { point: 0.41, interval_90: [-0.3, 1.1] },
  },
  overfit_probability: { probability: 0.38, median_logit: 0.31 },
  joint_bar: { bar_sharpe: 1.31, best_variant_id: 'v014', best_sharpe: 1.18, clears_bar: false, p_value: 0.08 },
  unavailable: {},
}

test('stage counts, stage keys, counted trials and honest set results are read as served', () => {
  const r = parse(payload({
    stage_counts: STAGE_COUNTS,
    set_results: SET_RESULTS,
    variants: [variant({ stage_keys: { data: 'a', training: 'b' } })],
  }))
  assert.equal(r.stageCounts?.trainings, 3)
  assert.equal(r.stageCounts?.ruleSets, 9)
  assert.equal(r.setResults?.pickedForward?.netReturn.point, 4.1)
  assert.deepEqual(r.setResults?.pickedForward?.picks, [{ fromDate: '2026-04-01', variantId: 'v014' }])
  assert.equal(r.setResults?.overfitProbability?.probability, 0.38)
  assert.equal(r.setResults?.jointBar?.barSharpe, 1.31)
  assert.equal(r.setResults?.keptPickedAfterResults, true)
  // Absent (an older backend) stays absent; null keeps its reason.
  const old = parse(payload())
  assert.equal(old.stageCounts, undefined)
  assert.equal(old.setResults, undefined)
  const none = parse(payload({ set_results: null, unavailable: { set_results: 'single_variant' } }))
  assert.equal(none.setResults, null)
  assert.equal(reasonWord(none.unavailable.setResults), 'Not calculated')
})

test('set results v2 read the picked-forward line with its expanded percentile', () => {
  const V2 = { ...SET_RESULTS.picked_forward, interval_rule: 'expanded_percentile', label_horizon_days: 20, independent_blocks: 8.4, interval_tail: 0.0262 }
  const r = parse(payload({ set_results: { ...SET_RESULTS, version: 2, picked_forward: V2 } }))
  assert.equal(r.setResults?.version, 2)
  assert.equal(r.setResults?.pickedForward?.intervalTail, 0.0262)
  assert.equal(r.setResults?.pickedForward?.independentBlocks, 8.4)
  assert.deepEqual(r.setResults?.pickedForward?.netReturn.interval90, [-9.3, 17.2])
  // A v2 line without its rule, or with a tail above 5%, is that part alone unreadable.
  for (const bad of [SET_RESULTS.picked_forward, { ...V2, interval_tail: 0.06 }, { ...V2, independent_blocks: 13 }]) {
    const p = parse(payload({ set_results: { ...SET_RESULTS, version: 2, picked_forward: bad } }))
    assert.equal(p.setResults?.pickedForward, null)
    assert.equal(p.setResults?.unavailable.pickedForward, 'detail_part_unreadable')
    assert.equal(p.setResults?.jointBar?.barSharpe, 1.31)
  }
})

test('a new block that does not fit becomes null with its reason; the results still read', () => {
  const bad = parse(payload({ stage_counts: { ...STAGE_COUNTS, rule_sets: -1 }, set_results: { ...SET_RESULTS, version: 3 } }))
  assert.equal(bad.stageCounts, null)
  assert.equal(bad.unavailable.stageCounts, 'detail_part_unreadable')
  assert.equal(bad.setResults, null)
  assert.equal(bad.unavailable.setResults, 'detail_part_unreadable')
  // One part off: that part alone is null with its reason.
  const part = parse(payload({ set_results: { ...SET_RESULTS, joint_bar: { bar_sharpe: 'high' } } }))
  assert.equal(part.setResults?.jointBar, null)
  assert.equal(part.setResults?.unavailable.jointBar, 'detail_part_unreadable')
  assert.equal(part.setResults?.overfitProbability?.probability, 0.38)
})

test('the prediction checks of policy v2 (B2.12) are accepted, a calibration gap below its limit included', () => {
  const skill = CHECK('skill_above_base_rate', 'claim', { value: 0.05, interval_90: [0.011, 0.089], basis: 'interval', scale: 'skill_score', reason: null, hurdle: 0.02, hurdle_source: 'best_of_n_by_chance', trials: 4 })
  const calibrated = CHECK('calibrated', 'claim', { value: 0.021, interval_90: [0.012, 0.043], basis: 'interval', scale: 'probability_gap', comparison: 'lt', threshold: 0.05, hurdle: 0.05, reason: null })
  const perFold = CHECK('skill_positive_per_fold', 'stress', { value: 0.75, scale: 'share_of_folds', comparison: 'gte', threshold: 0.75, hurdle: 0.75, sample_size: 8 })
  const d = parseDetail(detailPayload({ stress: STRESS, check_families: { ...FAMILIES, policy: { ...FAMILIES.policy, version: 2 }, claim: FAMILY('claim', [skill, calibrated]), stress: FAMILY('stress', [perFold]) } }))
  const f = d.checkFamilies!
  assert.deepEqual(f.claim.checks.map((c) => [c.id, c.scale, c.comparison]), [['skill_above_base_rate', 'skill_score', 'gt'], ['calibrated', 'probability_gap', 'lt']])
  assert.equal(f.stress.checks[0].id, 'skill_positive_per_fold')
  // A prediction check under the wrong family still does not fit.
  const wrong = parseDetail(detailPayload({ check_families: { ...FAMILIES, stress: FAMILY('stress', [CHECK('calibrated', 'stress', {})]) } }))
  assert.equal(wrong.checkFamilies, null)
})

test('the claim cap of R5 D6 is accepted: picked_after_results, unclear on a point, the family flag', () => {
  const capped = CHECK('excess_after_costs', 'claim', { state: 'unclear', basis: 'point', why: 'picked_after_results' })
  const d = parseDetail(detailPayload({ stress: STRESS, check_families: { ...FAMILIES, claim: FAMILY('claim', [capped], { picked_after_results: true }), stress: FAMILY('stress', FAMILIES.stress.checks, { picked_after_results: null }) } }))
  const claim = d.checkFamilies!.claim
  assert.equal(claim.pickedAfterResults, true)
  assert.deepEqual(claim.checks.map((c) => [c.state, c.basis, c.why]), [['unclear', 'point', 'picked_after_results']])
  // Any other reason for an unclear point still does not fit.
  const other = parseDetail(detailPayload({ check_families: { ...FAMILIES, claim: FAMILY('claim', [CHECK('excess_after_costs', 'claim', { state: 'unclear', basis: 'point', why: 'other' })]) } }))
  assert.equal(other.checkFamilies, null)
  const flag = parseDetail(detailPayload({ check_families: { ...FAMILIES, claim: { ...FAMILIES.claim, picked_after_results: 'yes' } } }))
  assert.equal(flag.checkFamilies, null)
})

test('the ledger reads its counted trials, and drops them alone when they do not fit', () => {
  const ledger = (thesis: Record<string, unknown>) => ({ operator: 'sweep', ledger: { trial_index_in_thesis: 2, set_size: 27, thesis, family: null }, unavailable: {} })
  const r = parse(payload({ envelope: ledger({ completed: 30, failed: 1, distinct_served_results: 26, unserved_completed_slots: 2, counted_trials: 28 }) }))
  assert.equal(r.envelope?.ledger.thesis?.distinctServedResults, 26)
  // ENG-828: the search's configurations, counted in counted_trials; drawn as "38 from the search".
  const searched = parse(payload({ envelope: ledger({ completed: 30, failed: 1, distinct_served_results: 26, unserved_completed_slots: 2, search_trials: 38, counted_trials: 66 }) }))
  assert.equal(searchTrialsOf(searched.envelope?.ledger.thesis), 38)
  assert.equal(searchedText(searched.envelope?.ledger.thesis), '38 from the search')
  assert.equal(searchedText(r.envelope?.ledger.thesis), null)
  const off = parse(payload({ envelope: ledger({ completed: 30, failed: 1, distinct_served_results: 'many' }) }))
  assert.equal(off.envelope?.ledger.thesis?.completed, 30)
  assert.equal(off.envelope?.ledger.thesis?.distinctServedResults, undefined)
})

test('fixtures: an honest set serves its set results, and its kept variant reads picked after results', async () => {
  // Picking as you go is a luck part of the set results: internal plan only (ENG-352).
  const source = new FixtureSource({ ...DEFAULT_FIXTURE_STATE, plan: 'internal', set: 'honest' })
  const id = resultsId('set-1')
  const r = parseTestResults(await source.getTestResults(id))
  assert.ok(r.setResults?.pickedForward?.series)
  assert.equal(r.setResults?.keptPickedAfterResults, true)
  assert.ok(r.stageCounts && r.stageCounts.trainings <= r.stageCounts.variants)
  const kept = r.setResults!.keptVariantId!
  const v = parseVariantDetail(await source.getVariantDetail(id, kept))
  assert.equal(v.checkFamilies?.claim.pickedAfterResults, true)
  assert.ok(v.checkFamilies!.claim.checks.every((c) => c.state !== 'holds'))
  // The base variant is not capped.
  const base = parseVariantDetail(await source.getVariantDetail(id, 'v001'))
  assert.notEqual(base.checkFamilies?.claim.pickedAfterResults, true)
})

/*
 * RESULTS (round-3 RunReport, RunReport-Checks, RunSet, Compare): every value the boards show,
 * fed in finance-backend's own snake_case shape through the real readers, then the view
 * functions, so a unit slip (a percent read as a fraction, points as percent) fails here.
 */

test('the Overview headline, worst fall and costs read the served percent, points and bps', () => {
  const r = parse(payload({ variants: [variant({ net_return: 35.7, excess_points: 11.7 })] }))
  const d = parseDetail(detailPayload({ stress: STRESS, check_families: FAMILIES }))
  const v = r.variants[0]
  const bars = headlineBars(v, d, null)
  // variants[].net_return and stress benchmark_return are PERCENT: written as they come.
  assert.deepEqual([percentText(bars.run!), percentText(bars.benchmark!)], ['+35.7%', '+6.4%'])
  assert.equal(pointsText(v.excessPoints!), '+11.7 pts')
  // Without stress, the run index row's benchmark_return (percent) stands in; nothing else.
  assert.equal(headlineBars(v, parseDetail(detailPayload()), 24).benchmark, 24)
  assert.equal(headlineBars(v, null, null).benchmark, null)
  // The as-run max_drawdown is a percent fall.
  assert.equal(fallText(worstFall(d)!), '−12.4%')
  assert.equal(worstFall(parseDetail(detailPayload())), null)
  // break_even: cost_bps, assumed_cost_bps and grid_max_cost_bps, in bps of turnover.
  assert.deepEqual(costBar(d.stress), { breakEven: 24.5, charged: 7, max: 50 })
  assert.equal(costBar(parseDetail(detailPayload({ stress: { ...STRESS, break_even: { cost_bps: null, assumed_cost_bps: 7, grid_max_cost_bps: 50, reason: 'beyond_grid' } } })).stress), null)
})

test('the Checks tab rows, stress bars and luck rows read the served families', () => {
  const d = parseDetail(detailPayload({ stress: STRESS, check_families: FAMILIES }))
  const lines = holdUpLines(d.checkFamilies, d.stress)
  // Luck rows (sharpe above chance, hurdle best_of_n_by_chance) leave "Does it hold up?".
  assert.deepEqual(lines.map((l) => [l.id, l.glyph, l.value]), [['excess_after_costs', 'unclear', '+2.7 pts'], ['costs_x2', 'holds', '+1.4 pts']])
  const bars = stressBars(d.stress)!
  assert.deepEqual(bars.map((b) => [b.name, b.points]), [['As run', 2.7], ['Costs ×2', 1.4], ['One day late', -0.6], ['First third', 1.2], ['Second third', -0.4], ['Last third', 1.2]])
  assert.equal(pointsText(-0.6), '−0.6 pts')
  assert.equal(symmetricScale(bars.map((b) => b.points)), 4)
  const set = parse(payload({ set_results: SET_RESULTS }))
  const luck = luckLines(d.checkFamilies, set, d.stress)
  // overfit_probability is a share (0.38): written as 38%, with no verdict drawn for it.
  // other_seeds_agree is not evaluated with a served reason (too_few_seeds): its words, not "Not run".
  assert.deepEqual(luck.map((l) => [l.id, l.glyph, l.value ?? l.missing]), [
    ['sharpe_above_chance', 'unclear', '0.90 vs 0.82'], ['deflated_sharpe', 'not_run', 'Not run'], ['fluke', 'measured', '38%'], ['other_seeds_agree', 'not_run', 'Not calculated'], ['placebo', 'not_run', 'Not built yet'],
  ])
  // The placebo row is said once to a screen reader: its detail only repeats its reason.
  const placebo = luck.find((l) => l.id === 'placebo')!
  assert.equal(placebo.missingDetail, 'Not built yet.')
  assert.equal(missingName(placebo.name, placebo.missing!, placebo.missingDetail), 'Placebo: Not built yet')
  assert.equal(extraDetail(placebo.missing!, placebo.missingDetail), null)
  // A detail that adds to the reason is still read after it.
  assert.equal(missingName('Other seeds', 'Not calculated', 'Too few seeds.'), 'Other seeds: Not calculated. Too few seeds.')
  assert.equal(missingName('Fluke', 'Not built yet', ' not built  YET '), 'Fluke: Not built yet')
  // Picked forward's net_return is a percent, as _compound serves it.
  assert.equal(percentText(set.setResults!.pickedForward!.netReturn.point!), '+4.1%')
  assert.equal(stressBars(null), null)
})

test('a served row the luck rule claims is drawn under "Could it be luck?", never dropped from both blocks', () => {
  // skill_above_base_rate with a hurdle raised by trials is a luck row: it leaves "Does it hold up?" and must show here.
  const skill = CHECK('skill_above_base_rate', 'claim', { value: 0.05, interval_90: [0.011, 0.089], basis: 'interval', scale: 'skill_score', reason: null, hurdle: 0.02, hurdle_source: 'best_of_n_by_chance', trials: 4 })
  const d = parseDetail(detailPayload({ stress: STRESS, check_families: { ...FAMILIES, policy: { ...FAMILIES.policy, version: 2 }, claim: FAMILY('claim', [skill]) } }))
  assert.ok(!holdUpLines(d.checkFamilies, d.stress).some((l) => l.id === 'skill_above_base_rate'))
  const luck = luckLines(d.checkFamilies, parse(payload({ set_results: SET_RESULTS })), d.stress)
  assert.deepEqual(luck.map((l) => l.id), ['sharpe_above_chance', 'deflated_sharpe', 'fluke', 'other_seeds_agree', 'skill_above_base_rate', 'placebo'])
  assert.equal(luck.find((l) => l.id === 'skill_above_base_rate')!.glyph, 'holds')
})

test('a luck row the families do not serve says why in the backend words: not asked for, not built, the set results reason', () => {
  // other_seeds_agree not asked for on this rigor (stress.not_requested), placebo not built (unavailable.placebo).
  const claim = FAMILY('claim', [CHECK('excess_after_costs', 'claim', {})])
  const stress = FAMILY('stress', [CHECK('costs_x2', 'stress', {})], { not_requested: ['other_seeds_agree'] })
  const d = parseDetail(detailPayload({ stress: STRESS, check_families: { ...FAMILIES, claim, stress } }))
  const luck = luckLines(d.checkFamilies, { setResults: null, unavailable: { setResults: 'single_variant' } }, d.stress)
  const by = (id: string) => luck.find((l) => l.id === id)!
  assert.equal(by('other_seeds_agree').missing, 'Not tested')
  assert.equal(by('placebo').missing, 'Not built yet')
  // No set results: the fluke row reads the whole set results' reason, as "Could the pick be luck?" does.
  assert.equal(by('fluke').missing, 'Not calculated')
  // Nothing served and nothing said: "Not run".
  assert.equal(by('sharpe_above_chance').missing, 'Not run')
})

test('a 90% range with an end at zero is never clear of zero', () => {
  assert.equal(rangeHoldsZero([0, 0]), true)
  assert.equal(rangeHoldsZero([0, 2.1]), true)
  assert.equal(rangeHoldsZero([-1.4, 0]), true)
  assert.equal(rangeHoldsZero([-1.4, 2.1]), true)
  assert.equal(rangeHoldsZero([0.3, 2.1]), false)
  assert.equal(rangeHoldsZero([-2.1, -0.3]), false)
})

test('the set grid and setting dots place each served variant, and a failed one only where it fits', () => {
  const dims = [
    { id: 'model', label: 'Model', values: ['logreg', 'gbm'], labels: ['Logistic regression', 'Gradient boosting'] },
    { id: 'conf', label: 'How sure before acting', values: [55, 60], labels: ['55%', '60%'] },
  ]
  const vs = [
    variant({ id: 'v001', values: { model: 'logreg', conf: 55 }, excess_points: 4.6 }),
    variant({ id: 'v002', values: { model: 'logreg', conf: 60 }, excess_points: -1.2 }),
    variant({ id: 'v003', values: { model: 'gbm', conf: 55 }, excess_points: 8.1 }),
  ]
  const r = parse(payload({ dimensions: dims, variants: vs, failed_variants: [{ variant_id: 'v004', failure_code: 'backtest_failed', failure_stage: 'backtest' }] }))
  const grid = settingGrid(r)!
  assert.deepEqual(grid.columns.map((c) => c.lines), [['How sure before acting 55%'], ['How sure before acting 60%']])
  assert.deepEqual(grid.cells.map((row) => row.map((c) => c.variant?.id ?? (c.failed ? 'failed' : 'none'))), [['v001', 'v002'], ['v003', 'failed']])
  const dots = pointsBySetting(r)
  assert.deepEqual(dots[0].values.map((x) => [x.label, x.points]), [['Logistic regression', [4.6, -1.2]], ['Gradient boosting', [8.1]]])
})

test('compared learning windows and test lengths say their calendar days and about how long that is (ENG-1522)', () => {
  const dims = [
    { id: 'train', label: 'Learning window', values: [252, 504], labels: ['252 days', '504 days'] },
    { id: 'horizon', label: 'Over how long', values: [60, 90], labels: ['60 days', '90 days'] },
  ]
  const r = parse(payload({ dimensions: dims, variants: [variant({ id: 'v001', values: { train: 252, horizon: 60 } }), variant({ id: 'v002', values: { train: 504, horizon: 90 } })] }))
  assert.deepEqual(r.dimensions.map((d) => d.labels), [['252 calendar days, about 8 months', '504 calendar days, about 17 months'], ['60 days', '90 days']])
  assert.deepEqual(r.dimensions.map((d) => d.values), [[252, 504], [60, 90]])
})

test('the run rail reads points ahead from the run index (BE-38), never from per-run reads', () => {
  const item = (patch: Record<string, unknown>) => ({
    test_id: 't1', run_id: 'j1', thesis_id: 'th1', thesis_title: 'A thesis', statement: 'A sentence', job: 'beat',
    universe: { kind: 'list', count: 8 }, at: '2026-12-04T10:00:00+00:00', finished_at: null, status: 'completed', failure_code: null,
    variants: 12, kept: true, cost: 6.36, unavailable: {}, ...patch,
  })
  const page = (items: unknown[]) => parseRunIndex({ job: 'beat', items, next_cursor: null, counts: { total: items.length, by_job: { beat: items.length }, job_not_recorded: 0 } })
  const served = page([item({ numbers: { return_after_costs: 35.7, benchmark_return: 24, worst_fall: -18.8, excess_points: 11.7, unavailable: {} } })]).items[0]
  assert.equal(pointsText(served.numbers.excessPoints!), '+11.7 pts')
  const older = page([item({ numbers: { return_after_costs: 35.7, benchmark_return: 24, worst_fall: -18.8, unavailable: {} } })]).items[0]
  // Before BE-38 the field is absent: read as not served (never zero), and the rail draws "Being built", not a number.
  assert.deepEqual([older.numbers.excessPoints, older.numbers.unavailable.excessPoints], [null, NOT_SERVED])
  const withheld = page([item({ numbers: { return_after_costs: null, benchmark_return: null, worst_fall: null, excess_points: null, unavailable: { return_after_costs: 'test_is_a_set', benchmark_return: 'test_is_a_set', worst_fall: 'test_is_a_set', excess_points: 'test_is_a_set' } } })]).items[0]
  assert.deepEqual([withheld.numbers.excessPoints, withheld.numbers.unavailable.excessPoints], [null, 'test_is_a_set'])
})

test('the rail and the compare picker draw a run index row\'s points ahead by its reason, never "Not recorded" for every null', () => {
  const row = (numbers: Record<string, unknown>) => parseRunIndex({ job: 'beat', next_cursor: null, counts: { total: 1, by_job: { beat: 1 }, job_not_recorded: 0 }, items: [{
    test_id: 't1', run_id: 'j1', thesis_id: 'th1', thesis_title: 'A thesis', statement: 'A sentence', job: 'beat',
    universe: { kind: 'list', count: 8 }, at: '2026-12-03T10:00:00+00:00', finished_at: null, status: 'completed', failure_code: null,
    variants: 27, kept: true, cost: 6.36, unavailable: {}, numbers,
  }] }).items[0]
  assert.deepEqual(pointsCell(row({ return_after_costs: 35.7, benchmark_return: 24, worst_fall: -18.8, excess_points: 11.7, unavailable: {} })), { kind: 'value', value: 11.7 })
  // A set has no single figure: its served reason, in its own words.
  const set = pointsCell(row({ return_after_costs: null, benchmark_return: null, worst_fall: null, excess_points: null, unavailable: { return_after_costs: 'test_is_a_set', benchmark_return: 'test_is_a_set', worst_fall: 'test_is_a_set', excess_points: 'test_is_a_set' } }))
  assert.deepEqual(set, { kind: 'missing', word: 'Not calculated', detail: 'This run was a set of variants; none is picked here.' })
  // A backend before BE-38 sends no field: "Being built", not a reason it never gave.
  assert.deepEqual(pointsCell(row({ return_after_costs: 35.7, benchmark_return: 24, worst_fall: -18.8, unavailable: {} })), { kind: 'being-built' })
  // Both surfaces draw from this one rule; neither hard-codes a reason word.
  for (const [file, start, end] of [['components/model-lab/results/PickRow.tsx', 'export function PickRow', '</li>'], ['components/model-lab/results/RunRail.tsx', 'const points', '</li>']]) {
    const src = readRepoFile(file)
    const part = src.slice(src.indexOf(start), src.indexOf(end, src.indexOf(start)))
    assert.ok(part.length > 0, file)
    assert.match(part, /pointsCell\(item\)/, file)
    assert.doesNotMatch(part, /Not recorded/, file)
  }
  // The picker's first page and every further page draw their rows with that one row.
  for (const [file, start, end] of [['components/model-lab/results/CompareBlocks.tsx', 'data-run-picker', '</aside>'], ['components/model-lab/results/MorePicks.tsx', 'data-more-picks', '</ul>']]) {
    const src = readRepoFile(file)
    const part = src.slice(src.indexOf(start), src.indexOf(end, src.indexOf(start)))
    assert.match(part, /<PickRow /, file)
    assert.doesNotMatch(part, /Not recorded/, file)
  }
})

test('a served null keeps its served reason everywhere on the result pages; a generic word only where none is served', () => {
  assert.deepEqual(why('test_is_a_set', 'Not run'), { word: 'Not calculated', detail: 'This run was a set of variants; none is picked here.' })
  assert.deepEqual(why(null, 'Not run'), { word: 'Not run' })
  // Stress rows: a served row with no points says its reason; a row the block does not hold is "Not run".
  const stress = {
    version: 1,
    scenarios: [{ scenario: 'base', transactionCostBps: 5, slippageBps: 0, delayDays: null, days: 10, firstDate: null, lastDate: null, netReturn: null, annualizedReturn: null, sharpe: null, maxDrawdown: null, costDragPoints: null, benchmarkReturn: null, excessPoints: null, reason: 'no_benchmark' }],
    breakEven: { costBps: null, assumedCostBps: 5, gridMaxCostBps: 50, reason: null },
    subPeriods: [{ period: 1, firstDate: null, lastDate: null, days: null, netReturn: null, benchmarkReturn: null, excessPoints: 1.2, reason: null }],
  } as unknown as StressBlock
  const bars = stressBars(stress)!
  assert.deepEqual(bars.find((b) => b.key === 'base')!.missing, why('no_benchmark', 'unused'))
  assert.notEqual(bars.find((b) => b.key === 'base')!.missing!.word, 'Not run')
  assert.deepEqual(bars.find((b) => b.key === 'costs_x2')!.missing, { word: 'Not run' })
  assert.equal(bars.find((b) => b.key === 'third-1')!.missing, null)
  // A check not evaluated with a served reason says the reason, not "Not run".
  const check = (reason: string | null) => ({ id: 'excess_after_costs', family: 'claim', state: 'not_evaluated', reason, value: null, hurdle: null, interval90: null })
  const families = (reason: string | null) => ({ claim: { checks: [check(reason)] }, stress: { checks: [] } }) as unknown as CheckFamilies
  const [withReason] = holdUpLines(families('too_few_seeds'))
  assert.deepEqual([withReason.missing, withReason.missingDetail], ['Not calculated', 'Needs at least 4 seeds.'])
  assert.equal(holdUpLines(families(null))[0].missing, 'Not run')
  // The fluke chance: the set's served reason for overfit_probability, not "Not run".
  const fluke = luckLines(null, { setResults: { version: 1, baseVariantId: 'v001', distinctResults: 2, keptVariantId: null, keptPickedAfterResults: false, pickedForward: null, overfitProbability: null, jointBar: null, unavailable: { overfitProbability: 'too_few_trading_days' } } }).find((l) => l.id === 'fluke')!
  assert.equal(fluke.missing, why('too_few_trading_days', 'unused').word)
  // No result component hard-codes a reason word where a served reason exists, nor draws a dash for a missing value.
  for (const file of ['components/model-lab/results/CompareBlocks.tsx', 'components/model-lab/results/ChecksBlocks.tsx', 'components/model-lab/results/OverviewBlocks.tsx', 'components/model-lab/results/SetBlocks.tsx']) {
    const src = readRepoFile(file)
    assert.doesNotMatch(src, /reason="(Not recorded|Not run|Not evaluated|Not known|Not shown)"/, file)
    assert.doesNotMatch(src, /'Sharpe —'/, file)
  }
  // The yearly gap: its served reason (ENG-373) in its own words; a neutral, true phrase only for an older backend that sends none.
  assert.match(readRepoFile('components/model-lab/results/CompareBlocks.tsx'), /reason=\{r\.why \? reasonWord\(r\.why\) : 'Not in this run’s record'\}/)
})

test('Compare reads the served A − B and draws B ahead of A with its sign and range turned', () => {
  const c = parseComparison(camelizeKeys({
    version: 1,
    a: { test_id: 'a', thesis_id: 'th', variant_id: 'v001', status: 'completed' },
    b: { test_id: 'b', thesis_id: 'th', variant_id: 'v002', status: 'completed' },
    comparable: true, facts_differ: [], facts_unknown: [], config_diff: [],
    facts: [
      { fact: 'period', state: 'same', a: { start: '2022-01-03', end: '2026-11-11' }, b: { start: '2022-01-03', end: '2026-11-11' } },
      { fact: 'snapshot', state: 'same', a: { dataset_sha256: 'c4e90b17a2f6' }, b: { dataset_sha256: 'c4e90b17a2f6' } },
      { fact: 'benchmark', state: 'same', a: { symbol: 'SPY', type: 'total_return', return_basis: 'total_return' }, b: { symbol: 'SPY', type: 'total_return', return_basis: 'total_return' } },
      { fact: 'costs', state: 'same', a: { costs_enabled: true, transaction_cost_bps: 5, slippage_bps: 2 }, b: { costs_enabled: true, transaction_cost_bps: 5, slippage_bps: 2 } },
    ],
    difference: {
      version: 1, method: 'stationary_block_bootstrap', seed: 1, resamples: 512, mean_block_length_days: 11, mean_block_length_rule: 'ceil_cube_root_trading_days',
      shared_days: 2, a_only_days: 0, b_only_days: 0, dates: ['2022-01-03', '2022-01-04'], daily: [0.001, -0.002],
      total_points: { point: -3.7, interval_90: [-21.6, 14.2], point_unavailable: null, interval_unavailable: null },
      annualized_mean_points: { point: -0.8, interval_90: null, point_unavailable: null, interval_unavailable: 'too_few_trading_days' },
      calendar_years: [{ year: 2022, a_return: 1, b_return: -1.1, difference_points: 2.1, days: 2, first_date: '2022-01-03', last_date: '2022-01-04' }],
    },
    unavailable: {},
  }))
  const turned = bAhead(c.difference!.totalPoints.point, c.difference!.totalPoints.interval90)
  assert.deepEqual(turned, { point: 3.7, interval: [-14.2, 21.6] })
  assert.equal(pointsText(turned.point!), '+3.7 pts')
  // A year where A was 2.1 points ahead reads as B 2.1 points behind.
  assert.equal(pointsText(-c.difference!.calendarYears[0].differencePoints!), '−2.1 pts')
  assert.deepEqual(bAhead(null, null), { point: null, interval: null })
})

/* ---------- ENG-600: the warnings stored with a run ---------- */

// The receipt as finance-backend serves it (`_finding` in app/model_lab_api.py), through the same camelCase read as the page.
const BACKEND_SURVIVORSHIP = { severity: 'warn', title: 'Survivorship bias', detail: "The full dataset holds today's listings plus 412 we no longer get prices for. Gaps include companies gone before we tracked them and the move after each one's last price.", fix: null }

test('a receipt with the survivorship warning gives its title and detail as stored', () => {
  const receipt = camelizeKeys<Record<string, unknown>>({ total: 1.2, findings: [BACKEND_SURVIVORSHIP], run_facts: { years: 20 } })
  assert.deepEqual(storedWarnings(receipt), [{ severity: 'warn', title: 'Survivorship bias', detail: BACKEND_SURVIVORSHIP.detail, fix: null }])
})

test('a receipt without warnings gives none: empty findings, no findings key, no receipt, or block findings only', () => {
  assert.deepEqual(storedWarnings({ findings: [] }), [])
  assert.deepEqual(storedWarnings({ total: 1 }), [])
  assert.deepEqual(storedWarnings(null), [])
  assert.deepEqual(storedWarnings(undefined), [])
  assert.deepEqual(storedWarnings({ findings: [{ severity: 'block', title: 'Not available yet', detail: 'Off for now.', fix: null }] }), [])
})

test('several stored warnings keep their order and words; a block or an entry the page cannot read is left out', () => {
  const findings = [
    SEVERAL_WARNINGS[0],
    { severity: 'block', title: 'Not available yet', detail: 'Off for now.', fix: null },
    SEVERAL_WARNINGS[1],
    { severity: 'warn', title: '', detail: 'No title.', fix: null },
    { severity: 'warn', title: 'No detail', fix: null },
    'not a finding',
    SEVERAL_WARNINGS[2],
  ]
  assert.deepEqual(storedWarnings({ findings }), [...SEVERAL_WARNINGS])
  // Two of the backend's warnings share one title; both stay.
  assert.equal(storedWarnings({ findings }).filter((f) => f.title === 'Adjusted to what the data allows').length, 2)
  // A stored fix is never offered after the run.
  assert.deepEqual(storedWarnings({ findings: [{ ...BACKEND_SURVIVORSHIP, fix: { key: 'moreHistory', label: 'Use 5 years of history' } }] })[0].fix, null)
})

test('the fixture run page stores none, the survivorship warning or several, on a single run and a set', async () => {
  for (const id of [testId('one-1'), resultsId('set-1')]) {
    const read = async (warnings: 'none' | 'survivorship' | 'several') => storedWarnings((await new FixtureSource({ ...DEFAULT_FIXTURE_STATE, warnings }).getTestResults(id)).receipt)
    assert.deepEqual(await read('none'), [])
    assert.deepEqual(await read('survivorship'), [SURVIVORSHIP_WARNING])
    assert.deepEqual(await read('several'), [...SEVERAL_WARNINGS])
  }
})
