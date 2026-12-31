'use client'

import { useCallback, useId, useMemo, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { LINE_LOOKS } from '@/components/charts/ChartHeadline'
import { RecountMarks } from '@/components/charts/Recounted'
import { stepKey, useDismiss } from '@/components/charts/chartKit'
import { placeXLabels } from '@/components/charts/TemporalLineChart'
import { placeReading } from '@/lib/chart-measure'
import { niceTicks, pathOf } from '@/lib/instruments/charts-time-geometry'
import { formatAxisValue, formatInstrumentDate, formatInstrumentValue } from '@/lib/instruments/format'
import { evened, gapAt, gapsOf, heldTo, logTicks, nearestStop, rateBreaksIn, readAt, recountsOf, runsOf, stopAt, thin, timed, timeOf, timeTicks, type Recount, type SeriesStop, type TimedPoint } from '@/lib/instruments/series'
import { OTHER_RATE_ALONE } from '@/lib/instruments/rate-sources'
import { recountedOf } from '@/lib/instruments/recounted'
import type { StudyMeasure, StudyView } from '@/lib/instruments/study'
import type { InstrumentUnit, SeriesGap, SeriesMark } from '@/lib/instruments/view'
import styles from './InstrumentHero.module.css'

/**
 * The two panes of a study: a subject over time and, under it on the same dates, one reading of
 * it. Drawn by the first chapter of an instrument page and by the Technicals of a company.
 */

/** Room for the scale, right of the last day. */
const GUTTER = { wide: 56, compact: 44 }
const AXIS = 24
/** Over the line, where what happened is pinned. */
const LANE = 26

/** An amount with no cents is written without them. */
export const written = (value: number, unit: InstrumentUnit) => { const text = formatInstrumentValue(value, unit); return unit.kind === 'money' ? text.replace(/\.00$/, '') : text }

/** The date a figure is of, said beside it where that is not the one that is read: a quarter, or a month or a day beside another month. One in force (`steps`) is of every day until the next. */
const itsOwn = (date: string, read: string, steps = false) => (date.includes('Q') || (!steps && read.length === 7 && date !== read) ? ` ${formatInstrumentDate(date)}` : '')
type Lines = { view: Pick<StudyView, 'series' | 'gaps'>; lines: readonly (readonly TimedPoint[])[]; recounts: readonly (readonly Recount[])[] }
/**
 * What the lines of a chart say at a stop, for who sees it and for who hears it. The backend thins each line by itself, so a line can have no point
 * where the first has one: its value is then of another day, which stands beside its name, whether the lines are of days or of months.
 */
export const readLines = ({ view, lines, recounts }: Lines, { time, gap }: SeriesStop) => (gap ? [] : view.series.flatMap(({ key, label, draw, points, rateBreaks }, line) => {
  const steps = draw === 'steps', point = inForce(lines[line], time, steps, gapsOf(view.gaps ?? NO_GAPS, key), recounts[line])
  const other = point && line && point.time !== time && (!steps || point.date.includes('Q'))
  return point ? [{ key, label: other ? `${label} ${formatInstrumentDate(point.date)}` : label, line, value: point.value, anew: recounts[line].some((one) => one.time === time), turned: rateBreaksIn({ points, rateBreaks }, lines[line]).some((one) => one.time === time) }] : []
}))

type Mark = SeriesMark & { time: number }
type TimeScale = { compact: boolean; end: number; x: (time: number) => number; time: (place: number) => number }

/** From dates to pixels, the same for both panes. */
function timeScale(width: number, from: number, to: number, room = 0): TimeScale {
  const compact = width < 520, left = 2, end = width - Math.max(room, compact ? GUTTER.compact : GUTTER.wide)
  return { compact, end, x: (time) => left + ((time - from) / (to - from || 1)) * (end - left), time: (place) => from + ((place - left) / (end - left)) * (to - from) }
}

const NO_GAPS: readonly SeriesGap[] = []

/** The points of a reading as its pane draws them, and so as both panes read them: none after the last day of the line over it, and a step holds to that day. */
const heldIn = (measure: StudyMeasure, to: number) => { const points = timed(measure.points, -Infinity, to); return measure.draw === 'steps' ? heldTo(points, to, measure.gaps, recountsOf(measure)) : points }
/** The value in force at a time: a step holds as far as its line, a line speaks for a quarter, and nothing for a date known to have none, or whose figures are counted in another way than its last one. */
export function inForce(points: readonly TimedPoint[], time: number, steps: boolean, gaps = NO_GAPS, recounts: readonly Recount[] = []): TimedPoint | null {
  return gapAt(gaps, time) ? null : readAt(points, time, steps, gaps, recounts)
}

function domain(values: readonly number[], room: number, log = false): [number, number] {
  const low = values.reduce((a, b) => Math.min(a, b), Infinity), high = values.reduce((a, b) => Math.max(a, b), -Infinity)
  if (log) return [low / (high / low) ** room, high * (high / low) ** room]
  const spread = high - low || Math.max(1, Math.abs(high) * 0.05)
  return [low - spread * room, high + spread * room]
}

/** The room the numbers of these scales take, where a price is long to write: 1,400 kr, £0.00035. A few pixels of it are the card's own padding. */
export function scaleRoom(scales: readonly { values: readonly number[]; unit: InstrumentUnit }[]): number {
  return 2 + 6.7 * Math.max(...scales.flatMap(({ values, unit }) => niceTicks(...domain(values, 0.08), 3).map((tick) => formatAxisValue(tick, unit).length)))
}

function Scale({ ticks, y, unit, end }: { ticks: readonly number[]; y: (value: number) => number; unit: InstrumentUnit; end: number }) {
  return ticks.map((tick) => (
    <g key={tick}>
      <line x1={0} x2={end} y1={y(tick)} y2={y(tick)} className={styles.grid} />
      <text x={end + 10} y={y(tick) + 4} className={styles.tick}>{formatAxisValue(tick, unit)}</text>
    </g>
  ))
}

/** Where the reader stands on the dates of both panes: by pointer, tap or arrow keys. */
export function useStudyReading(stops: readonly SeriesStop[], from: number, to: number, marks: readonly Mark[] = []) {
  const [stop, setStop] = useState<number | null>(null)
  const clear = useCallback(() => setStop(null), [])
  const root = useDismiss<HTMLDivElement>(stop !== null, clear), last = stops.length - 1
  const stood = stop === null ? null : stops[stop] ?? null
  // An event is read at the step nearest to it, on its own day and not on the day the line happens to have there.
  const mark = stood ? marks.find((item) => nearestStop(stops, item.time) === stop) ?? null : null, reading: SeriesStop | null = stood && mark ? { ...stood, time: mark.time, date: mark.date } : stood

  const read = (event: PointerEvent<SVGElement>, scale: TimeScale) => {
    const place = event.clientX - event.currentTarget.getBoundingClientRect().left, reach = event.pointerType === 'mouse' ? 8 : 18
    // A pin draws the pointer to its day.
    const pin = marks.map((item) => ({ time: item.time, away: Math.abs(scale.x(item.time) - place) })).sort((a, b) => a.away - b.away)[0]
    setStop(pin && pin.away <= reach ? nearestStop(stops, pin.time) : stopAt(stops, stops.flatMap(({ gap }) => gap ?? []), from, Math.max(from, Math.min(to, scale.time(place)))))
  }
  const onKeyDown = (event: KeyboardEvent) => {
    const next = stepKey(event, stop, stops.length, last)
    if (next !== undefined) setStop(next)
  }
  return { root, stop, mark, reading, clear, read, onKeyDown }
}

/** The dates under a pane, on its scale. */
function Dates({ from, to, scale: { x, end, compact }, y }: { from: number; to: number; scale: TimeScale; y: number }) {
  const ticks = timeTicks(from, to, compact ? 4 : 8)
  return placeXLabels(ticks.map((tick, index) => ({ index, label: tick.label })), ticks.map((tick) => ({ date: String(tick.time), x: x(tick.time) })), 0, end)
    .map((item) => <text key={item.key} x={item.x} y={y} textAnchor="middle" className={styles.tick}>{item.label}</text>)
}

type Pane = {
  width: number; height: number; from: number; to: number; reading: SeriesStop | null
  /** How a day is written; a week says that it is one. */
  written?: (date: string) => string
  /** Room for the numbers of both scales, where they need more than usual: `scaleRoom`. */
  room?: number
  onRead: (event: PointerEvent<SVGElement>, scale: TimeScale) => void; onLeave: () => void
}
/** A mouse that leaves ends the reading; a tap's stays until a press elsewhere. */
const listens = ({ onRead, onLeave }: Pane, scale: TimeScale) => ({
  onPointerDown: (event: PointerEvent<SVGElement>) => onRead(event, scale), onPointerMove: (event: PointerEvent<SVGElement>) => onRead(event, scale),
  onPointerLeave: (event: PointerEvent) => { if (event.pointerType === 'mouse') onLeave() },
})

export function MainPane(props: Pane & { view: Pick<StudyView, 'series' | 'unit' | 'gaps'>; lines: readonly (readonly TimedPoint[])[]; /** Something is marked: the pins have a lane of their own over the line, whether or not one is in what is drawn. */ happened?: boolean; marks: readonly Mark[]; mark: Mark | null; /** Equal steps for equal percentages: a line that rose many times over is flat at its start on a plain scale. */ log: boolean; measure?: StudyMeasure; /** The first line keeps its shade beside others. */ shaded?: boolean; /** The time from which an average drawn here counts the first line: what is before it is faded. */ counted?: number | null; /** The dates, where no pane stands under this one. */ dated?: boolean }) {
  const { width, from, to, reading, view, lines, marks, mark, measure, counted } = props, height = props.height - (props.dated ? AXIS : 0), values = lines.flatMap((line) => line.map((point) => point.value)), log = props.log && values.every((value) => value > 0), sized = log ? Math.log : (value: number) => value, top = props.happened ? LANE : 6
  const shade = useId()
  const [size, setSize] = useState({ width: 160, height: 80 })
  const sizeRef = useCallback((element: HTMLDivElement | null) => {
    if (element) setSize((now) => (now.width === element.offsetWidth && now.height === element.offsetHeight ? now : { width: element.offsetWidth, height: element.offsetHeight }))
  }, [])
  const scale = timeScale(width, from, to, props.room), { x, end, compact } = scale
  const [low, high] = domain(values, 0.08, log), y = (value: number) => top + (1 - (sized(value) - sized(low)) / (sized(high) - sized(low))) * (height - top - 2)
  const stepped = (index: number) => view.series[index].draw === 'steps', recounts = view.series.map((item, index) => recountsOf(item, lines[index]).filter(({ time }) => time <= to))
  const placed = (line: readonly TimedPoint[], index: number) => pathOf(thin(line, (time) => Math.round(x(time))).map((point) => ({ x: x(point.time), y: y(point.value) })), stepped(index))
  /** A line whole, in as many pieces as its gaps leave. One value alone is a dot. */
  const drawn = (line: readonly TimedPoint[], index: number) => runsOf(line, gapsOf(view.gaps ?? NO_GAPS, view.series[index].key), recounts[index], view.series[index].draw === 'steps').map((run) => (run.length > 1 ? placed(run, index) : `${placed(run, index)}h0`)).join('')
  const last = lines[0][lines[0].length - 1], inked = counted ? lines[0].filter((point) => point.time >= counted) : lines[0]
  const rows = reading ? readLines({ view, lines, recounts }, reading) : []
  const beside = useMemo(() => (measure ? heldIn(measure, to) : []), [measure, to])
  const explains = reading && measure ? inForce(beside, reading.time, measure.draw === 'steps', measure.gaps, recountsOf(measure)) : null
  const at = reading && rows[0] ? { x: x(reading.time), y: y(rows[0].value) } : reading?.gap ? { x: x(reading.time), y: height / 2 } : null
  return (
    <>
      <svg width={width} height={props.height} aria-hidden="true" className={styles.svg} {...listens(props, scale)}>
        <defs><linearGradient id={shade} x1="0" y1="0" x2="0" y2="1"><stop offset="0" className={styles.shadeTop} /><stop offset="1" className={styles.shadeEnd} /></linearGradient></defs>
        <rect width={width} height={props.height} fill="transparent" />
        <Scale ticks={log ? logTicks(low, high) : niceTicks(low, high, 3)} y={y} unit={view.unit} end={end} />
        <RecountMarks at={[...recounts, ...view.series.map((item, index) => rateBreaksIn(item, lines[index]).filter(({ time }) => time <= to))].flat().map(({ time }) => x(time))} top={top} bottom={height} />
        {lines.length === 1 || props.shaded ? <path d={runsOf(inked, gapsOf(view.gaps ?? NO_GAPS, view.series[0].key), recounts[0], view.series[0].draw === 'steps').map((run) => `${placed(run, 0)}L${x(run[run.length - 1].time).toFixed(1)} ${height}L${x(run[0].time).toFixed(1)} ${height}Z`).join('')} fill={`url(#${shade})`} /> : null}
        {lines.map((line, index) => ({ line, index })).reverse().map(({ line, index }) => <path key={view.series[index].key} d={drawn(line, index)} className={styles.line} data-line={LINE_LOOKS[index]} data-faded={(counted && index === 0) || undefined} />)}
        {counted ? <path d={drawn(inked, 0)} className={styles.line} data-line={LINE_LOOKS[0]} /> : null}
        {marks.map((item) => { const point = readAt(lines[0], item.time, stepped(0), NO_GAPS, recounts[0]); return point ? (
          <g key={item.key} className={styles.happened} data-lit={mark?.key === item.key || undefined}>
            <line x1={x(item.time)} x2={x(item.time)} y1={8} y2={y(point.value)} className={styles.stem} />
            <circle cx={x(item.time)} cy={8} r={compact ? 4 : 5} className={styles.pin} />
            <circle cx={x(item.time)} cy={y(point.value)} r={3} className={styles.touch} />
          </g>
        ) : null })}
        {at ? <line x1={at.x} x2={at.x} y1={0} y2={height} className={styles.crosshair} /> : null}
        {at ? rows.map((row) => <circle key={row.key} cx={at.x} cy={y(row.value)} r={4.5} className={styles.dot} data-line={LINE_LOOKS[row.line]} />) : <circle cx={x(last.time)} cy={y(last.value)} r={4.5} className={styles.dot} />}
        {props.dated ? <Dates from={from} to={to} scale={scale} y={height + 18} /> : null}
      </svg>
      {reading && at ? (
        <div ref={sizeRef} className={styles.tip} style={placeReading(at, size, { width, height }, null)} aria-hidden="true">
          <p>{(props.written ?? formatInstrumentDate)(reading.date)}</p>
          {rows.map((row) => <p key={row.key} className={styles.row}><span><i data-line={LINE_LOOKS[row.line]} />{row.label}</span><strong>{written(row.value, view.unit)}</strong></p>)}
          {rows.map((row) => (row.anew ? <p key={`${row.key} anew`}>{recountedOf(view.series.length > 1 ? row.label : undefined)}</p> : null))}
          {rows.some((row) => row.turned) ? <p>{OTHER_RATE_ALONE}</p> : null}
          {reading.gap ? <p>{reading.gap.reason}</p> : null}
          {explains && measure ? <p className={styles.row}><span><i data-line="under" />{measure.label}{itsOwn(explains.date, reading.date, measure.draw === 'steps')}</span><strong>{formatInstrumentValue(explains.value, measure.unit)}</strong></p> : null}
          {explains && measure && recountsOf(measure).some(({ time }) => time === explains.time) ? <p>{recountedOf(measure.label)}</p> : null}
          {mark ? <p className={styles.mark}>{mark.label}</p> : null}
        </div>
      ) : null}
    </>
  )
}

export function LowerPane(props: Pane & { measure: StudyMeasure; /** The ends of a fixed scale, drawn whole. */ scale?: readonly [low: number, high: number] }) {
  const { width, height, from, to, reading, measure } = props
  const clip = useId(), scale = timeScale(width, from, to, props.room), { x, end } = scale, floor = height - AXIS, steps = measure.draw === 'steps'
  const all = useMemo(() => heldIn(measure, to), [measure, to]), last = all[all.length - 1]
  // The value in force when the range opens is drawn too, from outside the plot.
  const first = all.findIndex((point) => point.time > from), known = all.slice(first < 0 ? all.length - 1 : Math.max(0, first - 1))
  const recounts = recountsOf(measure, known).filter(({ time }) => time <= to), points = steps ? known : evened(known, recounts)
  // Of one that begins after that day there is nothing to draw, nor a scale to draw its band on.
  const usual = !measure.usual || !last ? null : 'low' in measure.usual
    ? [from, to].map((time) => ({ time, ...(measure.usual as { low: number; high: number }) }))
    : measure.usual.points.map((point) => ({ time: timeOf(point.date), low: point.low, high: point.high })).filter((point) => point.time >= from - 8 * 86_400_000 && point.time <= to)
  const [low, high] = props.scale ?? (last ? domain([...points.map((point) => point.value), ...(usual ?? []).flatMap((point) => [point.low, point.high])], 0.08) : [0, 1])
  const y = (value: number) => 5 + (1 - (value - low) / (high - low)) * (floor - 8), place = (time: number, value: number) => `${x(time).toFixed(1)} ${y(value).toFixed(1)}`
  const line = runsOf(points, measure.gaps ?? NO_GAPS, recounts, steps).map((run) => `${pathOf(thin(run, (time) => Math.round(x(time))).map((point) => ({ x: x(point.time), y: y(point.value) })), steps)}${run.length > 1 ? '' : 'h0'}`).join('')
  const band = usual && usual.length > 1 ? `M${usual.map((point) => place(point.time, point.high)).join('L')}L${[...usual].reverse().map((point) => place(point.time, point.low)).join('L')}Z` : null
  const read = reading ? inForce(steps ? all : points, reading.time, steps, measure.gaps, recounts) : null
  return (
    <svg width={width} height={height} role="img" aria-label={last ? `${measure.name}: ${formatInstrumentValue(last.value, measure.unit)}` : measure.name} className={styles.svg} {...listens(props, scale)}>
      <clipPath id={clip}><rect x={0} y={0} width={end + 1} height={floor} /></clipPath>
      <rect width={width} height={height} fill="transparent" />
      {band ? <path d={band} className={styles.usual} clipPath={`url(#${clip})`} /> : null}
      <Scale ticks={last ? niceTicks(low, high, 2) : []} y={y} unit={measure.unit} end={end} />
      <RecountMarks at={recounts.filter(({ time }) => time >= from).map(({ time }) => x(time))} top={5} bottom={floor} />
      <path d={line} className={styles.line} data-line="under" clipPath={`url(#${clip})`} />
      <Dates from={from} to={to} scale={scale} y={floor + 18} />
      {reading ? <line x1={x(reading.time)} x2={x(reading.time)} y1={0} y2={floor} className={styles.crosshair} /> : null}
      {reading ? read ? <circle cx={x(reading.time)} cy={y(read.value)} r={4} className={styles.dot} data-line="under" /> : null : last ? <circle cx={Math.min(end, x(points[points.length - 1].time))} cy={y(last.value)} r={4} className={styles.dot} data-line="under" /> : null}
    </svg>
  )
}
