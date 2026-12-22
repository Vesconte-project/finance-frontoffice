'use client'

import { useMemo } from 'react'
import { stackLabels } from '@/lib/chart-labels'
import { pointed, useAccountsReading } from './AccountsReading'
import { HEIGHT, LINES, STACK, YEARS, heightOf, shareOf, type Unit } from './accounts'
import { useTweened } from './useTweened'
import styles from './YearSplit.module.css'

const WIDTH = 344
const NODE = 12
const SALES_X = 22
const END_X = 288
const SPACE = 10
/** A line of a few pixels is still drawn as a line. */
const HAIR = 1.5

/** The readings stand at fixed heights, whatever the year; the bands do the moving. */
export const ROWS = [114, 198, 282, 366, 450] as const

function band(x1: number, top1: number, x2: number, top2: number, height: number): string {
  const mid = (x1 + x2) / 2
  return `M${x1},${top1}C${mid},${top1} ${mid},${top2} ${x2},${top2}V${top2 + height}C${mid},${top2 + height} ${mid},${top1 + height} ${x1},${top1 + height}Z`
}

/**
 * How far the drawing is from dollars to shares, the height of the year, and per line: where it leaves sales,
 * how much of them it is, and where it lands, as near its reading as the others allow.
 */
function geometryOf(index: number, unit: Unit): number[] {
  const height = heightOf(YEARS[index], unit)
  const sizes = LINES.map(({ key }) => shareOf(YEARS[index], key) * height)
  const landed = stackLabels(sizes.map((size, row) => ({ key: LINES[row].key, at: ROWS[row], size: Math.max(HAIR, size) })), { min: 14, max: HEIGHT, gap: SPACE })
  let source = HEIGHT - height
  return [unit === 'Amount' ? 0 : 1, height, ...sizes.flatMap((size, row) => {
    const from = source
    source += size
    return [from, size, landed[row].placed - Math.max(HAIR, size) / 2]
  })]
}

/** The record is 640 of these units wide and ends where the split begins. */
const RECORD = 640

/** The year on show opens into its five lines, on the record's own scale. `column` is where its column ends, as a part of the record. */
export default function YearSplit({ unit, column }: { unit: Unit; column: number }) {
  const { shown, line, near, setLine, setNear } = useAccountsReading()
  const target = useMemo(() => geometryOf(shown, unit), [shown, unit])
  const [whole, height, ...rest] = useTweened(target)
  const level = HEIGHT - height
  // The columns change height only with the unit; a new year's column already stands, and the line settles from it.
  const dollars = heightOf(YEARS[shown], 'Amount')
  const top = HEIGHT - dollars - (STACK - dollars) * whole

  return (
    <svg className={styles.split} viewBox={`0 0 ${WIDTH} ${HEIGHT}`} preserveAspectRatio="none" aria-hidden="true" focusable="false">
      <path className={styles.level} d={`M${(column - 1) * RECORD},${top}L${SALES_X},${level}`} />
      <path className={styles.level} d={`M0,${HEIGHT}H${SALES_X}`} data-base="" />
      <rect className={styles.sales} x={SALES_X} y={level} width={NODE} height={height} />
      {LINES.map(({ key, role }, row) => {
        const [source, size, node] = rest.slice(row * 3, row * 3 + 3)
        const drawn = Math.max(HAIR, size)
        const from = Math.min(node + drawn - Math.min(5, drawn / 2), Math.max(node + Math.min(5, drawn / 2), ROWS[row]))
        const x = END_X + NODE + 3, end = WIDTH - 2
        return (
          <g key={key} className={styles.flow} data-role={role} data-state={key === line ? 'chosen' : key === near ? 'near' : undefined} onClick={() => setLine(key)} onPointerMove={(event) => pointed(event) && setNear(key)} onPointerLeave={() => setNear(null)}>
            <path className={styles.band} d={band(SALES_X + NODE, Math.min(source, HEIGHT - drawn), END_X, node, drawn)} />
            <rect className={styles.node} x={END_X} y={node} width={NODE} height={drawn} />
            <path className={styles.thread} d={`M${x},${from}C${(x + end) / 2},${from} ${(x + end) / 2},${ROWS[row]} ${end},${ROWS[row]}`} />
          </g>
        )
      })}
    </svg>
  )
}
