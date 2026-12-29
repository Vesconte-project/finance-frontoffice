import type { ParamValue, Quote, ResultDimension, TestResults, Variant, VariantValues } from '../contract'
import { PARAMS, comparedParams, formatParam, type ParamValues } from '../params'
import { BENCH, BENCH_STATS, DATES, shaped } from './world'
import { fixtureId, gauss, hash, rng, round } from './random'

const EFFECT_BY_MODEL: Readonly<Record<string, number>> = { logit: 0, ridge: -0.2, knn: -0.4, svm: 0.3, forest: 0.6, gbm: 1.0 }

function num(v: VariantValues, id: string, fallback: number): number {
  const x = v[id]
  return typeof x === 'number' ? x : fallback
}

/** How a combination of settings moves the result, in the synthetic world. */
function effect(v: VariantValues): number {
  let e = 0.2 + (EFFECT_BY_MODEL[String(v.model)] ?? 0.4)
  e += 0.6 - Math.abs(num(v, 'conf', 55) - 55) * 0.06
  e -= Math.abs(num(v, 'horizon', 10) - 10) * 0.045
  e -= (num(v, 'cost', 5) - 5) * 0.08 + (num(v, 'slip', 2) - 2) * 0.1
  e -= Math.abs(num(v, 'smooth', 5) - 5) * 0.05
  e += Math.min(num(v, 'minhold', 0), 10) * 0.07
  e -= Math.abs(num(v, 'train', 504) - 504) / 1000
  e -= v.exec === 'signal_close' ? -0.3 : v.exec === 'next_open' ? 0.1 : 0
  return e
}

const PRIORITY = ['model', 'conf', 'horizon']

const BENCHMARK_SYMBOL: Readonly<Record<string, string>> = { market: 'SPY', 'big-tech': 'QQQ', 'total-market': 'VTI', 'small-caps': 'IWM' }
/** The platform has not built the sealed hold-out or the precomputed settings. */
const NOT_BUILT = {
  holdOut: { status: 'not_available', reason: 'not_built', applied: false },
  grids: { status: 'not_available', reason: 'not_built' },
} as const

/** No count: cash has no benchmark, and an unproven run records none. */
const NO_DAYS = { benchmarkDaysMissing: null, benchmarkDaysTotal: null } as const

const variantName = (index: number) => `v${String(index + 1).padStart(3, '0')}`

export function dimensionsOf(values: ParamValues): ResultDimension[] {
  const ids = PARAMS.map((p) => p.id)
  const order = [...PRIORITY, ...ids.filter((i) => !PRIORITY.includes(i))]
  return comparedParams(values)
    .sort((a, b) => order.indexOf(a) - order.indexOf(b))
    .map((id) => {
      const p = PARAMS.find((q) => q.id === id)
      const vals = [...(values[id] ?? [])]
      // A served setting params.ts does not list (ENG-890 U2): the fixture has no words for it.
      if (!p) return { id, label: id, values: vals, labels: vals.map(String) }
      if (p.kind === 'num') vals.sort((a, b) => Number(a) - Number(b))
      return { id, label: p.label, values: vals, labels: vals.map((v) => formatParam(id, v)) }
    })
}

function cartesian(dims: readonly ResultDimension[]): Record<string, ParamValue>[] {
  let out: Record<string, ParamValue>[] = [{}]
  for (const d of dims) {
    const next: Record<string, ParamValue>[] = []
    for (const o of out) for (const value of d.values) next.push({ ...o, [d.id]: value })
    out = next
  }
  return out
}

/** The deepest fall from a running high, in PERCENT (0 or below), of a value-of-1 series. */
export function deepestFall(series: readonly number[]): number {
  let peak = series[0] ?? 1
  let deepest = 0
  for (const x of series) {
    peak = Math.max(peak, x)
    deepest = Math.min(deepest, x / peak - 1)
  }
  return round(deepest * 100, 1)
}

export function buildResults(args: {
  id: string
  thesisId: string
  statement: string
  values: ParamValues
  seed: number
  base: number
  receipt: Quote | null
}): TestResults {
  const dims = dimensionsOf(args.values)
  const combos = cartesian(dims).slice(0, 400)
  const r = rng(args.seed)
  const spikeAt = combos.length >= 9 ? args.seed % combos.length : -1
  const variants: Variant[] = combos.map((c, i): Variant => {
    const v: Record<string, ParamValue> = { ...c }
    for (const p of PARAMS) if (v[p.id] == null) v[p.id] = (args.values[p.id] ?? [p.def[0]])[0]
    const ex = args.base + effect(v) + (i === spikeAt ? 2.6 : 0) + gauss(r) * 0.7
    const series = shaped(args.seed + i * 7, ex, 1.2)
    return {
      id: variantName(i),
      values: v,
      excessPoints: round(ex, 1),
      // Net minus excess is the benchmark's own return, to the decimal shown.
      netReturn: round(round(BENCH_STATS.ret * 100, 1) + round(ex, 1), 1),
      sharpe: round(0.55 + ex * 0.16 + gauss(r) * 0.08, 2),
      hitRate: round(0.505 + ex * 0.004 + gauss(r) * 0.004, 3),
      series,
      // ENG-374: the deepest fall of this made-up series, in percent (0 or below), as the durable record keeps it.
      worstFall: deepestFall(series),
      dates: null,
      benchmarkSeries: null,
      benchmarkSymbol: BENCHMARK_SYMBOL[String(v.bench)] ?? null,
      benchmarkDaysMissing: 0,
      benchmarkDaysTotal: DATES.length,
      grossReturn: round(round(BENCH_STATS.ret * 100, 1) + round(ex, 1) + 1.2, 1),
      costPoints: 1.2,
      costDragPoints: 1.2,
      returnBasis: 'price_return',
      matchesLabelBasis: false,
      unavailable: {},
    }
  })
  return {
    id: args.id,
    thesisId: args.thesisId,
    statement: args.statement,
    dimensions: dims,
    variants,
    status: 'completed',
    benchmarkSeries: BENCH,
    dates: DATES,
    unavailable: {},
    // One receipt is shared by several fixture sets: its counts follow the set it is attached to.
    receipt: args.receipt ? { ...args.receipt, variants: variants.length, simulations: variants.length } : null,
    ...NOT_BUILT,
  }
}

/** A variant whose worker did not save the daily series: its totals stand, and nothing day by day. */
function withoutDays(v: Variant): Variant {
  return {
    ...v,
    series: null,
    dates: null,
    benchmarkSeries: null,
    hitRate: null,
    worstFall: null,
    unavailable: { benchmarkSeries: 'daily_series_not_exported', ...v.unavailable, series: 'daily_series_not_exported', hitRate: 'daily_series_not_exported', worstFall: 'series_invalid' },
  }
}

/** A run whose worker did not save the daily series of any variant. */
export function withoutDailySeries(results: TestResults): TestResults {
  return { ...results, variants: results.variants.map(withoutDays), dates: null, benchmarkSeries: null, unavailable: { dates: 'daily_series_incomplete', benchmarkSeries: 'benchmark_incomplete' } }
}

/**
 * The gaps the platform really answers with: a test against cash, shorter
 * periods that leave no shared axis, a run whose worker did not save the daily
 * series, a variant that never held a position and one whose benchmark had days
 * without a price.
 */
export function withGaps(results: TestResults): TestResults {
  const variants = results.variants.map((variant): Variant => {
    const { history, bench } = variant.values
    const from = history === 1 ? Math.floor(DATES.length / 2) : 0
    const dates = DATES.slice(from)
    const rebased = (line: readonly number[]) => line.slice(from).map((x) => round(x / line[from], 6))
    const own = { ...variant, dates, series: rebased(variant.series!), benchmarkSeries: rebased(BENCH), benchmarkDaysTotal: dates.length }
    if (bench === 'cash') {
      const cash = { ...own, ...NO_DAYS, benchmarkSeries: null, excessPoints: null, unavailable: { benchmarkSeries: 'benchmark_is_cash', excessPoints: 'benchmark_is_cash' } }
      return history === 1 ? withoutDays(cash) : cash
    }
    if (bench !== 'big-tech') return own
    if (history === 3) {
      const flat = dates.map(() => 1)
      return {
        ...own,
        series: flat,
        benchmarkSeries: flat,
        netReturn: 0,
        // It never held a position, so it never fell: 0 is the real figure.
        worstFall: 0,
        excessPoints: null,
        sharpe: null,
        hitRate: null,
        unavailable: { excessPoints: 'no_activity', sharpe: 'undefined_no_volatility', hitRate: 'no_active_positions' },
      }
    }
    return {
      ...own,
      benchmarkSeries: null,
      benchmarkDaysMissing: 3,
      excessPoints: null,
      sharpe: null,
      hitRate: null,
      unavailable: { benchmarkSeries: 'benchmark_days_missing', excessPoints: 'benchmark_days_missing', sharpe: 'not_recorded', hitRate: 'symbol_summary_invalid' },
    }
  })
  return {
    ...results,
    variants,
    dates: null,
    benchmarkSeries: null,
    unavailable: { dates: 'daily_series_incomplete', benchmarkSeries: 'benchmark_incomplete' },
  }
}

/**
 * Shared dates and no benchmark line anywhere: the stored series does not agree
 * with the recorded total, while the points against it still come from the totals.
 */
export function withoutBenchmarkSeries(results: TestResults): TestResults {
  return {
    ...results,
    variants: results.variants.map((v): Variant => ({ ...v, unavailable: { benchmarkSeries: 'benchmark_series_invalid' } })),
    benchmarkSeries: null,
    unavailable: { benchmarkSeries: 'benchmark_incomplete' },
  }
}

/**
 * A run from before the engine marked each benchmark day: no variant has a
 * benchmark line or points against it.
 */
export function withUnprovenBenchmark(results: TestResults): TestResults {
  return {
    ...results,
    variants: results.variants.map((v): Variant => ({
      ...v,
      ...NO_DAYS,
      excessPoints: null,
      unavailable: { benchmarkSeries: 'benchmark_completeness_unknown', excessPoints: 'benchmark_completeness_unknown' },
    })),
    benchmarkSeries: null,
    unavailable: { benchmarkSeries: 'benchmark_incomplete' },
  }
}

/** A test whose results retention removed; `purged` also removes the receipt with the job. */
export function expired(results: TestResults, purged: boolean): TestResults {
  return {
    ...results,
    status: 'expired',
    variants: [],
    dates: null,
    benchmarkSeries: null,
    unavailable: purged ? { receipt: 'test_purged' } : {},
    receipt: purged ? null : results.receipt,
  }
}

export function resultsId(key: string): string {
  return fixtureId(`results:${key}`)
}

export function seedFor(text: string): number {
  return hash(text) % 900
}
