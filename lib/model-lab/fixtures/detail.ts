import type {
  DetailCostScenario,
  DetailEpisode,
  DetailFinding,
  DetailFold,
  DetailFoldMetric,
  DetailImportance,
  DetailMonth,
  DetailSeries,
  DetailSignalAction,
  DetailYear,
  DetailRowFilter,
  DetailTiming,
  ExecutionMode,
  LeakageAudit,
  TestResults,
  Variant,
  VariantDetail,
} from '../contract'
import { EXECUTION_MODES, type TimingRole } from '../contract'
import { gauss, rng, round } from './random'

/*
 * The fixture side of `GET …/tests/{id}/variants/{variant}`. It plays the backend:
 * the daily columns are drawn from the variant's own fixture line, and the month,
 * year and fall tables are cut from them with the backend's rules
 * (finance-backend `app/model_lab_detail.py`: `_period_returns`, `period_tables`,
 * `drawdown_episodes`). Fields the backend serves as null stay null here, with the
 * same reason codes. `v2` adds the optional engine exports of bundle v2.
 */

const MAX_EPISODES = 10
const FEATURES = ['momentum_20d', 'volatility_20d', 'return_5d', 'volume_ratio', 'rsi_14', 'distance_52w_high']
const CONTEXT = ['spy_trend_200d']

/** What the bundle holds: v1, v2 (the optional engine exports), or v2 with the leakage audit of a thorough run. */
export type DetailFixture = 'v1' | 'v2' | 'audit'
const OPTIONAL = ['folds', 'foldMetrics', 'importance', 'trainingRows', 'costGrid', 'signalActions'] as const

function periodReturns(dates: readonly string[], equity: readonly number[], width: number) {
  const out = new Map<string, { value: number; days: number; first: string; last: string }>()
  let base = 1
  let start = 0
  dates.forEach((day, i) => {
    if (i + 1 === dates.length || dates[i + 1].slice(0, width) !== day.slice(0, width)) {
      out.set(day.slice(0, width), { value: equity[i] / base - 1, days: i + 1 - start, first: dates[start], last: day })
      base = equity[i]
      start = i + 1
    }
  })
  return out
}

function sums(dates: readonly string[], values: readonly number[], width: number, compound: boolean) {
  const out = new Map<string, number>()
  dates.forEach((day, i) => {
    const key = day.slice(0, width)
    const prev = out.get(key) ?? 0
    out.set(key, compound ? (1 + prev) * (1 + values[i]) - 1 : prev + values[i])
  })
  return out
}

function episodes(dates: readonly string[], equity: readonly number[]): { rows: DetailEpisode[]; count: number } {
  const rows: DetailEpisode[] = []
  let peak = 0
  let trough: number | null = null
  for (let i = 1; i <= equity.length; i++) {
    const recovered = i < equity.length && equity[i] >= equity[peak]
    if (i === equity.length || recovered) {
      if (trough !== null) {
        rows.push({
          peakDate: dates[peak],
          troughDate: dates[trough],
          recoveryDate: recovered ? dates[i] : null,
          depth: (equity[trough] / equity[peak] - 1) * 100,
          daysDown: trough - peak,
          daysToRecover: recovered ? i - trough : null,
        })
      }
      if (recovered) {
        peak = i
        trough = null
      }
    } else if (trough === null || equity[i] < equity[trough]) {
      trough = i
    }
  }
  rows.sort((a, b) => a.depth - b.depth || a.peakDate.localeCompare(b.peakDate))
  return { rows: rows.slice(0, MAX_EPISODES), count: rows.length }
}

/** Long or flat in steps of a half, held for a few weeks at a time. */
function exposureOf(seed: number, n: number): number[] {
  const r = rng(seed)
  const out: number[] = []
  let level = 1
  for (let i = 0; i < n; i++) {
    if (i % 15 === 0) {
      const u = r()
      level = u < 0.2 ? 0 : u < 0.45 ? 0.5 : 1
    }
    out.push(level)
  }
  return out
}

function v2Members(dates: readonly string[], seed: number, netTotal: number) {
  const r = rng(seed + 11)
  const n = dates.length
  const foldCount = 5
  const testLen = Math.floor(n / (foldCount + 1))
  const folds: DetailFold[] = Array.from({ length: foldCount }, (_, k) => {
    const testStart = testLen * (k + 1)
    const testEnd = Math.min(n - 1, testStart + testLen - 1)
    return {
      foldIndex: k,
      trainStart: dates[0],
      trainEnd: dates[testStart - 6],
      testStart: dates[testStart],
      testEnd: dates[testEnd],
      status: 'completed',
      trainRows: (testStart - 5) * 3,
      testRows: (testEnd - testStart + 1) * 3,
    }
  })
  const foldMetrics: DetailFoldMetric[] = folds.flatMap((f) => {
    const train = 0.6 + r() * 0.05
    const test = 0.5 + (r() - 0.35) * 0.08
    return [
      { foldIndex: f.foldIndex, split: 'train', entityId: null, metricName: 'roc_auc', metricValue: round(train, 3) },
      { foldIndex: f.foldIndex, split: 'test', entityId: null, metricName: 'roc_auc', metricValue: round(test, 3) },
      { foldIndex: f.foldIndex, split: 'test', entityId: null, metricName: 'base_rate', metricValue: round(0.52 + (r() - 0.5) * 0.04, 3) },
    ]
  })
  const features = FEATURES
  const importance: DetailImportance[] = folds.flatMap((f) =>
    features.map((feature, j) => ({ foldIndex: f.foldIndex, feature, importance: round(Math.max(0.01, (0.3 - j * 0.04) * (0.7 + r() * 0.6)), 4), source: 'feature_importances_' }))
  )
  const raw = n * 3
  const trainingRows = {
    rawRows: raw,
    rowsAfterFeatureSelection: raw,
    rowsAfterLabelCreation: raw - 30,
    rowsAfterLagging: raw - 33,
    rowsAfterDropna: raw - 93,
    trainRows: Math.round((raw - 93) * 0.8),
    testRows: (raw - 93) - Math.round((raw - 93) * 0.8),
  }
  const costGrid: DetailCostScenario[] = [0, 5, 10, 20, 40].map((bps) => {
    const drag = bps * 0.42
    return {
      transactionCostBps: bps,
      slippageBps: 2,
      totalReturn: round(netTotal + 2.1 - drag, 2),
      annualizedReturn: round(netTotal + 2.1 - drag, 2),
      maxDrawdown: round(-12 - bps * 0.05, 2),
      costDragPoints: round(drag + 0.8, 2),
      sharpe: round(0.9 - bps * 0.02, 2),
      sortino: round(1.2 - bps * 0.025, 2),
      avgTurnover: 0.08,
    }
  })
  const signalActions: DetailSignalAction[] = [
    { column: 'regime_action', value: 'keep', rows: raw - 140 },
    { column: 'regime_action', value: 'reduce', rows: 92 },
    { column: 'regime_action', value: 'suppress', rows: 48 },
  ]
  return { folds, foldMetrics, importance, trainingRows, costGrid, signalActions }
}

/*
 * Phase 4 members, played as finance-backend serves them: `timing` from the accepted
 * config (#149, `app/model_lab_timing.py`), `rows_by_filter` from bundle v2's training
 * rows (#149), `leakage_audit` only for a thorough run with the placebo suite (#152).
 */
function timingOf(exec: ExecutionMode | null): DetailTiming {
  const lag = 1
  const traded = exec === 'next_open' || exec === 'next_close' ? lag + 1 : lag
  const tradedAt = exec === 'next_open' ? ('open' as const) : ('close' as const)
  const input = (name: string, role: TimingRole) => ({
    name,
    role,
    measured: { session: 0, at: 'close' as const, source: 'row_session_convention' },
    published: null,
    used: { session: lag, at: 'decision' as const, source: 'ml_lab.timing.feature_lag_days' },
    traded: exec ? { session: traded, at: tradedAt, source: 'backtest.timing.execution_mode' } : null,
    unavailable: (exec ? { published: 'availability_not_exported' } : { published: 'availability_not_exported', traded: 'not_recorded' }) as Record<string, string>,
  })
  return {
    version: 1,
    featureLagSessions: lag,
    executionMode: exec,
    signalToReturnLagSessions: exec ? traded - lag : null,
    labelHorizonSessions: 10,
    decisionTimePolicy: 'observation_timestamp',
    decisionTimezone: 'America/New_York',
    strictAvailability: true,
    failClosedMissingTimestamp: true,
    inputs: [...FEATURES.map((f) => input(f, 'feature')), ...CONTEXT.map((f) => input(f, 'context'))],
    sources: { featureLagSessions: 'ml_lab.timing.feature_lag_days', executionMode: 'backtest.timing.execution_mode' },
    unavailable: exec ? {} : { executionMode: 'not_recorded', signalToReturnLagSessions: 'not_recorded' },
  }
}

function rowsByFilterOf(rows: ReturnType<typeof v2Members>['trainingRows']): DetailRowFilter[] {
  const step = (filter: DetailRowFilter['filter'], reason: DetailRowFilter['reason'], rowsIn: number, rowsOut: number) => ({ filter, reason, rowsIn, rowsOut, dropped: rowsIn - rowsOut, unavailable: null })
  return [
    step('feature_selection', 'entity_not_in_run', rows.rawRows, rows.rowsAfterFeatureSelection),
    step('incomplete_rows', 'missing_feature_label_or_lag', rows.rowsAfterFeatureSelection, rows.rowsAfterDropna),
    step('test_windows', 'not_in_a_completed_test_window', rows.rowsAfterDropna, rows.testRows),
  ]
}

function auditOf(seed: number, testRows: number): LeakageAudit {
  const r = rng(seed + 29)
  const observed = 0.534
  const nullOf = (sd: number) => {
    const draws = Array.from({ length: 120 }, () => round(0.5 + gauss(r) * sd, 4))
    const sorted = [...draws].sort((a, b) => a - b)
    const q = (p: number) => sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))]
    const mean = draws.reduce((a, b) => a + b, 0) / draws.length
    return { mean: round(mean, 4), std: round(sd, 4), quantiles: { q01: q(0.01), q05: q(0.05), q50: q(0.5), q95: q(0.95), q99: q(0.99) }, draws }
  }
  const base = { nRows: testRows, nFolds: 5, metric: 'roc_auc' as const, baseline: observed, chance: 0.5, caught: null, status: 'ok' as const, reason: null, unavailable: {} }
  return {
    version: 1,
    counts: { tests: 6, evaluated: 5, notAvailable: 1 },
    tests: [
      { ...base, test: 'permutation', shiftDays: null, nDraws: 120, seed: 1701, observed, pValue: 0.008, skillRetained: null, null: nullOf(0.011) },
      { ...base, test: 'shuffled_labels', shiftDays: null, nRows: null, nFolds: null, nDraws: null, seed: 1702, metric: null, observed: null, baseline: null, chance: null, pValue: null, skillRetained: null, null: null, status: 'not_available' as const, reason: 'over_compute_budget' },
      { ...base, test: 'label_shift', shiftDays: 10, nDraws: 120, seed: 1703, observed, pValue: 0.021, skillRetained: null, null: nullOf(0.014) },
      { ...base, test: 'input_delay', shiftDays: 1, nDraws: null, seed: null, observed: 0.528, pValue: null, skillRetained: 0.83, null: null },
      { ...base, test: 'input_delay', shiftDays: 10, nDraws: null, seed: null, observed: 0.509, pValue: null, skillRetained: 0.26, null: null },
      // As the engine writes it: the planted input's lag-0 rank correlation with the outcome, put through the look-ahead scan.
      { ...base, test: 'planted_future_input', shiftDays: null, nFolds: null, nDraws: null, seed: 1706, metric: 'spearman' as const, observed: 0.912, baseline: null, chance: null, pValue: null, skillRetained: null, null: null, caught: true },
    ],
  }
}

export function variantDetailOf(results: TestResults, v: Variant, opts: { bundle: DetailFixture }): VariantDetail {
  const base = { id: results.id, thesisId: results.thesisId, variantId: v.id, status: 'completed' as const, values: v.values, returnBasis: v.returnBasis ?? 'price_return', matchesLabelBasis: v.matchesLabelBasis ?? null, benchmarkSymbol: v.benchmarkSymbol }
  const dates = v.dates ?? results.dates
  const net = v.series
  const unavailable: Record<string, string> = {}
  const v2 = opts.bundle !== 'v1'
  const exec = EXECUTION_MODES.find((mode) => mode === v.values.exec) ?? null
  const timing = timingOf(exec)
  const noV2 = Object.fromEntries(OPTIONAL.map((k) => [k, null])) as Record<(typeof OPTIONAL)[number], null>
  if (!net || !dates) {
    const reason = v.unavailable.series ?? 'daily_series_not_exported'
    for (const k of ['netEquity', 'grossEquity', 'benchmarkEquity', 'drawdown', 'grossExposure', 'netExposure', 'turnover', 'cost']) unavailable[`series.${k}`] = reason
    for (const k of ['monthly', 'calendarYears', 'drawdownEpisodes', ...OPTIONAL]) unavailable[k] = reason
    unavailable.rowsByFilter = reason
    unavailable.leakageAudit = reason
    return { ...base, dates: null, series: null, monthly: null, calendarYears: null, drawdownEpisodes: null, drawdownEpisodeCount: null, findings: [], ...noV2, timing, rowsByFilter: null, leakageAudit: null, unavailable }
  }
  const seed = [...v.id].reduce((a, c) => a + c.charCodeAt(0), 0) + net.length
  const bench = v.benchmarkSeries ?? results.benchmarkSeries
  if (!bench) unavailable['series.benchmarkEquity'] = v.unavailable.benchmarkSeries ?? 'not_recorded'
  const exposure = exposureOf(seed, net.length)
  const turnover = exposure.map((x, i) => round(Math.abs(x - (i ? exposure[i - 1] : 0)), 4))
  // Daily costs sized so the before-costs line ends at the variant's served total, as in a real bundle.
  const drag = ((v.grossReturn ?? v.netReturn ?? 0) - (v.netReturn ?? 0)) / 100
  const traded = Math.max(1e-9, turnover.reduce((a, b) => a + b, 0))
  const cost = turnover.map((t) => (t * drag) / traded)
  const netDaily = net.map((x, i) => x / (i ? net[i - 1] : 1) - 1)
  const grossDaily = netDaily.map((x, i) => x + cost[i])
  let level = 1
  const grossEquity = grossDaily.map((x) => (level *= 1 + x))
  let peak = 0
  const drawdown = net.map((x) => {
    peak = Math.max(peak, x)
    return round(x / peak - 1, 6)
  })
  const series: DetailSeries = { netEquity: net, grossEquity, benchmarkEquity: bench, drawdown, grossExposure: exposure, netExposure: exposure, turnover, cost }

  const tables = (width: number) => {
    const n = periodReturns(dates, net, width)
    const b = bench ? periodReturns(dates, bench, width) : null
    const g = sums(dates, grossDaily, width, true)
    const c = sums(dates, cost, width, false)
    return [...n.entries()].map(([key, p]) => ({
      key,
      row: { netReturn: p.value * 100, benchmarkReturn: b ? b.get(key)!.value * 100 : null, excessPoints: b ? (p.value - b.get(key)!.value) * 100 : null, days: p.days, firstDate: p.first, lastDate: p.last },
      gross: g.get(key)! * 100,
      cost: c.get(key)! * 100,
      net: p.value * 100,
    }))
  }
  if (!bench) unavailable['periods.benchmarkReturn'] = 'benchmark_series_unavailable'
  const monthly: DetailMonth[] = tables(7).map((t) => ({ month: t.key, ...t.row }))
  const calendarYears: DetailYear[] = tables(4).map((t) => ({ year: Number(t.key), ...t.row, grossReturn: t.gross, costPoints: t.cost, costDragPoints: t.gross - t.net }))
  const falls = episodes(dates, net)
  const findings: DetailFinding[] = v.benchmarkDaysMissing ? [{ code: 'benchmark_days_missing', count: v.benchmarkDaysMissing, of: v.benchmarkDaysTotal }] : []
  let members: ReturnType<typeof v2Members> | typeof noV2 = noV2
  let rowsByFilter: DetailRowFilter[] | null = null
  let leakageAudit: LeakageAudit | null = null
  if (v2) {
    const built = v2Members(dates, seed, v.netReturn ?? 0)
    members = built
    rowsByFilter = rowsByFilterOf(built.trainingRows)
    if (opts.bundle === 'audit') leakageAudit = auditOf(seed, built.trainingRows.testRows)
    else unavailable.leakageAudit = 'not_requested'
    findings.push({ code: 'rows_dropped_before_training', count: 93, of: dates.length * 3 }, { code: 'regime_suppressed_rows', count: 48, of: dates.length * 3 }, { code: 'regime_reduced_rows', count: 92, of: dates.length * 3 })
  } else {
    for (const k of OPTIONAL) unavailable[k] = 'not_exported'
    unavailable.rowsByFilter = 'not_exported'
    unavailable.leakageAudit = 'not_requested'
  }
  return { ...base, dates, series, monthly, calendarYears, drawdownEpisodes: falls.rows, drawdownEpisodeCount: falls.count, findings, ...members, timing, rowsByFilter, leakageAudit, unavailable }
}
