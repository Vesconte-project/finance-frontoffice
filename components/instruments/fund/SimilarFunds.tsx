'use client'

import { useState } from 'react'
import MeasureDots from '@/components/charts/MeasureDots'
import FilterChip from '@/components/ui/FilterChip'
import { ChoiceRow } from '@/components/instruments/Choice'
import styles from '@/components/instruments/Choice.module.css'
import type { FundOverview } from '@/lib/instruments/fund'

/** The fund beside the largest that follow the same market; a name swaps one in or out, and the last one stays. */
export default function SimilarFunds({ measures, own, others, shown }: FundOverview['similar'][string]) {
  const [keys, setKeys] = useState<readonly string[]>(others.slice(0, shown).map((item) => item.key))
  const toggle = (key: string) => setKeys((now) => {
    if (!now.includes(key)) return [...now, key].slice(-shown)
    return now.length > 1 ? now.filter((item) => item !== key) : now
  })
  return (
    <div className={styles.root}>
      <MeasureDots ariaLabel="Similar funds" measures={measures} own={own} others={others.filter((item) => keys.includes(item.key))} />
      <ChoiceRow>
        {others.map((item) => <FilterChip key={item.key} label={item.name} title={keys.length === 1 && keys[0] === item.key ? 'The last one stays' : undefined} active={keys.includes(item.key)} onClick={() => toggle(item.key)} analyticsId="fund_similar" />)}
      </ChoiceRow>
    </div>
  )
}
