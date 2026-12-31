import { formatDayRange } from '../format-date'
import type { SplitPart, SplitTotal, TreemapGroup } from './charts'
import type { EventLane, LaneEvent } from './charts-time'
import { formatInstrumentDate } from './format'
import type { Connection, InstrumentDate, InstrumentSeries, InstrumentUnit, RankedRow, SeriesGap, SeriesPoint, SeriesRange } from './view'

/**
 * What a country's page and the Countries page are drawn from. As in `view.ts`, every figure
 * arrives as a field: returns, shares, places in a range and counts are never worked out in a
 * component. A reader's currency, the country beside and the date the page is known on are
 * part of what is asked for, so one view holds one answer.
 */

/* ---------- Overview ---------- */

/** What an amount became between two dates the reader chose, and why. */
export type ReturnWindow = {
  from: InstrumentDate
  to: InstrumentDate
  /** Lines from the amount put in on the first date, payouts reinvested. The reader's own money first. */
  series: readonly InstrumentSeries[]
  /** The whole change of each line over the window. */
  range: SeriesRange
  currency: string
  /** What was put in, and what the first line ended at, both in `currency`. */
  put: number
  worth: number
  /** Points a year, or for the whole of a window under a year; they add up to `total`. */
  parts: readonly SplitPart[]
  total: SplitTotal
}

/** One sector on both sides: the stock market and what the country produces. */
export type SectorPair = {
  key: string
  name: string
  /** Share of the stock market, in percent. */
  market: number
  /** Share of the country's output, in percent. */
  output: number
  /** Market less output, in points, as sent. */
  gap: number
}

/** A dated event drawn on a daily line. */
export type LineMark = {
  key: string
  date: InstrumentDate
  /** The day before it with a price, where that is not the day before: the change is from one to the other. */
  from?: InstrumentDate
  title: string
  /** The title says that there was nothing. */
  quiet?: true
  /** The figure it carries, already written: "2.00% to 1.75%". */
  figure?: string
  href?: string
  /** For a daily change: percent, coloured up and down. */
  change?: number
}

/** "Dec 4, 2026", or both days of a change that is of more than one: "Dec 4 – 7, 2026". */
export const markDate = ({ from, date }: Pick<LineMark, 'date' | 'from'>): string => (from && formatDayRange(from, date)) || formatInstrumentDate(date)

/** The one block that differs by country: what drives this market, named by whoever answers. */
export type CountryLead = {
  title: string
  /** Left out where the lines' own figures say it. */
  stat?: { label: string; value: number; unit: InstrumentUnit; signed?: 'price'; context: string }
  /** What the lines count, and in what money. */
  meta: string
  unit: InstrumentUnit
  headline: 'level' | 'return'
  series: readonly InstrumentSeries[]
  /** One period: the block says one thing, and has no control. */
  ranges: readonly SeriesRange[]
}

export type CountryOverview = {
  lead: CountryLead
  sectors: { byValue: readonly SectorPair[]; byProfit: readonly SectorPair[]; year: string }
  /** The market's last 90 days, and what changed in them. */
  recent: { points: readonly SeriesPoint[]; marks: readonly LineMark[]; unit: InstrumentUnit; name: string }
  connections: readonly Connection[]
  /** The market's own last 12 months as a small line, behind the ones of what it moves with. */
  lastYear: Connection['mini']
}

/* ---------- Companies ---------- */

/** Shares of one whole by part, in the order of the chart's parts; `money` is the whole in the reader's currency. */
export type SplitRow = {
  key: string
  name: string
  href?: string
  basis?: string
  /** Percent, adding to 100. */
  shares: readonly number[]
  money?: number
  /** Each part's own amount, in the order of `shares`. */
  amounts?: readonly number[]
  /** The whole market, set apart from the companies. */
  whole?: boolean
}

export type ListedCompany = {
  key: string
  name: string
  href?: string
  sector: string
  /** Where it is based, when that is not this country. */
  based?: string
  value: number
  /** Share of its sales made in this country, in percent. */
  salesHere: number | null
  /** Of the price, over 12 months, in percent; zero when it pays none. */
  dividendYield: number | null
  nextResults: InstrumentDate | null
}

export const COMPANY_SETS = ['based', 'listed', 'earns'] as const
export type CompanySet = (typeof COMPANY_SETS)[number]
export const COMPANY_SORTS = ['value', 'salesHere', 'dividendYield', 'nextResults'] as const
export type CompanySort = (typeof COMPANY_SORTS)[number]

/** One answer of the list: the rows this reader may see, and how many there are. */
export type CompanyList = {
  rows: readonly ListedCompany[]
  total: number
  sectors: readonly string[]
  /** The largest value in the set, so that bars keep one scale. */
  largest: number
}

/** `smaller`: the smallest sectors as one, two of them and up, for a map without room for their names. */
export type MarketFrame = { date: InstrumentDate; groups: readonly TreemapGroup[]; smaller: readonly TreemapGroup[] }

export type CountryCompanies = {
  /** Dates the market can be drawn on, oldest first. */
  dates: readonly InstrumentDate[]
  regions: readonly string[]
  /** The whole market first, then its largest companies by value. */
  earned: readonly SplitRow[]
  salesYear: string
  concentration: { series: readonly InstrumentSeries[]; ranges: readonly SeriesRange[] }
  owners: { parts: readonly string[]; rows: readonly SplitRow[]; date: InstrumentDate }
}

/* ---------- Calendar ---------- */

/** The typical daily change, close to close, on the day each release came out. */
export type ReleaseMoves = { rows: readonly RankedRow[]; ordinary: number }

export type PastRelease = {
  /** The day it came out. */
  date: InstrumentDate
  /** The period it measures. */
  period: InstrumentDate
  published: number
  /** The middle of published forecasts; null when there were none. */
  expected: number | null
  /** Change of the market at that day's close, in percent. */
  move: number
}
export type ReleaseHistory = { key: string; label: string; href?: string; unit: InstrumentUnit; items: readonly PastRelease[] }

export type BigDays = { points: readonly SeriesPoint[]; /** Where the line has no value. */ gaps?: readonly SeriesGap[]; up: readonly LineMark[]; down: readonly LineMark[] }

export type CountryCalendar = {
  today: InstrumentDate
  from: InstrumentDate
  to: InstrumentDate
  lanes: readonly EventLane[]
  events: readonly LaneEvent[]
  history: readonly ReleaseHistory[]
  market: { name: string; unit: InstrumentUnit; /** "in dollars", when the changes are the reader's and not the level's own. */ returnsIn: string | null }
}

/* ---------- Countries ---------- */

export const COUNTRY_SETS = ['Market', 'Economy', 'Rates', 'Debt', 'Sectors'] as const
export type CountrySet = (typeof COUNTRY_SETS)[number]

export type CountryMeasure = {
  key: string
  label: string
  /** Short, for a column's head. */
  short: string
  /** The same with the period most of its figures are of: "Inflation, Nov 2026". */
  head?: string
  set: CountrySet
  unit: InstrumentUnit
  /** `price` takes the up and down colours. */
  signed?: 'price' | 'neutral'
  date: InstrumentDate
}

export type CountryRow = {
  key: string
  name: string
  href?: string
  region?: string
  /** The period of a value that is not of the one in its column's head, by measure key. */
  dates?: Readonly<Record<string, InstrumentDate | undefined>>
  /** Latest value by measure key; null with its reason in `missing`. */
  values: Readonly<Record<string, number | null>>
  missing?: string
  /** The first periods of another way of counting, by measure key. */
  recounted?: Readonly<Record<string, readonly InstrumentDate[] | undefined>>
  /** One value a year, oldest first, by measure key. */
  history: Readonly<Record<string, readonly (number | null)[]>>
}

export type CountryBubble = {
  key: string
  name: string
  /** Three letters, for a small bubble. */
  code: string
  href?: string
  region: string
  longitude: number
  latitude: number
  /** By size key, then one a year. Null where it is not known: the smallest ball. */
  sizes: Readonly<Record<string, readonly (number | null)[]>>
  /** By colour key, then one a year. */
  shades: Readonly<Record<string, readonly (number | null)[]>>
  /** By colour key, "since Apr 12, 2001", where its change does not start when the colour's period does. */
  late?: Readonly<Record<string, string>>
  /** The colours that are a change with exchange rates of two sources. */
  acrossRates?: readonly string[]
  /** Why it has no colour, by colour key. */
  missing?: Readonly<Record<string, string | undefined>>
  /** What its colour is of: "DAX, with dividends". */
  says?: string
  /** Its colour does not count what the others' does (`MapView.marks`). */
  marked?: boolean
  /** The last day of its colour, where that is not the map's. */
  date?: InstrumentDate
}

/** One colour of the map: its steps by their upper ends, each with its words in the key. */
export type CountryShade = {
  key: string
  /** In the choice: "1Y". */
  label: string
  /** Beside its value: "Change in 1 year". */
  name: string
  /** Under the map: "Change in 1 year, in US dollars". */
  note: string
  unit: InstrumentUnit
  signed: boolean
  steps: readonly (readonly [to: number, step: string, label: string])[]
}
/** The step of a value: the first that it is below. */
export const stepOf = (steps: CountryShade['steps'], value: number | null): string => (value === null ? 'missing' : steps.find(([to]) => value < to)![1])
/** What the map of countries draws. One year has no slider. */
export type CountryMapView = {
  regions: readonly string[]
  years: readonly InstrumentDate[]
  bubbles: readonly CountryBubble[]
  /** What a bubble can be sized by: all countries together, one a year, and the largest of those years. */
  sizes: readonly { key: string; label: string; unit: InstrumentUnit; totals: readonly number[]; most: number }[]
  /** The first is shown first, unless the map is told another. */
  shades: readonly CountryShade[]
}

export type CountriesView = CountryMapView & {
  measures: readonly CountryMeasure[]
  /** The middle of all countries, by measure key. */
  middles: Readonly<Record<string, number>>
  rows: readonly CountryRow[]
}
