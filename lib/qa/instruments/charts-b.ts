import { formatMonth, formatMonthYearTick } from '@/lib/format-date'
import type { CurveLine, CurveSnapshot, CurveTerm, EntryExitData, Fall, FallsData, HoldingRange, OverlayLine } from '@/lib/instruments/charts-time'
import type { SeriesPoint } from '@/lib/instruments/view'
import { dailySeries, LAST_DAY, seeded } from '@/lib/qa/instruments/seed'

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
    ['2021-11-16', 372], ['2022-10-12', 276], ['2024-07-10', 452], ['2025-04-08', 384], ['2026-03-06', 566], [LAST_DAY, 398],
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

/* ---------- Curves ---------- */

const TERMS: [string, string, number][] = [['1M', '1 month', 1 / 12], ['3M', '3 months', 0.25], ['6M', '6 months', 0.5], ['1Y', '1 year', 1], ['2Y', '2 years', 2], ['3Y', '3 years', 3], ['5Y', '5 years', 5], ['7Y', '7 years', 7], ['10Y', '10 years', 10], ['20Y', '20 years', 20], ['30Y', '30 years', 30]]
export const YIELD_TERMS: CurveTerm[] = TERMS.map(([key, name, at]) => ({ key, label: key, name, at }))

/** A yield curve from its short end, its dip and its long end. */
const curve = (short: number, dip: number, long: number, without: readonly string[] = []) => Object.fromEntries(TERMS.map(([key, , at]) => [
  key,
  without.includes(key) ? null : round(long + (short - long) * Math.exp(-at / 1.6) - dip * (at / 3) * Math.exp(1 - at / 3) + 0.22 * Math.exp(-((at - 20) ** 2) / 40), 2),
]))

export const CURVE_HISTORY: CurveSnapshot[] = Array.from({ length: 60 }, (_, index) => {
  const time = Date.UTC(2022, 1 + index, 0)
  const share = index / 59
  const date = index === 59 ? LAST_DAY : new Date(time).toISOString().slice(0, 10)
  const short = share < 0.32 ? 0.2 + (share / 0.32) * 5.1 : share < 0.52 ? 5.3 : 5.3 - ((share - 0.52) / 0.48) * 1.75
  const long = 2 + 2.5 * Math.min(1, share / 0.36) + 0.35 * Math.sin(index / 5)
  return { date, values: curve(short, 0.12 + 0.5 * Math.max(0, short - 4) / 1.4, long) }
})

export const YIELDS_NOW: CurveLine = { key: 'now', label: 'Last close', ...CURVE_HISTORY.at(-1)! }
export const YIELDS_YEAR_AGO: CurveLine = { key: 'year', label: 'A year ago', ...CURVE_HISTORY[47] }
export const YIELDS_GERMANY: CurveLine = { key: 'de', label: 'Germany', date: LAST_DAY, values: curve(1.9, 0.05, 2.9, ['1M', '3Y', '20Y']) }

/** Oil by delivery month: near months above far ones, then the other way a year ago. */
export const OIL_TERMS: CurveTerm[] = Array.from({ length: 24 }, (_, index) => {
  const time = Date.UTC(2027, 1 + index, 1)
  return { key: String(index), label: formatMonthYearTick(time)!, name: `${formatMonth(time)!} delivery`, at: index + 2 }
})
const oil = (near: number, far: number, bend: number) => Object.fromEntries(OIL_TERMS.map((term, index) => [term.key, round(far + (near - far) * Math.exp(-index / bend), 2)]))
export const OIL_CURVES: CurveLine[] = [
  { key: 'now', label: 'Last close', date: LAST_DAY, values: oil(68.4, 62.1, 7) },
  { key: 'month', label: 'A month ago', date: '2026-11-18', values: oil(65.2, 62.6, 9) },
  { key: 'year', label: 'A year ago', date: '2025-12-18', values: oil(59.8, 64.3, 8) },
]
export const FORWARD_TERMS: CurveTerm[] = Array.from({ length: 10 }, (_, index) => ({ key: String(index), label: String(2027 + index), name: `1-year rate in ${2027 + index}`, at: index }))
export const FORWARDS: CurveLine[] = [
  { key: 'now', label: 'Last close', date: LAST_DAY, values: Object.fromEntries([3.4, 3.2, 3.35, 3.6, 3.85, 4.1, 4.3, 4.45, 4.55, 4.6].map((value, index) => [index, value])) },
  { key: 'year', label: 'A year ago', date: '2025-12-18', values: Object.fromEntries([3.7, 3.3, 3.3, 3.45, 3.7, 3.95, 4.15, 4.3, 4.4, 4.5].map((value, index) => [index, value])) },
]

/** Closes for 20 trading days after each release, above and below what was expected. */
export const AFTER_RELEASE: OverlayLine[] = Array.from({ length: 16 }, (_, index) => {
  const random = seeded(300 + index)
  const above = index % 2 === 0
  let value = 0
  return {
    key: String(index), label: formatMonth(Date.UTC(2025, 8 + index, 1))!, group: above ? 0 as const : 1 as const, current: index === 15,
    path: Array.from({ length: 21 }, (_, step) => {
      value += step === 0 ? 0 : (random() - 0.5) * 1.1 + (step === 1 ? (above ? -0.7 : 0.6) : above ? -0.03 : 0.04)
      return { step, value: round(value, 2) }
    }),
  }
})
