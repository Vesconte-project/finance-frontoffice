import Link from 'next/link'
import { KIND_LABEL, tickerIsNumber, type BoardEvent } from '@/lib/calendar-board'
import styles from './CalendarWeek.module.css'

/** An event's type: a dot for a company's, a small square turned on its corner for a release. */
export function KindMark({ kind }: { kind: BoardEvent['kind'] }) {
  return <i className={styles.dot} data-kind={kind} aria-hidden="true" />
}

export function StarMark() {
  return (
    <svg className={styles.star} viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 2.6l2.9 6 6.5.9-4.7 4.6 1.1 6.5L12 17.5l-5.8 3.1 1.1-6.5L2.6 9.5l6.5-.9z" />
    </svg>
  )
}

/** The mark before a company: its type's colour, as a star when the reader watches it. */
export function EventMark({ event }: { event: BoardEvent }) {
  return (
    <span className={styles.mark} data-kind={event.kind}>
      {event.own ? <StarMark /> : <KindMark kind={event.kind} />}
      <span className="sr-only">{KIND_LABEL[event.kind]}: </span>
    </span>
  )
}

export function Releases({ events }: { events: readonly BoardEvent[] }) {
  return events.length ? (
    <ul className={styles.releases}>
      {events.map((event) => <li key={event.id}><KindMark kind="macro" /><span>{event.name}</span></li>)}
    </ul>
  ) : null
}

/** A company on one line: what kind of date, who, the dividend if it has one, and its ticker. */
export function CompanyRow({ event, lit = false }: { event: BoardEvent; lit?: boolean }) {
  const symbol = event.symbol ?? ''
  const named = event.name !== symbol
  return (
    <Link prefetch={false} className={styles.row} href={`/stocks/${encodeURIComponent(symbol)}/events`} data-lit={lit || undefined}>
      <EventMark event={event} />
      <span className={styles.name}>{event.name}</span>
      {event.amount ? <span className={styles.amount}>{event.amount}</span> : null}
      {named && !tickerIsNumber(symbol) ? <span className={styles.ticker}>{symbol}</span> : null}
    </Link>
  )
}
