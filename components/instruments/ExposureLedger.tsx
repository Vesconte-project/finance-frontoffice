'use client'

import { ChoiceControl, ChoiceRow } from '@/components/instruments/Choice'
import { useState } from 'react'
import MirrorBars from '@/components/charts/MirrorBars'
import { everyOption } from '@/lib/choice'
import type { MirrorSeries } from '@/lib/instruments/charts'
import type { Exposure } from '@/lib/instruments/currency'

const SIDES = [{ key: 'all', label: 'All' }, { key: 'sellers', label: 'Sellers' }, { key: 'buyers', label: 'Buyers' }] as const
type Side = (typeof SIDES)[number]['key']
const PAYS = [{ key: 'cost', label: 'Costs' }, { key: 'debt', label: 'Debt' }] as const
/** It sells it; or it buys it, and so does one that sells it again: a refiner is on both lists. */
const onSide = (row: Exposure, side: Side) => side === 'all' || (side === 'sellers' ? Boolean(row.revenue) : !row.revenue || (row.cost ?? 0) * 2 > row.revenue)

/**
 * Who earns in it and who pays in it: a company a row, its share of revenue to the right, of
 * costs (or of debt, never the two on end) to the left, each as filed. A share nobody disclosed is marked, never
 * guessed. The reader sorts it and keeps one home or one side.
 *
 * Usage: `<ExposureLedger ariaLabel="Share in euros" rows={exposures} withDebt />`
 */
export default function ExposureLedger({ rows, withDebt = false, bySide = false, ariaLabel, homeLabel = 'Home' }: {
  rows: readonly Exposure[]
  /** The reader keeps those who sell it or those who buy it, in place of an order. */
  bySide?: boolean
  /** The reader sets costs or debt against revenue. */
  withDebt?: boolean
  ariaLabel: string
  /** What `home` parts the companies by. */
  homeLabel?: string
}) {
  const [sort, setSort] = useState<'revenue' | 'paid'>('revenue')
  const [paid, setPaid] = useState<'cost' | 'debt'>('cost')
  const [home, setHome] = useState('All')
  const [side, setSide] = useState<Side>('all')
  const homes = everyOption([...new Set(rows.filter((row) => onSide(row, side)).map((row) => row.home))])
  const against = PAYS.find((item) => item.key === paid)!
  const series: MirrorSeries[] = [
    { key: against.key, name: against.label, side: 'left' },
    { key: 'revenue', name: 'Revenue', side: 'right' },
  ]
  // Those who sell it first, by revenue; then those who buy it, by cost.
  const order = (row: Exposure) => (bySide ? row.revenue || -(100 - (row.cost ?? 0)) : (sort === 'revenue' ? row.revenue : row[paid]) ?? -Infinity)
  const shown = rows.filter((row) => (home === 'All' || row.home === home) && onSide(row, side))
    .sort((a, b) => order(b) - order(a))
  // Over the chart; on a phone under it, so that the first rows open in the first screen.
  const bar = (place: 'head' | 'foot') => (
    <ChoiceRow place={place}>
      <ChoiceControl listed label={homeLabel} options={homes} value={home} onChange={setHome} />
      {withDebt ? <ChoiceControl label="Against" options={PAYS} value={paid} onChange={setPaid} analyticsId="instrument_ledger_paid" /> : null}
      {bySide
        ? <ChoiceControl label="Companies" options={SIDES} value={side} onChange={(next) => { setSide(next); setHome('All') }} analyticsId="instrument_ledger_side" />
        : <ChoiceControl listed label="Order" options={[{ key: 'revenue', label: 'Revenue' }, { key: 'paid', label: against.label }]} value={sort} onChange={setSort} analyticsId="instrument_ledger_sort" />}
    </ChoiceRow>
  )
  return (
    <>
      {bar('head')}
      <MirrorBars
        ariaLabel={ariaLabel}
        unit={{ kind: 'percent', decimals: 0 }}
        series={series}
        bothEnds={bySide && side === 'all'}
        rows={shown.map((row) => ({
          key: row.key, name: row.name, href: row.href, basis: `${row.sector} · ${row.filing}`,
          values: [row[paid] ?? null, row.revenue], missing: 'Not disclosed',
        }))}
      />
      {bar('foot')}
    </>
  )
}
