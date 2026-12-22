import type { SeriesPoint } from '../../instruments/view'
import { LAST_DAY, LAST_MONTH, monthlySeries, seeded, weeklySeries } from './seed'

/**
 * The series that the US inflation and Federal Reserve boards share, so that one page's
 * inflation, policy rate and 10-year yield are the other's. All invented.
 */

export const monthsAfter = (from: string, count: number): string =>
  new Date(Date.UTC(Number(from.slice(0, 4)), Number(from.slice(5, 7)) - 1 + count, 1)).toISOString().slice(0, 7)
export const round = (value: number, digits = 2): number => {
  const text = Number(value.toFixed(digits))
  return text === 0 ? 0 : text
}
export const average = (values: readonly number[]): number => values.reduce((sum, value) => sum + value, 0) / values.length
export function quantile(values: readonly number[], share: number): number {
  const sorted = [...values].sort((a, b) => a - b)
  const at = (sorted.length - 1) * share
  const low = Math.floor(at)
  return sorted[low] + ((sorted[low + 1] ?? sorted[low]) - sorted[low]) * (at - low)
}
/** Near a bell curve, middle 0 and usual size 1. */
export const bell = (random: () => number) => (random() + random() + random() + random() + random() + random() - 3) * Math.SQRT2
/** The value in force on a month: a monthly series read by date. */
export const byDate = (points: readonly SeriesPoint[]) => new Map(points.map((point) => [point.date, point.value]))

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

/* ---------- The policy rate ---------- */

/** Until 2008 one target; the outline of it, moved in quarter points at eight meetings a year. */
const OUTLINE = byDate(monthlySeries('1954-07', {
  seed: 91, noise: 0.05, absolute: true,
  through: [['1954-07', 1], ['1957-10', 3.5], ['1958-05', 0.75], ['1959-12', 4], ['1961-07', 1.25], ['1966-11', 5.75], ['1967-07', 3.75], ['1969-09', 9], ['1972-02', 3.25], ['1974-07', 12.75], ['1976-12', 4.75], ['1980-03', 17], ['1980-07', 9.5], ['1981-06', 19], ['1983-02', 8.5],
    ['1984-08', 11.5], ['1986-10', 5.75], ['1989-04', 9.75], ['1992-10', 3], ['1993-12', 3], ['1995-03', 6], ['1996-02', 5.25], ['1999-05', 4.75], ['2000-06', 6.5], ['2000-12', 6.5], ['2002-01', 1.75], ['2003-07', 1], ['2004-05', 1], ['2006-07', 5.25], ['2007-08', 5.25], ['2008-05', 2], ['2008-11', 1]],
}, { to: '2008-11' }))
const MEETING_MONTHS = [1, 3, 5, 6, 7, 9, 11, 12]
/** Since December 2008 a range a quarter point wide: its lower end from each month on. */
const RANGE_MOVES: readonly (readonly [string, number])[] = [
  ['2008-12', 0], ['2015-12', 0.25], ['2016-12', 0.5], ['2017-03', 0.75], ['2017-06', 1], ['2017-12', 1.25], ['2018-03', 1.5], ['2018-06', 1.75], ['2018-09', 2], ['2018-12', 2.25], ['2019-07', 2], ['2019-09', 1.75], ['2019-10', 1.5], ['2020-03', 0],
  ['2022-03', 0.25], ['2022-05', 0.75], ['2022-06', 1.5], ['2022-07', 2.25], ['2022-09', 3], ['2022-11', 3.75], ['2022-12', 4.25], ['2023-02', 4.5], ['2023-03', 4.75], ['2023-05', 5], ['2023-07', 5.25], ['2024-09', 4.75], ['2024-11', 4.5], ['2024-12', 4.25],
  ['2025-09', 4], ['2025-10', 3.75], ['2025-12', 3.5], ['2026-06', 3.25],
]
export const RATE_MONTH = '2026-12'
export const RATE_CHANGED = '2026-06-17'

/** The policy rate by month since July 1954; from December 2008 `value` to `to` is the target range. */
export const POLICY_RATE: SeriesPoint[] = (() => {
  const points: SeriesPoint[] = []
  let rate = 1
  for (let date = '1954-07'; date <= RATE_MONTH; date = monthsAfter(date, 1)) {
    if (date >= '2008-12') {
      const low = RANGE_MOVES.filter(([from]) => from <= date).at(-1)![1]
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

export const TEN_YEAR = monthlySeries('1962-01', {
  seed: 93, noise: 0.16, absolute: true, memory: 0.75,
  through: [['1962-01', 4], ['1967-01', 4.6], ['1970-06', 7.8], ['1972-01', 6], ['1975-09', 8.4], ['1981-09', 15.3], ['1983-05', 10.4], ['1984-06', 13.5], ['1986-12', 7.1], ['1990-09', 8.9], ['1993-10', 5.3], ['1994-11', 7.9], ['1998-10', 4.5], ['2000-01', 6.6],
    ['2003-06', 3.3], ['2006-06', 5.1], ['2008-12', 2.4], ['2010-04', 3.9], ['2012-07', 1.5], ['2013-12', 2.9], ['2016-07', 1.5], ['2018-10', 3.1], ['2020-07', 0.6], ['2023-10', 4.8], ['2024-09', 3.7], ['2025-01', 4.6], [LAST_MONTH, 4.1]],
})

/** Shares of the world, by month, for the returns after each turn of the rate. */
export const WORLD_SHARES = monthlySeries('1954-07', {
  seed: 95, noise: 0.045, memory: 0.8,
  through: [['1954-07', 10], ['1968-12', 34], ['1970-06', 25], ['1972-12', 41], ['1974-09', 23], ['1980-11', 47], ['1982-08', 37], ['1987-08', 118], ['1987-12', 85], ['1990-07', 130], ['1990-10', 108], ['2000-03', 560], ['2002-10', 300], ['2007-10', 640], ['2009-02', 300],
    ['2015-05', 860], ['2016-02', 760], ['2020-01', 1330], ['2020-03', 960], ['2021-12', 1850], ['2022-09', 1370], [RATE_MONTH, 2510]],
}, { to: RATE_MONTH })

/* ---------- Dates ---------- */

export const TODAY = LAST_DAY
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

export { LAST_DAY, LAST_MONTH, monthlySeries, seeded, weeklySeries }
