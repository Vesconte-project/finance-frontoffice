'use client'

import { useState } from 'react'
import Treemap from '@/components/charts/Treemap'
import { ChoiceControl, ChoiceRow } from '@/components/instruments/Choice'
import styles from '@/components/instruments/Choice.module.css'
import type { IndexOverview } from '@/lib/instruments/fund'

/** Every member at the size it has in the index, coloured by its return over a period. */
export default function MarketMap({ date, basis, groupings, periods, groups }: IndexOverview['map'][string]) {
  const [by, setBy] = useState(groupings[0].key)
  const [key, setKey] = useState(periods[0].key)
  const period = periods.find((item) => item.key === key)!
  return (
    <div className={styles.root}>
      <ChoiceRow>
        <ChoiceControl options={periods} value={key} onChange={setKey} label="Period" analyticsId="index_map_period" />
        <ChoiceControl options={groupings} value={by} onChange={setBy} label="By" analyticsId="index_map_by" />
      </ChoiceRow>
      <Treemap ariaLabel="Members by size and return" date={date} period={`in ${period.label}, ${basis}`} strong={period.strong} groups={groups[`${by}:${key}`]} />
    </div>
  )
}
