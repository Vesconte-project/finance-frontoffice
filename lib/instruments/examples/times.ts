import type { OwnFall, Times, TimesPeriod } from '../times'
import type { SeriesPoint } from '../view'
import { fallsOf } from './derive'
import { dailySeries, LAST_DAY, LAST_MONTH } from './seed'
import { round } from './sums'

/** The invented world shares that every invented page is set beside. */
const WORLD = dailySeries('1984-12-31', { seed: 2207, noise: 0.012, memory: 0.98, through: [['1984-12-31', 100], ['1990-07-16', 214], ['1990-10-11', 159], ['2000-03-24', 610], ['2002-10-09', 331], ['2007-10-31', 702], ['2009-03-09', 318], ['2020-02-19', 1460], ['2020-03-23', 1005], ['2022-01-04', 1930], ['2022-10-12', 1420], [LAST_DAY, 2610]] })
const LINE = { basis: null, every: 'day', title: null } as const, DEEP = -20, RISE = 3
/** Invented years of high inflation, the newest first, with how fast prices rose in each. */
const HIGH = [['2022', '2021-12-31', '2022-12-31', 7], ['1990', '1989-12-31', '1990-12-31', 6]] as const

const last = <T,>(items: readonly T[]) => items[items.length - 1]
const at = (points: readonly SeriesPoint[], date: string) => last(points.filter((point) => point.date <= date)) ?? null
const day = (month: string) => `${month}-28`

/** What an invented price did in each fall of the world's shares, and over each period after an even rise of prices. */
export function timesOf(price: readonly SeriesPoint[], { id, kind }: { id: string; kind: string }): Times {
  const began = price[0].date, { falls } = fallsOf(WORLD, { beyond: DEEP, most: Infinity }), deep = falls.sort((a, b) => b.from.localeCompare(a.from))
  const ownOf = (from: string, low: string): OwnFall => {
    const high = at(price, from)!.value, then = at(price, low)!.value
    if (high <= 0 || then <= 0) return { ...LINE, change: null, unit: 'percent', back: null, monthsBack: null, why: 'zero_or_below' }
    const back = then < high ? price.find((point) => point.date > low && point.value >= high)?.date ?? null : null
    return { ...LINE, change: round((then / high - 1) * 100, 1), unit: 'percent', back, monthsBack: back === null ? null : Math.round((Date.parse(back) - Date.parse(low)) / 2_629_800_000), why: back ? null : then < high ? 'not_back' : 'not_below' }
  }
  const period = (key: string, from: string, to: string, inflation: number, yearly: boolean): TimesPeriod => {
    const none = { ...LINE, key, from, to, inflation, inflationBetween: inflation, change: null, fall: null, level: null, highest: null }
    if (from < began) return { ...none, why: 'no_price' }
    const within = price.filter((point) => point.date >= from && point.date <= to), start = at(price, from)!.value, end = last(within).value
    if (start <= 0 || within.some(({ value }) => value <= 0)) return { ...none, why: 'zero_or_below' }
    const years = yearly ? 1 : (Date.parse(to) - Date.parse(from)) / 31_557_600_000
    return { ...none, change: round(((end / start) ** (1 / years) / (1 + inflation / 100) - 1) * 100, 1), fall: Math.min(0, ...fallsOf(within, { most: 1 }).falls.map(({ depth }) => depth)), why: null }
  }
  const end = day(LAST_MONTH), ago = (years: number) => `${Number(end.slice(0, 4)) - years}${end.slice(4)}`
  const lived = deep.filter(({ from }) => from >= began), missed = deep.filter(({ from }) => from < began), early = HIGH.filter(([, from]) => from < began)
  return {
    id, kind, currency: 'USD', sources: [],
    falls: {
      of: 'beside', missing: null, below: null,
      list: { key: 'world', index: { id: 'index:qa-world', kind: 'index', name: 'Qa World' }, basis: 'without_dividends', currency: 'USD', every: 'day', since: WORLD[0].date, count: deep.length },
      rows: lived.map(({ from, low, depth, monthsDown, recovered, monthsBack }) => ({ from, low, running: false, change: depth, monthsDown, recovered, monthsBack, own: ownOf(from, low) })),
      before: missed.length ? { since: began, falls: missed.map(({ from, low }) => ({ from, low, running: false })) } : null,
    },
    periods: {
      measure: 'after_inflation', missing: null, inflation: { key: 'US', name: 'United States', above: 5, since: 1950 }, moneyInflation: { key: 'US', name: 'United States', month: LAST_MONTH }, ofInflation: false,
      today: [period('1Y', ago(1), end, RISE, true), period('3Y', ago(3), end, RISE, false), period('10Y', ago(10), end, RISE, false), period('All', began, end, RISE, false)],
      runs: HIGH.filter(([, from]) => from >= began).map(([key, from, to, rise]) => period(key, from, to, rise, true)),
      before: early.length ? { since: began, runs: early.map(([key]) => ({ from: Number(key), to: Number(key) })) } : null,
    },
  }
}
