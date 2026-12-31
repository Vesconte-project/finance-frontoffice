'use client'

import { useCallback, useMemo, useState, type KeyboardEvent, type PointerEvent } from 'react'
import ChartContainer from '@/components/charts/ChartContainer'
import { placeXLabels } from '@/components/charts/TemporalLineChart'
import temporal from '@/components/charts/TemporalLineChart.module.css'
import ChartTable from '@/components/charts/ChartTable'
import DateSlider from '@/components/charts/DateSlider'
import { ChartLegend, Reading, stepKey, useDismiss, type MarkLook, type ReadingRow } from '@/components/charts/chartKit'
import MissingValue from '@/components/ui/MissingValue'
import type { ExpectedData, ExpectedLine, ExpectedPoint } from '@/lib/instruments/charts-time'
import { domainOf, LEAST_POINTS, niceTicks, pathOf, scaleOf, stepRuns } from '@/lib/instruments/charts-time-geometry'
import { formatAxisValue, formatInstrumentDate, formatInstrumentValue } from '@/lib/instruments/format'
import { nearestStop, thin, timed, timeOf, timeTicks, valueAt, type SeriesStop } from '@/lib/instruments/series'
import type { InstrumentUnit } from '@/lib/instruments/view'
import styles from './ExpectedPath.module.css'

const NOT_KNOWN = 'Not known'
/** How far a pointer can be from a date, in pixels, and still be on its dot. */
const DOT = 5
type Placed = ExpectedPoint & { time: number }
const place = (line: ExpectedLine): Placed[] => line.points.map((point) => ({ ...point, time: timeOf(point.date) })).filter((point) => Number.isFinite(point.time))

/** The latest published point at or before a date, inside the path. */
function pointAt(points: readonly Placed[], time: number): Placed | null {
  if (points.length === 0 || time < points[0].time || time > points[points.length - 1].time) return null
  return points.reduce((best, point) => (point.time <= time ? point : best), points[0])
}

/**
 * What happened, then what was published about what comes next: a dashed path, a range as
 * a fan, or both; a second and a third source as dots on their own dates, with each person's
 * number around the median where one is published. An earlier edition lies in grey behind what followed, and a slider steps
 * through the editions, so the reader sees how good past ones were. Every path carries the
 * date it was published; none is drawn as the truth.
 *
 * `stepped` for a rate that holds until the next decision.
 *
 * Narrow (under 520 px): the history is cut to about the length of the future, so the part
 * that answers the question keeps half the width; an older edition stretches it back.
 *
 * With nothing that happened (`actual` without points) only the paths are drawn, on their own dates.
 *
 * Usage: `<ExpectedPath ariaLabel="Policy rate, past and expected" unit={{ kind: 'percent' }} data={rate} stepped />`
 */
export default function ExpectedPath({ data, unit, ariaLabel, stepped = false, reference, editionLabel = 'Date', defaultEdition, edition: givenEdition, onEdition, ahead = 'Expected', legendBelow = false, eachNamed = true, drawnUnit = unit }: {
  data: ExpectedData
  unit: InstrumentUnit
  /** How the paths are written in a reading, when the table has more decimals. */
  drawnUnit?: InstrumentUnit
  ariaLabel: string
  stepped?: boolean
  reference?: { value: number; label: string }
  /** What is still to come, in one word. */
  ahead?: string
  /** What the slider moves: a day of publication, or what names an edition. */
  editionLabel?: string
  /** Key of the earlier edition lit at first; the oldest by default. */
  defaultEdition?: string
  /** Key of the edition shown, when the block holds it, so that another path keeps the date; with `onEdition`. */
  edition?: string
  onEdition?: (key: string) => void
  /** On a phone the legend goes under the plot, for a main chart with many sources. */
  legendBelow?: boolean
  /** False names the single numbers in their source's own entry: "Officials, each and middle". For a legend of many sources. */
  eachNamed?: boolean
}) {
  const earlier = useMemo(() => data.earlier ?? [], [data.earlier])
  const [ownEdition, setEdition] = useState(() => Math.max(0, earlier.findIndex((line) => line.key === defaultEdition)))
  const edition = givenEdition === undefined ? ownEdition : Math.max(0, earlier.findIndex((line) => line.key === givenEdition))
  const [index, setIndex] = useState<number | null>(null)
  const clear = useCallback(() => setIndex(null), [])
  const ref = useDismiss<HTMLDivElement>(index !== null, clear)

  const past = earlier[Math.min(edition, earlier.length - 1)] ?? null
  const expected = useMemo(() => data.expected.slice(0, 3).map((line) => ({ line, points: place(line) })), [data.expected])
  const editions = useMemo(() => earlier.map((line) => ({ line, points: place(line) })), [earlier])
  const actual = useMemo(() => timed(data.actual.points, -Infinity), [data.actual.points])
  const now = actual.at(-1)?.time ?? Math.min(...[...expected, ...editions].flatMap(({ points }) => points.map((point) => point.time)))
  // In steps, the days on which it can have changed and nobody knows to what.
  const unknown = useMemo(() => new Map((stepped ? data.actual.unknown ?? [] : []).map((date) => [timeOf(date), date])), [stepped, data.actual.unknown])
  // Up to when the last known value holds: its own day, or the first of those after it.
  const open = actual.length ? [...unknown].find(([time]) => time > now)?.[1] : undefined
  const until = open ? timeOf(open) : now
  const to = Math.max(until, ...[...expected, ...editions].flatMap(({ points }) => points.map((point) => point.time)))
  const stops = useMemo<SeriesStop[]>(() => {
    const byTime = new Map<number, SeriesStop>()
    const add = (time: number, date: string) => { if (!byTime.has(time)) byTime.set(time, { time, date, gap: null }) }
    actual.forEach((point) => add(point.time, point.date))
    if (actual.length) unknown.forEach((date, time) => { if (time > actual[0].time) add(time, date) })
    expected.forEach(({ points }) => points.forEach((point) => { if (point.time >= now) add(point.time, point.date) }))
    if (!actual.length) editions.forEach(({ points }) => points.forEach((point) => add(point.time, point.date)))
    return [...byTime.values()].sort((a, b) => a.time - b.time)
  }, [actual, unknown, expected, editions, now])

  // An edition is named by a month, which is not the day it was published.
  const named = editionLabel !== 'Date'
  const looks: readonly MarkLook[] = ['expected', 'inkRing', 'diamond']
  /** What had happened by a day. Null after the last value, and where nobody knows it. */
  const happenedAt = (time: number) => (time <= now && !unknown.has(time) ? valueAt(actual, time) : null)
  const rowsAt = (time: number): ReadingRow[] => {
    const rows: ReadingRow[] = []
    const happened = happenedAt(time)
    if (happened || unknown.has(time)) rows.push({ key: 'actual', label: data.actual.label, look: 'measure', value: happened ? formatInstrumentValue(happened.value, unit) : NOT_KNOWN })
    const add = (line: ExpectedLine, points: readonly Placed[], look: MarkLook) => {
      const point = pointAt(points, time)
      if (!point) return
      const asOf = `${named ? `${editionLabel.toLowerCase()} of` : 'published'} ${formatInstrumentDate(line.asOf)}`
      if (point.value !== undefined) rows.push({ key: line.key, label: line.label, look, value: formatInstrumentValue(point.value, drawnUnit), note: asOf })
      point.ranges?.forEach((range, order) => rows.push({
        key: `${line.key}-${order}`,
        label: data.rangeLabels?.[order] ?? 'Range',
        value: `${formatInstrumentValue(range.low, drawnUnit)} to ${formatInstrumentValue(range.high, drawnUnit)}`,
      }))
    }
    if (time > now) expected.forEach(({ line, points }, order) => add(line, points, looks[order]))
    if (past) add(past, editions[edition].points, 'reference')
    return rows
  }
  const last = stops.length - 1
  // With nothing that happened, where the edition being read begins.
  const begins = actual.length ? now : editions[edition]?.points[0]?.time ?? now
  const rest = Math.max(0, stops.findIndex((stop) => stop.time === begins))
  const eachOf = expected.find(({ points }) => points.some((point) => point.each?.length))?.line
  const spoken = (at: number) => (stops[at] ? `${formatInstrumentDate(stops[at].date)}: ${rowsAt(stops[at].time).map((row) => `${row.label} ${String(row.value)}`).join(', ')}` : '')
  const hasPath = expected.some(({ points }) => points.some((point) => point.value !== undefined))
  const ranges = expected[0]?.points.some((point) => point.ranges?.length) ? data.rangeLabels ?? [] : []

  return (
    <div className={styles.root} data-legend={legendBelow ? 'below' : undefined}>
      <ChartLegend items={[
        ...(actual.length ? [{ key: 'actual', label: data.actual.label, look: 'measure' as const }] : []),
        ...(hasPath ? expected.map(({ line }, order) => ({ key: line.key, label: `${line.label}, ${!eachNamed && line === eachOf ? 'each and middle, ' : ''}${formatInstrumentDate(line.asOf)}`, look: looks[order] })) : []),
        ...(eachOf && eachNamed ? [{ key: 'each', label: `${eachOf.label}, each one`, look: 'smallDot' as const }] : []),
        ...ranges.map((label, order) => ({ key: label, label, look: order === ranges.length - 1 ? 'band' as const : 'outer' as const })),
        ...(past ? [{ key: 'past', label: `${past.label}, ${formatInstrumentDate(past.asOf)}`, look: 'reference' as const }] : []),
        ...(earlier.length > 1 ? [{ key: 'others', label: `Other ${editionLabel.toLowerCase()}s`, look: 'faint' as const }] : []),
      ]} />
      <div
        ref={ref}
        className={styles.plot}
        role="slider"
        tabIndex={0}
        aria-label={ariaLabel}
        aria-valuemin={0}
        aria-valuemax={Math.max(0, last)}
        aria-valuenow={index ?? rest}
        aria-valuetext={spoken(index ?? rest)}
        onKeyDown={(event: KeyboardEvent) => {
          const next = stepKey(event, index, stops.length, rest)
          if (next !== undefined) setIndex(next)
        }}
        onBlur={clear}
        data-swipe-ignore=""
      >
        <ChartContainer className={styles.container} loadingText="">
          {({ width, height }) => {
            const compact = width <= 519
            const first = actual[0]?.time ?? now
            const future = to - now
            // A narrow plot reaches back only as far as the edition being read needs.
            const from = compact ? Math.max(first, Math.min(now - future * 1.2, past ? timeOf(past.asOf) - future * 0.3 : now)) : first
            const shown = actual.filter((point) => point.time >= from)
            const inView = editions.map(({ line, points }) => ({ line, points: points.filter((point) => point.time >= from) }))
            const values = [
              ...shown.map((point) => point.value),
              ...[...expected, ...inView].flatMap(({ points }) => points.flatMap((point) => [...(point.value === undefined ? [] : [point.value]), ...(point.each ?? []), ...(point.ranges?.flatMap((range) => [range.low, range.high]) ?? [])])),
              ...(reference ? [reference.value] : []),
            ]
            const [floor, ceiling] = domainOf(values, 0.08, unit.kind === 'percent' ? LEAST_POINTS : 0)
            const ticks = niceTicks(floor, ceiling, compact ? 4 : 5)
            const right = Math.max(...ticks.map((tick) => formatAxisValue(tick, unit).length)) * (compact ? 7.9 : 7.3) + 12
            const box = { left: 4, right: width - right, top: 22, bottom: height - 26 }
            const x = scaleOf(from, to, box.left, box.right - 4), y = scaleOf(floor, ceiling, box.bottom, box.top)
            const joined = (points: readonly Placed[]) => points.flatMap((point) => (point.value === undefined ? [] : [{ x: x(point.time), y: y(point.value) }]))
            const lastActual = shown.at(-1)
            // A value holds until the next one, and until a date that nobody has a value of.
            const steps = [...shown.map((point) => ({ at: point.time, y: y(point.value) as number | null })), ...[...unknown.keys()].map((at) => ({ at, y: null })).filter(({ at }) => at > from && at <= until)].sort((a, b) => a.at - b.at)
            const happened = stepped ? stepRuns(steps.map((step, index) => ({ from: x(step.at), to: x((steps[index + 1] ?? step).at), y: step.y }))) : [thin(shown, (time) => Math.round(x(time))).map((point) => ({ x: x(point.time), y: y(point.value) }))]
            const startOf = (line: ExpectedLine) => (line.after === undefined ? valueAt(actual, Math.min(now, timeOf(line.asOf))) : actual.find((point) => point.date === line.after) ?? null)
            const withStart = (line: ExpectedLine, points: readonly Placed[]) => {
              const start = startOf(line)
              const drawn = joined(points)
              return start && start.time >= from && points[0]?.value !== undefined && points[0].time > start.time ? [{ x: x(start.time), y: y(start.value) }, ...drawn] : drawn
            }
            const fan = (line: ExpectedLine, points: readonly Placed[], order: number) => {
              const banded = points.filter((point) => point.ranges?.[order])
              if (banded.length === 0) return null
              const start = startOf(line)
              const mouth = start && start.time >= from && banded[0].time > start.time ? [{ x: x(start.time), y: y(start.value) }] : []
              const high = [...mouth, ...banded.map((point) => ({ x: x(point.time), y: y(point.ranges![order].high) }))]
              const low = [...mouth, ...banded.map((point) => ({ x: x(point.time), y: y(point.ranges![order].low) }))]
              return { area: `${pathOf(high)}${pathOf([...low].reverse()).replace('M', 'L')}Z`, edges: `${pathOf(high)}${pathOf(low)}` }
            }
            const fansOf = (line: ExpectedLine, points: readonly Placed[]) => [0, 1].flatMap((order) => {
              const path = fan(line, points, order)
              return path ? [{ order, ...path }] : []
            })
            const count = compact ? 5 : 8
            const xTicks = timeTicks(from, to, count)
            const xLabels = placeXLabels(xTicks.map((tick, at) => ({ index: at, label: tick.label })), xTicks.map((tick) => ({ date: String(tick.time), x: x(tick.time) })), box.left, box.right - box.left)
            const stop = index === null ? null : stops[index] ?? null
            const seen = stop && stop.time >= from ? stop : null
            const rows = seen ? rowsAt(seen.time) : []
            const marks = seen ? [
              ...[happenedAt(seen.time)].flatMap((point) => (point ? [{ key: 'actual', y: y(point.value) }] : [])),
              ...(seen.time > now ? expected.flatMap(({ line, points }) => { const point = pointAt(points, seen.time); return point?.value === undefined ? [] : [{ key: line.key, y: y(point.value) }] }) : []),
              ...(past ? [pointAt(editions[edition].points, seen.time)].flatMap((point) => (point?.value === undefined || point === null ? [] : [{ key: 'past', y: y(point.value) }])) : []),
            ] : []
            const read = (event: PointerEvent<SVGRectElement>) => {
              const frame = event.currentTarget.getBoundingClientRect()
              const share = Math.max(0, Math.min(1, (event.clientX - frame.left) / frame.width))
              const time = from + share * (to - from)
              const near = nearestStop(stops, time)
              // In steps, away from every dot, it is the one that holds at the pointer, though the next one is nearer.
              const between = stepped && Math.abs(x(stops[near].time) - x(time)) > DOT
              setIndex(between ? Math.max(stops.findIndex((stop) => stop.time >= from), stops.findLastIndex((stop) => stop.time <= time)) : near)
            }
            const divide = x(until)
            return (
              <div className={styles.canvas} data-chart-variant={compact ? 'compact' : 'wide'}>
                <svg width={width} height={height} className={styles.svg} aria-hidden="true">
                  {/* Where nothing has happened yet, no date parts what did from what was expected. */}
                  {lastActual ? <rect x={divide} y={box.top} width={Math.max(0, box.right - divide)} height={box.bottom - box.top} className={styles.ahead} /> : null}
                  {ticks.map((tick) => (
                    <g key={tick}>
                      <line x1={box.left} x2={box.right} y1={y(tick)} y2={y(tick)} className={tick === 0 ? styles.zero : temporal.gridLine} />
                      <text x={width - 2} y={y(tick) + 4} textAnchor="end" className={temporal.axisValue}>{formatAxisValue(tick, unit)}</text>
                    </g>
                  ))}
                  {expected.map(({ line, points }, order) => fansOf(line, points).map((band) => (
                    <path key={`${line.key}-${band.order}`} d={order === 0 ? band.area : band.edges} className={order === 0 ? styles.fan : styles.fanOutline} data-order={band.order} />
                  )))}
                  {inView.map(({ line, points }, at) => (at === edition ? null : (
                    <g key={line.key} className={styles.faint}>
                      <path d={pathOf(withStart(line, points), stepped)} />
                      {fansOf(line, points).slice(0, 1).map((band) => <path key={band.order} d={band.edges} />)}
                    </g>
                  )))}
                  {reference ? <line x1={box.left} x2={box.right} y1={y(reference.value)} y2={y(reference.value)} className={styles.reference} /> : null}
                  {reference ? <text x={box.left + 4} y={y(reference.value) - 6} className={styles.label}>{reference.label}</text> : null}
                  {lastActual ? <line x1={divide} x2={divide} y1={box.top - 14} y2={box.bottom} className={styles.divide} /> : null}
                  {lastActual ? <text x={divide - 6} y={box.top - 5} textAnchor="end" className={styles.label}>{formatInstrumentDate(open ?? lastActual.date)}</text> : null}
                  {lastActual ? <text x={divide + 6} y={box.top - 5} className={styles.label}>{divide + 60 < width ? ahead : ''}</text> : null}
                  {happened.map((run, place) => <path key={place} d={pathOf(run, stepped)} className={styles.actual} data-happened="" />)}
                  {/* Over what followed, which is thicker: one that said the same would not be seen under it. */}
                  {past && inView[edition] ? (
                    <g className={styles.past}>
                      <path d={pathOf(withStart(past, inView[edition].points), stepped)} />
                      {fansOf(past, inView[edition].points).map((band) => <path key={band.order} d={band.edges} />)}
                    </g>
                  ) : null}
                  {/* One point alone makes no line. */}
                  {happened.filter((run) => run.length && run.every((point) => point.x === run[0].x)).map(([point]) => <circle key={point.x} cx={point.x} cy={point.y} r="4.5" className={styles.dot} data-only="" />)}
                  {expected.map(({ line, points }) => points.flatMap((point) => {
                    // Equal numbers stand side by side.
                    const beside = new Map<number, number>()
                    const total = (value: number) => point.each!.filter((other) => other === value).length
                    return (point.each ?? []).map((value, at) => {
                      const place = beside.get(value) ?? 0
                      beside.set(value, place + 1)
                      const pitch = compact ? 4.5 : 6
                      return <circle key={`${line.key}-${point.date}-${at}`} cx={x(point.time) + (place - (total(value) - 1) / 2) * pitch} cy={y(value)} r={compact ? 1.75 : 2.5} className={styles.each} />
                    })
                  }))}
                  {expected.map(({ line, points }, order) => ({ line, points, order })).reverse().map(({ line, points, order }) => (
                    <g key={line.key} className={styles.expected} data-order={order}>
                      {order === 0 ? <path d={pathOf(withStart(line, points), stepped)} /> : joined(points).map((point, at) => (order === 1
                        ? <circle key={at} cx={point.x} cy={point.y} r="4.5" />
                        : <rect key={at} x={point.x - 4} y={point.y - 4} width="8" height="8" transform={`rotate(45 ${point.x} ${point.y})`} />))}
                    </g>
                  ))}
                  {xLabels.map(({ key, x: at, label }) => <text key={key} x={at} y={height - 6} textAnchor="middle" className={temporal.axisLabel}>{label}</text>)}
                  {seen ? <line x1={x(seen.time)} x2={x(seen.time)} y1={box.top} y2={box.bottom} className={styles.crosshair} /> : null}
                  {seen ? marks.map((mark) => <circle key={mark.key} cx={x(seen.time)} cy={mark.y} r="4.5" className={styles.dot} data-key={mark.key === 'past' ? 'past' : undefined} />) : null}
                  <rect
                    x={box.left}
                    y={0}
                    width={Math.max(1, box.right - 4 - box.left)}
                    height={height}
                    fill="transparent"
                    onPointerDown={read}
                    onPointerMove={read}
                    onPointerLeave={(event) => { if (event.pointerType === 'mouse') clear() }}
                  />
                </svg>
                {seen && rows.length ? <Reading at={{ x: x(seen.time), y: marks[0]?.y ?? height / 2 }} bounds={{ width, height }} title={formatInstrumentDate(seen.date)} rows={rows} /> : null}
              </div>
            )
          }}
        </ChartContainer>
      </div>
      {data.expected.length === 0 && earlier.length === 0 ? <MissingValue variant="label" reason="No expectations" /> : null}
      <DateSlider label={editionLabel} dates={earlier.map((line) => line.asOf)} date={past?.asOf ?? ''} onChange={(date) => {
        const next = earlier.findIndex((line) => line.asOf === date)
        setEdition(next)
        onEdition?.(earlier[next].key)
      }} />
      <ChartTable
        caption={ariaLabel}
        head={['Date', 'Source', named ? editionLabel : 'Published', 'Value', ...(ranges.length ? ranges : [])]}
        rows={() => [
          ...[...expected, ...(past ? [editions[Math.min(edition, editions.length - 1)]] : [])].flatMap(({ line, points }) => points.map((point) => ({
            key: `${line.key}-${point.date}`,
            cells: [
              formatInstrumentDate(point.date), line.label, formatInstrumentDate(line.asOf),
              point.value === undefined ? <MissingValue key="value" variant="label" reason="Range only" /> : formatInstrumentValue(point.value, unit),
              ...ranges.map((label, order) => (point.ranges?.[order] ? `${formatInstrumentValue(point.ranges[order].low, unit)} to ${formatInstrumentValue(point.ranges[order].high, unit)}` : <MissingValue key={label} variant="label" reason="No range" />)),
            ],
          }))),
          ...[...data.actual.points.map(({ date, value }) => ({ date, value })), ...[...unknown.values()].map((date) => ({ date, value: null }))].sort((a, b) => timeOf(a.date) - timeOf(b.date)).slice(-60).reverse().map((point) => ({
            key: `actual-${point.date}`,
            cells: [formatInstrumentDate(point.date), data.actual.label, 'Happened', point.value === null ? <MissingValue key="value" variant="label" reason={NOT_KNOWN} /> : formatInstrumentValue(point.value, unit), ...ranges.map(() => '')],
          })),
        ]}
      />
    </div>
  )
}
