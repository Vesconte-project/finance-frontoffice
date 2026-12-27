'use client'

import { useCallback, useMemo, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react'
import ChartContainer from '@/components/charts/ChartContainer'
import OverlayChart from '@/components/charts/OverlayChart'
import temporal from '@/components/charts/TemporalLineChart.module.css'
import { ChartLegend, Reading, stepKey, useDismiss } from '@/components/charts/chartKit'
import SegmentedControl from '@/components/ui/SegmentedControl'
import MissingValue from '@/components/ui/MissingValue'
import type { Fall, FallsData } from '@/lib/instruments/charts-time'
import { domainOf, keepClear, niceTicks, pathOf, scaleOf } from '@/lib/instruments/charts-time-geometry'
import { fallWords } from '@/lib/instruments/falls'
import { formatAxisValue, formatInstrumentDate, formatInstrumentValue } from '@/lib/instruments/format'
import { nearestStop, runsOf, stopsOf, thin, timed, timeOf, timeTicks, valueAt } from '@/lib/instruments/series'
import styles from './FallsChart.module.css'

const PERCENT = { kind: 'percent' } as const
const VIEWS = ['Over time', 'From the peak'] as const

/**
 * How bad it got and how long the way back took. One drawing at a time: the distance below
 * the last high through time, or the same falls laid over each other from their peak. The
 * list under it names the deepest, with the months down and the months back on one scale;
 * a row lights its fall in the drawing and the other way round.
 *
 * Without `points` only the ends of each fall are known, and the list stands alone. The second
 * drawing needs the `path` of every fall.
 *
 * Narrow (under 520 px): the list carries the names, dates and lengths in two lines a row,
 * and the area above it keeps the numbers of the falls only.
 *
 * Usage: `<FallsChart ariaLabel="Distance below the last high" data={falls} />`
 */
export default function FallsChart({ data, ariaLabel, subject = 'Below the last high' }: { data: FallsData; ariaLabel: string; /** The first line's name when there are two. */ subject?: string }) {
  const falls = data.falls.slice(0, 5)
  const [view, setView] = useState<(typeof VIEWS)[number]>(VIEWS[0])
  const [chosen, setChosen] = useState<string | null>(null)
  // The row under the pointer lights its fall and leaves; a press keeps it.
  const [over, setOver] = useState<string | null>(null)
  const [stopIndex, setStopIndex] = useState<number | null>(null)
  const clear = useCallback(() => setStopIndex(null), [])
  const ref = useDismiss<HTMLDivElement>(stopIndex !== null, clear)

  const gaps = data.gaps ?? [], last = data.points.at(-1)?.date
  const { line, other, stops, from, to } = useMemo(() => {
    const start = timeOf(data.span?.[0] ?? data.points[0]?.date ?? '')
    const points = timed(data.points, start)
    return { line: points, other: data.compare ? timed(data.compare.points, start) : [], stops: stopsOf([points], [], start), from: start, to: data.span ? timeOf(data.span[1]) : points.at(-1)?.time ?? start }
  }, [data])
  const [low] = useMemo(() => domainOf([0, ...data.points.map((point) => point.value), ...(data.compare?.points.map((point) => point.value) ?? [])], 0.1), [data])

  const endOf = (fall: Fall) => (fall.recovered ? timeOf(fall.recovered) : to)
  const fallAt = (time: number) => falls.find((fall) => time >= timeOf(fall.from) && time <= endOf(fall))
  const stop = stopIndex === null ? null : stops[stopIndex] ?? null
  const lit = stop ? fallAt(stop.time)?.key ?? null : over ?? chosen
  const spoken = (index: number) => {
    const at = stops[index]
    const value = at ? valueAt(line, at.time) : null
    return at && value ? `${formatInstrumentDate(at.date)}: ${formatInstrumentValue(value.value, PERCENT)}` : ''
  }
  const longest = Math.max(1, ...falls.map((fall) => fall.monthsDown + (fall.monthsBack ?? 0)))

  return (
    <div className={styles.root}>
      {data.points.length ? <div className={styles.head}>
        {data.compare && view === VIEWS[0] ? (
          <ChartLegend items={[{ key: 'subject', label: subject, look: 'down' }, { key: 'compare', label: data.compare.label, look: 'ink' }]} />
        ) : null}
        {falls.length > 1 && falls.every((fall) => fall.path) ? <SegmentedControl options={VIEWS} value={view} onChange={(next) => { setView(next); setStopIndex(null) }} ariaLabel="View" analyticsId="falls_view" className={styles.views} /> : null}
      </div> : null}

      {view === VIEWS[1] ? (
        <OverlayChart
          lines={falls.map((fall) => ({ ...fall, path: fall.path ?? [], current: fall.recovered === null }))}
          unit={PERCENT}
          ariaLabel={`${ariaLabel}, counted from each peak`}
          stepName="month"
          startLabel="peak"
          chosen={over ?? chosen}
          onChoose={setChosen}
        />
      ) : data.points.length === 0 ? null : (
        <div
          ref={ref}
          className={styles.plot}
          role="slider"
          tabIndex={0}
          aria-label={ariaLabel}
          aria-valuemin={0}
          aria-valuemax={Math.max(0, stops.length - 1)}
          aria-valuenow={stopIndex ?? Math.max(0, stops.length - 1)}
          aria-valuetext={spoken(stopIndex ?? stops.length - 1)}
          onKeyDown={(event: KeyboardEvent) => {
            const next = stepKey(event, stopIndex, stops.length)
            if (next !== undefined) setStopIndex(next)
          }}
          onBlur={clear}
          data-swipe-ignore=""
        >
          <ChartContainer className={styles.container} loadingText="">
            {({ width, height }) => {
              if (line.length === 0) return null
              const compact = width <= 519
              const ticks = niceTicks(low, 0, compact ? 4 : 5)
              const right = Math.max(...ticks.map((tick) => formatAxisValue(tick, PERCENT).length)) * (compact ? 7.9 : 7.3) + 12
              const box = { left: 4, right: width - right, top: 8, bottom: height - 26 }
              const x = scaleOf(from, to, box.left, box.right), y = scaleOf(low, 0, box.bottom, box.top)
              const placed = (points: typeof line) => runsOf(points, gaps).map((run) => thin(run, (time) => Math.round(x(time))).map((point) => ({ x: x(point.time), y: y(point.value) })))
              const drawn = placed(line), path = (runs: typeof drawn) => runs.map((run) => pathOf(run)).join('')
              const area = (runs: typeof drawn) => runs.map((run) => `${pathOf(run)}L${run.at(-1)!.x.toFixed(1)} ${box.top}L${run[0].x.toFixed(1)} ${box.top}Z`).join('')
              const xTicks = timeTicks(from, to, compact ? 4 : 8)
              // The deepest first; on a phone the number alone, its name in the list below.
              const names = keepClear(falls.map((fall, index) => {
                const label = compact ? String(index + 1) : `${index + 1}  ${fall.label}`
                const wide = label.length * 6.8 + 6
                const at = { x: x(timeOf(fall.low)), y: y(fall.depth) }
                const left = Math.max(box.left, Math.min(box.right - wide, at.x - wide / 2))
                return { key: fall.key, label, x: left + wide / 2, y: at.y + 15, left, right: left + wide, top: at.y + 3, bottom: at.y + 19 }
              }), [], { left: 0, right: width, top: 0, bottom: height - 10 })
              const value = stop ? valueAt(line, stop.time) : null
              const beside = stop && other.length ? valueAt(other, stop.time) : null
              const at = stop && value ? { x: x(stop.time), y: y(value.value) } : null
              const read = (event: PointerEvent<SVGRectElement>) => {
                const frame = event.currentTarget.getBoundingClientRect()
                const share = Math.max(0, Math.min(1, (event.clientX - frame.left) / frame.width))
                setStopIndex(nearestStop(stops, from + share * (to - from)))
              }
              return (
                <div className={styles.canvas} data-chart-variant={compact ? 'compact' : 'wide'}>
                  <svg width={width} height={height} className={styles.svg} aria-hidden="true">
                    {ticks.map((tick) => (
                      <g key={tick}>
                        <line x1={box.left} x2={box.right} y1={y(tick)} y2={y(tick)} className={tick === 0 ? styles.zero : temporal.gridLine} />
                        <text x={width - 2} y={y(tick) + 4} textAnchor="end" className={temporal.axisValue}>{formatAxisValue(tick, PERCENT)}</text>
                      </g>
                    ))}
                    <path d={area(drawn)} className={styles.area} />
                    {falls.filter((fall) => fall.key === lit).map((fall) => (
                      <path key={fall.key} d={area(placed(line.filter((point) => point.time >= timeOf(fall.from) && point.time <= endOf(fall))))} className={styles.litArea} />
                    ))}
                    <path d={path(drawn)} className={styles.line} />
                    {other.length ? <path d={path(placed(other))} className={styles.compare} /> : null}
                    {names.map((name) => <text key={name.key} x={name.x} y={name.y} textAnchor="middle" className={styles.name} data-lit={name.key === lit ? 'true' : undefined}>{name.label}</text>)}
                    {xTicks.map((tick) => (
                      <text key={tick.time} x={Math.max(16, Math.min(box.right - 12, x(tick.time)))} y={height - 6} textAnchor="middle" className={temporal.axisLabel}>{tick.label}</text>
                    ))}
                    {at ? <line x1={at.x} x2={at.x} y1={box.top} y2={box.bottom} className={styles.crosshair} /> : null}
                    {at ? <circle cx={at.x} cy={at.y} r="4.5" className={styles.dot} /> : null}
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
                  {at && value && stop ? (
                    <Reading
                      at={at}
                      bounds={{ width, height }}
                      title={formatInstrumentDate(stop.date)}
                      rows={[
                        { key: 'subject', label: subject, look: data.compare ? 'down' : undefined, value: formatInstrumentValue(value.value, PERCENT) },
                        ...(beside && data.compare ? [{ key: 'compare', label: data.compare.label, look: 'ink' as const, value: formatInstrumentValue(beside.value, PERCENT) }] : []),
                      ]}
                    />
                  ) : null}
                </div>
              )
            }}
          </ChartContainer>
        </div>
      )}

      {falls.length === 0 ? <MissingValue variant="label" reason="No falls yet" /> : (
        <div className={styles.falls}>
          <p className={styles.key} aria-hidden="true"><i data-part="down" />Months down<i data-part="back" />{data.back === 'half' ? 'Months to half back' : 'Months back'}</p>
          <ol className={styles.list} aria-label="Deepest falls">
            {falls.map((fall, index) => (
              <li key={fall.key}>
                <button
                  type="button"
                  className={styles.fall}
                  aria-pressed={chosen === fall.key}
                  data-lit={lit === fall.key ? 'true' : undefined}
                  onClick={() => setChosen((current) => (current === fall.key ? null : fall.key))}
                  onPointerEnter={(event) => { if (event.pointerType === 'mouse') setOver(fall.key) }}
                  onPointerLeave={(event) => { if (event.pointerType === 'mouse') setOver(null) }}
                >
                  <span className={styles.rank} aria-hidden="true">{index + 1}</span>
                  <span className={styles.fallName}>{fall.label}{fall.belowZero ? ', price below zero' : ''}<small>{formatInstrumentDate(fall.from)} to {formatInstrumentDate(fall.recovered ?? fall.until ?? last ?? fall.low)}</small></span>
                  <strong className={styles.depth}>{formatInstrumentValue(fall.depth, PERCENT)}</strong>
                  <span className={styles.length}>
                    <span className={styles.lengthTrack} aria-hidden="true" style={{ '--months-down': `${(fall.monthsDown / longest) * 100}%`, '--months-back': `${((fall.monthsBack ?? 0) / longest) * 100}%` } as CSSProperties}>
                      <i data-part="down" /><i data-part="back" />
                    </span>
                    <span className={styles.lengthText}>{fallWords(fall, data.back)}</span>
                  </span>
                </button>
              </li>
            ))}
          </ol>
        </div>
      )}
    </div>
  )
}
