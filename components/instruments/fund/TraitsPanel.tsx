'use client'

import { useState } from 'react'
import TraitStrips from '@/components/charts/TraitStrips'
import Select from '@/components/ui/Select'
import styles from '@/components/instruments/Choice.module.css'
import type { FundExposure } from '@/lib/instruments/fund'

/** What kind of companies it holds, against the whole market and, if asked, a second fund. */
export default function TraitsPanel({ strips, own, others }: FundExposure['traits']) {
  const [key, setKey] = useState('')
  return (
    <div className={styles.root}>
      <Select className="max-w-72 border-[var(--line-strong)] bg-[var(--surface)]" aria-label="Second fund" value={key} onChange={(event) => setKey(event.target.value)}>
        <option value="">Compare with a fund</option>
        {others.map((fund) => <option key={fund.key} value={fund.key}>{fund.name}</option>)}
      </Select>
      <TraitStrips ariaLabel="Traits of what it holds" strips={strips} own={own} other={others.find((fund) => fund.key === key) ?? null} middleLabel="Middle company of the world" />
    </div>
  )
}
