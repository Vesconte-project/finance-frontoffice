import { formatMonth, formatMonthTick, formatMonthYearTick } from '@/lib/format-date'
import type { CurveLine, CurveSnapshot, CurveTerm, EntryExitData, EventLane, Fall, FallsData, ExpectedData, ExpectedPoint, HeatColumn, HeatRow, HoldingRange, LaneEvent, OverlayLine, ScatterItem, SpreadDay } from '@/lib/instruments/charts-time'
import { formatSignedInstrumentValue } from '@/lib/instruments/format'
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
export const YIELDS_YEAR_AGO: CurveLine = { key: 'year', label: 'End of last year', ...CURVE_HISTORY[47] }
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

/* ---------- Dots ---------- */

const COUNTRIES = ['Portugal', 'Spain', 'France', 'Germany', 'Italy', 'Ireland', 'Netherlands', 'Belgium', 'Austria', 'Finland', 'Sweden', 'Norway', 'Denmark', 'Poland', 'Greece', 'Turkey', 'Switzerland', 'United Kingdom', 'United States', 'Canada', 'Mexico', 'Brazil', 'Chile', 'Japan', 'South Korea', 'China', 'India', 'Indonesia', 'Vietnam', 'Thailand', 'Australia', 'New Zealand', 'South Africa', 'Egypt', 'Nigeria', 'Kenya', 'Israel', 'Saudi Arabia']
const FAST: Record<string, [number, number]> = { Turkey: [3.4, 11.8], India: [6.4, 4.4], Vietnam: [6.1, 3.3], Egypt: [4.2, 10.9], Nigeria: [3.9, 9.6], China: [4.6, 0.4], Ireland: [5.1, 1.9], Germany: [0.2, 2.2] }
export const COUNTRY_DOTS: ScatterItem[] = [
  ...COUNTRIES.map((name, index) => {
    const random = seeded(500 + index)
    const x = FAST[name]?.[0] ?? round(0.6 + random() * 2.6), y = FAST[name]?.[1] ?? round(1.4 + random() * 3)
    return {
      key: name, name, href: '/qa/instruments/country/portugal', x, y, date: '2026-09', standsOut: name in FAST && name !== 'Vietnam',
      trail: [-5, -4, -3, -2, -1].map((years) => ({
        date: `${2026 + years}-09`,
        x: round(x + (random() - 0.5) * 2.2 + (years === -5 ? 2.4 : 0)), y: round(y + (random() - 0.4) * 1.6 + (years === -4 ? 5.2 : years === -3 ? 2.6 : 0)),
      })),
    }
  }),
  { key: 'Lebanon', name: 'Lebanon', x: null, y: 14.2, missing: 'No growth figure' },
]

/** One dot a week for ten years: the fund's move against the dollar's. */
export const WEEK_DOTS: ScatterItem[] = Array.from({ length: 520 }, (_, index) => {
  const random = seeded(900 + index)
  const wide = () => (random() + random() + random() + random() - 2) * 2.6
  const x = wide() * 0.6
  const date = new Date(Date.parse(LAST_DAY) - (519 - index) * 7 * 86_400_000).toISOString().slice(0, 10)
  return { key: date, name: 'Week', date, x: round(x, 2), y: round(-0.8 * x + wide(), 2) }
})

/** One dot a release: surprise against the day's move in the yield. */
export const RELEASE_DOTS: ScatterItem[] = Array.from({ length: 48 }, (_, index) => {
  const random = seeded(1400 + index)
  const x = round((random() + random() - 1) * 2.4, 1)
  const date = formatMonthKey(Date.UTC(2022, 11 + index, 1))
  return { key: date, name: 'Release', short: formatMonth(date)!, date, x, y: round(x * 0.06 + (random() - 0.5) * 0.14, 2), filled: index < 24 }
})

/* ---------- Expected ---------- */

const POLICY = monthlySteps([['2015-12', 0.375], ['2016-12', 0.625], ['2017-06', 1.125], ['2018-06', 1.875], ['2018-12', 2.375], ['2019-09', 1.875], ['2020-03', 0.125], ['2022-03', 0.375], ['2022-06', 1.625], ['2022-09', 3.125], ['2022-12', 4.375], ['2023-07', 5.375], ['2024-09', 4.875], ['2024-12', 4.375], ['2025-09', 4.125], ['2025-12', 3.625], ['2026-06', 3.375]], '2026-12')

function formatMonthKey(time: number): string {
  return new Date(time).toISOString().slice(0, 7)
}

function monthlySteps(changes: readonly (readonly [string, number])[], to: string): SeriesPoint[] {
  const points: SeriesPoint[] = []
  const [year, month] = changes[0][0].split('-').map(Number)
  let value = changes[0][1]
  for (let step = 0; ; step += 1) {
    const date = formatMonthKey(Date.UTC(year, month - 1 + step, 1))
    if (date > to) return points
    value = changes.find(([at]) => at === date)?.[1] ?? value
    points.push({ date, value })
  }
}

const monthsAfter = (from: string, count: number) => formatMonthKey(Date.UTC(Number(from.slice(0, 4)), Number(from.slice(5, 7)) - 1 + count, 1))
const pathFrom = (from: string, values: readonly number[], every = 3): ExpectedPoint[] => values.map((value, index) => ({ date: monthsAfter(from, (index + 1) * every), value }))
const rateOn = (date: string) => POLICY.find((point) => point.date === date)!.value

export const POLICY_PATH: ExpectedData = {
  actual: { label: 'Policy rate', points: POLICY },
  expected: [
    { key: 'market', label: 'Market pricing', asOf: LAST_DAY, points: pathFrom('2026-12', [3.31, 3.18, 3.04, 2.97, 2.95, 2.96, 3.0, 3.03]).map((point, index) => ({ ...point, ranges: [{ low: round(point.value! - 0.22 * (index + 1) ** 0.75, 2), high: round(point.value! + 0.2 * (index + 1) ** 0.75, 2) }] })) },
    { key: 'officials', label: 'Officials', asOf: '2026-12-09', points: [{ date: '2027-12', value: 3.125 }, { date: '2028-12', value: 3.125 }] },
  ],
  rangeLabels: ['Middle 80% of outcomes'],
  earlier: Array.from({ length: 17 }, (_, index) => {
    const from = monthsAfter('2018-12', index * 6)
    const random = seeded(70 + index)
    const start = rateOn(from)
    const drift = index < 3 ? 0.05 : from < '2022-06' ? 0.16 : from < '2023-06' ? 0.02 : -0.24
    return { key: from, label: 'Market pricing', asOf: `${from}-15`, points: pathFrom(from, Array.from({ length: 8 }, (_, step) => round(Math.max(0.05, start + drift * (step + 1) * (1 - step * 0.05) + (random() - 0.5) * 0.12), 2))) }
  }),
}

const EURO_YEAR = dailySeries('2025-12-18', { seed: 77, noise: 0.012, memory: 0.97, decimals: 4, through: [['2025-12-18', 1.093], ['2026-04-10', 1.128], ['2026-08-20', 1.058], [LAST_DAY, 1.069]] })
const cone = (from: string, value: number, width: number): ExpectedPoint[] => [1, 2, 3, 6, 9, 12].map((months) => {
  const day = from.slice(8)
  const reach = value * width * Math.sqrt(months / 12)
  return { date: `${monthsAfter(from.slice(0, 7), months)}-${day}`, ranges: [{ low: round(value - reach * 1.96, 4), high: round(value + reach * 1.96, 4) }, { low: round(value - reach, 4), high: round(value + reach, 4) }] }
})
export const EURO_CONE: ExpectedData = {
  actual: { label: '1 EUR in USD', points: EURO_YEAR },
  expected: [{ key: 'options', label: 'Priced by options', asOf: LAST_DAY, points: cone(LAST_DAY, EURO_YEAR.at(-1)!.value, 0.075) }],
  rangeLabels: ['95% of outcomes', '68% of outcomes'],
  earlier: ['2026-03-18', '2026-06-18'].map((date) => ({ key: date, label: 'Priced by options', asOf: date, points: cone(date, EURO_YEAR.find((point) => point.date >= date)!.value, 0.068).slice(0, date === '2026-03-18' ? 5 : 4) })),
}

/* ---------- Conditions through time ---------- */

const MONTH_NAMES = Array.from({ length: 12 }, (_, index) => formatMonthTick(Date.UTC(2026, index, 1))!)
export const MONTH_COLUMNS: HeatColumn[] = MONTH_NAMES.map((label) => ({ key: label, label, short: label[0] }))
export const MONTH_ROWS: HeatRow[] = Array.from({ length: 12 }, (_, index) => {
  const year = 2026 - index
  return {
    key: String(year), label: String(year),
    end: formatSignedInstrumentValue(round((yearEnd.get(year)! / yearEnd.get(year - 1)! - 1) * 100), { kind: 'percent' }),
    cells: MONTH_NAMES.map((_, month) => {
      const date = `${year}-${String(month + 1).padStart(2, '0')}`
      const at = monthEnds.findIndex((point) => point.date.startsWith(date))
      return at < 1 ? null : { date, value: round((monthEnds[at].value / monthEnds[at - 1].value - 1) * 100) }
    }),
  }
})

export const PAYMENT_COLUMNS: HeatColumn[] = Array.from({ length: 21 }, (_, index) => ({ key: String(2006 + index), label: String(2006 + index) }))
export const PAYMENT_ROWS: HeatRow[] = ['Mar', 'Jun', 'Sep', 'Dec'].map((label, quarter) => ({
  key: label, label,
  cells: PAYMENT_COLUMNS.map(({ label: year }, index) => {
    const date = `${year}-${['03', '06', '09', '12'][quarter]}`
    if (date > '2026-12' || date < '2006-06') return null
    if (date === '2014-06') return { date, missing: 'No record' }
    const state = date === '2009-06' || date === '2020-06' ? 'missed' : (date > '2008-09' && date < '2010-01') || (date > '2020-04' && date < '2021-03') ? 'low' : 'full'
    return { date, state, note: state === 'missed' ? undefined : `${(0.21 + index * 0.012 - (state === 'low' ? 0.08 : 0)).toFixed(3)} USD a share` }
  }),
}))

const BANKS: [string, string, number][] = [['Federal Reserve', '3.4%', 0], ['European Central Bank', '1.9%', -4], ['Bank of England', '3.5%', 1], ['Bank of Japan', '1.0%', 9], ['Swiss National Bank', '0.0%', -6], ['Bank of Canada', '2.3%', -3], ['Reserve Bank of Australia', '3.6%', 5]]
export const BANK_COLUMNS: HeatColumn[] = Array.from({ length: 36 }, (_, index) => {
  const date = formatMonthKey(Date.UTC(2024, index, 1))
  return { key: date, label: index % 12 === 0 ? date.slice(0, 4) : formatMonthTick(date)!, date }
})
export const BANK_ROWS: HeatRow[] = BANKS.map(([label, end, shift], row) => ({
  key: label, label, end,
  cells: BANK_COLUMNS.map((_, index) => {
    const random = seeded(2000 + row * 40 + index)
    const meets = (index + row) % 3 !== 1
    const moves = meets && random() < 0.5
    const up = shift > 6 ? true : index < 4 && shift > 0
    const size = random() < 0.25 ? 0.5 : 0.25
    return moves && index > 3 + shift && index < 28 + shift ? { state: up ? 'up' : 'down', strength: size * 2, note: `By ${size.toFixed(2)} pts` } : { state: 'flat' }
  }),
}))

export const SPREAD_BANDS = [
  { key: 'far-above', label: 'Over 10% above', side: 'above' as const },
  { key: 'above', label: 'Up to 10% above', side: 'above' as const },
  { key: 'below', label: 'Up to 10% below', side: 'below' as const },
  { key: 'far-below', label: 'Over 10% below', side: 'below' as const },
]
const TWO_YEARS = FUND.filter((point) => point.date > '2024-12-18')
export const SPREAD_LEVEL = { label: 'Qa World Fund', unit: { kind: 'money' as const, currency: 'USD' }, points: TWO_YEARS }
export const SPREAD_DAYS: SpreadDay[] = TWO_YEARS.map((point) => {
  const at = FUND.indexOf(point)
  const window = FUND.slice(at - 199, at + 1)
  const mean = window.reduce((sum, item) => sum + item.value, 0) / window.length
  const above = round(100 / (1 + Math.exp(-(point.value / mean - 1) * 17 - 0.2)))
  const farAbove = round(above * Math.min(0.75, above / 130)), farBelow = round((100 - above) * Math.min(0.75, (100 - above) / 130))
  return { date: point.date, above, shares: [farAbove, round(above - farAbove), round(100 - above - farBelow), farBelow] }
})

/* ---------- Events ---------- */

export const LANES: EventLane[] = [{ key: 'economy', label: 'Economy' }, { key: 'bank', label: 'Central bank' }, { key: 'debt', label: 'Debt sales' }, { key: 'results', label: 'Results' }, { key: 'closed', label: 'Market closed' }]
const event = (date: string, lane: string, title: string, more: Partial<LaneEvent> = {}): LaneEvent => ({ key: `${date}-${lane}-${title}`, date, lane, title, ...more })
const macro = '/qa/instruments/macro/us-inflation'
export const EVENTS: LaneEvent[] = [
  event('2026-11-24', 'economy', 'Output, third quarter', { facts: [{ label: 'Published', value: '0.6%' }, { label: 'Expected', value: '0.5%' }] }),
  event('2026-11-26', 'closed', 'Thanksgiving'),
  event('2026-12-04', 'economy', 'Jobs', { major: true, facts: [{ label: 'Published', value: '118,000' }, { label: 'Expected', value: '130,000' }] }),
  event('2026-12-09', 'bank', 'Rate decision', { major: true, facts: [{ label: 'Decided', value: 'Held, 3.25% to 3.50%' }], source: 'Federal Reserve' }),
  event('2026-12-10', 'economy', 'Inflation', { major: true, href: macro, facts: [{ label: 'Published', value: '2.7%' }, { label: 'Expected', value: '2.8%' }], source: 'Bureau of Labor Statistics' }),
  event('2026-12-10', 'debt', '30-year bonds, $22B'),
  event('2026-12-16', 'economy', 'Retail sales', { facts: [{ label: 'Published', value: '0.3%' }, { label: 'Expected', value: '0.2%' }] }),
  event('2026-12-23', 'economy', 'Household spending', { facts: [{ label: 'Before', value: '0.4%' }, { label: 'Expected', value: '0.3%' }] }),
  event('2026-12-25', 'closed', 'Christmas'),
  event('2027-01-01', 'closed', 'New Year'),
  event('2027-01-08', 'economy', 'Jobs', { major: true, facts: [{ label: 'Before', value: '118,000' }, { label: 'Expected', value: '125,000' }] }),
  event('2027-01-12', 'debt', '10-year notes, $39B'),
  event('2027-01-13', 'debt', '30-year bonds, $22B'),
  event('2027-01-14', 'economy', 'Inflation', { major: true, href: macro, facts: [{ label: 'Before', value: '2.7%' }, { label: 'Expected', value: '2.7%' }], source: 'Bureau of Labor Statistics' }),
  event('2027-01-14', 'results', 'Qa Harbour Bank'),
  event('2027-01-14', 'results', 'Qa Atlantic Bank'),
  event('2027-01-15', 'economy', 'Retail sales'),
  event('2027-01-18', 'closed', 'Martin Luther King Day'),
  event('2027-01-21', 'results', 'Qa Northern Oil plc'),
  event('2027-01-26', 'results', 'Qa Micro Devices'),
  event('2027-01-27', 'bank', 'Rate decision', { major: true, facts: [{ label: 'Now', value: '3.25% to 3.50%' }], source: 'Federal Reserve' }),
  event('2027-01-28', 'economy', 'Output, fourth quarter', { major: true, facts: [{ label: 'Before', value: '0.6%' }] }),
  event('2027-01-28', 'results', 'Qa Cloud Systems'),
  event('2027-01-28', 'results', 'Qa Handset Company'),
  event('2027-02-05', 'economy', 'Jobs', { major: true }),
  event('2027-02-10', 'economy', 'Inflation', { major: true, href: macro }),
  event('2027-02-10', 'debt', '10-year notes, $42B'),
  event('2027-02-15', 'closed', 'Presidents Day'),
]
