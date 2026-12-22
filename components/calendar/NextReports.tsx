import { CompanyRow } from '@/components/calendar/EventParts'
import { boardDays, boardEvent, type BoardEvent } from '@/lib/calendar-board'
import { getWholeCalendarRange } from '@/lib/calendar-events'
import { shiftDay, type CalendarEvent } from '@/lib/calendar-model'
import { getCalendarNames } from '@/lib/calendar-names'
import { formatWeekdayDay } from '@/lib/format-date'
import styles from './CalendarWeek.module.css'

/** The weeks read, nearest first. The second stretch is read only when the first is as quiet as the week shown. */
const AHEAD = [{ from: 1, weeks: 2 }, { from: 3, weeks: 3 }] as const
const LARGE = 1e11
const DAYS = 5

/**
 * Under a light week, the next dates on which large companies report, so the page still
 * answers what is coming. Nothing is drawn when the read fails or no size is known.
 */
export default async function NextReports({ week }: { week: string }) {
  const large: CalendarEvent[] = []
  for (const { from, weeks } of AHEAD) {
    const read = await getWholeCalendarRange({ start: shiftDay(week, from * 7), end: shiftDay(week, (from + weeks) * 7 - 1) }, 'earnings')
    // A stretch that failed or was cut would skip dates and name later ones as the next.
    if (!read.available || read.truncated) break
    large.push(...read.events.filter((event) => (event.marketCapUsd ?? 0) >= LARGE))
    if (new Set(large.map((event) => event.date)).size >= DAYS) break
  }
  const names = await getCalendarNames(large.flatMap((event) => event.symbol ? [event.symbol] : []))
  const days: Array<{ date: string; companies: BoardEvent[] }> = [1, 2, 3, 4, 5].map((ahead) => shiftDay(week, ahead * 7))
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
