/** Round 6 growth helpers (PROTOTYPE), shared by the server block and the client chart. */

export type GrowthYear = {
  year: number
  /** Reported growth on the year before; null across a break or with no prior year. */
  growth: number | null
  /** 5-year trend; null until five growth years in one currency exist. */
  trend: number | null
  /** The same trend after inflation (each year's growth less that year's inflation). */
  realTrend?: number | null
  /** Consumer-price inflation that year, in the reporting currency's index. */
  inflation: number | null
  currency: string | null
}
export type CurrencyBreak = { year: number; from: string; to: string }

const TREND_YEARS = 5
export const realOf = (y: GrowthYear) => (y.growth === null || y.inflation === null ? null : (1 + y.growth) / (1 + y.inflation) - 1)

/** Trend at each year: the compound rate of the last five growth years, all present. */
export function withTrend(rows: Omit<GrowthYear, 'trend'>[]): GrowthYear[] {
  return rows.map((row, index) => {
    const span = rows.slice(Math.max(0, index - TREND_YEARS + 1), index + 1)
    const ok = span.length === TREND_YEARS && span.every((r, i) => r.growth !== null && (i === 0 || r.year === span[i - 1].year + 1))
    const realOk = ok && span.every((r) => r.inflation !== null)
    return {
      ...row,
      trend: ok ? span.reduce((acc, r) => acc * (1 + (r.growth as number)), 1) ** (1 / TREND_YEARS) - 1 : null,
      realTrend: realOk ? span.reduce((acc, r) => acc * ((1 + (r.growth as number)) / (1 + (r.inflation as number))), 1) ** (1 / TREND_YEARS) - 1 : null,
    }
  })
}

/** One word: the trend now against three years earlier; with no trend yet, growth against the year before. */
export function growthWord(rows: GrowthYear[]): string | null {
  const last = rows.at(-1)
  if (!last) return null
  const earlier = rows.find((r) => r.year === last.year - 3)
  const [now, then] = last.trend !== null && earlier?.trend !== null && earlier ? [last.trend, earlier.trend as number] : [last.growth, rows.at(-2)?.growth ?? null]
  if (now === null || then === null) return null
  return now - then < -0.01 ? 'Slowing' : now - then > 0.01 ? 'Speeding up' : 'Steady'
}

