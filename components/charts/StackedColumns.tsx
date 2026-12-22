'use client'

import { useCallback, useState, type KeyboardEvent, type PointerEvent } from 'react'
import ChartContainer from '@/components/charts/ChartContainer'
import shades from '@/components/charts/PartShades.module.css'
import { placeXLabels } from '@/components/charts/TemporalLineChart'
import temporal from '@/components/charts/TemporalLineChart.module.css'
import ChartTable from '@/components/charts/ChartTable'
import { ChartLegend, Reading, stepKey, useDismiss } from '@/components/charts/chartKit'
import MissingValue from '@/components/ui/MissingValue'
import type { ColumnPeriod, ColumnSeries } from '@/lib/instruments/charts-funds'
import { niceTicks, pathOf, scaleOf } from '@/lib/instruments/charts-time-geometry'
import { formatAxisValue, formatInstrumentValue, formatSignedInstrumentValue } from '@/lib/instruments/format'
import { partShades } from '@/lib/instruments/parts'
import type { InstrumentUnit } from '@/lib/instruments/view'
import styles from './StackedColumns.module.css'

/**
 * One column for each year or date, made of its parts. `stack` puts them on each other,
 * `side` stands signed parts beside each other with a mark at their sum. A line can run over
 * a stack, for the same amounts on another basis (after inflation).
 *
 * Reading: hover, tap, or the arrow keys. A period still running, or an estimate, is hollow.
 * Narrow: the same columns, thinner, with fewer names under them.
 *
 * Usage: `<StackedColumns ariaLabel="Payouts by year" unit={unit} series={quarters} columns={years} line="After inflation" />`
 */
export default function StackedColumns({ series, columns, unit, ariaLabel, mode = 'stack', line, max, periodName = 'Year', totalName = 'Total' }: {
  series: readonly ColumnSeries[]
  /** Oldest first, up to about 40. */
  columns: readonly ColumnPeriod[]
  unit: InstrumentUnit
  ariaLabel: string
  mode?: 'stack' | 'side'
  /** Names the line drawn from each column's `line`. */
  line?: string
  /** Fixes the top of the scale, for columns moved by a date. */
  max?: number
  periodName?: string
  totalName?: string
}) {
  const [index, setIndex] = useState<number | null>(null)
  const clear = useCallback(() => setIndex(null), [])
  const ref = useDismiss<HTMLDivElement>(index !== null, clear)
  if (columns.length === 0) return <MissingValue variant="label" subject={ariaLabel} reason="Not known" />

  const side = mode === 'side'
  const shade = partShades(series)
  const text = (value: number) => (side ? formatSignedInstrumentValue(value, unit) : formatInstrumentValue(value, unit))
  const heights = columns.map((column) => column.values.reduce<number>((sum, value) => sum + Math.max(0, value ?? 0), 0))
  const all = side ? columns.flatMap((column) => [...column.values.map((value) => value ?? 0), column.total ?? 0]) : [...heights, ...columns.map((column) => column.line ?? 0)]
  const whole = unit.kind === 'percent' && !side && heights.every((height) => Math.abs(height - 100) < 0.5)
  const high = whole ? 100 : max ?? Math.max(...all, 0) * (side ? 1.08 : 1.04), low = Math.min(...all, 0) * 1.08
  const rowsOf = (column: ColumnPeriod) => [
    ...series.flatMap((item, order) => (column.values[order] === null || (column.values[order] === 0 && !side) ? [] : [{ key: item.key, label: item.name, value: text(column.values[order]!) }])),
    ...(column.total === undefined || whole ? [] : [{ key: 'total', label: totalName, value: text(column.total) }]),
    ...(line && typeof column.line === 'number' ? [{ key: 'line', label: line, value: text(column.line), look: 'ink' as const }] : []),
  ]
  const titleOf = (column: ColumnPeriod) => `${column.name ?? column.label}${column.open ? `, ${column.open}` : ''}`
  const spoken = (column: ColumnPeriod) => `${titleOf(column)}: ${rowsOf(column).map((row) => `${row.label} ${row.value}`).join(', ')}`

  return (
    <div className={styles.root}>
      <div className={styles.keys}>
        <ul className={styles.legend} aria-label="Parts">
          {series.map((item, order) => <li key={item.key}><i className={`${shades.shade} ${shades.swatch}`} data-shade={shade[order]} aria-hidden="true" />{item.name}</li>)}
          {side ? <li><i className={styles.sumKey} aria-hidden="true" />{totalName}</li> : null}
        </ul>
        {line ? <ChartLegend items={[{ key: 'line', label: line, look: 'ink' }]} /> : null}
      </div>
      <div
        ref={ref}
        className={styles.plot}
        role="slider"
        tabIndex={0}
        aria-label={ariaLabel}
        aria-valuemin={0}
        aria-valuemax={columns.length - 1}
        aria-valuenow={index ?? columns.length - 1}
        aria-valuetext={spoken(columns[index ?? columns.length - 1])}
        onKeyDown={(event: KeyboardEvent) => {
          const next = stepKey(event, index, columns.length)
          if (next !== undefined) setIndex(next)
        }}
        onBlur={clear}
        data-swipe-ignore=""
      >
        <ChartContainer className={styles.container} loadingText="">
          {({ width, height }) => {
            const compact = width <= 519
            const ticks = whole ? [0, 50, 100] : niceTicks(low, high, compact ? 4 : 5)
            const gutter = Math.max(...ticks.map((tick) => formatAxisValue(tick, unit).length)) * 7.6 + 10
            const box = { left: 2, right: width - gutter, top: 8, bottom: height - 26 }
            const y = scaleOf(low, high, box.bottom, box.top)
            const step = (box.right - box.left) / columns.length
            const wide = Math.min(56, Math.max(2, step * (step > 14 ? 0.68 : 0.8)))
            const centre = (at: number) => box.left + (at + 0.5) * step
            const every = Math.max(1, Math.ceil(columns.length / Math.floor((box.right - box.left) / 44)))
            const names = placeXLabels(
              columns.flatMap((column, at) => ((columns.length - 1 - at) % every === 0 ? [{ index: at, label: column.label }] : [])),
              columns.map((column, at) => ({ date: column.key, x: centre(at) })), box.left, box.right - box.left,
            )
            const read = (event: PointerEvent<SVGRectElement>) => {
              const frame = event.currentTarget.getBoundingClientRect()
              setIndex(Math.max(0, Math.min(columns.length - 1, Math.floor(((event.clientX - frame.left) / frame.width) * columns.length))))
            }
            const lined = columns.flatMap((column, at) => (typeof column.line === 'number' ? [{ x: centre(at), y: y(column.line) }] : []))
            const part = (key: string, order: number, x: number, from: number, to: number, size: number, open: boolean, kind?: string) => (
              <rect key={key} x={x} y={Math.min(y(from), y(to))} width={size} height={Math.max(0.75, Math.abs(y(from) - y(to)) - (side ? 0 : 1))} rx={size > 8 ? 1.5 : 0} className={`${shades.shade} ${styles.part}`} data-shade={shade[order]} data-open={open || undefined} data-kind={kind} />
            )
            return (
              <div className={styles.canvas} data-chart-variant={compact ? 'compact' : 'wide'}>
                <svg width={width} height={height} className={styles.svg} aria-hidden="true">
                  {ticks.map((tick) => (
                    <g key={tick}>
                      <line x1={box.left} x2={box.right} y1={y(tick)} y2={y(tick)} className={tick === 0 ? styles.zero : temporal.gridLine} />
                      <text x={width - 2} y={y(tick) + 4} textAnchor="end" className={temporal.axisValue}>{formatAxisValue(tick, unit)}</text>
                    </g>
                  ))}
                  {columns.map((column, at) => {
                    const left = centre(at) - wide / 2, open = Boolean(column.open)
                    let sum = 0
                    return (
                      <g key={column.key} className={styles.column} data-dim={index !== null && index !== at ? 'true' : undefined}>
                        {side
                          ? column.values.map((value, order) => (value === null ? null : part(series[order].key, order, left + (wide / series.length) * order, 0, value, wide / series.length - (wide > 12 ? 1 : 0), open)))
                          : column.values.map((value, order) => {
                            if (!value) return null
                            const from = sum
                            sum += value
                            return part(series[order].key, order, left, from, sum, wide, open, series[order].kind)
                          })}
                        {side && column.total !== undefined ? <line x1={left - 2} x2={left + wide + 2} y1={y(column.total)} y2={y(column.total)} className={styles.sum} /> : null}
                      </g>
                    )
                  })}
                  {lined.length > 1 ? <><path d={pathOf(lined)} className={styles.halo} /><path d={pathOf(lined)} className={styles.line} /></> : null}
                  {names.map(({ key, x, label }) => <text key={key} x={x} y={height - 6} textAnchor="middle" className={temporal.axisLabel}>{label}</text>)}
                  <rect x={box.left} y={0} width={Math.max(1, box.right - box.left)} height={height} fill="transparent" onPointerDown={read} onPointerMove={read} onPointerLeave={(event) => { if (event.pointerType === 'mouse') clear() }} />
                </svg>
                {index !== null ? <Reading at={{ x: centre(index), y: Math.max(40, y(side ? Math.max(0, columns[index].total ?? 0) : heights[index])) }} bounds={{ width, height }} title={titleOf(columns[index])} rows={rowsOf(columns[index])} /> : null}
              </div>
            )
          }}
        </ChartContainer>
      </div>
      <ChartTable
        caption={ariaLabel}
        head={[periodName, ...series.map((item) => item.name), ...(whole ? [] : [totalName]), ...(line ? [line] : [])]}
        rows={() => [...columns].reverse().map((column) => ({
          key: column.key,
          cells: [titleOf(column), ...column.values.map((value) => (value === null ? <MissingValue key="none" reason="Not paid" /> : text(value))), ...(whole ? [] : [column.total === undefined ? '' : text(column.total)]), ...(line ? [typeof column.line === 'number' ? text(column.line) : ''] : [])],
        }))}
      />
    </div>
  )
}
