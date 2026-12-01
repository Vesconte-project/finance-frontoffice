import MissingValue from '@/components/ui/MissingValue'
import { formatFullDay } from '@/lib/format-date'
import type { PauseEvent } from '@/lib/listing-lifecycle'
import { MISSING_REASON } from '@/lib/missing-value'
import styles from './PausedListing.module.css'

const LABELS: Record<PauseEvent['key'], string> = {
  'first-session': 'First session',
  'last-session': 'Last session',
  paused: 'Paused',
  today: 'Today',
  review: 'Review by',
}

/**
 * The pause in four days, in the order they fall: the last session the history
 * holds, the day the figures were paused, today and the review date. A day still
 * ahead hangs from a dashed line. The review date is a review, never a return.
 * A listing not tracked any more shows its coverage instead: the first and the last
 * session, then today.
 */
export default function PauseTimeline({ events, label = 'Pause' }: { events: PauseEvent[]; label?: string }) {
  return (
    <ol className={styles.timeline} aria-label={label} data-pause-timeline="">
      {events.map((event) => (
        <li
          key={event.key}
          className={styles.event}
          data-event={event.key}
          data-ahead={event.ahead ? 'true' : undefined}
        >
          <span className={styles.mark} aria-hidden="true" />
          <span className={styles.eventLabel}>{LABELS[event.key]}</span>
          {event.day ? (
            <time className={styles.eventDay} dateTime={event.day}>{formatFullDay(event.day)}</time>
          ) : (
            <MissingValue reason={MISSING_REASON.notKnown} subject={LABELS[event.key]} variant="label" />
          )}
        </li>
      ))}
    </ol>
  )
}
