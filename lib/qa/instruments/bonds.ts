import type { InstrumentDate, SeriesPoint } from '../../instruments/view'
import type { Connection } from '../../instruments/view'
import { policyOn } from './banks'
import { countryFigures } from './countries'
import { beside, RATE_CHANGE } from './derive'
import { dailySeries, LAST_DAY, LAST_MONTH, monthlySeries } from './seed'
import { byDate, lastDays, monthEnds, round, valueOn } from './sums'

/**
 * The one invented bond market behind the government and the corporate bond pages: a yield
 * for every day and length of time, and what companies pay above it. Every figure of either
 * page is worked out from here, so a yield is the same wherever it is named. Policy
 * rates come from banks.ts, today's levels by country from countries.ts.
 */

/** Fridays until 2024, every weekday since: a long line needs no more to be drawn. */
const thinned = (points: readonly SeriesPoint[]) => points.filter(({ date }) => date >= '2025' || new Date(date).getUTCDay() === 5)
/** The same series, led over its last months to end on a given value. */
function endingAt(points: readonly SeriesPoint[], value: number, over = 90): SeriesPoint[] {
  const gap = value - points[points.length - 1].value
  return points.map((point, index) => ({ ...point, value: round(point.value + gap * Math.max(0, 1 - (points.length - 1 - index) / over), 4) }))
}

/* ---------- US yields ---------- */

const START = '1990-01-05'
/** Days on which figures or a decision moved the 10-year, in points. */
const JOLTS: Record<string, number> = { '2026-10-02': 0.08, '2026-10-14': -0.07, '2026-10-28': 0.06, '2026-11-06': 0.11, '2026-11-12': 0.05, '2026-12-04': -0.09, '2026-12-08': 0.05, '2026-12-09': 0.07, '2026-12-10': -0.1 }
const jolted = (points: readonly SeriesPoint[]) => {
  let moved = 0
  return points.map((point) => ({ ...point, value: point.value + (moved += JOLTS[point.date] ?? 0) }))
}
/** The year the policy rate went to zero: the 10-year fell under 1% and stopped at half a percent. */
const LOW_YEAR = { from: '2020', to: '2021-03', low: 0.5 }
const inLowYear = (date: InstrumentDate) => date >= LOW_YEAR.from && date < LOW_YEAR.to
/** What was under 1% that year, pressed together so that its lowest day is the low. */
function heldAtLow(points: readonly SeriesPoint[]): SeriesPoint[] {
  const least = Math.min(...points.filter(({ date }) => inLowYear(date)).map(({ value }) => value))
  return points.map((point) => (inLowYear(point.date) && point.value < 1 ? { ...point, value: round(1 - ((1 - point.value) * (1 - LOW_YEAR.low)) / (1 - least), 4) } : point))
}
const TEN = heldAtLow(endingAt(jolted(thinned(dailySeries('1990-01-02', {
  seed: 1931, noise: 0.24, absolute: true, decimals: 4,
  through: [['1990-01-02', 8], ['1990-09-20', 8.9], ['1993-10-15', 5.3], ['1994-11-07', 7.9], ['1995-12-29', 5.7], ['1997-04-10', 6.8], ['1998-10-05', 4.5], ['2000-01-20', 6.6], ['2003-06-13', 3.3], ['2006-06-28', 5.1], ['2007-07-05', 5], ['2008-12-30', 2.4], ['2010-04-05', 3.9], ['2012-07-24', 1.5],
    ['2013-12-31', 2.9], ['2016-07-08', 1.5], ['2018-10-05', 3.1], ['2020-07-31', 0.6], ['2021-03-31', 1.65], ['2022-10-21', 4.1], ['2023-10-19', 4.85], ['2024-09-16', 3.7], ['2025-01-13', 4.65], ['2025-10-16', 4.05], ['2026-05-20', 4.5], ['2026-09-22', 3.98], [LAST_DAY, 4.12]],
}))), countryFigures('united-states').tenYear!))
const BILL = byDate(endingAt(thinned(dailySeries('1990-01-02', { seed: 1933, noise: 0.05, absolute: true, decimals: 4, through: [['1990-01-02', 0.05], [LAST_DAY, 0.09]] })), 0.09))
/** What two-year money expects of the policy rate: above it before rises, below it before cuts. */
const AHEAD = byDate(thinned(dailySeries('1990-01-02', {
  seed: 1937, noise: 0.13, absolute: true, decimals: 4,
  through: [['1990-01-02', -0.4], ['1993-06-01', 0.4], ['1994-06-01', 1.3], ['1995-06-01', -0.5], ['1998-10-05', -0.9], ['1999-12-01', 0.5], ['2000-12-20', -0.9], ['2002-03-20', 0.9], ['2003-06-13', -0.1], ['2005-01-03', 0.5], ['2006-12-01', -0.35], ['2007-12-20', -0.8], ['2009-06-05', 0.1], ['2012-01-01', -0.4], ['2015-06-01', 0.1],
    ['2018-06-01', 0.35], ['2019-08-01', -0.6], ['2020-07-31', -0.1], ['2021-12-31', 0.5], ['2022-06-14', 1.2], ['2023-05-04', -0.9], ['2024-08-05', -0.9], ['2025-01-13', 0], ['2025-10-16', -0.25], ['2026-05-20', 0.15], ['2026-10-20', -0.12], [LAST_DAY, 0.05]],
})))

export const TERMS = [
  ['3m', '3M', '3 months', 0.25], ['6m', '6M', '6 months', 0.5], ['1y', '1Y', '1 year', 1], ['2y', '2Y', '2 years', 2], ['3y', '3Y', '3 years', 3],
  ['5y', '5Y', '5 years', 5], ['7y', '7Y', '7 years', 7], ['10y', '10Y', '10 years', 10], ['20y', '20Y', '20 years', 20], ['30y', '30Y', '30 years', 30],
] as const
export type TermKey = (typeof TERMS)[number][0]

/** How far along the way from the bill to the 10-year a length of time stands. */
const way = (years: number) => (years / (years + 2.4)) / (10 / 12.4)
function yieldAt(years: number, bill: number, ten: number, ahead: number): number {
  const bump = years <= 0.25 ? 0 : (years / 1.6) * Math.exp(1 - years / 1.6)
  const long = years > 10 ? (0.38 * (years - 10)) / (years - 4) : 0
  return bill + (ten - bill) * (way(years) - way(0.25)) / (1 - way(0.25)) + ahead * bump * (years >= 10 ? 0 : 1) + long
}
const dates = TEN.map((point) => point.date).filter((date) => date >= START)
const tens = byDate(TEN)
const billOn = (date: InstrumentDate) => Math.max(0.01, policyOn('USD', date)! + BILL.get(date)!)

/** The US curve on a day. In the low year the 2-year came down to the bill, and the long end stood further above the 10-year. */
function usYieldOn(date: InstrumentDate, years: number): number {
  const ten = tens.get(date)!, under = inLowYear(date) ? Math.max(0, 1 - ten) : 0
  return yieldAt(years, billOn(date), ten, AHEAD.get(date)! - under * 0.16) + (years > 10 ? (under * 0.6 * (years - 10)) / 20 : 0)
}

/** The US yield of a length of time, by day since 1990, in percent. */
export const US: Record<TermKey, SeriesPoint[]> = Object.fromEntries(TERMS.map(([key, , , years]) => [
  key, dates.map((date) => ({ date, value: round(Math.max(0.01, usYieldOn(date, years))) })),
])) as Record<TermKey, SeriesPoint[]>
/** The US 10-year by month since 1962: month ends, with an older outline before the days begin. */
export const TEN_YEAR: SeriesPoint[] = [
  ...monthlySeries('1962-01', {
    seed: 93, noise: 0.16, absolute: true, memory: 0.75,
    through: [['1962-01', 4], ['1967-01', 4.6], ['1970-06', 7.8], ['1972-01', 6], ['1975-09', 8.4], ['1981-09', 15.3], ['1983-05', 10.4], ['1984-06', 13.5], ['1986-12', 7.1], ['1990-09', 8.9], ['1991-12', 7]],
  }, { to: '1989-12' }),
  ...monthEnds(US['10y']).filter(({ date }) => date <= LAST_MONTH),
]
/** The same curve on a day for any number of years. */
export const yieldOn = usYieldOn
export const POLICY: SeriesPoint[] = dates.map((date) => ({ date, value: policyOn('USD', date)! }))

/* ---------- After inflation ---------- */

/** Inflation priced into the 10-year, since the first bonds that follow prices were liquid. */
const PRICED = thinned(dailySeries('1999-01-04', {
  seed: 1949, noise: 0.09, absolute: true, decimals: 4,
  through: [['1999-01-04', 1], ['2000-01-20', 2.3], ['2001-10-05', 1.4], ['2005-03-11', 2.7], ['2008-07-03', 2.5], ['2008-12-12', 0.15], ['2011-04-11', 2.6], ['2016-02-11', 1.25], ['2018-05-15', 2.2], ['2020-03-19', 0.6], ['2022-04-21', 2.98], ['2024-09-10', 2.05], [LAST_DAY, 2.3]],
}))
/** The terms such bonds are sold for. */
export const REAL_TERMS = TERMS.filter(([, , , years]) => years >= 5)
export const REAL = Object.fromEntries(REAL_TERMS.map(([key, , , years]) => {
  const own = byDate(US[key])
  return [key, PRICED.filter(({ date }) => own.has(date)).map(({ date, value }) => ({ date, value: round(own.get(date)! - value - (years - 10) * 0.004) }))]
})) as Record<(typeof REAL_TERMS)[number][0], SeriesPoint[]>

/* ---------- Other governments ---------- */

export const HOMES = ['USD', 'EUR'] as const
type Place = readonly [key: string, name: string, currency: string, group: 'euro' | 'europe' | 'other', bill: number, ten: number]
/** Three-month yields today; name, currency and 10-year yield are the country's own line. */
const PLACES: readonly Place[] = ([
  ['united-kingdom', 'europe', 3.7], ['germany', 'euro', 1.95], ['france', 'euro', 2.02], ['italy', 'euro', 2.05], ['spain', 'euro', 2.01], ['portugal', 'euro', 2],
  ['netherlands', 'euro', 1.96], ['greece', 'euro', 2.06], ['switzerland', 'europe', 0.02], ['sweden', 'europe', 1.95], ['norway', 'europe', 3.76], ['poland', 'europe', 3.8],
  ['japan', 'other', 0.98], ['canada', 'other', 2.3], ['australia', 'other', 3.95], ['south-korea', 'other', 2.5],
] as const).map(([key, group, bill]) => { const { name, currency, tenYear } = countryFigures(key); return [key, name, currency, group, bill, tenYear!] })
/** Today's yield for three months, two or ten years in a country. */
export const yieldToday = (key: string, term: '3m' | '2y' | '10y'): number => {
  const [, , , , bill, ten] = PLACES.find((place) => place[0] === key)!
  return term === '3m' ? bill : round(yieldAt(term === '2y' ? 2 : 10, bill, ten, 0.02))
}
/** What borrowing for three months costs in a currency: the price of giving up its risk. */
const MONEY: Record<string, number> = { USD: US['3m'].at(-1)!.value, EUR: 1.97, GBP: 3.72, CHF: 0.03, SEK: 1.97, NOK: 3.78, PLN: 3.82, JPY: 0.99, CAD: 2.31, AUD: 3.97, KRW: 2.52 }
export type WorldYield = { key: string; name: string; group: Place[3] | 'us'; yield: number; kept: Record<(typeof HOMES)[number], number> }
/** Every government's yield for a term, and what is left once the currency is fixed for a home. */
export function worldYields(term: '2y' | '5y' | '10y' | '30y'): WorldYield[] {
  const years = TERMS.find(([key]) => key === term)![3]
  const kept = (own: number, currency: string) => Object.fromEntries(HOMES.map((home) => [home, round(own + (currency === home ? 0 : MONEY[home] - MONEY[currency]))])) as WorldYield['kept']
  return [
    { key: 'united-states', name: 'United States', group: 'us' as const, yield: US[term].at(-1)!.value, kept: kept(US[term].at(-1)!.value, 'USD') },
    ...PLACES.map(([key, name, currency, group, bill, ten]) => {
      const own = round(yieldAt(years, bill, ten, 0.02))
      return { key, name, group, yield: own, kept: kept(own, currency) }
    }),
  ].sort((a, b) => b.yield - a.yield)
}

const PAST: Record<string, { seed: number; bill: [string, number][]; ten: [string, number][] }> = {
  germany: { seed: 1951, bill: [['2000-01', 3], ['2000-10', 4.7], ['2003-06', 2], ['2008-07', 4.2], ['2009-05', 0.6], ['2012-07', 0], ['2016-03', -0.5], ['2021-12', -0.7], ['2023-09', 3.7]], ten: [['2000-01', 5.4], ['2003-06', 3.7], ['2005-09', 3.1], ['2008-06', 4.6], ['2008-12', 2.9], ['2010-08', 2.2], ['2011-04', 3.4], ['2012-07', 1.3], ['2013-12', 1.9], ['2016-07', -0.1], ['2018-02', 0.7], ['2020-03', -0.7], ['2021-12', -0.2], ['2023-10', 2.9], ['2024-12', 2.2]] },
  japan: { seed: 1957, bill: [['2000-01', 0.1], ['2007-02', 0.5], ['2010-01', 0.1], ['2016-02', -0.2], ['2024-03', 0]], ten: [['2000-01', 1.7], ['2003-06', 0.5], ['2006-05', 1.95], ['2012-12', 0.8], ['2016-07', -0.2], ['2021-12', 0.1], ['2023-10', 0.9], ['2024-12', 1.1]] },
  'united-kingdom': { seed: 1959, bill: [['2000-01', 5.8], ['2003-07', 3.5], ['2007-07', 5.8], ['2009-03', 0.5], ['2016-08', 0.2], ['2021-11', 0.1], ['2023-08', 5.3], ['2024-12', 4.6]], ten: [['2000-01', 5.7], ['2003-06', 4], ['2007-06', 5.4], ['2012-07', 1.5], ['2013-12', 3], ['2016-08', 0.6], ['2018-10', 1.6], ['2020-07', 0.1], ['2022-10', 4.2], ['2023-10', 4.6], ['2024-12', 4.5]] },
}
export const NEIGHBOURS = ['germany', 'japan', 'united-kingdom'] as const
export type Neighbour = (typeof NEIGHBOURS)[number]
export const nameOf = (key: string) => PLACES.find((place) => place[0] === key)?.[1] ?? 'United States'
const usMonths = Object.fromEntries((['2y', '5y', '10y', '30y'] as const).map((term) => [term, lastDays(US[term]).filter(({ date }) => date >= '2000')]))
/** How much of the US yield's ups and downs of the last year each neighbour shared. */
const SHARED: Record<Neighbour, number> = { germany: 0.35, japan: 0.23, 'united-kingdom': 0.4 }
/** What the US pays above a neighbour for one term, at each month's end since 2000. */
export function extraOver(key: Neighbour, term: '2y' | '5y' | '10y' | '30y'): SeriesPoint[] {
  const { seed, bill, ten } = PAST[key]
  const [, , , , billNow, tenNow] = PLACES.find((place) => place[0] === key)!
  const line = (through: [string, number][], now: number, noise: number, shift: number) => endingAt(monthlySeries('2000-01', { seed: seed + shift, noise, absolute: true, decimals: 4, through: [...through, ['2026-12', now]] }, { to: '2026-12' }), now, 6)
  const bills = line(bill, billNow, 0.03, 0), tensThen = line(ten, tenNow, 0.11, 1)
  const years = TERMS.find((item) => item[0] === term)![3]
  const months = usMonths[term], first = months.length - 13, last = months.length - 1
  // Away from the straight line between the year's two ends, so neither end moves.
  const away = (index: number) => (index < first ? 0 : months[index].value - months[first].value - ((index - first) / 12) * (months[last].value - months[first].value))
  return months.map(({ date, value }, index) => ({ date, value: round(value - round(yieldAt(years, bills[index].value, tensThen[index].value, 0.02) + SHARED[key] * away(index))) }))
}

/* ---------- What companies pay above the government ---------- */

export type GradeKey = 'high-yield' | 'investment'
/** Month ends until 1996, Fridays until 2024, every weekday since. */
function spread(seed: number, noise: number, end: number, through: [string, number][]): SeriesPoint[] {
  const shape = { seed, noise, decimals: 4, memory: 0.975, through: [...through, [LAST_DAY, end] as [string, number]] }
  const all = dailySeries('1973-01-02', shape)
  return endingAt(all.filter(({ date }, index) => date >= '2025' || (date >= '1997' ? new Date(date).getUTCDay() === 5 : all[index + 1].date.slice(0, 7) !== date.slice(0, 7))), end, 18)
    .map(({ date, value }) => ({ date, value: round(value) }))
}
export const SPREADS: Record<GradeKey, SeriesPoint[]> = {
  'high-yield': spread(1973, 0.06, 3.09, [['1973-01-02', 3.2], ['1974-12-30', 7.4], ['1977-06-01', 3.4], ['1980-05-01', 6], ['1982-09-01', 6.9], ['1984-06-01', 3.6], ['1987-06-01', 4.2], ['1990-12-31', 10.4], ['1993-12-31', 4.1], ['1997-10-01', 2.9], ['1998-10-15', 6.2], ['2000-02-01', 4.8], ['2001-10-05', 9.6], ['2002-04-15', 6.6], ['2002-10-10', 10.6],
    ['2004-12-31', 3.1], ['2007-06-01', 2.5], ['2008-03-14', 7.9], ['2008-05-30', 6.6], ['2008-12-15', 20.4], ['2009-06-30', 10.4], ['2010-04-26', 5.4], ['2011-10-04', 8.9], ['2014-06-23', 3.4], ['2016-02-11', 8.6], ['2018-10-03', 3.2], ['2019-01-03', 5.2], ['2020-02-14', 3.5], ['2020-03-23', 10.5], ['2020-06-08', 5.6], ['2021-12-28', 3.1], ['2022-07-05', 5.8], ['2024-11-12', 2.7], ['2025-04-08', 4.5], ['2025-09-19', 2.75], ['2026-03-30', 3.6], ['2026-09-10', 2.8], ['2026-11-18', 3.2]]),
  investment: spread(1979, 0.05, 0.94, [['1973-01-02', 0.9], ['1974-12-30', 2.6], ['1977-06-01', 0.95], ['1980-05-01', 1.9], ['1982-09-01', 2.4], ['1984-06-01', 1.2], ['1987-06-01', 1.15], ['1990-12-31', 1.9], ['1993-12-31', 0.85], ['1997-10-01', 0.65], ['1998-10-15', 1.3], ['2000-12-20', 2.2], ['2002-10-10', 2.5], ['2004-12-31', 0.85], ['2007-06-01', 0.95],
    ['2008-03-14', 2.8], ['2008-12-05', 6.3], ['2009-06-30', 3.1], ['2010-04-26', 1.5], ['2011-10-04', 2.6], ['2014-06-23', 1], ['2016-02-11', 2.15], ['2018-02-02', 0.88], ['2019-01-03', 1.55], ['2020-02-14', 1], ['2020-03-23', 3.95], ['2020-06-08', 1.55], ['2021-06-30', 0.84], ['2022-10-12', 1.65], ['2024-11-12', 0.8], ['2025-04-08', 1.18], ['2025-09-19', 0.76], ['2026-03-30', 1.06], ['2026-11-18', 0.89]]),
}
/** The government yield each grade is priced from: bonds of about the same length. */
export const MATCHED: Record<GradeKey, TermKey> = { 'high-yield': '5y', investment: '7y' }
/** What a new bond of a grade pays today. */
export const companyYield = (grade: GradeKey, date: InstrumentDate = LAST_DAY) => round(valueOn(US[MATCHED[grade]], date) + valueOn(SPREADS[grade], date))

/** The made-up last year of a yield or a spread that moves with `own` as closely as `tie` says, and changed by `points`. */
export function yieldBeside(own: readonly SeriesPoint[], tie: number, points: number, seed: number): Required<Pick<Connection, 'mini' | 'change'>> {
  // `beside` draws the swings of a price: a yield moves in tenths of a point.
  const { change, mini } = beside(own, tie, points * 20, seed, RATE_CHANGE)
  return { change: { ...change, value: points }, mini: mini.map((value) => (value === null ? null : round(value / 20, 4))) }
}
