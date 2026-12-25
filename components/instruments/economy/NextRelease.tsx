import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import { formatInstrumentDate, formatInstrumentValue } from '@/lib/instruments/format'
import type { NextRelease as Next } from '@/lib/instruments/indicator'
import type { InstrumentUnit } from '@/lib/instruments/view'
import styles from './Releases.module.css'

/** The next release: its day and hour where the agency is, the month it is of, and the last figure. Its date can be saved to a calendar. */
export default function NextRelease({ name, page, next, last, unit, past }: {
  name: string
  page: string
  /** `none`: the agency's calendar has no later date. */
  next: Next | 'none'
  last: { value: number; period: string; early: boolean } | null
  unit: InstrumentUnit
  /** The page is read on a past day: the date is not one to save. */
  past: boolean
}) {
  const figure = last ? <div><dt>Last figure</dt><dd>{formatInstrumentValue(last.value, unit)} <small>{formatInstrumentDate(last.period)}{last.early ? ', early estimate' : ''}</small></dd></div> : null
  if (next === 'none') return <InstrumentPanel title="Next release"><p className={styles.when}>No date yet</p>{figure ? <dl className={styles.facts}>{figure}</dl> : null}</InstrumentPanel>
  return (
    <InstrumentPanel title="Next release" actions={past ? undefined : <a className={styles.link} href={calendarFile(name, page, next)} download={`${page.split('/').at(-1)}.ics`}>Save date</a>}>
      <p className={styles.when}>
        <time dateTime={next.clock?.at ?? next.date}>{formatInstrumentDate(next.date)}</time>
        {next.clock ? <span>{next.clock.time}, {next.clock.place}</span> : null}
      </p>
      <dl className={styles.facts}>
        <div><dt>{next.again ? 'Full figures for' : 'Month'}</dt><dd>{formatInstrumentDate(next.period)}</dd></div>
        {figure}
      </dl>
    </InstrumentPanel>
  )
}

/** The date in a calendar file: its hour where one is known, else the whole day. */
function calendarFile(name: string, page: string, { date, period, again, clock }: Next): string {
  const compact = (text: string) => text.replaceAll(/[-:]|\.\d+/g, ''), stamp = `${compact(date)}T000000Z`
  return `data:text/calendar;charset=utf-8,${encodeURIComponent([
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Vesconte//Releases//EN', 'BEGIN:VEVENT', `UID:${page.split('/').at(-1)}-${date}@vesconte`, `DTSTAMP:${stamp}`,
    clock ? `DTSTART:${compact(clock.at)}` : `DTSTART;VALUE=DATE:${compact(date)}`,
    `SUMMARY:${`${name}: ${formatInstrumentDate(period)}${again ? ', full figures' : ''}`.replaceAll(/([\\;,])/g, '\\$1')}`, 'END:VEVENT', 'END:VCALENDAR',
  ].join('\r\n'))}`
}
