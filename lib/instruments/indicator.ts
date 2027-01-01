import { formatFullDay } from '../format-date'
import { formatInstrumentDate } from './format'
import type { StudyView } from './study'
import { RECOUNTED_ALONE, type OnlyRecounted } from './recounted'
import type { When } from '../when'
import type { InstrumentChange, InstrumentDate, InstrumentIdentity, InstrumentSeries, InstrumentUnit, SeriesGap, SeriesPoint } from './view'

/** What the page of an indicator is drawn from: its rate over time, and what each of its releases said. */

/** Who published the figures, in the words they ask for, and which of the page's figures come from each. */
export type IndicatorSources = readonly {
  words: string
  /** The day it says that it last changed its figures, where it says one. It is of none of them, nor the day they were read. */
  updatedOn?: InstrumentDate
  figures: readonly string[]
  /** Those of `figures` that are worked out from what it published. */
  ours: readonly string[]
  /** They are worked out from its price of each day. */
  ofDays?: true
}[]

export type IndicatorStudy = Partial<OnlyRecounted> & {
  name: string
  /** What its figures are, under its name. */
  line: string
  /** The rate's own name: "Inflation rate". */
  label: string
  value: InstrumentIdentity['value']
  change: InstrumentChange | null
  /** Null where every figure would be of two ways of counting: `recounted` says since when. */
  view: StudyView | null
  /** The first day it can be read on, and none before. */
  from: InstrumentDate | null
  sources: IndicatorSources
}

export type ReleaseFigure = { value: number; early: boolean }

/** One month: what came out first, and what it is now. A figure that is missing says why. */
export type ReleaseRow = {
  period: InstrumentDate
  /** The day of the first figure, or the one it was due. Null when nobody knows it. */
  date: InstrumentDate | null
  first: ReleaseFigure | { missing: string; detail?: string }
  now: ReleaseFigure | { missing: string; detail?: string }
  /** The day the full figures of a month that began with an early estimate came. */
  full: InstrumentDate | null
}

/** One country, or the `whole` they make up, in the month that is compared. */
export type IndicatorCountry = {
  key: string
  name: string
  href: string | null
  whole: boolean
  /** Its figures ended: it is beside no other, and has only its own last month. */
  stopped: boolean
  /** Null when no month is of all of them, and where it ended. */
  value: number | null
  /** That figure is an early estimate. */
  early: boolean
  change: InstrumentChange | null
  /** Its own newest month, which can be a later one. Null for one whose every figure would be of two ways of counting (`breaks`). */
  newest: { value: number; of: InstrumentDate; early: boolean } | null
  breaks?: InstrumentSeries['breaks']
  points: readonly SeriesPoint[]
  gaps: readonly SeriesGap[]
}
/** Why a country has no figure of a month, or no change since the one before it. */
export function lacksOf({ stopped, points, breaks = [], newest }: IndicatorCountry, month: InstrumentDate): string {
  const since = breaks.filter((date) => date <= month || !newest || date > newest.of).at(-1)
  return since && !points.some(({ date }) => date >= since && date < month) ? RECOUNTED_ALONE : stopped ? 'Ended' : 'Not published'
}
export type IndicatorCountries = { title: string; label: string; unit: InstrumentUnit; month: InstrumentDate | null; /** The month its changes are since; null where none has one. */ before: InstrumentDate | null; rows: readonly IndicatorCountry[]; sources: IndicatorSources }

export type NextRelease = {
  when: When
  period: InstrumentDate
  /** A figure of that month is out already: this brings its full ones. */
  again: boolean
}

export type IndicatorReleases = {
  name: string
  unit: InstrumentUnit
  /** `none` when the calendar has no later date; null when no calendar was held on that day. */
  next: NextRelease | 'none' | null
  /** Newest first. */
  rows: readonly ReleaseRow[]
  from: InstrumentDate | null
  /** The days that brought a figure. */
  brought: readonly InstrumentDate[]
  /** The instant at which this was read: what is left until the next one is counted from it as the page opens. */
  readAt: number
  sources: IndicatorSources
}

/** Half a year of releases fills a tab. Fewer are read whole on the overview. */
export const TAB_FROM = 6
/** How many the overview keeps once the others have their tab. */
export const LATEST = 3
export const TODAY = 'today'
/** What a first figure is until the full ones of its month come. */
export const EARLY = 'Early estimate'
/** The same in a sentence, under a block that shows the figure: "Inflation in Nov 2026 is an early estimate." */
export const earlyWords = (subject: string, month: InstrumentDate) => `${subject} in ${formatInstrumentDate(month)} is an early estimate.`

/**
 * The past days on which the page said something else than it does today, newest first. Each day that brought a
 * figure opens a state, and the last one is today's. Only days that both answers can be read on.
 */
export function pastDays(study: Pick<IndicatorStudy, 'from'>, releases: Pick<IndicatorReleases, 'from' | 'brought'>): InstrumentDate[] {
  if (!study.from || !releases.from) return []
  const from = study.from > releases.from ? study.from : releases.from
  return [...new Set([from, ...releases.brought.filter((day) => day > from)])].sort().slice(0, -1).reverse()
}

/** The line a source asks for, and the day it was last updated where it says one: beside its name, or after a line of more than one sentence. */
export function creditOf({ words, updatedOn }: Pick<IndicatorSources[number], 'words' | 'updatedOn'>): string {
  if (!updatedOn) return words
  const day = `pdated on ${formatFullDay(updatedOn)}`
  return /\. /.test(words) ? `${words} U${day}.` : words.replace(/\.?$/, `, u${day}$&`)
}
/** The sources of both answers, each once. */
export function sourcesOf(answers: readonly IndicatorSources[]): IndicatorSources {
  const found = new Map<string, IndicatorSources[number]>(), both = (one: readonly string[] = [], other: readonly string[]) => [...new Set([...one, ...other])]
  for (const one of answers.flat()) {
    const held = found.get(one.words), days = [held?.updatedOn, one.updatedOn].flatMap((day) => day ?? []).sort()
    found.set(one.words, { ...held, ...one, ...(days.length ? { updatedOn: days[days.length - 1] } : {}), figures: both(held?.figures, one.figures), ours: both(held?.ours, one.ours) })
  }
  return [...found.values()]
}

/** What each tab of an indicator is drawn from. */
export type MacroTab = {
  id: string
  name: string
  /** What its rate is called, or its own name until that is known. */
  label: string
  /** Its own address. */
  page: string
  /** The address the reader is at: the tab, and the day. */
  here: string
  /** The day of the address, and the past day that it is: null for today. */
  option: string
  on: string | null
}
