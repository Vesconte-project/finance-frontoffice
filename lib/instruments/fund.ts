import type { ColumnItem, ColumnSeries } from './charts-rows'
import type { DatedFrame, RiverFlow, RiverNode, RiverStage, SplitPart, SplitTotal, StreamPart, StreamPoint, TreemapGroup } from './charts'
import type { CompareSeries, DotItem, DotMeasure, MemberChange, MemberColumn, MemberOthers, MemberRow, OverlapData, PayoutQuarter, SpanGrouping, SpanStop, TraitStrip } from './charts-funds'
import type { EventLane, HeatColumn, HeatRow, LaneEvent, ScatterAxis } from './charts-time'
import type { Connection, InstrumentDate, InstrumentFact, InstrumentIdentity, InstrumentSeries, InstrumentUnit, SeriesPoint, SeriesRange, SeriesSpan } from './view'

/** The view models of a fund's page and of an index's: what the backend would send, by tab. */

/** One view of a long history: the lines of every range, for one currency and one basis. */
export type HistoryView = { series: readonly InstrumentSeries[]; ranges: readonly SeriesRange[] }

/** Views by currency, then by basis: `views.EUR.nominal`. */
export type HistoryViews = Readonly<Record<string, Readonly<Record<string, HistoryView>>>>

/** What moved a return over a period, by grouping: parts in points, their total in percent. */
export type MoveGrouping = { key: string; label: string; byPeriod: Readonly<Record<string, { parts: readonly SplitPart[]; total: SplitTotal }>> }

export type FundOverview = {
  identity: InstrumentIdentity
  facts: readonly InstrumentFact[]
  currencies: readonly string[]
  /** What `growth` was worked out for: 10,000 of each currency. */
  amount: number
  growth: HistoryViews
  /** By currency. */
  moves: Readonly<Record<string, readonly MoveGrouping[]>>
  periods: readonly { key: string; label: string }[]
  /** With `period`, every member and group carries its return over it. */
  inside: { date: InstrumentDate; groups: readonly TreemapGroup[]; period?: string; strong?: number }
  similar: { measures: readonly DotMeasure[]; own: DotItem; others: readonly DotItem[]; shown: number }
  connections: readonly Connection[]
}

/** The largest holdings on past dates, by company, sector or country. */
export type DatedGrouping = { key: string; label: string; frames: readonly DatedFrame[] }

export type Concentration = {
  series: readonly InstrumentSeries[]
  /** As many equal companies would spread the weight as widely. */
  actsLike: number
  count: number
}

export type PriceMeasure = { key: string; label: string; series: InstrumentSeries; ranges: readonly SeriesRange[] }

export type FundHoldings = {
  /** Shares, or a bond fund's ladder in their place. */
  past?: readonly DatedGrouping[]
  ladder?: { grades: readonly ColumnSeries[]; frames: readonly { date: InstrumentDate; columns: readonly ColumnItem[] }[]; max: number }
  concentration: Concentration
  table: { columns: readonly MemberColumn[]; rows: readonly MemberRow[]; /** All of them, listed here or not. */ count: number; /** Weight of those not listed. */ rest: number; /** Those not listed by sector, country or grade, so that a filter's total is the group's. */ others: readonly MemberOthers[] }
  overlap: OverlapData
  price: { measures: readonly PriceMeasure[]; covered: number; losing?: InstrumentSeries; losingRanges?: readonly SeriesRange[] }
}

export type Factor = {
  key: string
  name: string
  href?: string
  axis: ScatterAxis
  /** Its move in each week, in the order of `weeks`. */
  moves: readonly number[]
  /** How closely they moved together, −1 to 1, by window. */
  link: Readonly<Record<string, number>>
  /** The same link over the year before each date, with the range it could lie in. */
  through: { series: InstrumentSeries; range: readonly { date: InstrumentDate; low: number; high: number }[] }
}

export type FundExposure = {
  /** "Earns in" and "Based in". */
  paths: readonly { key: string; label: string; stages: readonly RiverStage[]; nodes: readonly RiverNode[]; flows: readonly RiverFlow[] }[]
  link: { weeks: readonly InstrumentDate[]; own: readonly number[]; ownAxis: ScatterAxis; windows: readonly { key: string; label: string; weeks: number }[]; factors: readonly Factor[] }
  /** By currency, then share class. */
  currency: Readonly<Record<string, readonly { key: string; label: string; series: readonly ColumnSeries[]; columns: readonly ColumnItem[] }[]>>
  traits: { strips: readonly TraitStrip[]; own: { key: string; name: string }; others: readonly { key: string; name: string }[] }
}

export type FundIncome = {
  currency: string
  /** Per share, and in percent of the year's average price. */
  yearly: readonly { key: string; label: string; unit: InstrumentUnit; series: readonly ColumnSeries[]; columns: readonly ColumnItem[]; lineLabel: string }[]
  madeOf: readonly { key: string; label: string; series: readonly ColumnSeries[]; columns: readonly ColumnItem[] }[]
  /** One range for each first year. */
  capital: HistoryView
  next: { quarters: readonly PayoutQuarter[]; today: InstrumentDate }
  record: { columns: readonly HeatColumn[]; rows: readonly HeatRow[] }
}

/* ---------- An index ---------- */

export type IndexOverview = {
  identity: InstrumentIdentity
  facts: readonly InstrumentFact[]
  currencies: readonly string[]
  /** The fund it is seen through while the index's own level may not be shown. */
  through: { name: string; code: string; href: string }
  history: HistoryViews
  falls: readonly SeriesSpan[]
  moves: { stops: readonly SpanStop[]; groupings: readonly SpanGrouping[] }
  /** The members by group, with their return over each period. */
  map: { date: InstrumentDate; groupings: readonly { key: string; label: string }[]; periods: readonly { key: string; label: string; strong: number }[]; /** By "grouping:period". */ groups: Readonly<Record<string, readonly TreemapGroup[]>> }
  /** By currency. */
  beside: { series: Readonly<Record<string, readonly CompareSeries[]>>; ranges: readonly { key: string; from: InstrumentDate }[]; shown: readonly string[] }
  due: { lanes: readonly EventLane[]; events: readonly LaneEvent[]; from: InstrumentDate; to: InstrumentDate; today: InstrumentDate }
  connections: readonly Connection[]
}

export type IndexMembers = {
  /** Sectors, or where the members earn, on each date; and the ten largest then. */
  then: { groupings: readonly { key: string; label: string; parts: readonly StreamPart[]; points: readonly StreamPoint[] }[]; frames: readonly DatedFrame[] }
  concentration: Concentration & { beside: { key: string; label: string; series: readonly InstrumentSeries[] } }
  table: FundHoldings['table']
  changes: { events: readonly MemberChange[]; from: InstrumentDate; to: InstrumentDate }
  /** One range for each year whose list is held. */
  unchanged: HistoryView
}

export type { SeriesPoint }
