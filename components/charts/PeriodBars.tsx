'use client'

import { useCallback, useMemo, useState, type KeyboardEvent, type PointerEvent } from 'react'
import ChartContainer from '@/components/charts/ChartContainer'
import ChartTable from '@/components/charts/ChartTable'
import shades from '@/components/charts/PartShades.module.css'
import temporal from '@/components/charts/TemporalLineChart.module.css'
import { Reading, stepKey, useDismiss, type ReadingRow } from '@/components/charts/chartKit'
import MissingValue from '@/components/ui/MissingValue'
import type { PeriodItem } from '@/lib/instruments/charts-market'
import { domainOf, everyNth, niceTicks, scaleOf } from '@/lib/instruments/charts-time-geometry'
import { formatAxisValue, formatInstrumentValue, formatSignedInstrumentValue } from '@/lib/instruments/format'
import { splitSpans } from '@/lib/instruments/parts'
import type { InstrumentUnit } from '@/lib/instruments/view'
import { cn } from '@/lib/utils'
import styles from './PeriodBars.module.css'

/**
 * One column for each period from a zero line: two to six signed parts stacked, with a mark
 * on what they come to (`stacked`), or up to three beside each other (`grouped`).
 *
 * `ReportedBars` draws a company's reported years; `SplitBar` one total. This one is for a
 * total that is made again every week, quarter or year, on both sides of zero.
 *
 * Reading: hover, tap, or the arrow keys. A narrow plot keeps the latest periods whose
 * columns have room; the table keeps them all.
 *
 * Usage: `<PeriodBars ariaLabel="Demand by buyer" unit={unit} series={['Jewellery', 'Funds']} items={quarters} totalLabel="All buyers" />`
 */
export default function PeriodBars({ items: all, series, unit, ariaLabel, layout = 'stacked', signed = false, totalLabel, tickLabel, itemName = 'Period', height = '15rem', shadeFrom = 0 }: {
  /** Oldest first. */
  items: readonly PeriodItem[]
  /** Names of the parts, in the order of `values`. */
  series: readonly string[]
  unit: InstrumentUnit
  ariaLabel: string
  layout?: 'stacked' | 'grouped'
  /** Values are changes, written with their sign. */
  signed?: boolean
  totalLabel?: string
  tickLabel?: string
  itemName?: string
  /** Least height of the plot; it grows with its panel. */
  height?: string
  /** The shade of the first part, so that one part shown alone keeps its own. */
  shadeFrom?: number
}) {
  const [index, setIndex] = useState<number | null>(null)
  const clear = useCallback(() => setIndex(null), [])
  const ref = useDismiss<HTMLDivElement>(index !== null, clear)
  const grouped = layout === 'grouped'
  const stacks = useMemo(() => all.map((item) => splitSpans(item.values.map((value) => value ?? 0))), [all])
  const [floor, ceiling] = useMemo(() => {
    const sizes = all.flatMap((item, order) => [
      ...(grouped ? item.values.flatMap((value) => (value === null ? [] : [value])) : [stacks[order].low, stacks[order].high]),
      ...(item.total === undefined ? [] : [item.total]), ...(item.tick === undefined ? [] : [item.tick]),
    ])
    const [low, high] = domainOf([0, ...sizes], 0.06)
    return [sizes.some((size) => size < 0) ? low : 0, sizes.some((size) => size > 0) ? high : 0] as const
  }, [all, stacks, grouped])
  const write = (value: number) => (signed ? formatSignedInstrumentValue(value, unit) : formatInstrumentValue(value, unit))
  const rowsOf = (item: PeriodItem): ReadingRow[] => [
    ...item.values.map((value, part) => ({
      key: String(part), value: value === null ? item.missing ?? 'Not known' : write(value),
      label: series[part],
    })),
    ...(item.total === undefined || !totalLabel ? [] : [{ key: 'total', label: totalLabel, look: 'inkRing' as const, value: write(item.total) }]),
    ...(item.tick === undefined || !tickLabel ? [] : [{ key: 'tick', label: tickLabel, look: 'ink' as const, value: write(item.tick) }]),
  ]
  const last = all.length - 1
  const spoken = (at: number) => (all[at] ? `${all[at].name ?? all[at].label}: ${rowsOf(all[at]).map((row) => `${row.label} ${String(row.value)}`).join(', ')}` : '')
  return (
    <div className={styles.root} data-fills="">
      {series.length > 1 || totalLabel || tickLabel ? (
        <ul className={styles.legend} aria-label="Columns">
          {series.map((label, part) => <li key={label}><i className={cn(shades.shade, shades.swatch)} data-shade={part + shadeFrom} aria-hidden="true" />{label}</li>)}
          {totalLabel ? <li><i className={styles.totalKey} aria-hidden="true" />{totalLabel}</li> : null}
          {tickLabel ? <li><i className={styles.tickKey} aria-hidden="true" />{tickLabel}</li> : null}
        </ul>
      ) : null}
      <div
        ref={ref}
        className={styles.plot}
        style={{ minHeight: height }}
        role="slider"
        tabIndex={0}
        aria-label={ariaLabel}
        aria-valuemin={0}
        aria-valuemax={Math.max(0, last)}
        aria-valuenow={index ?? Math.max(0, last)}
        aria-valuetext={spoken(index ?? last)}
        onKeyDown={(event: KeyboardEvent) => {
          const next = stepKey(event, index, all.length)
          if (next !== undefined) setIndex(next)
        }}
        onBlur={clear}
        data-swipe-ignore=""
      >
        <ChartContainer className={styles.container} loadingText="">
          {({ width, height: tall }) => {
            const compact = width <= 519
            const ticks = niceTicks(floor, ceiling, compact ? 4 : 5)
            const right = Math.max(0, ...ticks.map((tick) => formatAxisValue(tick, unit).length)) * (compact ? 7.9 : 7.3) + 12
            const box = { left: 4, right: width - right, top: 8, bottom: tall - 24 }
            // No more columns than the width can carry: the latest stay.
            const room = Math.max(4, Math.floor((box.right - box.left) / (grouped ? 11 * series.length : 11)))
            const from = Math.max(0, all.length - room)
            const items = all.slice(from)
            const y = scaleOf(floor, ceiling, box.bottom, box.top)
            const slot = (box.right - box.left) / items.length
            const wide = Math.min(grouped ? 34 * series.length : 52, slot * (items.length > 30 ? 0.78 : 0.62))
            const middle = (order: number) => box.left + slot * (order + 0.5)
            const labelWide = Math.max(...items.map((item) => item.label.length)) * 6.8 + 12
            const labels = everyNth(items.map((item, order) => ({ item, order })), Math.max(2, Math.floor((box.right - box.left) / labelWide)))
            const at = index === null || index < from ? null : index - from
            const read = (event: PointerEvent<SVGRectElement>) => {
              const frame = event.currentTarget.getBoundingClientRect()
              setIndex(from + Math.max(0, Math.min(items.length - 1, Math.floor(((event.clientX - frame.left) / frame.width) * items.length))))
            }
            const rect = (key: number, x: number, w: number, a: number, b: number) => (
              <rect key={key} x={x} width={Math.max(1, w)} y={y(Math.max(a, b))} height={Math.max(0.75, Math.abs(y(a) - y(b)))} rx={Math.min(2, w / 4)} className={cn(shades.shade, styles.bar)} data-shade={key + shadeFrom} />
            )
            const top = (order: number) => y(Math.max(0, grouped ? Math.max(...items[order].values.map((value) => value ?? 0)) : stacks[from + order].high))
            return (
              <div className={styles.canvas}>
                <svg width={width} height={tall} className={styles.svg} aria-hidden="true">
                  {ticks.filter((tick) => tick !== 0).map((tick) => <line key={tick} x1={box.left} x2={box.right} y1={y(tick)} y2={y(tick)} className={temporal.gridLine} />)}
                  {ticks.map((tick) => <text key={tick} x={width - 2} y={y(tick) + 4} textAnchor="end" className={temporal.axisValue}>{formatAxisValue(tick, unit)}</text>)}
                  {at === null ? null : <rect x={middle(at) - slot / 2} y={box.top} width={slot} height={box.bottom - box.top} className={styles.lit} />}
                  {items.map((item, order) => (
                    <g key={item.key}>
                      {grouped
                        ? item.values.map((value, part) => (value === null ? null : rect(part, middle(order) - wide / 2 + (wide / series.length) * part, wide / series.length - (wide > 14 ? 2 : 0.5), 0, value)))
                        : stacks[from + order].spans.map((span, part) => (item.values[part] ? rect(part, middle(order) - wide / 2, wide, span.from, span.to) : null))}
                      {item.tick === undefined ? null : <line x1={middle(order) - wide / 2 - 2} x2={middle(order) + wide / 2 + 2} y1={y(item.tick)} y2={y(item.tick)} className={styles.tick} />}
                      {item.total === undefined ? null : <circle cx={middle(order)} cy={y(item.total)} r={wide > 16 ? 4.5 : 3} className={styles.total} />}
                    </g>
                  ))}
                  <line x1={box.left} x2={box.right} y1={y(0)} y2={y(0)} className={styles.zero} />
                  {labels.map(({ item, order }) => {
                    const half = (item.label.length * 6.8) / 2
                    return <text key={item.key} x={Math.max(half, Math.min(width - half, middle(order)))} y={tall - 5} textAnchor="middle" className={temporal.axisLabel}>{item.label}</text>
                  })}
                  <rect
                    x={box.left}
                    y={0}
                    width={Math.max(1, box.right - box.left)}
                    height={tall}
                    fill="transparent"
                    onPointerDown={read}
                    onPointerMove={read}
                    onPointerLeave={(event) => { if (event.pointerType === 'mouse') clear() }}
                  />
                </svg>
                {at === null ? null : <Reading at={{ x: middle(at), y: top(at) }} bounds={{ width, height: tall }} title={items[at].name ?? items[at].label} rows={rowsOf(items[at])} />}
              </div>
            )
          }}
        </ChartContainer>
      </div>
      <ChartTable
        caption={ariaLabel}
        head={[itemName, ...series, ...(totalLabel ? [totalLabel] : []), ...(tickLabel ? [tickLabel] : [])]}
        rows={() => [...all].reverse().map((item) => ({
          key: item.key,
          cells: [
            item.name ?? item.label,
            ...item.values.map((value, part) => (value === null ? <MissingValue key={part} variant="label" reason={item.missing ?? 'Not known'} /> : write(value))),
            ...(totalLabel ? [item.total === undefined ? '' : write(item.total)] : []),
            ...(tickLabel ? [item.tick === undefined ? '' : write(item.tick)] : []),
          ],
        }))}
      />
    </div>
  )
}
