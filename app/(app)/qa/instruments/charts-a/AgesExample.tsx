'use client'

import { useState } from 'react'
import DateSlider from '@/components/charts/DateSlider'
import MirrorBars from '@/components/charts/MirrorBars'
import { AGES } from '@/lib/qa/instruments/charts-a'

/** A mirrored chart moved by a date, as a country's population will use it. */
export default function AgesExample() {
  const [date, setDate] = useState('2025-07')
  const frame = AGES.frames.find((item) => item.date === date) ?? AGES.frames[0]
  return (
    <>
      <MirrorBars ariaLabel="Population by age" unit={{ kind: 'percent' }} series={AGES.series} rows={frame.rows} projected={frame.date > '2026'} max={AGES.max} />
      <DateSlider dates={AGES.frames.map((item) => item.date)} date={date} onChange={setDate} label="Population in" />
    </>
  )
}
