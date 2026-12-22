'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { ArrowDown, ArrowUp } from 'lucide-react'
import Button from '@/components/ui/Button'
import Input from '@/components/ui/Input'
import MissingValue from '@/components/ui/MissingValue'
import Select from '@/components/ui/Select'
import { changeTone, formatInstrumentValue, formatSignedInstrumentValue } from '@/lib/instruments/format'
import type { MemberColumn, MemberRow } from '@/lib/instruments/charts-funds'
import styles from './MembersTable.module.css'

const WEIGHT = { kind: 'percent', decimals: 2 } as const
const FIRST = 15

/**
 * Everything inside a fund or an index: found by name, kept by sector, country or grade, and
 * put in order by any column. The weight carries a bar on one scale.
 *
 * Narrow: each row keeps its name, weight and one figure of the reader's choice.
 *
 * Usage: `<MembersTable ariaLabel="All holdings" columns={columns} rows={rows} count={1249} rest={29.8} itemName="Company" />`
 */
export default function MembersTable({ columns, rows, count, rest, itemName, ariaLabel }: {
  columns: readonly MemberColumn[]
  /** Largest first. */
  rows: readonly MemberRow[]
  /** All there are, sent here or not. */
  count: number
  /** The weight of those not sent, in percent. */
  rest: number
  /** "Company", "Bond". */
  itemName: string
  ariaLabel: string
}) {
  const [term, setTerm] = useState('')
  const [kept, setKept] = useState<Readonly<Record<string, string>>>({})
  const [order, setOrder] = useState<{ key: string; down: boolean }>({ key: 'weight', down: true })
  const [limit, setLimit] = useState(FIRST)
  const filters = columns.filter((column) => column.filter)
  const [narrow, setNarrow] = useState(columns.find((column) => column.signed)?.key ?? columns[0].key)
  const valueOf = (row: MemberRow, key: string) => (key === 'weight' ? row.weight : key === 'name' ? row.name : row.cells[key])
  const found = useMemo(() => {
    const words = term.trim().toLowerCase()
    return rows.filter((row) => (!words || `${row.name} ${row.code ?? ''}`.toLowerCase().includes(words)) && Object.entries(kept).every(([key, value]) => !value || row.cells[key] === value))
  }, [rows, term, kept])
  const sorted = [...found].sort((a, b) => {
    const first = valueOf(a, order.key), second = valueOf(b, order.key)
    // What is missing goes last either way.
    if (first === null || second === null) return first === second ? 0 : first === null ? 1 : -1
    const by = typeof first === 'number' && typeof second === 'number' ? first - second : String(first).localeCompare(String(second))
    return order.down ? -by : by
  })
  const most = Math.max(...rows.map((row) => row.weight))
  const share = found.reduce((sum, row) => sum + row.weight, 0)
  const whole = found.length === rows.length
  const sortBy = (key: string) => setOrder((current) => ({ key, down: current.key === key ? !current.down : typeof valueOf(rows[0], key) === 'number' }))
  const head = (key: string, label: string, numeric: boolean, hide?: boolean) => (
    <th key={key} scope="col" data-numeric={numeric || undefined} data-narrow={hide ? 'hidden' : undefined} aria-sort={order.key === key ? (order.down ? 'descending' : 'ascending') : undefined}>
      <button type="button" onClick={() => sortBy(key)}>{label}{order.key === key ? (order.down ? <ArrowDown size={13} aria-hidden="true" /> : <ArrowUp size={13} aria-hidden="true" />) : null}</button>
    </th>
  )
  const cell = (row: MemberRow, column: MemberColumn) => {
    const value = row.cells[column.key]
    if (value === null || value === undefined) return <MissingValue reason={row.missing ?? 'Not known'} subject={`${row.name}, ${column.label}`} />
    if (typeof value === 'string' || !column.unit) return value
    return <span data-tone={column.signed === 'price' ? changeTone(value, 'price') : undefined}>{column.signed ? formatSignedInstrumentValue(value, column.unit) : formatInstrumentValue(value, column.unit)}</span>
  }

  return (
    <div className={styles.root}>
      <div className={styles.controls}>
        <Input type="search" className={styles.search} placeholder={`Find a ${itemName.toLowerCase()}`} aria-label={`Find a ${itemName.toLowerCase()}`} value={term} onChange={(event) => { setTerm(event.target.value); setLimit(FIRST) }} autoComplete="off" />
        {filters.map((column) => (
          <Select key={column.key} className={styles.select} aria-label={column.label} value={kept[column.key] ?? ''} onChange={(event) => { setKept({ ...kept, [column.key]: event.target.value }); setLimit(FIRST) }}>
            <option value="">{column.label}: all</option>
            {[...new Set(rows.map((row) => String(row.cells[column.key])))].sort().map((value) => <option key={value} value={value}>{value}</option>)}
          </Select>
        ))}
        <Select className={`${styles.select} ${styles.narrow}`} aria-label="Column shown" value={narrow} onChange={(event) => setNarrow(event.target.value)}>
          {columns.map((column) => <option key={column.key} value={column.key}>Show {column.label.toLowerCase()}</option>)}
        </Select>
        <p className={styles.count} aria-live="polite">{(whole ? count : found.length).toLocaleString('en-US')} · {formatInstrumentValue(whole ? 100 : share, { kind: 'percent' })} of the weight</p>
      </div>
      <table className={styles.table}>
        <caption className="sr-only">{ariaLabel}</caption>
        <thead>
          <tr>
            {head('name', itemName, false)}
            {head('weight', 'Weight', true)}
            {columns.map((column) => head(column.key, column.label, Boolean(column.unit), column.key !== narrow))}
          </tr>
        </thead>
        <tbody>
          {sorted.slice(0, limit).map((row) => (
            <tr key={row.key}>
              <th scope="row">{row.href ? <Link prefetch={false} href={row.href}>{row.name}</Link> : row.name}</th>
              <td data-numeric="true"><span className={styles.weight}><i aria-hidden="true"><b style={{ width: `${(row.weight / most) * 100}%` }} /></i>{formatInstrumentValue(row.weight, WEIGHT)}</span></td>
              {columns.map((column) => <td key={column.key} data-numeric={column.unit ? 'true' : undefined} data-narrow={column.key === narrow ? undefined : 'hidden'}>{cell(row, column)}</td>)}
            </tr>
          ))}
          {whole && limit >= rows.length ? (
            <tr className={styles.rest}>
              <th scope="row">{(count - rows.length).toLocaleString('en-US')} smaller</th>
              <td data-numeric="true"><span className={styles.weight}><i aria-hidden="true" />{formatInstrumentValue(rest, WEIGHT)}</span></td>
              {columns.map((column) => <td key={column.key} data-narrow={column.key === narrow ? undefined : 'hidden'} />)}
            </tr>
          ) : null}
        </tbody>
      </table>
      {found.length === 0 ? <p className={styles.none}>No {itemName.toLowerCase()} matches.</p> : null}
      {limit < found.length ? <div><Button type="button" variant="secondary" size="sm" onClick={() => setLimit(limit + 30)}>Show more</Button></div> : null}
    </div>
  )
}
