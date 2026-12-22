'use client'

import { useState, type PointerEvent } from 'react'
import { pointing } from './pointing'
import { useWidth } from './use-glide'
import styles from './Plate.module.css'

export type PlateColumn = { pieces: readonly { value: number; tone: string }[]; /** Under the column. */ label: string; /** What it says when it is read. */ said: string }

const HEAD = 32
const COLUMNS = 100
const FOOT = 22

/**
 * One of the table's rows of columns on its own: the columns, and a thread from one of them to
 * what it says. The mouse takes the thread along; at rest it hangs from the one the entry is about.
 */
export default function Plate({ columns, mark, first, last }: {
  columns: readonly PlateColumn[]
  /** The columns the entry is about, and what they say together. */
  mark: { from: number; to: number; said: string }
  first: string
  last: string
}) {
  const [width, ref] = useWidth(282)
  const [at, setAt] = useState<number | null>(null)
  const slot = width / columns.length, thick = Math.min(14, slot * 0.64)
  const tops = columns.map((column) => column.pieces.reduce((sum, piece) => sum + Math.max(0, piece.value), 0))
  const depths = columns.map((column) => column.pieces.reduce((sum, piece) => sum + Math.min(0, piece.value), 0))
  const high = Math.max(...tops), low = Math.min(...depths), scale = COLUMNS / (high - low)
  const base = HEAD + high * scale
  const from = at ?? mark.from, to = at === null ? mark.to : at + 1, middle = ((from + to) / 2) * slot
  const reach = base - Math.max(...tops.slice(from, to)) * scale
  const said = at === null ? mark.said : columns[at].said, wide = said.length * 7.4
  const move = (event: PointerEvent<HTMLElement>) => {
    if (pointing(event)) setAt(Math.max(0, Math.min(columns.length - 1, Math.floor((event.clientX - event.currentTarget.getBoundingClientRect().left) / slot))))
  }
  const under = at === null ? null : columns[at].label, half = (under?.length ?? 0) * 3.7
  const place = Math.max(half, Math.min(width - half, middle))
  return (
    <span ref={ref} className={styles.plate} onPointerMove={move} onPointerLeave={() => setAt(null)}>
      <svg width={width} height={HEAD + COLUMNS + FOOT} viewBox={`0 0 ${width} ${HEAD + COLUMNS + FOOT}`} aria-hidden="true" focusable="false">
        {columns.map((column, index) => {
          let up = base, down = base
          return (
            <g key={index} className={styles.column} data-read={(index >= from && index < to) || undefined}>
              {column.pieces.map((piece, place) => {
                const size = Math.abs(piece.value) * scale
                const y = piece.value < 0 ? down : (up -= size)
                if (piece.value < 0) down += size
                return <rect key={place} data-tone={piece.tone} x={index * slot + (slot - thick) / 2} y={y} width={thick} height={size} />
              })}
            </g>
          )
        })}
        <line className={styles.base} x1={0} x2={width} y1={base + 0.5} y2={base + 0.5} />
        <path className={styles.thread} d={to - from > 1 ? `M${from * slot + 1},${reach - 5}V${reach - 9}H${to * slot - 1}V${reach - 5}M${middle},${reach - 9}V19` : `M${middle},${reach - 3}V19`} />
        <text className={styles.said} x={Math.max(wide / 2, Math.min(width - wide / 2, middle))} y={13} textAnchor="middle">{said}</text>
        {under !== null && place - half < first.length * 7.4 + 8 ? null : <text className={styles.end} x={0} y={HEAD + COLUMNS + 17}>{first}</text>}
        {under !== null && place + half > width - last.length * 7.4 - 8 ? null : <text className={styles.end} x={width} y={HEAD + COLUMNS + 17} textAnchor="end">{last}</text>}
        {under === null ? null : <text className={styles.under} x={place} y={HEAD + COLUMNS + 17} textAnchor="middle">{under}</text>}
      </svg>
    </span>
  )
}
