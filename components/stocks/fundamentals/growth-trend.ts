/**
 * Growth chart helpers (quarterly exploration, rounds 6-10, PROTOTYPE), shared by the server
 * block and the client chart. In production the reasons and the breaks come from the
 * pipeline; here they are worked out from served rows and fixtures. Round 10 (founder):
 * no trend line.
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

/**
 * The header word (round 11): the median growth of the last three years against the median
 * of the three years before them (Quarters: the last four quarters against the four before).
 * A median, so one outlier year (a loss year, a jump) does not cancel what the bars show.
 * More than 1.5 points lower reads "Slowing", more than 1.5 higher "Speeding up", otherwise
 * "Steady". With fewer periods (under 6 years, under 8 quarters): the latest growth against
 * the average of the two before it, with a 3-point band. Fewer than three growth periods, or
 * no growth in the latest period: no word.
 */
export const DEAD_BAND = { median: 0.015, single: 0.03 }

const mean = (values: number[]) => values.reduce((a, b) => a + b, 0) / values.length
const median = (values: number[]) => {
  const sorted = [...values].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2
}

export function growthWord(rows: GrowthPeriod[], quarters: boolean): string | null {
  const last = rows.at(-1)
  if (!last || last.growth === null) return null
  const values = rows.flatMap((r) => (r.growth === null ? [] : [r.growth]))
  const word = (gap: number, band: number) => (gap < -band ? 'Slowing' : gap > band ? 'Speeding up' : 'Steady')
  const n = quarters ? 4 : 3
  if (values.length >= 2 * n) return word(median(values.slice(-n)) - median(values.slice(-2 * n, -n)), DEAD_BAND.median)
  if (values.length >= 3) return word(values.at(-1)! - mean(values.slice(-3, -1)), DEAD_BAND.single)
  return null
}

/** Growth after inflation: (1 + growth) / (1 + inflation) − 1, never a subtraction. */
export function realGrowth(growth: number | null, inflation: number | null): number | null {
  return growth === null || inflation === null ? null : (1 + growth) / (1 + inflation) - 1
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
