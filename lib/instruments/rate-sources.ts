import { sinceWords } from './recounted'
import type { InstrumentDate } from './view'

/**
 * Where a line read in another money goes on at an exchange rate of another source. It is no new way of counting (`recounted.ts`):
 * the line goes on over that day and every change is measured, and what goes over it says so. Every word about it is here; `series.ts`
 * says where it stands, and `components/charts/Recounted.tsx` marks it as it marks a new way of counting.
 */
export const OTHER_RATE = 'exchange rate from another source'
/** Of the first day, beside its figure, and in the place of a sentence. */
export const OTHER_RATE_ALONE = `${OTHER_RATE[0].toUpperCase()}${OTHER_RATE.slice(1)}`
/** "Exchange rate from another source since Dec 11, 2026." */
export const otherRateNote = (from: readonly InstrumentDate[]) => `${OTHER_RATE_ALONE} ${sinceWords(from)}.`

/** Said of a change whose two ends have such rates, after its period: "in 1 year, with exchange rates from two sources". */
export const ACROSS_RATES = 'with exchange rates from two sources'
/** The same as a sentence, under a chart of one period. */
export const ACROSS_RATES_ALONE = 'Exchange rates from two sources.'
