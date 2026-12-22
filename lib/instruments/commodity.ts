import type { CostBlock, MapPlace, MarginPanel, PriceLane } from './charts-market'
import type { ColumnItem, DotRow } from './charts-rows'
import type { EventLane, FallsData, HeatColumn, HeatRow, LaneEvent, OverlayLine, ScatterItem } from './charts-time'
import type { Exposure, SharesWhenMoved } from './currency'
import type { Connection, InstrumentDate, InstrumentFact, InstrumentSeries, RankedRow, SeriesArea, SeriesMark, SeriesRange } from './view'

/**
 * What a commodity's page is drawn from: the proposal for the backend. Every price says what
 * kind it is (spot, nearest future, monthly average) through its identity's `line` and
 * `dateLabel`; every balance adds up in one unit; every forecast keeps the date it was made.
 */

/** Lines with their ranges, as every chart of time here takes them. */
export type LinesView = { series: readonly InstrumentSeries[]; ranges: readonly SeriesRange[] }

export type CommodityOverview = {
  facts: readonly InstrumentFact[]
  /** As traded, and in the last month's money. */
  price: { asTraded: LinesView; afterInflation: LinesView }
  /** Named supply shocks. */
  shocks: readonly SeriesMark[]
  /** Its own last 12 months as a small line, behind the ones of what it moves with. */
  lastYear: Connection['mini']
  /** The price and each thing that moves with it, on the same ranges. */
  drivers: { price: LinesView; by: readonly { key: string; label: string; unit: string; view: LinesView }[] }
  /** Month ends, percent below the highest of the three years before. */
  falls: { asTraded: FallsData; afterInflation: FallsData }
  /** The change over 1 week, 1, 3, 6 and 12 months; `basis` says the usual size of one. */
  returns: readonly RankedRow[]
  /** One dot a weekly storage report: the week's change against the usual one, and the price so many trading days after it came out. */
  reports: Readonly<Record<'1' | '5', readonly ScatterItem[]>>
  /** One dot a quarter; the ones with high inflation are `filled`. */
  withOthers: Readonly<Record<'shares' | 'bonds', readonly ScatterItem[]>>
  connections: readonly Connection[]
}

/** Weekly stocks of one product in one region. */
export type StocksView = LinesView & {
  /** Lowest and highest of the same week in the five years before. */
  usual: SeriesArea
  /** Change of each week, with the five-year average change of that week as `tick`. */
  weeks: readonly ColumnItem[]
}

/** The ten largest by one measure, with what they add up to, and where they are. */
export type Producers = Readonly<Record<string, { rows: readonly RankedRow[]; places: readonly MapPlace[] }>>

/** Supply and use in one unit; the part after `expectedFrom` is the agency's forecast. */
export type Balance = LinesView & { expectedFrom: { date: InstrumentDate; label: string } }

/**
 * Forecasts of a yearly figure. `past` years as forecast less final figure, by the month it was
 * made (zero was right); `open` years have no final figure: the first number and the one now.
 */
export type ForecastErrors = {
  past: readonly (OverlayLine & { final: number })[]
  open: readonly { key: string; label: string; first: number; now: number }[]
}
export type ForecastEditions = Readonly<Record<string, ForecastErrors>>

/** Shares of the world by region, each with its countries, the largest first. */
export type ProducerRegion = { key: string; name: string; value: number; countries: readonly { key: string; name: string; href?: string; value: number }[] }

export type EnergySupply = {
  /** By `product/region`. */
  stocks: Readonly<Record<string, StocksView>>
  /** By measure. */
  producers: Readonly<Record<string, readonly ProducerRegion[]>>
  /** By agency. */
  balance: Readonly<Record<string, Balance>>
  editions: ForecastEditions
  spare: LinesView
  rigs: LinesView
}

export type MetalSupply = {
  /** Oldest first; `values` in the order of `buyers`, by measure (tonnes, dollars). */
  buyers: readonly string[]
  demand: Readonly<Record<string, readonly ColumnItem[]>>
  producers: Producers
  /** All the gold ever mined by who holds it, with a year's mining last, in tonnes; `share` is that year's part of the whole, in percent. */
  aboveGround: { total: number; mined: number; share: number; rows: readonly RankedRow[] }
  editions: ForecastEditions
  mines: { byYear: readonly ColumnItem[]; largest: readonly RankedRow[] }
}

export type CropSupply = {
  /** One dot a crop year: stocks at its end against use, and its price after inflation. */
  scarcity: Readonly<Record<string, readonly ScatterItem[]>>
  thisYear: string
  producers: Producers
  balance: Balance
  editions: ForecastEditions
  calendar: { months: readonly HeatColumn[]; rows: readonly HeatRow[] }
  /** Rain against the usual, month by month; each row ends with the crop's condition. */
  rain: { months: readonly HeatColumn[]; rows: readonly HeatRow[] }
}

export type CommodityCompanies = {
  moved: SharesWhenMoved
  exposures: readonly Exposure[]
  stated: Readonly<Record<string, readonly DotRow[]>>
  /** By measure of cost, cheapest first. */
  costs: Readonly<Record<'cash' | 'allIn', readonly CostBlock[]>>
  /** By year: share of output sold ahead, its average price in `basis`. */
  hedged: Readonly<Record<string, readonly RankedRow[]>>
  margins: Readonly<Record<'producers' | 'users', readonly MarginPanel[]>>
}

export type CommodityEconomy = {
  /** By starting date, each with its name. */
  travel: readonly { key: string; label: string; lanes: readonly PriceLane[] }[]
  netExports: Readonly<Record<string, readonly RankedRow[]>>
  /** Correlation of monthly changes, minus one to one, by window. */
  currencies: Readonly<Record<string, readonly DotRow[]>>
  /** 12-month inflation in two parts, by country. */
  inflation: readonly { key: string; name: string; months: readonly ColumnItem[] }[]
  rules: { lanes: readonly EventLane[]; events: readonly LaneEvent[]; from: InstrumentDate; to: InstrumentDate }
}
