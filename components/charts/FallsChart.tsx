'use client'

import { useCallback, useMemo, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react'
import ChartContainer from '@/components/charts/ChartContainer'
import OverlayChart from '@/components/charts/OverlayChart'
import temporal from '@/components/charts/TemporalLineChart.module.css'
import { Reading, stepKey, useDismiss } from '@/components/charts/chartKit'
import ShowAll from '@/components/instruments/ShowAll'
import MissingValue from '@/components/ui/MissingValue'
import SegmentedControl from '@/components/ui/SegmentedControl'
import type { Fall, FallsData } from '@/lib/instruments/charts-time'
import { domainOf, keepClear, niceTicks, pathOf, scaleOf } from '@/lib/instruments/charts-time-geometry'
import { formatAxisValue, formatInstrumentDate, formatInstrumentValue, gapName, listed } from '@/lib/instruments/format'
import { lateRows } from '@/lib/instruments/rows'
import { runsOf, stopAt, stopsOf, thin, timed, timeOf, timeTicks, valueAt, type SeriesStop } from '@/lib/instruments/series'
import { fallWords, WHOLE } from '@/lib/instruments/times'
import type { SeriesGap } from '@/lib/instruments/view'
import styles from './FallsChart.module.css'

const PERCENT = { kind: 'percent' } as const
const NO_GAPS: readonly SeriesGap[] = []
const VIEWS = ['Over time', 'From the peak'] as const
/** A fall is named in the drawing from this deep on, and on a phone from deeper: the others are in the list alone. */
const NAMED = 40, NAMED_NARROW = 55

/**
 * How bad it got and how long the way back took: the distance below the last high through time, and under it each fall in
 * the order it is given, with the months down and the months back on one scale. A row lights its fall in the drawing and
 * the other way round. A phone opens on five rows.
 *
 * `ranked`: the deepest falls of one price, the deepest first. Each has its place among them, a press keeps it lit, and with
 * the `path` of every fall the same falls can be laid over each other from their peak.
 *
 * Without `points` only the ends of each fall are known, and the list stands alone.
 *
 * A stretch without a value is blank: reading it says why, and so does one line under the drawing, in room that the drawing gives.
 *
 * Usage: `<FallsChart ariaLabel="Below the last high" data={falls} />`
 */
export default function FallsChart({ data, ariaLabel, ranked = false }: { data: FallsData; ariaLabel: string; ranked?: boolean }) {
  const { falls } = data, late = lateRows(falls.length)
  const [view, setView] = useState<(typeof VIEWS)[number]>(VIEWS[0])
  const [chosen, setChosen] = useState<string | null>(null)
  const [over, setOver] = useState<string | null>(null)
  const [stopIndex, setStopIndex] = useState<number | null>(null)
  const clear = useCallback(() => setStopIndex(null), [])
  const ref = useDismiss<HTMLDivElement>(stopIndex !== null, clear)

  const gaps = data.gaps ?? NO_GAPS
  const { line, stops, from, to } = useMemo(() => {
    const start = timeOf(data.span?.[0] ?? data.points[0]?.date ?? '')
    const points = timed(data.points, start)
    return { line: points, stops: stopsOf([points], data.gaps ?? NO_GAPS, start), from: start, to: data.span ? timeOf(data.span[1]) : points.at(-1)?.time ?? start }
  }, [data])
  const [low] = useMemo(() => domainOf([0, ...data.points.map((point) => point.value)], 0.1), [data])

  const endOf = (fall: Fall) => (fall.recovered ? timeOf(fall.recovered) : to)
  const fallAt = (time: number) => falls.find((fall) => time >= timeOf(fall.from) && time <= endOf(fall))
  const stop = stopIndex === null ? null : stops[stopIndex] ?? null
  const lit = stop ? fallAt(stop.time)?.key ?? null : over ?? chosen
  /** What a stop says: how far below, or of a stretch that is blank, all of it and why. */
  const said = ({ time, date, gap }: SeriesStop) => {
    const value = gap ? null : valueAt(line, time)
    return gap ? { title: gapName(gap), value, text: gap.reason } : value ? { title: formatInstrumentDate(date), value, text: formatInstrumentValue(value.value, PERCENT) } : null
  }
  const spoken = (index: number) => { const one = stops[index] && said(stops[index]); return one ? `${one.title}: ${one.text}` : '' }
  const blanks = [...new Set(gaps.map(({ reason }) => `${reason[0].toLowerCase()}${reason.slice(1)}`))]
  const longest = Math.max(1, ...falls.map((fall) => fall.monthsDown + (fall.monthsBack ?? 0)))

  return (
    <div className={styles.root}>
      {ranked && data.points.length && falls.length > 1 && falls.every((fall) => fall.path) ? <SegmentedControl options={VIEWS} value={view} onChange={(next) => { setView(next); setStopIndex(null) }} ariaLabel="View" analyticsId="falls_view" className={styles.views} /> : null}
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
        <div className={styles.drawing}>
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
                // The deepest first: a name with no room gives way to a deeper one's.
                const deepest = [...falls].sort((one, next) => one.depth - next.depth), names = keepClear(deepest.filter(({ depth }, place) => ranked || !place || -depth >= (compact ? NAMED_NARROW : NAMED)).map((fall, place) => {
                  // On a phone a ranked one is its number alone, its name in the list below.
                  const label = !ranked ? fall.label : compact ? String(place + 1) : `${place + 1}  ${fall.label}`
                  const wide = label.length * 6.8 + 6
                  const at = { x: x(timeOf(fall.low)), y: y(fall.depth) }
                  const left = Math.max(box.left, Math.min(box.right - wide, at.x - wide / 2))
                  return { key: fall.key, label, x: left + wide / 2, y: at.y + 15, left, right: left + wide, top: at.y + 3, bottom: at.y + 19 }
                }), [], { left: 0, right: width, top: 0, bottom: height - 10 })
                const one = stop ? said(stop) : null
                // A blank is read in its middle, where nothing is drawn.
                const middle = ({ from: first, to: end }: SeriesGap) => (x(Math.max(from, timeOf(first))) + x(Math.min(to, timeOf(end)))) / 2
                const at = stop && one ? { x: stop.gap ? middle(stop.gap) : x(stop.time), y: one.value ? y(one.value.value) : (box.top + box.bottom) / 2 } : null
                const read = (event: PointerEvent<SVGRectElement>) => {
                  const frame = event.currentTarget.getBoundingClientRect()
                  const share = Math.max(0, Math.min(1, (event.clientX - frame.left) / frame.width))
                  setStopIndex(stopAt(stops, gaps, from, from + share * (to - from)))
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
                      {names.map((name) => <text key={name.key} x={name.x} y={name.y} textAnchor="middle" className={styles.name} data-lit={name.key === lit ? 'true' : undefined}>{name.label}</text>)}
                      {xTicks.map((tick) => (
                        <text key={tick.time} x={Math.max(16, Math.min(box.right - 12, x(tick.time)))} y={height - 6} textAnchor="middle" className={temporal.axisLabel}>{tick.label}</text>
                      ))}
                      {at ? <line x1={at.x} x2={at.x} y1={box.top} y2={box.bottom} className={styles.crosshair} /> : null}
                      {at && one?.value ? <circle cx={at.x} cy={at.y} r="4.5" className={styles.dot} /> : null}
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
                    {at && one && stop ? (
                      <Reading
                        at={at}
                        bounds={{ width, height }}
                        title={one.title}
                        rows={stop.gap ? [] : [{ key: 'below', label: 'Below the last high', value: one.text }]}
                        note={stop.gap ? one.text : undefined}
                      />
                    ) : null}
                  </div>
                )
              }}
            </ChartContainer>
          </div>
          {blanks.length ? <p className={styles.blank}>Blank: {listed(blanks, 'or')}</p> : null}
        </div>
      )}

      {falls.length ? (
        <div className={styles.falls}>
          <p className={styles.key} aria-hidden="true"><i data-part="down" />Months down<i data-part="back" />Months back</p>
          <ShowAll late={late}>
            <ol className={styles.list} aria-label={ranked ? 'Deepest falls' : 'Falls'} data-ranked={ranked || undefined}>
              {falls.map((fall, index) => {
                const { length, back } = fallWords(fall), lights = lit === fall.key ? 'true' : undefined
                const light = { onPointerEnter: (event: PointerEvent) => { if (event.pointerType === 'mouse') setOver(fall.key) }, onPointerLeave: () => setOver(null) }
                const row = (
                  <>
                    {ranked ? <span className={styles.rank} aria-hidden="true">{index + 1}</span> : null}
                    <span className={styles.fallName}>{fall.label} <small>{fall.dates}</small></span>
                    <strong className={styles.depth}>{formatInstrumentValue(fall.depth, ranked ? PERCENT : WHOLE)}</strong>
                    <span className={styles.lengthTrack} aria-hidden="true" style={{ '--months-down': `${(fall.monthsDown / longest) * 100}%`, '--months-back': `${((fall.monthsBack ?? 0) / longest) * 100}%` } as CSSProperties}>
                      <i data-part="down" />{fall.monthsBack === null ? null : <i data-part="back" />}
                    </span>
                    <span className={styles.lengthText}>{length} <small>{back}</small></span>
                  </>
                )
                return ranked ? (
                  <li key={fall.key}>
                    <button type="button" className={styles.fall} aria-pressed={chosen === fall.key} data-lit={lights} onClick={() => setChosen((current) => (current === fall.key ? null : fall.key))} {...light}>{row}</button>
                  </li>
                ) : <li key={fall.key} className={styles.fall} data-late={late[index]} data-lit={lights} {...light}>{row}</li>
              })}
            </ol>
          </ShowAll>
        </div>
      ) : ranked ? <MissingValue variant="label" reason="No falls yet" /> : null}
    </div>
  )
}
