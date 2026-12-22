import type { DensityRow, PeriodItem } from './charts-market'
import type { RiverFlow, RiverNode, RiverStage, SplitPart, SplitTotal } from './charts'
import type { DotRow } from './charts-rows'
import type { ExpectedData, ScatterItem } from './charts-time'
import type { Connection, InstrumentDate, InstrumentFact, InstrumentIdentity, InstrumentSeries, RankedRow, SeriesPoint, SeriesRange, SeriesSpan } from './view'

/**
 * What a currency's page is drawn from: the proposal for the backend. One answer is made for
 * one currency and the reader's own (`against`), since almost every figure is a pair's.
 */

/** Line, ranges and change of one way to read the rate: against one currency, or the trade basket. */
export type RateView = { series: readonly InstrumentSeries[]; ranges: readonly SeriesRange[] }

/** A foreign fund as it reached the reader: the parts add up to the total exactly. */
export type ReachedYou = { parts: readonly SplitPart[]; total: SplitTotal; from: InstrumentDate; to: InstrumentDate }
export type ForeignFund = {
  key: string
  name: string
  href: string
  /** The currency its return at home is measured in. */
  currency: string
  /** By period key: 1Y, 5Y, 10Y. */
  periods: Readonly<Record<string, ReachedYou>>
  /** One item a calendar year: `values` are the fund at home and the currency, `total` what arrived. */
  years: readonly PeriodItem[]
}

export type CurrencyOverview = {
  identity: InstrumentIdentity
  facts: readonly InstrumentFact[]
  /** `pair` against the reader's currency, `basket` trade-weighted (index, 100 on a named date). */
  rate: { pair: RateView; basket: RateView }
  /** Stretches in which its central bank raised or cut, from its first move to its last. */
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
  /** By hedge length: hedge gain (or cost, below zero) and currency change, one item a year. */
  hedge: Readonly<Record<string, readonly PeriodItem[]>>
  /** Extra interest and currency change, with their sum. */
  extra: readonly PeriodItem[]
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
  /** Revenue less cost and debt; null when one of them is not disclosed. */
  net: number | null
  /** "10-K, Dec 2025". */
  filing: string
}

export type CurrencyCompanies = {
  exposures: readonly Exposure[]
  /** Each company's own stated effect of its own stated move, by measure and year. Never rescaled. */
  stated: Readonly<Record<string, readonly DotRow[]>>
  /** Growth as reported and without currency, one item a quarter, by company. */
  growth: readonly { key: string; name: string; quarters: readonly PeriodItem[] }[]
  sellsWhere: { stages: readonly RiverStage[]; nodes: readonly RiverNode[]; flows: readonly RiverFlow[] }
  /** Share of each fund's weight in this currency, by where the fund is listed. */
  funds: Readonly<Record<string, readonly RankedRow[]>>
}

export type { SeriesPoint }
