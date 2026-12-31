import { listed } from './format'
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
/** The same as a sentence, under a chart. */
export const ACROSS_RATES_ALONE = 'Exchange rates from two sources.'

/**
 * Of a table whose columns are periods, said once under it: "Some changes over 1M and 1Y have exchange rates from two sources." `changes`: of each
 * one that is there, its period and whether its two ends have such rates.
 */
export function acrossNote(changes: readonly { period: string; across: boolean }[]): string | null {
  const over = [...new Set(changes.flatMap(({ period, across }) => (across ? [period] : [])))]
  if (!over.length) return null
  return `${changes.every(({ period, across }) => across || !over.includes(period)) ? 'Changes' : 'Some changes'} over ${listed(over)} have exchange rates from two sources.`
}

/** The same of the rows of a table, by the names of its columns and in their order. A change that is missing counts as none. */
export const acrossRows = (periods: readonly string[], rows: readonly { changes: Readonly<Record<string, number | null>>; acrossRates?: readonly string[] }[]): string | null =>
  acrossNote(periods.flatMap((period) => rows.flatMap(({ changes, acrossRates }) => (changes[period] === null ? [] : [{ period, across: acrossRates?.includes(period) ?? false }]))))
