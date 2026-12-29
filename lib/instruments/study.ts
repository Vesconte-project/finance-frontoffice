import type { InstrumentDate, InstrumentSeries, InstrumentUnit, SeriesGap, SeriesMark, SeriesPoint, SeriesRange } from './view'

/**
 * What the first chapter of an instrument page is drawn from (`InstrumentHero`): the subject
 * over time, and the few readings it is studied by, each with its own history and its usual
 * range. Every usual range, place and change arrives as a field.
 */

/** One reading: a row beside the chart, and the lower pane when it is the chosen one. */
export type StudyMeasure = {
  key: string
  /** One or two words, on the row: "Valuation". */
  label: string
  /** What is counted, over the lower pane: "Price to expected profit". */
  name: string
  /** The same under a line that is not the price as traded, which this is still of. */
  asTraded?: string
  /** The other wording, where a choice changes `name`: the longer of the two sets the room, so that nothing moves. */
  room?: string
  href?: string
  /** The date of its last value, where that is not the subject's own. */
  of?: InstrumentDate
  unit: InstrumentUnit
  points: readonly SeriesPoint[]
  /** Dates without a value: the line stops there. */
  gaps?: readonly SeriesGap[]
  /** The first periods of another way of counting, as those of a line of `series`. */
  breaks?: InstrumentSeries['breaks']
  /** `steps` for a figure in force until the next one. */
  draw?: 'line' | 'steps'
  /** The usual range: one for all dates, or one for each. */
  usual?: { low: number; high: number } | { points: readonly { date: InstrumentDate; low: number; high: number }[] }
  /** Why its last value is less sure than it looks, read after its label: "which contract each day was of is not known". */
  doubt?: string
  /** Where today's value stands: its lowest and highest, and the usual range of today, which a short history has not. Left out where a new way of counting began within its years. */
  place?: { low: number; high: number; usual?: readonly [low: number, high: number] }
}

/** A range of the first chapter. */
export type StudyRange = SeriesRange & {
  /** What its figure counts, where that is not what those of the others do: "Feb 2027 contract, in US dollars a barrel". */
  context?: string
  /** What happened in it, in the place of the marks of the view, and what they are: "Contract changes". Of a range where they can be told apart; without one, what is known of them. */
  marks?: { label: string; marks: readonly SeriesMark[] }
}

export type StudyView = {
  /** One to three lines on one scale. The first is the subject. */
  series: readonly InstrumentSeries[]
  unit: InstrumentUnit
  /** Shortest first. */
  ranges: readonly StudyRange[]
  /** Dates without a value: the line stops there and the reading says why. One can come after the last value. */
  gaps?: readonly SeriesGap[]
  /** What happened, read with its day. */
  marks?: readonly SeriesMark[]
  /** What comes next for it: "Storage report". */
  next?: { label: string; date: InstrumentDate; href?: string; /** It was not known as the page was laid out: these words only keep its place. */ unknown?: true }
  /** The first is shown first. */
  measures: readonly StudyMeasure[]
  /** What the shaded range of every reading is: "Usual range, 20 years". Left out when none has one. */
  usualLabel?: string
}
