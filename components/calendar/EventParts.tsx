import Link from 'next/link'
import { EventSign } from '@/components/ui/EventNotes'
import { tickerIsNumber, type BoardEvent } from '@/lib/calendar-board'
import { CALENDAR_SECTORS } from '@/lib/calendar-model'
import styles from './CalendarWeek.module.css'
import { companyHref } from '@/lib/instruments/href'

/** An event's type by shape: a full dot for results, a ring for a dividend, a square on its corner for a release or a meeting. */
export function KindMark({ kind, sector }: { kind: BoardEvent['kind']; sector?: BoardEvent['sector'] }) {
  return <i className={styles.dot} data-kind={kind} data-sector={sector ?? undefined} aria-hidden="true" />
}

/** A company the reader watches; outlined, like the ring, when the date is its dividend. */
export function StarMark({ hollow = false }: { hollow?: boolean }) {
  return (
    <svg className={styles.star} data-hollow={hollow || undefined} viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 2.6l2.9 6 6.5.9-4.7 4.6 1.1 6.5L12 17.5l-5.8 3.1 1.1-6.5L2.6 9.5l6.5-.9z" />
    </svg>
  )
}

/** The mark before a company: its sector's colour, as a star when the reader watches it. The same is said in words. */
export function EventMark({ event }: { event: BoardEvent }) {
  const said = [event.what, CALENDAR_SECTORS.find((item) => item.key === event.sector)?.label, event.own ? 'on your watchlist' : null].filter(Boolean).join(', ')
  return (
    <span className={styles.mark} data-sector={event.sector ?? undefined}>
      {event.own ? <StarMark hollow={event.kind === 'dividends'} /> : <KindMark kind={event.kind} sector={event.sector} />}
      <span className="sr-only">{said}: </span>
    </span>
  )
}

/** On a narrow screen, by the date of a day with a release: a release has no circle. The day's name counts it. */
export function ReleaseMark() {
  return <span className={styles.releaseMark}><KindMark kind="macro" /></span>
}

/** Releases and meetings by name, on a wide screen. They have no page of their own to go to: a press opens the one. */
export function Releases({ events, lit = null, onOpen }: { events: readonly BoardEvent[]; lit?: string | null; onOpen: (event: BoardEvent) => void }) {
  return events.length ? (
    <ul className={styles.releases}>
      {events.map((event) => (
        <li key={event.id}>
          <button type="button" className={styles.row} data-lit={event.id === lit || undefined} onClick={() => onOpen(event)} data-analytics-id="calendar_release">
            <EventMark event={event} /><span className={styles.name}>{event.name}</span><EventSign sign={event.sign} />
          </button>
        </li>
      ))}
    </ul>
  ) : null
}

/** A company on one line: what kind of date, who, the dividend if it has one, and its ticker. */
export function CompanyRow({ event, lit = false }: { event: BoardEvent; lit?: boolean }) {
  const symbol = event.symbol ?? ''
  const named = event.name !== symbol
  return (
    <Link prefetch={false} className={styles.row} href={companyHref(symbol, 'events')} data-lit={lit || undefined}>
      <EventMark event={event} />
      <span className={styles.name}>{event.name}</span>
      <EventSign sign={event.sign} />
      {event.amount ? <span className={styles.amount}>{event.amount}</span> : null}
      {event.eps ? <span className="sr-only">, {event.eps}</span> : null}
      {named && !tickerIsNumber(symbol) ? <span className={styles.ticker}>{symbol}</span> : null}
    </Link>
  )
}
