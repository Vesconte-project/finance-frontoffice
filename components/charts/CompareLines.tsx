'use client'

import { useCallback, useMemo, useState, type KeyboardEvent, type PointerEvent } from 'react'
import ChartContainer from '@/components/charts/ChartContainer'
import shades from '@/components/charts/LineShades.module.css'
import { placeXLabels } from '@/components/charts/TemporalLineChart'
import temporal from '@/components/charts/TemporalLineChart.module.css'
import ChartTable from '@/components/charts/ChartTable'
import { Reading, stepKey, useDismiss } from '@/components/charts/chartKit'
import MissingValue from '@/components/ui/MissingValue'
import type { CompareSeries } from '@/lib/instruments/charts-funds'
import { domainOf, niceTicks, pathOf, scaleOf } from '@/lib/instruments/charts-time-geometry'
import type { ChangeBasis } from '@/lib/instruments/view'
import { formatAxisValue, formatInstrumentDate, formatSignedInstrumentValue } from '@/lib/instruments/format'
import { spreadLabels } from '@/lib/instruments/parts'
import { timed, timeTicks, valueAt } from '@/lib/instruments/series'
import styles from './CompareLines.module.css'

const PERCENT = { kind: 'percent' } as const

/**
 * Up to six lines begun together at 0%, each named where it ends with what it came to. The
 * first is the page's own. `SeriesChart` draws one to three lines with a legend; past three
 * a legend sends the eye back and forth, so here the name stands at the line.
 *
 * Narrow: the names leave the plot for a list under it, ranked, with the same end values.
 *
 * Usage: `<CompareLines ariaLabel="The index beside others" series={shown} range="5Y" basis="price" />`
 */
export default function CompareLines({ series, range, basis, ariaLabel, order = series.map((item) => item.key) }: {
  series: readonly CompareSeries[]
  range: string
  /** What every line counts: the price alone, or what was paid out too. */
  basis: ChangeBasis
  ariaLabel: string
  /** Every key there is, so that a line keeps its look when others are taken away. */
  order?: readonly string[]
}) {
  const [date, setDate] = useState<string | null>(null)
  const clear = useCallback(() => setDate(null), [])
  const ref = useDismiss<HTMLDivElement>(date !== null, clear)
  const lines = useMemo(() => series.map((item) => ({ ...item, points: timed(item.byRange[range] ?? [], 0) })).filter((item) => item.points.length > 1), [series, range])
  if (lines.length === 0) return <MissingValue variant="label" subject={ariaLabel} reason="Too few dates" />

  const dates = lines[0].points
  const index = date === null ? null : Math.max(0, dates.findIndex((point) => point.date === date))
  const lookOf = (key: string) => String(Math.max(0, order.indexOf(key)))
  const last = (item: (typeof lines)[number]) => item.points[item.points.length - 1].value
  const ranked = [...lines].sort((a, b) => last(b) - last(a))
  const rowsAt = (at: number) => ranked.map((item) => ({ key: item.key, label: item.label, value: formatSignedInstrumentValue(valueAt(item.points, dates[at].time)?.value ?? 0, PERCENT) }))
  const at = index ?? dates.length - 1

  return (
    <div className={styles.root}>
      <p className={styles.basis}>{`Change to ${formatInstrumentDate(dates[dates.length - 1].date)}, ${basis}`}</p>
      <div
        ref={ref}
        className={styles.plot}
        role="slider"
        tabIndex={0}
        aria-label={ariaLabel}
        aria-valuemin={0}
        aria-valuemax={dates.length - 1}
        aria-valuenow={at}
        aria-valuetext={`${formatInstrumentDate(dates[at].date)}: ${rowsAt(at).map((row) => `${row.label} ${row.value}`).join(', ')}`}
        onKeyDown={(event: KeyboardEvent) => {
          const next = stepKey(event, index, dates.length)
          if (next !== undefined) setDate(next === null ? null : dates[next].date)
        }}
        onBlur={clear}
        data-swipe-ignore=""
      >
        <ChartContainer className={styles.container} loadingText="">
          {({ width, height }) => {
            const compact = width <= 639
            const named = compact ? 0 : Math.max(...lines.map((item) => item.label.length)) * 6.9 + 70
            const [low, high] = domainOf([0, ...lines.flatMap((item) => item.points.map((point) => point.value))], 0.05)
            const ticks = niceTicks(low, high, 5)
            const gutter = compact ? 48 : named
            const box = { left: compact ? 2 : 46, right: width - gutter, top: 10, bottom: height - 26 }
            const x = scaleOf(dates[0].time, dates[dates.length - 1].time, box.left, box.right), y = scaleOf(low, high, box.bottom, box.top)
            const months = timeTicks(dates[0].time, dates[dates.length - 1].time, compact ? 4 : 7)
            const labels = placeXLabels(months.map((tick, order1) => ({ index: order1, label: tick.label })), months.map((tick) => ({ date: String(tick.time), x: x(tick.time) })), box.left, box.right - box.left)
            const ends = spreadLabels(ranked.map((item) => ({ at: y(last(item)), width: 16 })), box.top - 6, box.bottom + 8, 3)
            const read = (event: PointerEvent<SVGRectElement>) => {
              const frame = event.currentTarget.getBoundingClientRect()
              const share = Math.max(0, Math.min(1, (event.clientX - frame.left) / frame.width))
              setDate(dates[Math.round(share * (dates.length - 1))].date)
            }
            return (
              <div className={styles.canvas} data-chart-variant={compact ? 'compact' : 'wide'}>
                <svg width={width} height={height} className={styles.svg} aria-hidden="true">
                  {ticks.map((tick) => (
                    <g key={tick}>
                      <line x1={box.left} x2={box.right} y1={y(tick)} y2={y(tick)} className={tick === 0 ? styles.zero : temporal.gridLine} />
                      <text x={compact ? width - 2 : box.left - 6} y={y(tick) + 4} textAnchor="end" className={temporal.axisValue}>{formatAxisValue(tick, PERCENT)}</text>
                    </g>
                  ))}
                  {[...lines].reverse().map((item) => <path key={item.key} d={pathOf(item.points.map((point) => ({ x: x(point.time), y: y(point.value) })))} className={shades.line} data-look={lookOf(item.key)} />)}
                  {compact ? null : ranked.map((item, order1) => (
                    <g key={item.key}>
                      <polyline points={`${box.right + 2},${y(last(item))} ${box.right + 10},${ends[order1]}`} className={styles.leader} />
                      <text x={box.right + 14} y={ends[order1] + 4} className={styles.name} data-own={item.key === order[0] || undefined}>{item.label} <tspan className={styles.end}>{formatSignedInstrumentValue(last(item), PERCENT)}</tspan></text>
                    </g>
                  ))}
                  {labels.map(({ key, x: place, label }) => <text key={key} x={place} y={height - 6} textAnchor="middle" className={temporal.axisLabel}>{label}</text>)}
                  {index !== null ? (
                    <>
                      <line x1={x(dates[index].time)} x2={x(dates[index].time)} y1={box.top} y2={box.bottom} className={styles.crosshair} />
                      {lines.map((item) => { const point = valueAt(item.points, dates[index].time); return point ? <circle key={item.key} cx={x(dates[index].time)} cy={y(point.value)} r="4" className={shades.dot} data-look={lookOf(item.key)} /> : null })}
                    </>
                  ) : null}
                  <rect x={box.left} y={0} width={Math.max(1, box.right - box.left)} height={height} fill="transparent" onPointerDown={read} onPointerMove={read} onPointerLeave={(event) => { if (event.pointerType === 'mouse') clear() }} />
                </svg>
                {index !== null ? <Reading at={{ x: x(dates[index].time), y: height / 2 }} bounds={{ width, height }} title={formatInstrumentDate(dates[index].date)} rows={rowsAt(index)} /> : null}
              </div>
            )
          }}
        </ChartContainer>
      </div>
      <ul className={styles.list} aria-label="Change to the last date">
        {ranked.map((item) => <li key={item.key}><span><i className={shades.key} data-look={lookOf(item.key)} aria-hidden="true" />{item.label}</span><strong>{formatSignedInstrumentValue(last(item), PERCENT)}</strong></li>)}
      </ul>
      <ChartTable caption={ariaLabel} head={['Date', ...lines.map((item) => item.label)]} rows={() => [...dates].reverse().map((point) => ({ key: point.date, cells: [formatInstrumentDate(point.date), ...lines.map((item) => formatSignedInstrumentValue(valueAt(item.points, point.time)?.value ?? 0, PERCENT))] }))} />
    </div>
  )
}
