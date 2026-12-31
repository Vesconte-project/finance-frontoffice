'use client'

import { useState } from 'react'
import Histogram from '@/components/charts/Histogram'
import SeriesChart from '@/components/charts/SeriesChart'
import Answered from '@/components/instruments/Answered'
import { ChoiceControl, ChoiceRow } from '@/components/instruments/Choice'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import Placed, { type PlacedAt } from '@/components/instruments/Placed'
import MissingValue from '@/components/ui/MissingValue'
import { breakdownNote, breakdownOf, EXPLAINED, NOT_EXPLAINED, type YieldBreakdown } from '@/lib/instruments/extra-yield'
import { formatInstrumentDate, formatInstrumentValue } from '@/lib/instruments/format'
import { earlyWords } from '@/lib/instruments/indicator'
import type { BlockAt, MarketStudy, StudyAnswer } from '@/lib/instruments/markets'
import styles from './Market.module.css'

const BREAKDOWN = 'Extra yield breakdown'
function Breakdown(parts: YieldBreakdown) {
  const { series, unit, ranges, gaps } = parts
  return (
    <InstrumentPanel title={BREAKDOWN} note={breakdownNote(parts)}>
      <SeriesChart ariaLabel="Extra yield in two parts" unit={unit} headline="level" fill="none" series={series} ranges={ranges} defaultRange={ranges.find(({ key }) => key === '10Y')?.key} gaps={gaps} />
    </InstrumentPanel>
  )
}
/** Figures that are nobody's, for the room they take: with every range, and an early estimate to say. */
const NOBODYS = [{ date: '2000-01', value: 1 }, { date: '2000-12', value: 1 }]
const ROOM: YieldBreakdown = {
  series: [{ key: 'explained', label: EXPLAINED, points: NOBODYS }, { key: 'rest', label: NOT_EXPLAINED, points: NOBODYS }], unit: { kind: 'points' }, gaps: [],
  ranges: ['6M', '1Y', '5Y', '10Y', 'All'].map((key) => ({ key, from: NOBODYS[0].date, changes: [] })), month: NOBODYS[1].date, early: NOBODYS[1].date,
}
/**
 * The part of the extra yield that expected defaults explain, and the part they do not. Its place waits while the backend has
 * no such parts, or sends its lines with months left out: they are then not the months of both.
 */
export const BreakdownBlock = (at: PlacedAt<MarketStudy>) => (
  <Placed {...at} title={BREAKDOWN} room={<Breakdown {...ROOM} />}>
    {(came) => { const parts = breakdownOf(came); return parts ? <Breakdown {...parts} /> : at.waiting }}
  </Placed>
)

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
