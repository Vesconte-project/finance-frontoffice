import type { EntryExitData, Fall, FallsData, HoldingRange } from '@/lib/instruments/charts-time'
import type { SeriesPoint } from '@/lib/instruments/view'
import { dailySeries, LAST_DAY } from '@/lib/qa/instruments/seed'

/**
 * Invented data for the board of the time, range and distribution charts. What is worked
 * out here (yearly returns, falls, shares) stands in for fields that arrive.
 */

const round = (value: number, digits = 1) => Number(value.toFixed(digits))

/** One invented fund, payouts reinvested: a slow bear, a deep one, a sudden one. */
const FUND = dailySeries('2000-12-29', {
  seed: 41,
  noise: 0.028,
  memory: 0.975,
  decimals: 4,
  through: [
    ['2000-12-29', 100], ['2003-03-12', 58], ['2007-07-16', 118], ['2009-03-09', 54], ['2011-05-02', 104], ['2011-10-04', 84],
    ['2015-06-22', 172], ['2016-02-11', 146], ['2018-09-20', 218], ['2018-12-24', 178], ['2020-02-19', 268], ['2020-03-23', 178],
    ['2021-11-16', 372], ['2022-10-12', 276], ['2024-07-10', 452], ['2025-04-08', 384], ['2026-10-02', 566], [LAST_DAY, 541],
  ],
})
const yearEnd = new Map(FUND.map((point) => [Number(point.date.slice(0, 4)), point.value]))
const perYear = (from: number, to: number, years: number) => (Math.pow(to / from, 1 / years) - 1) * 100

function entryExit(from: number, to: number, level: (year: number) => number | undefined): EntryExitData {
  const cells: EntryExitData['cells'][number][] = []
  for (let bought = from; bought <= to; bought += 1) {
    for (let sold = bought; sold <= to; sold += 1) {
      const start = level(bought - 1), end = level(sold)
      cells.push(start === undefined || end === undefined
        ? { bought, sold, value: null, missing: 'No price' }
        : { bought, sold, value: round(perYear(start, end, sold - bought + 1)), total: round((end / start - 1) * 100) })
    }
  }
  return { from, to, lastDate: LAST_DAY, cells }
}

export const ENTRY_EXIT = entryExit(2001, 2026, (year) => yearEnd.get(year))

/** Sixty-six years, for the drawing without numbers. */
const LONG = dailySeries('1960-12-30', {
  seed: 7, noise: 0.05, memory: 0.985, decimals: 4,
  through: [['1960-12-30', 10], ['1968-11-29', 24], ['1974-10-03', 14], ['1987-08-25', 92], ['1987-12-04', 64], ['2000-03-24', 420], ['2002-10-09', 230], ['2007-10-09', 470], ['2009-03-09', 214], ['2021-12-31', 1900], ['2022-10-12', 1460], [LAST_DAY, 3000]],
})
const longEnd = new Map(LONG.map((point) => [Number(point.date.slice(0, 4)), point.value]))
export const ENTRY_EXIT_LONG = entryExit(1961, 2026, (year) => (year === 1973 ? undefined : longEnd.get(year)))

const monthEnds = [...new Map(FUND.map((point) => [point.date.slice(0, 7), point])).values()]

function holding(years: number): HoldingRange {
  const label = years === 1 ? '1 year' : `${years} years`
  const results = monthEnds.slice(years * 12).map((end, index) => ({
    value: round(perYear(monthEnds[index].value, end.value, years)), from: monthEnds[index].date.slice(0, 7), to: end.date.slice(0, 7),
  })).sort((a, b) => a.value - b.value)
  return {
    key: String(years), label, periods: results.length,
    worst: results[0] ?? null, best: results.at(-1) ?? null,
    middle: results[Math.floor(results.length / 2)]?.value ?? null,
    belowZero: results.length ? round((results.filter((item) => item.value < 0).length / results.length) * 100) : null,
  }
}

export const HOLDING: HoldingRange[] = [
  ...[1, 3, 5, 10, 20].map(holding),
  { key: '25', label: '25 years', worst: null, middle: null, best: null, belowZero: null, periods: 12, tooFew: 'Only 12 periods' },
]

const MONTH_MS = 30.4375 * 86_400_000
const monthsBetween = (from: string, to: string) => Math.max(1, Math.round((Date.parse(to) - Date.parse(from)) / MONTH_MS))

function fallsOf(points: readonly SeriesPoint[], names: Record<string, string>, beyond: number): { below: SeriesPoint[]; falls: Fall[] } {
  let high = points[0]
  let low = points[0]
  const below: SeriesPoint[] = []
  const falls: Fall[] = []
  const close = (end: SeriesPoint | null) => {
    const depth = round((low.value / high.value - 1) * 100)
    if (depth > beyond) return
    const run = points.filter((point) => point.date >= high.date && point.date <= (end ?? points.at(-1)!).date)
    const year = low.date.slice(0, 4)
    falls.push({
      key: high.date, label: names[year] ?? year, depth, from: high.date, low: low.date, recovered: end?.date ?? null,
      monthsDown: monthsBetween(high.date, low.date), monthsBack: end ? monthsBetween(low.date, end.date) : null,
      path: run.filter((_, index) => index % 5 === 0 || index === run.length - 1).map((point) => ({
        step: round((Date.parse(point.date) - Date.parse(high.date)) / MONTH_MS, 2), value: round((point.value / high.value - 1) * 100, 2),
      })),
    })
  }
  for (const point of points) {
    if (point.value >= high.value) {
      close(point)
      high = point
      low = point
    } else if (point.value < low.value) low = point
    below.push({ date: point.date, value: round((point.value / high.value - 1) * 100, 2) })
  }
  close(null)
  return { below, falls: falls.sort((a, b) => a.depth - b.depth).slice(0, 5) }
}

const FALLS_OF_FUND = fallsOf(FUND, { 2020: 'Pandemic', 2022: 'Rate rises' }, -4)
const SECOND = dailySeries('2000-12-29', { seed: 12, noise: 0.018, memory: 0.98, decimals: 4, through: [['2000-12-29', 100], ['2003-03-12', 88], ['2007-07-16', 126], ['2009-03-09', 96], ['2015-06-22', 170], ['2020-02-19', 214], ['2020-03-23', 178], ['2021-11-16', 246], ['2022-10-12', 201], [LAST_DAY, 292]] })

export const FALLS: FallsData = {
  points: FALLS_OF_FUND.below,
  falls: FALLS_OF_FUND.falls,
  compare: { label: 'Qa Balanced Fund', points: fallsOf(SECOND, {}, -10).below },
}
