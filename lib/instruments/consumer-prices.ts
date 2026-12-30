import { formatInstrumentDate, formatInstrumentValue } from './format'
import { earlyWords, type IndicatorSources } from './indicator'
import type { MonthOf } from './markets'
import { moneyWords } from './money-words'
import type { OnlyRecounted } from './recounted'
import type { InstrumentDate, InstrumentSeries, SeriesGap, SeriesRange } from './view'

/**
 * What a group of goods added to the inflation of an area, and what shops charge for it beside the price on the market,
 * month by month, and every word about both. Every figure arrives. Nothing here says that one price moved the other.
 */

/** The group that the index of prices counts, which is never the commodity itself. */
export type Goods = { name: string; /** Parts of 1,000 of the spending that the index covers. */ weight: { year: string; value: number } | null }
type Study = { goods: Goods; ranges: readonly SeriesRange[]; gaps: readonly SeriesGap[]; sources: IndicatorSources }

export type InflationPart = Study & {
  /** The month of the newest part. */
  month: InstrumentDate
  part: InstrumentSeries
  /** Null where the area has no inflation to stand beside it. `known`: whether it has a figure of `month`. */
  inflation: { series: InstrumentSeries; known: boolean; early: boolean } | null
}

export type Market = {
  /** The market's own name for its price: it can be of another place. */
  title: string | null
  basis: 'month_average' | 'front_contract' | null
  /** What the month is the average of, where the backend says it. */
  month?: MonthOf
  currency: string | null
  countedIn: string
  /** Why it is not drawn. */
  missing: 'no_price' | 'no_rate' | null
  /** Its newest month, where the source marks that price as an early estimate. */
  early?: InstrumentDate
}
export type ConsumerPrices = Study & { /** The shops, then the market where it is drawn. */ series: readonly InstrumentSeries[]; market: Market }

/** Every figure would be of two ways of counting: there is none to draw. */
export type NoFigures = OnlyRecounted & Pick<Study, 'sources'>

/** "Coffee and coffee substitutes: 4.31 of every 1,000 euros that the index counts, 2026". A weight is of its own year. */
export const goodsWords = ({ name, weight }: Goods) => (weight ? `${name}: ${formatInstrumentValue(weight.value, { kind: 'index', decimals: 2 })} of every 1,000 euros that the index counts, ${weight.year}` : name)

export const partNote = ({ month, inflation }: InflationPart): string => [
  `${inflation ? 'Both' : 'Figures'} are over 12 months, in the euro area.`,
  ...(inflation ? ['Each chart has its own scale.'] : []),
  ...(inflation && !inflation.known ? [`No inflation figure for ${formatInstrumentDate(month)}.`] : []),
  ...(inflation?.early ? [earlyWords('Inflation', month)] : []),
].join(' ')

export const shopsName = ({ name }: Goods) => `Shops: ${name}`
export const marketName = (title: string) => `Market: ${title}`

const ANOTHER = 'A year later that is another contract.'
/** What the price on the market is, or why there is none. */
export function marketNote({ title, basis, month, currency, countedIn, missing, early }: Market): string {
  if (missing === 'no_rate') return `${title ?? 'The market price'} is not drawn: it has no exchange rate.`
  if (missing) return 'No market price is known for these months.'
  const turned = currency !== null && currency !== countedIn
  return [
    ...(month?.ours ? [`The market price is the average of each month’s daily closes${month.front ? ', for the contract due next' : ''}.`, ...(month.front ? [ANOTHER] : [])] : basis === 'front_contract' || month?.front ? ['The market price is the average of a month, for the contract due next.', ANOTHER] : basis ? ['The market price is the average of each month.'] : []),
    ...(turned ? [`It is counted in ${moneyWords(countedIn)} at each month’s average rate, so the exchange rate moves it too.`] : []),
    ...(early ? [earlyWords('The market price', early)] : []),
  ].join(' ')
}
