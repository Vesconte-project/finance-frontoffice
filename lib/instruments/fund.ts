import type { ColumnItem, ColumnSeries } from './charts-rows'
import type { DatedFrame, RiverFlow, RiverNode, RiverStage, SplitPart, SplitTotal, StreamPart, StreamPoint, TreemapGroup } from './charts'
import type { CompareSeries, DotItem, DotMeasure, MemberChange, MemberColumn, MemberOthers, MemberRow, OverlapData, PayoutQuarter, SpanGrouping, SpanPeriod, SpanStop, TraitStrip } from './charts-funds'
import type { EventLane, LaneEvent, ScatterAxis } from './charts-time'
import type { StudyView } from './study'
import type { Connection, InstrumentDate, InstrumentIdentity, InstrumentSeries, InstrumentUnit, SeriesPoint, SeriesRange } from './view'

/** The view models of a fund's page and of an index's, by tab. `fund-reader.ts` makes a fund's from the backend's answers. */

/** One view for each currency the reader can choose. */
export type ByCurrency<T> = Readonly<Record<string, T>>

/** One view of a long history: the lines of every range, for one currency and one basis. */
export type HistoryView = { series: readonly InstrumentSeries[]; ranges: readonly SeriesRange[] }

/** What moved a return over a period, by grouping: parts in points, their total in percent. */
export type MoveGrouping = { key: string; label: string; byPeriod: Readonly<Record<string, { parts: readonly SplitPart[]; total: SplitTotal }>> }

/**
 * What a list of holdings says of itself. A list is one day's, and it comes out weeks later: wherever its
 * figures stand, so does its day.
 */
export type FundList = {
  date: InstrumentDate
  /** Where it was published: "the fund's filing", and its address when known. */
  source: string
  url: string | null
  /** The fund has published nothing newer for longer than it should have. */
  old: boolean
  /** Contracts the list of holdings leaves out, when they matter: how much of the fund they stand for, or null when that is not known. */
  contracts: { count: number; share: number | null } | null
}

/** What it holds, as a map: shares by sector, or by country when few have a sector; bonds by kind. */
export type FundMap = { list: FundList; ariaLabel: string; itemName: string; groups: readonly TreemapGroup[] }

export type FundOverview = {
  /** The first chapter: its return, and the readings it is studied by. */
  study: StudyView | null
  /** What the return counts: "with payouts". */
  context?: string
}

/** The blocks of an overview that a fund has only when their figures are held. */
export type FundOverviewMore = {
  moves: ByCurrency<readonly MoveGrouping[]>
  /** The periods `moves` explains, under the names the ranges of the study have. */
  periods: readonly { key: string; label: string }[]
  similar: { measures: readonly DotMeasure[]; own: DotItem; others: readonly DotItem[]; shown: number }
}

/** Other funds by how closely they move with this one, and its own last 12 months. */
export type RelatedFunds = { connections: readonly Connection[]; lastYear: Connection['mini'] }

/** The largest holdings on past dates, by company, sector or country. */
export type DatedGrouping = { key: string; label: string; frames: readonly DatedFrame[] }

export type Concentration = {
  series: readonly InstrumentSeries[]
  /** The one share that says it: "31% of the fund in its largest 10". */
  lead: { share: number; unit: InstrumentUnit; words: string }
  /** As many equal companies would spread the weight as widely; null when not known. */
  actsLike: number | null
  count: number
}

export type PriceMeasure = { key: string; label: string; /** What the figure counts: "years of earnings". */ counts: string; series: InstrumentSeries; ranges: readonly SeriesRange[] }

/** Everything inside, for `MembersTable`. */
export type MembersList = {
  columns: readonly MemberColumn[]
  rows: readonly MemberRow[]
  /** All of them, listed here or not. */
  count: number
  /** Those not listed by sector, country or grade, so that a filter's total is the group's. */
  others: readonly MemberOthers[]
}

/** The largest holdings of a fund, and how to ask for the others (`/api/instruments/[id]/members`). */
export type FundTable = Omit<MembersList, 'others'> & {
  symbol: string
  /** Names the list, so that rows of a newer one are never put under it. */
  reference: string
  date: InstrumentDate
  /** All of them by the values the filters keep, from which those listed are taken off. */
  groups: readonly MemberOthers[]
  pages: number
}

/** What the route answers: one page of the same list. */
export type FundRows = { reference: string; page: number; rows: readonly MemberRow[] }

export type FundHoldings = { list: FundList; bonds: boolean; itemName: string; /** Who issued every bond, when it is one: their names then leave it out. */ issuer?: string; table: FundTable }

/** What it held on every date: the largest, or a bond fund's maturities in their place. */
export type FundThrough = {
  /** The day of the list, when only one is held. */
  only?: InstrumentDate
  past?: readonly DatedGrouping[]
  ladder?: { series: readonly ColumnSeries[]; frames: readonly { date: InstrumentDate; columns: readonly ColumnItem[] }[]; max: number }
  /** Null for a fund of few holdings: all of them are its largest. */
  concentration: Concentration | null
}

/** `data` is null when no other fund shares enough to be called close. */
export type FundOverlap = { data: OverlapData | null; /** How many were compared. */ compared: number; /** What counts as close, in percent. */ floor: number }

export type FundValuation = { measures: readonly PriceMeasure[]; covered: number; losing?: InstrumentSeries; losingRanges?: readonly SeriesRange[] }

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
  /** "Earns in" and "Based in"; `start` is the name followed when the page opens. */
  start: string
  paths: readonly { key: string; label: string; stages: readonly RiverStage[]; nodes: readonly RiverNode[]; flows: readonly RiverFlow[] }[]
  link: { weeks: readonly InstrumentDate[]; own: readonly number[]; ownAxis: ScatterAxis; windows: readonly { key: string; label: string; weeks: number }[]; factors: readonly Factor[] }
  /** By currency, then share class. */
  currency: Readonly<Record<string, readonly { key: string; label: string; series: readonly ColumnSeries[]; columns: readonly ColumnItem[] }[]>>
  traits: { strips: readonly TraitStrip[]; own: { key: string; name: string }; others: readonly { key: string; name: string }[] }
}

export type FundIncome = {
  /** What it paid in the last year, and that beside its price today. */
  lead: { share: number; year: number; ofPrice: number }
  currency: string
  /** Where the money came from in the last full year. A fund whose mix varies needs a chart in its place. */
  dividends: { share: number; year: number }
  /** Per share, and in percent of the year's average price. */
  yearly: readonly { key: string; label: string; unit: InstrumentUnit; series: readonly ColumnSeries[]; columns: readonly ColumnItem[]; lineLabel: string }[]
  /** One range for each first year. */
  capital: HistoryView
  next: { quarters: readonly PayoutQuarter[]; today: InstrumentDate }
}

/* ---------- An index ---------- */

export type IndexOverview = {
  identity: InstrumentIdentity
  /** The first chapter, drawn from the fund it is seen through while the index's own level may not be shown. */
  study: ByCurrency<StudyView>
  through: string
  moves: ByCurrency<{ stops: readonly SpanStop[]; periods: readonly SpanPeriod[]; groupings: readonly SpanGrouping[] }>
  /** The members by group, with their return over each period. */
  map: ByCurrency<{ date: InstrumentDate; /** What the returns count: "price, in euros". */ basis: string; groupings: readonly { key: string; label: string }[]; periods: readonly { key: string; label: string; strong: number }[]; /** By "grouping:period". */ groups: Readonly<Record<string, readonly TreemapGroup[]>> }>
  beside: { series: ByCurrency<readonly CompareSeries[]>; ranges: readonly { key: string; from: InstrumentDate }[]; shown: readonly string[] }
  due: { lanes: readonly EventLane[]; events: readonly LaneEvent[]; from: InstrumentDate; to: InstrumentDate; today: InstrumentDate }
  /** Other countries' share indexes. */
  connections: ByCurrency<readonly Connection[]>
  lastYear: ByCurrency<Connection['mini']>
}

export type IndexMembers = {
  /** Sectors, or where the members earn, on each date; and the ten largest then. */
  then: { groupings: readonly { key: string; label: string; parts: readonly StreamPart[]; points: readonly StreamPoint[] }[]; frames: readonly DatedFrame[] }
  concentration: Concentration & { beside: { key: string; label: string; series: readonly InstrumentSeries[] } }
  table: MembersList
  changes: { events: readonly MemberChange[]; from: InstrumentDate; to: InstrumentDate }
  /** One range for each year whose list is held. */
  unchanged: HistoryView
}

export type { SeriesPoint }
