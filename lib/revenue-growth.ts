/**
 * The Growth block's rules (docs/design/quarterly-view-spec.md, section 4), kept pure so
 * they are unit tested and shared by the server page and the client chart.
 *
 * Adopted 2026-12-07 (founder, with economic advice): the bar is reported growth; when a
 * price series is served, a tick marks that period's inflation and the distance from tick
 * to bar end is the change after inflation, (1 + g) / (1 + i) − 1, never a subtraction and
 * never called "real growth".
 *
 * Inflation is not served yet (spec, section 8, item 6), so every period's `inflation` is
 * null today and the block draws the spec's "no price series" case: plain reported-growth
 * bars, no tick, no legend, and the pace word judged on reported growth. The two-tone cases
 * switch on, without a redesign, as soon as a caller passes served inflation.
 */

/** Why a period has no growth bar (the pipeline's reason codes, spec section 8, item 5). */
export type NoGrowth = 'first' | 'currency' | 'negative-base' | 'transition' | 'after-transition' | 'missing'

export type GrowthPeriod = {
  /** Stable key: the period end. */
  key: string
  /** Fiscal year (a quarter's fiscal year in Quarters). */
  year: number
  /** "Q3" in Quarters. */
  quarter?: string
  /** Growth on the same period a year earlier, as reported; null with a `reason`. */
  growth: number | null
  reason?: NoGrowth
  /** Months in a fiscal year that was not twelve months long (only on that year). */
  months?: number
  /** Consumer-price inflation over the period in the reporting currency's area; null without a price series. */
  inflation: number | null
  currency: string | null
}

export type CurrencyBreak = { key: string; year: number; from: string; to: string }

/** Inflation above this is not adjusted for: the bar is drawn plain and says why. */
export const HIGH_INFLATION = 0.1
/** Growth within half a point of inflation reads "in line" (no sliver is drawn). */
export const IN_LINE = 0.005

/** How a bar relates to that period's prices. */
export type PriceCase = 'none' | 'high' | 'in-line' | 'above' | 'below'

export function priceCase(growth: number | null, inflation: number | null): PriceCase {
  if (growth === null || inflation === null) return 'none'
  if (Math.abs(inflation) > HIGH_INFLATION) return 'high'
  if (Math.abs(growth - inflation) < IN_LINE) return 'in-line'
  return growth > inflation ? 'above' : 'below'
}

/** Growth after inflation: (1 + growth) / (1 + inflation) − 1, never a subtraction; null when not adjusted. */
export function realGrowth(growth: number | null, inflation: number | null): number | null {
  const kind = priceCase(growth, inflation)
  return kind === 'none' || kind === 'high' ? null : (1 + (growth as number)) / (1 + (inflation as number)) - 1
}

/** True when any period carries a price series: the block then judges and draws against prices. */
export function hasPrices(rows: readonly GrowthPeriod[]): boolean {
  return rows.some((row) => row.inflation !== null)
}

const median = (values: number[]) => {
  const sorted = [...values].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2
}

export type PaceWord = 'Growing faster' | 'Steady' | 'Growing slower' | 'Shrinking'

/**
 * The header's pace word: the median of the last three years against the median of the
 * three before (Quarters: four and four). Judged on growth after inflation when the series
 * has prices, else on reported growth. Dead band: the larger of 1.5 points and a quarter of
 * the earlier median. "Shrinking" when the recent median is below zero. No word with fewer
 * than six years (eight quarters), or when any of them is not comparable, not adjusted
 * (high inflation) or without prices in a series that has them.
 */
export function growthWord(rows: readonly GrowthPeriod[], quarters: boolean): PaceWord | null {
  const n = quarters ? 4 : 3
  const window = rows.slice(-2 * n)
  if (window.length < 2 * n) return null
  const adjusted = !quarters && hasPrices(rows)
  const values = window.map((row) => (adjusted ? realGrowth(row.growth, row.inflation) : row.growth))
  if (values.some((value) => value === null)) return null
  const recent = median(values.slice(-n) as number[])
  const earlier = median(values.slice(0, n) as number[])
  const band = Math.max(0.015, Math.abs(earlier) / 4)
  if (recent < 0) return 'Shrinking'
  return recent - earlier > band ? 'Growing faster' : recent - earlier < -band ? 'Growing slower' : 'Steady'
}

/** Why the pace word is withheld, in one short sentence for the ⓘ; null when a word is shown. */
export function growthWordGap(rows: readonly GrowthPeriod[], quarters: boolean): string | null {
  const n = quarters ? 4 : 3
  const count = quarters ? 'eight' : 'six'
  const unit = quarters ? 'quarters' : 'years'
  const window = rows.slice(-2 * n)
  if (window.length < 2 * n) return `No pace word: fewer than ${count} ${unit} on record.`
  if (window.some((row) => row.growth === null)) return `No pace word: one of the last ${count} ${unit} is not comparable.`
  if (quarters || !hasPrices(rows)) return null
  if (window.some((row) => priceCase(row.growth, row.inflation) === 'high')) return 'No pace word: inflation too high to adjust in one of the last six years.'
  if (window.some((row) => realGrowth(row.growth, row.inflation) === null)) return 'No pace word: no price series for one of the last six years.'
  return null
}

/**
 * Clipping (spec, section 4): applied when the shown bars have at least 3 values and the
 * largest is above max(30%, 3 × the median of their sizes). Returns that limit, else null.
 */
export function clipLimit(values: readonly number[]): number | null {
  const sizes = values.map(Math.abs).sort((a, b) => a - b)
  if (sizes.length < 3) return null
  const limit = Math.max(0.3, median(sizes) * 3)
  return sizes.at(-1)! > limit ? limit : null
}

/** Growth figures: one decimal, always, with a sign. */
export function formatGrowth(value: number): string {
  return `${value > 0 ? '+' : value < 0 ? '-' : ''}${Math.abs(value * 100).toFixed(1)}%`
}

type YearPoint = { periodEnd: string; year: number; value: number; currency: string | null }
type ServedGrowth = { periodEnd: string; year: number; value: number | null; emptyReason: string | null }

/** The backend's empty-growth reasons that mean "the year before was zero or below". */
const NEGATIVE_BASE = new Set(['nonpositive_comparison_base'])

/**
 * One growth period per reported fiscal year, from served rows only: the reported years in
 * every currency they were reported in, the served growth rows (values and empty ones with
 * their `emptyReason`) and, optionally, served inflation and fiscal-year lengths, which the
 * pipeline does not serve yet. A reason is given only where the data supports it:
 * the first year; a gap in the years; a change of the reporting currency between two
 * reported years; a served empty growth row on a base of zero or below. Anything else
 * without a served value is "missing".
 */
export function yearGrowthPeriods(
  revenue: readonly YearPoint[],
  growth: readonly ServedGrowth[],
  options: { inflation?: (year: number, currency: string | null) => number | null; months?: ReadonlyMap<number, number> } = {},
): { rows: GrowthPeriod[]; breaks: CurrencyBreak[] } {
  const breaks: CurrencyBreak[] = []
  const rows = revenue.map((point, index): GrowthPeriod => {
    const before = revenue[index - 1]
    const served = growth.find((row) => row.periodEnd === point.periodEnd) ?? growth.find((row) => row.year === point.year)
    const months = options.months?.get(point.year)
    let reason: NoGrowth | undefined
    if (!before) reason = 'first'
    else if (before.year !== point.year - 1) reason = 'missing'
    else if (before.currency && point.currency && before.currency !== point.currency) {
      reason = 'currency'
      breaks.push({ key: point.periodEnd, year: point.year, from: before.currency, to: point.currency })
    } else if (months !== undefined && months !== 12) reason = 'transition'
    else if ((options.months?.get(before.year) ?? 12) !== 12) reason = 'after-transition'
    else if (served && served.value === null && served.emptyReason && NEGATIVE_BASE.has(served.emptyReason)) reason = 'negative-base'
    const value = reason ? null : served?.value ?? null
    return {
      key: point.periodEnd,
      year: point.year,
      growth: value,
      ...(value === null ? { reason: reason ?? 'missing' } : {}),
      ...(months !== undefined && months !== 12 ? { months } : {}),
      inflation: options.inflation?.(point.year, point.currency) ?? null,
      currency: point.currency,
    }
  })
  return { rows, breaks }
}
