import { formatInstrumentDate } from './format'
import type { InstrumentDate } from './view'
import type { CurrencyView, ViewChoice } from '../view-params'

/** "Compare": one other thing the page is read next to. None is, by default. */
export function besideChoice(options: ViewChoice['options']): ViewChoice {
  return { param: 'beside', label: 'Compare', options: [{ value: 'none', label: 'None' }, ...options] }
}

/** "As of": the page as it stood on a past date, before revisions. `dates` newest first. */
export function knownOnChoice(dates: readonly InstrumentDate[]): ViewChoice {
  return { param: 'known', label: 'As of', options: [{ value: 'today', label: 'Today' }, ...dates.map((date) => ({ value: date, label: formatInstrumentDate(date) }))] }
}

/** "Currency": the reader's, over a price traded in dollars. */
export function dollarChoice(codes: readonly string[], note = 'Traded price'): CurrencyView {
  return { param: 'currency', own: 'USD', note, codes }
}
