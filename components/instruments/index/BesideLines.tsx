'use client'

import { Suspense, useState } from 'react'
import CompareLines from '@/components/charts/CompareLines'
import FilterChip from '@/components/ui/FilterChip'
import { useReaderCurrency } from '@/components/instruments/ByCurrency'
import { ChoiceControl, ChoiceRow } from '@/components/instruments/Choice'
import styles from '@/components/instruments/Choice.module.css'
import type { IndexOverview } from '@/lib/instruments/fund'

const MOST = 5

/** The index beside others, all in the reader's currency and begun together. */
export default function BesideLines(props: IndexOverview['beside']) {
  return <Suspense fallback={null}><Lines {...props} /></Suspense>
}

function Lines({ series, ranges, shown }: IndexOverview['beside']) {
  const all = series[useReaderCurrency('USD', Object.keys(series))]
  const [range, setRange] = useState(ranges[1].key)
  const [keys, setKeys] = useState(shown)
  const [own, ...others] = all
  const toggle = (key: string) => setKeys((now) => {
    const beside = now.filter((item) => item !== own.key)
    // Past the most it can name, the one chosen first gives way.
    return [own.key, ...(beside.includes(key) ? beside.filter((item) => item !== key) : [...beside, key].slice(1 - MOST))]
  })
  return (
    <div className={styles.root}>
      <ChoiceRow><ChoiceControl options={ranges.map((item) => ({ key: item.key, label: item.key }))} value={range} onChange={setRange} label="Range" analyticsId="index_beside_range" /></ChoiceRow>
      <CompareLines ariaLabel="The index beside others" series={all.filter((item) => keys.includes(item.key))} order={all.map((item) => item.key)} range={range} />
      <ChoiceRow>{others.map((item) => <FilterChip key={item.key} label={item.label} active={keys.includes(item.key)} onClick={() => toggle(item.key)} className="max-md:h-11" analyticsId="index_beside" />)}</ChoiceRow>
    </div>
  )
}
