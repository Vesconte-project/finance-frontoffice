/**
 * Growth chart helpers (quarterly exploration, rounds 6-12, PROTOTYPE), shared by the server
 * block and the client chart. In production the reasons, the breaks and the price series
 * come from the pipeline; here they are worked out from served rows and fixtures.
 *
 * Round 12, definitions adopted (founder + economic advice, 2026-12-07): the bar is reported
 * growth; a tick marks that year's inflation; the distance from tick to bar end is the
 * change after inflation, (1 + g) / (1 + i) − 1. Never called "real growth".
 */

/** Why a period has no growth bar. */
export type NoGrowth = 'first' | 'currency' | 'negative-base' | 'transition' | 'after-transition' | 'missing'

export type GrowthPeriod = {
  /** Stable key: the period end. */
  key: string
  /** Fiscal year (a quarter's fiscal year in Quarters mode). */
  year: number
  /** "Q3" in Quarters mode. */
  quarter?: string
  /** Growth on the same period a year earlier, as reported; null with a `reason`. */
  growth: number | null
  reason?: NoGrowth
  /** Months in a fiscal-transition year (only on that year). */
  months?: number
  /** Consumer-price inflation that year, in the reporting currency's own index (years only). */
  inflation: number | null
  currency: string | null
}
export type CurrencyBreak = { key: string; year: number; from: string; to: string }

/** Inflation above this is not adjusted for: the bar is drawn plain and says why. */
export const HIGH_INFLATION = 0.1
/** Growth within half a point of inflation reads "in line" (no sliver is drawn). */
export const IN_LINE = 0.005

/** How a bar relates to that year's prices. */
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

const median = (values: number[]) => {
  const sorted = [...values].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2
}

/**
 * The header word (round 12, adopted), judged on growth after inflation (Quarters, with no
 * quarterly prices: on reported growth): the median of the last three years against the
 * median of the three before (Quarters: four and four). Dead band: the larger of 1.5 points
 * and a quarter of the earlier median. "Shrinking" when the recent median is below zero,
 * else "Growing faster" / "Steady" / "Growing slower". No word with fewer than six valid
 * years (eight quarters), or when any of them is not comparable (no bar, or not adjusted).
 */
export function growthWord(rows: GrowthPeriod[], quarters: boolean): string | null {
  const n = quarters ? 4 : 3
  const window = rows.slice(-2 * n)
  if (window.length < 2 * n) return null
  const values = window.map((r) => (quarters ? r.growth : realGrowth(r.growth, r.inflation)))
  if (values.some((v) => v === null)) return null
  const recent = median(values.slice(-n) as number[])
  const earlier = median(values.slice(0, n) as number[])
  const band = Math.max(0.015, Math.abs(earlier) / 4)
  if (recent < 0) return 'Shrinking'
  return recent - earlier > band ? 'Growing faster' : recent - earlier < -band ? 'Growing slower' : 'Steady'
}

/** Round 13: why the pace word is withheld, in one short sentence; null when a word is shown. */
export function growthWordGap(rows: GrowthPeriod[], quarters: boolean): string | null {
  const n = quarters ? 4 : 3
  const unit = quarters ? 'quarters' : 'years'
  const window = rows.slice(-2 * n)
  if (window.length < 2 * n) return `No pace word: fewer than ${quarters ? 'eight' : 'six'} ${unit} on record.`
  if (window.some((r) => r.growth === null)) return `No pace word: one of the last ${quarters ? 'eight' : 'six'} ${unit} is not comparable.`
  if (!quarters && window.some((r) => priceCase(r.growth, r.inflation) === 'high')) return 'No pace word: inflation too high to adjust in one of the last six years.'
  if (!quarters && window.some((r) => realGrowth(r.growth, r.inflation) === null)) return 'No pace word: no price series for one of the last six years.'
  return null
}

/**
 * Clipping: a bar is clipped when it is more than 3 times the median size of the shown
 * bars and above 30%. The axis then ends at the largest unclipped value (with the
 * inflation), the clipped bar runs to the edge with a break mark and carries its true value.
 */
export function clipLimit(values: number[]): number | null {
  const sizes = values.map(Math.abs).sort((a, b) => a - b)
  if (sizes.length < 3) return null
  const median = sizes[Math.floor(sizes.length / 2)]
  const limit = Math.max(0.3, median * 3)
  return sizes.at(-1)! > limit ? limit : null
}
