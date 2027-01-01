'use client'

import Placed, { type PlacedAt } from '@/components/instruments/Placed'
import HoldingsMap from '@/components/instruments/fund/HoldingsMap'
import type { FundMap } from '@/lib/instruments/fund'
import styles from './IndexHoldings.module.css'

export function SizeBlock(at: PlacedAt<FundMap>) {
  return <Placed {...at} title="Fund holdings by size" room={<div className={styles.mapRoom} />}>{(map) => <HoldingsMap map={map} />}</Placed>
}
