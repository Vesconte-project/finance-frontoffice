import type { InstrumentDate, InstrumentUnit, SeriesGap, SeriesPoint } from './view'

/**
 * What the charts of time, ranges and distributions are drawn from. As in `view.ts`, every
 * derived figure (a yearly return, a share, a length, a middle) arrives as a field; the
 * charts only place it.
 */

/* ---------- EntryExitGrid ---------- */

export type EntryExitCell = {
  /** Bought at the start of this year. */
  bought: number
  /** Sold at the end of this year, never before `bought`. */
  sold: number
  /** Return per year between the two, in percent; the return of the year itself on the diagonal. */
  value: number | null
  /** The whole return over the period, in percent. */
  total?: number
  /** Why there is no value, 1–3 words. */
  missing?: string
}

export type EntryExitData = {
  /** First and last year, every year between them drawn. */
  from: number
  to: number
  /** Last date counted when `to` is still running. */
  lastDate?: InstrumentDate
  cells: readonly EntryExitCell[]
}

/* ---------- HoldingRanges ---------- */

export type HoldingResult = { value: number; from: InstrumentDate; to: InstrumentDate }

export type HoldingRange = {
  key: string
  /** "5 years". */
  label: string
  worst: HoldingResult | null
  /** The middle result of all periods. */
  middle: number | null
  best: HoldingResult | null
  /** Share of the periods that ended below zero, in percent. */
  belowZero: number | null
  /** How many periods of this length the history holds. */
  periods: number
  /** Set when there are too few to say anything: "Only 3 periods". The bar is then not drawn. */
  tooFew?: string
}

/* ---------- CurveChart ---------- */

export type CurveTerm = {
  key: string
  /** Short, for the axis: "10Y", "Mar '27". */
  label: string
  /** In full, for the reading: "10 years". */
  name: string
  /** Distance from today on one true scale (years, months or days to maturity). */
  at: number
  /** Where its step ends, on the same scale, for a value that holds over a stretch. */
  to?: number
  /** Its values are estimates or projections: the lines come to them dashed. */
  open?: boolean
  /** Not of the same thing as those before it, in words: no line comes to it. */
  apart?: string
}

export type CurveLine = {
  key: string
  /** "Last close", "A year ago", "Germany". */
  label: string
  date: InstrumentDate
  /** By term key. A term with no value is `null`, and the line crosses it dashed. */
  values: Readonly<Record<string, number | null>>
}

/** A past date of the first line, for the slider. */
/** A line whose terms are themselves in time, as crop years are: it is of no one day. */
export type UndatedLine = Omit<CurveLine, 'date'> & { date?: undefined }
export type CurveSnapshot = Pick<CurveLine, 'date' | 'values'>

/* ---------- FallsChart and OverlayChart ---------- */

/** One case counted from its first day (a fall, a release, the start of a recession). */
export type OverlayLine = {
  key: string
  label: string
  /** Steps since the start (days or months) and the value there. `opens`: nothing is known just before it, so no line comes to it. */
  path: readonly { step: number; value: number; opens?: true }[]
  /** Still running: drawn as the subject. */
  current?: boolean
}

export type Fall = {
  key: string
  /** "2008", or the name of the episode. */
  label: string
  /** Lowest point, percent below the high before it (negative). */
  depth: number
  from: InstrumentDate
  low: InstrumentDate
  /** Date of the new high, or of half of it regained (`FallsData.back`); null while the fall goes on. */
  recovered: InstrumentDate | null
  /** The last month of the line, where the fall goes on and the line is not drawn or ends before it. */
  until?: InstrumentDate
  monthsDown: number
  /** From the low to that date; null while the fall goes on. */
  monthsBack: number | null
  /** Percent below the high today, while the fall goes on (negative); null once it is over. */
  now: number | null
  /** The price itself went under zero, which is how a fall can pass 100%. */
  belowZero?: true
  /** The same fall counted in months since its peak, for the overlay. Absent where only its ends are known. */
  path?: OverlayLine['path']
}

export type FallsData = {
  /** What ends a fall: the old high again, or half of what was lost, for a price that may never see its high again. */
  back?: 'high' | 'half'
  /** Percent below the last high, zero or less, oldest first. Empty where only the falls are known: they are then listed. */
  points: readonly SeriesPoint[]
  /** The first and the last month of the drawing, where the points do not reach both. */
  span?: readonly [from: InstrumentDate, to: InstrumentDate]
  /** Where the line has no value: it is broken there. */
  gaps?: readonly SeriesGap[]
  /** The deepest first, at most five drawn. */
  falls: readonly Fall[]
  /** A second line to compare with. */
  compare?: { label: string; points: readonly SeriesPoint[] }
}

/* ---------- ScatterPath ---------- */

export type ScatterAxis = {
  label: string
  unit: InstrumentUnit
  /** Written with its sign (a change). */
  signed?: boolean
  /** The middle of the group, or today's value, as sent and named. */
  middle?: { value: number; label: string }
}

export type ScatterItem = {
  key: string
  name: string
  /** Shorter name for the label beside the dot. */
  short?: string
  href?: string
  x: number | null
  y: number | null
  /** Why it has no place, 1–3 words. */
  missing?: string
  date?: InstrumentDate
  /** Named at rest: it stands far from the others. */
  standsOut?: boolean
  /** Drawn faint, by the rule written beside the chart: outside the reader's group, or moved too little to count. */
  faint?: boolean
  /** Meets the condition the legend names ("Inflation above 5%"). */
  filled?: boolean
  /** How large its dot is, 0 to 1, for a third measure (`sizeLabel` names it). */
  size?: number
  /** That measure itself, written when the dot is read; the chart's `sizeUnit` says in what. */
  sizeValue?: number
  /** What it is, under the figures: "Energy · Spain". */
  basis?: string
  /** Its past places, oldest first, ending before today's. */
  trail?: readonly { date: InstrumentDate; x: number; y: number }[]
}

/* ---------- ExpectedPath ---------- */

/**
 * A path has a `value`; a cone of outcomes may have only `ranges`, the widest first
 * ("95%", then "68%"), at most two.
 */
export type ExpectedPoint = {
  date: InstrumentDate
  value?: number
  ranges?: readonly { low: number; high: number }[]
  /** Each person's own number, for a source that publishes them: one small dot each. */
  each?: readonly number[]
}

export type ExpectedLine = {
  key: string
  /** "Market pricing", "Officials", "Consensus". */
  label: string
  /** When it was published. */
  asOf: InstrumentDate
  points: readonly ExpectedPoint[]
  /** The date of what happened that its first point comes right after, null when there is none: then nothing joins them. Without it a path starts where that line stood on the day it was published. */
  after?: InstrumentDate | null
}

export type ExpectedData = {
  /** `unknown`: dates on which it can have changed and nobody knows to what, oldest first. A stepped line holds until there, and stops until its next point. */
  actual: { label: string; points: readonly SeriesPoint[]; unknown?: readonly InstrumentDate[] }
  /** Current expectations, at most three. The first one's ranges are filled, the others' outlined. */
  expected: readonly ExpectedLine[]
  /** What each range covers, widest first: "95% of outcomes". */
  rangeLabels?: readonly string[]
  /** Earlier editions, oldest first: one is lit, the others stay faint behind what happened. */
  earlier?: readonly ExpectedLine[]
}

/* ---------- RangeColumns ---------- */

export type RangeColumn = {
  key: string
  /** Under the column, short. */
  label: string
  /** Where it is read, when `label` is not enough. */
  name?: string
  middle: number | null
  /** Most of the range, and all of it. */
  inner: { low: number; high: number } | null
  outer: { low: number; high: number } | null
  /** What came true of this column alone. */
  met?: number
  /** Of no date: after the others, behind a rule. */
  apart?: true
  note?: string
}

/* ---------- HeatStrip and SpreadColumns ---------- */

export type HeatMark = 'full' | 'low' | 'missed' | 'up' | 'flat' | 'down'

export type HeatScale =
  /** One hue, from `min` to `max`. */
  | { kind: 'amount'; unit: InstrumentUnit; min: number; max: number }
  /** Around zero, full strength at `full`. `price` takes the up and down colours. */
  | { kind: 'signed'; unit: InstrumentUnit; full: number; tone: 'price' | 'neutral' }
  /** Named states, told apart by shape. */
  | { kind: 'states'; states: readonly { key: string; label: string; mark: HeatMark }[] }

export type HeatCell = {
  value?: number
  state?: string
  /** For a state with a size (a rate move): 0 to 1, as sent. Full when absent. */
  strength?: number
  /** Why there is nothing, 1–3 words. A cell with neither value nor state must say it. */
  missing?: string
  /** One more fact for the reading: "0.42 USD a share". */
  note?: string
}

export type HeatColumn = {
  key: string
  /** For the axis: "Jan", "2019". */
  label: string
  /** In place of the label where a cell is narrower than it: "J". */
  short?: string
  /** For the reading; `label` when absent. */
  date?: InstrumentDate
}

export type HeatRow = {
  key: string
  label: string
  href?: string
  /** One per column; `null` where the row does not reach (a year still running). */
  cells: readonly (HeatCell & { date?: InstrumentDate } | null)[]
  /** A fact at the end of the row: its total, or the episode it belongs to. */
  end?: string
  /** The day of `end`, where it is older than the row's last column. */
  endOf?: InstrumentDate
  /** What the row's figures are, where its name says less. Said under the rows, while this one is among them. */
  note?: string
}

/** One day: the share of members in each band, in the order of `bands`, adding to 100. */
export type SpreadDay = { date: InstrumentDate; shares: readonly number[]; /** Share above the line, as sent. */ above: number }

/* ---------- EventLanes ---------- */

export type LaneEvent = {
  key: string
  lane: string
  /** A day; there are no hours on this line. */
  date: InstrumentDate
  title: string
  href?: string
  /** The few that matter most are drawn larger. */
  major?: boolean
  /** Already over on the day the page is read: drawn with the past ones. An earlier date always is. */
  out?: boolean
  /** "Expected 2.4%", "Before 2.6%". */
  facts?: readonly { label: string; value: string }[]
  source?: string
}

export type EventLane = { key: string; label: string }
