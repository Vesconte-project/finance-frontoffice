'use client'

import { useState } from 'react'
import SeriesChart from '@/components/charts/SeriesChart'
import SharedPlot from '@/components/charts/SharedPlot'
import { ChoiceControl, ChoiceRow } from '@/components/instruments/Choice'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import type { LinesView } from '@/lib/instruments/commodity'
import type { InstrumentDate, InstrumentUnit } from '@/lib/instruments/view'
import styles from './AlignedCharts.module.css'

export type Driver = { key: string; label: string; unit: string; view: LinesView }

/**
 * A price above what moves with it, on one time axis: one range control over both, and a date
 * read in one is read in the other. Two axes stay two charts, so neither line is stretched
 * to meet the other.
 *
 * Usage: `<AlignedCharts meta="WTI, US$" unit={usd} price={price} drivers={drivers} />`
 */
export default function AlignedCharts({ meta, unit, price, drivers }: {
  meta: string
  unit: InstrumentUnit
  price: LinesView
  /** On the same range keys as `price`. The first is shown first. */
  drivers: readonly Driver[]
}) {
  const [key, setKey] = useState(drivers[0].key)
  const [range, setRange] = useState(price.ranges[1]?.key ?? price.ranges[0].key)
  const [cursor, setCursor] = useState<InstrumentDate | null>(null)
  const driver = drivers.find((item) => item.key === key) ?? drivers[0]
  const shown = (view: LinesView) => view.ranges.filter((item) => item.key === range)
  return (
    <InstrumentPanel
      meta={meta}
      actions={<ChoiceControl label="Beside the price" options={drivers} value={key} onChange={setKey} analyticsId="instrument_driver" />}
    >
      <ChoiceRow>
        <ChoiceControl label="Range" options={price.ranges.map((item) => ({ key: item.key, label: item.key }))} value={range} onChange={(next) => { setRange(next); setCursor(null) }} analyticsId="instrument_chart_range" />
      </ChoiceRow>
      <SharedPlot><div className={styles.charts}>
        <SeriesChart ariaLabel="Price" headline="return" unit={unit} series={price.series} ranges={shown(price)} range={range} cursor={cursor} onCursor={setCursor} height="11rem" />
        <p className={styles.name}>{driver.unit}</p>
        <SeriesChart ariaLabel={driver.unit} headline="level" unit={{ kind: 'index' }} series={driver.view.series} ranges={shown(driver.view)} range={range} cursor={cursor} onCursor={setCursor} height="9rem" />
      </div></SharedPlot>
    </InstrumentPanel>
  )
}
