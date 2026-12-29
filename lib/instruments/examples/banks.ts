import type { InstrumentDate, SeriesPoint } from '../view'
import { monthlySeries } from './seed'
import { monthsAfter } from './sums'

/**
 * Every central bank of the invented world: its page, its rate since the first date a page
 * draws, and the days it decides on. The one home of a policy rate: the bank's page, the
 * currency, the country and the bond pages all read it here.
 */

export const RATE_MONTH = '2026-12'
/** A date's value: what was in force that day. */
type Steps = readonly (readonly [date: string, value: number])[]

/* ---------- The Federal Reserve ---------- */

/** Until 2008 one target; the outline of it, moved in quarter points at eight meetings a year. */
const OUTLINE = new Map(monthlySeries('1954-07', {
  seed: 91, noise: 0.05, absolute: true,
  through: [['1954-07', 1], ['1957-10', 3.5], ['1958-05', 0.75], ['1959-12', 4], ['1961-07', 1.25], ['1966-11', 5.75], ['1967-07', 3.75], ['1969-09', 9], ['1972-02', 3.25], ['1974-07', 12.75], ['1976-12', 4.75], ['1980-03', 17], ['1980-07', 9.5], ['1981-06', 19], ['1983-02', 8.5],
    ['1984-08', 11.5], ['1986-10', 5.75], ['1989-04', 9.75], ['1992-10', 3], ['1993-12', 3], ['1995-03', 6], ['1996-02', 5.25], ['1999-05', 4.75], ['2000-06', 6.5], ['2000-12', 6.5], ['2002-01', 1.75], ['2003-07', 1], ['2004-05', 1], ['2006-07', 5.25], ['2007-08', 5.25], ['2008-05', 2], ['2008-11', 1]],
}, { to: '2008-11' }).map((point) => [point.date, point.value]))
const MEETING_MONTHS = [1, 3, 5, 6, 7, 9, 11, 12]
/** Since December 2008 a range a quarter point wide: its lower end from each day on. */
const RANGE_MOVES: Steps = [
  ['2008-12-16', 0], ['2015-12-16', 0.25], ['2016-12-14', 0.5], ['2017-03-15', 0.75], ['2017-06-14', 1], ['2017-12-13', 1.25], ['2018-03-21', 1.5], ['2018-06-13', 1.75], ['2018-09-26', 2], ['2018-12-19', 2.25], ['2019-07-31', 2], ['2019-09-18', 1.75], ['2019-10-30', 1.5], ['2020-03-16', 0],
  ['2022-03-16', 0.25], ['2022-05-04', 0.75], ['2022-06-15', 1.5], ['2022-07-27', 2.25], ['2022-09-21', 3], ['2022-11-02', 3.75], ['2022-12-14', 4.25], ['2023-02-01', 4.5], ['2023-03-22', 4.75], ['2023-05-03', 5], ['2023-07-26', 5.25], ['2024-09-18', 4.75], ['2024-11-07', 4.5], ['2024-12-18', 4.25],
  ['2025-09-17', 4], ['2025-10-29', 3.75], ['2025-12-10', 3.5], ['2026-06-17', 3.25],
]
export const RATE_CHANGED = RANGE_MOVES.at(-1)![0]

/** The US policy rate by month since July 1954; from December 2008 `value` to `to` is the target range. */
export const POLICY_RATE: SeriesPoint[] = (() => {
  const points: SeriesPoint[] = []
  let rate = 1
  for (let date = '1954-07'; date <= RATE_MONTH; date = monthsAfter(date, 1)) {
    if (date >= '2008-12') {
      const low = RANGE_MOVES.filter(([from]) => from.slice(0, 7) <= date).at(-1)![1]
      points.push({ date, value: low, to: low + 0.25 })
    } else {
      if (MEETING_MONTHS.includes(Number(date.slice(5)))) rate = Math.round(OUTLINE.get(date)! * 4) / 4
      points.push({ date, value: rate })
    }
  }
  return points
})()
/** The middle of the target, for comparing with paths that are published as one number. */
export const POLICY_MIDDLE: SeriesPoint[] = POLICY_RATE.map((point) => ({ date: point.date, value: point.to === undefined ? point.value : (point.value + point.to) / 2 }))

/** The middle of the US target as steps: before 2009 a month's decision counts from the 17th. */
const US_STEPS: Steps = [
  ...POLICY_MIDDLE.filter((point) => point.date < '2008-12').map((point) => [`${point.date}-17`, point.value] as const),
  ...RANGE_MOVES.map(([date, low]) => [date, low + 0.125] as const),
]

/* ---------- The others ---------- */

const STEPS: Record<string, Steps> = {
  USD: US_STEPS,
  EUR: [['1999-01-04', 2], ['1999-11-04', 2.5], ['2000-02-03', 2.75], ['2000-04-27', 3.25], ['2000-10-05', 3.75], ['2001-05-10', 3.5], ['2001-09-17', 2.75], ['2001-11-08', 2.25], ['2002-12-05', 1.75], ['2003-06-05', 1], ['2005-12-01', 1.25], ['2006-06-08', 1.75], ['2006-12-07', 2.5], ['2007-06-06', 3], ['2008-07-03', 3.25], ['2008-10-08', 2.75], ['2008-12-04', 2], ['2009-05-07', 0.25], ['2011-04-07', 0.5], ['2011-07-07', 0.75], ['2011-11-03', 0.5], ['2011-12-08', 0.25], ['2012-07-05', 0], ['2014-06-05', -0.1], ['2014-09-04', -0.2], ['2015-12-03', -0.3], ['2016-03-10', -0.4], ['2019-09-12', -0.5], ['2022-07-21', 0], ['2022-09-08', 0.75], ['2022-10-27', 1.5], ['2022-12-15', 2], ['2023-03-16', 3], ['2023-06-15', 3.5], ['2023-09-14', 4], ['2024-06-06', 3.75], ['2024-09-12', 3.5], ['2024-10-17', 3.25], ['2024-12-12', 3], ['2025-03-06', 2.5], ['2025-06-05', 2.25], ['2026-10-29', 2]],
  GBP: [['1999-01-04', 6], ['2000-02-10', 6], ['2001-11-08', 4], ['2003-07-10', 3.5], ['2004-08-05', 4.75], ['2007-07-05', 5.75], ['2008-10-08', 4.5], ['2009-03-05', 0.5], ['2016-08-04', 0.25], ['2017-11-02', 0.5], ['2018-08-02', 0.75], ['2020-03-19', 0.1], ['2021-12-16', 0.25], ['2022-06-16', 1.25], ['2022-11-03', 3], ['2023-05-11', 4.5], ['2023-08-03', 5.25], ['2024-08-01', 5], ['2024-11-07', 4.75], ['2025-05-08', 4.25], ['2025-08-07', 4], ['2026-02-05', 3.75], ['2026-08-06', 3.5]],
  JPY: [['1999-01-04', 0.25], ['1999-02-12', 0], ['2006-07-14', 0.25], ['2007-02-21', 0.5], ['2008-12-19', 0.1], ['2016-01-29', -0.1], ['2024-03-19', 0.1], ['2024-07-31', 0.25], ['2025-01-24', 0.5], ['2025-12-19', 0.75], ['2026-10-30', 1]],
  CHF: [['1999-01-04', 1], ['2000-06-15', 3.5], ['2001-12-07', 1.75], ['2003-03-06', 0.25], ['2007-09-13', 2.75], ['2008-12-11', 0.5], ['2011-08-03', 0], ['2015-01-15', -0.75], ['2022-06-16', -0.25], ['2022-09-22', 0.5], ['2022-12-15', 1], ['2023-06-22', 1.75], ['2024-03-21', 1.5], ['2024-09-26', 1], ['2024-12-12', 0.5], ['2025-06-19', 0]],
}
type Through = Steps
/** A rate moved in quarter points at every other month, along an outline. */
function outlined(seed: number, from: string, through: Through): SeriesPoint[] {
  const outline = monthlySeries(from, { seed, noise: 0.02, absolute: true, through }, { to: RATE_MONTH })
  let rate = Math.round(outline[0].value * 4) / 4
  return outline.map((point, index) => {
    if ((index + seed) % 3 !== 1 && Math.abs(point.value - rate) >= 0.13) rate = Math.round(point.value * 4) / 4
    return { date: point.date, value: rate }
  })
}
const OUTLINES: Record<string, SeriesPoint[]> = {
  CAD: outlined(10, '2022-12', [['2022-12', 4.25], ['2023-07', 5], ['2024-05', 5], ['2025-09', 2.5], [RATE_MONTH, 2.25]]),
  BRL: outlined(11, '2022-12', [['2022-12', 13.75], ['2023-07', 13.75], ['2024-05', 10.5], ['2024-09', 10.75], ['2025-06', 15], ['2026-02', 15], [RATE_MONTH, 12.5]]),
  MXN: outlined(12, '2022-12', [['2022-12', 10.5], ['2023-04', 11.25], ['2024-03', 11], ['2025-12', 7], [RATE_MONTH, 6.5]]),
  SEK: outlined(14, '2022-12', [['2022-12', 2.5], ['2023-09', 4], ['2024-05', 3.75], ['2025-09', 1.75], ['2026-06', 1.75], [RATE_MONTH, 2]]),
  NOK: outlined(15, '2022-12', [['2022-12', 2.75], ['2023-12', 4.5], ['2025-05', 4.5], ['2025-09', 4], [RATE_MONTH, 3.75]]),
  PLN: outlined(16, '2022-12', [['2022-12', 6.75], ['2023-08', 6.75], ['2023-10', 5.75], ['2025-04', 5.75], ['2025-12', 4], [RATE_MONTH, 3.75]]),
  AUD: outlined(18, '2022-12', [['2022-12', 3], ['2023-11', 4.25], ['2025-01', 4.25], ['2025-08', 3.5], ['2026-02', 3.75], [RATE_MONTH, 4]]),
  INR: outlined(19, '2022-12', [['2022-12', 6.25], ['2023-02', 6.5], ['2025-01', 6.5], ['2025-12', 5.25], [RATE_MONTH, 5.25]]),
  KRW: outlined(20, '2022-12', [['2022-12', 3.25], ['2023-01', 3.5], ['2024-09', 3.5], ['2025-05', 2.5], [RATE_MONTH, 2.5]]),
}
/** Before the pound's steps begin. */
const POUND_BEFORE = outlined(5, '1975-01', [['1975-01', 11.5], ['1977-10', 5], ['1979-11', 17], ['1982-11', 9], ['1985-01', 12], ['1988-05', 7.5], ['1989-10', 15], ['1994-02', 5.25], ['1998-06', 7.5], [RATE_MONTH, 6]]).filter((point) => point.date < '1999-01')

export type Bank = { currency: string; name: string; slug: string; region: 'Americas' | 'Europe' | 'Asia and Pacific' }
export const BANKS: readonly Bank[] = [
  { currency: 'USD', name: 'Federal Reserve', slug: 'federal-reserve', region: 'Americas' },
  { currency: 'EUR', name: 'European Central Bank', slug: 'european-central-bank', region: 'Europe' },
  { currency: 'GBP', name: 'Bank of England', slug: 'bank-of-england', region: 'Europe' },
  { currency: 'CAD', name: 'Bank of Canada', slug: 'bank-of-canada', region: 'Americas' },
  { currency: 'BRL', name: 'Central Bank of Brazil', slug: 'central-bank-of-brazil', region: 'Americas' },
  { currency: 'MXN', name: 'Bank of Mexico', slug: 'bank-of-mexico', region: 'Americas' },
  { currency: 'CHF', name: 'Swiss National Bank', slug: 'swiss-national-bank', region: 'Europe' },
  { currency: 'SEK', name: 'Sveriges Riksbank', slug: 'sveriges-riksbank', region: 'Europe' },
  { currency: 'NOK', name: 'Norges Bank', slug: 'norges-bank', region: 'Europe' },
  { currency: 'PLN', name: 'National Bank of Poland', slug: 'national-bank-of-poland', region: 'Europe' },
  { currency: 'JPY', name: 'Bank of Japan', slug: 'bank-of-japan', region: 'Asia and Pacific' },
  { currency: 'AUD', name: 'Reserve Bank of Australia', slug: 'reserve-bank-of-australia', region: 'Asia and Pacific' },
  { currency: 'INR', name: 'Reserve Bank of India', slug: 'reserve-bank-of-india', region: 'Asia and Pacific' },
  { currency: 'KRW', name: 'Bank of Korea', slug: 'bank-of-korea', region: 'Asia and Pacific' },
]
export const bankOf = (currency: string): Bank => BANKS.find((bank) => bank.currency === currency)!

/** The days on which a bank with day-by-day steps moved, with the rate from then on. */
export const stepsOf = (currency: string): Steps => STEPS[currency]
/** The policy rate in force on a day; the middle of the range for the US. Null for a bank with no line here. */
export function policyOn(currency: string, date: InstrumentDate): number | null {
  const steps = STEPS[currency]
  if (steps) return (steps.filter(([from]) => from <= date).at(-1) ?? steps[0])[1]
  return OUTLINES[currency]?.filter((point) => point.date <= date.slice(0, 7)).at(-1)?.value ?? null
}
/** The rate at the end of each month from `from` on. */
export function policyMonths(currency: string, from: string): SeriesPoint[] {
  if (OUTLINES[currency]) return OUTLINES[currency].filter((point) => point.date >= from)
  const points: SeriesPoint[] = currency === 'GBP' ? POUND_BEFORE.filter((point) => point.date >= from) : []
  for (let month = points.length ? '1999-01' : from; month <= RATE_MONTH; month = monthsAfter(month, 1)) points.push({ date: month, value: policyOn(currency, `${month}-31`)! })
  return points
}

/* ---------- The path ahead ---------- */

/**
 * What markets price on the last day, by currency: the rate after each of the Fed's next
 * meetings, then by quarter; by quarter for the others. The one home of an expected rate.
 */
const EXPECTED: Record<string, Steps> = {
  USD: [['2027-01-27', 3.31], ['2027-03-17', 3.24], ['2027-04-28', 3.2], ['2027-06-16', 3.11], ['2027-07-28', 3.06], ['2027-09-22', 2.98], ['2027-10-27', 2.95], ['2027-12-15', 2.9], ['2028-03-15', 2.88], ['2028-06-15', 2.86], ['2028-09-15', 2.88], ['2028-12-15', 2.9]],
  EUR: quarterly([2, 2, 1.95, 1.9, 1.9, 1.95, 2.05, 2.15]), GBP: quarterly([3.4, 3.25, 3.15, 3.1, 3.1, 3.15, 3.2, 3.25]), JPY: quarterly([1.1, 1.25, 1.35, 1.45, 1.5, 1.55, 1.6, 1.65]), CHF: quarterly([0, -0.05, -0.05, 0, 0.05, 0.1, 0.2, 0.3]),
}
function quarterly(values: readonly number[]): Steps {
  return values.map((value, step) => [`${monthsAfter('2027-03', step * 3)}-15`, value] as const)
}
/** The expected path of a policy rate, as every page draws it. */
export const expectedPath = (currency: string): SeriesPoint[] => EXPECTED[currency].map(([date, value]) => ({ date, value }))
/** The rate expected on a later day: the point of the path nearest to it. */
export function expectedOn(currency: string, date: InstrumentDate): number {
  const away = (day: string) => Math.abs(Date.parse(day) - Date.parse(date))
  return EXPECTED[currency].reduce((near, step) => (away(step[0]) < away(near[0]) ? step : near))[1]
}

/* ---------- Days of decision ---------- */

const DECISIONS: Record<string, readonly string[]> = {
  USD: ['2020-01-29', '2020-03-16', '2020-04-29', '2020-06-10', '2020-07-29', '2020-09-16', '2020-11-05', '2020-12-16', '2021-01-27', '2021-03-17', '2021-04-28', '2021-06-16', '2021-07-28', '2021-09-22', '2021-11-03', '2021-12-15', '2022-01-26', '2022-03-16', '2022-05-04', '2022-06-15', '2022-07-27', '2022-09-21', '2022-11-02', '2022-12-14',
    '2023-02-01', '2023-03-22', '2023-05-03', '2023-06-14', '2023-07-26', '2023-09-20', '2023-11-01', '2023-12-13', '2024-01-31', '2024-03-20', '2024-05-01', '2024-06-12', '2024-07-31', '2024-09-18', '2024-11-07', '2024-12-18', '2025-01-29', '2025-03-19', '2025-05-07', '2025-06-18', '2025-07-30', '2025-09-17', '2025-10-29', '2025-12-10',
    '2026-01-28', '2026-03-18', '2026-04-29', '2026-06-17', '2026-07-29', '2026-09-16', '2026-10-28', '2026-12-09', '2027-01-27', '2027-03-17', '2027-04-28', '2027-06-16', '2027-07-28', '2027-09-22', '2027-10-27', '2027-12-15'],
  EUR: ['2023-02-02', '2023-03-16', '2023-05-04', '2023-06-15', '2023-07-27', '2023-09-14', '2023-10-26', '2023-12-14', '2024-01-25', '2024-03-07', '2024-04-11', '2024-06-06', '2024-07-18', '2024-09-12', '2024-10-17', '2024-12-12', '2025-01-30', '2025-03-06', '2025-04-17', '2025-06-05', '2025-07-24', '2025-09-11', '2025-10-30', '2025-12-18',
    '2026-02-05', '2026-03-19', '2026-04-30', '2026-06-11', '2026-07-23', '2026-09-10', '2026-10-29', '2026-12-17', '2027-02-04', '2027-03-18'],
  JPY: ['2023-01-18', '2023-03-10', '2023-04-28', '2023-06-16', '2023-07-28', '2023-09-22', '2023-10-31', '2023-12-19', '2024-01-23', '2024-03-19', '2024-04-26', '2024-06-14', '2024-07-31', '2024-09-20', '2024-10-31', '2024-12-19', '2025-01-24', '2025-03-19', '2025-05-01', '2025-06-17', '2025-07-31', '2025-09-19', '2025-10-30', '2025-12-19',
    '2026-01-23', '2026-03-19', '2026-04-28', '2026-06-16', '2026-07-31', '2026-09-18', '2026-10-30', '2026-12-18', '2027-01-22', '2027-03-18'],
  GBP: ['2027-02-04', '2027-03-18'], CHF: ['2027-03-18'],
}
/** The days a bank decides on, as far back as the pages list them one by one. */
export const decisionDays = (currency: string): readonly string[] => DECISIONS[currency] ?? []
export const nextDecision = (currency: string, after: InstrumentDate): string => decisionDays(currency).find((date) => date > after)!
