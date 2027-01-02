import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import EventNotes from '@/components/ui/EventNotes'
import TimeLeft from '@/components/ui/TimeLeft'
import { formatInstrumentDate, formatInstrumentValue } from '@/lib/instruments/format'
import type { NextRelease as Next } from '@/lib/instruments/indicator'
import type { InstrumentUnit } from '@/lib/instruments/view'
import { whenWords } from '@/lib/when'
import styles from './Releases.module.css'

/** The next release: its moment, the month it is of, and the last figure. Its date can be saved to a calendar. */
export default function NextRelease({ name, page, next, last, unit, past, readAt }: {
  name: string
  page: string
  /** `none`: the agency's calendar has no later date. */
  next: Next | 'none'
  last: { value: number; period: string; early: boolean } | null
  unit: InstrumentUnit
  /** The page is read on a past day: the date is not one to save. */
  past: boolean
  /** The instant at which the server read it. */
  readAt: number
}) {
  const figure = last ? <div><dt>Last figure</dt><dd>{formatInstrumentValue(last.value, unit)} <small>{formatInstrumentDate(last.period)}{last.early ? ', early estimate' : ''}</small></dd></div> : null
  if (next === 'none') return <InstrumentPanel title="Next release"><p className={styles.when}>No date yet</p>{figure ? <dl className={styles.facts}>{figure}</dl> : null}</InstrumentPanel>
  const words = whenWords(next.when, 'release'), { lead, day, rest, stamp, technical } = words
  return (
    <InstrumentPanel title="Next release" actions={past || next.when.state !== 'to_come' ? undefined : <a className={styles.link} href={calendarFile(name, page, next, readAt)} download={`${page.split('/').at(-1)}.ics`}>Save date</a>}>
      <p className={styles.when}>
        {lead ? <span>{lead}</span> : null}
        <time dateTime={stamp}>{day}</time>
        {rest ? <span>{rest}</span> : null}
        {past ? null : <TimeLeft when={next.when} now={readAt} />}
      </p>
      <EventNotes words={words} />
      {technical ? <p className={styles.technical}>{technical}</p> : null}
      <dl className={styles.facts}>
        <div><dt>{next.again ? 'Full figures for' : 'Month'}</dt><dd>{formatInstrumentDate(next.period)}</dd></div>
        {figure}
      </dl>
    </InstrumentPanel>
  )
}

/**
 * The date in a calendar file: its hour where one is known, else the whole day. It is one entry for each release, by its month and not by its
 * day: a day that moved, saved again from a later reading, takes the place of the one before.
 */
function calendarFile(name: string, page: string, { when, period, again }: Next, readAt: number): string {
  const compact = (text: string) => text.replaceAll(/[-:]|\.\d+/g, ''), read = compact(when.knownOn ?? new Date(readAt).toISOString().slice(0, 10))
  return `data:text/calendar;charset=utf-8,${encodeURIComponent([
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Vesconte//Releases//EN', 'BEGIN:VEVENT', `UID:${page.split('/').at(-1)}-${period.slice(0, 7)}${again ? '-full' : ''}@vesconte`, `DTSTAMP:${read}T000000Z`, `SEQUENCE:${read}`,
    when.hour && when.at ? `DTSTART:${compact(when.at)}` : `DTSTART;VALUE=DATE:${compact(when.day)}`,
    `SUMMARY:${`${name}: ${formatInstrumentDate(period)}${again ? ', full figures' : ''}`.replaceAll(/([\\;,])/g, '\\$1')}`, 'END:VEVENT', 'END:VCALENDAR',
  ].join('\r\n'))}`
}
