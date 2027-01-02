'use client'

import { useCallback, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react'
import Link from 'next/link'
import ChartContainer from '@/components/charts/ChartContainer'
import temporal from '@/components/charts/TemporalLineChart.module.css'
import ChartTable from '@/components/charts/ChartTable'
import { ChartLegend, Reading, ReadingBody, useDismiss, type MarkLook, type ReadingRow } from '@/components/charts/chartKit'
import MissingValue from '@/components/ui/MissingValue'
import type { ScatterAxis, ScatterItem } from '@/lib/instruments/charts-time'
import { domainOf, namesBeside, nearestPlace, niceTicks, pathOf, scaleOf } from '@/lib/instruments/charts-time-geometry'
import { formatAxisValue, formatInstrumentDate, formatInstrumentValue, formatSignedInstrumentValue } from '@/lib/instruments/format'
import type { InstrumentUnit } from '@/lib/instruments/view'
import styles from './ScatterPath.module.css'

/** `title` stands at the axis in place of the label; `write` and `tick` write a value that is read and one of the axis, in place of `unit`. */
export type WrittenAxis = ScatterAxis & { title?: ReactNode; write?: (value: number) => string; tick?: (value: number) => string }

const tickOf = (value: number, axis: WrittenAxis) => (axis.tick ? axis.tick(value) : formatAxisValue(value, axis.unit))
const written = (value: number, axis: WrittenAxis) => (axis.write ? axis.write(value) : axis.signed ? formatSignedInstrumentValue(value, axis.unit) : formatInstrumentValue(value, axis.unit))

/**
 * Two measures, one dot for each country, company, week or release. The middle of each
 * measure cuts the plot in four; names stand only beside what is chosen or stands out, the
 * largest first, where they cover no dot and no other name; the rest is read by touch, hover or
 * focus. The chosen one shows the way it came, when it has one.
 *
 * Reading: the dot nearest the pointer. Arrow keys move through the dots from left to
 * right with one tab stop. A dot that stands for a page is a link: Enter or a click opens
 * it, and a first tap only reads.
 *
 * Narrow (under 520 px): a taller plot, and the reading stays under it at full width with
 * its link, where a thumb does not cover it.
 *
 * Usage: `<ScatterPath ariaLabel="Growth and inflation by country" x={growth} y={inflation} items={countries} chosen="pt" />`
 */
export default function ScatterPath({ items, x: xAxis, y: yAxis, ariaLabel, itemName = 'Name', chosen = null, filledLabel, plainLabel, corners, sizeLabel, sizeUnit, ways = false, line }: {
  items: readonly ScatterItem[]
  x: WrittenAxis
  y: WrittenAxis
  ariaLabel: string
  /** What a dot is, for the table's first column: "Country". */
  itemName?: string
  /** The page's own item: accent, named, its trail drawn. */
  chosen?: string | null
  /** What a filled and an open dot mean; needs both. */
  filledLabel?: string
  plainLabel?: string
  /** What each quarter of the plot holds, around zero or the middles. Both axes then include zero. */
  corners?: { topLeft?: string; topRight?: string; bottomLeft?: string; bottomRight?: string }
  /** What a larger dot means: "Bonds outstanding". */
  sizeLabel?: string
  /** With it, a dot that is read writes its `sizeValue` too. */
  sizeUnit?: InstrumentUnit
  /** Two measures that went the same way (filled, in the measure's colour) or opposite ways (grey). The caller names them; the vertical axis stands on the left, and what stands out has a ring. */
  ways?: boolean
  /** One straight line through the dots, from the left of the plot to its right. */
  line?: { slope: number; start: number }
}) {
  const [active, setActive] = useState<string | null>(null)
  // Whether the touch in progress only reads: it landed on a dot that was not being read.
  const reads = useRef(false)
  const clear = useCallback(() => setActive(null), [])
  const ref = useDismiss<HTMLDivElement>(active !== null, clear)
  const placed = useMemo(() => items.flatMap((item) => (item.x === null || item.y === null ? [] : [{ ...item, x: item.x, y: item.y }])).sort((a, b) => a.x - b.x || a.y - b.y), [items])
  const absent = items.filter((item) => item.x === null || item.y === null)
  const kinds = Boolean(filledLabel && plainLabel)

  const [xFrom, xTo] = useMemo(() => domainOf([...placed.flatMap((item) => [item.x, ...(item.trail?.map((step) => step.x) ?? [])]), ...(xAxis.middle ? [xAxis.middle.value] : []), ...(corners ? [0] : [])], corners ? 0.1 : 0.06), [placed, xAxis, corners])
  const [yFrom, yTo] = useMemo(() => domainOf([...placed.flatMap((item) => [item.y, ...(item.trail?.map((step) => step.y) ?? [])]), ...(yAxis.middle ? [yAxis.middle.value] : []), ...(corners ? [0] : [])], corners ? 0.2 : 0.08), [placed, yAxis, corners])
  const legend: { key: string; label: string; look: MarkLook }[] = [
    ...(kinds ? [{ key: 'filled', label: filledLabel!, look: 'dot' as const }, { key: 'plain', label: plainLabel!, look: 'ring' as const }] : []),
    ...(sizeLabel ? [{ key: 'size', label: `Larger dot, ${sizeLabel}`, look: 'measureDot' as const }] : []),
  ]

  const lit = active ?? chosen
  const current = placed.find((item) => item.key === lit) ?? null
  const sizeOf = (item: ScatterItem) => (sizeUnit && item.sizeValue !== undefined ? formatInstrumentValue(item.sizeValue, sizeUnit) : null)
  const rowsOf = (item: (typeof placed)[number]): ReadingRow[] => [
    { key: 'x', label: xAxis.label, value: written(item.x, xAxis) },
    { key: 'y', label: yAxis.label, value: written(item.y, yAxis) },
    ...(sizeOf(item) ? [{ key: 'size', label: sizeLabel, value: sizeOf(item) }] : []),
  ]
  const spoken = (item: (typeof placed)[number]) =>
    `${item.name}${item.date ? `, ${formatInstrumentDate(item.date)}` : ''}: ${xAxis.label} ${written(item.x, xAxis)}, ${yAxis.label} ${written(item.y, yAxis)}${sizeOf(item) ? `, ${sizeLabel} ${sizeOf(item)}` : ''}${kinds ? `, ${item.filled ? filledLabel : plainLabel}` : ''}`
  const titleOf = (item: (typeof placed)[number]) => (item.date ? `${item.name}, ${formatInstrumentDate(item.date)}` : item.name)
  const noteOf = (item: (typeof placed)[number]) => (item.trail?.length ? `Path since ${formatInstrumentDate(item.trail[0].date)}` : item.basis)

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Escape') return clear()
    const key = (event.target as Element).closest('[data-dot]')?.getAttribute('data-dot')
    const at = placed.findIndex((item) => item.key === key)
    if (at === -1) return
    const next = { ArrowRight: at + 1, ArrowUp: at + 1, ArrowLeft: at - 1, ArrowDown: at - 1, Home: 0, End: placed.length - 1 }[event.key]
    if (next === undefined) return
    event.preventDefault()
    const to = placed[Math.max(0, Math.min(placed.length - 1, next))]
    ref.current?.querySelector<SVGElement>(`[data-dot="${CSS.escape(to.key)}"]`)?.focus()
  }
  const stopKey = current?.key ?? placed[0]?.key

  return (
    <div className={styles.root} data-ways={ways ? '' : undefined}>
      {legend.length && !ways ? <ChartLegend label="Dots" items={legend} /> : null}
      <p className={styles.yName}>{yAxis.title ?? yAxis.label}</p>
      <div ref={ref} className={styles.plot} role="group" aria-label={ariaLabel} onKeyDown={onKeyDown} onBlur={clear} data-swipe-ignore="">
        <ChartContainer className={styles.container} loadingText="">
          {({ width, height }) => {
            if (placed.length === 0) return null
            const compact = width <= 519
            const xTicks = niceTicks(xFrom, xTo, compact ? 4 : ways ? 9 : 7), yTicks = niceTicks(yFrom, yTo, compact ? 4 : ways ? 9 : 5)
            const right = Math.max(...yTicks.map((tick) => tickOf(tick, yAxis).length)) * (compact ? 7.9 : 7.3) + 12
            const box = ways ? { left: right - 4, right: width - 10, top: 8, bottom: height - 24 } : { left: 6, right: width - right, top: 8, bottom: height - 24 }
            const x = scaleOf(xFrom, xTo, box.left, box.right), y = scaleOf(yFrom, yTo, box.bottom, box.top)
            const places = placed.map((item) => ({ x: x(item.x), y: y(item.y) }))
            const radius = placed.length > 120 ? (ways && !compact ? 3.4 : ways ? 2.5 : 3) : compact ? 4 : 5
            const radiusOf = (item: { size?: number }) => (item.size === undefined ? radius : (compact ? 3 : 4) + Math.sqrt(item.size) * (compact ? 9 : 14))
            const at = current ? { x: x(current.x), y: y(current.y) } : null
            const trail = current?.trail?.length && at ? [...current.trail.map((step) => ({ x: x(step.x), y: y(step.y) })), at] : null
            // Middle lines are named at their ends; dots' names keep clear of them, of each other and of the lit dot.
            const middles = [
              ...(xAxis.middle ? [{ key: 'mx', label: xAxis.middle.label, x: Math.min(box.right - xAxis.middle.label.length * 6.2, x(xAxis.middle.value) + 6), y: box.top + 10, anchor: 'start' as const }] : []),
              ...(yAxis.middle ? [{ key: 'my', label: yAxis.middle.label, x: box.right - 2, y: y(yAxis.middle.value) - 6, anchor: 'end' as const }] : []),
            ]
            const taken = middles.map((name) => {
              const wide = name.label.length * 6.4
              const left = name.anchor === 'start' ? name.x : name.x - wide
              return { left, right: left + wide, top: name.y - 11, bottom: name.y + 3 }
            })
            // Two names share a line; where half the plot is too narrow for one, it breaks at its comma.
            const spots = corners ? [
              { key: 'tl', label: corners.topLeft, x: box.left + 4, y: box.top + 12, anchor: 'start' as const, up: false }, { key: 'tr', label: corners.topRight, x: box.right - 4, y: box.top + 12, anchor: 'end' as const, up: false },
              { key: 'bl', label: corners.bottomLeft, x: box.left + 4, y: box.bottom - 7, anchor: 'start' as const, up: true }, { key: 'br', label: corners.bottomRight, x: box.right - 4, y: box.bottom - 7, anchor: 'end' as const, up: true },
            ] : []
            const cornerNames = spots.flatMap(({ label, up, ...spot }) => {
              if (!label) return []
              const parts = label.length * 6.6 > (box.right - box.left) / 2 - 12 ? label.split(', ') : [label]
              return parts.map((part, line) => ({ ...spot, key: `${spot.key}${line}`, label: part, y: spot.y + (up ? line - parts.length + 1 : line) * 14 }))
            })
            taken.push(...cornerNames.map((name) => {
              const wide = name.label.length * 6.6, left = name.anchor === 'start' ? name.x : name.x - wide
              return { left, right: left + wide, top: name.y - 11, bottom: name.y + 4 }
            }))
            const start = trail && current?.trail ? { ...trail[0], key: 'trail-start', label: formatInstrumentDate(current.trail[0].date), reach: 3.5 } : null
            // The one read first, then the page's own, then the largest of those that stand out.
            const named = [
              ...(current ? [current] : []),
              ...placed.filter((item) => item.key !== lit && (item.standsOut || item.key === chosen)).sort((a, b) => Number(b.key === chosen) - Number(a.key === chosen) || (b.size ?? 0) - (a.size ?? 0)),
            ].map((item) => ({ key: item.key, label: item.short ?? item.name, x: x(item.x), y: y(item.y), reach: radiusOf(item) + (item.key === lit ? 1.5 : 0) }))
            const names = namesBeside(
              [...named.slice(0, 1), ...(start ? [start] : []), ...named.slice(1)].map((name) => ({ ...name, wide: name.label.length * 6.9 + 4 })),
              [...places.map((place, index) => ({ ...place, r: radiusOf(placed[index]) })), ...(trail?.map((step) => ({ ...step, r: 3 })) ?? [])],
              taken,
              { left: 0, right: box.right, top: 0, bottom: box.bottom },
            )
            const read = (event: PointerEvent<SVGSVGElement>) => {
              const frame = event.currentTarget.getBoundingClientRect()
              const nearest = nearestPlace(places, event.clientX - frame.left, event.clientY - frame.top, 44)
              setActive(nearest === -1 ? null : placed[nearest].key)
            }
            return (
              <div className={styles.canvas} data-chart-variant={compact ? 'compact' : 'wide'}>
                <svg
                  width={width}
                  height={height}
                  className={styles.svg}
                  onPointerDown={(event) => {
                    const frame = event.currentTarget.getBoundingClientRect()
                    const nearest = nearestPlace(places, event.clientX - frame.left, event.clientY - frame.top, 44)
                    reads.current = event.pointerType === 'touch' && (nearest === -1 || placed[nearest].key !== active)
                    read(event)
                  }}
                  onClickCapture={(event) => {
                    if (reads.current) event.preventDefault()
                    reads.current = false
                  }}
                  onPointerMove={read}
                  onPointerLeave={(event) => { if (event.pointerType === 'mouse') clear() }}
                >
                  <g aria-hidden="true">
                    {yTicks.map((tick) => (
                      <g key={tick}>
                        <line x1={box.left} x2={box.right} y1={y(tick)} y2={y(tick)} className={tick === 0 ? styles.zero : temporal.gridLine} />
                        <text x={ways ? box.left - 8 : width - 2} y={y(tick) + 4} textAnchor="end" className={temporal.axisValue}>{tickOf(tick, yAxis)}</text>
                      </g>
                    ))}
                    {xTicks.map((tick) => (
                      <g key={tick}>
                        <line x1={x(tick)} x2={x(tick)} y1={box.top} y2={box.bottom} className={tick === 0 ? styles.zero : temporal.gridLine} />
                        <text x={Math.max(18, Math.min(box.right - 12, x(tick)))} y={height - 5} textAnchor="middle" className={temporal.axisLabel}>{tickOf(tick, xAxis)}</text>
                      </g>
                    ))}
                    {xAxis.middle ? <line x1={x(xAxis.middle.value)} x2={x(xAxis.middle.value)} y1={box.top} y2={box.bottom} className={styles.middle} /> : null}
                    {yAxis.middle ? <line x1={box.left} x2={box.right} y1={y(yAxis.middle.value)} y2={y(yAxis.middle.value)} className={styles.middle} /> : null}
                    {trail ? <path d={pathOf(trail)} className={styles.trail} /> : null}
                    {trail ? trail.slice(0, -1).map((step, index) => <circle key={index} cx={step.x} cy={step.y} r={index === 0 ? 3.5 : 2.25} className={styles.trailDot} data-start={index === 0 ? 'true' : undefined} />) : null}
                  </g>
                  {placed.map((item, index) => {
                    const { x: cx, y: cy } = places[index]
                    const isActive = item.key === active
                    const dot = (
                      <>
                        {/* The nearest dot takes the pointer around it, so a click lands on what is read. */}
                        <circle cx={cx} cy={cy} r={isActive ? 30 : radiusOf(item)} fill="transparent" pointerEvents={isActive ? 'all' : 'none'} />
                        <circle cx={cx} cy={cy} r={radiusOf(item) + (item.key === lit ? 1.5 : 0)} data-sized={item.size === undefined ? undefined : 'true'} className={styles.dot} data-open={kinds ? String(!item.filled) : undefined} data-lit={item.key === lit ? 'true' : undefined} data-own={item.key === chosen ? 'true' : undefined} data-way={ways ? (item.filled ? 'same' : 'opposite') : undefined} data-quiet={placed.length > 120 ? 'true' : undefined} data-faint={item.faint && item.key !== lit ? 'true' : undefined} />
                      </>
                    )
                    const shared = { 'data-dot': item.key, tabIndex: item.key === stopKey ? 0 : -1, 'aria-label': spoken(item), className: styles.mark, onFocus: () => setActive(item.key) }
                    return item.href
                      ? <Link key={item.key} prefetch={false} href={item.href} {...shared}>{dot}</Link>
                      : <g key={item.key} role="img" {...shared}>{dot}</g>
                  })}
                  <g aria-hidden="true" pointerEvents="none">
                    {line ? <LineAcross line={line} x={x} y={y} from={xFrom} to={xTo} low={yFrom} high={yTo} /> : null}
                    {ways ? placed.map((item, index) => (item.standsOut ? <circle key={item.key} cx={places[index].x} cy={places[index].y} r={radius + 3} className={styles.ring} /> : null)) : null}
                    {/* What is read stands over its neighbours; the mark itself keeps its place, and the focus. */}
                    {current && at ? <circle cx={at.x} cy={at.y} r={radiusOf(current) + 1.5} className={styles.dot} data-way={ways ? (current.filled ? 'same' : 'opposite') : undefined} data-open={kinds && !current.filled ? 'true' : undefined} data-lit="true" data-own={current.key === chosen ? 'true' : undefined} /> : null}
                    {cornerNames.map((name) => <text key={name.key} x={name.x} y={name.y} textAnchor={name.anchor} className={styles.corner}>{name.label}</text>)}
                    {middles.map((name) => <text key={name.key} x={name.x} y={name.y} textAnchor={name.anchor} className={styles.middleName}>{name.label}</text>)}
                    {names.map((name) => <text key={name.key} x={name.left} y={(name.top + name.bottom) / 2 + 4} className={name.key === 'trail-start' ? styles.middleName : styles.name} data-lit={name.key === lit ? 'true' : undefined}>{name.label}</text>)}
                  </g>
                </svg>
                {active && current && at && !compact ? <Reading at={at} bounds={{ width, height }} title={titleOf(current)} rows={rowsOf(current)} note={noteOf(current)} /> : null}
              </div>
            )
          }}
        </ChartContainer>
      </div>
      <p className={styles.xName}>{xAxis.title ?? xAxis.label}</p>
      {current ? (
        <div className={styles.docked} aria-live="polite">
          <ReadingBody title={titleOf(current)} rows={rowsOf(current)} note={noteOf(current)} href={current.href} />
        </div>
      ) : null}
      {absent.length > 0 ? (
        <ul className={styles.absent} aria-label="Without a place">
          {absent.map((item) => <li key={item.key}>{item.href ? <Link prefetch={false} href={item.href}>{item.name}</Link> : item.name} <MissingValue variant="label" reason={item.missing ?? 'Not known'} /></li>)}
        </ul>
      ) : null}
      <ChartTable
        caption={ariaLabel}
        head={[itemName, xAxis.label, yAxis.label, ...(sizeUnit && sizeLabel ? [sizeLabel] : [])]}
        rows={() => placed.map((item) => ({ key: item.key, cells: [item.href ? <Link key="name" prefetch={false} href={item.href}>{titleOf(item)}</Link> : titleOf(item), written(item.x, xAxis), written(item.y, yAxis), ...(sizeUnit && sizeLabel ? [sizeOf(item) ?? <MissingValue key="size" subject={sizeLabel} reason="Not known" />] : [])] }))}
      />
    </div>
  )
}

/** The part of the line that is inside the plot. */
function LineAcross({ line, x, y, from, to, low, high }: { line: { slope: number; start: number }; x: (value: number) => number; y: (value: number) => number; from: number; to: number; low: number; high: number }) {
  const { slope, start } = line
  const ends = slope === 0 ? [from, to] : [(low - start) / slope, (high - start) / slope].sort((a, b) => a - b)
  const a = Math.max(from, ends[0]), b = Math.min(to, ends[1])
  return a < b ? <line x1={x(a)} x2={x(b)} y1={y(start + slope * a)} y2={y(start + slope * b)} className={styles.through} /> : null
}
