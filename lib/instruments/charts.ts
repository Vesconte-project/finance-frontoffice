import type { InstrumentDate, InstrumentUnit } from '@/lib/instruments/view'

/**
 * What the shared charts of parts and wholes are drawn from. As in `view.ts`, every figure
 * arrives: weights, totals, amounts since a date. The components only place them.
 */

/** `rest` gathers what is not listed. `unknown` is a part the source does not disclose: drawn and named, never dropped. */
export type PartKind = 'rest' | 'unknown'

/** One line of a chart, or one block of it, that can open a page. */
type Part = {
  key: string
  name: string
  href?: string
  kind?: PartKind
}

export type TreemapMember = Part & {
  /** Shorter name for a small tile: a ticker. */
  code?: string
  /** Share of the whole, in percent. Above zero. */
  weight: number
  /** Return over the chart's period, in percent; null when there is none. */
  change?: number | null
}

export type TreemapGroup = {
  key: string
  name: string
  href?: string
  /** Share of the whole, in percent: the members' weights together. */
  weight: number
  change?: number | null
  /** Largest first. */
  members: readonly TreemapMember[]
}

export type DatedRow = Part & {
  value: number
  /** `entered`: not in the list at the date before. `gone`: listed then, no longer today. */
  mark?: 'entered' | 'gone'
  /** What the mark means for this one: "bought 2015", "joined Mar 2021". */
  fate?: string
  /** Its value on the latest date, for a tick on the bar; null when it is no longer there. */
  latest?: number | null
}

/** The list as it was on one date, ranked. */
export type DatedFrame = {
  date: InstrumentDate
  rows: readonly DatedRow[]
  /** In the list at the date before, not at this one. `value` is the last one it had there. */
  left?: readonly (Part & { value: number; fate?: string })[]
}

export type SplitPart = {
  key: string
  name: string
  /** Signed, in the chart's unit. */
  value: number
  href?: string
  kind?: PartKind
}

/** What the parts add up to, as reported, not as summed here. */
export type SplitTotal = { name: string; value: number }

export type RiverStage = {
  key: string
  name: string
  /** A few words beside the heading: "estimate". */
  note?: string
}

export type RiverNode = Part & {
  stage: string
  value: number
}

/** One amount followed from the first stage to the last: a node key for each stage, in order. */
export type RiverFlow = { path: readonly string[]; value: number }

export type StreamPart = Part

export type StreamPoint = {
  date: InstrumentDate
  /** One share in percent per part, in the parts' order; null when that part has no value on the date. */
  shares: readonly (number | null)[]
}

/** One measure of a mirrored chart, on one side of the centre. */
export type MirrorSeries = { key: string; name: string; side: 'left' | 'right'; kind?: PartKind }

export type MirrorRow = {
  key: string
  name: string
  href?: string
  /** What the row rests on: "annual report, 2025". */
  basis?: string
  /** One size per series, in the series' order, zero or more; null when it is not known. */
  values: readonly (number | null)[]
  /** Why a value is null, in 1 to 3 words. */
  missing?: string
}

export type ViewChoice = { value: string; label: string }

/** The page-wide choices a page offers. One left out, or with a single option, is not drawn. */
export type ViewOptions = {
  /** Reader's currencies, by code. The first is the default. */
  currencies?: readonly ViewChoice[]
  /** What the page can be read beside. None is the default. */
  beside?: readonly ViewChoice[]
  /** Dates the page can be read as known on, newest first. Today is the default. */
  knownOn?: readonly InstrumentDate[]
}

/** The reader's choices, as the address carries them; null is the default. */
export type ViewState = { currency: string | null; beside: string | null; knownOn: InstrumentDate | null }

export type { InstrumentUnit }
