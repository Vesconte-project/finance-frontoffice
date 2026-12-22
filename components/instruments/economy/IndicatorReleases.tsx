'use client'

import { useState, type CSSProperties } from 'react'
import Columns from '@/components/charts/Columns'
import DateSlider from '@/components/charts/DateSlider'
import DotRows from '@/components/charts/DotRows'
import EventLanes from '@/components/charts/EventLanes'
import SeriesChart from '@/components/charts/SeriesChart'
import { ChoiceControl } from '@/components/instruments/Choice'
import InstrumentPage from '@/components/instruments/InstrumentPage'
import PanelPair from '@/components/instruments/PanelPair'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import styles from '@/components/instruments/economy/Blocks.module.css'
import ResearchChapter from '@/components/stocks/research/ResearchChapter'
import { FUNDAMENTALS_MEASURES } from '@/components/stocks/fundamentals/measures'
import { useViewValue } from '@/hooks/useViewValue'
import type { Choices, IndicatorReleases as Releases, ReleaseCalendar } from '@/lib/instruments/economy'
import { formatInstrumentDate, formatInstrumentValue, formatSignedInstrumentValue } from '@/lib/instruments/format'
import type { InstrumentSeries, InstrumentUnit } from '@/lib/instruments/view'
import type { ViewChoice } from '@/lib/view-params'

const PERCENT: InstrumentUnit = { kind: 'percent' }
const POINTS: InstrumentUnit = { kind: 'points', decimals: 1 }
const FINE_POINTS: InstrumentUnit = { kind: 'points', decimals: 2 }

/** The number's own history: what was expected, what came out and what became of it. */
export default function IndicatorReleases({ releases, lines, calendars, knownChoice }: {
  releases: Choices<Releases>
  /** The headline and the year ahead, by the same choice. */
  lines: Choices<InstrumentSeries>
  calendars: Choices<ReleaseCalendar>
  knownChoice: ViewChoice
}) {
  const known = useViewValue(knownChoice)
  const data = releases[known], line = lines[known], calendar = calendars[known]
  return (
    <InstrumentPage lead={<ReleaseList data={data} known={known} />}>
      <PanelPair wide="first">
        <Surprises data={data} />
        <Revisions data={data} />
      </PanelPair>
      <Known key={known} data={data} line={line} today={known === 'today'} />
      <ResearchChapter
        id="calendar"
        label="The year ahead"
        measure={FUNDAMENTALS_MEASURES.revenue}
        actions={<a className={styles.link} href={calendarFile(calendar)} download="us-inflation.ics">Save dates</a>}
      >
        <InstrumentPanel>
          <EventLanes
            ariaLabel="Release dates"
            lanes={calendar.lanes}
            events={calendar.events}
            from={calendar.from}
            to={calendar.to}
            today={calendar.today}
            spans={[{ key: '3 months', from: calendar.from, to: `${monthsLater(calendar.today, 3)}${calendar.today.slice(7)}` }, { key: '12 months', from: calendar.from, to: calendar.to }]}
          />
        </InstrumentPanel>
      </ResearchChapter>
    </InstrumentPage>
  )
}

const monthsLater = (day: string, count: number) => new Date(Date.UTC(Number(day.slice(0, 4)), Number(day.slice(5, 7)) - 1 + count, 1)).toISOString().slice(0, 7)

/** The page's own dates as whole days in a calendar file. */
function calendarFile({ lanes, events }: ReleaseCalendar): string {
  const lane = lanes[0]
  const lines = events.filter((event) => event.lane === lane.key).flatMap((event) => [
    'BEGIN:VEVENT', `UID:${event.key}@vesconte`, `DTSTAMP:${event.date.replaceAll('-', '')}T000000Z`, `DTSTART;VALUE=DATE:${event.date.replaceAll('-', '')}`, `SUMMARY:${lane.label}: ${event.title}`, 'END:VEVENT',
  ])
  return `data:text/calendar;charset=utf-8,${encodeURIComponent(['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Vesconte//Releases//EN', ...lines, 'END:VCALENDAR'].join('\r\n'))}`
}

function ReleaseList({ data, known }: { data: Releases; known: string }) {
  const [count, setCount] = useState<'12' | '24' | '120'>('12')
  const rows = data.releases.slice(0, Number(count))
  return (
    <InstrumentPanel
      title="Release by release"
      meta={known === 'today' ? 'Change over 12 months' : `As known on ${formatInstrumentDate(known)}`}
      actions={<ChoiceControl label="Releases" options={[{ key: '12', label: '12' }, { key: '24', label: '24' }, { key: '120', label: 'All' }]} value={count} onChange={setCount} />}
    >
      <DotRows
        ariaLabel="Release by release"
        unit={PERCENT}
        rowName="Month"
        endName="Difference"
        dense
        legend={[{ look: 'ring', label: 'Expected' }, { look: 'measureDot', label: 'First published' }, { look: 'tick', label: known === 'today' ? 'Today' : 'As known then' }]}
        rows={rows.map((record) => ({
          key: record.period,
          label: formatInstrumentDate(record.period),
          end: formatSignedInstrumentValue(record.surprise, POINTS),
          marks: [
            { key: 'now', label: known === 'today' ? 'Today' : 'As known then', value: record.now, look: 'tick' },
            { key: 'expected', label: 'Expected', value: record.expected, look: 'ring' },
            { key: 'first', label: 'First published', value: record.first, look: 'measureDot', note: formatInstrumentDate(record.releasedOn) },
          ],
        }))}
      />
    </InstrumentPanel>
  )
}

function Surprises({ data }: { data: Releases }) {
  const [count, setCount] = useState<'24' | '60' | '120'>('24')
  const shown = data.releases.slice(0, Number(count)).reverse()
  const counts = data.counts[count]
  const parts = [['Above', counts.above], ['As expected', counts.asExpected], ['Below', counts.below]] as const
  return (
    <InstrumentPanel
      title="Above or below"
      meta="First published less expected"
      measure={FUNDAMENTALS_MEASURES.dividends}
      actions={<ChoiceControl label="Range" options={[{ key: '24', label: '2Y' }, { key: '60', label: '5Y' }, { key: '120', label: '10Y' }]} value={count} onChange={setCount} />}
    >
      <div className={styles.split}>
        <span className={styles.splitBar} aria-hidden="true">{parts.map(([name, value], index) => <i key={name} data-part={index} style={{ '--share': value } as CSSProperties} />)}</span>
        <dl className={styles.figures}>
          {parts.map(([name, value], index) => <div key={name}><dt><i className={styles.dotOfPart} data-part={index} aria-hidden="true" />{name}</dt><dd>{value}</dd></div>)}
        </dl>
      </div>
      <Columns
        ariaLabel="First published less expected"
        unit={POINTS}
        signed
        series={['Less expected']}
        written="never"
        height="13rem"
        items={shown.map((record) => ({ key: record.period, label: formatInstrumentDate(record.period), values: [record.surprise], quiet: record.surprise < 0 }))}
      />
    </InstrumentPanel>
  )
}

function Revisions({ data }: { data: Releases }) {
  return (
    <InstrumentPanel title="How far it moves" meta="Since first published" measure={FUNDAMENTALS_MEASURES.dividends}>
      <DotRows
        ariaLabel="Revisions since first published"
        unit={FINE_POINTS}
        signed
        zero
        rowName="After"
        endName="Months counted"
        legend={[{ look: 'band', label: 'Two in three' }, { look: 'measureDot', label: 'Average size' }]}
        rows={data.revisions.filter((row) => row.count > 0).map((row) => ({
          key: String(row.months),
          label: row.months === 1 ? '1 month' : `${row.months} months`,
          span: { low: row.low, high: row.high, label: 'Two in three' },
          marks: [{ key: 'average', label: 'Average size', value: row.average, look: 'measureDot' }],
          end: String(row.count),
        }))}
      />
    </InstrumentPanel>
  )
}

/** The line redrawn as it stood after one release, over what it became. */
function Known({ data, line, today }: { data: Releases; line: InstrumentSeries; today: boolean }) {
  const [date, setDate] = useState(data.editions[Math.max(0, data.editions.length - 24)].date)
  const edition = data.editions.find((item) => item.date === date) ?? data.editions[data.editions.length - 1]
  const from = edition.points[0].date
  const last = edition.points[edition.points.length - 1]
  const until = `${Number(last.date.slice(0, 4)) + 1}${last.date.slice(4)}`
  const newest = data.releases[0].period
  const now = line.points.filter((point) => point.date >= from && point.date <= until && point.date <= newest)
  return (
    <ResearchChapter id="known" label="What was known then" measure={FUNDAMENTALS_MEASURES.revenue}>
      <InstrumentPanel>
        <SeriesChart
          ariaLabel={`As published on ${formatInstrumentDate(edition.date)}`}
          headline="none"
          unit={PERCENT}
          fill="none"
          series={[{ key: 'then', label: `As published ${formatInstrumentDate(edition.date)}`, points: edition.points }, { key: 'now', label: today ? 'Today' : 'As known then', points: now }]}
        />
        <DateSlider label="As published on" dates={data.editions.map((item) => item.date)} date={edition.date} onChange={setDate} />
        <dl className={styles.figures}>
          <div><dt>{formatInstrumentDate(last.date)}, published then</dt><dd>{formatInstrumentValue(last.value, PERCENT)}</dd></div>
          <div><dt>The same month {today ? 'today' : 'as known then'}</dt><dd>{formatInstrumentValue(now.find((point) => point.date === last.date)?.value ?? last.value, PERCENT)}</dd></div>
        </dl>
      </InstrumentPanel>
    </ResearchChapter>
  )
}
