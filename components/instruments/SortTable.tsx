'use client'

import { useState, type ReactNode } from 'react'
import { ArrowDown, ArrowUp } from 'lucide-react'
import { ChoiceControl } from '@/components/instruments/Choice'
import ShowAll from '@/components/instruments/ShowAll'
import SortHead from '@/components/instruments/SortHead'
import { lateRows, sortRows, TABLE_FIRST, type SortValue } from '@/lib/instruments/rows'
import styles from './SortTable.module.css'

export type SortColumn<Row> = {
  key: string
  label: string
  /** Figures, set to the right. The largest comes first; words run from A to Z. */
  numeric?: boolean
  /** What the column is put in order by; null for a missing one, which goes last. Without it the column is only read. */
  value?: (row: Row) => SortValue
  /** The first press puts the smallest, or the nearest date, on top. */
  upFirst?: boolean
  cell: (row: Row) => ReactNode
  /** A small bar or line beside the figure, all rows on one scale. Drawn while the table is in this column's order. */
  drawing?: (row: Row) => ReactNode
}
export type SortOrder = { key: string; down: boolean }

const isDown = <Row,>(column: SortColumn<Row>) => Boolean(column.numeric) && !column.upFirst

/**
 * The site's table of many rows that the reader puts in order: members of a fund, companies
 * and countries. The first column names the row.
 *
 * Wide: the column heads sort. Narrow (under 44rem) there is no room for heads: an "Order"
 * choice stands in their place, a row writes its name and the figure it is in order by, and
 * every other figure under them with its label. Nothing is left out at any width.
 *
 * It opens on 15 rows, 8 on a phone. The table orders the rows itself, unless the page keeps
 * the order (`order` and `onOrder`) because the answer comes from elsewhere.
 *
 * Usage: `<SortTable ariaLabel="Countries" rows={rows} rowKey={(row) => row.key} columns={columns} first="value" />`
 */
export default function SortTable<Row>({ ariaLabel, columns, rows, rowKey, first, order: given, asked: wanted, onOrder, oneWay = false, wide = 15, phone = TABLE_FIRST, keep, last, more }: {
  ariaLabel: string
  /** The first one names the row. */
  columns: readonly SortColumn<Row>[]
  rows: readonly Row[]
  rowKey: (row: Row) => string
  /** The column it opens in the order of. */
  first?: string
  order?: SortOrder
  /** The column that was asked for, while its rows are on their way: the choice says it, and the heads and the bars stay with the order the rows are in. */
  asked?: string
  onOrder?: (order: SortOrder) => void
  /** Each column has one order only. */
  oneWay?: boolean
  /** Rows it opens with on a wide screen. */
  wide?: number
  /** And on a phone: fewer where a chart above already shows the first ones. */
  phone?: number
  /** Rows that are there from the start, wherever the order puts them: the page's own. */
  keep?: (row: Row) => boolean
  /** A closing row for what is not listed, by column. Drawn under the last row. */
  last?: Readonly<Record<string, ReactNode>>
  /** How to read on, for rows that are not here yet. */
  more?: ReactNode
}) {
  const sortable = columns.filter((column) => column.value)
  const start = sortable.find((column) => column.key === first) ?? sortable[0]
  const [own, setOwn] = useState<SortOrder>({ key: start.key, down: isDown(start) })
  const asked = given ?? own
  // A column that has since gone leaves the table in the order it opens with.
  const by = sortable.find((column) => column.key === asked.key) ?? start
  const down = by.key === asked.key ? asked.down : isDown(by)
  const shown = given ? rows : sortRows(rows, by.value!, down)
  const late = lateRows(shown.length, { first: phone, wide, ...(keep ? { keep: (index: number) => keep(shown[index]) } : {}) })
  const choose = (next: SortOrder) => (onOrder ? onOrder(next) : setOwn(next))
  const press = (column: SortColumn<Row>) => choose({ key: column.key, down: by.key === column.key && !oneWay ? !down : isDown(column) })
  // Under a phone's row names stand the other figures; the one it is in order by is beside the name.
  const lead = by.key === columns[0].key ? columns[1].key : by.key
  const Arrow = down ? ArrowDown : ArrowUp
  const turned = by.numeric ? (down ? 'Largest first' : 'Smallest first') : down ? 'Z to A' : 'A to Z'
  const cells = (cell: (column: SortColumn<Row>) => ReactNode, drawing?: (column: SortColumn<Row>) => ReactNode) => columns.map((column, index) => (index === 0
    ? <th key={column.key} scope="row" role="rowheader">{cell(column)}</th>
    : (
      <td key={column.key} role="cell" data-numeric={column.numeric || undefined} data-lead={column.key === lead || undefined}>
        <span className={styles.label}>{column.label}</span>
        <span className={styles.value}>{drawing?.(column)}<span>{cell(column)}</span></span>
      </td>
    )))

  return (
    <div className={styles.root}>
      <div className={styles.order}>
        <ChoiceControl listed label="Order" options={sortable.map((column) => ({ key: column.key, label: column.label }))} value={wanted ?? by.key} onChange={(key) => press(sortable.find((column) => column.key === key)!)} analyticsId="instrument_table_order" />
        {oneWay ? null : <button type="button" aria-label={turned} title={turned} onClick={() => choose({ key: by.key, down: !down })}><Arrow size={16} aria-hidden="true" /></button>}
      </div>
      <ShowAll late={late} more={more}>
        <table role="table" className={styles.table} aria-label={ariaLabel}>
          <thead role="rowgroup">
            <tr role="row">
              {columns.map((column) => (column.value
                ? <SortHead key={column.key} role="columnheader" data-numeric={column.numeric || undefined} sorted={by.key === column.key ? (down ? 'down' : 'up') : null} onSort={() => press(column)}>{column.label}</SortHead>
                : <th key={column.key} scope="col" role="columnheader" data-numeric={column.numeric || undefined}>{column.label}</th>))}
            </tr>
          </thead>
          <tbody role="rowgroup">
            {shown.map((row, index) => (
              <tr key={rowKey(row)} role="row" data-late={late[index]}>
                {cells((column) => column.cell(row), (column) => (column.key === by.key ? column.drawing?.(row) : null))}
              </tr>
            ))}
            {last && shown.length > 0 ? (
              <tr role="row" className={styles.last} data-late={late.at(-1)}>
                {columns.map((column, index) => (index === 0
                  ? <th key={column.key} scope="row" role="rowheader">{last[column.key]}</th>
                  : <td key={column.key} role="cell" data-numeric={column.numeric || undefined} data-empty={last[column.key] === undefined || undefined} data-lead={last[column.key] === undefined ? undefined : 'true'}>{last[column.key]}</td>))}
              </tr>
            ) : null}
          </tbody>
        </table>
      </ShowAll>
    </div>
  )
}
