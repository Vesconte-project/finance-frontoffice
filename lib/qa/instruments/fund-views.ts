import type { HistoryView, HistoryViews } from '../../instruments/fund'
import type { ChangeBasis, InstrumentSeries, SeriesPoint, SeriesRange } from '../../instruments/view'
import { PRICE_CHANGE } from './derive'
import { EURO_INFLATION, INFLATION_12M } from './economy'
import { LAST_DAY } from './seed'
import { EURO_PRICE } from './prices'
import { MONEY_NAMES } from './reader-money'
import { round } from './sums'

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

export const HISTORY_RANGES = { '1W': 0, '1M': 1, '1Y': 12, '5Y': 60, '10Y': 120, All: 0 } as const
type RangeKey = keyof typeof HISTORY_RANGES
const NAMES: Record<RangeKey, string> = { '1W': 'in 1 week', '1M': 'in 1 month', '1Y': 'in 1 year', '5Y': 'in 5 years', '10Y': 'in 10 years', All: '' }
export const rangeStart = (key: RangeKey, first: string) => (key === 'All' ? first : key === '1W' ? '2026-12-11' : daysBefore(HISTORY_RANGES[key]))

/**
 * The same lines for every range, each begun at `start` on its first date. The line called `price`
 * counts the price alone; the others count what was `paid` too. Long ranges carry
 * fewer dates: a line 900 px wide shows no more.
 */
export function begunTogether(lines: readonly InstrumentSeries[], start: number, keys: readonly RangeKey[], digits = 0, paid: ChangeBasis = 'with payouts'): HistoryView {
  const first = lines.map((line) => line.points[0].date).sort().at(-1)!
  const ranges: SeriesRange[] = keys.map((key) => {
    const from = rangeStart(key, first)
    const series = lines.map((line) => {
      const shown = line.points.filter((point) => point.date >= from)
      const step = key === 'All' ? 42 : key === '10Y' ? 20 : key === '5Y' ? 10 : key === '1Y' ? 2 : 1
      const kept = shown.filter((_, index) => (shown.length - 1 - index) % step === 0 || index === 0)
      return { ...line, points: kept.map(({ date, value }) => ({ date, value: round((value / shown[0].value) * start, digits) })) }
    })
    return {
      key, from, series, log: key === 'All' || key === '10Y',
      changes: series.map((line, index) => {
        const shown = lines[index].points.filter((point) => point.date >= from)
        return { series: line.key, value: round((shown.at(-1)!.value / shown[0].value - 1) * 100), period: key === 'All' ? `since ${first.slice(0, 4)}` : NAMES[key], ...PRICE_CHANGE, basis: line.key === 'price' ? 'price' as const : paid }
      }),
    }
  })
  return { series: ranges.at(-1)!.series!, ranges }
}

/** Every currency, before and after inflation. */
export function historyViews(lines: readonly InstrumentSeries[], start: number, keys: readonly RangeKey[]): HistoryViews {
  return Object.fromEntries(['USD', 'EUR'].map((currency) => {
    const own = lines.map((line) => ({ ...line, points: inCurrency(line.points, currency) }))
    return [currency, {
      nominal: begunTogether(own, start, keys),
      real: begunTogether(own.map((line) => ({ ...line, points: afterInflation(line.points, currency, LAST_DAY) })), start, keys.filter((key) => key !== '1W' && key !== '1M')),
    }]
  }))
}

/** The return between two dates of a daily series, in percent. */
export function changeSince(points: readonly SeriesPoint[], from: string): number {
  const start = points.find((point) => point.date >= from)!
  return (points.at(-1)!.value / start.value - 1) * 100
}

/** Equal companies that would spread the weight as widely; what is not listed counts as very small ones. */
export const actsLike = (weights: readonly number[]) => Math.round(10_000 / weights.reduce((sum, weight) => sum + weight * weight, 0))
