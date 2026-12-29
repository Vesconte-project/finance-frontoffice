import { formatInstrumentDate } from './format'
import type { InstrumentDate } from './view'

/**
 * Where a source begins to count a figure in another way. What is before that period and what is since are not of the same thing: no
 * line joins them, nothing is measured across it, and it is no gap, because the period has its figure. Every word about it is here;
 * the reader takes it from an answer with `breaksOf` (`contract.ts`), and `series.ts` says where a line stops for it.
 */
export const RECOUNTED = 'counted in another way'

const opening = (text: string) => `${text[0].toUpperCase()}${text.slice(1)}`
/** In the place of a figure that there is not, or beside the one of its first period. */
export const RECOUNTED_ALONE = opening(RECOUNTED)

/** Of the first period, beside its figure. `of` names the line, where it is not alone. */
export const recountedOf = (of?: string) => (of ? `${of}: ${RECOUNTED}` : RECOUNTED_ALONE)

/** An answer whose every figure would be of both ways: there is none to draw, and since when. */
export type OnlyRecounted = { recounted: readonly InstrumentDate[] }

/** So many periods are named, and of more the last one. */
const NAMED = 3
/** "since Jan 2020 and Mar 2024". A period that is no date, as a crop year, is written as it is. */
export function sinceWords(from: readonly InstrumentDate[], write: (period: string) => string = formatInstrumentDate): string {
  // A date has a comma of its own.
  const written = from.map(write), last = written[written.length - 1], before = written.slice(0, -1)
  return `since ${before.length >= NAMED ? `${last}, and ${before.length} times before` : before.length ? `${before.join(', ')} and ${last}` : last}`
}
/** "Counted in another way since Jan 2020.", or "Inflation: counted in another way since Jan 2020." */
export const recountedNote = (from: readonly InstrumentDate[], of?: string, write?: (period: string) => string) => `${recountedOf(of)} ${sinceWords(from, write)}.`
