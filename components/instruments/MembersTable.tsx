'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import SortTable, { type SortColumn } from '@/components/instruments/SortTable'
import Button from '@/components/ui/Button'
import Input from '@/components/ui/Input'
import MissingValue from '@/components/ui/MissingValue'
import Select from '@/components/ui/Select'
import StatePrompt from '@/components/ui/StatePrompt'
import { changeTone, formatInstrumentDate, formatInstrumentValue, formatSignedInstrumentValue } from '@/lib/instruments/format'
import { NOT_KNOWN, type MemberColumn, type MemberOthers, type MemberRow } from '@/lib/instruments/charts-funds'
import styles from './MembersTable.module.css'

const WEIGHT = { kind: 'percent', decimals: 2, part: true } as const
const total = (items: readonly { weight: number }[]) => items.reduce((sum, item) => sum + item.weight, 0)

/**
 * Everything inside a fund or an index: found by name, kept by sector, country or grade, and
 * put in order by any column. Only the largest are listed; a filter's count and weight are
 * those of the whole group, the smaller ones included, and a last row says what they add.
 *
 * Usage: `<MembersTable ariaLabel="All holdings" columns={columns} rows={rows} others={others} itemName="Company" />`
 */
export default function MembersTable({ columns, rows, others, itemName, ariaLabel, phone, more }: {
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
  /** For a list that comes in parts: how the reader gets the rows that are not here yet. */
  more?: { /** How many the next press adds. */ next: number; onNext: () => void; onAll: () => void; busy: boolean; failed: boolean }
}) {
  const [term, setTerm] = useState('')
  const [kept, setKept] = useState<Readonly<Record<string, string>>>({})
  const filters = columns.filter((column) => column.filter)
  const words = term.trim().toLowerCase()
  const { found, small } = useMemo(() => {
    const inside = (cells: Readonly<Record<string, unknown>>) => Object.entries(kept).every(([key, value]) => !value || (cells[key] ?? NOT_KNOWN) === value)
    return {
      found: rows.filter((row) => (!words || `${row.name} ${row.code ?? ''} ${row.also ?? ''}`.toLowerCase().includes(words)) && inside(row.cells)),
      // Those not listed have no name to search for.
      small: words ? [] : others.filter((group) => inside(group.cells)),
    }
  }, [rows, others, words, kept])
  const whole = rows.length + others.reduce((sum, group) => sum + group.count, 0)
  const smaller = small.reduce((sum, group) => sum + group.count, 0)
  const most = rows.reduce((largest, row) => Math.max(largest, row.weight), 0) || 1
  const cell = (row: MemberRow, column: MemberColumn) => {
    const value = row.cells[column.key]
    if (value === null || value === undefined || value === NOT_KNOWN) return <MissingValue reason={row.missing ?? NOT_KNOWN} subject={`${row.name}, ${column.label}`} />
    if (column.date) return formatInstrumentDate(String(value).slice(0, 7))
    if (typeof value === 'string' || !column.unit) return value
    return <span data-tone={column.signed === 'price' ? changeTone(value, 'price') : undefined}>{column.signed ? formatSignedInstrumentValue(value, column.unit) : formatInstrumentValue(value, column.unit)}</span>
  }
  const drawn = (which: readonly MemberColumn[]) => which.map((column): SortColumn<MemberRow> => ({ key: column.key, label: column.label, numeric: Boolean(column.unit || column.date), upFirst: column.date, value: (row) => row.cells[column.key] ?? null, cell: (row) => cell(row, column) }))
  const shown: SortColumn<MemberRow>[] = [
    { key: 'name', label: itemName, value: (row) => row.name, cell: (row) => (row.href ? <Link prefetch={false} href={row.href}>{row.name}</Link> : row.name) },
    ...drawn(columns.filter((column) => column.beside)),
    {
      key: 'weight', label: 'Weight', numeric: true, value: (row) => row.weight, cell: (row) => formatInstrumentValue(row.weight, WEIGHT),
      drawing: (row) => <span data-bar="" aria-hidden="true"><i style={{ width: `${(Math.max(0, row.weight) / most) * 100}%` }} /></span>,
    },
    ...drawn(columns.filter((column) => !column.beside)),
  ]
  const values = (key: string) => [...new Set([...rows, ...others].map((row) => String(row.cells[key] ?? NOT_KNOWN)))].sort((a, b) => Number(a === NOT_KNOWN) - Number(b === NOT_KNOWN) || a.localeCompare(b))

  const reads = more ? (
    <div className={styles.more} aria-live="polite">
      {more.failed
        ? <StatePrompt id="company.failed" params={{ ticker: 'The next rows' }} actions={(copy) => <Button size="sm" onClick={words ? more.onAll : more.onNext} data-analytics-id="members_more_retry">{copy.primary}</Button>} />
        : <Button variant="secondary" size="sm" disabled={more.busy} onClick={words ? more.onAll : more.onNext} data-analytics-id="members_more">{more.busy ? 'Loading' : words ? `Search all ${whole.toLocaleString('en-US')}` : `Show ${more.next.toLocaleString('en-US')} more`}</Button>}
    </div>
  ) : null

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
        <p className={styles.count} aria-live="polite">{(found.length + smaller).toLocaleString('en-US')}{words ? (more ? ` found in the largest ${rows.length.toLocaleString('en-US')}` : ' found') : ' in all'} · {formatInstrumentValue(total(found) + total(small), { kind: 'percent', part: true })} of the weight</p>
      </div>
      {found.length === 0 ? (
        <>
          <p className={styles.none}>{smaller > 0 ? (more ? `All ${smaller.toLocaleString('en-US')} are further down the list.` : `All ${smaller.toLocaleString('en-US')} are too small to list.`) : `No ${itemName.toLowerCase()} matches${more ? ' among the largest' : ''}.`}</p>
          {reads}
        </>
      ) : (
        <SortTable
          ariaLabel={ariaLabel} first="weight" phone={phone} rows={found} rowKey={(row) => row.key} columns={shown}
          more={reads}
          last={smaller > 0 ? { name: `${smaller.toLocaleString('en-US')} smaller`, weight: formatInstrumentValue(total(small), WEIGHT) } : undefined}
        />
      )}
    </div>
  )
}
