'use client'

import { useId, useState } from 'react'
import MirrorBars from '@/components/charts/MirrorBars'
import SegmentedControl from '@/components/ui/SegmentedControl'
import Select from '@/components/ui/Select'
import { offersChoice } from '@/lib/choice'
import type { MirrorSeries } from '@/lib/instruments/charts'
import type { Exposure } from '@/lib/instruments/currency'
import styles from './SwitchPanel.module.css'

type Sort = 'revenue' | 'cost' | 'debt' | 'net'
const SORTS: Record<Sort, string> = { revenue: 'Revenue', cost: 'Costs', debt: 'Debt', net: 'Net' }

/**
 * Who earns in it and who pays in it: a company a row, its share of revenue to the right, of
 * costs (and debt) to the left, each as filed. A share nobody disclosed is marked, never
 * guessed. The reader sorts it and keeps one home or one side.
 *
 * Usage: `<ExposureLedger ariaLabel="Share in euros" rows={exposures} sorts={['revenue', 'debt', 'net']} withDebt />`
 */
export default function ExposureLedger({ rows, sorts, withDebt = false, ariaLabel, homeLabel = 'Home' }: {
  rows: readonly Exposure[]
  sorts: readonly Sort[]
  withDebt?: boolean
  ariaLabel: string
  /** What `home` parts the companies by. */
  homeLabel?: string
}) {
  const id = useId()
  const [sort, setSort] = useState<Sort>(sorts[0])
  const [home, setHome] = useState('All')
  const homes = ['All', ...new Set(rows.map((row) => row.home))]
  const series: MirrorSeries[] = [
    { key: 'cost', name: 'Costs', side: 'left' },
    ...(withDebt ? [{ key: 'debt', name: 'Debt', side: 'left' as const }] : []),
    { key: 'revenue', name: 'Revenue', side: 'right' },
  ]
  const shown = rows.filter((row) => home === 'All' || row.home === home)
    .sort((a, b) => (b[sort] ?? -Infinity) - (a[sort] ?? -Infinity))
  return (
    <>
      <div className={styles.bar}>
        <label className={styles.list} htmlFor={id}>
          <span>{homeLabel}</span>
          <Select id={id} value={home} onChange={(event) => setHome(event.target.value)} className={styles.select}>
            {homes.map((option) => <option key={option} value={option}>{option}</option>)}
          </Select>
        </label>
        {offersChoice(sorts) ? (
          <SegmentedControl options={sorts} optionDetails={Object.fromEntries(sorts.map((key) => [key, { label: SORTS[key] }]))} value={sort} onChange={setSort} ariaLabel="Sort by" analyticsId="instrument_ledger_sort" className={styles.segments} />
        ) : null}
      </div>
      <MirrorBars
        ariaLabel={ariaLabel}
        unit={{ kind: 'percent', decimals: 0 }}
        series={series}
        rows={shown.map((row) => ({
          key: row.key, name: row.name, href: row.href, basis: `${row.sector} · ${row.filing}`,
          values: [row.cost, ...(withDebt ? [row.debt ?? null] : []), row.revenue], missing: 'Not disclosed',
        }))}
      />
    </>
  )
}
