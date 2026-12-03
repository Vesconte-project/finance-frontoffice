import { ModelLabError, type ReturnBasis, type TestResults, type Variant, type VariantDetail } from './contract'
import { MISSING_REASON } from '../missing-value'

/**
 * Test results: the check made where they enter the frontoffice, the words for
 * what the platform could not provide, and how variants are grouped on a chart.
 * Nothing here fills a gap: a missing number stays missing.
 */

type Json = Record<string, unknown>

function fail(): never {
  throw new ModelLabError('upstream')
}

function isRecord(value: unknown): value is Json {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}

const isText = (value: unknown): value is string => typeof value === 'string'
const isNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value)
const isCount = (value: unknown): value is number => isNumber(value) && Number.isInteger(value) && value >= 0

/** `null` is an answer; a key that is absent is a different contract and is refused. */
function orNull(value: unknown, check: (item: unknown) => boolean): void {
  if (value !== null && !check(value)) fail()
}

function listOf(value: unknown, check: (item: unknown) => boolean): boolean {
  return Array.isArray(value) && value.every(check)
}

function checkAxes(dates: unknown, ...series: unknown[]): void {
  if (!Array.isArray(dates) || dates.length === 0) fail()
  for (const line of series) if (line !== null && (line as unknown[]).length !== dates.length) fail()
}

function checkReasons(value: unknown): void {
  if (!isRecord(value) || !Object.values(value).every(isText)) fail()
}

function checkFeature(value: unknown): asserts value is Json {
  if (!isRecord(value) || !isText(value.status) || !isText(value.reason)) fail()
}

function checkVariant(variant: unknown, sharedDates: unknown, sharedBenchmark: unknown): void {
  if (!isRecord(variant) || !isText(variant.id) || !isRecord(variant.values)) fail()
  for (const key of ['excessPoints', 'netReturn', 'sharpe', 'hitRate']) orNull(variant[key], isNumber)
  orNull(variant.series, (v) => listOf(v, isNumber))
  orNull(variant.dates, (v) => listOf(v, isText))
  orNull(variant.benchmarkSeries, (v) => listOf(v, isNumber))
  orNull(variant.benchmarkSymbol, isText)
  orNull(variant.benchmarkDaysMissing, isCount)
  orNull(variant.benchmarkDaysTotal, isCount)
  checkReasons(variant.unavailable)
  const dates = variant.dates ?? sharedDates
  const benchmark = variant.benchmarkSeries ?? sharedBenchmark
  // A line without its dates cannot be placed in time.
  if (variant.series !== null || benchmark !== null) checkAxes(dates, variant.series, benchmark)
}

/** The platform's answer, already in camelCase. A shape that does not fit is `upstream`. */
export function parseTestResults(value: unknown): TestResults {
  if (!isRecord(value)) fail()
  if (!isText(value.id) || !isText(value.thesisId) || !isText(value.statement)) fail()
  if (value.status !== 'completed' && value.status !== 'expired') fail()
  if (!listOf(value.dimensions, (d) => isRecord(d) && isText(d.id) && isText(d.label) && Array.isArray(d.values) && listOf(d.labels, isText))) fail()
  orNull(value.dates, (v) => listOf(v, isText))
  orNull(value.benchmarkSeries, (v) => listOf(v, isNumber))
  orNull(value.receipt, isRecord)
  checkReasons(value.unavailable)
  checkFeature(value.holdOut)
  if (typeof value.holdOut.applied !== 'boolean') fail()
  checkFeature(value.grids)
  if (!Array.isArray(value.variants)) fail()
  if (value.status === 'completed' && value.variants.length === 0) fail()
  if (value.status === 'expired' && (value.variants.length !== 0 || value.dates !== null || value.benchmarkSeries !== null)) fail()
  if (value.benchmarkSeries !== null && value.dates !== null) checkAxes(value.dates, value.benchmarkSeries)
  for (const variant of value.variants) checkVariant(variant, value.dates, value.benchmarkSeries)
  return value as unknown as TestResults
}

const SERIES_KEYS = ['netEquity', 'grossEquity', 'benchmarkEquity', 'drawdown', 'grossExposure', 'netExposure', 'turnover', 'cost'] as const
const FINDINGS = new Set(['benchmark_days_missing', 'rows_dropped_before_training', 'regime_suppressed_rows', 'regime_reduced_rows'])
const isDay = (value: unknown) => isText(value) && /^\d{4}-\d{2}-\d{2}/.test(value)
const numOrNull = (value: unknown) => value === null || isNumber(value)
const countOrNull = (value: unknown) => value === null || isCount(value)
const textOrNull = (value: unknown) => value === null || isText(value)

function period(row: unknown, key: 'month' | 'year'): boolean {
  if (!isRecord(row) || !isNumber(row.netReturn) || !numOrNull(row.benchmarkReturn) || !numOrNull(row.excessPoints)) return false
  if (!isCount(row.days) || !isDay(row.firstDate) || !isDay(row.lastDate)) return false
  if (key === 'month') return isText(row.month)
  return isNumber(row.year) && numOrNull(row.grossReturn) && numOrNull(row.costPoints) && numOrNull(row.costDragPoints)
}

const episode = (row: unknown) => isRecord(row) && isDay(row.peakDate) && isDay(row.troughDate) && (row.recoveryDate === null || isDay(row.recoveryDate))
  && isNumber(row.depth) && isCount(row.daysDown) && countOrNull(row.daysToRecover)
const finding = (row: unknown) => isRecord(row) && isText(row.code) && FINDINGS.has(row.code) && isCount(row.count) && countOrNull(row.of)
const fold = (row: unknown) => isRecord(row) && isCount(row.foldIndex) && isDay(row.trainStart) && isDay(row.trainEnd) && isDay(row.testStart) && isDay(row.testEnd)
  && isText(row.status) && countOrNull(row.trainRows) && countOrNull(row.testRows)
const foldMetric = (row: unknown) => isRecord(row) && countOrNull(row.foldIndex) && textOrNull(row.split) && textOrNull(row.entityId) && isText(row.metricName) && numOrNull(row.metricValue)
const importance = (row: unknown) => isRecord(row) && isCount(row.foldIndex) && isText(row.feature) && isNumber(row.importance) && isText(row.source)
const scenario = (row: unknown) => isRecord(row) && isNumber(row.transactionCostBps) && isNumber(row.slippageBps)
  && ['totalReturn', 'annualizedReturn', 'maxDrawdown', 'costDragPoints', 'sharpe', 'sortino', 'avgTurnover'].every((k) => numOrNull(row[k]))
const action = (row: unknown) => isRecord(row) && isText(row.column) && textOrNull(row.value) && isCount(row.rows)
const trainingRows = (row: unknown) => isRecord(row) && Object.values(row).every(countOrNull)

/**
 * One variant in full, as `GET …/tests/{id}/variants/{variant}` serves it (camelCase).
 * A shape that does not fit is `upstream`; a daily column must have one value per date.
 */
export function parseVariantDetail(value: unknown): VariantDetail {
  if (!isRecord(value) || !isText(value.id) || !isText(value.thesisId) || !isText(value.variantId)) fail()
  if (value.status !== 'completed' && value.status !== 'expired') fail()
  orNull(value.values, isRecord)
  orNull(value.returnBasis, (v) => v === 'price_return' || v === 'total_return')
  orNull(value.matchesLabelBasis, (v) => typeof v === 'boolean')
  orNull(value.benchmarkSymbol, isText)
  orNull(value.dates, (v) => listOf(v, isDay))
  orNull(value.series, isRecord)
  if (isRecord(value.series)) {
    for (const key of SERIES_KEYS) orNull(value.series[key], (v) => listOf(v, isNumber))
    const lines = SERIES_KEYS.map((key) => (value.series as Json)[key]).filter((line) => line !== null)
    if (lines.length) checkAxes(value.dates, ...lines)
  }
  orNull(value.monthly, (v) => listOf(v, (row) => period(row, 'month')))
  orNull(value.calendarYears, (v) => listOf(v, (row) => period(row, 'year')))
  orNull(value.drawdownEpisodes, (v) => listOf(v, episode))
  orNull(value.drawdownEpisodeCount, isCount)
  if (!listOf(value.findings, finding)) fail()
  orNull(value.folds, (v) => listOf(v, fold))
  orNull(value.foldMetrics, (v) => listOf(v, foldMetric))
  orNull(value.importance, (v) => listOf(v, importance))
  orNull(value.trainingRows, trainingRows)
  orNull(value.costGrid, (v) => listOf(v, scenario))
  orNull(value.signalActions, (v) => listOf(v, action))
  checkReasons(value.unavailable)
  return value as unknown as VariantDetail
}

/*
 * Why a value is missing, in two parts (FV-19): a reason of one to three words for
 * the dashed mark, and a short detail in the reader's words for its tip. The detail
 * says what is missing, never how the platform stores it (ENG-302 asked for the two
 * benchmark reasons; they are `benchmark_completeness_unknown` and `benchmark_series_invalid`).
 */
const REASONS: Readonly<Record<string, Readonly<{ word: string; detail: string }>>> = {
  benchmark_is_cash: { word: MISSING_REASON.notCalculated, detail: 'Compared with cash, which has no benchmark line.' },
  benchmark_completeness_unknown: { word: MISSING_REASON.notKnown, detail: 'Benchmark prices are not confirmed for every day.' },
  benchmark_days_missing: { word: MISSING_REASON.notCalculated, detail: 'The benchmark had days without a price.' },
  benchmark_series_invalid: { word: MISSING_REASON.notKnown, detail: 'The benchmark line does not match its total.' },
  benchmark_incomplete: { word: MISSING_REASON.notReported, detail: 'Some variants have no benchmark line.' },
  daily_series_incomplete: { word: MISSING_REASON.notReported, detail: 'Some variants have no daily series.' },
  variants_use_different_periods: { word: MISSING_REASON.notReported, detail: 'The variants cover different periods.' },
  variants_use_different_benchmarks_or_periods: { word: MISSING_REASON.notReported, detail: 'The variants use different benchmarks or periods.' },
  daily_series_not_exported: { word: MISSING_REASON.notReported, detail: 'The daily series was not kept for this run.' },
  daily_series_invalid: { word: MISSING_REASON.notKnown, detail: 'The daily series cannot be read.' },
  no_active_positions: { word: MISSING_REASON.notCalculated, detail: 'No held position to count.' },
  symbol_summary_invalid: { word: MISSING_REASON.notKnown, detail: 'The per-stock summary cannot be read.' },
  undefined_no_volatility: { word: MISSING_REASON.notCalculated, detail: 'Daily returns never moved, so the ratio has no value.' },
  no_activity: { word: MISSING_REASON.notCalculated, detail: 'The strategy never held a position.' },
  test_purged: { word: MISSING_REASON.notReported, detail: 'Removed after its retention period.' },
  not_recorded: { word: MISSING_REASON.notRecorded, detail: 'Not recorded for this run.' },
  not_built: { word: MISSING_REASON.notBuilt, detail: 'Not built yet.' },
  // The variant detail route (finance-backend app/model_lab_detail.py).
  not_exported: { word: MISSING_REASON.notRecorded, detail: 'The engine did not export this for the run.' },
  export_invalid: { word: MISSING_REASON.notKnown, detail: 'The engine’s export cannot be read.' },
  equity_not_positive: { word: MISSING_REASON.notCalculated, detail: 'The value fell to zero, so periods have no base.' },
  benchmark_series_unavailable: { word: MISSING_REASON.notReported, detail: 'No benchmark line for this run.' },
  daily_gross_unavailable: { word: MISSING_REASON.notRecorded, detail: 'Returns before costs were not kept.' },
  daily_costs_unavailable: { word: MISSING_REASON.notRecorded, detail: 'Daily costs were not kept.' },
  // Read from the thesis's evidence, which covers its latest run only.
  // The variant detail read failed: nothing is known about what the run stored.
  detail_unread: { word: MISSING_REASON.notKnown, detail: 'This part of the run did not load.' },
  latest_run_only: { word: MISSING_REASON.notReported, detail: 'Served for the thesis’s latest run only.' },
  test_is_a_set: { word: MISSING_REASON.notCalculated, detail: 'This run was a set of variants; none is picked here.' },
  untested: { word: MISSING_REASON.notTested, detail: 'No run has finished yet.' },
}

const UNKNOWN = { word: MISSING_REASON.notKnown, detail: 'No reason given.' } as const

type BenchmarkDays = Pick<Variant, 'benchmarkDaysMissing' | 'benchmarkDaysTotal'>

/**
 * A reason code as a short detail; `days` adds the variant's own count of missing
 * benchmark days. A code this page does not know is not shown as one.
 */
export function reasonText(reason: string | undefined, days?: BenchmarkDays): string {
  if (reason === 'benchmark_days_missing' && days?.benchmarkDaysMissing && days.benchmarkDaysTotal) {
    return `The benchmark had no price on ${days.benchmarkDaysMissing} of ${days.benchmarkDaysTotal} days.`
  }
  return ((reason && REASONS[reason]) || UNKNOWN).detail
}

/** The one to three words the dashed mark carries for a reason code (`lib/missing-value.ts`). */
export function reasonWord(reason: string | undefined): string {
  return ((reason && REASONS[reason]) || UNKNOWN).word
}

/** Why no line of this result has a benchmark, or null when at least one has it. */
export function noBenchmarkAtAll(results: TestResults): string | null {
  if (results.benchmarkSeries || results.variants.some((v) => v.benchmarkSeries)) return null
  const own = new Set(results.variants.map((v) => v.unavailable.benchmarkSeries))
  const shared = own.size === 1 ? results.variants[0]?.unavailable.benchmarkSeries : undefined
  // One reason shared by every variant says more than the set's "missing for some".
  if (!shared) return reasonText(results.unavailable.benchmarkSeries)
  const worded = new Set(results.variants.map((v) => reasonText(shared, v)))
  // Counts that differ between variants are left to the general sentence.
  return worded.size === 1 ? [...worded][0] : reasonText(shared)
}

export type DrawnLine = Readonly<{ name: string; series: readonly number[]; variantId: string | null }>
export type ChartGroup = Readonly<{ dates: readonly string[]; benchmarks: readonly DrawnLine[]; variants: readonly DrawnLine[] }>

const sameValues = (a: readonly unknown[], b: readonly unknown[]) => a.length === b.length && a.every((x, i) => x === b[i])

export function benchmarkName(symbol: string | null): string {
  return symbol ? `Benchmark (${symbol})` : 'Benchmark'
}

/**
 * The chosen variants split by the dates they really cover. Lines over different
 * periods are never put on one axis, re-aligned or re-based.
 */
export function chartGroups(results: TestResults, chosen: readonly Variant[], name: (v: Variant) => string): ChartGroup[] {
  const groups: { dates: readonly string[]; benchmarks: DrawnLine[]; variants: DrawnLine[] }[] = []
  for (const v of chosen) {
    const dates = v.dates ?? results.dates
    if (!v.series || !dates) continue
    let group = groups.find((g) => sameValues(g.dates, dates))
    if (!group) {
      group = { dates, benchmarks: [], variants: [] }
      groups.push(group)
    }
    group.variants.push({ name: name(v), series: v.series, variantId: v.id })
    const benchmark = v.benchmarkSeries ?? results.benchmarkSeries
    if (benchmark && !group.benchmarks.some((line) => sameValues(line.series, benchmark))) {
      const base = benchmarkName(v.benchmarkSymbol)
      const taken = group.benchmarks.filter((line) => line.name.startsWith(base)).length
      group.benchmarks.push({ name: taken ? `${base} ${taken + 1}` : base, series: benchmark, variantId: null })
    }
  }
  return groups
}

/**
 * How a return was measured, in the reader's words (finance-backend PR #133,
 * `return_basis`). Absent, from an older response, reads as price return: the
 * backend's own default.
 */
export function basisLabel(basis: ReturnBasis | null | undefined): string {
  return basis === 'total_return' ? 'Total return' : 'Price return'
}
