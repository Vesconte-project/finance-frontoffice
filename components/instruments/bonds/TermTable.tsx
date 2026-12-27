'use client'

import { useState } from 'react'
import RangeMark from '@/components/instruments/RangeMark'
import Since from '@/components/instruments/Since'
import SortHead from '@/components/instruments/SortHead'
import MissingValue from '@/components/ui/MissingValue'
import type { TermRow } from '@/lib/instruments/bonds'
import { formatInstrumentValue, formatSignedInstrumentValue } from '@/lib/instruments/format'
import type { LateTerms } from '@/lib/instruments/rates'
import { sortRows } from '@/lib/instruments/rows'
import type { InstrumentUnit } from '@/lib/instruments/view'
import styles from './TermTable.module.css'

const YIELD: InstrumentUnit = { kind: 'percent', decimals: 2 }
const COLUMNS = [
  { key: 'term', label: 'Maturity' }, { key: 'yield', label: 'Yield' }, { key: 'day', label: '1 day', short: '1D' }, { key: 'month', label: '1 month', short: '1M' },
  { key: 'year', label: '1 year', short: '1Y' }, { key: 'position', label: '10-year range' },
] as const
type Key = (typeof COLUMNS)[number]['key']

/** Every maturity with its yield, its changes in points and, where the rows have it, its place between ten years' low and high. Any column sorts it. */
export default function TermTable({ rows, late, ariaLabel }: { rows: readonly TermRow[]; /** Since when each change is, where it does not start with its period. */ late?: LateTerms; ariaLabel: string }) {
  const [sort, setSort] = useState<{ key: Key; down: boolean }>({ key: 'term', down: false })
  const columns = COLUMNS.filter((column) => column.key !== 'position' || rows.some((row) => row.range))
  const valueOf = (row: TermRow) => (sort.key === 'term' ? rows.indexOf(row) : sort.key === 'position' ? row.range?.position ?? null : row[sort.key])
  const sinceOf = (key: Key) => (key === 'day' || key === 'month' || key === 'year' ? late?.[key] : null)
  const shown = sortRows(rows, valueOf, sort.down)
  const written = (value: number | null, write: (value: number) => string) => (value === null ? <MissingValue reason="Not published" /> : write(value))
  const points = (value: number | null) => written(value, (known) => formatSignedInstrumentValue(known, { kind: 'points' }, true))
  return (
    <div className={styles.root}>
      <table className={styles.table} data-ranged={columns.length === COLUMNS.length || undefined} aria-label={ariaLabel}>
        <thead>
          <tr>
            {columns.map((column) => (
              <SortHead key={column.key} label={[column.label, sinceOf(column.key)].filter(Boolean).join(', ')} sorted={sort.key === column.key ? (sort.down ? 'down' : 'up') : null} onSort={() => setSort((now) => (now.key === column.key ? { key: column.key, down: !now.down } : { key: column.key, down: column.key !== 'term' }))}>
                {'short' in column ? <><span className={styles.long}>{column.label}</span><span className={styles.short}>{column.short}</span><Since late={sinceOf(column.key)} /></> : column.label}
              </SortHead>
            ))}
          </tr>
        </thead>
        <tbody>
          {shown.map((row) => (
            <tr key={row.key}>
              <th scope="row">{row.name}</th>
              <td className={styles.yield}>{written(row.yield, (known) => formatInstrumentValue(known, YIELD))}</td>
              <td>{points(row.day)}</td>
              <td>{points(row.month)}</td>
              <td>{points(row.year)}</td>
              {row.range ? <td><RangeMark label={`${row.name}, 10 years`} range={{ ...row.range, unit: YIELD }} /></td> : columns.length === COLUMNS.length ? <td /> : null}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
