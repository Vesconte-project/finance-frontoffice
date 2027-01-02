'use client'

import DecisionChart from '@/components/charts/DecisionChart'
import EventList from '@/components/instruments/EventList'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import EventNotes from '@/components/ui/EventNotes'
import TimeLeft from '@/components/ui/TimeLeft'
import PanelPair from '@/components/instruments/PanelPair'
import { asOf, Block, Listed, Notes, type At } from '@/components/instruments/blocks/events'
import { formatWeekday } from '@/lib/format-date'
import { comingOf, hourNotes, notesOf, pastOf, type InstrumentEvents } from '@/lib/instruments/events'
import { formatInstrumentDate } from '@/lib/instruments/format'
import { bankCalled, decisionsOf, haveMeetings, nextMeeting } from '@/lib/instruments/meetings'
import { whenWords } from '@/lib/when'
import styles from './decisions.module.css'

/** What a central bank decided, and when it next decides. A bank whose meetings the answer does not have keeps the changes of its rate alone. */

/** Every change of the rate of a bank, with the meetings that decided them where there are any. */
export function BankDecisions(at: At) {
  return (
    <Block {...at} title="Rate changes" room={{ phone: '38rem', wide: '38rem' }}>
      {(events) => (haveMeetings(events) ? <Decided events={events} name={at.name} />
        : <InstrumentPanel title="Rate changes" meta={asOf(events)}><Listed own events={events} rows={pastOf(events)} name={at.name} none="The rate has not changed since its first day here." label={`Rate changes of ${at.name}`} heads={['In force since', 'Change', 'Rate']} first={8} wide={12} /></InstrumentPanel>)}
    </Block>
  )
}

function Decided({ events, name }: { events: InstrumentEvents; name: string }) {
  const drawn = decisionsOf(events), coming = comingOf(events), title = drawn?.votes ? 'Rate and votes' : 'Rate and meetings'
  const list = <InstrumentPanel title="Decisions" meta={drawn ? undefined : asOf(events)}><Listed own events={events} rows={pastOf(events)} name={name} none="No meeting has been held." label={`Decisions of ${name}`} heads={['Day', 'Decision', 'Rate']} first={6} wide={10} /></InstrumentPanel>
  return (
    <div className={styles.decided}>
      {drawn ? <InstrumentPanel title={title} meta={asOf(events)}><DecisionChart ariaLabel={`${title} of ${name}`} data={drawn} /></InstrumentPanel> : null}
      {coming.length ? <PanelPair wide="first">{list}<div><InstrumentPanel title="Coming meetings"><EventList label={`Coming meetings of ${name}`} rows={coming} first={4} wide={8} /><Notes of={hourNotes(coming)} /></InstrumentPanel></div></PanelPair> : list}
    </div>
  )
}

/** The day of the next one, and all that is known of it. `waiting` stands where the backend has no meetings of the bank. */
export function NextMeeting(at: At) {
  return (
    <Block {...at} title="Next meeting" room={{ phone: '8.125rem', wide: '16.25rem' }}>
      {(events) => (haveMeetings(events) ? <Next events={events} name={at.name} /> : at.waiting)}
    </Block>
  )
}

function Next({ events, name }: { events: InstrumentEvents; name: string }) {
  const next = nextMeeting(events), unknown = next ? [] : notesOf(events, [], { own: true }), said = next && whenWords(next.when, 'meeting')
  return (
    <div className={styles.short}><InstrumentPanel title="Next meeting" meta={asOf(events)}>
      {next && said ? (
        <div className={styles.next}>
          <p><time dateTime={said.stamp}><span>{formatWeekday(next.date, 'long')}</span> <strong>{said.day}</strong></time></p>
          {said.rest ? <p>{said.rest}</p> : null}
          {events.on ? null : <TimeLeft when={next.when} now={events.readAt} />}
          {next.startsOn && next.startsOn !== next.date ? <p>Starts on {formatInstrumentDate(next.startsOn)}.</p> : null}
          <EventNotes words={said} />
          {next.unscheduled ? <p>Called out of the calendar.</p> : null}
          {said.technical ? <p className={styles.technical}>{said.technical}</p> : null}
        </div>
      ) : <p className={styles.none}>{unknown.length ? unknown.join(' ') : `No coming meeting of ${bankCalled(name)} is published.`}</p>}
    </InstrumentPanel></div>
  )
}
