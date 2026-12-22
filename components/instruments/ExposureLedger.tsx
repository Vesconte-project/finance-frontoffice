'use client'

import { ChoiceControl, ChoiceRow } from '@/components/instruments/Choice'
import { useState } from 'react'
import MirrorBars from '@/components/charts/MirrorBars'
import { everyOption } from '@/lib/choice'
import type { MirrorSeries } from '@/lib/instruments/charts'
import type { Exposure } from '@/lib/instruments/currency'

const SIDES = [{ key: 'all', label: 'All' }, { key: 'producers', label: 'Producers' }, { key: 'users', label: 'Users' }] as const
type Side = (typeof SIDES)[number]['key']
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
  const [sort, setSort] = useState<Sort>(sorts[0])
  const [home, setHome] = useState('All')
  const [side, setSide] = useState<Side>('all')
  const homes = everyOption([...new Set(rows.filter((row) => side === 'all' || (side === 'producers') === Boolean(row.revenue)).map((row) => row.home))])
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
    <ChoiceRow place={place}>
      <ChoiceControl listed label={homeLabel} options={homes} value={home} onChange={setHome} />
      {bySide
        ? <ChoiceControl label="Show" options={SIDES} value={side} onChange={(next) => { setSide(next); setHome('All') }} analyticsId="instrument_ledger_side" />
        : <ChoiceControl label="Sort by" options={sorts.map((key) => ({ key, label: SORTS[key] }))} value={sort} onChange={setSort} analyticsId="instrument_ledger_sort" />}
    </ChoiceRow>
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
