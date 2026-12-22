import type { ColumnItem } from './charts-rows'
import type { EventLane, ExpectedLine, HeatColumn, HeatRow, LaneEvent, OverlayLine, ScatterFit } from './charts-time'
import type { InstrumentChange, InstrumentDate, InstrumentFact, InstrumentSeries, RankedRow, SeriesPoint } from './view'

/**
 * The view models of an economic indicator's and a central bank's page: the proposal their
 * backend starts from. Every figure arrives, including those that depend on a choice of the
 * reader (`Choices`): a page picks a result, it never works one out.
 */

/** One result for each option of a control, by the option's key. */
export type Choices<T> = Readonly<Record<string, T>>

/** A range's first date and each line's change over it, by line key. */
export type LineRange = { key: string; from: InstrumentDate; changes: Choices<InstrumentChange> }

/* ---------- Indicator, Overview ---------- */

/** What a page says "as known on" one date. `today` is the plain page. */
export type IndicatorKnown = {
  /** Null for today. */
  knownOn: InstrumentDate | null
  /** The last month published by then. */
  until: InstrumentDate
  facts: readonly InstrumentFact[]
  /** The last ten years as they were published by then. Older months come from the page's long series. */
  recent: readonly SeriesPoint[]
  /** By form (`change`, `index`), shortest range first. */
  ranges: Choices<readonly LineRange[]>
  /** Where the middle half of all months since the first record lie. */
  usual: { low: number; high: number }
  next: NextRelease
}

export type NextRelease = {
  date: InstrumentDate
  period: InstrumentDate
  last: number
  /** The middle of the forecasts, and how many there are. */
  expected: number
  forecasts: { count: number; low: number; high: number; /** How many stand at each value. */ spread: readonly { value: number; count: number }[] }
  /** A daily estimate from data already out, with its date. */
  estimate: { value: number; date: InstrumentDate }
}

/** Yearly pace over the last 1, 3, 6 and 12 months, as of one month. */
export type PaceOfMonth = { month: InstrumentDate; pace: readonly { months: 1 | 3 | 6 | 12; value: number }[] }

/** What an amount of a year costs in each later year, and what the same hours of work pay. */
export type CostSince = { from: number; years: readonly { year: number; cost: number; pay: number }[] }

export type CountryReading = { key: string; name: string; href?: string; group: string; points: readonly SeriesPoint[] }

/** Another measure read next to this one, and when it usually turns. */
export type Companion = { key: string; name: string; href?: string; timing: string; points: readonly SeriesPoint[]; /** Null until there is a year to measure. */ change: InstrumentChange | null }

/** What the indicator has meant for one fund of shares, from the same releases and periods as Markets. */
export type IndicatorShares = {
  name: string
  href?: string
  /** The size of a middling move on a release day, up or down. */
  usualMove: number
  /** The typical move since the close before, by trading days after the release, for each side. */
  after: readonly { days: number; higher: number; lower: number }[]
  /** Typical return after inflation over the next 12 months, by the level it started from. */
  nextYear: { limits: { low: number; high: number }; levels: readonly { level: 'low' | 'middle' | 'high'; value: number; periods: number }[] }
  /** The last releases, newest first, with the fund's move that day. */
  recent: readonly { period: InstrumentDate; expected: number; first: number; move: number }[]
}

export type IndicatorOverview = {
  /** Change over 12 months and the index itself, since the first record. */
  lines: Record<'change' | 'index', { headline: InstrumentSeries; core: InstrumentSeries }>
  /** When the index stood at 100: "1982 to 1984 is 100". */
  indexBase: string
  target: { value: number; label: string }
  /** Lines the reader can add, in the same unit. */
  beside: Choices<InstrumentSeries>
  pace: readonly PaceOfMonth[]
  /** By start year. */
  cost: Choices<CostSince>
  countries: readonly CountryReading[]
  /** Months the comparison can be read on, newest first. */
  countryDates: readonly InstrumentDate[]
  companions: readonly Companion[]
}

/* ---------- Indicator, Releases ---------- */

export type ReleaseRecord = {
  /** The month measured. */
  period: InstrumentDate
  releasedOn: InstrumentDate
  expected: number
  first: number
  /** The same month as it stands on the page's date, after revisions. */
  now: number
  /** First published minus expected, in points. */
  surprise: number
}

export type ReleaseCounts = { above: number; asExpected: number; below: number }

export type IndicatorReleases = {
  /** Newest first. */
  releases: readonly ReleaseRecord[]
  /** By number of releases counted. */
  counts: Choices<ReleaseCounts>
  /** The line as it stood after each release: its last two years. */
  editions: readonly { date: InstrumentDate; points: readonly SeriesPoint[] }[]
  /** Average size of the change from the first figure, up or down, after 1, 2, 3 and 12 months. */
  revisions: readonly { months: number; average: number; count: number }[]
}

export type ReleaseCalendar = { lanes: readonly EventLane[]; events: readonly LaneEvent[]; from: InstrumentDate; today: InstrumentDate; to: InstrumentDate }

/* ---------- Indicator, Markets ---------- */

export type MovedAsset = { key: string; name: string; href?: string; /** Yields move in points, everything else in percent. */ unit: 'points' | 'percent' }

export type ReleaseReaction = {
  period: InstrumentDate
  /** Surprise in usual-size units: 1 is a middling surprise. */
  surprise: number
  /** From the close before to the close that day. */
  move: number
}

export type AfterRelease = { period: InstrumentDate; side: 'above' | 'below'; /** Move since the close before, one per trading day, 0 to 20. */ days: readonly number[] }

export type AssetReaction = {
  /** By years counted. */
  sameDay: Choices<{ dots: readonly ReleaseReaction[]; fit: ScatterFit }>
  after: readonly AfterRelease[]
  /** The middle path of each side. */
  middle: { above: readonly number[]; below: readonly number[] }
}

export type SectorReaction = { key: string; name: string; /** On each side of what was expected. */ releases: { above: number; below: number }; /** Null when either side has too few releases, the same limit as for companies. */ above: number | null; below: number | null }

export type IndicatorMarkets = {
  assets: Choices<AssetReaction>
  /** By trading days after the release: 1, 5, 20. */
  sectors: Choices<readonly SectorReaction[]>
  /** By sector and size: the names that moved most on each side of what was expected, from the largest rise to the largest fall. */
  companies: Choices<{ higher: readonly RankedRow[]; lower: readonly RankedRow[] }>
}

export type Mention = { key: string; company: string; href: string; filing: string; date: InstrumentDate; words: string }

export type IndicatorMentions = {
  years: readonly HeatColumn[]
  /** By phrase: share of a sector's companies that use it in the year's reports, in percent. */
  phrases: Choices<{ label: string; rows: readonly HeatRow[] }>
  /** By phrase, then by sector. */
  passages: Choices<Choices<readonly Mention[]>>
}

/** Return after inflation over the 12 months from an episode's start. */
export type ClimateEpisode = { from: InstrumentDate; to: InstrumentDate; value: number }
export type ClimateRow = { asset: string; level: 'low' | 'middle' | 'high'; episodes: readonly ClimateEpisode[]; middle: number }

/* ---------- Central bank ---------- */

export type MeetingOutcome = { key: string; label: string; move: string; now: number; before: number }

/** Counted from the month of the first move: the rate against the month before it, shares against that month. */
export type RateCycle = { rate: readonly OverlayLine[]; shares: readonly OverlayLine[] }

export type BankOverview = {
  /** `value` to `to` is the target range where the bank sets one. */
  rate: InstrumentSeries
  real: InstrumentSeries
  inflation: InstrumentSeries
  target: { value: number; label: string }
  others: Choices<InstrumentSeries>
  /** By form (`rate`, `real`). */
  ranges: Choices<readonly LineRange[]>
  meeting: { date: InstrumentDate; asOf: InstrumentDate; before: InstrumentDate; outcomes: readonly MeetingOutcome[] }
  months: readonly HeatColumn[]
  banks: readonly (HeatRow & { region: string })[]
  cycles: Record<'cuts' | 'rises', RateCycle>
}

export type PathSource = { key: string; label: string; editions: readonly ExpectedLine[] }

export type BankPath = {
  actual: { label: string; points: readonly SeriesPoint[] }
  /** The latest of each source, then the market's month by month for the last year. */
  market: ExpectedLine
  officials: ExpectedLine
  survey: ExpectedLine
  rangeLabel: string
  lastYear: readonly ExpectedLine[]
  /** Rate priced for each coming meeting at every close of the last year. */
  meetings: readonly { key: string; date: InstrumentDate; points: readonly SeriesPoint[]; change: InstrumentChange }[]
  past: readonly PathSource[]
  /** Average distance between a path and what followed, by time ahead: the market's, then the officials'. */
  misses: readonly ColumnItem[]
  /** Chance of each rate at the end of each quarter, in percent: rows from high to low. */
  outcomes: { quarters: readonly HeatColumn[]; rows: readonly HeatRow[] }
}
