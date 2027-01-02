'use client'

import Link from 'next/link'
import ShowAll from '@/components/instruments/ShowAll'
import EventNotes from '@/components/ui/EventNotes'
import MissingValue from '@/components/ui/MissingValue'
import type { EventRow } from '@/lib/instruments/events'
import { formatInstrumentDate } from '@/lib/instruments/format'
import { lateRows } from '@/lib/instruments/rows'
import { whenWords } from '@/lib/when'
import styles from './EventList.module.css'

/**
 * Dated events, a line for each: its day and hour, whose it is, and its figure. The one list of them on every page:
 * what changed, what is due, the changes of a rate, the meetings that decide them with their votes, the auctions of bonds
 * with their buyers, which open under a row.
 *
 * Usage: `<EventList label="Coming events" rows={comingOf(events)} first={5} />`
 */
export default function EventList({ label, rows, heads = ['Day', 'Event', 'Figure'], first = rows.length, wide = first, cut = false }: {
  /** What the list is, for a reader who does not see it. */
  label: string
  rows: readonly EventRow[]
  heads?: readonly [day: string, event: string, figure: string]
  /** How many it opens with, on a phone and on a wide screen. */
  first?: number
  wide?: number
  /** Older ones were not sent: the button for the rest does not promise them. */
  cut?: boolean
}) {
  // What is all still to come has no figure to give a column.
  const late = lateRows(rows.length, { first, wide }), figures = rows.some(({ figure }) => figure !== null)
  return (
    <ShowAll late={late} newest={cut}>
      <table className={styles.list} data-figures={figures || undefined}>
        <caption className="sr-only">{label}</caption>
        <thead><tr>{heads.slice(0, figures ? 3 : 2).map((head) => <th key={head} scope="col">{head}</th>)}</tr></thead>
        <tbody>
          {rows.map(({ key, date, kind, when, coming, name, href, note, figure, none, also, votes, more }, index) => {
            const words = whenWords(when, kind), { lead, day, rest, stamp } = words
            return <tr key={key} data-late={late[index]}>
              <th scope="row">{lead ? <>{lead} </> : null}<time dateTime={stamp}>{day}</time>{rest ? <small>{rest}</small> : null}</th>
              <td>{href ? <Link prefetch={false} href={href} className={styles.link} data-analytics-id="instrument_event">{name}</Link> : name}{note ? <small>{note}</small> : null}<EventNotes words={words} />{also?.map((line) => <small key={line}>{line}</small>)}
                {votes ? <small className={styles.votes}><span>{votes.tally}</span>{votes.against.map(({ who, wanted }) => <span key={who}><b>{who}</b> {wanted ? <q lang="en">{wanted}</q> : 'voted against'}</span>)}{votes.wait ? <span>{votes.wait}</span> : null}</small> : null}
                {more ? <details className={styles.more}><summary>{more.ask}<span className="sr-only">, {name}, {formatInstrumentDate(date)}</span></summary><small className={styles.votes}><span>{more.lead}</span>{more.lines.map((line) => <span key={line.key}><b>{line.figure}</b> {line.words}</span>)}</small></details> : null}
              </td>
              {figures ? <td>
                {!figure ? <span className="sr-only">{none ?? (coming ? 'To come' : 'Not known')}</span> : 'missing' in figure
                  ? <MissingValue variant="label" tip={figure.detail !== undefined} reason={figure.missing} detail={figure.detail} subject={`${name}, ${formatInstrumentDate(date)}`} />
                  : <><strong>{figure.text}</strong>{figure.small ? <small>{figure.small}</small> : null}</>}
              </td> : null}
            </tr>
          })}
        </tbody>
      </table>
    </ShowAll>
  )
}
