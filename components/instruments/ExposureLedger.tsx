'use client'

import { useId, useState } from 'react'
import MirrorBars from '@/components/charts/MirrorBars'
import SegmentedControl from '@/components/ui/SegmentedControl'
import Select from '@/components/ui/Select'
import { offersChoice } from '@/lib/choice'
import type { MirrorSeries } from '@/lib/instruments/charts'
import type { Exposure } from '@/lib/instruments/currency'
import styles from './SwitchPanel.module.css'

const SIDES = { all: 'All', producers: 'Producers', users: 'Users' } as const
type Side = keyof typeof SIDES
type Sort = 'revenue' | 'cost' | 'debt' | 'net'
const SORTS: Record<Sort, string> = { revenue: 'Revenue', cost: 'Costs', debt: 'Debt', net: 'Net' }

/**
 * Who earns in it and who pays in it: a company a row, its share of revenue to the right, of
 * costs (and debt) to the left, each as filed. A share nobody disclosed is marked, never
 * guessed. The reader sorts it and keeps one home or one side.
 *
 * Usage: `<ExposureLedger ariaLabel="Share in euros" rows={exposures} sorts={['revenue', 'debt', 'net']} withDebt />`
 */
export default function ExposureLedger({ rows, sorts, withDebt = false, bySide = false, ariaLabel, homeLabel = 'Home' }: {
  rows: readonly Exposure[]
  /** The first one is the order at first. */
  sorts: readonly Sort[]
  /** The reader keeps the producers or the users, in place of an order. */
  bySide?: boolean
  withDebt?: boolean
  ariaLabel: string
  /** What `home` parts the companies by. */
  homeLabel?: string
}) {
  const id = useId()
  const [sort, setSort] = useState<Sort>(sorts[0])
  const [home, setHome] = useState('All')
  const [side, setSide] = useState<Side>('all')
  const homes = ['All', ...new Set(rows.filter((row) => side === 'all' || (side === 'producers') === Boolean(row.revenue)).map((row) => row.home))]
  const series: MirrorSeries[] = [
    { key: 'cost', name: 'Costs', side: 'left' },
    ...(withDebt ? [{ key: 'debt', name: 'Debt', side: 'left' as const }] : []),
    { key: 'revenue', name: 'Revenue', side: 'right' },
  ]
  // Those who sell it first, by revenue; then those who buy it, by cost.
  const order = (row: Exposure) => (bySide ? row.revenue || -(100 - (row.cost ?? 0)) : row[sort] ?? -Infinity)
  const shown = rows.filter((row) => (home === 'All' || row.home === home) && (side === 'all' || (side === 'producers') === Boolean(row.revenue)))
    .sort((a, b) => order(b) - order(a))
  // Over the chart; on a phone under it, so that the first rows open in the first screen.
  const bar = (place: 'head' | 'foot') => (
    <div className={styles.bar} data-place={place}>
      <label className={styles.list} htmlFor={`${id}-${place}`}>
        <span>{homeLabel}</span>
        <Select id={`${id}-${place}`} value={home} onChange={(event) => setHome(event.target.value)} className={styles.select}>
          {homes.map((option) => <option key={option} value={option}>{option}</option>)}
        </Select>
      </label>
      {bySide ? (
        <SegmentedControl options={Object.keys(SIDES) as Side[]} optionDetails={Object.fromEntries(Object.entries(SIDES).map(([key, label]) => [key, { label }]))} value={side} onChange={(next) => { setSide(next); setHome('All') }} ariaLabel="Show" analyticsId="instrument_ledger_side" className={styles.segments} />
      ) : offersChoice(sorts) ? (
        <SegmentedControl options={sorts} optionDetails={Object.fromEntries(sorts.map((key) => [key, { label: SORTS[key] }]))} value={sort} onChange={setSort} ariaLabel="Sort by" analyticsId="instrument_ledger_sort" className={styles.segments} />
      ) : null}
    </div>
  )
  return (
    <>
      {bar('head')}
      <MirrorBars
        ariaLabel={ariaLabel}
        unit={{ kind: 'percent', decimals: 0 }}
        series={series}
        rows={shown.map((row) => ({
          key: row.key, name: row.name, href: row.href, basis: `${row.sector} · ${row.filing}`,
          values: [row.cost, ...(withDebt ? [row.debt ?? null] : []), row.revenue], missing: 'Not disclosed',
        }))}
      />
      {bar('foot')}
    </>
  )
}
