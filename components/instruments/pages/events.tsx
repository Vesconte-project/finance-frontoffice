'use client'

import { use, type CSSProperties, type ReactNode } from 'react'
import Answered from '@/components/instruments/Answered'
import EventList from '@/components/instruments/EventList'
import styles from '@/components/instruments/EventList.module.css'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import { useMonth } from '@/components/instruments/bonds/YieldBlocks'
import type { Answer } from '@/lib/instruments/answer'
import { auctionsIn, auctionsLeft, LIKE_A_MONTH, withAuctions } from '@/lib/instruments/auctions'
import { areBuilt, comingOf, noneIn, notesOf, nothingWords, pastOf, type EventRow, type InstrumentEvents } from '@/lib/instruments/events'
import { formatInstrumentDate } from '@/lib/instruments/format'
import type { YieldStudy } from '@/lib/instruments/rates'
import { stateCopy } from '@/lib/state-copy'

/** The lists of events of every kind of page, one for each place of `being-built.ts`. Those of a central bank's own page are in `decisions.tsx`. */

type Events = Promise<Answer<InstrumentEvents | null>>
export type At = {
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

type Room = { phone: string; wide: string } | { /** Rows like those that will come, which are laid out under them unseen and wrap as they will. */ like: ReactNode }
/** `room` is what a list on its way is given and keeps, whatever it turns out to be, so that an answer that comes late moves nothing: a height, or that of rows like its own. */
export function Block({ title, room, events, here = null, waiting, children, ...at }: At & { title: string; room: Room; children: (events: InstrumentEvents) => ReactNode }) {
  // One that says nothing, as the limit is said once for the tab, has no room either.
  const inRoom = (inside: ReactNode) => ('like' in room
    ? <div className={styles.room} data-kept={here ? undefined : 'like'}>{here ? null : <div className={styles.like} aria-hidden="true">{room.like}</div>}{inside}</div>
    : <div className={styles.room} style={{ '--room': room.wide, '--room-phone': room.phone } as CSSProperties} data-kept={!here || undefined}>{inside}</div>)
  return (
    <Answered answer={here ?? events} ticker={at.name} {...at} name={title} limit="instrument" minHeight="var(--notice)" around={inRoom}>
      {(came) => inRoom(areBuilt(came) ? children(came) : waiting)}
    </Answered>
  )
}

export const asOf = ({ on }: InstrumentEvents) => (on ? `As of ${formatInstrumentDate(on)}` : undefined)
export const Notes = ({ of }: { of: readonly string[] }) => (of.length ? <p className={styles.notes}>{of.join(' ')}</p> : null)
/** A list with its notes, or the one line that stands in its place. */
export function Listed({ events, rows, name, none, label, own, lacks = [], ...list }: { events: InstrumentEvents; /** What more is not among them, said under it. */ lacks?: readonly string[]; rows: readonly EventRow[]; name: string; none: string; label: string; own?: boolean } & Pick<Parameters<typeof EventList>[0], 'heads' | 'first' | 'wide'>) {
  return rows.length ? <><EventList label={label} rows={rows} cut={events.more} {...list} /><Notes of={[...lacks, ...notesOf(events, rows, { own })]} /></> : <p className={styles.none}>{[nothingWords(events, name, none), ...lacks].join(' ')}</p>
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
  return <Block {...at} title="Events, next four weeks" room={{ phone: '20.5rem', wide: '20rem' }}>{(events) => <InstrumentPanel meta={asOf(events)}><Listed own events={events} rows={comingOf(events)} name={at.name} none={events.of.some(({ kind, missing }) => kind === 'meeting' && missing === null) ? 'No report or meeting is due in the next four weeks.' : 'No report is due in the next four weeks.'} label="Events, next four weeks" /></InstrumentPanel>}</Block>
}

type Auctions = { /** The auctions of the bonds, asked for apart: here as the page was laid out, or on their way. */ auctions: Promise<Answer<InstrumentEvents | null>> | Answer<InstrumentEvents | null> }
/** Over the limit a new visit does not help before its time. */
const notHere = (came: Answer<unknown>) => { const { title, description } = stateCopy('instrument.auctions.failed'); return `${title}. ${came.state === 'limit' ? stateCopy(came.signedIn ? 'instrument.limit.plan' : 'instrument.limit.signed-out', { wait: came.wait }).description : description}` }
/** A month with its auctions has three times the rows of one without: it opens with these. */
const OPENS = { first: 4 }
const LIKE = { like: <InstrumentPanel title="Events" meta="May 2026"><Listed {...OPENS} events={LIKE_A_MONTH} rows={LIKE_A_MONTH.rows} name="" none="" label="" /></InstrumentPanel> }
/** Those of the month that the chart beside them shows. The list waits for its auctions, never for long (`events-source.ts`), so that no row comes between two that are being read. */
export function MonthEvents({ study, auctions, here, ...at }: At & Auctions & { study: Promise<Answer<YieldStudy>> }) {
  const without = 'state' in auctions && !auctionsIn(auctions)
  // The list takes the height it has only when both answers were here as the page was laid out.
  return <Block {...at} here={'state' in auctions ? here : null} title="Events" room={without ? { phone: '30rem', wide: '28rem' } : LIKE}>{(events) => <OfMonth events={events} auctions={auctions} study={study} name={at.name} />}</Block>
}
function OfMonth({ events: others, auctions, study, name }: Auctions & { events: InstrumentEvents; study: Promise<Answer<YieldStudy>>; name: string }) {
  const sold = 'state' in auctions ? auctions : use(auctions), { events, lacks } = withAuctions(others, sold, notHere(sold))
  const came = use(study), months = came.state === 'ready' ? came.data.months : [], list = { events, name, ...(events.auctions.length ? OPENS : {}) }
  return months.length ? <Chosen {...list} lacks={lacks} months={months} /> : <InstrumentPanel title="Events" meta={asOf(events)}><Listed {...list} lacks={lacks} rows={pastOf(events).slice(0, RECENT)} none="Nothing has been." label="Events" /></InstrumentPanel>
}
function Chosen({ months, lacks, ...list }: Pick<Parameters<typeof Listed>[0], 'events' | 'name' | 'first'> & { lacks: readonly string[]; months: YieldStudy['months'] }) {
  const { month } = useMonth(months), { events } = list
  return <InstrumentPanel title="Events" meta={asOf(events) ?? month.label}><Listed {...list} lacks={[...auctionsLeft(events, month.key), ...lacks]} rows={events.rows.filter(({ date, decided }) => [date, ...(decided?.inForce ?? [])].some((one) => one.startsWith(month.key)))} none={noneIn(events, month)} label={`Events in ${month.label}`} /></InstrumentPanel>
}
