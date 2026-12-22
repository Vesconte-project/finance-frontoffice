import { formatInstrumentDate } from './format'
import type { InstrumentDate } from './view'
import type { ViewChoice } from '../view-params'

/** "Beside": one other thing the page is read next to. Nothing is, by default. */
export function besideChoice(options: ViewChoice['options']): ViewChoice {
  return { param: 'beside', label: 'Beside', options: [{ value: 'none', label: 'Nothing' }, ...options] }
}

/** "As known on": the page as it stood on a past date, before revisions. `dates` newest first. */
export function knownOnChoice(dates: readonly InstrumentDate[]): ViewChoice {
  return { param: 'known', label: 'As known on', options: [{ value: 'today', label: 'Today' }, ...dates.map((date) => ({ value: date, label: formatInstrumentDate(date) }))] }
}
