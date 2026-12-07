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
 * The header word (round 10, no trend line): the average growth of the last three years
 * against the average of the three years before them (Quarters: the last four quarters
 * against the four before). More than 1.5 points lower reads "Slowing", more than 1.5 higher
 * "Speeding up", otherwise "Steady". With fewer periods (under 6 years, under 8 quarters):
 * the latest growth against the average of the two before it, with a 3-point band, since
 * single periods move more. Fewer than three growth periods, or no growth in the latest
 * period: no word.
 */
export const DEAD_BAND = { average: 0.015, single: 0.03 }

const mean = (values: number[]) => values.reduce((a, b) => a + b, 0) / values.length

export function growthWord(rows: GrowthPeriod[], quarters: boolean): string | null {
  const last = rows.at(-1)
  if (!last || last.growth === null) return null
  const values = rows.flatMap((r) => (r.growth === null ? [] : [r.growth]))
  const word = (gap: number, band: number) => (gap < -band ? 'Slowing' : gap > band ? 'Speeding up' : 'Steady')
  const n = quarters ? 4 : 3
  if (values.length >= 2 * n) return word(mean(values.slice(-n)) - mean(values.slice(-2 * n, -n)), DEAD_BAND.average)
  if (values.length >= 3) return word(values.at(-1)! - mean(values.slice(-3, -1)), DEAD_BAND.single)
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
