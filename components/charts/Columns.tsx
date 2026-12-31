'use client'

import { useCallback, useMemo, useState, type KeyboardEvent, type MouseEvent } from 'react'
import ChartContainer from '@/components/charts/ChartContainer'
import ChartTable from '@/components/charts/ChartTable'
import shades from '@/components/charts/PartShades.module.css'
import { RecountMarks } from '@/components/charts/Recounted'
import temporal from '@/components/charts/TemporalLineChart.module.css'
import { ChartLegend, Reading, stepKey, useDismiss, type LegendItem, type MarkLook, type ReadingRow } from '@/components/charts/chartKit'
import MissingValue from '@/components/ui/MissingValue'
import type { ColumnItem, ColumnSeries } from '@/lib/instruments/charts-rows'
import { curveStretches, domainOf, everyNth, niceTicks, pathOf, scaleOf } from '@/lib/instruments/charts-time-geometry'
import { formatAxisValue, formatInstrumentValue, formatSignedInstrumentValue } from '@/lib/instruments/format'
import { orderedShades, partShades, splitSpans } from '@/lib/instruments/parts'
import type { InstrumentUnit } from '@/lib/instruments/view'
import styles from './Columns.module.css'

const LOOKS: readonly MarkLook[] = ['box', 'quietBox']

/** A column whose value is written and that has nothing more to say needs no reading. */
const complete = (column: ColumnItem) => column.tick === undefined && column.name === undefined && column.event === undefined && column.open === undefined

/** A period named by its last day ("Week to Jul 10, 2026") is that day in a range. */
const dayOf = (name: string) => name.split(' to ').at(-1)!

/**
 * Columns from a zero line: one for each period, horizon or outcome. A column is one value, a
 * stack of signed parts, or up to four values beside each other (`grouped`). It can carry what
 * its parts come to, a line across it for a second value (a month ago, the usual), and a line
 * can run over them all (the same amounts after inflation).
 *
 * `ReportedBars` draws a company's reported years on fixed boxes and has no reading;
 * `MiniBars` is a card's summary; `SplitBar` is one whole. This one takes any unit, both sides
 * of zero and long lists.
 *
 * One or two parts take the chapter's colour; three or more take the shades of `PartShades`.
 * Parts with an order of their own, such as grades, are `ordered`: one colour, light to strong.
 * The mark of a total is drawn only where the stack's own top does not show it. A period still
 * running, or an estimate, is hollow, and the line comes to it dashed, with a ring on it. Values are written over the columns while each has room
 * for its own; past that they wait for hover, tap or the arrow keys. `written="totals"` writes
 * a stack's whole over it.
 *
 * A column with `apart` is not of the same thing as those before it: a gap and a dashed line stand between them.
 *
 * With `onSelect` a column is chosen by a press or Enter, for a chart that leads a list; the
 * chosen one is marked. `tone="price"` colours a signed change of price up and down.
 *
 * Usage: `<Columns ariaLabel="Pace of prices" unit={{ kind: 'percent' }} series={['Yearly pace']} items={items} />`,
 * `<Columns ariaLabel="Demand by buyer" unit={unit} series={buyers} items={quarters} totalLabel="All buyers" history />`
 */
export default function Columns({ items: all, series, unit, ariaLabel, layout = 'stacked', signed = false, tickLabel, totalLabel, lineLabel, height = '14rem', fills = false, history = false, written = 'fit', domain, itemName = 'Period', reference, tone, eventLabel, shadeFrom, ordered = false, named = true, selected, onSelect }: {
  items: readonly ColumnItem[]
  /** Names of the parts, in the order of `values`. */
  series: readonly ColumnSeries[]
  unit: InstrumentUnit
  ariaLabel: string
  layout?: 'stacked' | 'grouped'
  /** Values are changes, written with their sign. */
  signed?: boolean
  /** Names the line across a column. */
  tickLabel?: string
  /** Names what the parts come to. */
  totalLabel?: string
  /** Names the line drawn from each item's `line`. */
  lineLabel?: string
  height?: string
  /** `height` is its least; it grows with its panel. */
  fills?: boolean
  /** Oldest first: a narrow plot keeps the latest whose columns have room, the range they cover stands over them, and the table starts with them. */
  history?: boolean
  /** `never` where the value stands elsewhere; `each` writes every bar of a group over it, where they have room. */
  written?: 'fit' | 'never' | 'totals' | 'each'
  /** The scale two charts share, or a chart keeps while a date moves it. */
  domain?: readonly [number, number]
  itemName?: string
  reference?: { value: number; label: string }
  /** Up and down colours, for a change of price only. */
  tone?: 'price'
  /** Names the mark over a column with an `event`. */
  eventLabel?: string
  /** The shade of the first part, so that one part shown alone keeps its own. */
  shadeFrom?: number
  /** The parts stand in an order, first the lightest: safest to weakest, youngest to oldest. */
  ordered?: boolean
  /** Off where a list beside the chart names the parts, in their shades. */
  named?: boolean
  selected?: string
  onSelect?: (key: string) => void
}) {
  const [index, setIndex] = useState<number | null>(null)
  const clear = useCallback(() => setIndex(null), [])
  const ref = useDismiss<HTMLDivElement>(index !== null, clear)
  const grouped = layout === 'grouped'
  const stacks = useMemo(() => all.map((item) => splitSpans(item.values.map((value) => value ?? 0))), [all])
  const top = (at: number) => (grouped ? Math.max(0, ...all[at].values.map((value) => value ?? 0)) : stacks[at].high)
  const whole = unit.kind === 'percent' && !grouped && !signed && series.length > 1 && stacks.every((stack) => stack.low === 0 && Math.abs(stack.high - 100) < 0.5)
  const [floor, ceiling] = useMemo(() => {
    if (domain) return domain
    if (whole) return [0, 100] as const
    const sizes = all.flatMap((item, at) => [
      ...(grouped ? item.values.map((value) => value ?? 0) : [stacks[at].low, stacks[at].high]),
      ...[item.tick, item.total, item.line].flatMap((value) => (typeof value === 'number' ? [value] : [])),
    ])
    const [low, high] = domainOf([0, ...sizes, ...(reference ? [reference.value] : [])], 0.02)
    return [sizes.some((size) => size < -1e-9) ? low : 0, high] as const
  }, [all, stacks, grouped, whole, domain, reference])
  if (all.length === 0) return <MissingValue variant="label" subject={ariaLabel} reason="Not known" />

  const names = series.map((item) => (typeof item === 'string' ? item : item.name))
  const coloured = ordered ? orderedShades(series.length) : series.length > 2 || shadeFrom !== undefined ? partShades(series.map((item) => (typeof item === 'string' ? {} : item)), shadeFrom) : null
  const markOf = (part: number): { look?: MarkLook; shade?: string } => (coloured ? { shade: coloured[part] } : series.length > 1 ? { look: LOOKS[part] } : {})
  // Over a stack that only rises, its top is the total.
  const totalled = Boolean(totalLabel) && (grouped || stacks.some((stack) => stack.low < 0))
  const write = (value: number) => (signed ? formatSignedInstrumentValue(value, unit) : formatInstrumentValue(value, unit))
  const titleOf = (item: ColumnItem) => [item.name ?? item.label, item.open, item.apart, item.said].filter(Boolean).join(', ')
  const rowsOf = (item: ColumnItem): (ReadingRow & { value: string })[] => [
    ...item.values.flatMap((value, part) => (value === null && !item.missing ? [] : [{ key: String(part), label: names[part], ...markOf(part), value: value === null ? item.missing! : write(value) }])),
    ...(totalLabel && item.total !== undefined ? [{ key: 'total', label: totalLabel, look: totalled ? 'inkRing' as const : undefined, value: write(item.total) }] : []),
    ...(item.tick === undefined || !tickLabel ? [] : [{ key: 'tick', label: tickLabel, look: 'ink' as const, value: write(item.tick) }]),
    ...(lineLabel && (typeof item.line === 'number' || item.lineMissing) ? [{ key: 'line', label: [lineLabel, item.lineApart].filter(Boolean).join(', '), look: 'ink' as const, value: typeof item.line === 'number' ? write(item.line) : item.lineMissing! }] : []),
    ...(written === 'totals' && series.length > 1 ? [{ key: 'together', label: 'Together', value: write(item.values.reduce<number>((sum, value) => sum + (value ?? 0), 0)) }] : []),
  ]
  const last = all.length - 1
  const spoken = (at: number) => (all[at] ? `${titleOf(all[at])}: ${rowsOf(all[at]).map((row) => `${row.label} ${row.value}`).join(', ')}${all[at].event ? `, ${all[at].event}` : ''}` : '')
  const legend: LegendItem[] = [
    ...(series.length > 1 || tickLabel || lineLabel || reference ? names.map((label, part) => ({ key: label, label, ...(series.length > 1 || coloured ? markOf(part) : { look: LOOKS[0] }) })) : []),
    ...(totalLabel && totalled ? [{ key: 'total', label: totalLabel, look: 'inkRing' as const }] : []),
    ...(tickLabel ? [{ key: 'tick', label: tickLabel, look: 'ink' as const }] : []),
    ...(lineLabel ? [{ key: 'line', label: lineLabel, look: 'ink' as const }] : []),
    ...(reference ? [{ key: 'reference', label: reference.label, look: 'reference' as const }] : []),
    ...(eventLabel ? [{ key: 'event', label: eventLabel, look: 'diamond' as const }] : []),
  ]
  return (
    <div className={styles.root} data-fills={fills ? '' : undefined}>
      {named && legend.length ? <div className={styles.keys} data-long={legend.length > 3 ? 'true' : undefined}><ChartLegend label="Columns" items={legend} /></div> : null}
      <div
        ref={ref}
        className={styles.plot}
        style={{ [fills ? 'minHeight' : 'height']: `calc(${height} * var(--plot-scale, 1))` }}
        role="slider"
        tabIndex={0}
        aria-label={ariaLabel}
        aria-valuemin={0}
        aria-valuemax={last}
        aria-valuenow={index ?? last}
        aria-valuetext={spoken(index ?? last)}
        onKeyDown={(event: KeyboardEvent) => {
          if (onSelect && index !== null && (event.key === 'Enter' || event.key === ' ')) { event.preventDefault(); return onSelect(all[index].key) }
          const next = stepKey(event, index, all.length)
          if (next !== undefined) setIndex(next)
        }}
        onBlur={clear}
        data-swipe-ignore=""
      >
        <ChartContainer className={styles.container} loadingText="">
          {({ width, height: tall }) => {
            const compact = width <= 519
            const longest = Math.max(...stacks.map((stack) => write(stack.high + stack.low).length)) * 7.4 + 6
            const writes = (written === 'totals' || (written === 'fit' && series.length === 1)) && (width - 8) / all.length >= longest
            const head = eventLabel ? 14 : 0
            const ticks = writes ? [] : whole ? [0, 50, 100] : niceTicks(floor, ceiling, (compact ? 3 : 4) + (tall >= 240 ? 1 : 0))
            const right = writes ? 4 : Math.max(0, ...ticks.map((tick) => formatAxisValue(tick, unit).length)) * (compact ? 7.9 : 7.3) + 12
            // No more columns than the width can carry: the latest stay.
            const from = history ? Math.max(0, all.length - Math.max(4, Math.floor((width - 4 - right) / (grouped ? 11 * series.length : 11)))) : 0
            const items = all.slice(from)
            // Names of two words take two lines where one line would leave some out.
            // One that is not of the same thing as those before it leaves an empty slot.
            const places = items.map((_, order) => order + items.slice(1, order + 1).filter((item) => item.apart).length), slots = places[places.length - 1] + 1
            const room = (width - 4 - right) / slots
            const under = items.some((item) => item.under) ? 15 : 0
            const twoLines = items.length <= 8 && items.some((item) => item.label.includes(' ') && item.label.length * 6.6 + 6 > room)
            // Older ones are left out: the plot says what it covers.
            const range = from > 0 ? [items[0], items.at(-1)!].map((item) => dayOf(item.name ?? item.label)).join(' to ') : null
            const box = { left: 4, right: width - right, top: (writes || written === 'each' ? 22 : 8) + head + (range ? 16 : 0), bottom: tall - 24 - under - (twoLines ? 14 : 0) - ((writes || written === 'each') && floor < 0 ? 16 : 0) }
            const y = scaleOf(floor, ceiling, box.bottom, box.top)
            const slot = (box.right - box.left) / slots
            const bar = Math.max(0.5, Math.min(grouped ? (written === 'each' ? 56 : 34) * series.length : 56, slot * (grouped && written === 'each' ? 0.8 : items.length > 30 ? 0.76 : 0.6)))
            const labelWide = twoLines ? 0 : Math.max(...items.map((item) => item.label.length)) * 6.6 + (items.length <= 8 ? 6 : 12)
            const labels = everyNth(items.map((item, order) => ({ item, order })), labelWide ? Math.max(2, Math.floor((box.right - box.left) / labelWide)) : items.length)
            const middle = (order: number) => box.left + slot * (places[order] + 0.5)
            // A value stands on its own column; a line across the space it needs (its own, or the
            // chart's) lifts it.
            const line = reference ? y(reference.value) : null
            const valueAt = (order: number) => {
              const { low, high } = stacks[from + order], tick = items[order].tick
              const above = tick !== undefined && y(tick) > y(high) - 22 && y(tick) < y(high) ? y(tick) : y(high)
              const at = low < 0 ? y(low) + 15 : above - 7
              return line !== null && at > line - 4 && at < line + 14 ? line - 5 : at
            }
            const orderAt = (event: MouseEvent<SVGRectElement>) => {
              const frame = event.currentTarget.getBoundingClientRect()
              const place = Math.floor(((event.clientX - frame.left) / frame.width) * slots)
              return from + Math.max(0, places.findLastIndex((at) => at <= place))
            }
            const lit = index === null || index < from ? null : index - from
            // The line stops at a period without its value, and before one that is not of the same thing.
            const over = items.map((item, order) => (typeof item.line === 'number' ? { x: middle(order), y: y(item.line), open: Boolean(item.open), apart: Boolean(item.apart || item.lineApart) } : null))
            const stretches = curveStretches(over).filter(({ points, across }) => points.length > 1 && !across)
            const joined = new Set(stretches.flatMap(({ points }) => points.map(({ x }) => x)))
            const each = bar / series.length
            const brief = (value: number) => (signed ? write(value) : formatAxisValue(value, unit))
            const writesEach = grouped && written === 'each' && items.every((item) => item.values.every((value) => value === null || brief(value).length * 7.2 <= each - 2))
            return (
              <div className={styles.canvas}>
                <svg width={width} height={tall} className={styles.svg} aria-hidden="true">
                  {range ? <text x={box.left} y={11} className={temporal.axisLabel} data-range="">{range}</text> : null}
                  {ticks.map((tick) => (
                    <g key={tick}>
                      {tick === 0 ? null : <line x1={box.left} x2={box.right} y1={y(tick)} y2={y(tick)} className={temporal.gridLine} />}
                      <text x={width - 2} y={y(tick) + 4} textAnchor="end" className={temporal.axisValue}>{formatAxisValue(tick, unit)}</text>
                    </g>
                  ))}
                  {lit === null ? null : <rect x={middle(lit) - slot / 2} y={box.top} width={slot} height={box.bottom - box.top} className={styles.lit} />}
                  <RecountMarks at={items.flatMap((item, order) => (order > 0 && item.apart ? [middle(order) - slot] : order > 0 && item.lineApart ? [middle(order) - slot / 2] : []))} top={box.top} bottom={box.bottom} />
                  {items.map((item, order) => {
                    const { spans, low, high } = stacks[from + order]
                    return (
                      <g key={item.key} className={styles.column} data-quiet={item.quiet ? 'true' : undefined} data-open={item.open ? 'true' : undefined} data-chosen={item.key === selected ? 'true' : undefined} data-tone={tone && high + low !== 0 ? (high + low > 0 ? 'up' : 'down') : undefined}>
                        {item.event ? <path d={`M${middle(order)} ${range ? 19 : 3}l4.5 4.5l-4.5 4.5l-4.5 -4.5Z`} className={styles.event} /> : null}
                        {spans.map((span, part) => {
                          const value = item.values[part]
                          if (value === null || (value === 0 && series.length > 1)) return null
                          const [a, b] = grouped ? [Math.min(0, value), Math.max(0, value)] : [span.from, span.to]
                          const wide = grouped ? Math.max(1, each - (bar > 14 ? 2 : 0.5)) : bar
                          return <rect key={part} x={middle(order) - bar / 2 + (grouped ? each * part : 0)} width={wide} y={y(b)} height={Math.max(0.75, y(a) - y(b))} rx={Math.min(2, wide / 4)} className={coloured ? shades.shade : undefined} data-shade={coloured?.[part]} data-part={!coloured && series.length > 1 ? part : undefined} />
                        })}
                        {item.tick === undefined ? null : <line x1={middle(order) - bar / 2 - Math.min(4, slot * 0.12)} x2={middle(order) + bar / 2 + Math.min(4, slot * 0.12)} y1={y(item.tick)} y2={y(item.tick)} className={styles.tick} />}
                      </g>
                    )
                  })}
                  <line x1={box.left} x2={box.right} y1={y(0)} y2={y(0)} className={styles.zero} />
                  {totalled ? items.map((item, order) => (item.total === undefined ? null : <circle key={item.key} cx={middle(order)} cy={y(item.total)} r={bar > 16 ? 4.5 : 3} className={styles.total} />)) : null}
                  {stretches.map(({ points }) => <path key={points[0].x} d={pathOf(points)} className={styles.halo} />)}
                  {stretches.map(({ points, dashed }) => <path key={points[0].x} d={pathOf(points)} className={styles.over} data-dashed={dashed ? 'true' : undefined} />)}
                  {over.map((point) => (point && (point.open || !joined.has(point.x)) ? <circle key={point.x} cx={point.x} cy={point.y} r="3" className={styles.alone} data-open={point.open ? 'true' : undefined} /> : null))}
                  {reference ? <line x1={box.left} x2={box.right} y1={y(reference.value)} y2={y(reference.value)} className={styles.reference} /> : null}
                  {writes ? items.map((item, order) => (item.values.every((value) => value === null) ? null : <text key={item.key} x={middle(order)} y={valueAt(order)} textAnchor="middle" className={styles.value}>{write(stacks[from + order].high + stacks[from + order].low)}</text>)) : null}
                  {writesEach ? items.flatMap((item, order) => item.values.map((value, part) => (value === null ? null : (
                    <text key={`${item.key}-${part}`} x={middle(order) - bar / 2 + each * (part + 0.5) - 1} y={value < 0 ? y(value) + 15 : y(value) - 7} textAnchor="middle" className={styles.value}>{brief(value)}</text>
                  )))) : null}
                  {labels.map(({ item, order }) => {
                    if (twoLines) {
                      const [first, ...rest] = item.label.split(' ')
                      return <text key={item.key} y={tall - 19 - under} textAnchor="middle" className={temporal.axisLabel}><tspan x={middle(order)}>{first}</tspan><tspan x={middle(order)} dy={14}>{rest.join(' ')}</tspan></text>
                    }
                    const half = (item.label.length * 6.6) / 2
                    return <text key={item.key} x={Math.max(half, Math.min(width - half, middle(order)))} y={tall - 5 - under} textAnchor="middle" className={temporal.axisLabel} data-chosen={item.key === selected ? 'true' : undefined}>{item.label}</text>
                  })}
                  {under ? items.map((item, order) => (item.under ? <text key={item.key} x={middle(order)} y={tall - 5} textAnchor="middle" className={temporal.axisLabel}>{item.under}</text> : null)) : null}
                  <rect
                    x={box.left}
                    y={0}
                    width={Math.max(1, box.right - box.left)}
                    height={tall}
                    fill="transparent"
                    onPointerDown={(event) => setIndex(orderAt(event))}
                    onClick={onSelect ? (event) => onSelect(all[orderAt(event)].key) : undefined}
                    cursor={onSelect ? 'pointer' : undefined}
                    onPointerMove={(event) => setIndex(orderAt(event))}
                    onPointerLeave={(event) => { if (event.pointerType === 'mouse') clear() }}
                  />
                </svg>
                {lit !== null && !(writes && series.length === 1 && complete(items[lit])) ? (
                  <Reading at={{ x: middle(lit), y: y(top(from + lit)) }} bounds={{ width, height: tall }} title={titleOf(items[lit])} rows={rowsOf(items[lit])} note={items[lit].event} />
                ) : null}
              </div>
            )
          }}
        </ChartContainer>
      </div>
      <ChartTable
        caption={ariaLabel}
        head={[itemName, ...names, ...(totalLabel ? [totalLabel] : []), ...(tickLabel ? [tickLabel] : []), ...(lineLabel ? [lineLabel] : []), ...(eventLabel ? [eventLabel] : [])]}
        rows={() => (history ? [...all].reverse() : all).map((item) => ({
          key: item.key,
          cells: [
            titleOf(item),
            ...item.values.map((value, part) => (value === null ? <MissingValue key={part} variant="label" reason={item.missing ?? 'Not known'} /> : write(value))),
            ...([[totalLabel, item.total], [tickLabel, item.tick]] as const).flatMap(([label, value]) => (label ? [typeof value === 'number' ? write(value) : ''] : [])),
            ...(lineLabel ? [typeof item.line === 'number' ? [write(item.line), item.lineApart].filter(Boolean).join(', ') : item.lineMissing ? <MissingValue key="line" variant="label" reason={item.lineMissing} /> : ''] : []),
            ...(eventLabel ? [item.event ?? ''] : []),
          ],
        }))}
      />
    </div>
  )
}
