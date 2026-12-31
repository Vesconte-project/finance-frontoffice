'use client'

import { useState, type ReactNode } from 'react'
import Histogram from '@/components/charts/Histogram'
import SeriesChart from '@/components/charts/SeriesChart'
import Answered from '@/components/instruments/Answered'
import { ChoiceControl, ChoiceRow } from '@/components/instruments/Choice'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import MissingValue from '@/components/ui/MissingValue'
import { breakdownNote, breakdownOf } from '@/lib/instruments/extra-yield'
import { formatInstrumentDate, formatInstrumentValue } from '@/lib/instruments/format'
import { earlyWords } from '@/lib/instruments/indicator'
import type { BlockAt, MarketStudy, StudyAnswer } from '@/lib/instruments/markets'
import styles from './Market.module.css'

/** As high as it is at each width, with the most lines its words take; beside the months it is narrower, and higher. A panel that waits has its edges around the height it is given. */
const ROOM = 'clamp(34.5rem, 72vw - 10.5rem, 39rem)'
/**
 * The part of the extra yield that expected defaults explain, and the part they do not. Its place waits while the backend has
 * no such parts, or sends its lines with months left out: they are then not the months of both.
 */
export function BreakdownBlock({ name, page, first, study, here, waiting }: BlockAt & { study: StudyAnswer; /** The same, when it was here as the page was laid out. */ here: Awaited<StudyAnswer> | null; waiting: ReactNode }) {
  // One that comes later keeps the room it was given, whatever it turns out to be: nothing under it moves.
  const title = 'Extra yield breakdown', kept = (inside: ReactNode) => (here ? inside : <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', minHeight: ROOM }}>{inside}</div>)
  return (
    <Answered answer={here ?? study} name={title} ticker={name} page={page} first={first} limit="instrument" minHeight={`calc(${ROOM} - 3.75rem)`} around={kept}>
      {(came) => {
        const parts = breakdownOf(came)
        if (!parts) return kept(waiting)
        const { series, unit, ranges, gaps } = parts
        return kept(
          <InstrumentPanel title={title} note={breakdownNote(parts)}>
            <SeriesChart ariaLabel="Extra yield in two parts" unit={unit} headline="level" fill="none" series={series} ranges={ranges} defaultRange={ranges.find(({ key }) => key === '10Y')?.key} gaps={gaps} />
          </InstrumentPanel>,
        )
      }}
    </Answered>
  )
}

/** How many months company credit stood at each extra yield, and the share of them lower than the last one. */
export function MonthsBlock({ name, page, first, study }: BlockAt & { study: StudyAnswer }) {
  const title = 'Months by extra yield'
  return (
    <Answered answer={study} name={title} ticker={name} page={page} first={first} limit="instrument" minHeight="30.5rem">
      {({ levels }) => (levels ? <Months title={title} levels={levels} /> : <InstrumentPanel title={title}><MissingValue variant="label" subject={title} reason="Not published" /></InstrumentPanel>)}
    </Answered>
  )
}
function Months({ title, levels: { bins, value, date, early, unit } }: { title: string; levels: NonNullable<MarketStudy['levels']> }) {
  const [chosen, choose] = useState(bins[bins.length - 1].key), shown = bins.find(({ key }) => key === chosen) ?? bins[bins.length - 1], now = formatInstrumentDate(date)
  const over = shown.label.startsWith('Since') ? shown.label.toLowerCase() : `over ${shown.label}`
  return (
    <InstrumentPanel title={title} note={early && earlyWords('The extra yield', date)}>
      <ChoiceRow><ChoiceControl label="Range" options={bins.map(({ key }) => ({ key, label: key }))} value={shown.key} onChange={choose} analyticsId="credit_months_range" /></ChoiceRow>
      {shown.below === null ? null : <p className={styles.stat}><strong>{shown.below}%</strong> of months {over} were lower than {now}</p>}
      <Histogram ariaLabel={`Months ${over} by extra yield`} axisLabel="Extra yield, points" counted="months" unit={unit} bins={shown.bins} marker={{ value, label: `${now}, ${formatInstrumentValue(value, unit, true)}` }} side="below" height="14.5rem" />
    </InstrumentPanel>
  )
}
