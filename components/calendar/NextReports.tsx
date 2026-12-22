import { CompanyRow } from '@/components/calendar/EventParts'
import { boardDays, boardEvent, type BoardEvent } from '@/lib/calendar-board'
import { getWholeCalendarRange } from '@/lib/calendar-events'
import { shiftDay } from '@/lib/calendar-model'
import { getCalendarNames } from '@/lib/calendar-names'
import { formatWeekdayDay } from '@/lib/format-date'
import styles from './CalendarWeek.module.css'

const WEEKS_AHEAD = 5
const LARGE = 1e11
const DAYS = 5

/**
 * Under a light week, the next dates on which large companies report, so the page still
 * answers what is coming. Nothing is drawn when the read fails or no size is known.
 */
export default async function NextReports({ week }: { week: string }) {
  const range = { start: shiftDay(week, 7), end: shiftDay(week, 6 + WEEKS_AHEAD * 7) }
  const read = await getWholeCalendarRange(range, 'earnings')
  // A cut read would skip the nearest dates and name later ones as the next.
  if (!read.available || read.truncated) return null
  const large = read.events.filter((event) => (event.marketCapUsd ?? 0) >= LARGE)
  const names = await getCalendarNames(large.flatMap((event) => event.symbol ? [event.symbol] : []))
  const days: Array<{ date: string; companies: BoardEvent[] }> = Array.from({ length: WEEKS_AHEAD }, (_, index) => shiftDay(range.start, index * 7))
    .flatMap((monday) => boardDays(monday, large.map((event) => boardEvent(event, names, new Set()))))
    .filter((day) => day.companies.length > 0)
    .slice(0, DAYS)
  if (days.length === 0) return null
  return (
    <section className={styles.next} aria-labelledby="calendar-next">
      <h2 id="calendar-next">Next large reports</h2>
      <ol>
        {days.map((day) => (
          <li key={day.date}>
            <time dateTime={day.date}>{formatWeekdayDay(day.date)}</time>
            <ul>{day.companies.slice(0, 4).map((event) => <li key={event.id}><CompanyRow event={event} /></li>)}</ul>
          </li>
        ))}
      </ol>
    </section>
  )
}
