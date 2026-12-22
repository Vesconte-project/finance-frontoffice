'use client'

import { useCallback, useMemo, useState, type KeyboardEvent, type PointerEvent } from 'react'
import Link from 'next/link'
import ChartContainer from '@/components/charts/ChartContainer'
import temporal from '@/components/charts/TemporalLineChart.module.css'
import { placeXLabels } from '@/components/charts/TemporalLineChart'
import { stepKey, useDismiss } from '@/components/charts/chartKit'
import type { PriceLane } from '@/lib/instruments/charts-market'
import { domainOf, pathOf, scaleOf } from '@/lib/instruments/charts-time-geometry'
import { formatInstrumentDate, formatSignedInstrumentValue } from '@/lib/instruments/format'
import { nearestStop, thin, timed, timeOf, timeTicks, valueAt } from '@/lib/instruments/series'
import styles from './PriceLanes.module.css'

const change = (value: number) => formatSignedInstrumentValue(value - 100, { kind: 'percent' })

/**
 * How a price travels: one lane for each step, from the ground to the shop, all begun at the
 * same day and drawn on one scale. What stands above the start is filled, so a step that
 * passes little on looks flat, and a late one starts to fill further to the right.
 *
 * Reading: hover, tap or the arrow keys read every lane on the same day. At rest each lane
 * says its largest change and how long after the start it came.
 *
 * Usage: `<PriceLanes ariaLabel="Prices since February 2022" lanes={lanes} />`
 */
export default function PriceLanes({ lanes, ariaLabel }: {
  /** In the order the price travels, three to five. */
  lanes: readonly PriceLane[]
  ariaLabel: string
}) {
  const [index, setIndex] = useState<number | null>(null)
  const clear = useCallback(() => setIndex(null), [])
  const ref = useDismiss<HTMLDivElement>(index !== null, clear)
  const { lines, stops, from, to, low, high } = useMemo(() => {
    const drawn = lanes.map((lane) => timed(lane.points, -Infinity))
    const times = [...new Map(drawn.flat().map((point) => [point.time, point.date])).entries()].sort((a, b) => a[0] - b[0])
    const [least, most] = domainOf([100, ...drawn.flat().map((point) => point.value)], 0.04)
    return { lines: drawn, stops: times.map(([time, date]) => ({ time, date, gap: null })), from: times[0]?.[0] ?? 0, to: times.at(-1)?.[0] ?? 1, low: least, high: most }
  }, [lanes])
  const stop = index === null ? null : stops[index] ?? null
  const spoken = (at: number) => (stops[at] ? `${formatInstrumentDate(stops[at].date)}: ${lanes.map((lane, order) => {
    const point = valueAt(lines[order], stops[at].time)
    return `${lane.name} ${point ? change(point.value) : 'not known'}`
  }).join(', ')}` : '')
  return (
    <div
      ref={ref}
      className={styles.root}
      role="slider"
      tabIndex={0}
      aria-label={ariaLabel}
      aria-valuemin={0}
      aria-valuemax={Math.max(0, stops.length - 1)}
      aria-valuenow={index ?? Math.max(0, stops.length - 1)}
      aria-valuetext={spoken(index ?? stops.length - 1)}
      onKeyDown={(event: KeyboardEvent) => {
        const next = stepKey(event, index, stops.length)
        if (next !== undefined) setIndex(next)
      }}
      onBlur={clear}
      data-swipe-ignore=""
    >
      <ol className={styles.lanes}>
        {lanes.map((lane, order) => {
          const point = stop ? valueAt(lines[order], stop.time) : null
          return (
            <li key={lane.key} className={styles.lane}>
              <span className={styles.name}>
                <i aria-hidden="true">{order + 1}</i>
                <span>
                  {lane.href ? <Link prefetch={false} href={lane.href}>{lane.name}</Link> : <strong>{lane.name}</strong>}
                  <small>{lane.basis}</small>
                </span>
              </span>
              <span className={styles.plot}>
                <ChartContainer className={styles.container} loadingText="">
                  {({ width, height }) => {
                    const x = scaleOf(from, to, 0, width), y = scaleOf(low, high, height - 2, 2)
                    const kept = thin(lines[order], (time) => Math.round(x(time))).map((item) => ({ x: x(item.time), y: y(item.value) }))
                    const drawn = pathOf(kept)
                    const base = y(100)
                    const peak = { x: x(timeOf(lane.peak.date)), y: y(lane.peak.value) }
                    const read = (event: PointerEvent<SVGSVGElement>) => {
                      const frame = event.currentTarget.getBoundingClientRect()
                      setIndex(nearestStop(stops, from + Math.max(0, Math.min(1, (event.clientX - frame.left) / frame.width)) * (to - from)))
                    }
                    return (
                      <svg width={width} height={height} className={styles.svg} aria-hidden="true" onPointerDown={read} onPointerMove={read} onPointerLeave={(event) => { if (event.pointerType === 'mouse') clear() }}>
                        <rect width={width} height={height} fill="transparent" />
                        {kept.length ? <path d={`${drawn}L${kept.at(-1)!.x.toFixed(1)} ${base.toFixed(1)}L${kept[0].x.toFixed(1)} ${base.toFixed(1)}Z`} className={styles.area} /> : null}
                        <line x1={0} x2={width} y1={base} y2={base} className={styles.base} />
                        <path d={drawn} className={styles.line} />
                        {stop ? <line x1={x(stop.time)} x2={x(stop.time)} y1={0} y2={height} className={styles.crosshair} /> : null}
                        {stop && point ? <circle cx={x(stop.time)} cy={y(point.value)} r="4.5" className={styles.dot} /> : null}
                        {stop ? null : <circle cx={peak.x} cy={peak.y} r="4.5" className={styles.dot} />}
                      </svg>
                    )
                  }}
                </ChartContainer>
              </span>
              <span className={styles.said} aria-hidden="true">
                <strong>{stop ? (point ? change(point.value) : '') : change(lane.peak.value)}</strong>
                <small>{stop ? formatInstrumentDate(point?.date ?? stop.date) : lane.peak.after}</small>
              </span>
            </li>
          )
        })}
        <li className={styles.lane} aria-hidden="true">
          <span />
          <span className={styles.axis}>
            <ChartContainer className={styles.container} loadingText="">
              {({ width, height }) => {
                const ticks = timeTicks(from, to, width < 420 ? 4 : 8)
                const x = scaleOf(from, to, 0, width)
                return (
                  <svg width={width} height={height} className={styles.svg}>
                    {placeXLabels(ticks.map((tick, at) => ({ index: at, label: tick.label })), ticks.map((tick) => ({ date: String(tick.time), x: x(tick.time) })), 0, width)
                      .map(({ key, x: at, label }) => <text key={key} x={at} y={14} textAnchor="middle" className={temporal.axisLabel}>{label}</text>)}
                  </svg>
                )
              }}
            </ChartContainer>
          </span>
          <span />
        </li>
      </ol>
    </div>
  )
}
