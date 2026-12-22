'use client'

import { useCallback, useMemo, useState, type KeyboardEvent, type PointerEvent } from 'react'
import ChartContainer from '@/components/charts/ChartContainer'
import temporal from '@/components/charts/TemporalLineChart.module.css'
import { Reading, stepKey, useDismiss } from '@/components/charts/chartKit'
import SegmentedControl from '@/components/ui/SegmentedControl'
import type { PriceFallsData } from '@/lib/instruments/charts-rows'
import { domainOf, keepClear, niceTicks, pathOf, scaleOf } from '@/lib/instruments/charts-time-geometry'
import { changeTone, formatAxisValue, formatInstrumentChange, formatInstrumentDate, formatInstrumentValue } from '@/lib/instruments/format'
import { nearestStop, stopsOf, thin, timed, timeOf, timeTicks, valueAt } from '@/lib/instruments/series'
import type { InstrumentUnit } from '@/lib/instruments/view'
import styles from './PriceWithFalls.module.css'

const PERCENT = { kind: 'percent' } as const
const SCALES = ['Log', 'Plain'] as const
const months = (count: number) => `${count} month${count === 1 ? '' : 's'}`

/** 1, 2 and 5 of each power of ten inside the scale, or the powers alone when that is too many. */
function logTicks(low: number, high: number, limit: number): number[] {
  const all = (units: readonly number[]) => {
    const found: number[] = []
    for (let power = Math.floor(Math.log10(low)); power <= Math.ceil(Math.log10(high)); power += 1) for (const unit of units) {
      const tick = unit * 10 ** power
      if (tick >= low && tick <= high) found.push(tick)
    }
    return found
  }
  for (const units of [[1, 2, 5], [1, 3], [1]]) {
    const ticks = all(units)
    if (ticks.length <= limit) return ticks
  }
  return all([1]).filter((_, index) => index % 2 === 0)
}

/**
 * A price and, under it on the same days, how far it stood below its last high. The two
 * share one time axis and one reading, so a gain is never seen without the fall inside it.
 * The log scale gives the same height to the same percentage.
 *
 * `FallsChart` draws the falls alone and `SeriesChart` the price alone; two of them would
 * each carry their own dates and their own pointer.
 *
 * Narrow (under 520 px): the falls keep their depth in the drawing; when they came and how
 * long they lasted stands in the list under it.
 *
 * Usage: `<PriceWithFalls ariaLabel="Bitcoin in US dollars" unit={{ kind: 'money', currency: 'USD' }} data={data} defaultRange="All" />`
 */
export default function PriceWithFalls({ data, unit, ariaLabel, defaultRange }: {
  data: PriceFallsData
  unit: InstrumentUnit
  ariaLabel: string
  defaultRange?: string
}) {
  const [rangeKey, setRangeKey] = useState(defaultRange ?? data.ranges.at(-1)?.key ?? '')
  const [scale, setScale] = useState<(typeof SCALES)[number]>(SCALES[0])
  const [index, setIndex] = useState<number | null>(null)
  const clear = useCallback(() => setIndex(null), [])
  const ref = useDismiss<HTMLDivElement>(index !== null, clear)
  const range = data.ranges.find((item) => item.key === rangeKey) ?? data.ranges.at(-1)
  const from = timeOf(range?.from ?? data.price[0].date)
  const price = useMemo(() => timed(data.price, from), [data.price, from])
  const below = useMemo(() => timed(data.below, from), [data.below, from])
  const stops = useMemo(() => stopsOf([price], [], from), [price, from])
  const start = price[0]?.time ?? from, to = price.at(-1)?.time ?? from
  const falls = data.falls.filter((fall) => timeOf(fall.low) >= from)
  const last = stops.length - 1
  const change = range?.changes[0]
  const spoken = (at: number) => {
    const stop = stops[at]
    const value = stop && valueAt(price, stop.time), under = stop && valueAt(below, stop.time)
    return value && under ? `${formatInstrumentDate(stop.date)}: ${formatInstrumentValue(value.value, unit)}, ${formatInstrumentValue(under.value, PERCENT)} from its last high` : ''
  }
  return (
    <div className={styles.root}>
      <div className={styles.head}>
        {change ? (
          <p className={styles.change} aria-live="polite">
            <strong data-tone={changeTone(change.value, change.tone)}>{formatInstrumentChange(change)}</strong> {change.period}
          </p>
        ) : <span />}
        <div className={styles.controls}>
          <SegmentedControl options={SCALES} value={scale} onChange={setScale} ariaLabel="Scale" analyticsId="price_falls_scale" className={styles.control} />
          <SegmentedControl options={data.ranges.map((item) => item.key)} value={range?.key ?? ''} onChange={(key) => { setRangeKey(key); clear() }} ariaLabel="Range" analyticsId="price_falls_range" className={styles.control} />
        </div>
      </div>
      <div
        ref={ref}
        className={styles.plot}
        role="slider"
        tabIndex={0}
        aria-label={ariaLabel}
        aria-valuemin={0}
        aria-valuemax={Math.max(0, last)}
        aria-valuenow={index ?? Math.max(0, last)}
        aria-valuetext={spoken(index ?? last)}
        onKeyDown={(event: KeyboardEvent) => {
          const next = stepKey(event, index, stops.length)
          if (next !== undefined) setIndex(next)
        }}
        onBlur={clear}
        data-swipe-ignore=""
      >
        <ChartContainer className={styles.container} loadingText="">
          {({ width, height }) => {
            if (price.length === 0) return null
            const compact = width <= 519
            const least = price.reduce((low, point) => Math.min(low, point.value), Infinity), most = price.reduce((high, point) => Math.max(high, point.value), -Infinity)
            const log = scale === 'Log'
            const [floor, ceiling] = log ? [least / 1.12, most * 1.12] : domainOf([least, most], 0.05)
            const ticks = log ? logTicks(floor, ceiling, compact ? 5 : 7) : niceTicks(floor, ceiling, compact ? 4 : 5)
            const deepest = Math.min(-5, below.reduce((low, point) => Math.min(low, point.value), 0))
            const underTicks = niceTicks(deepest * 1.05, 0, 3)
            const right = Math.max(...[...ticks.map((tick) => formatAxisValue(tick, unit)), '\u221280%'].map((label) => label.length)) * (compact ? 7.9 : 7.3) + 12
            const box = { left: 4, right: width - right }
            const split = Math.round((height - 24) * 0.66)
            const upper = { top: 8, bottom: split - 10 }, lower = { top: split + 10, bottom: height - 26 }
            const x = scaleOf(start, to, box.left, box.right)
            const flat = scaleOf(log ? Math.log10(floor) : floor, log ? Math.log10(ceiling) : ceiling, upper.bottom, upper.top)
            const y = (value: number) => flat(log ? Math.log10(value) : value)
            const under = scaleOf(deepest * 1.05, 0, lower.bottom, lower.top)
            const column = (time: number) => Math.round(x(time))
            const line = thin(price, column).map((point) => ({ x: x(point.time), y: y(point.value) }))
            const fall = thin(below, column).map((point) => ({ x: x(point.time), y: under(point.value) }))
            const xTicks = timeTicks(start, to, compact ? 4 : 8)
            const names = keepClear(falls.map((item) => {
              const label = compact ? formatInstrumentValue(Math.round(item.depth), PERCENT).replace('.0', '') : `${item.label}  ${formatInstrumentValue(item.depth, PERCENT)}`
              const wide = label.length * 6.6 + 6
              const at = x(timeOf(item.low))
              const left = Math.max(box.left, Math.min(box.right - wide, at - wide / 2))
              const top = under(0) + 6
              return { key: item.key, label, x: left + wide / 2, y: top + 9, left, right: left + wide, top, bottom: top + 14 }
            }))
            const stop = index === null ? null : stops[index] ?? null
            const value = stop ? valueAt(price, stop.time) : null
            const depth = stop ? valueAt(below, stop.time) : null
            const read = (event: PointerEvent<SVGRectElement>) => {
              const frame = event.currentTarget.getBoundingClientRect()
              const share = Math.max(0, Math.min(1, (event.clientX - frame.left) / frame.width))
              setIndex(nearestStop(stops, start + share * (to - start)))
            }
            return (
              <div className={styles.canvas} data-chart-variant={compact ? 'compact' : 'wide'}>
                <svg width={width} height={height} className={styles.svg} aria-hidden="true">
                  {ticks.map((tick) => (
                    <g key={tick}>
                      <line x1={box.left} x2={box.right} y1={y(tick)} y2={y(tick)} className={temporal.gridLine} />
                      <text x={width - 2} y={y(tick) + 4} textAnchor="end" className={temporal.axisValue}>{formatAxisValue(tick, unit)}</text>
                    </g>
                  ))}
                  {underTicks.map((tick) => (
                    <g key={tick}>
                      <line x1={box.left} x2={box.right} y1={under(tick)} y2={under(tick)} className={tick === 0 ? styles.zero : temporal.gridLine} />
                      <text x={width - 2} y={under(tick) + 4} textAnchor="end" className={temporal.axisValue}>{formatAxisValue(tick, PERCENT)}</text>
                    </g>
                  ))}
                  <path d={pathOf(line)} className={styles.line} />
                  <path d={`${pathOf(fall)}L${fall.at(-1)!.x.toFixed(1)} ${lower.top}L${fall[0].x.toFixed(1)} ${lower.top}Z`} className={styles.area} />
                  <path d={pathOf(fall)} className={styles.fall} />
                  {names.map((name) => <text key={name.key} x={name.x} y={name.y} textAnchor="middle" className={styles.name}>{name.label}</text>)}
                  {xTicks.map((tick) => <text key={tick.time} x={Math.max(16, Math.min(box.right - 12, x(tick.time)))} y={height - 6} textAnchor="middle" className={temporal.axisLabel}>{tick.label}</text>)}
                  {stop ? <line x1={x(stop.time)} x2={x(stop.time)} y1={upper.top} y2={lower.bottom} className={styles.crosshair} /> : null}
                  {stop && value ? <circle cx={x(stop.time)} cy={y(value.value)} r="4.5" className={styles.dot} /> : null}
                  {stop && depth ? <circle cx={x(stop.time)} cy={under(depth.value)} r="4" className={styles.dot} data-part="fall" /> : null}
                  <rect x={box.left} y={0} width={Math.max(1, box.right - box.left)} height={height} fill="transparent" onPointerDown={read} onPointerMove={read} onPointerLeave={(event) => { if (event.pointerType === 'mouse') clear() }} />
                </svg>
                {stop && value && depth ? (
                  <Reading at={{ x: x(stop.time), y: y(value.value) }} bounds={{ width, height }} title={formatInstrumentDate(stop.date)} rows={[
                    { key: 'price', label: 'Close', value: formatInstrumentValue(value.value, unit) },
                    { key: 'fall', label: 'From its last high', value: formatInstrumentValue(depth.value, PERCENT) },
                  ]} />
                ) : null}
              </div>
            )
          }}
        </ChartContainer>
      </div>
      {falls.length ? (
        <ol className={styles.falls} aria-label="Deepest falls">
          {falls.map((fall) => (
            <li key={fall.key}>
              <strong>{formatInstrumentValue(fall.depth, PERCENT)}</strong>
              <span>{formatInstrumentDate(fall.from.slice(0, 7))}</span>
              <small>{months(fall.monthsDown)} down, {fall.monthsBack === null ? 'not back yet' : `${fall.monthsBack} back`}</small>
            </li>
          ))}
        </ol>
      ) : null}
    </div>
  )
}
