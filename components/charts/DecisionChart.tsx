'use client'

import { useCallback, useLayoutEffect, useMemo, useState, type KeyboardEvent, type PointerEvent } from 'react'
import ChartContainer from '@/components/charts/ChartContainer'
import { Reading, stepKey, useDismiss, type ReadingRow } from '@/components/charts/chartKit'
import { placeXLabels } from '@/components/charts/TemporalLineChart'
import temporal from '@/components/charts/TemporalLineChart.module.css'
import { ChoiceControl } from '@/components/instruments/Choice'
import { domainOf, marksApart, nearestOf, niceTicks, pathOf, scaleOf } from '@/lib/instruments/charts-time-geometry'
import { formatAxisValue, formatInstrumentDate, formatInstrumentValue } from '@/lib/instruments/format'
import { LEVEL, lineSince, type Decision, type Decisions } from '@/lib/instruments/meetings'
import { timed, timeOf, timeTicks } from '@/lib/instruments/series'
import styles from './DecisionChart.module.css'

const YEARS = 10, RANGES = [{ key: '10Y', label: '10Y' }, { key: 'All', label: 'All' }] as const
type Range = (typeof RANGES)[number]['key']
/** From one tick to the next, in pixels: a tick and twice its width of ground. */
const TICK_ROOM = 3
const SEVERAL = 'Meeting, or several close together'

/** A tick for each meeting, or for several where there is no room for each. It tells the legend which, before anything is painted. */
function Ticks({ points, places, foot, read, tell }: { points: readonly Decision[]; places: readonly number[]; foot: number; read: Decision | null; tell: (joined: boolean) => void }) {
  const marks = marksApart(places, TICK_ROOM), joined = marks.length < points.length
  useLayoutEffect(() => tell(joined), [tell, joined])
  return marks.map((mark) => <line key={points[mark[0]].key} x1={places[mark[0]]} x2={places[mark[0]]} y1={foot - 8} y2={foot} className={styles.tick} data-lit={mark.some((at) => points[at] === read) || undefined} />)
}

const rowsOf = ({ said, rates, votes }: Decision): ReadingRow[] => [
  { key: 'did', label: 'Decision', value: said },
  ...rates.map(({ rate, after }) => ({ key: rate, label: rate, value: formatInstrumentValue(after, LEVEL) })),
  ...(votes ? [{ key: 'for', label: 'For', value: `${votes.for}` }, { key: 'against', label: 'Against', value: `${votes.against}` }, ...(votes.absent ? [{ key: 'absent', label: 'Absent', value: `${votes.absent}` }] : [])] : []),
]

/**
 * The decisions of a central bank: the rate that is followed, with a mark at each meeting that moved it, over the votes of each
 * meeting, those for above a line and those against below it. A bank that never tells its votes has a tick for each meeting in
 * their place, and one tick where several would run into each other. What a meeting did to another rate, or that nobody can say what it did, is in its reading.
 *
 * Drawn to true time. More than ten years open on the last ten, with a control for all.
 * Reading: hover, tap, or the arrow keys, a meeting at a time. The list under it is its table.
 *
 * Usage: `<DecisionChart ariaLabel="Rate and votes of the Federal Reserve" data={decisions} />`
 */
export default function DecisionChart({ data: { points: all, line, rate, votes }, ariaLabel }: { data: Decisions; ariaLabel: string }) {
  const [range, setRange] = useState<Range>('10Y'), [index, setIndex] = useState<number | null>(null), [joined, setJoined] = useState(false)
  const clear = useCallback(() => setIndex(null), [])
  const ref = useDismiss<HTMLDivElement>(index !== null, clear)
  const newest = all[all.length - 1].date, cut = `${Number(newest.slice(0, 4)) - YEARS}${newest.slice(4)}`, long = all[0].date < cut
  const shown = useMemo(() => (long && range !== 'All' ? all.filter(({ date }) => date >= cut) : all).map((point) => ({ ...point, time: timeOf(point.date) })), [all, cut, long, range])
  const levels = useMemo(() => timed(lineSince(line, shown[0].date), -Infinity), [line, shown])
  const times = shown.map(({ time }) => time), last = shown.length - 1, read = index === null ? null : shown[index] ?? null
  const spoken = (point: Decision) => `${formatInstrumentDate(point.date)}: ${rowsOf(point).map(({ label, value }) => `${label} ${String(value)}`).join(', ')}`
  const went = (way: Decision['way']) => shown.some((point) => point.way === way)

  return (
    <div className={styles.root}>
      <div className={styles.head}>
        <ul className={styles.legend} aria-label="Marks">
          {line.length ? <li><i data-mark="rate" aria-hidden="true" />{rate ?? 'Rate'}</li> : null}
          {went('raised') ? <li><i data-mark="raised" aria-hidden="true" />Raised</li> : null}
          {went('cut') ? <li><i data-mark="cut" aria-hidden="true" />Cut</li> : null}
          {votes ? <><li><i data-mark="for" aria-hidden="true" />For, above</li><li><i data-mark="against" aria-hidden="true" />Against, below</li></> : <li><i data-mark="meeting" aria-hidden="true" /><span className={styles.either} data-longest={SEVERAL}>{joined ? SEVERAL : 'Meeting'}</span></li>}
        </ul>
        {long ? <ChoiceControl label="Years shown" options={RANGES} value={range} onChange={(next) => { setIndex(null); setRange(next) }} /> : null}
      </div>
      <div
        ref={ref}
        className={styles.plot}
        data-votes={votes || undefined}
        role="slider"
        tabIndex={0}
        aria-label={ariaLabel}
        aria-valuemin={0}
        aria-valuemax={last}
        aria-valuenow={index ?? last}
        aria-valuetext={spoken(read ?? shown[last])}
        onKeyDown={(event: KeyboardEvent) => { const next = stepKey(event, index, shown.length); if (next !== undefined) setIndex(next) }}
        onBlur={clear}
        data-swipe-ignore=""
      >
        <ChartContainer className={styles.container} loadingText="">
          {({ width, height }) => {
            const compact = width <= 519, from = times[0], to = Math.max(times[last], levels.at(-1)?.time ?? -Infinity)
            const drawn = [...levels, ...(levels.length ? [{ time: to, value: levels[levels.length - 1].value }] : [])]
            const [floor, ceiling] = domainOf([...levels.map(({ value }) => value), ...shown.flatMap(({ level }) => level ?? [])]), ticks = niceTicks(floor, ceiling, compact ? 4 : 5)
            const right = Math.max(...ticks.map((tick) => formatAxisValue(tick, LEVEL).length)) * (compact ? 7.9 : 7.3) + 12
            const foot = height - 26, under = votes ? Math.round((foot - 12) * 0.36) : 12, edge = 8
            const box = { left: 4, right: width - right, top: 12, bottom: foot - under - (votes ? 20 : 8) }
            const x = scaleOf(from, to, box.left + edge, box.right - edge), y = scaleOf(floor, ceiling, box.bottom, box.top)
            const most = Math.max(1, ...shown.map((point) => point.votes?.for ?? 0)), least = Math.max(0, ...shown.map((point) => point.votes?.against ?? 0))
            const one = under / (most + Math.max(least, 1)), zero = foot - under + most * one
            const bar = Math.max(1.5, Math.min(14, ((box.right - box.left - 2 * edge) / Math.max(1, shown.length)) * 0.7)), size = compact ? 4 : 5
            const xTicks = timeTicks(from, to, compact ? 4 : 8)
            const xLabels = placeXLabels(xTicks.map((tick, at) => ({ index: at, label: tick.label })), xTicks.map((tick) => ({ date: String(tick.time), x: x(tick.time) })), box.left, box.right - box.left)
            const point = (event: PointerEvent<SVGRectElement>) => {
              const frame = event.currentTarget.getBoundingClientRect()
              setIndex(nearestOf(times, from + ((event.clientX - frame.left - edge) / Math.max(1, frame.width - 2 * edge)) * (to - from)))
            }
            return (
              <div className={styles.canvas} data-chart-variant={compact ? 'compact' : 'wide'}>
                <svg width={width} height={height} className={styles.svg} aria-hidden="true">
                  {ticks.map((tick) => (
                    <g key={tick}>
                      <line x1={box.left} x2={box.right} y1={y(tick)} y2={y(tick)} className={temporal.gridLine} />
                      <text x={width - 2} y={y(tick) + 4} textAnchor="end" className={temporal.axisValue}>{formatAxisValue(tick, LEVEL)}</text>
                    </g>
                  ))}
                  {read ? <line x1={x(read.time)} x2={x(read.time)} y1={box.top} y2={foot} className={styles.crosshair} /> : null}
                  <path d={pathOf(drawn.map(({ time, value }) => ({ x: x(time), y: y(value) })), true)} className={styles.rate} />
                  {shown.map(({ key, time, way, level }) => (level === null || way === null ? null
                    : <path key={key} data-did={way} className={styles.moved} d={way === 'raised' ? `M${x(time)} ${y(level) - size}l${size} ${size * 1.7}h${-2 * size}z` : `M${x(time)} ${y(level) + size}l${size} ${-size * 1.7}h${-2 * size}z`} />))}
                  {votes ? (
                    <>
                      {shown.map(({ key, time, votes: cast }) => (cast ? (
                        <g key={key} data-lit={read?.key === key || undefined} className={styles.votes}>
                          <rect x={x(time) - bar / 2} y={zero - cast.for * one} width={bar} height={Math.max(0, cast.for * one - 0.5)} data-side="for" />
                          {cast.against ? <rect x={x(time) - bar / 2} y={zero + 1.5} width={bar} height={Math.max(2, cast.against * one - 1.5)} data-side="against" /> : null}
                        </g>
                      ) : null))}
                      <line x1={box.left} x2={box.right} y1={zero + 0.5} y2={zero + 0.5} className={styles.zero} />
                      <text x={width - 2} y={zero - most * one + 9} textAnchor="end" className={temporal.axisValue}>{most}</text>
                      {least ? <text x={width - 2} y={zero + least * one + 2} textAnchor="end" className={temporal.axisValue}>{least}</text> : null}
                    </>
                  ) : <Ticks points={shown} places={times.map(x)} foot={foot} read={read} tell={setJoined} />}
                  {xLabels.map(({ key, x: at, label }) => <text key={key} x={at} y={height - 6} textAnchor="middle" className={temporal.axisLabel}>{label}</text>)}
                  <rect x={box.left} y={0} width={Math.max(1, box.right - box.left)} height={height} fill="transparent" onPointerDown={point} onPointerMove={point} onPointerLeave={(event) => { if (event.pointerType === 'mouse') clear() }} />
                </svg>
                {read ? <Reading at={{ x: x(read.time), y: read.level === null ? box.top : y(read.level) }} bounds={{ width, height }} title={formatInstrumentDate(read.date)} rows={rowsOf(read)} /> : null}
              </div>
            )
          }}
        </ChartContainer>
      </div>
    </div>
  )
}
