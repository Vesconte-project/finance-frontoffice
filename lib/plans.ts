/*
 * How far back each plan reads a company's statements, and how that is said. Pure: no request, no
 * session. The years themselves belong to `statement-period.ts`; what else a plan opens is read from
 * the backend for one account (`account/plan-model.ts`) and is not written here.
 */
import { STATEMENT_YEARS } from './account/facts'

/** `all` has no length: never write it as a number. */
export type Years = number | 'all'

/** The accounts by how far back they read: Visitor, Free, "Pro and Premium". */
export const PLAN_STOPS = STATEMENT_YEARS

/** "2 years", "All years". */
export function yearsText(years: Years): string {
  return years === 'all' ? 'All years' : `${years} ${years === 1 ? 'year' : 'years'}`
}

/** The drawing of the years, once, for a reader who does not see it. `whose` is "This account". */
export function describeYears(reach: Years | null, whose: string, measures: readonly string[]): string {
  const stops = PLAN_STOPS.map((stop) => `${stop.label}: ${yearsText(stop.years).toLowerCase()}`).join('. ')
  const mine = reach === null ? '' : ` ${whose}: ${yearsText(reach).toLowerCase()}.`
  return `Years of company statements, one line each for ${new Intl.ListFormat('en').format(measures.map((name) => name.toLowerCase()))}. ${stops}.${mine}`
}
