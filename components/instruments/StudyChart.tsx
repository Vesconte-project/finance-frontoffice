'use client'

import Link from 'next/link'
import { useCallback, useId, useMemo, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react'
import ChartContainer from '@/components/charts/ChartContainer'
import ChartHeadline, { LINE_LOOKS } from '@/components/charts/ChartHeadline'
import { stepKey, useDismiss } from '@/components/charts/chartKit'
import { placeXLabels } from '@/components/charts/TemporalLineChart'
import { ChoiceControl } from '@/components/instruments/Choice'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import { placeReading } from '@/lib/chart-measure'
import { keepClear, niceTicks, pathOf, type Box } from '@/lib/instruments/charts-time-geometry'
import { formatAxisValue, formatInstrumentDate, formatInstrumentValue } from '@/lib/instruments/format'
import { headlineOf } from '@/lib/instruments/headline'
import { nearestStop, thin, timed, timeOf, timeTicks, valueAt, type SeriesStop, type TimedPoint } from '@/lib/instruments/series'
import type { StudyEvent, StudyMeasure, StudyRange, StudyView } from '@/lib/instruments/study'
import type { InstrumentUnit, SeriesMark } from '@/lib/instruments/view'
import styles from './StudyChart.module.css'

type Stop = SeriesStop & { event?: StudyEvent }

/** Room to the right of the last day: its value, the scale and what comes next stand there. */
const AHEAD = { wide: 136, compact: 78 }
/** Of the width, the most that days to come may take. */
const AHEAD_MOST = 0.46
const LETTER = 6.6

/** An amount with no cents is written without them. */
const written = (value: number, unit: InstrumentUnit) => { const text = formatInstrumentValue(value, unit); return unit.kind === 'money' ? text.replace(/\.00$/, '') : text }

/** From dates to pixels, the same for both panes: the last day stands at `today`, the days after it go on at the same pace. */
function timeScale(width: number, from: number, to: number, next: readonly StudyEvent[]) {
  const compact = width < 520, left = 2, least = compact ? AHEAD.compact : AHEAD.wide
  // A short range opens far enough to hold the next event, when that leaves the past its room.
  const days = next[0] ? (timeOf(next[0].date) - to) / (to - from) : 0
  const wanted = (width * days + 44) / (1 + days)
  const today = width - (wanted > least && wanted <= width * AHEAD_MOST ? wanted : least)
  const x = (time: number) => left + ((time - from) / (to - from || 1)) * (today - left)
  // The last value is written past the line of an event that comes within days.
  const stem = next[0] ? x(timeOf(next[0].date)) - today : Infinity
  return { compact, left, today, x, value: today + (stem < 60 ? stem + 7 : 10), time: (place: number) => from + ((place - left) / (today - left)) * (to - from), right: width }
}

/** The value in force at a time: a step holds until the next one, a line speaks for a quarter. */
function inForce(points: readonly TimedPoint[], time: number, steps: boolean): TimedPoint | null {
  if (!steps) return valueAt(points, time)
  return points.reduce<TimedPoint | null>((found, point) => (point.time <= time ? point : found), null)
}

function domain(values: readonly number[], top: number, bottom: number): [number, number] {
  const low = values.reduce((a, b) => Math.min(a, b), Infinity), high = values.reduce((a, b) => Math.max(a, b), -Infinity)
  const spread = high - low || Math.max(1, Math.abs(high) * 0.05)
  return [low - spread * bottom, high + spread * top]
}

/** The lines of the scale, each written at the far right where there is room above it and the last value, at `clear`, is not in the way. */
function Scale({ ticks, y, unit, width, clear }: { ticks: readonly number[]; y: (value: number) => number; unit: InstrumentUnit; width: number; clear: number | null }) {
  return ticks.map((tick) => (
    <g key={tick}>
      <line x1={0} x2={width} y1={y(tick)} y2={y(tick)} className={styles.grid} data-zero={tick === 0 || undefined} />
      {y(tick) < 15 || (clear !== null && y(tick) - clear > -5 && y(tick) - clear < 24) ? null : <text x={width - 1} y={y(tick) - 5} textAnchor="end" className={styles.tick}>{formatAxisValue(tick, unit)}</text>}
    </g>
  ))
}

/**
 * The main chart of an instrument page: the subject across the whole width with its facts on
 * the line (its high and low, its deepest fall or what happened, today's value at the end),
 * the days to come at the same pace with the next event on its date, and under it, on the
 * same dates, one measure that explains it, which the reader chooses.
 *
 * One date is read in both panes: hover, tap, or the arrow keys on the upper one.
 *
 * Usage: `<StudyChart title="Price" views={[{ key: 'asTraded', label: 'Price', meta: 'US$ a barrel', view }]} defaultRange="5Y" />`
 */
export default function StudyChart({ title, choice = 'Money', views, defaultRange, onRange }: {
  title: string
  /** What `views` are versions of, for the control's name. */
  choice?: string
  /** One, or a few versions of the same subject. Their ranges have the same keys. */
  views: readonly { key: string; label: string; meta: ReactNode; view: StudyView }[]
  defaultRange?: string
  onRange?: (key: string) => void
}) {
  const [version, setVersion] = useState(views[0].key)
  const { meta, view } = views.find((item) => item.key === version) ?? views[0]
  const [rangeKey, setRangeKey] = useState(defaultRange ?? '')
  const range = view.ranges.find((item) => item.key === rangeKey) ?? view.ranges[view.ranges.length - 1]
  const [measureKey, setMeasureKey] = useState(view.measures[0]?.key ?? '')
  const measure = view.measures.find((item) => item.key === measureKey) ?? view.measures[0]
  const [stop, setStop] = useState<number | null>(null)
  const clear = useCallback(() => setStop(null), [])
  const root = useDismiss<HTMLDivElement>(stop !== null, clear)

  const drawn = useMemo(() => {
    const series = view.series.map((item) => range.series?.find((own) => own.key === item.key) ?? item)
    const from = timeOf(range.from), lines = series.map((item) => timed(item.points, from)), to = lines[0][lines[0].length - 1].time
    const stops: Stop[] = [...lines[0].map(({ time, date }) => ({ time, date, gap: null })), ...view.next.map((event) => ({ time: timeOf(event.date), date: event.date, gap: null, event }))]
    return { from, to, lines, stops, days: lines[0].length }
  }, [view, range])
  const marks = useMemo(() => (view.marks?.items ?? []).filter((mark) => timeOf(mark.date) >= drawn.from && timeOf(mark.date) <= drawn.to), [view, drawn])

  const head = headlineOf({ headline: 'return', series: view.series, range, unit: view.unit })
  const reading = stop === null ? null : drawn.stops[stop] ?? null
  const markOn = (time: number, reach: number) => marks.map((mark) => ({ mark, away: Math.abs(timeOf(mark.date) - time) })).sort((a, b) => a.away - b.away).find((item) => item.away <= reach)?.mark ?? null
  const spoken = (at: Stop) => (at.event
    ? `${formatInstrumentDate(at.date)}: ${at.event.label}`
    : `${formatInstrumentDate(at.date)}: ${view.series.map((item, line) => { const point = valueAt(drawn.lines[line], at.time); return point ? `${view.series.length > 1 ? `${item.label} ` : ''}${written(point.value, view.unit)}` : '' }).filter(Boolean).join(', ')}`)

  const choose = (key: string) => { setRangeKey(key); setStop(null); onRange?.(key) }
  const onKeyDown = (event: KeyboardEvent) => {
    // The first press reads the last day; what is still to come follows it.
    const next = stepKey(event, stop, drawn.stops.length, drawn.days - 1)
    if (next !== undefined) setStop(next)
  }
  const read = (event: PointerEvent<SVGElement>, scale: ReturnType<typeof timeScale>) => {
    const box = event.currentTarget.getBoundingClientRect(), place = event.clientX - box.left, reach = event.pointerType === 'mouse' ? 7 : 16
    const near = marks.map((mark) => ({ time: timeOf(mark.date), away: Math.abs(scale.x(timeOf(mark.date)) - place) })).sort((a, b) => a.away - b.away)[0]
    const shown = drawn.stops.filter((item) => item.event && scale.x(item.time) <= scale.right)
    // Right of the last day only an event can be read: the nearest one.
    if (place > scale.today + 4) {
      const event = shown.sort((a, b) => Math.abs(scale.x(a.time) - place) - Math.abs(scale.x(b.time) - place))[0]
      setStop(event ? drawn.stops.indexOf(event) : drawn.days - 1)
      return
    }
    setStop(Math.min(drawn.days - 1, nearestStop(drawn.stops, near && near.away <= reach ? near.time : scale.time(place))))
  }

  const ranges = <ChoiceControl label="Range" options={view.ranges.map(({ key }) => ({ key, label: key }))} value={range.key} onChange={choose} analyticsId="instrument_chart_range" />
  const versions = <ChoiceControl label={choice} options={views} value={version} onChange={(key) => { setVersion(key); setStop(null) }} analyticsId="instrument_panel_choice" />
  const measures = <ChoiceControl label="Shown below" options={view.measures} value={measure?.key ?? ''} onChange={setMeasureKey} listed={false} analyticsId="instrument_driver" />
  return (
    <InstrumentPanel title={title} meta={meta} actions={views.length > 1 ? <div className={styles.versions}>{versions}</div> : undefined}>
      <div ref={root} className={styles.root} data-study-chart="" data-versions={views.length > 1 || undefined}>
        <div className={styles.head}>
          <ChartHeadline view={head} named={view.series.length > 1} />
          {marks.length ? <span className={styles.key}><i data-look="event" aria-hidden="true" />{view.marks!.label}</span> : null}
          <div className={styles.ranges}>{ranges}</div>
        </div>
        <div
          className={styles.main}
          role="slider"
          tabIndex={0}
          aria-label={title}
          aria-valuemin={0}
          aria-valuemax={drawn.stops.length - 1}
          aria-valuenow={stop ?? drawn.days - 1}
          aria-valuetext={spoken(reading ?? drawn.stops[drawn.days - 1])}
          onKeyDown={onKeyDown}
          onBlur={clear}
          data-swipe-ignore=""
        >
          <ChartContainer className={styles.canvas} loadingText="">
            {({ width, height }) => (
              <MainPane width={width} height={height} view={view} range={range} lines={drawn.lines} from={drawn.from} to={drawn.to} marks={marks} measure={measure} reading={reading} markOn={markOn} onRead={read} onLeave={clear} />
            )}
          </ChartContainer>
        </div>
        {measure ? (
          <>
            <div className={styles.under}>
              {measure.href ? <Link prefetch={false} href={measure.href} className={styles.name}>{measure.name}</Link> : <span className={styles.name}>{measure.name}</span>}
              {measure.usual ? <span className={styles.key}><i data-look="usual" aria-hidden="true" />{measure.usual.label}</span> : null}
              <div className={styles.measures}>{measures}</div>
            </div>
            <div className={styles.lower} data-swipe-ignore="">
              <ChartContainer className={styles.canvas} loadingText="">
                {({ width, height }) => <LowerPane width={width} height={height} measure={measure} from={drawn.from} to={drawn.to} next={view.next} reading={reading} onRead={read} onLeave={clear} />}
              </ChartContainer>
            </div>
          </>
        ) : null}
        <div className={styles.foot}>{ranges}{views.length > 1 ? versions : null}{measures}</div>
        <p className="sr-only">
          High {written(range.high.value, view.unit)}, {formatInstrumentDate(range.high.date)}. Low {written(range.low.value, view.unit)}, {formatInstrumentDate(range.low.date)}.
          {range.fall ? ` Worst fall ${formatInstrumentValue(range.fall.depth, { kind: 'percent' })}, ${formatInstrumentDate(range.fall.from)} to ${formatInstrumentDate(range.fall.low)}.` : ''}
          {marks.map((mark) => ` ${mark.label}, ${formatInstrumentDate(mark.date)}.`).join('')}
          {view.next[0] ? ` Next: ${view.next[0].label}, ${formatInstrumentDate(view.next[0].date)}.` : ''}
        </p>
      </div>
    </InstrumentPanel>
  )
}

type PaneReading = { reading: Stop | null; onRead: (event: PointerEvent<SVGElement>, scale: ReturnType<typeof timeScale>) => void; onLeave: () => void }

/** A mouse that leaves ends the reading; a tap's stays until a press elsewhere. */
const leaves = (onLeave: () => void) => (event: PointerEvent) => { if (event.pointerType === 'mouse') onLeave() }

function MainPane({ width, height, view, range, lines, from, to, marks, measure, reading, markOn, onRead, onLeave }: PaneReading & {
  width: number; height: number; view: StudyView; range: StudyRange; lines: readonly (readonly TimedPoint[])[]; from: number; to: number
  marks: readonly SeriesMark[]; measure?: StudyMeasure; markOn: (time: number, reach: number) => SeriesMark | null
}) {
  const shade = useId()
  const [size, setSize] = useState({ width: 160, height: 80 })
  const sizeRef = useCallback((element: HTMLDivElement | null) => {
    if (element) setSize((now) => (now.width === element.offsetWidth && now.height === element.offsetHeight ? now : { width: element.offsetWidth, height: element.offsetHeight }))
  }, [])
  const scale = timeScale(width, from, to, view.next), { compact, x, today } = scale
  const [low, high] = domain(lines.flatMap((line) => line.map((point) => point.value)), 0.14, 0.13)
  const y = (value: number) => 4 + (1 - (value - low) / (high - low)) * (height - 5)
  const placed = (line: readonly TimedPoint[]) => pathOf(thin(line, (time) => Math.round(x(time))).map((point) => ({ x: x(point.time), y: y(point.value) })), false)
  const main = placed(lines[0]), last = lines[0][lines[0].length - 1], money = (value: number) => written(value, view.unit)

  // Words on the drawing, the more telling first: one that would cover another is left out.
  const word = (key: string, text: string, middle: number, base: number): Box & { key: string; text: string; x: number; y: number } => {
    const wide = text.length * LETTER, left = Math.max(2, Math.min(today - wide, middle - wide / 2))
    return { key, text, x: left, y: base, left: left - 3, right: left + wide + 3, top: base - 12, bottom: base + 4 }
  }
  const dated = (name: string, point: { date: string; value: number }) => `${name} ${money(point.value)}${compact ? '' : `, ${formatInstrumentDate(point.date.slice(0, 7))}`}`
  const highAt = { x: x(timeOf(range.high.date)), y: y(range.high.value) }, lowAt = { x: x(timeOf(range.low.date)), y: y(range.low.value) }
  const fall = range.fall ? { left: x(timeOf(range.fall.from)), right: x(timeOf(range.fall.low)), text: `Worst fall ${formatInstrumentValue(range.fall.depth, { kind: 'percent' })}` } : null
  const words = keepClear([
    word('high', dated('High', range.high), highAt.x, highAt.y - 10),
    word('low', dated('Low', range.low), lowAt.x, lowAt.y + 19),
    ...(fall ? [15, 32].map((base) => word('fall', fall.text, (fall.left + fall.right) / 2, base)) : []),
  ]).filter((item, index, all) => all.findIndex((other) => other.key === item.key) === index)

  const read = reading?.event ? null : reading, mark = read ? markOn(read.time, ((to - from) / today) * 7) : null
  const rows = read ? view.series.flatMap((item, line) => { const point = valueAt(lines[line], read.time); return point ? [{ key: item.key, label: item.label, line, value: point.value }] : [] }) : []
  const beside = useMemo(() => (measure ? timed(measure.points, -Infinity) : []), [measure])
  const explains = read && measure ? inForce(beside, read.time, measure.draw === 'steps') : null
  const at = reading ? { x: Math.min(width, x(reading.time)), y: rows[0] ? y(rows[0].value) : height / 2 } : null
  return (
    <>
      <svg width={width} height={height} aria-hidden="true" className={styles.svg} onPointerDown={(event) => onRead(event, scale)} onPointerMove={(event) => onRead(event, scale)} onPointerLeave={leaves(onLeave)}>
        <defs>
          <linearGradient id={shade} x1="0" y1="0" x2="0" y2="1"><stop offset="0" className={styles.shadeTop} /><stop offset="1" className={styles.shadeEnd} /></linearGradient>
        </defs>
        <rect width={width} height={height} fill="transparent" />
        {fall ? <rect x={fall.left} y={0} width={Math.max(2, fall.right - fall.left)} height={height} className={styles.fall} /> : null}
        <Scale ticks={niceTicks(low, high, compact ? 4 : 5)} y={y} unit={view.unit} width={width} clear={compact ? y(last.value) : null} />
        <NextStem next={view.next} scale={scale} top={0} bottom={height} />
        {lines.length === 1 ? <path d={`${main}L${today.toFixed(1)} ${height}L${x(lines[0][0].time).toFixed(1)} ${height}Z`} fill={`url(#${shade})`} /> : null}
        {lines.map((line, index) => ({ line, index })).reverse().map(({ line, index }) => <path key={view.series[index].key} d={placed(line)} className={styles.line} data-line={LINE_LOOKS[index]} pathLength={index === 0 ? 1 : undefined} />)}
        {marks.map((item) => { const point = valueAt(lines[0], timeOf(item.date)); return point ? <circle key={item.key} cx={x(timeOf(item.date))} cy={y(point.value)} r={compact ? 4 : 4.5} className={styles.event} data-lit={mark?.key === item.key || undefined} /> : null })}
        {[highAt, lowAt].map((spot, index) => <circle key={index} cx={spot.x} cy={spot.y} r={3.5} className={styles.extreme} />)}
        {words.map((item) => <text key={item.key} x={item.x} y={item.y} className={styles.word} data-fall={item.key === 'fall' || undefined}>{item.text}</text>)}
        {at && at.x < width ? <line x1={at.x} x2={at.x} y1={0} y2={height} className={styles.crosshair} /> : null}
        {at ? rows.map((row) => <circle key={row.key} cx={at.x} cy={y(row.value)} r={4.5} className={styles.dot} data-line={LINE_LOOKS[row.line]} />) : null}
        <circle cx={x(last.time)} cy={y(last.value)} r={4.5} className={styles.end} />
        <text x={scale.value} y={y(last.value) + 4.5} className={styles.now}>{money(last.value)}</text>
      </svg>
      {reading && at ? (
        <div ref={sizeRef} className={styles.reading} style={placeReading(at, size, { width, height }, null)} aria-hidden="true">
          <p className={styles.date}>{formatInstrumentDate(reading.date)}</p>
          {reading.event ? <p className={styles.mark}>{reading.event.label}</p> : null}
          {reading.event?.facts?.map((fact) => <p key={fact.label} className={styles.row}><span>{fact.label}</span><strong>{fact.value}</strong></p>)}
          {rows.map((row) => <p key={row.key} className={styles.row}><span><i data-line={LINE_LOOKS[row.line]} />{row.label}</span><strong>{money(row.value)}</strong></p>)}
          {explains && measure ? <p className={styles.row}><span><i data-line="under" />{measure.label}</span><strong>{formatInstrumentValue(explains.value, measure.unit)}</strong></p> : null}
          {mark ? <p className={styles.mark}>{mark.label}</p> : null}
        </div>
      ) : null}
    </>
  )
}

/** The days still to come: a line on the date of each event that fits. */
function NextStem({ next, scale, top, bottom }: { next: readonly StudyEvent[]; scale: ReturnType<typeof timeScale>; top: number; bottom: number }) {
  return next.filter((event) => scale.x(timeOf(event.date)) <= scale.right - 4).map((event) => <line key={event.key} x1={scale.x(timeOf(event.date))} x2={scale.x(timeOf(event.date))} y1={top} y2={bottom} className={styles.stem} />)
}

const AXIS = 38

function LowerPane({ width, height, measure, from, to, next, reading, onRead, onLeave }: PaneReading & { width: number; height: number; measure: StudyMeasure; from: number; to: number; next: readonly StudyEvent[] }) {
  const clip = useId(), scale = timeScale(width, from, to, next), { compact, x, today } = scale, floor = height - AXIS, steps = measure.draw === 'steps'
  const all = useMemo(() => timed(measure.points, -Infinity), [measure])
  // The value in force when the range opens is drawn too, from outside the plot.
  const start = Math.max(0, all.findIndex((point) => point.time > from) - 1), opens = all[all.length - 1].time <= from ? all.length - 1 : start
  const known = all.slice(opens), last = all[all.length - 1]
  const points = steps && last.time < to ? [...known, { ...last, time: to }] : known
  const usual = !measure.usual ? null : 'low' in measure.usual
    ? [{ time: from, low: measure.usual.low, high: measure.usual.high }, { time: to, low: measure.usual.low, high: measure.usual.high }]
    : measure.usual.points.map((point) => ({ time: timeOf(point.date), low: point.low, high: point.high })).filter((point) => point.time >= from - 8 * 86_400_000)
  const [low, high] = domain([...points.map((point) => point.value), ...(usual ?? []).flatMap((point) => [point.low, point.high])], 0.1, 0.1)
  const y = (value: number) => 4 + (1 - (value - low) / (high - low)) * (floor - 6)
  const line = pathOf(thin(points, (time) => Math.round(x(time))).map((point) => ({ x: x(point.time), y: y(point.value) })), steps)
  const end = { x: Math.min(today, x(points[points.length - 1].time)), y: y(last.value) }
  const place = (point: { time: number; value: number }) => `${x(point.time).toFixed(1)} ${y(point.value).toFixed(1)}`
  const band = usual && usual.length > 1 ? `M${usual.map((point) => place({ time: point.time, value: point.high })).join('L')}L${[...usual].reverse().map((point) => place({ time: point.time, value: point.low })).join('L')}Z` : null

  // The next event is written on its date under the axis, or at the edge with an arrow when that
  // date is farther than the chart goes. A date of the past gives it room.
  const event = next[0] ?? null, stands = event ? x(timeOf(event.date)) : 0, beyond = stands > width - 4
  const when = event ? `${formatInstrumentDate(event.date)}${beyond ? ' \u2192' : ''}` : ''
  const wide = event ? Math.max(event.label.length, when.length) * 6.2 : 0
  const words = stands + 6 + wide <= width ? stands + 6 : Math.max(0, width - wide)
  const ticks = timeTicks(from, to, compact ? 4 : 8)
  const labels = placeXLabels(ticks.map((tick, index) => ({ index, label: tick.label })), ticks.map((tick) => ({ date: String(tick.time), x: x(tick.time) })), 0, today)
    .filter((label) => !event || label.x + 18 < Math.min(words, stands) || label.x - 18 > words + wide)
  const read = reading && !reading.event ? inForce(all, reading.time, steps) : null
  return (
    <svg width={width} height={height} role="img" aria-label={`${measure.name}: ${formatInstrumentValue(last.value, measure.unit)}`} className={styles.svg} onPointerDown={(pointer) => onRead(pointer, scale)} onPointerMove={(pointer) => onRead(pointer, scale)} onPointerLeave={leaves(onLeave)}>
      <clipPath id={clip}><rect x={0} y={0} width={today + 1} height={floor} /></clipPath>
      <rect width={width} height={height} fill="transparent" />
      {band ? <path d={band} className={styles.usual} clipPath={`url(#${clip})`} /> : null}
      <Scale ticks={niceTicks(low, high, 3)} y={y} unit={measure.unit} width={width} clear={compact ? end.y : null} />
      <NextStem next={next} scale={scale} top={0} bottom={floor} />
      <path d={line} className={styles.line} data-line="under" clipPath={`url(#${clip})`} />
      <line x1={0} x2={width} y1={floor} y2={floor} className={styles.axis} />
      {labels.map((label) => <text key={label.key} x={label.x} y={floor + 17} textAnchor="middle" className={styles.tick}>{label.label}</text>)}
      {event ? (
        <g className={styles.next} data-lit={reading?.event?.key === event.key || undefined}>
          {beyond ? null : <circle cx={stands} cy={floor} r={4} />}
          <text x={words} y={floor + 17}>{event.label}</text>
          <text x={words} y={floor + 32} data-quiet="">{when}</text>
        </g>
      ) : null}
      {reading && x(reading.time) <= width ? <line x1={x(reading.time)} x2={x(reading.time)} y1={0} y2={floor} className={styles.crosshair} /> : null}
      {read && reading ? <circle cx={x(reading.time)} cy={y(read.value)} r={4} className={styles.dot} data-line="under" /> : null}
      <circle cx={end.x} cy={end.y} r={4} className={styles.end} data-line="under" />
      <text x={scale.value} y={end.y + 4.5} className={styles.now} data-line="under">{formatInstrumentValue(last.value, measure.unit)}</text>
    </svg>
  )
}
