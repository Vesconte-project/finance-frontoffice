import type { InstrumentDate, InstrumentSeries, InstrumentUnit, SeriesMark, SeriesPoint, SeriesRange } from './view'

/**
 * What the main chart of an instrument page is drawn from (`StudyChart`): the subject over
 * time with its own facts on it, and one measure that explains it on the same dates. Every
 * high, low, fall and usual range arrives as a field.
 */

export type StudyRange = SeriesRange & {
  /** The highest and lowest day of the first line in the range. */
  high: SeriesPoint
  low: SeriesPoint
  /** Its deepest fall in the range, from the high before it to its lowest day; percent. */
  fall?: { from: InstrumentDate; low: InstrumentDate; depth: number } | null
}

/** Something still to come, drawn on its date to the right of the last day. */
export type StudyEvent = { key: string; date: InstrumentDate; label: string; /** "Expected 2.8%". */ facts?: readonly { label: string; value: string }[] }

/** One measure for the lower pane, on the same dates as the subject. */
export type StudyMeasure = {
  key: string
  /** One or two words, on the control: "Valuation". */
  label: string
  /** What is counted: "Price to expected profit". */
  name: string
  href?: string
  unit: InstrumentUnit
  points: readonly SeriesPoint[]
  /** `steps` for a figure in force until the next one. */
  draw?: 'line' | 'steps'
  /** The usual range: one for all dates, or one for each. */
  usual?: { label: string } & ({ low: number; high: number } | { points: readonly { date: InstrumentDate; low: number; high: number }[] })
}

export type StudyView = {
  /** One to three lines on one scale. The first is the subject. */
  series: readonly InstrumentSeries[]
  unit: InstrumentUnit
  /** Shortest first. */
  ranges: readonly StudyRange[]
  /** What happened, as dots on the line that are read one at a time. `label` names them all. */
  marks?: { label: string; items: readonly SeriesMark[] }
  /** Soonest first. */
  next: readonly StudyEvent[]
  /** The first is shown first. */
  measures: readonly StudyMeasure[]
}
