import type { Answer } from './answer'
import type { CountryMarket } from './countries'
import type { Dividends, MarketStudy } from './markets'
import { oneOfMoney } from './money-words'
import { ACROSS_RATES_ALONE } from './rate-sources'
import type { InstrumentDate, RankedRow } from './view'

/** Where the return of a market came from. `return-parts-reader.ts` reads it; every word about it is here. The parts multiply, so they are never drawn as if they added up. */

/** Every figure is in percent, and a change a year where `yearly` says so. All of one period are of the same days. */
export type ReturnPeriod = {
  key: string
  from: InstrumentDate
  to: InstrumentDate
  yearly: boolean
  /** What the total counts. */
  basis: Dividends
  total: number
  price: number
  /** Null where nobody holds them apart: `inPrice` says whether the price has them. */
  dividends: number | null
  inPrice: boolean
  /** What the exchange rate did. Null where there is none in it, or nobody has worked it out: `unsaid` then says why. */
  currency: number | null
  /** Its two ends have exchange rates of different sources. */
  acrossRates?: true
  /** The parts that are not worked out, with the reason. They are said, never left out. */
  unsaid: { dividends?: string; currency?: string }
}
/** Why there are no parts. */
export const NO_PARTS = { one_part: 'Only one part is known', short: 'Too little history', no_return: 'Not an index of shares', no_value: 'No price to count from' } as const
export type NoParts = keyof typeof NO_PARTS
export type ReturnParts = { periods: readonly ReturnPeriod[]; none: null } | { periods: readonly []; none: NoParts }
/** The parts with what their words need: the fund they are of, and the two moneys of the rate. */
export type PartsOf = { parts: ReturnParts; fund: { name: string; href: string | null } | null; own: string | null; money: string | null }
export type PartsAnswer = Answer<PartsOf | null>

const partsIn = (came: Answer<{ parts: Answer<ReturnParts | null> } | null>, more: Omit<PartsOf, 'parts'>): PartsAnswer => {
  if (came.state !== 'ready') return came
  const parts = came.data?.parts ?? { state: 'ready', data: null }
  return parts.state === 'ready' ? { state: 'ready', data: parts.data && { ...more, parts: parts.data } } : parts
}
/** Null from a backend that does not say them. */
export const partsOfIndex = (came: Answer<MarketStudy>): PartsAnswer => partsIn(came, { fund: null, own: null, money: null })
export function partsOfCountry(came: Answer<CountryMarket | null>): PartsAnswer {
  const { follows = null, own = null, money = null } = (came.state === 'ready' && came.data) || {}
  return partsIn(came, { fund: follows?.fund ? { name: follows.name, href: follows.href } : null, own, money })
}
/** Whether it is known that the block has nothing to draw: it is then not on the page. */
export const isPartless = (came: PartsAnswer | null) => came?.state === 'ready' && came.data !== null && came.data.parts.none !== null

const capital = (text: string) => `${text[0].toUpperCase()}${text.slice(1)}`
/** One bar for each part of a period. Dividends that nobody counts say so. */
export function partRows({ price, dividends, inPrice, currency, unsaid }: ReturnPeriod, { own, money }: Pick<PartsOf, 'own' | 'money'>): readonly RankedRow[] {
  return [
    { key: 'price', name: inPrice ? 'Price and dividends' : 'Price', value: price },
    ...(inPrice ? [] : [{ key: 'dividends', name: 'Dividends', value: dividends, ...(dividends === null ? { missing: unsaid.dividends ?? 'Not counted' } : {}) }]),
    ...(currency === null && !unsaid.currency ? [] : [{ key: 'currency', name: 'Exchange rate', value: currency, ...(unsaid.currency ? { missing: unsaid.currency } : own && money ? { basis: `${capital(oneOfMoney(own))} against the ${oneOfMoney(money)}` } : {}) }]),
  ]
}
/** The ends of the one scale of every period. */
export function partScale(periods: readonly ReturnPeriod[]): { min: number; max: number } {
  const all = periods.flatMap(({ price, dividends, currency }) => [price, dividends ?? 0, currency ?? 0])
  return { min: Math.min(0, ...all), max: Math.max(0, ...all) }
}
/** Said where there are two parts or more. */
export const MULTIPLIED = 'The parts multiply, so they do not add up to the total.'
/** What is said under the parts of a period. */
export const partNotes = (period: ReturnPeriod): readonly string[] => [
  ...([period.price, period.dividends, period.currency].filter((value) => value !== null).length > 1 ? [MULTIPLIED] : []), ...(period.acrossRates && period.currency !== null ? [ACROSS_RATES_ALONE] : []),
]
