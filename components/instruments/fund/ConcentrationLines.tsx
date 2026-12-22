'use client'

import { useState } from 'react'
import SeriesChart from '@/components/charts/SeriesChart'
import { ChoiceControl, ChoiceRow } from '@/components/instruments/Choice'
import type { Concentration } from '@/lib/instruments/fund'
import type { InstrumentSeries } from '@/lib/instruments/view'

const SHARE = { kind: 'percent' } as const

/** How much of the weight the largest carry, through time; beside another market when there is one. */
export default function ConcentrationLines({ series, beside }: Pick<Concentration, 'series'> & { beside?: { key: string; label: string; series: readonly InstrumentSeries[] } }) {
  const [key, setKey] = useState('own')
  return (
    <>
      <SeriesChart key={key} ariaLabel="Weight of the largest" headline="level" unit={SHARE} series={key === 'own' || !beside ? series : beside.series} fill="none" height="17rem" />
      {beside ? <ChoiceRow><ChoiceControl options={[{ key: 'own', label: 'This index' }, { key: beside.key, label: `Beside the ${beside.label.toLowerCase()}` }]} value={key} onChange={setKey} label="Compare" analyticsId="index_concentration" /></ChoiceRow> : null}
    </>
  )
}
