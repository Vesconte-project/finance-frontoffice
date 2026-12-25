'use client'

import { lateRows } from '@/lib/instruments/rows'
import type { CSSProperties } from 'react'
import Link from 'next/link'
import { Reading, useCells } from '@/components/charts/chartKit'
import ShowAll from '@/components/instruments/ShowAll'
import MissingValue from '@/components/ui/MissingValue'
import type { HeatCell, HeatColumn, HeatRow, HeatScale } from '@/lib/instruments/charts-time'
import { strengthOf } from '@/lib/instruments/charts-time-geometry'
import { formatInstrumentDate, formatInstrumentValue, formatSignedInstrumentValue } from '@/lib/instruments/format'
import styles from './HeatStrip.module.css'

/** Past this many columns a cell has no room for its number. */
const WRITTEN = 14
/** The cells' width on the narrowest phone, what the rows' names take beside them, and a digit of 12 px. */
const NARROW = 272, NAMES = 48, DIGIT = 7

/**
 * A condition through time: one line for each year, country or part, one cell for each
 * month, week or payment. Three scales: an amount in one hue, a change around zero, or
 * named states told apart by shape. Up to 14 columns each cell writes its number.
 *
 * A single long history is given as one row a year, so a season reads down and a year
 * across. Narrow (under 32rem): the names of the rows move above their cells, which take
 * the whole width; short names (a year) stay beside them. Numbers that do not fit there
 * give way to a stronger shade, in the key too, with a shorter mark below zero, and a tap reads them.
 *
 * Reading: hover, tap or drag; arrow keys with one tab stop. A row's name can be a link.
 *
 * Usage: `<HeatStrip ariaLabel="Return by month" scale={{ kind: 'signed', unit, full: 8, tone: 'price' }} columns={months} rows={years} />`
 */
export default function HeatStrip({ rows, columns, scale, ariaLabel, valueLabel, endLabel, wide }: {
  rows: readonly HeatRow[]
  /** At most 60. */
  columns: readonly HeatColumn[]
  scale: HeatScale
  ariaLabel: string
  /** What a cell's number is, for the reading: "Above their average". */
  valueLabel?: string
  /** Names the facts at the end of the rows: "Year". */
  endLabel?: string
  /** Rows a list of pages opens with on a wide screen. All of them without it. */
  wide?: number
}) {
  const { ref, place, stop, handlers, home } = useCells({
    rows: rows.length,
    columns: columns.length,
    exists: (r, c) => Boolean(rows[r]?.cells[c]),
    rest: { r: 0, c: rows[0]?.cells.findIndex(Boolean) ?? 0 },
  })
  const written = scale.kind !== 'states' && columns.length <= WRITTEN
  const short = rows.every((row) => row.label.length <= 5)
  // Rows with pages of their own are a list, and a phone opens it on five; a scale is read whole.
  const late = !short && rows.some((row) => row.href) ? lateRows(rows.length, { wide }) : []
  const ends = rows.some((row) => row.end)
  // Columns some of which have no name are named where the page chose, such as each January by its year.
  const chosen = columns.some((column) => !column.label), step = chosen ? 1 : Math.ceil(columns.length / 13)
  const stateOf = (cell: HeatCell) => (scale.kind === 'states' ? scale.states.find((state) => state.key === cell.state) : undefined)
  const wordsOf = (cell: HeatCell): string | null => {
    if (scale.kind === 'states') return stateOf(cell)?.label ?? null
    if (cell.value === undefined) return null
    return scale.kind === 'signed' ? formatSignedInstrumentValue(cell.value, scale.unit) : formatInstrumentValue(cell.value, scale.unit)
  }
  const brief = (value: number) => {
    const size = Math.abs(value)
    const text = size.toFixed(size < 9.95 && scale.kind === 'signed' && !('decimals' in scale.unit && scale.unit.decimals === 0) ? 1 : 0)
    return Number(text) === 0 ? '0' : `${value < 0 ? '\u2212' : scale.kind === 'signed' ? '+' : ''}${text}`
  }
  const lookOf = (cell: HeatCell): { sign?: string; strength: number } => {
    if (scale.kind === 'states') return { strength: cell.strength ?? 1 }
    const value = cell.value ?? 0
    if (scale.kind === 'amount') return { sign: 'amount', strength: strengthOf(value - scale.min, scale.max - scale.min) }
    const side = value < 0 ? 'below' : value > 0 ? 'above' : 'zero'
    return { sign: `${scale.tone}-${side}`, strength: strengthOf(value, scale.full) }
  }
  const longest = written ? Math.max(0, ...rows.flatMap((row) => row.cells.map((cell) => (cell?.value === undefined ? 0 : brief(cell.value).length)))) : 0
  const tight = columns.length > 7 && (!written || (NARROW - (short ? NAMES : 0)) / columns.length < longest * DIGIT + 3)
  // A cell that carries a number stays light enough to read it on: 4.5:1 in both themes.
  const tint = (strength: number) => ({ '--tint': `${Math.round(8 + strength * (written ? 38 : 82))}%` }) as CSSProperties
  const titleOf = (row: HeatRow, c: number) => {
    const date = row.cells[c]?.date ?? columns[c].date
    return date ? formatInstrumentDate(date) : `${columns[c].label} ${row.label}`
  }
  const read = place ? { row: rows[place.r], cell: rows[place.r]?.cells[place.c] ?? null, c: place.c } : null
  const named = (row: HeatRow, c: number) => (short ? titleOf(row, c) : `${row.label}, ${titleOf(row, c)}`)

  return (
    <div className={styles.root} data-spread-path="" data-tight={tight ? 'true' : undefined} data-written={written ? 'true' : undefined} data-names={short ? 'beside' : 'above'} data-long-names={short && rows.some((row) => row.label.length === 5) ? 'true' : undefined}>
      <Key scale={scale} tint={tint} />
      <div ref={ref} className={styles.frame} data-spread-path="" {...handlers}>
        <ShowAll late={late} onFewer={home}>
          <table role="grid" aria-label={ariaLabel} className={styles.grid} data-spreads="" data-written={written ? 'true' : undefined} style={{ '--columns': columns.length, '--rows': rows.length + 1 } as CSSProperties}>
            <thead>
              <tr>
                <td className={styles.nameCell} />
                {columns.map((column, c) => (
                  <th key={column.key} scope="col" className={styles.column}>
                    {c % step === 0 ? <span className={styles.columnName} data-second={!chosen && (c / step) % 2 === 1 && !written ? 'true' : undefined} data-last={c > 0 && c === columns.length - 1 && !written ? 'true' : undefined}><span className={column.short ? styles.long : undefined}>{column.label}</span>{column.short ? <span className={styles.short} aria-hidden="true">{column.short}</span> : null}</span> : <span className="sr-only">{column.label}</span>}
                  </th>
                ))}
                {ends ? <th scope="col" className={styles.endHead}>{endLabel}</th> : null}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, r) => (
                <tr key={row.key} data-late={late[r]}>
                  <th scope="row" className={styles.nameCell}>{row.href ? <Link prefetch={false} href={row.href}>{row.label}</Link> : <span>{row.label}</span>}</th>
                  {columns.map((column, c) => {
                    const cell = row.cells[c]
                    if (!cell) return <td key={column.key} className={styles.void} />
                    const words = wordsOf(cell)
                    const look = lookOf(cell)
                    return (
                      <td
                        key={column.key}
                        role="gridcell"
                        className={styles.cell}
                        data-r={r}
                        data-c={c}
                        data-sign={words === null ? 'missing' : look.sign}
                        data-lit={place?.r === r && place.c === c ? 'true' : undefined}
                        tabIndex={stop.r === r && stop.c === c ? 0 : -1}
                        aria-label={`${named(row, c)}: ${words ?? cell.missing ?? 'Not known'}`}
                        style={words === null ? undefined : tint(look.strength)}
                      >
                        {words === null ? null : scale.kind === 'states'
                          ? <i className={styles.mark} data-mark={stateOf(cell)!.mark} aria-hidden="true" />
                          : written && cell.value !== undefined ? <span aria-hidden="true">{brief(cell.value)}</span> : null}
                      </td>
                    )
                  })}
                  {ends ? <td className={styles.end}>{row.endOf ? <small>{formatInstrumentDate(row.endOf)} </small> : null}{row.end}</td> : null}
                </tr>
              ))}
            </tbody>
          </table>
          {rows.map((row, r) => (row.note ? <p key={row.key} className={styles.note} data-late={late[r]}>{row.note}</p> : null))}
        </ShowAll>
        {place && read?.cell ? (
          <Reading
            at={place}
            bounds={place.bounds}
            title={named(read.row, read.c)}
            rows={[{ key: 'value', label: valueLabel, value: wordsOf(read.cell) ?? <MissingValue variant="label" reason={read.cell.missing ?? 'Not known'} /> }]}
            note={read.cell.note}
          />
        ) : null}
      </div>
    </div>
  )
}

function Key({ scale, tint }: { scale: HeatScale; tint: (strength: number) => CSSProperties }) {
  if (scale.kind === 'states') {
    return (
      <ul className={styles.key} aria-label="Marks">
        {scale.states.map((state) => <li key={state.key}><span className={styles.keyCell} style={tint(1)}><i className={styles.mark} data-mark={state.mark} aria-hidden="true" /></span>{state.label}</li>)}
      </ul>
    )
  }
  const amount = scale.kind === 'amount'
  const steps = amount ? [0, 0.25, 0.5, 0.75, 1] : [-1, -0.6, -0.2, 0.2, 0.6, 1]
  return (
    <p className={styles.key} aria-hidden="true">
      <span>{amount ? formatInstrumentValue(scale.min, scale.unit) : formatSignedInstrumentValue(-scale.full, scale.unit)}</span>
      <span className={styles.ramp}>
        {steps.map((step) => <i key={step} className={styles.rampStep} data-sign={amount ? 'amount' : `${scale.tone}-${step < 0 ? 'below' : 'above'}`} style={tint(Math.abs(step))} />)}
      </span>
      <span>{amount ? formatInstrumentValue(scale.max, scale.unit) : formatSignedInstrumentValue(scale.full, scale.unit)}</span>
    </p>
  )
}
