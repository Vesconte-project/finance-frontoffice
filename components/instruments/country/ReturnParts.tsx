'use client'

import DateSlider from '@/components/charts/DateSlider'
import SplitBar from '@/components/charts/SplitBar'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import type { ReturnWindow } from '@/lib/instruments/country'
import { formatInstrumentDate, formatInstrumentValue } from '@/lib/instruments/format'
import type { InstrumentDate } from '@/lib/instruments/view'
import styles from './Country.module.css'

/**
 * Which parts a return is made of between two dates the reader chooses, for a page whose main
 * chart is a `StudyChart`. The dates belong to the page: `onChange` asks for another answer.
 *
 * Usage: `<ReturnParts view={window} dates={dates} onChange={setDates} />`
 */
export default function ReturnParts({ view, dates, onChange }: { view: ReturnWindow; dates: readonly InstrumentDate[]; onChange: (from: InstrumentDate, to: InstrumentDate) => void }) {
  const beside = (date: InstrumentDate, by: number) => dates[dates.indexOf(date) + by]
  const money = (value: number) => formatInstrumentValue(value, { kind: 'money', currency: view.currency }).replace(/\.00$/, '')
  return (
    <InstrumentPanel meta={`${money(view.put)} became ${money(view.worth)} by ${formatInstrumentDate(view.to)}`}>
      <SplitBar ariaLabel={`${view.total.name} by source`} unit={{ kind: 'percent' }} parts={view.parts} total={view.total} />
      <div className={styles.dates}>
        <DateSlider dates={dates} date={view.from} notAfter={beside(view.to, -1)} label="Bought" onChange={(from) => onChange(from, view.to)} />
        <DateSlider dates={dates} date={view.to} notBefore={beside(view.from, 1)} label="Sold" onChange={(to) => onChange(view.from, to)} />
      </div>
    </InstrumentPanel>
  )
}
