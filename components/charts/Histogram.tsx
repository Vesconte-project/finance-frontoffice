'use client'

import { useCallback, useState, type KeyboardEvent, type PointerEvent } from 'react'
import ChartContainer from '@/components/charts/ChartContainer'
import ChartTable from '@/components/charts/ChartTable'
import temporal from '@/components/charts/TemporalLineChart.module.css'
import { Reading, stepKey, useDismiss } from '@/components/charts/chartKit'
import type { HistogramBin } from '@/lib/instruments/charts-rows'
import { niceTicks, scaleOf } from '@/lib/instruments/charts-time-geometry'
import { formatAxisValue, formatInstrumentValue } from '@/lib/instruments/format'
import type { InstrumentUnit } from '@/lib/instruments/view'
import styles from './Histogram.module.css'

/**
 * How many months, companies or days stand at each level of one measure, with one named
 * value drawn across them: is today high or low for this, and how many are past it. The side
 * of the marker that is the point carries the colour. The bar the marker cuts is coloured only
 * as far as its own count past it (`past`), so the colour adds up to the figure said beside it.
 * The last bar can have all the rest (`open`), and says so.
 * Those that have none of it (`none`: no dividend) stand apart, before the axis begins.
 *
 * `Columns` has one column for a named thing; here the columns touch, the axis is the measure
 * itself and the marker stands at its true place.
 *
 * Reading: hover, tap or the arrow keys.
 *
 * Usage: `<Histogram ariaLabel="Months by spread" unit={unit} bins={bins} marker={{ value: 3.09, label: 'Today, 3.09' }} side="below" counted="months" axisLabel="Spread" />`
 */
export default function Histogram({ bins, unit, ariaLabel, axisLabel, counted, marker, side, none, height = '15rem' }: {
  /** From the lowest, each beginning where the last ends. */
  bins: readonly HistogramBin[]
  unit: InstrumentUnit
  ariaLabel: string
  axisLabel: string
  /** What is counted, in the plural: "months". */
  counted: string
  marker?: { value: number; label: string }
  /** Which side of the marker is coloured in full; all of it by default. */
  side?: 'above' | 'below'
  /** How many have nothing to measure: "No dividend", 13. `mark` is the word under them on the axis, "None" without it. */
  none?: { label: string; mark?: string; count: number }
  height?: string
}) {
  const [index, setIndex] = useState<number | null>(null)
  const clear = useCallback(() => setIndex(null), [])
  const ref = useDismiss<HTMLDivElement>(index !== null, clear)
  // A value that is lower than all of them is on the axis too.
  const from = Math.min(bins[0]?.from ?? 0, marker?.value ?? Infinity), to = bins[bins.length - 1]?.to ?? 1
  const most = Math.max(1, none?.count ?? 0, ...bins.map((bin) => bin.count))
  const cut = (bin: HistogramBin) => marker !== undefined && side !== undefined && bin.past !== undefined && bin.from <= marker.value && (bin.open === true || marker.value < bin.to)
  const nameOf = (bin: HistogramBin) => bin.open ? `${formatInstrumentValue(bin.from, unit)} or more` : `${formatInstrumentValue(bin.from, unit, true).replace('%', '')}\u2013${formatInstrumentValue(bin.to, unit)}`
  // The reading steps through what is drawn, from the left.
  const stops = [...(none ? [{ name: none.label, count: none.count, past: null }] : []), ...bins.map((bin) => ({ name: nameOf(bin), count: bin.count, past: cut(bin) ? bin.past! : null }))]
  /** How many of a bar stand on the side that is the point. */
  const coloured = (bin: HistogramBin) => {
    if (!marker || !side) return bin.count
    if (cut(bin)) return bin.past!
    return (side === 'above' ? (bin.from + bin.to) / 2 > marker.value : (bin.from + bin.to) / 2 < marker.value) ? bin.count : 0
  }
  const beyond = ({ past }: (typeof stops)[number]) => (past === null ? '' : `, ${past.toLocaleString('en-US')} ${side}`)
  const said = (stop: (typeof stops)[number]) => `${stop.count.toLocaleString('en-US')} ${counted}${beyond(stop)}`
  const spoken = (at: number) => (stops[at] ? `${stops[at].name}: ${said(stops[at])}` : '')
  return (
    <div className={styles.root}>
      <div
        ref={ref}
        className={styles.plot}
        style={{ height }}
        role="slider"
        tabIndex={0}
        aria-label={marker ? `${ariaLabel}. ${marker.label}` : ariaLabel}
        aria-valuemin={0}
        aria-valuemax={Math.max(0, stops.length - 1)}
        aria-valuenow={index ?? 0}
        aria-valuetext={spoken(index ?? 0)}
        onKeyDown={(event: KeyboardEvent) => {
          const next = stepKey(event, index, stops.length, 0)
          if (next !== undefined) setIndex(next)
        }}
        onBlur={clear}
        data-swipe-ignore=""
      >
        <ChartContainer className={styles.container} loadingText="">
          {({ width, height: tall }) => {
            const compact = width <= 519
            const counts = niceTicks(0, most, 3).filter((tick) => tick > 0 && Number.isInteger(tick))
            const right = Math.max(1, ...counts.map((tick) => tick.toLocaleString('en-US').length)) * 7.6 + 12
            const box = { left: 4, right: width - right, top: marker ? 24 : 8, bottom: tall - 24 }
            const apart = none ? { left: box.left + 6, width: Math.max(18, (box.right - box.left) / (bins.length + 3)) } : null
            const start = apart ? apart.left + apart.width + (compact ? 14 : 22) : box.left
            const x = scaleOf(from, to, start, box.right), y = scaleOf(0, most, box.bottom, box.top)
            const ticks = niceTicks(from, to, compact ? 5 : 9)
            const read = (event: PointerEvent<SVGRectElement>) => {
              const frame = event.currentTarget.getBoundingClientRect()
              const px = event.clientX - frame.left + box.left
              if (px < start - 6 && none) return setIndex(0)
              const value = from + ((px - start) / (box.right - start)) * (to - from), found = bins.findIndex((bin) => value < bin.to)
              setIndex((none ? 1 : 0) + (found === -1 ? bins.length - 1 : found))
            }
            const shown = index === null ? null : stops[index] ?? null
            const own = index === null ? undefined : bins[index - (none ? 1 : 0)]
            const seen = own ? x((own.from + own.to) / 2) : apart ? apart.left + apart.width / 2 : 0
            const at = marker ? x(marker.value) : 0
            const half = marker ? marker.label.length * 3.5 : 0
            return (
              <div className={styles.canvas}>
                <svg width={width} height={tall} className={styles.svg} aria-hidden="true">
                  {counts.map((tick) => (
                    <g key={tick}>
                      <line x1={box.left} x2={box.right} y1={y(tick)} y2={y(tick)} className={temporal.gridLine} />
                      <text x={width - 2} y={y(tick) + 4} textAnchor="end" className={temporal.axisValue}>{tick.toLocaleString('en-US')}</text>
                    </g>
                  ))}
                  {bins.map((bin, order) => (bin.count === 0 ? null : (
                    <g key={bin.from} data-lit={order + (none ? 1 : 0) === index ? 'true' : undefined}>
                      {[{ part: 'past', low: 0, high: coloured(bin) }, { part: 'rest', low: coloured(bin), high: bin.count }].map(({ part, low, high }) => (high > low ? (
                        <rect key={part} x={x(bin.from) + 0.75} width={Math.max(1, x(bin.to) - x(bin.from) - 1.5)} y={y(high)} height={Math.max(1, y(low) - y(high))} rx={1.5} className={styles.bar} data-quiet={part === 'rest' ? 'true' : undefined} data-count={high - low} />
                      ) : null))}
                    </g>
                  )))}
                  {none && apart ? (
                    <g data-lit={index === 0 ? 'true' : undefined}>
                      <rect x={apart.left} width={apart.width} y={y(none.count)} height={box.bottom - y(none.count)} rx={1.5} className={styles.bar} data-quiet="true" data-none="" />
                      <text x={apart.left + apart.width / 2} y={tall - 5} textAnchor="middle" className={temporal.axisLabel}>{none.mark ?? 'None'}</text>
                    </g>
                  ) : null}
                  <line x1={box.left} x2={box.right} y1={box.bottom} y2={box.bottom} className={styles.base} />
                  {ticks.map((tick) => <text key={tick} x={Math.max(apart ? start : 12, Math.min(box.right - 6, x(tick)))} y={tall - 5} textAnchor="middle" className={temporal.axisLabel}>{formatAxisValue(tick, unit)}</text>)}
                  {marker ? <line x1={at} x2={at} y1={18} y2={box.bottom} className={styles.marker} /> : null}
                  {marker ? <text x={Math.max(half, Math.min(width - half, at))} y={12} textAnchor="middle" className={styles.markerName}>{marker.label}</text> : null}
                  <rect x={box.left} y={0} width={Math.max(1, box.right - box.left)} height={tall} fill="transparent" onPointerDown={read} onPointerMove={read} onPointerLeave={(event) => { if (event.pointerType === 'mouse') clear() }} />
                </svg>
                {shown ? <Reading at={{ x: seen, y: y(shown.count) }} bounds={{ width, height: tall }} title={shown.name} rows={[{ key: 'count', value: said(shown) }]} /> : null}
              </div>
            )
          }}
        </ChartContainer>
      </div>
      <p className={styles.axisName}>{axisLabel}</p>
      <ChartTable caption={ariaLabel} head={[axisLabel, counted[0].toUpperCase() + counted.slice(1)]} rows={() => stops.map((stop) => ({ key: stop.name, cells: [stop.name, `${stop.count.toLocaleString('en-US')}${beyond(stop)}`] }))} />
    </div>
  )
}
