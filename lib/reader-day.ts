import { dayIn } from './format-date'

/**
 * The day on the reader's own calendar, for what the calendar of events calls `Today` and `This week`.
 *
 * Only the browser knows it. A script in the page marks that day before the first paint, so the mark neither
 * moves nor appears late: every element of a day names it in `data-date`, and one style rule sets `--today` on
 * those of the reader's (`components/calendar/ReaderToday.tsx`). What the mark looks like is in the style sheet.
 */

const ID = 'reader-day'
const rule = (day: string) => `[data-date="${day}"]{--today:;}`
const two = (value: number) => String(value).padStart(2, '0')

export const readerDay = (now = new Date()): string => `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`

export function markToday(day: string): void {
  const style = document.getElementById(ID) ?? document.head.appendChild(Object.assign(document.createElement('style'), { id: ID }))
  style.textContent = rule(day)
}

/** The same two in a script, which runs before any of our code has loaded. */
export const MARK_TODAY = `(function(){try{var n=new Date,t=function(v){return String(v).padStart(2,"0")},s=document.createElement("style");s.id=${JSON.stringify(ID)};`
  + `s.textContent=${JSON.stringify(rule('DAY'))}.replace("DAY",n.getFullYear()+"-"+t(n.getMonth()+1)+"-"+t(n.getDate()));document.head.appendChild(s)}catch(e){}})()`

/** What the server takes the reader's day to be, from the place that the request came from; without one, the day in UTC. */
export const guessedDay = (request: Pick<Headers, 'get'>, now = new Date()): string => dayIn(now, request.get('x-vercel-ip-timezone') ?? 'UTC') ?? now.toISOString().slice(0, 10)
