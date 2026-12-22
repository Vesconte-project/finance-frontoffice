'use client'

import { useCallback, useMemo, useState, type KeyboardEvent, type PointerEvent } from 'react'
import ChartContainer from '@/components/charts/ChartContainer'
import { placeXLabels } from '@/components/charts/TemporalLineChart'
import temporal from '@/components/charts/TemporalLineChart.module.css'
import ChartTable from '@/components/charts/ChartTable'
import { Reading, stepKey, useDismiss } from '@/components/charts/chartKit'
import type { SpreadDay } from '@/lib/instruments/charts-time'
import { domainOf, everyNth, niceTicks, pathOf, scaleOf } from '@/lib/instruments/charts-time-geometry'
import { formatAxisValue, formatInstrumentDate, formatInstrumentValue } from '@/lib/instruments/format'
import { nearestStop, timeOf, timeTicks, timed, valueAt } from '@/lib/instruments/series'
import type { InstrumentUnit, SeriesPoint } from '@/lib/instruments/view'
import styles from './SpreadColumns.module.css'

const PERCENT = { kind: 'percent' } as const

/**
 * How a whole group spreads around a line, day by day: each day one column of 100%, those
 * above the line from the floor up, those below hanging from the top. The edge between
 * them, drawn in ink, is the share above. The group's own level can run over it on the
 * same days.
 *
 * Narrow (under 520 px): one column for every few days, so a column keeps 4 px; the line
 * under the chart says how many.
 *
 * Usage: `<SpreadColumns ariaLabel="Members by distance from their average" bands={bands} days={days} aboveLabel="Above their average" />`
 */
export default function SpreadColumns({ days, bands, ariaLabel, aboveLabel, level }: {
  /** Oldest first, one a trading day, at most five years. */
  days: readonly SpreadDay[]
  /** From the farthest above to the farthest below, in the order of `shares`. */
  bands: readonly { key: string; label: string; side: 'above' | 'below' }[]
  ariaLabel: string
  aboveLabel: string
  level?: { label: string; unit: InstrumentUnit; points: readonly SeriesPoint[] }
}) {
  const [date, setDate] = useState<string | null>(null)
  const clear = useCallback(() => setDate(null), [])
  const ref = useDismiss<HTMLDivElement>(date !== null, clear)
  const index = date === null ? null : days.findIndex((day) => day.date === date)
  const line = useMemo(() => (level ? timed(level.points, timeOf(days[0]?.date ?? '')) : []), [level, days])
  const spoken = (at: number) => (days[at] ? `${formatInstrumentDate(days[at].date)}: ${aboveLabel} ${formatInstrumentValue(days[at].above, PERCENT)}` : '')
  // Strength from the line outwards, on each side.
  const strength = bands.map((band, order) => {
    const same = bands.map((item, place) => ({ item, place })).filter(({ item }) => item.side === band.side)
    const at = same.findIndex(({ place }) => place === order)
    const out = band.side === 'above' ? same.length - 1 - at : at
    return same.length > 1 ? out / (same.length - 1) : 1
  })

  return (
    <div className={styles.root}>
      <ul className={styles.legend} aria-label="Bands">
        {bands.map((band, order) => <li key={band.key}><i data-side={band.side} style={{ opacity: 0.32 + strength[order] * 0.68 }} aria-hidden="true" />{band.label}</li>)}
      </ul>
      <div
        ref={ref}
        className={styles.plot}
        data-level={level ? 'true' : undefined}
        role="slider"
        tabIndex={0}
        aria-label={ariaLabel}
        aria-valuemin={0}
        aria-valuemax={Math.max(0, days.length - 1)}
        aria-valuenow={index ?? Math.max(0, days.length - 1)}
        aria-valuetext={spoken(index ?? days.length - 1)}
        onKeyDown={(event: KeyboardEvent) => {
          const next = stepKey(event, index, days.length)
          if (next !== undefined) setDate(next === null ? null : days[next].date)
        }}
        onBlur={clear}
        data-swipe-ignore=""
      >
        <ChartContainer className={styles.container} loadingText="">
          {({ width, height }) => {
            if (days.length === 0) return null
            const compact = width <= 519
            const box = { left: 4, right: width - 46, bottom: height - 26 }
            const top = level ? Math.round((height - 26) * 0.36) : 8
            const drawn = everyNth(days, Math.floor((box.right - box.left) / (compact ? 4 : 2)))
            const every = Math.max(1, Math.round(days.length / drawn.length))
            const wide = (box.right - box.left) / drawn.length
            const y = scaleOf(0, 100, box.bottom, top + (level ? 14 : 0))
            const times = drawn.map((day) => timeOf(day.date))
            const centre = (at: number) => box.left + (at + 0.5) * wide
            const placeOf = (time: number) => centre(nearestStop(times.map((item) => ({ time: item, date: '', gap: null })), time))
            // One outline for each band: its columns side by side, never a slope between two days.
            const edges = drawn.map((day) => {
              let from = 0
              return day.shares.map((share) => { from += share; return from })
            })
            const outline = (order: number) => {
              const low = (at: number) => y(order === 0 ? 0 : edges[at][order - 1]), high = (at: number) => y(edges[at][order])
              const there = drawn.map((_, at) => `${at ? 'V' : `M${box.left} `}${high(at).toFixed(1)}H${(box.left + (at + 1) * wide).toFixed(1)}`).join('')
              const back = drawn.map((_, place) => drawn.length - 1 - place).map((at) => `V${low(at).toFixed(1)}H${(box.left + at * wide).toFixed(1)}`).join('')
              return `${there}${back}Z`
            }
            const edge = drawn.map((day, at) => `${at ? 'V' : `M${box.left} `}${y(day.above).toFixed(1)}H${(box.left + (at + 1) * wide).toFixed(1)}`).join('')
            const from = times[0], to = times[times.length - 1]
            const ticks = timeTicks(from, to, compact ? 4 : 8)
            const labels = placeXLabels(ticks.map((tick, at) => ({ index: at, label: tick.label })), ticks.map((tick) => ({ date: String(tick.time), x: placeOf(tick.time) })), box.left, box.right - box.left)
            const [low, high] = domainOf(line.map((point) => point.value))
            const levelY = scaleOf(low, high, top - 8, 18)
            const levelTicks = level ? niceTicks(low, high, 2) : []
            const day = index === null ? null : days[index]
            const x = day ? placeOf(timeOf(day.date)) : 0
            const beside = day ? valueAt(line, timeOf(day.date)) : null
            const read = (event: PointerEvent<SVGRectElement>) => {
              const frame = event.currentTarget.getBoundingClientRect()
              const at = Math.floor(((event.clientX - frame.left) / frame.width) * drawn.length)
              setDate(drawn[Math.max(0, Math.min(drawn.length - 1, at))].date)
            }
            return (
              <div className={styles.canvas} data-chart-variant={compact ? 'compact' : 'wide'}>
                <svg width={width} height={height} className={styles.svg} aria-hidden="true">
                  {level ? (
                    <>
                      {levelTicks.map((tick) => (
                        <g key={tick}>
                          <line x1={box.left} x2={box.right} y1={levelY(tick)} y2={levelY(tick)} className={temporal.gridLine} />
                          <text x={width - 2} y={levelY(tick) + 4} textAnchor="end" className={temporal.axisValue}>{formatAxisValue(tick, level.unit)}</text>
                        </g>
                      ))}
                      <path d={pathOf(drawn.flatMap((item, at) => { const point = valueAt(line, times[at]); return point ? [{ x: centre(at), y: levelY(point.value) }] : [] }))} className={styles.level} />
                      <text x={box.left} y={11} className={styles.name}>{level.label}</text>
                    </>
                  ) : null}
                  {bands.map((band, order) => <path key={band.key} d={outline(order)} className={styles.band} data-side={band.side} style={{ opacity: 0.32 + strength[order] * 0.68 }} />)}
                  {[0, 50, 100].map((tick) => (
                    <g key={tick}>
                      {tick === 50 ? <line x1={box.left} x2={box.right} y1={y(tick)} y2={y(tick)} className={styles.half} /> : null}
                      <text x={width - 2} y={y(tick) + (tick === 100 ? 9 : 4)} textAnchor="end" className={temporal.axisValue}>{tick}%</text>
                    </g>
                  ))}
                  <path d={edge} className={styles.edgeHalo} />
                  <path d={edge} className={styles.edge} />
                  {labels.map(({ key, x: at, label }) => <text key={key} x={at} y={height - 6} textAnchor="middle" className={temporal.axisLabel}>{label}</text>)}
                  {day ? <line x1={x} x2={x} y1={level ? 14 : top} y2={box.bottom} className={styles.crosshair} /> : null}
                  {beside ? <circle cx={x} cy={levelY(beside.value)} r="4.5" className={styles.dot} /> : null}
                  <rect
                    x={box.left}
                    y={0}
                    width={Math.max(1, box.right - box.left)}
                    height={height}
                    fill="transparent"
                    onPointerDown={read}
                    onPointerMove={read}
                    onPointerLeave={(event) => { if (event.pointerType === 'mouse') clear() }}
                  />
                </svg>
                {every > 1 ? <p className={styles.sampled}>One column for {every} trading days</p> : null}
                {day ? (
                  <Reading
                    at={{ x, y: height / 2 }}
                    bounds={{ width, height }}
                    title={formatInstrumentDate(day.date)}
                    rows={[
                      ...(beside && level ? [{ key: 'level', label: level.label, value: formatInstrumentValue(beside.value, level.unit) }] : []),
                      { key: 'above', label: aboveLabel, value: formatInstrumentValue(day.above, PERCENT) },
                      ...bands.map((band, order) => ({ key: `band-${band.key}`, label: band.label, value: formatInstrumentValue(day.shares[order], PERCENT) })),
                    ]}
                  />
                ) : null}
              </div>
            )
          }}
        </ChartContainer>
      </div>
      <ChartTable
        caption={ariaLabel}
        head={['Date', aboveLabel, ...bands.map((band) => band.label)]}
        rows={() => [...days].reverse().map((day) => ({ key: day.date, cells: [formatInstrumentDate(day.date), formatInstrumentValue(day.above, PERCENT), ...day.shares.map((share) => formatInstrumentValue(share, PERCENT))] }))}
      />
    </div>
  )
}
