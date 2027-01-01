import type { SizeSource } from './held-funds'
import type { ColumnItem, ColumnSeries } from './charts-rows'
import type { DatedFrame, RiverFlow, RiverNode, RiverStage, StreamPart, StreamPoint, TreemapGroup } from './charts'
import type { CompareSeries, DotItem, DotMeasure, MemberChange, MemberColumn, MemberOthers, MemberRow, OverlapData, SpanGrouping, SpanPeriod, SpanStop } from './charts-funds'
import type { EventLane, LaneEvent } from './charts-time'
import type { IndicatorSources } from './indicator'
import type { Links } from './links'
import type { StudyView } from './study'
import type { Connection, InstrumentDate, InstrumentIdentity, InstrumentSeries, InstrumentUnit, SeriesPoint, SeriesRange } from './view'

/** The view models of a fund's page and of an index's, by tab. `fund-reader.ts` makes a fund's from the backend's answers. */

/** One view for each currency the reader can choose. */
export type ByCurrency<T> = Readonly<Record<string, T>>

/** One view of a long history: the lines of every range, for one currency and one basis. */
export type HistoryView = { series: readonly InstrumentSeries[]; ranges: readonly SeriesRange[] }

/** The fund an index is seen through: its list is the fund's, never the index's own. */
export type SeenThrough = {
  /** What it is called where its figures stand: its ticker. */
  code: string
  name: string | null
  /** Its page, when it has one. */
  href: string | null
}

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
  /** Contracts the list of holdings leaves out, when they matter, and how much of the fund they stand for: null while the filing does not size them all. */
  contracts: { count: number; share: number | null } | null
  /** On the page of an index: whose list it is. Every block then says so, with the day, where it is seen without opening anything. */
  through?: SeenThrough & {
    /** The day the list became public. */
    published: InstrumentDate | null
    /** What the filing does not call a share. In no figure of the page. */
    others: { count: number; share: number } | null
    /** Its filing calls no line a share, so nothing can be drawn: that is said, never that the fund held none. */
    unsaid?: true
  }
}

/** What it holds, as a map: shares by sector, or by country when few have a sector; bonds by kind, with a tile for each issuer when there are several. */
export type FundMap = {
  list: FundList; ariaLabel: string; itemName: string
  /** Sized by what the fund owns. */
  groups: readonly TreemapGroup[]
  /** They stand by the country the filing gives. */
  countries: boolean
  /** What it owes, in percent of the fund, when that matters: it has no area. */
  owed: number | null
  /** On a map of issuers, how many have no tile of their own. */
  smaller: number
}

/** A map that can be drawn now, and the one that takes its place when more of it is known. */
export type FundMapSoon = { map: FundMap; next: Promise<FundMap> | null }

export type FundOverview = {
  /** The first chapter: its return, and the readings it is studied by. */
  study: StudyView | null
  /** What the return counts: "with payouts". */
  context?: string
}

/** A fund by what it costs a year and its size. */
export type SizedFund = DotItem & {
  code: string
  /** Its cost is what is left after the manager waives a part. */
  waived: boolean
  /** The day of its size and whose figure it is, when its size is here. */
  sized: { date: InstrumentDate; source: SizeSource } | null
}

/** What the fund costs a year and its size, whichever is known, beside others. */
export type FundCost = {
  /** What the chapter is called: only what it has. */
  name: string
  /** The measures the fund itself has a figure for, and its size while it could not be read. */
  measures: readonly Omit<DotMeasure, 'from' | 'to'>[]
  own: SizedFund
  /** Every other one with a figure for one of them, by ticker. */
  others: readonly SizedFund[]
  /** Those of `others` that hold much the same, the most alike first. Often none. */
  alike: readonly string[]
  /** Its cost each time it changed, drawn as steps. Null when it is not known to have changed. */
  history: InstrumentSeries | null
}

/** Other funds: how closely they move with this one, beside its own last 12 months, and what they cost. */
export type RelatedFunds = { connections: readonly Connection[]; lastYear: Connection['mini']; /** Null when neither its cost nor its size is known. */ cost: FundCost | null; /** How many it was compared with: the wheel has the closest. */ held: number }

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
  /** The latest of the lists that can be drawn, on the page of an index. A later one can be in `unsaid`. */
  list?: FundList
  /** Days left out because their filing does not say which lines are shares. */
  unsaid?: readonly InstrumentDate[]
  past?: readonly DatedGrouping[]
  ladder?: { /** What falls due. */ title: string; series: readonly ColumnSeries[]; frames: readonly { date: InstrumentDate; columns: readonly ColumnItem[] }[]; max: number }
  /** Null for a fund of few holdings: all of them are its largest. */
  concentration: Concentration | null
}

/** Which shares are in one list and not in the one before it. */
export type ListChanges = {
  /** The newer of the two. */
  list: FundList
  /** Null when only one list is held. */
  from: InstrumentDate | null
  /** The one of the two whose filing does not say which lines are shares: then nothing can be compared. */
  unsaid?: InstrumentDate
  /** Each with its weight in the list that has it. */
  entered: readonly ListedShare[]
  gone: readonly ListedShare[]
}
export type ListedShare = { key: string; name: string; href?: string; weight: number }

/** `data` is null when no other fund shares enough to be called close. */
export type FundOverlap = { data: OverlapData | null; /** How many were compared. */ compared: number; /** What counts as close, in percent. */ floor: number }

/** Where each $100 in the fund goes: to its largest companies, their sectors and the countries of the filing; for bonds, to their kinds and countries. */
export type FundRiver = {
  list: FundList
  stages: readonly RiverStage[]
  nodes: readonly RiverNode[]
  flows: readonly RiverFlow[]
  /** The name followed when the page opens. */
  start: string
  /** How much of the fund has a sector, in percent, and whether that is enough to draw them. Null for bonds, which have none. */
  sectors: { share: number; drawn: boolean } | null
  owed: FundMap['owed']
}

/** What moves it, from prices. Each part is null when nothing of it is known. */
export type FundMoves = {
  /** `basis`: what the weekly moves count, "with payouts, in euros". */
  link: (Links & { basis: string; /** Who published what stands in for one of the others. `of`: the kind of what it published, where that is known. */ sources: readonly (IndicatorSources[number] & { of?: string })[] }) | null
  /** Its return by year and what the exchange rate added, by currency, the reader's first. */
  currency: { series: readonly ColumnSeries[]; /** The year still running, and the last day it counts. */ open: { year: number; to: InstrumentDate } | null; views: readonly { key: string; label: string; totalLabel: string; columns: readonly ColumnItem[] }[] } | null
}

export type FundIncome = {
  currency: string
  /** Where the figures end, when that is before the last price: the next day has a payout that is not confirmed yet. */
  until: InstrumentDate | null
  /** Null when no year of it is known. */
  yearly: {
    /** What it paid in the last whole year. */
    lead: { share: number; year: number } | null
    /** Per share, and per 100. */
    sizes: readonly { key: string; label: string; columns: readonly ColumnItem[] }[]
    series: readonly ColumnSeries[]
    /** The year still running, and the last day it counts. Null too when nothing of it is said. */
    open: { year: number; to: InstrumentDate } | null
    /** Years whose payouts could not be confirmed. */
    unsaid: readonly number[]
  } | null
  /** The value of one share, with and without what it paid. */
  capital: HistoryView | null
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

/** What each tab of a fund is drawn from: its ticker, its own address and the currency it trades in. */
export type FundTab = { code: string; page: string; traded: string | null; /** What it is: "ETF". */ line: string | null }
