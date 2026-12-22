'use client'

import { useState } from 'react'
import DateSlider from '@/components/charts/DateSlider'
import Columns from '@/components/charts/Columns'
import styles from '@/components/instruments/Choice.module.css'
import type { FundHoldings } from '@/lib/instruments/fund'

/** When its bonds fall due, by year and grade, on any report's date. */
export default function BondLadder({ grades, frames, max }: NonNullable<FundHoldings['ladder']>) {
  const [date, setDate] = useState(frames.at(-1)!.date)
  const frame = frames.find((item) => item.date === date)!
  return (
    <div className={styles.root}>
      <DateSlider dates={frames.map((item) => item.date)} date={date} onChange={setDate} label="Held on" />
      <Columns ariaLabel="Weight by the year bonds fall due" unit={{ kind: 'percent' }} series={grades} ordered items={frame.columns} domain={[0, max]} totalLabel="Total" itemName="Due" height="clamp(15rem, 12rem + 8vw, 20rem)" />
    </div>
  )
}
