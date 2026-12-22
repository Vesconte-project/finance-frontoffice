import type { DensityRow } from './charts-market'
import type { RiverFlow, RiverNode, RiverStage } from './charts'
import type { ColumnItem, DotRow } from './charts-rows'
import type { ExpectedData, ScatterItem } from './charts-time'
import type { HeadlineGap } from './headline'
import type { Connection, InstrumentDate, InstrumentFact, InstrumentIdentity, InstrumentSeries, RankedRow, SeriesPoint, SeriesRange, SeriesSpan } from './view'

/**
 * What a currency's page is drawn from: the proposal for the backend. One answer is made for
 * one currency and the reader's own (`against`), since almost every figure is a pair's.
 */

/** Line, ranges and change of one way to read the rate: against one currency, or the trade basket. */
export type RateView = { series: readonly InstrumentSeries[]; ranges: readonly SeriesRange[]; /** Today's difference, where two lines are drawn for it. */ gap?: HeadlineGap }

/**
 * What a fund priced in another currency made of the reader's money, step by step, with its
 * payouts reinvested. `from` is the day the chart of the rate starts the same period on. The changes
 * multiply, they do not add: `currency` is the exchange rate's own change over the dates, and
 * `yours` is both, one after the other.
 */
export type YourReturn = {
  putIn: number
  /** After the fund's own return, in its currency. */
  atHome: { amount: number; change: number }
  currency: number
  /** After the exchange rate too, in the reader's. */
  yours: { amount: number; change: number }
  from: InstrumentDate
  to: InstrumentDate
}
export type ForeignFund = {
  key: string
  name: string
  href?: string
  /** The currency its return at home is measured in. */
  currency: string
  /** By period key: 1Y, 5Y, 10Y. */
  periods: Readonly<Record<string, YourReturn>>
  /** One item a calendar year: `values` are the fund at home and the exchange rate, `total` both together. */
  years: readonly ColumnItem[]
}

export type CurrencyOverview = {
  identity: InstrumentIdentity
  facts: readonly InstrumentFact[]
  /** `pair` against the reader's currency, none when that is the euro itself; `basket` trade-weighted (index, 100 on a named date). */
  rate: { pair?: RateView; basket: RateView }
  /** Stretches in which its central bank kept raising or cutting; a time without moves is in none. */
  policy: readonly SeriesSpan[]
  /** Its change against each currency, by period, and against the basket. */
  others: Readonly<Record<string, { rows: readonly RankedRow[]; basket: number }>>
  funds: readonly ForeignFund[]
  levels: { value: number; date: InstrumentDate; rows: readonly DensityRow[] }
  /** One dot a month; the ten worst share months of the window are `filled`. */
  withShares: Readonly<Record<string, readonly ScatterItem[]>>
  connections: readonly Connection[]
}

export type CurrencyRates = {
  /** By central bank: this currency's, and the reader's. */
  banks: readonly { key: string; name: string; path: ExpectedData }[]
  /** By maturity: this currency's yield, then the other's, from one source and date. */
  yields: Readonly<Record<string, RateView>>
  /**
   * What fixing the exchange rate costs (below zero) or pays, a year, by length: `today`, and one
   * item a year beside the change of the rate it protects from. `held` is counted in `counted`.
   */
  protection: { held: string; counted: string; by: Readonly<Record<string, { today: number; years: readonly ColumnItem[] }>> }
  /** Policy rate and prices: `past` inflation or the survey's `expected` one. */
  afterInflation: Readonly<Record<'past' | 'expected', RateView>>
}

/**
 * A company's share of revenue, cost and debt in one currency or commodity, as filed.
 * A share the company does not disclose is null, never guessed.
 */
export type Exposure = {
  key: string
  name: string
  href: string
  home: string
  sector: string
  revenue: number | null
  cost: number | null
  debt?: number | null
  /** "10-K, Dec 2025". */
  filing: string
}

/** Average change of each company's shares, less the world's, in the months in which something moved up and down. */
export type SharesWhenMoved = { up: number; down: number; from: InstrumentDate; rows: readonly DotRow[] }

export type CurrencyCompanies = {
  moved: SharesWhenMoved
  exposures: readonly Exposure[]
  /** Each company's own stated effect of its own stated move, by measure and year. Never rescaled. */
  stated: Readonly<Record<string, readonly DotRow[]>>
  /** Growth as reported and without currency, one item a quarter, by company. */
  growth: readonly { key: string; name: string; quarters: readonly ColumnItem[] }[]
  sellsWhere: { stages: readonly RiverStage[]; nodes: readonly RiverNode[]; flows: readonly RiverFlow[] }
  /** Share of each fund's weight in this currency, by where the fund is listed. */
  funds: Readonly<Record<string, readonly RankedRow[]>>
}

export type { SeriesPoint }
