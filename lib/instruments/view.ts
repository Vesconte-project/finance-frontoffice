import type { PageView, PageViews, ViewParam } from '../view-params'
import type { InstrumentKind } from './kinds'
import type { Link } from './links'

/**
 * What the shared frame of an instrument page is drawn from. These shapes are the
 * proposal the backend work starts from: every derived figure (a change, a place in a
 * range) is a field that arrives, never a calculation in a component.
 */

/** How a number is written. Changes of yields and rates of inflation are `points`, never `percent`. */
/** `sent`: the points of a line come rounded to this many digits that count, and none past them is written. */
export type InstrumentUnit =
  /** The currency's own decimals, or as many as a low price needs. `cents`: the number is of hundredths of it, as grain is quoted: 445.75¢. */
  | { kind: 'money'; currency: string; decimals?: number; cents?: true; sent?: number }
  /** A large amount: $1.2T. */
  | { kind: 'money-compact'; currency: string }
  /** An exchange rate, four decimals, two from 50 up or as many as a low one needs, with the currency it is quoted in: 1.0690 USD. */
  | { kind: 'rate'; currency?: string; sent?: number }
  /** One decimal, or as many as the source publishes: two for a policy rate or a yield. */
  | { kind: 'percent'; decimals?: number; /** More decimals for a value that has them: a policy rate of 4.125%. */ most?: number; /** Part of a whole, where one too small to round to a figure is still there: "<0.1%". */ part?: true }
  /** Percentage points. Two decimals, or as many as the source publishes. */
  | { kind: 'points'; decimals?: number; most?: number; /** Published rounded, so that a zero can be a little more or a little less: "about 0 pts". */ about?: true }
  /** A plain number, with what it counts right after it where the name does not say: 417.3M, 2.9M/day. */
  | { kind: 'index'; decimals?: number; /** More decimals for a value that has them: 4.2 beside 45. */ most?: number; after?: string; sent?: number }
  | { kind: 'count'; /** Of a shortened one, 1.21M: one where nothing is said. */ decimals?: number }

/** A day (`2026-12-18`) or the period a figure is of: a month (`2026-11`), a quarter (`2026-Q2`), half a year (`2026-S1`), a year (`2025`). In one series all are alike, so they sort as text. */
export type InstrumentDate = string

/**
 * What a change of a price counts. A holder's return is never shown beside a price's without both being named;
 * a price turned into the reader's money says which: `price, in euros`. The price of a commodity is of its front
 * contract or the average of a month, and nobody who holds a contract earns its change. One of a single contract names its month: `Feb 2027 contract`.
 */
export type ChangeBasis = 'price' | `price, in ${string}` | 'with dividends' | 'without dividends' | `with dividends, in ${string}` | `without dividends, in ${string}` | 'with payouts' | 'with payouts as cash' | `with payouts, in ${string}` | 'with interest' | `${string} contract` | 'average of the month'

export type InstrumentChange = {
  value: number
  /** `number` for a ratio with no unit of its own: a price of 20.8 years of earnings, 2.3 more than before. */
  unit: 'percent' | 'points' | 'number'
  /** The period it covers, as it reads after the number: "in 1 day", "in 5 years". */
  period: string
  /** "since Apr 12, 2001", where it does not start when its period does, for a place that has the name of the period already. */
  late?: string
  /** `price` takes the up and down colours. Inflation, unemployment and yields are `neutral`. */
  tone: 'price' | 'neutral'
  /** For points: the decimals the source publishes, when not two (inflation has one). */
  decimals?: number
  /** Left out where nothing is ever paid (oil, a currency) and for a rate. */
  basis?: ChangeBasis
}

export type InstrumentValue = {
  /** Null when the source has none; `missing` then says why in 1–3 words. */
  value: number | null
  missing?: string
  /** The upper end, for a value that is a range as published: a policy rate of 3.25–3.50%. `value` is then the lower one. */
  to?: number
  unit: InstrumentUnit
  /** Read before the number: "1 EUR =", "10-year", "WTI". It names the choice the value follows. */
  lead?: string
  /** What the date is: "Close", "Daily rate", "Month". */
  dateLabel: string
  date: InstrumentDate
  /**
   * When the figure came out, for a statistic published later than the month it measures.
   * A phone's band leaves it out: give the overview a "Released" fact too.
   */
  releasedOn?: InstrumentDate
}

/**
 * What another instrument that follows this one did, for an instrument whose own level may not be
 * shown: changes only, with the name and the day they belong to.
 */
export type InstrumentThrough = { name: string; changes: readonly InstrumentChange[]; dateLabel: string; date: InstrumentDate }

/** A main value under some choices: `{ for: { currency: 'EUR', known: '2024-12-31' }, value, change }`. */
export type InstrumentView = { for: Partial<Record<ViewParam, string>> } & Pick<InstrumentIdentity, 'value' | 'change' | 'through'>

/** Whether the reader keeps a listing on the watchlist. `unavailable`: that could not be read. */
export type Saved = { signedIn: boolean; initialInWatchlist: boolean; unavailable?: boolean }

export type InstrumentIdentity = {
  kind: InstrumentKind
  name: string
  /** ISO code, benchmark or ticker; null when the name is enough (a country, an indicator). */
  code: string | null
  /** One line: "Currency · euro area", "US$ per barrel · spot". */
  line: string
  /** The end of that line, left out on a phone because the main panel's title says it: "change over 12 months". */
  lineEnd?: string
  /** Null for an instrument with no main value (a country). */
  value: InstrumentValue | null
  change: InstrumentChange | null
  /** In place of a value: the changes of one that follows it. */
  through?: InstrumentThrough
  /**
   * What the band says under the page-wide choices that alter it: the same figure in another
   * currency, on a past date, or both at once. The first one is `identity` itself.
   */
  views?: readonly InstrumentView[]
  /**
   * The choice, or the choices, whose figures come with the tab: the tab tells the band what they are (`BandSays`), and
   * the band has no value until it does. `value` and `change` are those of the default. `'tab'`: the tab
   * tells it with no choice to follow, when the figures came too late for the band.
   */
  follows?: PageView | PageViews | 'tab'
  /** The figures of the band, where the page does not wait for them: it keeps their place until they come. */
  soon?: Promise<Pick<InstrumentIdentity, 'value' | 'change'>>
  /** The default's figures came too late for the band: it keeps their place. Without it, no value means there is none. */
  late?: boolean
}

/** What the figures of one option read as in the band. */
export type BandFigures = Pick<InstrumentIdentity, 'line' | 'value' | 'change'>

export type InstrumentRange = {
  low: number
  high: number
  /** Where the value sits between them, 0 to 1, as sent. */
  position: number
  unit: InstrumentUnit
}

export type SeriesPoint = {
  date: InstrumentDate
  value: number
  /** Where it stands on a chart, when that is not the start of its date: a quarter read at its last month. */
  at?: InstrumentDate
  /** The upper end, when the source publishes a range for the date. */
  to?: number
  /** The day the figure came out, for one published after the period it measures. A page read as known on a date leaves out what came later. */
  releasedOn?: InstrumentDate
}

/** A stretch with no values at the source. `from` and `to` are the missing dates, both included. */
export type SeriesGap = {
  from: InstrumentDate
  to: InstrumentDate
  /** Where it ends beside other dates, when that is not the first day of `to`: the last month of a quarter. */
  until?: InstrumentDate
  /** "Not published" */
  reason: string
  /** The key of the one series it belongs to; without it, every line stops there. */
  series?: string
}

export type InstrumentSeries = {
  key: string
  /** The series' name in the legend and the reading. */
  label: string
  /** Oldest first. A date with no value is left out and named in the chart's `gaps`. */
  points: readonly SeriesPoint[]
  /** The first periods of another way of counting, oldest first (`recounted.ts`): the line stops before each and starts again on it. One can come after the last point. Left out when there is none. */
  breaks?: readonly InstrumentDate[]
  /** The first days at an exchange rate of another source, oldest first (`rate-sources.ts`): the line goes on over them. Left out when there is none. */
  rateBreaks?: readonly InstrumentDate[]
  /** `steps` for a rate that holds until the next decision, `dots` for figures reported apart from each other. A line by default. */
  draw?: 'line' | 'steps' | 'dots'
  /** How its own figures are written, when the source publishes fewer decimals than the line beside it. */
  unit?: InstrumentUnit
}

export type SeriesRange = {
  /** "1Y", "5Y", "All". */
  key: string
  /** First date shown. */
  from: InstrumentDate
  /** "since Apr 12, 2001", where the change does not start when the range's name says. */
  late?: string
  /** Its two ends have exchange rates of different sources (`rate-sources.ts`): the change says so, and so does a list of them. */
  acrossRates?: true
  /** The change over the range, one per series that has one. */
  changes: readonly (InstrumentChange & { series: string })[]
  /**
   * The lines as this range draws them, when they are compared from a common start: every one
   * begins at the same value (0%) on the range's first date. Same keys as the chart's `series`,
   * in the chart's `unit`. Left out, the chart draws `series` from `from`.
   */
  series?: readonly InstrumentSeries[]
  /** Equal distances are equal changes: for a stretch in which the values multiply. Every value is above zero. */
  log?: boolean
}

/** A shaded stretch between two of the chart's own lines, or between a low and a high of its own. */
export type SeriesArea = { label: string; /** Between two lines that cross: what the stretch means where the second is above the first. */ crossed?: string } & (
  | { between: readonly [upper: string, lower: string] }
  | { points: readonly { date: InstrumentDate; low: number; high: number }[]; /** Each date of the line has one of its own or none: nothing is drawn or read between two dates with one. */ exact?: true }
)

/** A named stretch of dates shaded behind the lines: a long fall. */
export type SeriesSpan = { from: InstrumentDate; to: InstrumentDate; label: string; /** `measure` for the second of two kinds. */ look?: 'ink' | 'measure' }

/** Something that happened on a date, named on the chart and read with that date. */
export type SeriesMark = { key: string; date: InstrumentDate; label: string; /** One line more. */ text?: string }

export type RankedRow = {
  key: string
  name: string
  href?: string
  value: number | null
  missing?: string
  /** The value in words, where it is less exact than the others of the list: "about 24%". */
  written?: string
  /** It can be chosen without a value too: a region on a map, whose line has earlier years. */
  selectable?: true
  /** What the row rests on: "held by QAOIL, 8.2%". */
  basis?: string
  /** What is said of the value, in a line of its own under the row: how far it could be off. */
  under?: string
  /** "Everything else": its value is written, with no bar, and does not set the scale. */
  rest?: boolean
  /** The value through time, oldest first, drawn beside the bar. */
  mini?: readonly (number | null)[]
  /** The shade its bar takes (`partShades`), where the list names the parts of a chart beside it. */
  shade?: string
  /** What it was at an earlier time, a mark across the bar: `beforeLabel` names the time. */
  before?: number
}

export type Connection = {
  key: string
  kind: InstrumentKind
  name: string
  /** The name where there is little room, on the orbit: "QAE", "Krone". */
  short?: string
  href?: string
  /** Why it is here: "reports in EUR". A connection without one is not shown. */
  basis: string
  /** A short recent history, oldest first; null where the source has no value. */
  mini?: readonly (number | null)[]
  /** What `mini` draws, first value to last: percent for a price, points for a rate. */
  change?: InstrumentChange
  /** How closely it moved with this instrument, with its range and its luck. `Related` draws only those that have it. */
  link?: Link
  /** Its sector on the orbit: a part of the world for a country, an industry for a company. */
  group?: string
}
