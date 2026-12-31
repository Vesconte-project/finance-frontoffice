'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import SortTable, { type SortColumn, type SortOrder } from '@/components/instruments/SortTable'
import Button from '@/components/ui/Button'
import Input from '@/components/ui/Input'
import MissingValue from '@/components/ui/MissingValue'
import Select from '@/components/ui/Select'
import StatePrompt from '@/components/ui/StatePrompt'
import { changeTone, formatInstrumentDate, formatInstrumentValue, formatSignedInstrumentValue } from '@/lib/instruments/format'
import { NOT_KNOWN, type MemberColumn, type MemberOthers, type MemberRow } from '@/lib/instruments/charts-funds'
import { sortRows } from '@/lib/instruments/rows'
import styles from './MembersTable.module.css'

const WEIGHT = { kind: 'percent', decimals: 2, part: true } as const
/** Rows a list that comes in parts draws, and how many each press adds: some have many thousands. */
const STEP = 100
const total = (items: readonly { weight: number }[]) => items.reduce((sum, item) => sum + item.weight, 0)

/**
 * Everything inside a fund or an index: found by name, kept by sector, country or grade, and
 * put in order by any column. Only the largest are listed; a filter's count and weight are
 * those of the whole group, the smaller ones included, and a last row says what they add.
 *
 * Usage: `<MembersTable ariaLabel="All holdings" columns={columns} rows={rows} others={others} itemName="Company" />`
 */
export default function MembersTable({ columns, rows, others, itemName, ariaLabel, counted = { what: '', whole: 'the weight' }, phone, more }: {
  columns: readonly MemberColumn[]
  /** Largest first. */
  rows: readonly MemberRow[]
  /** Those not listed, counted by the values the filters keep. */
  others: readonly MemberOthers[]
  /** "Company", "Bond". */
  itemName: string
  ariaLabel: string
  /** What the count is of, and what the weights are parts of: "shares", "the fund". */
  counted?: { what: string; whole: string }
  /** Rows a phone opens with. */
  phone?: number
  /** For a list that comes in parts: `read` brings rows until `enough` of them are here, or all. */
  more?: { read: (enough: (rows: readonly MemberRow[]) => boolean) => Promise<void>; busy: boolean; failed: boolean }
}) {
  const [term, setTerm] = useState('')
  const [kept, setKept] = useState<Readonly<Record<string, string>>>({})
  const filters = columns.filter((column) => column.filter)
  const words = term.trim().toLowerCase()
  const [order, setOrder] = useState<SortOrder>({ key: 'weight', down: true })
  /** Rows drawn at most. */
  const [limit, setLimit] = useState(more ? STEP : Infinity)
  const inside = useCallback((cells: Readonly<Record<string, unknown>>) => Object.entries(kept).every(([key, value]) => !value || (cells[key] ?? NOT_KNOWN) === value), [kept])
  const { found, small } = useMemo(() => ({
    found: rows.filter((row) => (!words || `${row.name} ${row.code ?? ''} ${row.also ?? ''}`.toLowerCase().includes(words)) && inside(row.cells)),
    // Those not listed have no name to search for.
    small: words ? [] : others.filter((group) => inside(group.cells)),
  }), [rows, others, words, inside])
  const whole = rows.length + others.reduce((sum, group) => sum + group.count, 0)
  const smaller = small.reduce((sum, group) => sum + group.count, 0)
  const most = rows.reduce((largest, row) => Math.max(largest, row.weight), 0) || 1
  const cell = (row: MemberRow, column: MemberColumn) => {
    const value = row.cells[column.key]
    if (value === null || value === undefined || value === NOT_KNOWN) return <MissingValue reason={row.missing ?? NOT_KNOWN} subject={`${row.name}, ${column.label}`} />
    if (column.date) return formatInstrumentDate(String(value).slice(0, 7))
    if (typeof value === 'string' || !column.unit) return value
    const written = (column.signed ? formatSignedInstrumentValue : formatInstrumentValue)(value, column.unit)
    return <span data-tone={column.signed === 'price' ? changeTone(written, 'price') : undefined}>{written}</span>
  }
  const columnsOf = (which: readonly MemberColumn[]) => which.map((column): SortColumn<MemberRow> => ({ key: column.key, label: column.label, numeric: Boolean(column.unit || column.date), upFirst: column.date, value: (row) => row.cells[column.key] ?? null, cell: (row) => cell(row, column) }))
  const shown: SortColumn<MemberRow>[] = [
    { key: 'name', label: itemName, value: (row) => row.name, cell: (row) => (row.href ? <Link prefetch={false} href={row.href}>{row.name}</Link> : row.name) },
    ...columnsOf(columns.filter((column) => column.beside)),
    {
      key: 'weight', label: 'Weight', numeric: true, value: (row) => row.weight, cell: (row) => formatInstrumentValue(row.weight, WEIGHT),
      drawing: (row) => <span data-bar="" aria-hidden="true"><i style={{ width: `${(Math.max(0, row.weight) / most) * 100}%` }} /></span>,
    },
    ...columnsOf(columns.filter((column) => !column.beside)),
  ]
  const values = useMemo(() => Object.fromEntries(columns.filter((column) => column.filter).map(({ key }) => [key, [...new Set([...rows, ...others].map((row) => String(row.cells[key] ?? NOT_KNOWN)))].sort((a, b) => Number(a === NOT_KNOWN) - Number(b === NOT_KNOWN) || a.localeCompare(b))])), [columns, rows, others])
  const by = shown.find((column) => column.key === order.key)!
  const drawn = sortRows(found, by.value!, order.down).slice(0, limit), left = found.length + smaller - drawn.length

  /** Where the reader was: a button that goes away, or is another one after the answer, does not take the place with it. */
  const reader = useRef<HTMLDivElement>(null), count = useRef<HTMLParagraphElement>(null), [answered, setAnswered] = useState(0)
  useEffect(() => {
    if (answered && document.activeElement === document.body) (reader.current?.querySelector('button') ?? count.current)?.focus({ preventScroll: true })
  }, [answered])
  async function press(all: boolean) {
    if (!more || more.busy) return
    const wanted = drawn.length + STEP
    if (all) await more.read(() => false)
    // With a filter, the rows it keeps are what is counted.
    else if (found.length < Math.min(wanted, found.length + smaller)) await more.read((here) => here.reduce((sum, row) => sum + Number(inside(row.cells)), 0) >= Math.min(wanted, found.length + smaller))
    if (!all) setLimit(wanted)
    setAnswered((times) => times + 1)
  }

  /** A name is searched in every row before more of those found are drawn. */
  const all = Boolean(words) && rows.length < whole
  const reads = more && (all || left > 0) ? (
    <div ref={reader} className={styles.more} aria-live="polite">
      {more.failed
        ? <StatePrompt id="company.failed" params={{ ticker: 'The next rows' }} actions={(copy) => <Button size="sm" onClick={() => press(all)} data-analytics-id="members_more_retry">{copy.primary}</Button>} />
        : <Button variant="secondary" size="sm" aria-disabled={more.busy} onClick={() => press(all)} data-analytics-id="members_more">{more.busy ? 'Loading' : all ? `Search all ${whole.toLocaleString('en-US')}` : `Show ${Math.min(STEP, left).toLocaleString('en-US')} more`}</Button>}
    </div>
  ) : null

  return (
    <div className={styles.root}>
      <div className={styles.controls}>
        <Input type="search" className={styles.search} placeholder={`Find a ${itemName.toLowerCase()}`} aria-label={`Find a ${itemName.toLowerCase()}`} value={term} onChange={(event) => setTerm(event.target.value)} autoComplete="off" />
        {filters.map((column) => (
          <Select key={column.key} className={styles.select} aria-label={column.label} value={kept[column.key] ?? ''} onChange={(event) => setKept({ ...kept, [column.key]: event.target.value })}>
            <option value="">{column.label}: all</option>
            {values[column.key].map((value) => <option key={value} value={value}>{value}</option>)}
          </Select>
        ))}
        <p ref={count} tabIndex={-1} className={styles.count} aria-live="polite">{(found.length + smaller).toLocaleString('en-US')}{counted.what && ` ${counted.what}`}{words ? (all ? ` found in the largest ${rows.length.toLocaleString('en-US')}` : ' found') : ' in all'} · {formatInstrumentValue(total(found) + total(small), { kind: 'percent', part: true })} of {counted.whole}</p>
      </div>
      {found.length === 0 ? (
        <>
          <p className={styles.none}>{smaller > 0 ? (more ? `All ${smaller.toLocaleString('en-US')} are further down the list.` : `All ${smaller.toLocaleString('en-US')} are too small to list.`) : `No ${itemName.toLowerCase()} matches${all ? ' among the largest' : ''}.`}</p>
          {reads}
        </>
      ) : (
        <SortTable
          ariaLabel={ariaLabel} phone={phone} rows={drawn} order={order} onOrder={setOrder} rowKey={(row) => row.key} columns={shown}
          more={reads}
          // In another order than the weight's, or with rows here that are not drawn, the rest are not the smaller ones.
          last={left > 0 ? { name: `${left.toLocaleString('en-US')} ${left === smaller ? 'smaller' : 'others'}`, weight: formatInstrumentValue(total(found) + total(small) - total(drawn), WEIGHT) } : undefined}
        />
      )}
    </div>
  )
}
