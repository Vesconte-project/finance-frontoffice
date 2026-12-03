import type {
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
  PredictionFold,
  PredictionImportanceRange,
  PredictionReliability,
  TestResults,
  Variant,
  VariantDetail,
} from '../contract'
import { rng, round } from './random'

/*
 * The fixture side of `GET …/tests/{id}/variants/{variant}`. It plays the backend:
 * the daily columns are drawn from the variant's own fixture line, and the month,
 * year and fall tables are cut from them with the backend's rules
 * (finance-backend `app/model_lab_detail.py`: `_period_returns`, `period_tables`,
 * `drawdown_episodes`). Fields the backend serves as null stay null here, with the
 * same reason codes. `v2` adds the optional engine exports of bundle v2.
 */

const MAX_EPISODES = 10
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
      { foldIndex: f.foldIndex, split: 'train', entityId: null, metricName: 'base_rate', metricValue: round(0.53 + (r() - 0.5) * 0.02, 3) },
      { foldIndex: f.foldIndex, split: 'train', entityId: null, metricName: 'accuracy', metricValue: round(train - 0.04, 3) },
      { foldIndex: f.foldIndex, split: 'test', entityId: null, metricName: 'accuracy', metricValue: round(test + 0.01, 3) },
    ]
  })
  const features = ['momentum_20d', 'volatility_20d', 'return_5d', 'volume_ratio', 'rsi_14', 'distance_52w_high']
  const importance: DetailImportance[] = folds.flatMap((f) =>
    features.map((feature, j) => ({ foldIndex: f.foldIndex, feature, importance: round(Math.max(0.01, (0.3 - j * 0.04) * (0.7 + r() * 0.6)), 4), source: 'gain' }))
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
  return { bins, count: bins.reduce((a, b) => a + b.count, 0), skippedRows: 12, folds, baseRate }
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

export function variantDetailOf(results: TestResults, v: Variant, opts: { v2: boolean }): VariantDetail {
  const base = { id: results.id, thesisId: results.thesisId, variantId: v.id, status: 'completed' as const, values: v.values, returnBasis: v.returnBasis ?? 'price_return', matchesLabelBasis: v.matchesLabelBasis ?? null, benchmarkSymbol: v.benchmarkSymbol }
  const dates = v.dates ?? results.dates
  const net = v.series
  const unavailable: Record<string, string> = {}
  const noV2 = Object.fromEntries(OPTIONAL.map((k) => [k, null])) as Record<(typeof OPTIONAL)[number], null>
  if (!net || !dates) {
    const reason = v.unavailable.series ?? 'daily_series_not_exported'
    for (const k of ['netEquity', 'grossEquity', 'benchmarkEquity', 'drawdown', 'grossExposure', 'netExposure', 'turnover', 'cost']) unavailable[`series.${k}`] = reason
    for (const k of ['monthly', 'calendarYears', 'drawdownEpisodes', ...OPTIONAL]) unavailable[k] = reason
    unavailable.prediction = reason
    return { ...base, dates: null, series: null, monthly: null, calendarYears: null, drawdownEpisodes: null, drawdownEpisodeCount: null, findings: [], ...noV2, prediction: null, unavailable }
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
  if (opts.v2) {
    members = v2Members(dates, seed, v.netReturn ?? 0)
    findings.push({ code: 'rows_dropped_before_training', count: 93, of: dates.length * 3 }, { code: 'regime_suppressed_rows', count: 48, of: dates.length * 3 }, { code: 'regime_reduced_rows', count: 92, of: dates.length * 3 })
  } else {
    for (const k of OPTIONAL) unavailable[k] = 'not_exported'
  }
  const p = predictionOf(opts.v2 ? (members as ReturnType<typeof v2Members>) : null, seed)
  Object.assign(unavailable, p.unavailable)
  return { ...base, dates, series, monthly, calendarYears, drawdownEpisodes: falls.rows, drawdownEpisodeCount: falls.count, findings, ...members, prediction: p.prediction, unavailable }
}
