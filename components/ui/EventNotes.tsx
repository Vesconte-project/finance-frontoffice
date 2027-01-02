import type { WhenWords } from '@/lib/when'
import styles from './EventNotes.module.css'

/**
 * What stands under the moment of an event, on every page and in one look: the part of the session and the move, what happened
 * to its day, and the last day to deliver its report. Each only where the answer has it; every word is of `lib/when.ts`.
 *
 * Usage: `<EventNotes words={whenWords(when, 'results')} />`. A line that already says what happened to the day (`words.line` of
 * one that is off) is not said twice with `line`.
 */
export default function EventNotes({ words: { session, move, change, lastDay, line }, line: said = false }: { words: Pick<WhenWords, 'session' | 'move' | 'change' | 'lastDay' | 'line'>; /** The whole line stands above. */ line?: boolean }) {
  const changed = said && change === line ? null : change
  if (!session && !move && !changed && !lastDay) return null
  return (
    <span className={styles.notes} data-event-notes="">
      {session ? <span data-event-session="">{session}</span> : null}
      {move ? <span data-event-move="">{move.percent ? <><strong data-down={move.down || undefined}>{move.percent}</strong> </> : null}{move.span}</span> : null}
      {changed ? <span className={styles.changed} data-event-change="">{changed}</span> : null}
      {lastDay ? <span data-event-last-day="">{lastDay}</span> : null}
    </span>
  )
}

/** The same in two words beside a name, where a list never says when. */
export function EventSign({ sign }: { sign: WhenWords['sign'] }) {
  return sign ? <span className={styles.sign} data-event-sign="">{sign}</span> : null
}
