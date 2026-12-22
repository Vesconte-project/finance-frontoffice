'use client'

import { useState } from 'react'
import MeasureDots from '@/components/charts/MeasureDots'
import FilterChip from '@/components/ui/FilterChip'
import { ChoiceRow } from '@/components/instruments/Choice'
import styles from '@/components/instruments/Choice.module.css'
import type { FundOverview } from '@/lib/instruments/fund'

/** The fund beside the largest that follow the same market; a name swaps one in or out. */
export default function SimilarFunds({ measures, own, others, shown }: FundOverview['similar']) {
  const [keys, setKeys] = useState<readonly string[]>(others.slice(0, shown).map((item) => item.key))
  const toggle = (key: string) => setKeys((now) => (now.includes(key) ? now.filter((item) => item !== key) : [...now, key].slice(-shown)))
  return (
    <div className={styles.root}>
      <MeasureDots ariaLabel="Similar funds" measures={measures} own={own} others={others.filter((item) => keys.includes(item.key))} />
      <ChoiceRow>
        {others.map((item) => <FilterChip key={item.key} label={item.code ?? item.name} title={item.name} active={keys.includes(item.key)} onClick={() => toggle(item.key)} className="max-md:h-11" analyticsId="fund_similar" />)}
      </ChoiceRow>
    </div>
  )
}
