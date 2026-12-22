'use client'

import { Suspense, useState } from 'react'
import Waterfall from '@/components/charts/Waterfall'
import { useReaderCurrency } from '@/components/instruments/ByCurrency'
import { ChoiceControl, ChoiceRow, type ChoiceOption } from '@/components/instruments/Choice'
import type { MoveGrouping } from '@/lib/instruments/fund'
import { usePeriodFollow } from './PeriodFollow'
import styles from '@/components/instruments/Choice.module.css'

type Props = { moves: Readonly<Record<string, readonly MoveGrouping[]>>; periods: readonly ChoiceOption[] }

/** What moved the fund over a period: its largest parts, then what else it holds, currency and payouts. */
export default function MoveSplit(props: Props) {
  return <Suspense fallback={null}><Moves {...props} /></Suspense>
}

function Moves({ moves, periods }: Props) {
  const groupings = moves[useReaderCurrency('USD', Object.keys(moves))]
  const { period, setPeriod } = usePeriodFollow()
  const [by, setBy] = useState(groupings[0].key)
  const { parts, total } = groupings.find((item) => item.key === by)!.byPeriod[period]
  return (
    <div className={styles.root}>
      <ChoiceRow>
        <ChoiceControl options={periods} value={period} onChange={setPeriod} label="Period" analyticsId="fund_moves_period" />
        <ChoiceControl options={groupings} value={by} onChange={setBy} label="By" analyticsId="fund_moves_by" />
      </ChoiceRow>
      <Waterfall ariaLabel="What moved the fund" unit={{ kind: 'percent', decimals: 2 }} stepUnit={{ kind: 'points' }} tone="price" parts={parts} total={total} />
    </div>
  )
}
