/**
 * The share price by period for Ownership & Capital's price-story chapters.
 */

const DAY = /^\d{4}-\d{2}-\d{2}/

export type PricePeriod = {
  key: string
  /** "2024" or "Q3 2024". */
  label: string
  /** Compact axis name: '24 or Q3 '24. */
  short: string
  /** First and last trading days of the period in the loaded prices. */
  startDate: string
  endDate: string
  /** The close before the period (the previous period's last close), else its first close. */
  startClose: number
  /** The period's last close. */
  endClose: number
}

/**
 * The share price by year or by quarter since a date: each period's last
 * close, and the close it started from. Reported closes only; nothing is
 * derived beyond picking them.
 */
export function pricePeriods(
  points: ReadonlyArray<{ date: string; close: number }>,
  period: 'year' | 'quarter',
  since: string,
): PricePeriod[] {
  const sorted = points
    .filter((point) => DAY.test(point.date) && Number.isFinite(point.close) && point.close > 0)
    .sort((left, right) => left.date.localeCompare(right.date))
  const periods: PricePeriod[] = []
  let previousClose: number | null = null
  let current: { key: string; label: string; short: string; startDate: string; endDate: string; startClose: number; endClose: number } | null = null
  for (const point of sorted) {
    const year = point.date.slice(0, 4)
    const quarter = Math.floor((Number(point.date.slice(5, 7)) - 1) / 3) + 1
    const key = period === 'year' ? year : `${year}-Q${quarter}`
    if (point.date < since) {
      previousClose = point.close
      continue
    }
    if (!current || current.key !== key) {
      if (current) {
        periods.push(current)
        previousClose = current.endClose
      }
      current = {
        key,
        label: period === 'year' ? year : `Q${quarter} ${year}`,
        short: period === 'year' ? `'${year.slice(-2)}` : `Q${quarter} '${year.slice(-2)}`,
        startDate: point.date.slice(0, 10),
        endDate: point.date.slice(0, 10),
        startClose: previousClose ?? point.close,
        endClose: point.close,
      }
      continue
    }
    current.endDate = point.date.slice(0, 10)
    current.endClose = point.close
  }
  if (current) periods.push(current)
  return periods
}
