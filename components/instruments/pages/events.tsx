'use client'

import { use, type CSSProperties, type ReactNode } from 'react'
import Answered from '@/components/instruments/Answered'
import EventList from '@/components/instruments/EventList'
import styles from '@/components/instruments/EventList.module.css'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import { useMonth } from '@/components/instruments/bonds/YieldBlocks'
import type { Answer } from '@/lib/instruments/answer'
import { areBuilt, comingOf, noneIn, notesOf, nothingWords, pastOf, type EventRow, type InstrumentEvents } from '@/lib/instruments/events'
import { formatInstrumentDate } from '@/lib/instruments/format'
import type { YieldStudy } from '@/lib/instruments/rates'

/** The lists of events of every kind of page, one for each place of `being-built.ts`. */

type Events = Promise<Answer<InstrumentEvents | null>>
type At = {
  name: string
  /** The address the reader is at. */
  page: string
  /** The tab's first answer, which says for all of them that a limit is reached. */
  first?: Promise<Answer<unknown>>
  events: Events
  /** The same, when it was here as the page was laid out: the list then takes the height it has. */
  here?: Answer<InstrumentEvents | null> | null
  /** The place that waits, drawn where the backend has none of it. */
  waiting: ReactNode
}

type Room = { phone: string; wide: string }
/** `room` is the height a list on its way is given and keeps, whatever it turns out to be, so that an answer that comes late moves nothing. */
function Block({ title, room, events, here = null, waiting, children, ...at }: At & { title: string; room: Room; children: (events: InstrumentEvents) => ReactNode }) {
  // One that says nothing, as the limit is said once for the tab, has no room either.
  const inRoom = (inside: ReactNode) => <div className={styles.room} style={{ '--room': room.wide, '--room-phone': room.phone } as CSSProperties} data-kept={!here || undefined}>{inside}</div>
  return (
    <Answered answer={here ?? events} ticker={at.name} {...at} name={title} limit="instrument" minHeight="var(--notice)" around={inRoom}>
      {(came) => inRoom(areBuilt(came) ? children(came) : waiting)}
    </Answered>
  )
}

const asOf = ({ on }: InstrumentEvents) => (on ? `As of ${formatInstrumentDate(on)}` : undefined)
const Notes = ({ of }: { of: readonly string[] }) => (of.length ? <p className={styles.notes}>{of.join(' ')}</p> : null)
/** A list with its notes, or the one line that stands in its place. */
function Listed({ events, rows, name, none, label, own, ...list }: { events: InstrumentEvents; rows: readonly EventRow[]; name: string; none: string; label: string; own?: boolean } & Pick<Parameters<typeof EventList>[0], 'heads' | 'first' | 'wide'>) {
  return rows.length ? <><EventList label={label} rows={rows} cut={events.more} {...list} /><Notes of={notesOf(events, rows, { own })} /></> : <p className={styles.none}>{nothingWords(events, name, none)}</p>
}

/** Everything of a country, what is due beside what has been. */
export function AllEvents(at: At) {
  return (
    <Block {...at} title="Events" room={{ phone: '78rem', wide: '48rem' }}>
      {(events) => {
        const sides = [{ title: 'Coming', rows: comingOf(events), cut: false }, { title: 'Past', rows: pastOf(events), cut: events.more }].filter(({ rows }) => rows.length)
        return (
          <InstrumentPanel title="Events" meta={asOf(events)}>
            {sides.length ? (
              <>
                <div className={styles.sides}>
                  <div data-both={sides.length > 1 || undefined}>
                    {sides.map(({ title, rows, cut }) => <section key={title} aria-label={`${title} events`}><h3>{title}</h3><EventList label={`${title} events`} rows={rows} first={5} wide={6} cut={cut} /></section>)}
                  </div>
                </div>
                <Notes of={notesOf(events, events.rows)} />
              </>
            ) : <p className={styles.none}>{nothingWords(events, at.name, 'Nothing is due and nothing has been.')}</p>}
          </InstrumentPanel>
        )
      }}
    </Block>
  )
}

const RECENT = 5
/** The newest that have been. */
export function RecentEvents(at: At) {
  return <Block {...at} title="Recent changes" room={{ phone: '39rem', wide: '33rem' }}>{(events) => <InstrumentPanel meta={asOf(events)}><Listed events={events} rows={pastOf(events).slice(0, RECENT)} name={at.name} none="Nothing has been." label="Recent changes" /></InstrumentPanel>}</Block>
}

/** What is due in the weeks that were asked for. */
export function DueEvents(at: At) {
  return <Block {...at} title="Events, next four weeks" room={{ phone: '20.5rem', wide: '20rem' }}>{(events) => <InstrumentPanel meta={asOf(events)}><Listed events={events} rows={comingOf(events)} name={at.name} none="No report is due in the next four weeks." label="Events, next four weeks" /></InstrumentPanel>}</Block>
}

/** Those of the month that the chart beside them shows. */
export function MonthEvents({ study, ...at }: At & { study: Promise<Answer<YieldStudy>> }) {
  return <Block {...at} title="Events" room={{ phone: '30rem', wide: '28rem' }}>{(events) => <OfMonth events={events} study={study} name={at.name} />}</Block>
}
function OfMonth({ events, study, name }: { events: InstrumentEvents; study: Promise<Answer<YieldStudy>>; name: string }) {
  const came = use(study), months = came.state === 'ready' ? came.data.months : []
  return months.length ? <Chosen events={events} months={months} name={name} /> : <InstrumentPanel title="Events" meta={asOf(events)}><Listed events={events} rows={pastOf(events).slice(0, RECENT)} name={name} none="Nothing has been." label="Events" /></InstrumentPanel>
}
function Chosen({ events, months, name }: { events: InstrumentEvents; months: YieldStudy['months']; name: string }) {
  const { month } = useMonth(months)
  return <InstrumentPanel title="Events" meta={asOf(events) ?? month.label}><Listed events={events} rows={events.rows.filter(({ date }) => date.startsWith(month.key))} name={name} none={noneIn(events, month)} label={`Events in ${month.label}`} /></InstrumentPanel>
}

/** Every change of the rate of a bank. */
export function RateChanges(at: At) {
  return (
    <Block {...at} title="Rate changes" room={{ phone: '38rem', wide: '38rem' }}>
      {(events) => <InstrumentPanel title="Rate changes" meta={asOf(events)}><Listed own events={events} rows={pastOf(events)} name={at.name} none="The rate has not changed since its first day here." label={`Rate changes of ${at.name}`} heads={['In force since', 'Change', 'Rate']} first={8} wide={12} /></InstrumentPanel>}
    </Block>
  )
}
