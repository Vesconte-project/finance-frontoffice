'use client'

import Link from 'next/link'
import { useCallback, useId, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react'
import ChartContainer from '@/components/charts/ChartContainer'
import ChartHeadline, { LINE_LOOKS } from '@/components/charts/ChartHeadline'
import { stepKey, useDismiss } from '@/components/charts/chartKit'
import { placeXLabels } from '@/components/charts/TemporalLineChart'
import { useScrollRuntime } from '@/components/motion/ScrollRuntime'
import { ChoiceControl } from '@/components/instruments/Choice'
import ResearchChapter, { ChapterCard, LeadStat } from '@/components/stocks/research/ResearchChapter'
import { placeReading } from '@/lib/chart-measure'
import { niceTicks, pathOf } from '@/lib/instruments/charts-time-geometry'
import { formatAxisValue, formatInstrumentChange, formatInstrumentDate, formatInstrumentValue } from '@/lib/instruments/format'
import { headlineOf } from '@/lib/instruments/headline'
import { evened, logTicks, nearestStop, thin, timed, timeOf, timeTicks, valueAt, type SeriesStop, type TimedPoint } from '@/lib/instruments/series'
import type { StudyMeasure, StudyView } from '@/lib/instruments/study'
import type { InstrumentUnit, SeriesMark } from '@/lib/instruments/view'
import styles from './InstrumentHero.module.css'

/** Room for the scale, right of the last day. */
const GUTTER = { wide: 56, compact: 44 }
const AXIS = 24
/** Over the line, where what happened is pinned. */
const LANE = 26

/** An amount with no cents is written without them. */
const written = (value: number, unit: InstrumentUnit) => { const text = formatInstrumentValue(value, unit); return unit.kind === 'money' ? text.replace(/\.00$/, '') : text }

type Mark = SeriesMark & { time: number }
type TimeScale = { compact: boolean; end: number; x: (time: number) => number; time: (place: number) => number }

/** From dates to pixels, the same for both panes. */
function timeScale(width: number, from: number, to: number): TimeScale {
  const compact = width < 520, left = 2, end = width - (compact ? GUTTER.compact : GUTTER.wide)
  return { compact, end, x: (time) => left + ((time - from) / (to - from || 1)) * (end - left), time: (place) => from + ((place - left) / (end - left)) * (to - from) }
}

/** The value in force at a time: a step holds until the next one, a line speaks for a quarter. */
function inForce(points: readonly TimedPoint[], time: number, steps: boolean): TimedPoint | null {
  if (!steps) return valueAt(points, time)
  return points.reduce<TimedPoint | null>((found, point) => (point.time <= time ? point : found), null)
}

function domain(values: readonly number[], room: number, log = false): [number, number] {
  const low = values.reduce((a, b) => Math.min(a, b), Infinity), high = values.reduce((a, b) => Math.max(a, b), -Infinity)
  if (log) return [low / (high / low) ** room, high * (high / low) ** room]
  const spread = high - low || Math.max(1, Math.abs(high) * 0.05)
  return [low - spread * room, high + spread * room]
}

function Scale({ ticks, y, unit, end }: { ticks: readonly number[]; y: (value: number) => number; unit: InstrumentUnit; end: number }) {
  return ticks.map((tick) => (
    <g key={tick}>
      <line x1={0} x2={end} y1={y(tick)} y2={y(tick)} className={styles.grid} />
      <text x={end + 10} y={y(tick) + 4} className={styles.tick}>{formatAxisValue(tick, unit)}</text>
    </g>
  ))
}

/**
 * The first chapter of an instrument page: the subject over time, and beside it the few
 * readings it is studied by, each with where it stands in its usual range. Pressing a reading
 * draws its history under the subject, on the same dates, as the multiples do on Valuation.
 *
 * Nothing is written on the chart: a day is read by hovering, tapping, or with the arrow keys,
 * in both panes at once.
 *
 * Usage: `<InstrumentHero label="Price" view={view} context="US$ a barrel" defaultRange="5Y" />`
 */
export default function InstrumentHero({ label, view, context, defaultRange, onRange }: {
  /** The chapter's name: "Price", "Stock market". */
  label: string
  view: StudyView
  /** What the change counts, after its period: "with dividends, in euros". */
  context?: string
  defaultRange?: string
  onRange?: (key: string) => void
}) {
  const [rangeKey, setRangeKey] = useState(defaultRange ?? '')
  const range = view.ranges.find((item) => item.key === rangeKey) ?? view.ranges[view.ranges.length - 1]
  const [chosen, setChosen] = useState(view.measures[0]?.key ?? '')
  const measure = view.measures.find((item) => item.key === chosen) ?? view.measures[0]
  const [stop, setStop] = useState<number | null>(null)
  const clear = useCallback(() => setStop(null), [])
  const pane = useRef<HTMLDivElement>(null), { runtime, reducedMotion } = useScrollRuntime()
  /** On a phone the rows stand under the chart: the pane they draw comes back into view. */
  const choose = (key: string) => {
    setChosen(key)
    const top = pane.current?.getBoundingClientRect().top ?? Infinity
    if (top < 176) runtime.scrollTo(Math.max(0, window.scrollY + top - 220), { smooth: !reducedMotion })
  }
  const root = useDismiss<HTMLDivElement>(stop !== null, clear)

  const drawn = useMemo(() => {
    const series = view.series.map((item) => range.series?.find((own) => own.key === item.key) ?? item)
    const from = timeOf(range.from), lines = series.map((item) => evened(timed(item.points, from))), to = lines[0][lines[0].length - 1].time
    return { from, to, lines, stops: lines[0].map(({ time, date }): SeriesStop => ({ time, date, gap: null })) }
  }, [view, range])
  const { from, to, lines, stops } = drawn, last = stops.length - 1
  const stood = stop === null ? null : stops[stop] ?? null
  const marks = useMemo(() => (view.marks ?? []).map((item) => ({ ...item, time: timeOf(item.date) })).filter((item) => item.time >= from && item.time <= to), [view, from, to])
  // An event is read at the step nearest to it, on its own day and not on the day the line happens to have there.
  const mark = stood ? marks.find((item) => nearestStop(stops, item.time) === stop) ?? null : null, reading: SeriesStop | null = stood && mark ? { ...stood, time: mark.time, date: mark.date } : stood
  const spoken = (at: SeriesStop) => `${formatInstrumentDate(at.date)}: ${view.series.flatMap((item, line) => { const point = valueAt(lines[line], at.time); return point ? [`${view.series.length > 1 ? `${item.label} ` : ''}${written(point.value, view.unit)}`] : [] }).join(', ')}`

  const read = (event: PointerEvent<SVGElement>, scale: TimeScale) => {
    const place = event.clientX - event.currentTarget.getBoundingClientRect().left, reach = event.pointerType === 'mouse' ? 8 : 18
    // A pin draws the pointer to its day.
    const pin = marks.map((item) => ({ time: item.time, away: Math.abs(scale.x(item.time) - place) })).sort((a, b) => a.away - b.away)[0]
    setStop(nearestStop(stops, pin && pin.away <= reach ? pin.time : Math.max(from, Math.min(to, scale.time(place)))))
  }
  const onKeyDown = (event: KeyboardEvent) => {
    const next = stepKey(event, stop, stops.length, last)
    if (next !== undefined) setStop(next)
  }

  const change = range.changes[0] ?? null, head = headlineOf({ headline: 'return', series: view.series, range, unit: view.unit })
  const panes = { from, to, reading, measure, onRead: read, onLeave: clear }
  return (
    <ResearchChapter
      id="study"
      label={label}
      lead={view.series.length > 1
        ? <div className={styles.lines}><ChartHeadline view={head} named /></div>
        : change ? <LeadStat value={head?.rows[0]?.level ?? formatInstrumentChange(change)} context={[change.period, context].filter(Boolean).join(', ')} /> : null}
      aside={view.measures.length ? (
        <ChapterCard title="Key readings">
          <ul className={styles.readings} aria-label="Key readings">
            {view.measures.map((item) => (
              <li key={item.key}>
                <button type="button" className={styles.reading} aria-pressed={item === measure} onClick={() => choose(item.key)} data-analytics-id="instrument_reading">
                  <strong>{item.label}</strong>
                  <Place measure={item} />
                  <span className={styles.value}>{formatInstrumentValue(item.points[item.points.length - 1].value, item.unit)}</span>
                </button>
              </li>
            ))}
          </ul>
          <p className={styles.key}><i aria-hidden="true" />{view.usualLabel}</p>
        </ChapterCard>
      ) : null}
    >
      <div ref={root} className={styles.root} data-instrument-hero="">
        <div className={styles.main} role="slider" tabIndex={0} aria-label={label} aria-valuemin={0} aria-valuemax={last} aria-valuenow={stop ?? last} aria-valuetext={`${spoken(reading ?? stops[last])}${mark ? `. ${mark.label}` : ''}`} onKeyDown={onKeyDown} onBlur={clear} data-swipe-ignore="">
          <ChartContainer className={styles.canvas} loadingText="">
            {({ width, height }) => <MainPane width={width} height={height} view={view} lines={lines} marks={marks} mark={mark} log={range.log === true || (head?.rows[0]?.level ?? null) !== null} {...panes} />}
          </ChartContainer>
        </div>
        {measure ? (
          <>
            <p className={styles.under}>{measure.href ? <Link prefetch={false} href={measure.href}>{measure.name}</Link> : measure.name}</p>
            <div ref={pane} className={styles.lower} data-swipe-ignore="">
              <ChartContainer className={styles.canvas} loadingText="">
                {({ width, height }) => <LowerPane width={width} height={height} {...panes} measure={measure} />}
              </ChartContainer>
            </div>
          </>
        ) : null}
        <div className={styles.foot}>
          <p className={styles.next}>
            {marks.length ? <span><i aria-hidden="true" />Events</span> : null}
            {view.next ? <span>Next: {view.next.label}, <strong>{formatInstrumentDate(view.next.date).replace(/, \d+$/, '')}</strong></span> : null}
          </p>
          <ChoiceControl label="Range" options={view.ranges.map(({ key }) => ({ key, label: key }))} value={range.key} onChange={(key) => { setRangeKey(key); setStop(null); onRange?.(key) }} analyticsId="instrument_chart_range" />
        </div>
      </div>
    </ResearchChapter>
  )
}

/** Where today's value stands: the whole reach as a line, the usual range on it, today as a dot. */
function Place({ measure: { place, points, unit } }: { measure: StudyMeasure }) {
  const now = points[points.length - 1].value, at = (value: number) => Math.max(0, Math.min(100, ((value - place.low) / (place.high - place.low || 1)) * 100))
  const [low, high] = place.usual, state = now < low ? 'below' : now > high ? 'above' : 'within'
  return (
    <span className={styles.place} style={{ '--from': `${at(low)}%`, '--to': `${at(high)}%`, '--now': `${at(now)}%` } as CSSProperties}>
      <i /><b />
      <span className="sr-only">, {state} its usual range of {formatInstrumentValue(low, unit)} to {formatInstrumentValue(high, unit)}: </span>
    </span>
  )
}

type Pane = {
  width: number; height: number; from: number; to: number; reading: SeriesStop | null
  onRead: (event: PointerEvent<SVGElement>, scale: TimeScale) => void; onLeave: () => void
}
/** A mouse that leaves ends the reading; a tap's stays until a press elsewhere. */
const listens = ({ onRead, onLeave }: Pane, scale: TimeScale) => ({
  onPointerDown: (event: PointerEvent<SVGElement>) => onRead(event, scale), onPointerMove: (event: PointerEvent<SVGElement>) => onRead(event, scale),
  onPointerLeave: (event: PointerEvent) => { if (event.pointerType === 'mouse') onLeave() },
})

function MainPane(props: Pane & { view: StudyView; lines: readonly (readonly TimedPoint[])[]; marks: readonly Mark[]; mark: Mark | null; /** Equal steps for equal percentages: a line that rose many times over is flat at its start on a plain scale. */ log: boolean; measure?: StudyMeasure }) {
  const { width, height, from, to, reading, view, lines, marks, mark, measure } = props, values = lines.flatMap((line) => line.map((point) => point.value)), log = props.log && values.every((value) => value > 0), sized = log ? Math.log : (value: number) => value, top = view.marks?.length ? LANE : 6
  const shade = useId()
  const [size, setSize] = useState({ width: 160, height: 80 })
  const sizeRef = useCallback((element: HTMLDivElement | null) => {
    if (element) setSize((now) => (now.width === element.offsetWidth && now.height === element.offsetHeight ? now : { width: element.offsetWidth, height: element.offsetHeight }))
  }, [])
  const scale = timeScale(width, from, to), { x, end, compact } = scale
  const [low, high] = domain(values, 0.08, log), y = (value: number) => top + (1 - (sized(value) - sized(low)) / (sized(high) - sized(low))) * (height - top - 2)
  const placed = (line: readonly TimedPoint[]) => pathOf(thin(line, (time) => Math.round(x(time))).map((point) => ({ x: x(point.time), y: y(point.value) })), false)
  const last = lines[0][lines[0].length - 1]
  const rows = reading ? view.series.flatMap((item, line) => { const point = valueAt(lines[line], reading.time); return point ? [{ key: item.key, label: item.label, line, value: point.value }] : [] }) : []
  const beside = useMemo(() => (measure ? timed(measure.points, -Infinity) : []), [measure])
  const explains = reading && measure ? inForce(beside, reading.time, measure.draw === 'steps') : null
  const at = reading && rows[0] ? { x: x(reading.time), y: y(rows[0].value) } : null
  return (
    <>
      <svg width={width} height={height} aria-hidden="true" className={styles.svg} {...listens(props, scale)}>
        <defs><linearGradient id={shade} x1="0" y1="0" x2="0" y2="1"><stop offset="0" className={styles.shadeTop} /><stop offset="1" className={styles.shadeEnd} /></linearGradient></defs>
        <rect width={width} height={height} fill="transparent" />
        <Scale ticks={log ? logTicks(low, high) : niceTicks(low, high, 3)} y={y} unit={view.unit} end={end} />
        {lines.length === 1 ? <path d={`${placed(lines[0])}L${end.toFixed(1)} ${height}L${x(lines[0][0].time).toFixed(1)} ${height}Z`} fill={`url(#${shade})`} /> : null}
        {lines.map((line, index) => ({ line, index })).reverse().map(({ line, index }) => <path key={view.series[index].key} d={placed(line)} className={styles.line} data-line={LINE_LOOKS[index]} />)}
        {marks.map((item) => { const point = valueAt(lines[0], item.time); return point ? (
          <g key={item.key} className={styles.happened} data-lit={mark?.key === item.key || undefined}>
            <line x1={x(item.time)} x2={x(item.time)} y1={8} y2={y(point.value)} className={styles.stem} />
            <circle cx={x(item.time)} cy={8} r={compact ? 4 : 5} className={styles.pin} />
            <circle cx={x(item.time)} cy={y(point.value)} r={3} className={styles.touch} />
          </g>
        ) : null })}
        {at ? <line x1={at.x} x2={at.x} y1={0} y2={height} className={styles.crosshair} /> : null}
        {at ? rows.map((row) => <circle key={row.key} cx={at.x} cy={y(row.value)} r={4.5} className={styles.dot} data-line={LINE_LOOKS[row.line]} />) : <circle cx={x(last.time)} cy={y(last.value)} r={4.5} className={styles.dot} />}
      </svg>
      {reading && at ? (
        <div ref={sizeRef} className={styles.tip} style={placeReading(at, size, { width, height }, null)} aria-hidden="true">
          <p>{formatInstrumentDate(reading.date)}</p>
          {rows.map((row) => <p key={row.key} className={styles.row}><span><i data-line={LINE_LOOKS[row.line]} />{row.label}</span><strong>{written(row.value, view.unit)}</strong></p>)}
          {explains && measure ? <p className={styles.row}><span><i data-line="under" />{measure.label}</span><strong>{formatInstrumentValue(explains.value, measure.unit)}</strong></p> : null}
          {mark ? <p className={styles.mark}>{mark.label}</p> : null}
        </div>
      ) : null}
    </>
  )
}

function LowerPane(props: Pane & { measure: StudyMeasure }) {
  const { width, height, from, to, reading, measure } = props
  const clip = useId(), scale = timeScale(width, from, to), { x, end, compact } = scale, floor = height - AXIS, steps = measure.draw === 'steps'
  const all = useMemo(() => timed(measure.points, -Infinity), [measure]), last = all[all.length - 1]
  // The value in force when the range opens is drawn too, from outside the plot.
  const first = all.findIndex((point) => point.time > from), known = all.slice(first < 0 ? all.length - 1 : Math.max(0, first - 1))
  const points = !steps ? evened(known) : last.time < to ? [...known, { ...last, time: to }] : known
  const usual = !measure.usual ? null : 'low' in measure.usual
    ? [from, to].map((time) => ({ time, ...(measure.usual as { low: number; high: number }) }))
    : measure.usual.points.map((point) => ({ time: timeOf(point.date), low: point.low, high: point.high })).filter((point) => point.time >= from - 8 * 86_400_000)
  const [low, high] = domain([...points.map((point) => point.value), ...(usual ?? []).flatMap((point) => [point.low, point.high])], 0.08)
  const y = (value: number) => 5 + (1 - (value - low) / (high - low)) * (floor - 8), place = (time: number, value: number) => `${x(time).toFixed(1)} ${y(value).toFixed(1)}`
  const line = pathOf(thin(points, (time) => Math.round(x(time))).map((point) => ({ x: x(point.time), y: y(point.value) })), steps)
  const band = usual && usual.length > 1 ? `M${usual.map((point) => place(point.time, point.high)).join('L')}L${[...usual].reverse().map((point) => place(point.time, point.low)).join('L')}Z` : null
  const ticks = timeTicks(from, to, compact ? 4 : 8)
  const labels = placeXLabels(ticks.map((tick, index) => ({ index, label: tick.label })), ticks.map((tick) => ({ date: String(tick.time), x: x(tick.time) })), 0, end)
  const read = reading ? inForce(steps ? all : points, reading.time, steps) : null
  return (
    <svg width={width} height={height} role="img" aria-label={`${measure.name}: ${formatInstrumentValue(last.value, measure.unit)}`} className={styles.svg} {...listens(props, scale)}>
      <clipPath id={clip}><rect x={0} y={0} width={end + 1} height={floor} /></clipPath>
      <rect width={width} height={height} fill="transparent" />
      {band ? <path d={band} className={styles.usual} clipPath={`url(#${clip})`} /> : null}
      <Scale ticks={niceTicks(low, high, 2)} y={y} unit={measure.unit} end={end} />
      <path d={line} className={styles.line} data-line="under" clipPath={`url(#${clip})`} />
      {labels.map((item) => <text key={item.key} x={item.x} y={floor + 18} textAnchor="middle" className={styles.tick}>{item.label}</text>)}
      {reading ? <line x1={x(reading.time)} x2={x(reading.time)} y1={0} y2={floor} className={styles.crosshair} /> : null}
      {reading ? read ? <circle cx={x(reading.time)} cy={y(read.value)} r={4} className={styles.dot} data-line="under" /> : null : <circle cx={Math.min(end, x(points[points.length - 1].time))} cy={y(last.value)} r={4} className={styles.dot} data-line="under" />}
    </svg>
  )
}
