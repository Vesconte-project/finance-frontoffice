'use client'

import { useState } from 'react'
import { RangeMark } from '@/components/instruments/FactStrip'
import type { TermRow } from '@/lib/instruments/bonds'
import { formatInstrumentValue, formatSignedInstrumentValue } from '@/lib/instruments/format'
import type { InstrumentUnit } from '@/lib/instruments/view'
import styles from './TermTable.module.css'

const YIELD: InstrumentUnit = { kind: 'percent', decimals: 2 }
const COLUMNS = [
  { key: 'term', label: 'Maturity' }, { key: 'yield', label: 'Yield' }, { key: 'day', label: '1 day', short: '1D' }, { key: 'month', label: '1 month', short: '1M' },
  { key: 'year', label: '1 year', short: '1Y' }, { key: 'position', label: 'In its 10-year range' },
] as const
type Key = (typeof COLUMNS)[number]['key']

/** Every maturity with its yield, its changes in points and its place between ten years' low and high. Any column sorts it. */
export default function TermTable({ rows, ariaLabel }: { rows: readonly TermRow[]; ariaLabel: string }) {
  const [sort, setSort] = useState<{ key: Key; down: boolean }>({ key: 'term', down: false })
  const valueOf = (row: TermRow, index: number) => (sort.key === 'term' ? index : row[sort.key])
  const shown = rows.map((row, index) => ({ row, value: valueOf(row, index) })).sort((a, b) => (sort.down ? b.value - a.value : a.value - b.value))
  const points = (value: number) => formatSignedInstrumentValue(value, { kind: 'points' }, true)
  return (
    <div className={styles.root}>
      <table className={styles.table} aria-label={ariaLabel}>
        <thead>
          <tr>
            {COLUMNS.map((column) => (
              <th key={column.key} scope="col" aria-sort={sort.key === column.key ? (sort.down ? 'descending' : 'ascending') : undefined}>
                <button type="button" className={styles.sort} aria-label={column.label} onClick={() => setSort((now) => (now.key === column.key ? { key: column.key, down: !now.down } : { key: column.key, down: column.key !== 'term' }))}>
                  {'short' in column ? <><span className={styles.long}>{column.label}</span><span className={styles.short}>{column.short}</span></> : column.label}
                  <span aria-hidden="true">{sort.key === column.key ? (sort.down ? '\u2193' : '\u2191') : ''}</span>
                </button>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {shown.map(({ row }) => (
            <tr key={row.key}>
              <th scope="row">{row.name}</th>
              <td className={styles.yield}>{formatInstrumentValue(row.yield, YIELD)}</td>
              <td>{points(row.day)}</td>
              <td>{points(row.month)}</td>
              <td>{points(row.year)}</td>
              <td><RangeMark label={`${row.name}, 10 years`} range={{ low: row.low, high: row.high, position: row.position, unit: YIELD }} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
