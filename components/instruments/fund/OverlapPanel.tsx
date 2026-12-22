'use client'

import { useState } from 'react'
import HeatStrip from '@/components/charts/HeatStrip'
import MirrorBars from '@/components/charts/MirrorBars'
import OverlapBars from '@/components/charts/OverlapBars'
import FilterChip from '@/components/ui/FilterChip'
import { ChoiceRow } from '@/components/instruments/Choice'
import type { OverlapData } from '@/lib/instruments/charts-funds'
import { formatInstrumentValue } from '@/lib/instruments/format'
import styles from './OverlapPanel.module.css'

const PERCENT = { kind: 'percent' } as const

/** How much of the fund the reader already has in another one, or in their list, and in which names. */
export default function OverlapPanel({ data, itemName = 'companies' }: { data: OverlapData; itemName?: string }) {
  const { own, peers, pairs } = data
  const [key, setKey] = useState(peers[0].key)
  const peer = peers.find((item) => item.key === key)!
  const funds = [own, ...peers.filter((item) => pairs[`${own.key}>${item.key}`] !== undefined)]
  const cells = Object.values(pairs)
  return (
    <div className={styles.root}>
      <div className={styles.main}>
        <ChoiceRow>{peers.map((item) => <FilterChip key={item.key} label={item.name} active={item.key === key} onClick={() => setKey(item.key)} className="max-md:h-11" analyticsId="fund_overlap" />)}</ChoiceRow>
        <p className={styles.figure}><strong>{formatInstrumentValue(peer.shared, PERCENT)}</strong> the same, in {peer.names.toLocaleString('en-US')} {itemName}</p>
        <OverlapBars own={own} peer={peer} />
      </div>
      <div className={styles.side}>
        <h3 className={styles.title}>Largest in both</h3>
        <MirrorBars
          ariaLabel={`Weight in ${own.name} and in ${peer.name}`}
          unit={{ kind: 'percent', decimals: 2 }}
          series={[{ key: 'own', name: own.code, side: 'left' }, { key: 'other', name: peer.code, side: 'right' }]}
          rows={peer.largest.map((row) => ({ key: row.key, name: row.name, href: row.href, values: [row.own, row.other] }))}
        />
      </div>
      <div className={styles.grid}>
        <h3 className={styles.title}>Every pair</h3>
        <HeatStrip
          ariaLabel="Shared weight for every pair of funds"
          valueLabel="Shared weight"
          scale={{ kind: 'amount', unit: { kind: 'percent', decimals: 0 }, min: Math.min(0, ...cells), max: Math.max(...cells) }}
          columns={funds.map((fund) => ({ key: fund.key, label: fund.code }))}
          rows={funds.map((fund) => ({ key: fund.key, label: fund.code, cells: funds.map((other) => (other.key === fund.key ? null : { value: pairs[`${fund.key}>${other.key}`] })) }))}
        />
      </div>
    </div>
  )
}
