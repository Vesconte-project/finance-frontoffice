import Link from 'next/link'
import { EventMark, KindMark, ReleaseMark } from '@/components/calendar/EventParts'
import { Miniature } from '@/components/calendar/Sky'
import { daysOf, type BoardEvent } from '@/lib/calendar-board'
import { calendarHref, humanDate, monthBounds, shiftDay, weekStart, type CalendarCategory, type CalendarFocusQuery } from '@/lib/calendar-model'
import { miniatures } from '@/lib/calendar-sky'
import { formatWeekday } from '@/lib/format-date'
import styles from './CalendarWeek.module.css'

const NAMES = 3

/** The dates of a month's grid, whole weeks from Monday. */
function gridDates(month: string): string[] {
  const { start, end } = monthBounds(month)
  const dates: string[] = []
  for (let date = weekStart(start); date <= end || dates.length % 7 !== 0; date = shiftDay(date, 1)) dates.push(date)
  return dates
}

/**
 * A month at a glance: each day its constellation, all on one scale, and on a wide screen its
 * first companies in the week's own order. A day opens in its week, where everything is listed.
 */
export default function MonthBoard({ month, today, category, focus, events, partial }: {
  month: string
  today: string
  category: CalendarCategory
  focus: CalendarFocusQuery
  events: BoardEvent[]
  /** Part of the month did not load, so a day without events may only look empty. */
  partial: boolean
}) {
  const all = daysOf(gridDates(month), events)
  const holds = (day: (typeof all)[number]) => day.companies.length + day.releases.length
  // The weekend has a column only in a month with something on it.
  const weekend = all.some((day, index) => index % 7 > 4 && holds(day) > 0)
  const days = weekend ? all : all.filter((_, index) => index % 7 < 5)
  const columns = weekend ? 7 : 5
  const skies = miniatures(days, 'large')

  return (
    <div className={styles.month} style={{ '--days': columns } as React.CSSProperties}>
      {days.slice(0, columns).map((day) => <span key={day.date} className={styles.monthWeekday} aria-hidden="true">{formatWeekday(day.date)}</span>)}
      {days.map((day, index) => {
        if (!day.date.startsWith(month)) return <span key={day.date} className={styles.monthDay} data-outside="" aria-hidden="true" />
        const count = holds(day)
        const first = [...day.companies, ...day.releases].slice(0, NAMES)
        return (
          <Link
            prefetch={false}
            key={day.date}
            href={calendarHref({ category, view: 'week', week: weekStart(day.date), day: day.date, focus })}
            className={styles.monthDay}
            data-today={day.date === today || undefined}
            aria-current={day.date === today ? 'date' : undefined}
            aria-label={`${humanDate(day.date, true)}${count || !partial ? `, ${count} ${count === 1 ? 'event' : 'events'}` : ''}`}
            data-analytics-id="calendar_month_day"
          >
            <time dateTime={day.date}>{Number(day.date.slice(8))}</time>
            {day.releases.length ? <ReleaseMark /> : null}
            <Miniature size="large" paths={skies[index]} />
            <span className={styles.monthNames}>
              {first.map((event) => <span key={event.id}>{event.symbol ? <EventMark event={event} /> : <KindMark kind="macro" />}<span className={styles.name}>{event.name}</span></span>)}
              {count > first.length ? <span className={styles.more}>{count - first.length} more</span> : null}
            </span>
          </Link>
        )
      })}
    </div>
  )
}
