'use client'

import { useState } from 'react'
import HeatStrip from '@/components/charts/HeatStrip'
import MirrorBars from '@/components/charts/MirrorBars'
import OverlapBars from '@/components/charts/OverlapBars'
import FilterChip from '@/components/ui/FilterChip'
import { ChoiceRow } from '@/components/instruments/Choice'
import type { OverlapData } from '@/lib/instruments/charts-funds'
import { formatInstrumentDate, formatInstrumentValue } from '@/lib/instruments/format'
import styles from './OverlapPanel.module.css'

const PERCENT = { kind: 'percent', part: true } as const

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
        <ChoiceRow>{peers.map((item) => <FilterChip key={item.key} label={item.name} active={item.key === key} onClick={() => setKey(item.key)} analyticsId="fund_overlap" />)}</ChoiceRow>
        <p className={styles.figure}><strong>{formatInstrumentValue(peer.shared, PERCENT)}</strong> the same, in {peer.names.toLocaleString('en-US')} {itemName}{peer.listed ? <>. Its list is from <time dateTime={peer.listed}>{formatInstrumentDate(peer.listed)}</time></> : null}</p>
        <OverlapBars own={own} peer={peer} itemName={itemName} />
      </div>
      <div className={styles.side} data-spread-path="">
        <h3 className={styles.title}>Largest shared holdings</h3>
        {peer.issuer ? <p className={styles.issuer}>Bond issuer: {peer.issuer}</p> : null}
        <MirrorBars
          ariaLabel={`Weight in ${own.name} and in ${peer.name}`}
          unit={{ kind: 'percent', decimals: 2, part: true }}
          series={[{ key: 'own', name: own.code, side: 'left' }, { key: 'other', name: peer.code, side: 'right' }]}
          rows={peer.largest.map((row) => ({ key: row.key, name: row.name, href: row.href, values: [row.own, row.other] }))}
        />
      </div>
      {funds.length > 2 ? <div className={styles.grid}>
        <h3 className={styles.title}>All pairs</h3>
        <HeatStrip
          ariaLabel="Shared weight by pair of funds"
          valueLabel="Shared weight"
          scale={{ kind: 'amount', unit: { kind: 'percent', decimals: 0, part: true }, min: Math.min(0, ...cells), max: Math.max(...cells) }}
          columns={funds.map((fund) => ({ key: fund.key, label: fund.code }))}
          rows={funds.map((fund) => ({ key: fund.key, label: fund.code, cells: funds.map((other) => (other.key === fund.key ? null : { value: pairs[`${fund.key}>${other.key}`] })) }))}
        />
      </div> : null}
    </div>
  )
}
