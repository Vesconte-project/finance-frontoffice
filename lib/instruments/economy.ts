import type { ColumnItem } from './charts-rows'
import type { ExpectedLine, HeatColumn, HeatRow, OverlayLine } from './charts-time'
import type { StudyView } from './study'
import type { Connection, InstrumentChange, InstrumentDate, SeriesPoint } from './view'

/**
 * The view models of a central bank's page: the proposal its
 * backend starts from. Every figure arrives, including those that depend on a choice of the
 * reader (`Choices`): a page picks a result, it never works one out.
 */

/** One result for each option of a control, by the option's key. */
export type Choices<T> = Readonly<Record<string, T>>

/* ---------- Central bank ---------- */

export type MeetingOutcome = { key: string; label: string; move: string; now: number; before: number }

/** Counted from the month of the first move: the rate against the month before it, shares against that month. */
export type RateCycle = { rate: readonly OverlayLine[]; shares: readonly OverlayLine[] }

export type BankOverview = {
  /** The rate, as the middle of the target range where the bank sets one. */
  study: StudyView
  /** Its own last 12 months, behind those of the banks around it. */
  lastYear: Connection['mini']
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
