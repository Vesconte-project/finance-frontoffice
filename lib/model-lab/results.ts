import { ModelLabError, type TestResults, type Variant } from './contract'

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

const REASONS: Readonly<Record<string, string>> = {
  benchmark_is_cash: 'It compares with cash, and no benchmark is measured for cash.',
  benchmark_not_exported: 'The benchmark series was not saved for this run.',
  benchmark_incomplete: 'The benchmark series is missing for at least one variant.',
  daily_series_incomplete: 'The daily series is missing for at least one variant.',
  variants_use_different_periods: 'The variants cover different periods, so each keeps its own dates.',
  variants_use_different_benchmarks_or_periods: 'The variants use different benchmarks or periods, so each keeps its own.',
  daily_series_not_exported: 'The daily series was not saved for this run.',
  daily_series_invalid: 'The stored daily series could not be read.',
  no_active_positions: 'No held position could be counted for this variant.',
  test_purged: 'The test was removed after its retention period.',
  not_recorded: 'This number was not recorded for this run.',
  not_built: 'Not built yet.',
}

/** A reason code in words. A code this page does not know is not shown as one. */
export function reasonText(reason: string | undefined): string {
  return (reason && REASONS[reason]) || 'The platform did not provide it.'
}

/** Why no line of this result has a benchmark, or null when at least one has it. */
export function noBenchmarkAtAll(results: TestResults): string | null {
  if (results.benchmarkSeries || results.variants.some((v) => v.benchmarkSeries)) return null
  const own = new Set(results.variants.map((v) => v.unavailable.benchmarkSeries))
  // One reason shared by every variant says more than the set's "missing for some".
  return reasonText(own.size === 1 && results.variants[0]?.unavailable.benchmarkSeries ? results.variants[0].unavailable.benchmarkSeries : results.unavailable.benchmarkSeries)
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
