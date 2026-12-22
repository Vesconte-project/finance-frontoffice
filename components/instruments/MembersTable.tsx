'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import SortTable, { type SortColumn } from '@/components/instruments/SortTable'
import Input from '@/components/ui/Input'
import MissingValue from '@/components/ui/MissingValue'
import Select from '@/components/ui/Select'
import { changeTone, formatInstrumentValue, formatSignedInstrumentValue } from '@/lib/instruments/format'
import type { MemberColumn, MemberOthers, MemberRow } from '@/lib/instruments/charts-funds'
import styles from './MembersTable.module.css'

const WEIGHT = { kind: 'percent', decimals: 2 } as const
const total = (items: readonly { weight: number }[]) => items.reduce((sum, item) => sum + item.weight, 0)

/**
 * Everything inside a fund or an index: found by name, kept by sector, country or grade, and
 * put in order by any column. Only the largest are listed; a filter's count and weight are
 * those of the whole group, the smaller ones included, and a last row says what they add.
 *
 * Usage: `<MembersTable ariaLabel="All holdings" columns={columns} rows={rows} others={others} itemName="Company" />`
 */
export default function MembersTable({ columns, rows, others, itemName, ariaLabel, phone }: {
  columns: readonly MemberColumn[]
  /** Largest first. */
  rows: readonly MemberRow[]
  /** Those not listed, counted by the values the filters keep. */
  others: readonly MemberOthers[]
  /** "Company", "Bond". */
  itemName: string
  ariaLabel: string
  /** Rows a phone opens with. */
  phone?: number
}) {
  const [term, setTerm] = useState('')
  const [kept, setKept] = useState<Readonly<Record<string, string>>>({})
  const filters = columns.filter((column) => column.filter)
  const words = term.trim().toLowerCase()
  const { found, small } = useMemo(() => {
    const inside = (cells: Readonly<Record<string, unknown>>) => Object.entries(kept).every(([key, value]) => !value || cells[key] === value)
    return {
      found: rows.filter((row) => (!words || `${row.name} ${row.code ?? ''}`.toLowerCase().includes(words)) && inside(row.cells)),
      // Those not listed have no name to search for.
      small: words ? [] : others.filter((group) => inside(group.cells)),
    }
  }, [rows, others, words, kept])
  const smaller = small.reduce((sum, group) => sum + group.count, 0)
  const most = Math.max(...rows.map((row) => row.weight))
  const cell = (row: MemberRow, column: MemberColumn) => {
    const value = row.cells[column.key]
    if (value === null || value === undefined) return <MissingValue reason={row.missing ?? 'Not known'} subject={`${row.name}, ${column.label}`} />
    if (typeof value === 'string' || !column.unit) return value
    return <span data-tone={column.signed === 'price' ? changeTone(value, 'price') : undefined}>{column.signed ? formatSignedInstrumentValue(value, column.unit) : formatInstrumentValue(value, column.unit)}</span>
  }
  const shown: SortColumn<MemberRow>[] = [
    { key: 'name', label: itemName, value: (row) => row.name, cell: (row) => (row.href ? <Link prefetch={false} href={row.href}>{row.name}</Link> : row.name) },
    {
      key: 'weight', label: 'Weight', numeric: true, value: (row) => row.weight, cell: (row) => formatInstrumentValue(row.weight, WEIGHT),
      drawing: (row) => <span data-bar="" aria-hidden="true"><i style={{ width: `${(row.weight / most) * 100}%` }} /></span>,
    },
    ...columns.map((column): SortColumn<MemberRow> => ({ key: column.key, label: column.label, numeric: Boolean(column.unit), value: (row) => row.cells[column.key] ?? null, cell: (row) => cell(row, column) })),
  ]
  const values = (key: string) => [...new Set([...rows, ...others].map((row) => String(row.cells[key])))].sort()

  return (
    <div className={styles.root}>
      <div className={styles.controls}>
        <Input type="search" className={styles.search} placeholder={`Find a ${itemName.toLowerCase()}`} aria-label={`Find a ${itemName.toLowerCase()}`} value={term} onChange={(event) => setTerm(event.target.value)} autoComplete="off" />
        {filters.map((column) => (
          <Select key={column.key} className={styles.select} aria-label={column.label} value={kept[column.key] ?? ''} onChange={(event) => setKept({ ...kept, [column.key]: event.target.value })}>
            <option value="">{column.label}: all</option>
            {values(column.key).map((value) => <option key={value} value={value}>{value}</option>)}
          </Select>
        ))}
        <p className={styles.count} aria-live="polite">{(found.length + smaller).toLocaleString('en-US')}{words ? ' found' : ' in all'} · {formatInstrumentValue(total(found) + total(small), { kind: 'percent' })} of the weight</p>
      </div>
      {found.length === 0 ? <p className={styles.none}>{smaller > 0 ? `All ${smaller.toLocaleString('en-US')} are too small to list.` : `No ${itemName.toLowerCase()} matches.`}</p> : (
        <SortTable
          ariaLabel={ariaLabel} first="weight" phone={phone} rows={found} rowKey={(row) => row.key} columns={shown}
          last={smaller > 0 ? { name: `${smaller.toLocaleString('en-US')} smaller`, weight: formatInstrumentValue(total(small), WEIGHT) } : undefined}
        />
      )}
    </div>
  )
}
