'use client'

import { useState } from 'react'
import SeriesChart from '@/components/charts/SeriesChart'
import ShareCells from '@/components/charts/ShareCells'
import { ChoiceControl, ChoiceRow } from '@/components/instruments/Choice'
import styles from '@/components/instruments/Choice.module.css'
import { formatInstrumentValue } from '@/lib/instruments/format'
import type { Concentration } from '@/lib/instruments/fund'
import type { InstrumentSeries } from '@/lib/instruments/view'

const SHARE = { kind: 'percent', part: true } as const

/** The share the largest carry, as a hundred cells, and how it got there; beside another market when there is one. */
export default function ConcentrationLines({ series, lead, beside, ariaLabel = 'Weight of the largest' }: Pick<Concentration, 'series' | 'lead'> & { ariaLabel?: string; beside?: { key: string; label: string; series: readonly InstrumentSeries[] } }) {
  const [key, setKey] = useState('own')
  return (
    <div className={styles.root}>
      <ShareCells ariaLabel={`${formatInstrumentValue(lead.share, lead.unit)} ${lead.words}`} share={lead.share} />
      {series.length ? <SeriesChart key={key} ariaLabel={ariaLabel} headline="none" unit={SHARE} series={key === 'own' || !beside ? series : beside.series} fill="none" height="15rem" /> : null}
      {beside ? <ChoiceRow><ChoiceControl options={[{ key: 'own', label: 'This index' }, { key: beside.key, label: `Beside the ${beside.label.toLowerCase()}` }]} value={key} onChange={setKey} label="Compare" analyticsId="index_concentration" /></ChoiceRow> : null}
    </div>
  )
}
