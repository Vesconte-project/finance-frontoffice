import type { HistoryView } from '../../instruments/fund'
import type { ChangeBasis, InstrumentSeries, SeriesMark, SeriesPoint, SeriesRange } from '../../instruments/view'
import { PRICE_CHANGE } from './derive'
import { EURO_INFLATION, INFLATION_12M } from './economy'
import { LAST_DAY } from './seed'
import { EURO_PRICE } from './prices'
import { MONEY_NAMES } from './reader-money'
import { lastDays, round, valueOn } from './sums'

/** What the example fund, bond fund and index share: currencies, prices of consumers, ranges begun together. */

const lookup = (points: readonly SeriesPoint[]) => {
  const values = new Map(points.map((point) => [point.date, point.value]))
  const first = points[0].value
  return (date: string): number => {
    const exact = values.get(date)
    if (exact !== undefined) return exact
    let low = 0, high = points.length
    while (low < high) {
      const middle = (low + high) >> 1
      if (points[middle].date <= date) low = middle + 1
      else high = middle
    }
    return points[low - 1]?.value ?? first
  }
}
export const usdPerEuro = lookup(EURO_PRICE)
/** US$ to the reader's currency. */
export const inCurrency = (points: readonly SeriesPoint[], currency: string, digits = 4): SeriesPoint[] =>
  (currency === 'EUR' ? points.map(({ date, value }) => ({ date, value: round(value / usdPerEuro(date), digits) })) : [...points])

/** Consumer prices as a level, from each month's 12-month change. */
function pricesOf(rates: readonly SeriesPoint[]) {
  let level = 100
  return lookup(rates.filter((point) => point.date >= '1990-01').map(({ date, value }) => {
    level *= 1 + value / 1200
    return { date: `${date}-01`, value: level }
  }))
}
const PRICES: Record<string, (date: string) => number> = {
  USD: pricesOf(INFLATION_12M),
  EUR: pricesOf(EURO_INFLATION),
}
/** In the money of `base`. */
export const afterInflation = (points: readonly SeriesPoint[], currency: string, base: string): SeriesPoint[] =>
  points.map(({ date, value }) => ({ date, value: value * (PRICES[currency](base) / PRICES[currency](date)) }))

export const daysBefore = (months: number, date = LAST_DAY) => {
  const [year, month, day] = date.split('-').map(Number)
  const last = new Date(Date.UTC(year, month - months, 0)).getUTCDate()
  return new Date(Date.UTC(year, month - 1 - months, Math.min(day, last))).toISOString().slice(0, 10)
}

/** A return measured in US$ between a date and today, as the reader's: "+5.2%" for a dollar holder is less in a euro that rose. */
export const returnIn = (change: number, from: string, currency: string): number =>
  (currency === 'EUR' ? ((1 + change / 100) * (usdPerEuro(from) / usdPerEuro(LAST_DAY)) - 1) * 100 : change)
/** An amount of US$ today, in the reader's currency. */
export const amountIn = (amount: number, currency: string): number => (currency === 'EUR' ? amount / usdPerEuro(LAST_DAY) : amount)
/** The currencies these pages are worked out in, and one view for each. */
export const READER_CURRENCIES = ['USD', 'EUR'] as const
export const byCurrency = <T,>(make: (currency: string) => T): Readonly<Record<string, T>> => Object.fromEntries(READER_CURRENCIES.map((currency) => [currency, make(currency)]))
/** Written after a basis when the money is not the page's own: "price, in euros". */
export const inMoney = (currency: string): '' | `, in ${string}` => (currency === 'USD' ? '' : `, in ${MONEY_NAMES[currency]}`)

export const HISTORY_RANGES = { '1W': 0, '1M': 1, '3M': 3, '1Y': 12, '5Y': 60, '10Y': 120, All: 0 } as const
type RangeKey = keyof typeof HISTORY_RANGES
const NAMES: Record<RangeKey, string> = { '1W': 'in 1 week', '1M': 'in 1 month', '3M': 'in 3 months', '1Y': 'in 1 year', '5Y': 'in 5 years', '10Y': 'in 10 years', All: '' }
const CHAPTER_RANGES = ['1M', '3M', '1Y', '5Y', '10Y', 'All'] as const satisfies readonly RangeKey[]
const PUT_IN = 10_000
export const rangeStart = (key: RangeKey, first: string) => (key === 'All' ? first : key === '1W' ? '2026-12-11' : daysBefore(HISTORY_RANGES[key]))

/**
 * The same lines for the ranges of a first chapter, each begun at 10,000 of the reader's money
 * on its first date and counting what was `paid`. Long ranges carry fewer dates: a line 900 px
 * wide shows no more.
 */
export function begunTogether(lines: readonly InstrumentSeries[], paid: ChangeBasis): HistoryView {
  const first = lines.map((line) => line.points[0].date).sort().at(-1)!
  const ranges: SeriesRange[] = CHAPTER_RANGES.map((key) => {
    const from = rangeStart(key, first)
    const series = lines.map((line) => {
      const shown = line.points.filter((point) => point.date >= from)
      const step = key === 'All' ? 42 : key === '10Y' ? 20 : key === '5Y' ? 10 : key === '1Y' ? 2 : 1
      const kept = shown.filter((_, index) => (shown.length - 1 - index) % step === 0 || index === 0)
      return { ...line, points: kept.map(({ date, value }) => ({ date, value: round((value / shown[0].value) * PUT_IN, 0) })) }
    })
    return {
      key, from, series,
      changes: series.map((line, index) => {
        const shown = lines[index].points.filter((point) => point.date >= from)
        return { series: line.key, value: round((shown.at(-1)!.value / shown[0].value - 1) * 100), period: key === 'All' ? `since ${first.slice(0, 4)}` : NAMES[key], ...PRICE_CHANGE, basis: paid }
      }),
    }
  })
  return { series: ranges.at(-1)!.series!, ranges }
}

/* ---------- Readings of a first chapter ---------- */

/** What happened to the markets, read on the line of a fund or an index: `happened('crisis', 'tariffs')`. */
const HAPPENED = {
  peak: ['2000-03-24', 'Technology shares peak'], crisis: ['2008-09-15', 'Banking crisis'], fewer: ['2013-05-22', 'Fewer bond purchases signalled'], lockdowns: ['2020-03-11', 'Lockdowns'],
  ukraine: ['2022-02-24', 'Russia invades Ukraine'], rise: ['2022-03-16', 'First rate rise'], cut: ['2024-09-18', 'First rate cut'], tariffs: ['2025-04-03', 'US tariffs'],
} as const
export const happened = (...keys: readonly (keyof typeof HAPPENED)[]): SeriesMark[] => keys.map((key) => ({ key, date: HAPPENED[key][0], label: HAPPENED[key][1] }))
/** When the example funds pay again. */
export const NEXT_PAYOUT = '2027-03-15'

/** What its last four payouts come to, in percent of the price of each day. */
export function paidThrough(payouts: readonly SeriesPoint[], price: readonly SeriesPoint[]): SeriesPoint[] {
  let next = 0
  return price.flatMap(({ date, value }) => {
    while (next < payouts.length && payouts[next].date <= date) next += 1
    return next < 4 ? [] : [{ date, value: round((payouts.slice(next - 4, next).reduce((sum, payout) => sum + payout.value, 0) / value) * 100) }]
  })
}

/** The index a fund follows: what the fund returned and what it lost a year against it, by year, in percent. */
export function indexOf(fund: readonly SeriesPoint[], lost: readonly (readonly [year: number, percent: number])[]): SeriesPoint[] {
  let behind = 0, before = Date.parse(fund[0].date)
  return fund.map(({ date, value }) => {
    const time = Date.parse(date), year = Number(date.slice(0, 4)) + (Number(date.slice(5, 7)) - 1) / 12
    const next = Math.max(1, lost.findIndex((stop) => stop[0] >= year)), [a, from] = lost[next - 1], [b, to] = lost[next]
    behind += ((from + (to - from) * ((year - a) / (b - a))) / 100) * ((time - before) / (365.25 * 86_400_000))
    before = time
    return { date, value: value * Math.exp(behind) }
  })
}
/** A fund's return a year less its index's, over the five years before each month's end and today. */
export function gapThrough(fund: readonly SeriesPoint[], index: readonly SeriesPoint[]): SeriesPoint[] {
  const yearly = (points: readonly SeriesPoint[], from: string, to: string) => ((valueOn(points, to) / valueOn(points, from)) ** (1 / 5) - 1) * 100
  return lastDays(fund).flatMap(({ date }) => { const from = daysBefore(60, date); return from < fund[0].date ? [] : [{ date, value: round(yearly(fund, from, date) - yearly(index, from, date)) }] })
}

/** The return between two dates of a daily series, in percent. */
export function changeSince(points: readonly SeriesPoint[], from: string): number {
  const start = points.find((point) => point.date >= from)!
  return (points.at(-1)!.value / start.value - 1) * 100
}

/** Equal companies that would spread the weight as widely; what is not listed counts as very small ones. */
export const actsLike = (weights: readonly number[]) => Math.round(10_000 / weights.reduce((sum, weight) => sum + weight * weight, 0))
