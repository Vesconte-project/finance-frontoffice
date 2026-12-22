'use client'

import { useCallback, useMemo, useState, type KeyboardEvent, type PointerEvent } from 'react'
import ChartContainer from '@/components/charts/ChartContainer'
import ChartTable from '@/components/charts/ChartTable'
import temporal from '@/components/charts/TemporalLineChart.module.css'
import { ChartLegend, Reading, stepKey, useDismiss, type MarkLook } from '@/components/charts/chartKit'
import type { ColumnItem } from '@/lib/instruments/charts-rows'
import { domainOf, everyNth, niceTicks, scaleOf } from '@/lib/instruments/charts-time-geometry'
import { formatAxisValue, formatInstrumentValue, formatSignedInstrumentValue } from '@/lib/instruments/format'
import { splitSpans } from '@/lib/instruments/parts'
import type { InstrumentUnit } from '@/lib/instruments/view'
import styles from './Columns.module.css'

const LOOKS: readonly MarkLook[] = ['box', 'quietBox']

/** A column whose value is written and that has nothing more to say needs no reading. */
const complete = (column: ColumnItem) => column.tick === undefined && column.name === undefined && column.event === undefined

/**
 * Columns from a zero line: one for each period, horizon or outcome. A column can be a stack
 * of two signed parts, and carry a line across it for a second value (a month ago, wages).
 *
 * `ReportedBars` draws a company's reported years on fixed boxes and has no reading;
 * `MiniBars` is a card's summary. This one takes any unit, both sides of zero and long lists.
 *
 * Values are written over the columns while each has room for its own; past that they wait
 * for hover, tap or the arrow keys. `written="totals"` writes a stack's whole over it.
 *
 * With `onSelect` a column is chosen by a press or Enter, for a chart that leads a list; the
 * chosen one is marked. `tone="price"` colours a signed change of price up and down.
 *
 * Usage: `<Columns ariaLabel="Pace of prices" unit={{ kind: 'percent' }} series={['Yearly pace']} items={items} />`
 */
export default function Columns({ items, series, unit, ariaLabel, signed = false, tickLabel, height = '14rem', written = 'fit', domain, itemName = 'Period', reference, tone, eventLabel, selected, onSelect }: {
  items: readonly ColumnItem[]
  /** Names of the parts, one or two. */
  series: readonly [string] | readonly [string, string]
  unit: InstrumentUnit
  ariaLabel: string
  signed?: boolean
  /** Names the line across a column. */
  tickLabel?: string
  height?: string
  /** `never` where the value stands elsewhere. */
  written?: 'fit' | 'never' | 'totals'
  /** The scale two charts share. */
  domain?: readonly [number, number]
  itemName?: string
  reference?: { value: number; label: string }
  /** Up and down colours, for a change of price only. */
  tone?: 'price'
  /** Names the mark over a column with an `event`. */
  eventLabel?: string
  selected?: string
  onSelect?: (key: string) => void
}) {
  const [index, setIndex] = useState<number | null>(null)
  const clear = useCallback(() => setIndex(null), [])
  const ref = useDismiss<HTMLDivElement>(index !== null, clear)
  const stacks = useMemo(() => items.map((item) => splitSpans(item.values)), [items])
  const [floor, ceiling] = useMemo(() => {
    if (domain) return domain
    const [low, high] = domainOf([0, ...stacks.flatMap((stack) => [stack.low, stack.high]), ...items.flatMap((item) => (item.tick === undefined ? [] : [item.tick])), ...(reference ? [reference.value] : [])], 0.02)
    return [low < -1e-9 && stacks.some((stack) => stack.low < 0) ? low : 0, high] as const
  }, [stacks, items, domain, reference])
  const write = (value: number) => (signed ? formatSignedInstrumentValue(value, unit) : formatInstrumentValue(value, unit))
  const shown = index === null ? null : items[index]
  const rowsOf = (item: ColumnItem) => [
    ...item.values.map((value, part) => ({ key: String(part), label: series[part], look: series.length > 1 ? LOOKS[part] : undefined, value: write(value) })),
    ...(item.tick === undefined || !tickLabel ? [] : [{ key: 'tick', label: tickLabel, look: 'ink' as const, value: write(item.tick) }]),
    ...(written === 'totals' && series.length > 1 ? [{ key: 'total', label: 'Together', value: write(item.values.reduce((sum, value) => sum + value, 0)) }] : []),
  ]
  const spoken = (at: number) => (items[at] ? `${items[at].name ?? items[at].label}: ${rowsOf(items[at]).map((row) => `${row.label} ${row.value}`).join(', ')}${items[at].event ? `, ${items[at].event}` : ''}` : '')
  const named = series.length > 1 || tickLabel || reference || eventLabel
  return (
    <div className={styles.root}>
      {named ? (
        <ChartLegend label="Columns" items={[
          ...(series.length === 1 && !tickLabel && !reference ? [] : series.map((label, part) => ({ key: label, label, look: LOOKS[part] }))),
          ...(tickLabel ? [{ key: 'tick', label: tickLabel, look: 'ink' as const }] : []),
          ...(reference ? [{ key: 'reference', label: reference.label, look: 'reference' as const }] : []),
          ...(eventLabel ? [{ key: 'event', label: eventLabel, look: 'diamond' as const }] : []),
        ]} />
      ) : null}
      <div
        ref={ref}
        className={styles.plot}
        style={{ height }}
        role="slider"
        tabIndex={0}
        aria-label={ariaLabel}
        aria-valuemin={0}
        aria-valuemax={Math.max(0, items.length - 1)}
        aria-valuenow={index ?? Math.max(0, items.length - 1)}
        aria-valuetext={spoken(index ?? items.length - 1)}
        onKeyDown={(event: KeyboardEvent) => {
          if (onSelect && index !== null && (event.key === 'Enter' || event.key === ' ')) { event.preventDefault(); return onSelect(items[index].key) }
          const next = stepKey(event, index, items.length)
          if (next !== undefined) setIndex(next)
        }}
        onBlur={clear}
        data-swipe-ignore=""
      >
        <ChartContainer className={styles.container} loadingText="">
          {({ width, height: tall }) => {
            const compact = width <= 519
            const longest = Math.max(...stacks.map((stack) => write(stack.high + stack.low).length)) * 7.4 + 6
            const slotWide = (width - 8) / items.length
            const writes = (written === 'totals' || (written === 'fit' && series.length === 1)) && slotWide >= longest
            const head = eventLabel ? 14 : 0
            const ticks = writes ? [] : niceTicks(floor, ceiling, compact ? 3 : 4)
            const right = writes ? 4 : Math.max(0, ...ticks.map((tick) => formatAxisValue(tick, unit).length)) * (compact ? 7.9 : 7.3) + 12
            // Names of two words take two lines where one line would leave some out.
            const room = (width - 4 - right) / items.length
            const twoLines = items.length <= 8 && items.some((item) => item.label.includes(' ') && item.label.length * 6.6 + 6 > room)
            const box = { left: 4, right: width - right, top: (writes ? 22 : 8) + head, bottom: tall - 24 - (twoLines ? 14 : 0) - (writes && floor < 0 ? 16 : 0) }
            const y = scaleOf(floor, ceiling, box.bottom, box.top)
            const slot = (box.right - box.left) / items.length
            const bar = Math.max(0.5, Math.min(56, slot * (items.length > 30 ? 0.76 : 0.6)))
            const labelWide = twoLines ? 0 : Math.max(...items.map((item) => item.label.length)) * 6.6 + (items.length <= 8 ? 6 : 12)
            const labels = everyNth(items.map((item, order) => ({ item, order })), labelWide ? Math.max(2, Math.floor((box.right - box.left) / labelWide)) : items.length)
            const middle = (order: number) => box.left + slot * (order + 0.5)
            // A value stands on its own column; a line across the space it needs (its own, or the
            // chart's) lifts it.
            const line = reference ? y(reference.value) : null
            const valueAt = (order: number) => {
              const { low, high } = stacks[order], tick = items[order].tick
              const top = tick !== undefined && y(tick) > y(high) - 22 && y(tick) < y(high) ? y(tick) : y(high)
              const at = low < 0 ? y(low) + 15 : top - 7
              return line !== null && at > line - 4 && at < line + 14 ? line - 5 : at
            }
            const read = (event: PointerEvent<SVGRectElement>) => {
              const frame = event.currentTarget.getBoundingClientRect()
              setIndex(Math.max(0, Math.min(items.length - 1, Math.floor(((event.clientX - frame.left) / frame.width) * items.length))))
            }
            return (
              <div className={styles.canvas}>
                <svg width={width} height={tall} className={styles.svg} aria-hidden="true">
                  {ticks.filter((tick) => tick !== 0).map((tick) => (
                    <g key={tick}>
                      <line x1={box.left} x2={box.right} y1={y(tick)} y2={y(tick)} className={temporal.gridLine} />
                      <text x={width - 2} y={y(tick) + 4} textAnchor="end" className={temporal.axisValue}>{formatAxisValue(tick, unit)}</text>
                    </g>
                  ))}
                  {items.map((item, order) => (
                    <g key={item.key} className={styles.column} data-lit={order === index ? 'true' : undefined} data-quiet={item.quiet ? 'true' : undefined} data-chosen={item.key === selected ? 'true' : undefined} data-tone={tone && stacks[order].high + stacks[order].low !== 0 ? (stacks[order].high + stacks[order].low > 0 ? 'up' : 'down') : undefined}>
                      {item.event ? <path d={`M${middle(order)} 3l4.5 4.5l-4.5 4.5l-4.5 -4.5Z`} className={styles.event} /> : null}
                      {stacks[order].spans.map((span, part) => (
                        <rect key={part} x={middle(order) - bar / 2} width={bar} y={y(span.to)} height={Math.max(0.75, y(span.from) - y(span.to))} rx={Math.min(2, bar / 4)} data-part={series.length > 1 ? part : undefined} />
                      ))}
                      {item.tick === undefined ? null : <line x1={middle(order) - bar / 2 - Math.min(4, slot * 0.12)} x2={middle(order) + bar / 2 + Math.min(4, slot * 0.12)} y1={y(item.tick)} y2={y(item.tick)} className={styles.tick} />}
                    </g>
                  ))}
                  <line x1={box.left} x2={box.right} y1={y(0)} y2={y(0)} className={styles.zero} />
                  {reference ? <line x1={box.left} x2={box.right} y1={y(reference.value)} y2={y(reference.value)} className={styles.reference} /> : null}
                  {writes ? items.map((item, order) => <text key={item.key} x={middle(order)} y={valueAt(order)} textAnchor="middle" className={styles.value}>{write(stacks[order].high + stacks[order].low)}</text>) : null}
                  {labels.map(({ item, order }) => {
                    if (twoLines) {
                      const [first, ...rest] = item.label.split(' ')
                      return <text key={item.key} y={tall - 19} textAnchor="middle" className={temporal.axisLabel}><tspan x={middle(order)}>{first}</tspan><tspan x={middle(order)} dy={14}>{rest.join(' ')}</tspan></text>
                    }
                    const half = (item.label.length * 6.6) / 2
                    return <text key={item.key} x={Math.max(half, Math.min(width - half, middle(order)))} y={tall - 5} textAnchor="middle" className={temporal.axisLabel} data-chosen={item.key === selected ? 'true' : undefined}>{item.label}</text>
                  })}
                  <rect
                    x={box.left}
                    y={0}
                    width={Math.max(1, box.right - box.left)}
                    height={tall}
                    fill="transparent"
                    onPointerDown={read}
                    onClick={onSelect ? (event) => { const frame = event.currentTarget.getBoundingClientRect(); onSelect(items[Math.max(0, Math.min(items.length - 1, Math.floor(((event.clientX - frame.left) / frame.width) * items.length)))].key) } : undefined}
                    cursor={onSelect ? 'pointer' : undefined}
                    onPointerMove={read}
                    onPointerLeave={(event) => { if (event.pointerType === 'mouse') clear() }}
                  />
                </svg>
                {shown && index !== null && !(writes && complete(shown)) ? (
                  <Reading at={{ x: middle(index), y: y(stacks[index].high) }} bounds={{ width, height: tall }} title={shown.name ?? shown.label} rows={rowsOf(shown)} note={shown.event} />
                ) : null}
              </div>
            )
          }}
        </ChartContainer>
      </div>
      <ChartTable
        caption={ariaLabel}
        head={[itemName, ...series, ...(tickLabel ? [tickLabel] : []), ...(eventLabel ? [eventLabel] : [])]}
        rows={() => items.map((entry) => ({ key: entry.key, cells: [entry.name ?? entry.label, ...entry.values.map(write), ...(tickLabel ? [entry.tick === undefined ? '' : write(entry.tick)] : []), ...(eventLabel ? [entry.event ?? ''] : [])] }))}
      />
    </div>
  )
}
