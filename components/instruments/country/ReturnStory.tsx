'use client'

import DateSlider from '@/components/charts/DateSlider'
import SeriesChart from '@/components/charts/SeriesChart'
import SplitBar from '@/components/charts/SplitBar'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import type { ReturnWindow } from '@/lib/instruments/country'
import { formatInstrumentDate, formatInstrumentValue } from '@/lib/instruments/format'
import type { InstrumentDate } from '@/lib/instruments/view'
import styles from './Country.module.css'

const COUNT = { kind: 'count' } as const
const PERCENT = { kind: 'percent' } as const

/**
 * What 10,000 put in a market became between two dates, beside another country, and which
 * parts the yearly return is made of. The two dates belong to the page that asks for the
 * answer: `onChange` asks for another one.
 *
 * Usage: `<ReturnStory view={window} dates={yearEnds} onChange={setDates} />`
 */
export default function ReturnStory({ view, dates, onChange }: {
  view: ReturnWindow
  dates: readonly InstrumentDate[]
  onChange: (from: InstrumentDate, to: InstrumentDate) => void
}) {
  const at = (date: InstrumentDate) => dates.indexOf(date)
  return (
    <InstrumentPanel title="10,000 invested" meta="Payouts reinvested">
      <SeriesChart ariaLabel="Value of 10,000 invested" headline="return" unit={COUNT} series={view.series} ranges={[view.range]} fill="none" height="clamp(14rem, 11rem + 9vw, 18rem)" />
      <div className={styles.dates}>
        <DateSlider dates={dates.slice(0, -1)} date={view.from} label="Bought" onChange={(from) => onChange(from, at(from) < at(view.to) ? view.to : dates[at(from) + 1])} />
        <DateSlider dates={dates.slice(1)} date={view.to} label="Sold" onChange={(to) => onChange(at(view.from) < at(to) ? view.from : dates[at(to) - 1], to)} />
      </div>
      <div className={styles.why}>
        <p className={styles.whyHead}>
          <strong>Where it came from</strong>
          <span>10,000 became {formatInstrumentValue(view.worth, COUNT)} by {formatInstrumentDate(view.to)}</span>
        </p>
        <SplitBar ariaLabel="Return a year by source" unit={PERCENT} parts={view.parts} total={view.total} />
      </div>
    </InstrumentPanel>
  )
}
