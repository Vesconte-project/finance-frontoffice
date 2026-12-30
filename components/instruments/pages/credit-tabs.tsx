'use client'

import { useState } from 'react'
import Histogram from '@/components/charts/Histogram'
import Answered from '@/components/instruments/Answered'
import { ChoiceControl, ChoiceRow } from '@/components/instruments/Choice'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import MissingValue from '@/components/ui/MissingValue'
import { formatInstrumentDate, formatInstrumentValue } from '@/lib/instruments/format'
import { earlyWords } from '@/lib/instruments/indicator'
import type { BlockAt, MarketStudy, StudyAnswer } from '@/lib/instruments/markets'
import styles from './Market.module.css'

/** How many months company credit stood at each extra yield, and the share of them lower than the last one. */
export function MonthsBlock({ name, page, first, study }: BlockAt & { study: StudyAnswer }) {
  const title = 'Months by extra yield'
  return (
    <Answered answer={study} name={title} ticker={name} page={page} first={first} limit="instrument" minHeight="33rem">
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
