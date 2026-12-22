import type { InstrumentKind } from './kinds'

/**
 * What the shared frame of an instrument page is drawn from. These shapes are the
 * proposal the backend work starts from: every derived figure (a change, a place in a
 * range) is a field that arrives, never a calculation in a component.
 */

/** How a number is written. Changes of yields and rates of inflation are `points`, never `percent`. */
export type InstrumentUnit =
  | { kind: 'money'; currency: string }
  /** A large amount: $1.2T. */
  | { kind: 'money-compact'; currency: string }
  /** An exchange rate, four decimals, with the currency it is quoted in: 1.0690 USD. */
  | { kind: 'rate'; currency?: string }
  | { kind: 'percent' }
  /** Percentage points. */
  | { kind: 'points' }
  | { kind: 'index' }
  | { kind: 'count' }

/** A day (`2026-12-18`) or, for a monthly series, a month (`2026-11`). */
export type InstrumentDate = string

export type InstrumentChange = {
  value: number
  unit: 'percent' | 'points'
  /** The period it covers, as it reads after the number: "in 1 day", "in 5 years". */
  period: string
  /** `price` takes the up and down colours. Inflation, unemployment and yields are `neutral`. */
  tone: 'price' | 'neutral'
}

export type InstrumentValue = {
  /** Null when the source has none; `missing` then says why in 1–3 words. */
  value: number | null
  missing?: string
  unit: InstrumentUnit
  /** Read before the number: "1 EUR =", "10-year". */
  lead?: string
  /** What the date is: "Close", "Daily rate", "Month". */
  dateLabel: string
  date: InstrumentDate
  /** When the figure came out, for a statistic published later than the month it measures. */
  releasedOn?: InstrumentDate
}

export type InstrumentIdentity = {
  kind: InstrumentKind
  name: string
  /** ISO code, benchmark or ticker; null when the name is enough (a country, an indicator). */
  code: string | null
  /** One line: "Currency · euro area", "US$ per barrel · spot". */
  line: string
  /** Tab keys this one leaves out, because they would have nothing to say. */
  without?: readonly string[]
  /** Null for an instrument with no main value (a country). */
  value: InstrumentValue | null
  change: InstrumentChange | null
}

export type InstrumentRange = {
  low: number
  high: number
  /** Where the value sits between them, 0 to 1, as sent. */
  position: number
  unit: InstrumentUnit
}

export type InstrumentFact = {
  key: string
  label: string
  value:
    | { number: number; unit: InstrumentUnit; /** Written with its sign; `price` also colours it. */ signed?: 'price' | 'neutral' }
    | { text: string }
    | { date: InstrumentDate }
    | { missing: string }
  /** The figure's own date or basis, in a few words: "Nov 2026", "of the price". */
  note?: string
  range?: InstrumentRange
}

export type SeriesPoint = { date: InstrumentDate; value: number }

/** A stretch with no values at the source. `from` and `to` are the missing dates, both included. */
export type SeriesGap = { from: InstrumentDate; to: InstrumentDate; /** "Not published" */ reason: string }

export type InstrumentSeries = {
  key: string
  /** The series' name in the legend and the reading. */
  label: string
  /** Oldest first. A date with no value is left out and named in the chart's `gaps`. */
  points: readonly SeriesPoint[]
}

export type SeriesRange = {
  /** "1Y", "5Y", "All". */
  key: string
  /** First date shown. */
  from: InstrumentDate
  /** The change over the range, one per series that has one. */
  changes: readonly (InstrumentChange & { series: string })[]
}

export type RankedRow = {
  key: string
  name: string
  href?: string
  value: number | null
  missing?: string
  /** What the row rests on: "held by QAOIL, 8.2%". */
  basis?: string
  /** "Everything else": quieter, never a link. */
  rest?: boolean
}

export type Connection = {
  key: string
  kind: InstrumentKind
  name: string
  href: string
  /** Why it is here: "reports in EUR". A connection without one is not shown. */
  basis: string
  /** A short recent history, oldest first; null where the source has no value. */
  mini?: readonly (number | null)[]
}
