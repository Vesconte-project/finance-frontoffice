import type {
  UnscoredTail,
  DetailCostScenario,
  DetailEpisode,
  DetailFinding,
  DetailFold,
  DetailFoldMetric,
  DetailImportance,
  DetailMonth,
  DetailPrediction,
  DetailSeries,
  DetailSignalAction,
  DetailYear,
  DetailRowFilter,
  DetailTiming,
  ExecutionMode,
  LeakageAudit,
  PredictionFold,
  PredictionImportanceRange,
  PredictionReliability,
  TestResults,
  Variant,
  VariantDetail,
} from '../contract'
import { EXECUTION_MODES, type TimingAt, type TimingPart, type TimingResolution, type TimingRole } from '../contract'
import { gauss, rng, round } from './random'
import { datedBy, servedDates, type DaysFixture } from './counted-days'
import { periodFolds, plannedPeriods, type PeriodsFixture } from './test-periods'

/*
 * The fixture side of `GET …/tests/{id}/variants/{variant}`. It plays the backend:
 * the daily columns are drawn from the variant's own fixture line, and the month,
 * year and fall tables are cut from them with the backend's rules
 * (finance-backend `app/model_lab_detail.py`: `_period_returns`, `period_tables`,
 * `drawdown_episodes`). Fields the backend serves as null stay null here, with the
 * same reason codes. `v2` adds the optional engine exports of bundle v2.
 */

const MAX_EPISODES = 10
const FEATURES = ['ret_20d', 'rolling_vol_20', 'slope_sma_200_20_pct', 'cs_rank_traded_value_20', 'rsi_14', 'relative_volume_20']
const CONTEXT = ['spy_trend_200d']

/**
 * What the bundle holds: v1, v2 (the optional engine exports), or v2 with the leakage audit of a thorough run.
 * `no-lag` is a bundle whose config recorded no feature lag, so no input has a used or traded session (finance-backend `app/model_lab_timing.py`).
 * `no-series` is a run whose daily series was not kept, in its results as in its detail.
 */
export type DetailFixture = 'v1' | 'v2' | 'audit' | 'no-lag' | 'no-series'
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

export function episodes(dates: readonly string[], equity: readonly number[]): { rows: DetailEpisode[]; count: number } {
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

function v2Members(dates: readonly string[], seed: number, netTotal: number, variantId: string, periods: PeriodsFixture) {
  const r = rng(seed + 11)
  const n = dates.length
  const foldCount = plannedPeriods(periods)
  const testLen = Math.floor(n / (foldCount + 1))
  const folds: DetailFold[] = periodFolds(Array.from({ length: foldCount }, (_, k) => {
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
  }), variantId, periods)
  // As the engine stores them: a period it never trained has no number; one whose outcomes are still to
  // come has its numbers in sample and none out of sample; the inputs' weights come with a completed one.
  const foldMetrics: DetailFoldMetric[] = folds.filter((f) => f.trainRows !== null).flatMap((f) => {
    const train = 0.6 + r() * 0.05
    const test = 0.5 + (r() - 0.35) * 0.08
    const rows: DetailFoldMetric[] = [
      { foldIndex: f.foldIndex, split: 'train', entityId: null, metricName: 'roc_auc', metricValue: round(train, 3) },
      { foldIndex: f.foldIndex, split: 'test', entityId: null, metricName: 'roc_auc', metricValue: round(test, 3) },
      { foldIndex: f.foldIndex, split: 'test', entityId: null, metricName: 'base_rate', metricValue: round(0.52 + (r() - 0.5) * 0.04, 3) },
      { foldIndex: f.foldIndex, split: 'train', entityId: null, metricName: 'base_rate', metricValue: round(0.53 + (r() - 0.5) * 0.02, 3) },
      { foldIndex: f.foldIndex, split: 'train', entityId: null, metricName: 'accuracy', metricValue: round(train - 0.04, 3) },
      { foldIndex: f.foldIndex, split: 'test', entityId: null, metricName: 'accuracy', metricValue: round(test + 0.01, 3) },
    ]
    return f.testRows === 0 ? rows.filter((m) => m.split === 'train') : rows
  })
  const features = FEATURES
  const importance: DetailImportance[] = folds.filter((f) => f.status === 'completed').flatMap((f) =>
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
function timingOf(exec: ExecutionMode | null, lagRecorded = true): DetailTiming {
  const lag = lagRecorded ? 1 : null
  const traded = lag === null ? null : exec === 'next_open' || exec === 'next_close' ? lag + 1 : lag
  const tradedAt = exec === 'next_open' ? ('open' as const) : ('close' as const)
  // Without a recorded lag the backend places neither used nor traded: both null, `not_recorded`.
  const missing: Record<string, string> = { published: 'availability_not_exported', ...(lag === null ? { used: 'not_recorded' } : {}), ...(lag === null || !exec ? { traded: 'not_recorded' } : {}) }
  // Version 2 (backend `_stop`): every stop has its session part and a date-only resolution, never an instant.
  const stop = (session: number, at: TimingAt, part: TimingPart | null, source: string) => ({ session, at, part, instant: null, resolution: 'day' as const, source })
  const input = (name: string, role: TimingRole) => ({
    name,
    role,
    measured: stop(0, 'close', 'close', 'row_session_convention'),
    published: null,
    // observation_timestamp decides at 00:00, overnight (backend DECISION_CLOCK).
    used: lag === null ? null : stop(lag, 'decision', 'night', 'ml_lab.timing.feature_lag_days'),
    traded: exec && traded !== null ? stop(traded, tradedAt, tradedAt, 'backtest.timing.execution_mode') : null,
    unavailable: { ...missing },
  })
  const unrecorded: Record<string, string> = {
    ...(lag === null ? { featureLagSessions: 'not_recorded' } : {}),
    ...(exec ? {} : { executionMode: 'not_recorded' }),
    ...(lag === null || !exec ? { signalToReturnLagSessions: 'not_recorded' } : {}),
  }
  const clock = (part: TimingPart | null, localTime: string | null, timezone: string | null, resolution: TimingResolution, source: string) => ({ part, localTime, timezone: localTime ? timezone : null, resolution, source })
  return {
    version: 2,
    // The dataset contract's daily bar (backend DEFAULT_BAR) and five instants (backend `_instants`).
    bar: { frequency: '1d', session: 'regular', close: 'official', source: 'dataset_default' },
    timeUnit: 'session',
    instants: {
      measuredAt: clock('close', null, null, 'day', 'row_session_convention'),
      publishedAt: clock(null, null, null, 'unknown', 'availability_not_exported'),
      availableAt: clock(null, null, null, 'day', 'ml_lab.timing.strict_feature_availability_contract'),
      decidedAt: clock('night', '00:00', 'America/New_York', 'day', 'ml_lab.timing.decision_time_policy'),
      tradedAt: exec ? clock(tradedAt, null, null, 'day', 'backtest.timing.execution_mode') : clock(null, null, null, 'unknown', 'backtest.timing.execution_mode'),
    },
    featureLagSessions: lag,
    executionMode: exec,
    signalToReturnLagSessions: exec && traded !== null && lag !== null ? traded - lag : null,
    labelHorizonSessions: 10,
    decisionTimePolicy: 'observation_timestamp',
    decisionTimezone: 'America/New_York',
    strictAvailability: true,
    failClosedMissingTimestamp: true,
    inputs: [...FEATURES.map((f) => input(f, 'feature')), ...CONTEXT.map((f) => input(f, 'context'))],
    sources: { featureLagSessions: 'ml_lab.timing.feature_lag_days', executionMode: 'backtest.timing.execution_mode' },
    unavailable: unrecorded,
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

/*
 * The prediction block as finance-backend `app/model_lab_prediction.py` derives it:
 * `fold_table` pairs the pooled (`entityId` null) train and test rows per fold, leaving
 * out `base_rate`, `row_count` and `class_balance_*`; `importance_ranges` takes the median,
 * min and max per input over the folds that reported it, median descending; `reliability`
 * bins out-of-fold probabilities into ten equal bins. Here the bins are drawn from a seed.
 */
const NOT_A_METRIC = new Set(['base_rate', 'row_count'])

function median(values: readonly number[]): number {
  const s = [...values].sort((a, b) => a - b)
  const m = Math.floor(s.length / 2)
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2
}

export function foldTable(folds: readonly DetailFold[], metrics: readonly DetailFoldMetric[]): PredictionFold[] {
  const pooled = new Map<string, Map<string, number | null>>()
  for (const m of metrics) {
    if (m.foldIndex === null || m.entityId !== null || (m.split !== 'train' && m.split !== 'test')) continue
    const key = `${m.foldIndex}:${m.split}`
    if (!pooled.has(key)) pooled.set(key, new Map())
    pooled.get(key)!.set(m.metricName, m.metricValue)
  }
  return [...folds].sort((a, b) => a.foldIndex - b.foldIndex).map((f) => {
    const inside = pooled.get(`${f.foldIndex}:train`) ?? new Map<string, number | null>()
    const outside = pooled.get(`${f.foldIndex}:test`) ?? new Map<string, number | null>()
    const names = [...new Set([...inside.keys(), ...outside.keys()])].filter((n) => !NOT_A_METRIC.has(n) && !n.startsWith('class_balance_')).sort()
    return {
      ...f,
      baseRateInSample: inside.get('base_rate') ?? null,
      baseRateOutOfSample: outside.get('base_rate') ?? null,
      metrics: names.map((metricName) => {
        const a = inside.get(metricName) ?? null
        const b = outside.get(metricName) ?? null
        return { metricName, inSample: a, outOfSample: b, gap: a === null || b === null ? null : a - b }
      }),
    }
  })
}

export function importanceRanges(rows: readonly DetailImportance[]): { ranges: PredictionImportanceRange[]; folds: number } {
  const by = new Map<string, number[]>()
  for (const r of rows) by.set(r.feature, [...(by.get(r.feature) ?? []), r.importance])
  const ranges = [...by.entries()].map(([feature, values]) => ({
    feature, source: rows[0].source, foldsReported: values.length, median: median(values), min: Math.min(...values), max: Math.max(...values), signKeptFolds: null,
  }))
  ranges.sort((a, b) => b.median - a.median || a.feature.localeCompare(b.feature))
  return { ranges, folds: new Set(rows.map((r) => r.foldIndex)).size }
}

function reliabilityOf(seed: number, folds: number): PredictionReliability {
  const r = rng(seed + 29)
  const baseRate = 0.53
  // Most predictions sit near the middle; the model is a little over-confident at the ends.
  const bins = Array.from({ length: 10 }, (_, i) => {
    const centre = (i + 0.5) / 10
    const count = i === 0 || i === 9 ? 0 : Math.round(1400 * Math.exp(-((centre - 0.52) ** 2) / 0.02) * (0.85 + r() * 0.3))
    if (!count) return { lower: i / 10, upper: (i + 1) / 10, count: 0, meanPredicted: null, observedFrequency: null }
    const meanPredicted = round(i / 10 + 0.03 + r() * 0.04, 4)
    const observedFrequency = round(Math.min(1, Math.max(0, baseRate + (meanPredicted - baseRate) * 0.6 + (r() - 0.5) * 0.04)), 4)
    return { lower: i / 10, upper: (i + 1) / 10, count, meanPredicted, observedFrequency }
  })
  return { bins, count: bins.reduce((a, b) => a + b.count, 0), skippedRows: 12, rowsWithoutProbability: 4, rowsWithoutLabel: 8, folds, baseRate }
}

/** The block and its reasons (camelCase keys, as the frontoffice reads them after `camelizeKeys`). */
export function predictionOf(members: { folds: readonly DetailFold[]; foldMetrics: readonly DetailFoldMetric[]; importance: readonly DetailImportance[] } | null, seed: number): { prediction: DetailPrediction; unavailable: Record<string, string> } {
  const unavailable: Record<string, string> = {}
  if (!members) {
    unavailable['prediction.folds'] = 'bundle_v1'
    unavailable['prediction.importanceRanges'] = 'bundle_v1'
    return { prediction: { version: 1, folds: null, importanceRanges: null, importanceFolds: null, reliability: reliabilityOf(seed, 5) }, unavailable }
  }
  const { ranges, folds } = importanceRanges(members.importance)
  unavailable['prediction.importanceSign'] = 'importance_unsigned'
  return { prediction: { version: 1, folds: foldTable(members.folds, members.foldMetrics), importanceRanges: ranges, importanceFolds: folds, reliability: reliabilityOf(seed, members.folds.length) }, unavailable }
}

export function variantDetailOf(results: TestResults, v: Variant, opts: { bundle: DetailFixture; periods: PeriodsFixture; days?: DaysFixture }): VariantDetail {
  const base = { id: results.id, thesisId: results.thesisId, variantId: v.id, status: 'completed' as const, values: v.values, returnBasis: v.returnBasis ?? 'price_return', matchesLabelBasis: v.matchesLabelBasis ?? null, benchmarkSymbol: v.benchmarkSymbol }
  // The day of each signal: what joins the files of a run, and two runs compared (`compare.ts`).
  const signals = v.dates ?? results.dates
  const net = v.series
  const unavailable: Record<string, string> = {}
  // ENG-1570: the count the results serve for this variant; absent on an older backend.
  const testPeriods = v.testPeriods === undefined ? {} : { testPeriods: v.testPeriods }
  if (v.testPeriods === null) unavailable.testPeriods = v.unavailable.testPeriods ?? 'not_recorded'
  const v2 = opts.bundle === 'v2' || opts.bundle === 'audit'
  const exec = EXECUTION_MODES.find((mode) => mode === v.values.exec) ?? null
  const timing = timingOf(exec, opts.bundle !== 'no-lag')
  const noV2 = Object.fromEntries(OPTIONAL.map((k) => [k, null])) as Record<(typeof OPTIONAL)[number], null>
  if (!net || !signals) {
    const reason = v.unavailable.series ?? 'daily_series_not_exported'
    for (const k of ['netEquity', 'grossEquity', 'benchmarkEquity', 'drawdown', 'grossExposure', 'netExposure', 'turnover', 'cost']) unavailable[`series.${k}`] = reason
    for (const k of ['monthly', 'calendarYears', 'drawdownEpisodes', ...OPTIONAL]) unavailable[k] = reason
    unavailable.rowsByFilter = reason
    unavailable.leakageAudit = reason
    unavailable.prediction = reason
    return { ...base, ...testPeriods, dates: null, series: null, monthly: null, calendarYears: null, drawdownEpisodes: null, drawdownEpisodeCount: null, findings: [], ...noV2, timing, rowsByFilter: null, leakageAudit: null, prediction: null, unavailable }
  }
  const days = opts.days ?? 'absent'
  const dates = servedDates(signals, days, exec)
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
    const built = v2Members(signals, seed, v.netReturn ?? 0, v.id, opts.periods)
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
  const p = predictionOf(v2 ? (members as ReturnType<typeof v2Members>) : null, seed)
  Object.assign(unavailable, p.unavailable)
  // ENG-667: the data ends; the last session has signals without a return, the last two predictions without a label.
  const last = signals[signals.length - 1]
  const unscoredTail: UnscoredTail = { version: 1, reason: 'data_end', lastSession: last, lastBookedSession: signals[signals.length - 2] ?? null, sessionsWithoutReturn: 1, signalRowsWithoutReturn: 3, lastLabelledSession: signals[signals.length - 3] ?? null, sessionsWithoutLabel: 2, predictionRowsWithoutLabel: 6 }
  return { ...base, ...testPeriods, ...datedBy(days), dates, series, monthly, calendarYears, drawdownEpisodes: falls.rows, drawdownEpisodeCount: falls.count, findings, ...members, timing, rowsByFilter, leakageAudit, prediction: p.prediction, unscoredTail, unavailable }
}
