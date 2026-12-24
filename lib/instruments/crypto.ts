import type { ColumnItem, DotRow } from './charts-rows'
import type { EntryExitData } from './charts-time'
import type { Choices } from './economy'
import type { StudyView } from './study'
import type { Connection, InstrumentDate, InstrumentSeries, RankedRow, SeriesPoint } from './view'

/**
 * The view models of a crypto asset's page: the proposal its backend starts from. Every
 * figure arrives, including those that depend on a choice of the reader.
 */

/** What changes with the reader's currency. */
export type CoinInCurrency = { study: StudyView; entry: EntryExitData; /** Its own last 12 months, behind those of the coins around it. */ lastYear: Connection['mini'] }

/** One holding over the same months: its yearly return, its worst fall, its longest wait for a new high. */
export type HoldingRecord = { yearly: number; worst: number; wait: number }

/** The fund with a slice of the coin in it. */
export type SliceRecord = HoldingRecord & {
  /** Part of the holding's monthly swings that came from the coin, in percent. */
  swings: number
}

export type SliceData = {
  slices: readonly number[]
  starts: readonly number[]
  /** The fund alone, by start year. */
  alone: Choices<HoldingRecord>
  /** By `start:slice:rebalanced` or `start:slice:left`. */
  withSlice: Choices<SliceRecord>
}

export type CoinOverview = {
  /** By currency code. */
  currencies: Choices<CoinInCurrency>
  slice: SliceData
  /** Rolling link of weekly returns with other assets, −1 to 1, by years counted. */
  links: Choices<readonly InstrumentSeries[]>
  /** Usual daily move beside other assets, by period. */
  swings: Choices<readonly DotRow[]>
}

export type RouteSet = {
  funds: readonly InstrumentSeries[]
  companies: readonly InstrumentSeries[]
  /** The scale both charts share. */
  domain: readonly [number, number]
}

export type HoldingCompany = {
  key: string
  name: string
  href?: string
  /** What else its price pays for. */
  business: string
  /** Paid for one dollar of coin at each weekly close, by `with` or `without` debt. */
  paid: Choices<readonly SeriesPoint[]>
  /** By `basic` or `full` share count: coins behind 100,000 shares each quarter, and what moved them. */
  behind: Choices<{ quarters: readonly ColumnItem[]; changes: readonly ColumnItem[]; now: number; yearAgo: number }>
}

export type CoinFunds = {
  starts: readonly { key: string; date: InstrumentDate }[]
  /** By `start:with` or `start:without` dividends; every line is 100 at the start. */
  routes: Choices<RouteSet>
  companies: readonly HoldingCompany[]
  /** Each fund less the coin over a year, in points, its yearly fee in the basis. */
  gaps: readonly RankedRow[]
  /** Usual gap between a fund's close and what it holds, by period. */
  premiums: Choices<readonly DotRow[]>
  /** The coin's weekly close and each miner's reported cost, by `cash` or `all`. */
  costs: Choices<readonly InstrumentSeries[]>
}
