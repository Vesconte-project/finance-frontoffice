import type { InstrumentKind } from './kinds'
import type { IndicatorSources } from './indicator'
import type { InstrumentDate, SeriesGap, SeriesPoint, SeriesRange } from './view'

/** Who holds which side of the futures of an instrument of any kind, once `positions-reader.ts` has read the backend's answer. */

export type Holder = {
  key: string
  /** "Hedge funds". */
  name: string
  /** Who that is, in a few words. */
  who: string
  /** Contracts held on a rise and on a fall. Those held on both at once, in two months of delivery, are in neither. */
  long: number
  short: number
  /** Long less short, in percent of all open contracts. */
  share: number
  /** What that did since the report of a week before, in contracts. Null where there is none. */
  week: { from: InstrumentDate; net: number } | null
  usual: { low: number; high: number } | null
  /** Where the share stands among the reports of the years it is compared with: "Higher than 97% of reports in 20 years". Null for a history too short to say. */
  standing: string | null
  points: readonly SeriesPoint[]
  gaps: readonly SeriesGap[]
  ranges: readonly SeriesRange[]
}

export type Positions = {
  /** Whose futures they are, as the backend names them. */
  title: string
  /** How many contracts are open. */
  open: number
  /** The day they were counted, and the day that became public. */
  date: InstrumentDate
  released: InstrumentDate | null
  /** How far back the usual ranges go: "20 years". Null when none has one. */
  years: string | null
  holders: readonly Holder[]
  sources: IndicatorSources
}

/** What a long position gains from, where the page is of something that can be read both ways. */
export function longWords(kind: InstrumentKind, id: string, name: string): string {
  if (id === 'currency:us-dollar') return 'Long gains when the dollar rises against six currencies, short when it falls.'
  if (kind === 'currency') return `Long gains when the ${name} rises against the US dollar, short when it falls.`
  if (kind === 'yields') return 'Long gains when bond prices rise, which is when yields fall. Short gains when yields rise.'
  return `Long gains when the ${kind === 'index' ? 'index' : 'price'} rises, short when it falls.`
}
