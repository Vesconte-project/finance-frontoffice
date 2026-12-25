import type { SeriesPoint } from '../view'
import { POLICY_MIDDLE, POLICY_RATE, RATE_CHANGED, RATE_MONTH } from './banks'
import { LAST_DAY, LAST_MONTH, monthlySeries, seeded, weeklySeries } from './seed'
import { monthsAfter, round } from './sums'

/**
 * What the pages about the economy share: prices, shares of the world and the days figures
 * come out. The one home of US inflation. Policy rates are in banks.ts, yields in bonds.ts.
 */

export function quantile(values: readonly number[], share: number): number {
  const sorted = [...values].sort((a, b) => a - b)
  const at = (sorted.length - 1) * share
  const low = Math.floor(at)
  return sorted[low] + ((sorted[low + 1] ?? sorted[low]) - sorted[low]) * (at - low)
}
/** Near a bell curve, middle 0 and usual size 1. */
export const bell = (random: () => number) => (random() + random() + random() + random() + random() + random() - 3) * Math.SQRT2

/* ---------- Prices ---------- */

/** An index from its own yearly pace, month by month. Everything else about prices follows from it. */
function indexFrom(seed: number, noise: number, through: readonly (readonly [string, number])[], base: number): SeriesPoint[] {
  const pace = monthlySeries('1959-01', { seed, noise, absolute: true, decimals: 3, memory: 0.35, through })
  let level = base
  return pace.map((point) => {
    level *= (1 + point.value / 100) ** (1 / 12)
    return { date: point.date, value: round(level, 3) }
  })
}

export const PRICE_INDEX = indexFrom(31, 1.05, [
  ['1959-01', 1.4], ['1965-01', 1.5], ['1969-06', 6], ['1971-12', 3.2], ['1974-06', 12.4], ['1976-06', 5.2], ['1979-12', 14.4], ['1982-12', 2.6], ['1987-06', 4.4], ['1990-06', 6.2], ['1994-06', 2.6],
  ['1998-03', 1.4], ['2000-06', 3.5], ['2002-01', 1.4], ['2005-09', 4.4], ['2006-12', 2.2], ['2008-06', 6.4], ['2008-12', -4.4], ['2009-10', 2.6], ['2011-05', 3.9], ['2014-10', 0.6], ['2015-09', 0.3], ['2017-06', 2.2], ['2020-04', -1.6],
  ['2020-10', 2.4], ['2021-10', 7.8], ['2022-05', 9.8], ['2022-12', 3.8], ['2023-12', 2.9], ['2025-06', 2.4], ['2026-04', 3.3], [LAST_MONTH, 2.6],
], 28.9)
export const CORE_INDEX = indexFrom(37, 0.5, [
  ['1959-01', 2], ['1965-01', 1.3], ['1969-12', 6.2], ['1972-06', 2.9], ['1974-10', 12.2], ['1976-12', 6.1], ['1980-03', 13.4], ['1982-12', 3.4], ['1990-10', 5.5], ['1999-06', 2], ['2001-10', 2.7], ['2003-12', 1.1],
  ['2006-06', 2.9], ['2010-06', 0.7], ['2012-01', 2.2], ['2016-03', 2.2], ['2020-05', 0.9], ['2021-10', 5.6], ['2022-08', 6.8], ['2023-12', 3.6], ['2025-06', 2.9], [LAST_MONTH, 2.8],
], 29.6)

const overYear = (index: readonly SeriesPoint[]): SeriesPoint[] =>
  index.slice(12).map((point, at) => ({ date: point.date, value: round((point.value / index[at].value - 1) * 100, 1) }))
/** Change over 12 months, in percent, since January 1960. */
export const INFLATION_12M = overYear(PRICE_INDEX)
export const CORE_12M = overYear(CORE_INDEX)

/** People looking for work, as a share of all who work or look: the one home of US unemployment. */
export const UNEMPLOYMENT = monthlySeries('1960-01', {
  seed: 1301, noise: 0.09, absolute: true, decimals: 1,
  through: [['1960-01', 5.2], ['1961-05', 7.1], ['1969-02', 3.4], ['1971-08', 6.1], ['1973-10', 4.6], ['1975-05', 9], ['1979-05', 5.6], ['1980-07', 7.8], ['1982-11', 10.8], ['1989-03', 5], ['1992-06', 7.8], ['2000-04', 3.8], ['2003-06', 6.3], ['2007-03', 4.4], ['2009-10', 10],
    ['2015-10', 5], ['2020-02', 3.5], ['2020-04', 14.7], ['2020-08', 8.4], ['2021-12', 3.9], ['2023-04', 3.4], ['2024-11', 4.2], ['2025-11', 4.6], [LAST_MONTH, 4.4]],
}).map((point) => ({ ...point, value: ({ '2024-11': 4.2, [LAST_MONTH]: 4.4 } as Record<string, number>)[point.date] ?? point.value }))

/** Euro area prices over 12 months, in percent. */
export const EURO_INFLATION = monthlySeries('1990-01', {
  seed: 907, noise: 0.18, absolute: true, decimals: 1,
  through: [['1990-01', 4.2], ['1999-01', 0.9], ['2008-07', 4], ['2009-07', -0.5], ['2010-01', 0.9], ['2011-10', 3], ['2014-12', -0.2], ['2016-05', -0.1], ['2018-10', 2.2], ['2020-12', -0.3], ['2022-10', 10.6], ['2023-10', 2.9], ['2024-09', 1.8], ['2025-06', 2], [LAST_MONTH, 2.1]],
})
/** What forecasts expected of a month of US inflation: 2.9% of the next one out. */
export function expectedInflation(period: string): number {
  const published = INFLATION_12M.find((point) => point.date === period)?.value
  return published === undefined ? 2.9 : round(published + bell(seeded(Number(period.replace('-', '')))) * 0.15, 1)
}
/** The last month of US inflation that was out on a day. */
export const inflationOutOn = (day: string): SeriesPoint => INFLATION_12M.filter((point) => releaseDay(point.date) <= day).at(-1)!

/* ---------- Shares ---------- */

/** Shares of the world, by month, for the returns after each turn of the rate. */
export const WORLD_SHARES = monthlySeries('1954-07', {
  seed: 95, noise: 0.045, memory: 0.8,
  through: [['1954-07', 10], ['1968-12', 34], ['1970-06', 25], ['1972-12', 41], ['1974-09', 23], ['1980-11', 47], ['1982-08', 37], ['1987-08', 118], ['1987-12', 85], ['1990-07', 130], ['1990-10', 108], ['2000-03', 560], ['2002-10', 300], ['2007-10', 640], ['2009-02', 300],
    ['2015-05', 860], ['2016-02', 760], ['2020-01', 1330], ['2020-03', 960], ['2021-12', 1850], ['2022-09', 1370], [RATE_MONTH, 2510]],
}, { to: RATE_MONTH })

/* ---------- Dates ---------- */

const isWeekend = (day: string) => [0, 6].includes(new Date(`${day}T00:00:00Z`).getUTCDay())
/** The day a month's prices came out: between the 10th and the 14th of the next month. */
export function releaseDay(month: string): string {
  if (month === LAST_MONTH) return '2026-12-10'
  if (month === '2026-12') return '2027-01-13'
  const next = monthsAfter(month, 1)
  let day = 10 + (Number(next.slice(5)) * 7 + Number(next.slice(0, 4))) % 4
  while (isWeekend(`${next}-${day}`)) day += 1
  return `${next}-${day}`
}

/** The day a month's US jobs come out: its first Friday, or the second when that is New Year's Day. */
export function jobsDay(month: string): string {
  let day = 1
  while (new Date(`${month}-${String(day).padStart(2, '0')}T00:00:00Z`).getUTCDay() !== 5 || (month.endsWith('-01') && day === 1)) day += 1
  return `${month}-${String(day).padStart(2, '0')}`
}

/** The day of the next month on which a country's own prices come out, by its page's address. */
export const PRICES_DAY: Readonly<Record<string, number>> = { portugal: 14, japan: 18 }
export { LAST_DAY, LAST_MONTH, POLICY_MIDDLE, POLICY_RATE, RATE_CHANGED, RATE_MONTH, monthlySeries, seeded, weeklySeries }
