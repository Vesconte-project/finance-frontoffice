/**
 * Growth chart helpers (quarterly exploration, rounds 6-7, PROTOTYPE), shared by the server
 * block and the client chart. In production the trend, the reasons and the breaks come from
 * the pipeline; here they are worked out from served rows and fixtures.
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
  /** The trend: 5-year compound rate (years) or rolling four-quarter growth (quarters). */
  trend: number | null
  /** Consumer-price inflation that year, in the reporting currency's own index (years only). */
  inflation: number | null
  currency: string | null
}
export type CurrencyBreak = { key: string; year: number; from: string; to: string }

/** Years: the trend is the compound rate of the five growth years ending there, all present and consecutive. */
export const TREND_YEARS = 5

export function withYearTrend(rows: Omit<GrowthPeriod, 'trend'>[]): GrowthPeriod[] {
  return rows.map((row, index) => {
    const span = rows.slice(Math.max(0, index - TREND_YEARS + 1), index + 1)
    const ok = span.length === TREND_YEARS && span.every((r, i) => r.growth !== null && (i === 0 || r.year === span[i - 1].year + 1))
    return { ...row, trend: ok ? span.reduce((acc, r) => acc * (1 + (r.growth as number)), 1) ** (1 / TREND_YEARS) - 1 : null }
  })
}

/**
 * Quarters: the trend is rolling four-quarter growth, the last four quarters' total on the
 * four quarters a year earlier (eight consecutive quarters in one currency). It is the
 * yearly pace seen every quarter, without the noise of a single quarter.
 */
export function withQuarterTrend(rows: Omit<GrowthPeriod, 'trend'>[], values: number[]): GrowthPeriod[] {
  return rows.map((row, index) => {
    if (index < 7) return { ...row, trend: null }
    const span = rows.slice(index - 7, index + 1)
    if (span.some((r) => r.currency !== row.currency)) return { ...row, trend: null }
    const recent = values.slice(index - 3, index + 1).reduce((a, b) => a + b, 0)
    const before = values.slice(index - 7, index - 3).reduce((a, b) => a + b, 0)
    return { ...row, trend: before > 0 ? recent / before - 1 : null }
  })
}

/**
 * The header word (round 8): the recent pace against the longer one.
 * Years: the 3-year compound rate against the 5-year compound rate (the trend's last value).
 * Quarters: the rolling four-quarter growth (one year) against its 3-year compound rate
 * (the four-quarter growths now, 4 and 8 quarters back, chained).
 * More than 1.5 points below reads "Slowing", more than 1.5 above "Speeding up", else "Steady".
 * Short histories (no 5-year trend; under 16 quarters): the latest growth against the
 * average of the two before it, with a 3-point band, since single periods move more.
 */
export const DEAD_BAND = { trend: 0.015, single: 0.03 }

const chain = (values: number[]) => values.reduce((acc, v) => acc * (1 + v), 1) ** (1 / values.length) - 1

export function growthWord(rows: GrowthPeriod[], quarters: boolean): string | null {
  const last = rows.at(-1)
  if (!last) return null
  const word = (gap: number, band: number) => (gap < -band ? 'Slowing' : gap > band ? 'Speeding up' : 'Steady')
  if (last.trend !== null) {
    if (!quarters) {
      const three = rows.slice(-3)
      const ok = three.length === 3 && three.every((r, i) => r.growth !== null && (i === 0 || r.year === three[i - 1].year + 1))
      if (ok) return word(chain(three.map((r) => r.growth as number)) - last.trend, DEAD_BAND.trend)
    } else {
      const back = [rows.at(-5)?.trend, rows.at(-9)?.trend]
      if (back.every((v) => v !== null && v !== undefined)) return word(last.trend - chain([last.trend, ...(back as number[])]), DEAD_BAND.trend)
    }
  }
  const valued = rows.filter((r) => r.growth !== null)
  const now = valued.at(-1)
  const before = valued.slice(-3, -1)
  if (!now || now !== last || before.length === 0) return null
  return word((now.growth as number) - before.reduce((a, r) => a + (r.growth as number), 0) / before.length, DEAD_BAND.single)
}

/**
 * Clipping: a bar is clipped when it is more than 3 times the median size of the shown
 * bars and above 30%. The axis then ends at the largest unclipped value (with the trend and
 * inflation), the clipped bar runs to the edge with a break mark and carries its true value.
 */
export function clipLimit(values: number[]): number | null {
  const sizes = values.map(Math.abs).sort((a, b) => a - b)
  if (sizes.length < 3) return null
  const median = sizes[Math.floor(sizes.length / 2)]
  const limit = Math.max(0.3, median * 3)
  return sizes.at(-1)! > limit ? limit : null
}
