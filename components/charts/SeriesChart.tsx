'use client'

import { useCallback, useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react'
import ChartContainer from '@/components/charts/ChartContainer'
import ChartHeadline, { LINE_LOOKS as LINES } from '@/components/charts/ChartHeadline'
import { useSharedLabels } from '@/components/charts/SharedPlot'
import { placeXLabels, twoGridValues } from '@/components/charts/TemporalLineChart'
import { RecountMarks, RecountNotes } from '@/components/charts/Recounted'
import temporal from '@/components/charts/TemporalLineChart.module.css'
import SegmentedControl from '@/components/ui/SegmentedControl'
import { placeReading } from '@/lib/chart-measure'
import { gapName, formatAxisValue, formatInstrumentDate, formatInstrumentRange, formatInstrumentValue, formatSignedInstrumentValue } from '@/lib/instruments/format'
import { keepClear, pathOf } from '@/lib/instruments/charts-time-geometry'
import { headlineOf, type Headline, type HeadlineGap } from '@/lib/instruments/headline'
import { bandRuns, gapAt, gapsOf, heldFrom, lastTime, logTicks, manyGaps, nearestStop, readAt, recountedAt, recountsOf, runsOf, stopAt, stopsOf, thin, timed, timeOf, timeTicks } from '@/lib/instruments/series'
import { RECOUNTED, RECOUNTED_ALONE } from '@/lib/instruments/recounted'
import type { InstrumentDate, InstrumentSeries, InstrumentUnit, SeriesArea, SeriesGap, SeriesMark, SeriesRange, SeriesSpan } from '@/lib/instruments/view'
import styles from './SeriesChart.module.css'

/** A line that takes its look by name and not by its place: `faded` for the measure where it does not count yet, `solid` for dots in ink. `joins` draws it from the last point of another. */
export type NamedLine = InstrumentSeries & { look?: (typeof LINES)[number] | 'faded' | 'solid'; joins?: string }
/** What stands at the end of the plot, with its words at the right: a point with the two ends of what it may miss by, or, with no date, a level across. */
export type SeriesEnd = { key: string; value: number; word?: string; look: 'measure' | 'ink' | 'reference'; date?: InstrumentDate; miss?: { low: number; high: number; words: readonly [low: string, high: string] } }

/** Words one under the other keep a line between them, each as near to its place as that lets it. */
function apartBy<T extends { y: number }>(words: readonly T[], least: number): T[] {
  const placed = [...words].sort((a, b) => a.y - b.y)
  for (let pass = 0; pass < placed.length; pass += 1) placed.forEach((word, index) => {
    const before = placed[index - 1], short = before ? least - (word.y - before.y) : 0
    if (short > 0) { placed[index - 1] = { ...before, y: before.y - short / 2 }; placed[index] = { ...word, y: word.y + short / 2 } }
  })
  return placed
}

const QUARTER = /Q\d$/, HALF_QUARTER = 45.7 * 86_400_000

/**
 * A long history of one to four series on one scale, drawn to true time.
 *
 * It is not `TemporalLineChart`: that one spaces a single price series evenly by session and
 * carries candles, measuring and a paused tail. Gaps, a second line and time positions would
 * have changed every path the company charts draw, so this one stands beside it and shares its
 * gridlines, date labels, reading placement and line style.
 *
 * Reading: hover, tap, or the arrow keys (Page Up and Down for longer steps, Home, End;
 * Escape clears). Values sit at the hovered date. Two or three lines are named on their change
 * rows, each with its swatch; the legend names only what has no row there.
 *
 * Lines that are compared can begin at one point: give each range its own `series` (0% on its
 * first date) and the chart the unit those values are in.
 *
 * `area` shades and names what stands between two lines (payouts, between a price and the same
 * with payouts) or a range of its own (uncertainty). `spans` shades named dates behind the
 * lines. A range with `log` draws equal changes as equal distances. `range` and `onRangeChange`
 * let another block follow the same dates; `cursor` and `onCursor` make two aligned charts read
 * the same day. `marks` names what happened on a date, on the line and in its reading.
 * A line stops where its figures begin to be counted in another way (`breaks` of a series), and a sentence says since when.
 * A line with more than a few missing stretches has no box and no name for each: its figures are drawn as points and short
 * pieces, and one line under the chart counts what is missing (`manyGaps`).
 * `expectedFrom` draws the lines dashed from the date on which they become a forecast.
 *
 * `sides` says what it means to stand above and under the `reference`, over and under the plot.
 *
 * `headline` decides the large figure (`lib/instruments/headline.ts`). Two charts one above the
 * other go in a `SharedPlot`, and their dates line up.
 *
 * Usage: `<SeriesChart ariaLabel="US dollars for one euro" unit={{ kind: 'rate', currency: 'USD' }}
 *   headline="return" series={[{ key: 'eur', label: 'Rate', points }]} ranges={ranges} defaultRange="10Y" />`
 */
export default function SeriesChart({
  series,
  unit,
  ariaLabel,
  headline,
  named = false,
  gap: gapToday,
  signed = false,
  counts,
  ranges = [],
  defaultRange,
  range: givenRange,
  onRangeChange,
  area,
  spans = [],
  marks = [],
  expectedFrom,
  cursor,
  onCursor,
  dates,
  gaps = [],
  reference,
  sides,
  band,
  domain,
  fill,
  height = 'clamp(15rem, 12rem + 12vw, 20rem)',
  scaled,
  ends = [],
  legend = true,
  ownDates = false,
  write,
  instead,
}: {
  /** One to four. The first is the subject. */
  series: readonly NamedLine[]
  unit: InstrumentUnit
  ariaLabel: string
  /** The large figure: `level` for what the title names today, `return` for a price, `none` when the block writes it above. */
  headline: Headline
  /** One line alone writes its name before the figure: for a second chart under another. Two or more always do. */
  named?: boolean
  /** Today's difference between two lines, read before both: for a chart that is about it. */
  gap?: HeadlineGap
  /** Every value is a change by itself, and has its sign. */
  signed?: boolean
  /** What the large figure counts, where its unit does not say: "per 1,000 residents". */
  counts?: string
  /** Shortest first. With fewer than two there is no control. */
  ranges?: readonly SeriesRange[]
  /** A range's key; the longest by default. */
  defaultRange?: string
  /** The range shown, when the page holds it; with `onRangeChange`. */
  range?: string
  onRangeChange?: (key: string) => void
  area?: SeriesArea
  spans?: readonly SeriesSpan[]
  /** At most about eight. */
  marks?: readonly SeriesMark[]
  /** The last date that happened; what follows is somebody's forecast, named in the legend. */
  expectedFrom?: { date: InstrumentDate; label: string }
  /** The date read, when two charts share it; with `onCursor`. */
  cursor?: InstrumentDate | null
  onCursor?: (date: InstrumentDate | null) => void
  /** The first and the last date of two charts that stand together, for the one whose own line begins later or ends sooner. */
  dates?: { from: InstrumentDate; to: InstrumentDate }
  /** Stretches with no value: the line stops, the stretch is marked and its reason written, or many are counted together. One that names a series stops only that line. */
  gaps?: readonly SeriesGap[]
  /** One line across at an official level, named in the legend ("2% target"). */
  reference?: { value: number; label: string }
  sides?: readonly [above: string, below: string]
  /** A soft stretch behind the lines, named in the legend: "Middle half since 1960". */
  band?: { low: number; high: number; label: string }
  /** Lowest and highest value the scale must hold, so that two charts beside each other share one. */
  domain?: readonly [low: number, high: number]
  /** `floor` shades under a single line, `zero` between it and zero (a difference). One line shades by default. */
  fill?: 'floor' | 'zero' | 'none'
  /** Least height of the plot; it grows with its panel. */
  height?: string
  /** The gridlines as the caller sets and writes them, on the left. The scale runs from the first to the last. */
  scaled?: readonly { at: number; word: string }[]
  ends?: readonly SeriesEnd[]
  /** False for a caller that names the lines itself. */
  legend?: boolean
  /** Each line is read only on its own dates, and never by its last value before. */
  ownDates?: boolean
  /** How a value is written when it is read, in place of `unit`. */
  write?: (value: number) => string
  /** What stands in the place of the drawing, in its room, while the points of its lines are on their way or did not come. The head needs the newest ones alone. */
  instead?: ReactNode
}) {
  const lookOf = (line: number) => series[line].look ?? LINES[line]
  const [ownRange, setRangeKey] = useState(defaultRange ?? ranges.at(-1)?.key ?? '')
  const rangeKey = givenRange ?? ownRange
  const range = ranges.find((item) => item.key === rangeKey) ?? ranges.at(-1)
  const [ownStop, setOwnStop] = useState<number | null>(null)
  const clipId = useId()
  const [readingSize, setReadingSize] = useState({ width: 150, height: 64 })
  const plotRef = useRef<HTMLDivElement>(null)
  const shading = fill ?? (series.length === 1 && !area ? 'floor' : 'none')

  const { lines, stops, from, to, recounts, shownGaps, shownSpans, areaBand } = useMemo(() => {
    const shown = series.map((item) => range?.series?.find((own) => own.key === item.key) ?? item)
    const end = dates ? timeOf(dates.to) : lastTime(shown)
    const first = dates?.from ?? shown.flatMap((item) => item.points[0]?.date ?? []).sort((one, two) => timeOf(one) - timeOf(two))[0] ?? ''
    const opens = range && !(timeOf(range.from) < timeOf(first)) ? range.from : first, start = timeOf(opens)
    // A figure in force was set before the range: its line opens on it.
    const drawn = shown.map((item) => (item.draw === 'steps' ? heldFrom(timed(item.points, -Infinity), opens, gapsOf(gaps, item.key), recountsOf(item)) : timed(item.points, start)))
    const visible = gaps.filter((gap) => timeOf(gap.to) >= start && timeOf(gap.from) <= end)
    // Each line has its own, and those before its first point here change nothing of what is drawn.
    const recounts = shown.map((item, line) => recountsOf(item, drawn[line]).filter(({ time }) => time <= end))
    return { lines: drawn, stops: stopsOf(drawn, visible, start, recounts.flatMap((own, line) => own.map((one) => ({ ...one, series: shown[line].key })))), from: start, to: end, recounts, shownGaps: visible,
      shownSpans: spans.filter((span) => timeOf(span.to) >= start && timeOf(span.from) <= end),
      areaBand: area && 'points' in area ? area.points.filter((point) => timeOf(point.date) >= start) : null }
  }, [series, gaps, range, spans, area, dates])

  const stopIndex = cursor === undefined ? ownStop : cursor === null || stops.length === 0 ? null : nearestStop(stops, timeOf(cursor))
  const setStopIndex = useCallback((index: number | null) => {
    setOwnStop(index)
    onCursor?.(index === null ? null : stops[index]?.date ?? null)
  }, [onCursor, stops])
  const shownMarks = marks.filter((mark) => timeOf(mark.date) >= from && timeOf(mark.date) <= to)

  const chooseRange = (key: string) => {
    setRangeKey(key)
    onRangeChange?.(key)
    setStopIndex(null)
  }

  // The reading's own size decides where it fits, measured before paint.
  const measureReading = useCallback((element: HTMLDivElement | null) => {
    if (!element) return
    const { offsetWidth: width, offsetHeight: tall } = element
    setReadingSize((current) => (current.width === width && current.height === tall ? current : { width, height: tall }))
  }, [])

  // A tap's reading stays until a press elsewhere.
  const reading = stopIndex !== null
  useEffect(() => {
    if (!reading) return
    const dismiss = (event: globalThis.PointerEvent) => {
      if (!plotRef.current?.contains(event.target as Node)) setStopIndex(null)
    }
    document.addEventListener('pointerdown', dismiss)
    return () => document.removeEventListener('pointerdown', dismiss)
  }, [reading, setStopIndex])

  const last = stops.length - 1
  // A line that ended with its way of counting still rests on its last figure.
  const rest = stops.reduce((found, { gap }, at) => (gap?.reason === RECOUNTED_ALONE ? found : at), last)
  const onKeyDown = (event: KeyboardEvent) => {
    const at = stopIndex ?? rest
    const long = Math.max(1, Math.round(stops.length / 20))
    const next = {
      ArrowLeft: at - 1, ArrowDown: at - 1, ArrowRight: at + 1, ArrowUp: at + 1,
      PageDown: at - long, PageUp: at + long, Home: 0, End: last,
    }[event.key]
    if (event.key === 'Escape') setStopIndex(null)
    if (next === undefined) return
    event.preventDefault()
    // The first press shows the latest date; the next ones move from it.
    setStopIndex(stopIndex === null && event.key.startsWith('Arrow') ? rest : Math.max(0, Math.min(last, next)))
  }

  /** The gap of a stop where no line has a value: one that names no series, or a single line's own. */
  const sharedGap = (index: number) => {
    const gap = stops[index]?.gap
    return gap && (gap.series === undefined || series.length === 1) ? gap : null
  }
  const ownerOf = (key: string | undefined) => (key === undefined || series.length < 2 ? undefined : series.find((item) => item.key === key)?.label)
  /** The lines with too many missing stretches to mark, each with its count. */
  const counted = new Map([...new Set(shownGaps.map((gap) => gap.series))].flatMap((key) => {
    const said = manyGaps(shownGaps.filter((gap) => gap.series === key), lines[Math.max(0, series.findIndex((item) => item.key === key))] ?? [], from, to)
    return said ? [[key, said] as const] : []
  }))
  const markedGaps = shownGaps.filter((gap) => !counted.has(gap.series))
  /** "Lisbon, 2020, 2022": those of one line for one reason. A day has a comma of its own. */
  const gapLabel = (gaps: readonly SeriesGap[]) => {
    const [gap] = gaps, names = gaps.map(gapName), dates = names.join(names.some((name) => name.includes(',')) ? '; ' : ', ')
    const owner = ownerOf(gap.series)
    return owner ? `${owner}, ${dates}` : dates
  }
  const reasons = [...new Set(markedGaps.map(({ series: key, reason }) => JSON.stringify([key, reason])))].map((of) => markedGaps.filter(({ series: key, reason }) => JSON.stringify([key, reason]) === of))

  /** What each line says at a stop: its value, or why it has none. A value from another date carries that date. */
  const rowsAt = (index: number) => {
    const stop = stops[index]
    if (!stop || sharedGap(index)) return []
    return series.flatMap((item, line) => {
      const gap = gapAt(gapsOf(shownGaps, item.key), stop.time)
      const steps = item.draw === 'steps', point = gap ? null : readAt(lines[line], stop.time, steps, gapsOf(shownGaps, item.key), recounts[line])
      const recounted = !gap && !point && recountedAt(lines[line], recounts[line], stop.time) !== null
      if ((!gap && !point && !recounted) || (ownDates && point?.date !== stop.date)) return []
      return [{
        key: item.key, label: item.label, line, point,
        value: point && write ? write(point.value) : point ? (point.to === undefined ? (signed ? formatSignedInstrumentValue : formatInstrumentValue)(point.value, item.unit ?? unit) : formatInstrumentRange(point.value, point.to, item.unit ?? unit)) : gap ? gap.reason : RECOUNTED_ALONE,
        recounted: point !== null && recounts[line].some(({ time }) => time === stop.time),
        // A figure in force is of that very day, until the last one it is known on.
        otherDate: !point || point.date === stop.date || (steps && stop.time <= (lines[line].at(-1)?.time ?? 0)) ? null : formatInstrumentDate(point.date),
      }]
    })
  }
  /** The low and high of the shaded range on a date, when it has its own. */
  const bandAt = (index: number) => {
    const stop = stops[index]
    if (!areaBand || !stop) return null
    const point = areaBand.reduce<(typeof areaBand)[number] | null>((found, item) => (timeOf(item.date) <= stop.time ? item : found), null), exact = area && 'points' in area && area.exact
    if (point && exact && timeOf(point.date) !== stop.time) return null
    return point ? `${formatInstrumentValue(point.low, unit)} to ${formatInstrumentValue(point.high, unit)}` : null
  }
  /** What happened nearest a stop, within `reach` of it. */
  const markAt = (index: number, reach: number) => {
    const time = stops[index]?.time ?? 0
    const near = shownMarks.map((mark) => ({ mark, away: Math.abs(timeOf(mark.date) - time) })).sort((a, b) => a.away - b.away)[0]
    return near && near.away <= reach ? near.mark : null
  }
  const dateAt = (index: number) => {
    const stop = stops[index]
    const gap = sharedGap(index)
    return !stop ? '' : gap ? gapName(gap) : formatInstrumentDate(stop.date)
  }
  const spoken = (index: number) => {
    const gap = sharedGap(index)
    const values = rowsAt(index).map((row) => `${series.length > 1 ? `${row.label} ` : ''}${row.value}${row.otherDate ? ` (${row.otherDate})` : ''}${row.recounted ? `, ${RECOUNTED}` : ''}`).join(', ')
    const mark = markAt(index, (to - from) * 0.012)
    return `${dateAt(index)}: ${gap ? gap.reason : values}${bandAt(index) ? `, ${area!.label} ${bandAt(index)}` : ''}${mark ? `. ${mark.label}` : ''}`
  }

  // Worked out before the drawing is measured, so that charts drawn together can share their label width.
  const scale = (() => {
    const values = lines.flatMap((points) => points.map((point) => point.value))
    if (values.length === 0) return null
    if (scaled?.length) return { floor: scaled[0].at, ceiling: scaled[scaled.length - 1].at, log: false, ticks: scaled.map((tick) => tick.at), labels: scaled.map((tick) => tick.word), crossesZero: false }
    if (reference) values.push(reference.value)
    if (band) values.push(band.low, band.high)
    if (domain) values.push(...domain)
    if (areaBand) values.push(...areaBand.flatMap((point) => [point.low, point.high]))
    if (shading === 'zero') values.push(0)
    // Not Math.min(...values): a daily history since the sixties is too many arguments.
    const min = values.reduce((low, value) => Math.min(low, value), Infinity)
    const max = values.reduce((high, value) => Math.max(high, value), -Infinity)
    const log = range?.log === true && min > 0
    const spread = max - min || Math.max(1, Math.abs(min) * 0.03)
    const floor = log ? min / (max / min) ** 0.08 : min - spread * 0.08
    const ceiling = log ? max * (max / min) ** 0.08 : max + spread * 0.08
    const crossesZero = floor < 0 && ceiling > 0
    // Zero is written when the scale crosses it, in place of a gridline beside it.
    const ticks = (log ? logTicks(floor, ceiling) : twoGridValues(floor, ceiling)).filter((tick) => !crossesZero || Math.abs(tick) > (ceiling - floor) * 0.12)
    if (crossesZero) ticks.push(0)
    const labels = ticks.map((tick) => formatAxisValue(tick, unit))
    return { floor, ceiling, log, ticks, labels, crossesZero }
  })()
  const letters = useSharedLabels(scale ? Math.max(...scale.labels.map((label) => label.length)) : 0)

  const head = headlineOf({ headline, series, range, unit, expectedFrom: expectedFrom?.date, on: gapToday?.on, signed })
  // A line is named once: on its row in the head, or in the legend when it has none.
  const unnamed = series.length === 1
    ? (reference || band || area || shownSpans.length > 0 || expectedFrom ? [0] : [])
    : series.flatMap((item, index) => (head?.rows.some((row) => row.key === item.key) ? [] : [index]))

  return (
    <div className={styles.root} data-series-chart="">
      {head || ranges.length > 1 ? (
        <div className={styles.head}>
          <ChartHeadline view={head} named={named || series.length > 1} gap={gapToday} counts={counts} />
          {ranges.length > 1 ? <SegmentedControl
            options={ranges.map((item) => item.key)}
            value={range?.key ?? ''}
            onChange={chooseRange}
            ariaLabel="Range"
            analyticsId="instrument_chart_range"
            className={styles.ranges}
          /> : null}
        </div>
      ) : null}

      {legend && (unnamed.length > 0 || reference || band || area || shownSpans.length > 0 || expectedFrom) ? (
        <ul className={styles.legend} aria-label="Lines">
          {area ? <li><i className={styles.swatch} data-line="area" data-own={'points' in area ? 'true' : undefined} aria-hidden="true" />{area.label}</li> : null}
          {area?.crossed ? <li><i className={styles.swatch} data-line="crossed" aria-hidden="true" />{area.crossed}</li> : null}
          {shownSpans.filter((span, index) => shownSpans.findIndex((other) => other.label === span.label) === index).map((span) => <li key={span.label}><i className={styles.swatch} data-line="span" data-look={span.look} aria-hidden="true" />{span.label}</li>)}
          {unnamed.map((index) => (
            <li key={series[index].key}><i className={styles.swatch} data-line={lookOf(index)} data-draw={series[index].draw} aria-hidden="true" />{series[index].label}</li>
          ))}
          {reference ? <li><i className={styles.swatch} data-line="reference" aria-hidden="true" />{reference.label}</li> : null}
          {band ? <li><i className={styles.bandSwatch} aria-hidden="true" />{band.label}</li> : null}
          {expectedFrom ? <li><i className={styles.swatch} data-line="expected" aria-hidden="true" />{expectedFrom.label}</li> : null}
        </ul>
      ) : null}

      {sides ? <p className={styles.side}><span aria-hidden="true">↑ </span>{sides[0]}</p> : null}
      {/* The sentence takes its lines from the drawing: a chart that comes late is as tall with it as without. */}
      <div className={styles.frame} style={{ minHeight: `calc(${height} * var(--plot-scale, 1))` }}>
      {instead ? <div className={styles.instead}>{instead}</div> : <div
        ref={plotRef}
        className={styles.plot}
        role="slider"
        tabIndex={0}
        aria-label={ariaLabel}
        aria-valuemin={0}
        aria-valuemax={Math.max(0, last)}
        aria-valuenow={stopIndex ?? Math.max(0, rest)}
        aria-valuetext={spoken(stopIndex ?? rest)}
        onKeyDown={onKeyDown}
        onBlur={() => setStopIndex(null)}
        data-swipe-ignore=""
      >
        <ChartContainer className={styles.container} loadingText="">
          {({ width, height: tall }) => {
            const compact = width <= 519
            if (!scale) return null
            const { floor, ceiling, log, ticks, labels, crossesZero } = scale
            const right = letters * (compact ? 7.9 : 7.3) + 12
            const words = ends.flatMap((end) => [end.word, ...(end.miss?.words ?? [])].map((word) => word?.length ?? 0))
            const beside = Math.max(0, ...words) ? Math.max(...words) * (compact ? 7.9 : 7.3) + 16 : 10
            const box = scaled
              ? { left: right - 2, top: 10, width: Math.max(1, width - right + 2 - beside), height: Math.max(1, tall - 34) }
              : { left: 4, top: 10, width: Math.max(1, width - 4 - right), height: Math.max(1, tall - 34) }
            const xOf = (time: number) => box.left + (to > from ? (time - from) / (to - from) : 0.5) * box.width
            const yOf = (value: number) => box.top + (1 - (log ? Math.log(value / floor) / Math.log(ceiling / floor) : (value - floor) / (ceiling - floor))) * box.height
            const baseline = shading === 'zero' || crossesZero ? yOf(0) : box.top + box.height
            const cut = expectedFrom ? timeOf(expectedFrom.date) : Infinity
            const paths = lines.map((points, line) => runsOf(points, gapsOf(shownGaps, series[line].key), recounts[line], series[line].draw === 'steps').map((run, runIndex) => {
              const lead = series[line].joins === undefined ? undefined : lines[series.findIndex((item) => item.key === series[line].joins)]?.at(-1)
              const many = counted.has(series[line].key) || counted.has(undefined)
              const stepped = series[line].draw === 'steps'
              const kept = thin(run, (time) => Math.round(xOf(time)))
              const place = (some: typeof kept) => pathOf(some.map((point) => ({ x: xOf(point.time), y: yOf(point.value) })), stepped)
              const drawing = place(kept)
              const known = kept.filter((point) => point.time <= cut)
              const wide = Math.abs(xOf(kept[kept.length - 1].time) - xOf(kept[0].time)), tall = Math.max(...kept.map(({ value }) => yOf(value))) - Math.min(...kept.map(({ value }) => yOf(value)))
              const short = kept.length === 1 || (many && Math.max(wide, tall) < 6)
              return {
                // A line of one date has no length: it is drawn as a mark, and so is the start of a piece no longer than the mark, among many.
                alone: short && !(lead && runIndex === 0) && known.length === kept.length ? { x: xOf(kept[0].time), y: yOf(kept[0].value) } : null,
                line: place(lead && runIndex === 0 ? [lead, ...known] : known),
                expected: known.length < kept.length ? place(kept.slice(Math.max(0, known.length - 1))) : null,
                area: `${drawing}L${xOf(kept.at(-1)!.time).toFixed(1)} ${baseline.toFixed(1)}L${xOf(kept[0].time).toFixed(1)} ${baseline.toFixed(1)}Z`,
              }
            }))
            // The outline of what stands between two lines, out along one and back along the other.
            const outline = (() => {
              if (!area) return null
              const place = (points: readonly { time: number; value: number }[]) => points.map((point) => `${xOf(point.time).toFixed(1)} ${yOf(point.value).toFixed(1)}`)
              const edge = (key: string) => thin(lines[series.findIndex((item) => item.key === key)] ?? [], (time) => Math.round(xOf(time)))
              const upper = areaBand ? areaBand.map((point) => ({ time: timeOf(point.date), value: point.high })) : 'between' in area ? edge(area.between[0]) : []
              const lower = areaBand ? areaBand.map((point) => ({ time: timeOf(point.date), value: point.low })) : 'between' in area ? edge(area.between[1]) : []
              if (upper.length < 2 || lower.length < 2) return null
              if (areaBand && 'points' in area && area.exact) {
                const pieces = bandRuns(areaBand, lines[0], gapsOf(shownGaps, series[0].key)).map((run) => `M${place(run.map(({ time, high }) => ({ time, value: high }))).join('L')}L${place(run.map(({ time, low }) => ({ time, value: low })).reverse()).join('L')}Z`)
                return pieces.length ? { all: pieces.join(''), underUpper: '', underLower: '' } : null
              }
              // The whole plot under a line: each half of a crossing pair is cut to it.
              const under = (points: typeof upper) => `M${place(points).join('L')}V${box.top + box.height}H${xOf(points[0].time).toFixed(1)}Z`
              return { all: `M${place(upper).join('L')}L${place([...lower].reverse()).join('L')}Z`, underUpper: under(upper), underLower: under(lower) }
            })()
            const spots = shownMarks.flatMap((mark, index) => {
              const point = readAt(lines[0], timeOf(mark.date), series[0].draw === 'steps', gapsOf(shownGaps, series[0].key), recounts[0])
              return point ? [{ mark, number: index + 1, x: xOf(timeOf(mark.date)), y: yOf(point.value) }] : []
            })
            // Names stand on three lines at the top; one without room keeps its dot, and its reading names it.
            const nameAt = (spot: (typeof spots)[number], y: number) => {
              const wide = spot.mark.label.length * 6.3 + 6
              const left = spot.x + 6 + wide <= box.left + box.width ? spot.x + 6 : spot.x - 6 - wide
              return { ...spot, y0: spot.y, y: box.top + y, atRight: left > spot.x, left, right: left + wide, top: box.top + y - 11, bottom: box.top + y + 4 }
            }
            const names: ReturnType<typeof nameAt>[] = []
            if (!compact) {
              // The three lines in turn; a name whose own line is taken tries the other two.
              const dots = spots.map((spot) => ({ left: spot.x - 1, right: spot.x + 1, top: spot.y - 6, bottom: spot.y + 6 }))
              for (const pass of [0, 1, 2]) for (const [line, y] of [14, 30, 46].entries()) spots.forEach((spot, index) => {
                if ((index + pass) % 3 !== line || names.some((name) => name.mark.key === spot.mark.key)) return
                const name = nameAt(spot, y)
                if (keepClear([...names, name], dots).length > names.length) names.push(name)
              })
            }

            const xTicks = timeTicks(from, to, compact ? Math.max(2, Math.min(4, Math.floor(box.width / 72))) : Math.max(2, Math.min(8, Math.floor(box.width / 96))), stops.every(({ date }) => date.length === 4))
            const xLabels = placeXLabels(
              xTicks.map((tick, index) => ({ index, label: tick.label })),
              xTicks.map((tick) => ({ date: String(tick.time), x: xOf(tick.time) })),
              box.left,
              box.width,
            )
            const stop = stopIndex === null ? null : stops[stopIndex] ?? null
            const rows = stopIndex === null ? [] : rowsAt(stopIndex)
            const marked = rows.flatMap((row) => (row.point ? [{ ...row, y: yOf(row.point.value) }] : []))
            const at = stop ? { x: xOf(stop.time), y: marked[0] ? marked[0].y : box.top + box.height / 2 } : null
            const place = at ? placeReading(at, readingSize, { width, height: tall }, null) : null
            const read = (event: PointerEvent<SVGRectElement>) => {
              const rect = event.currentTarget.getBoundingClientRect()
              const share = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width))
              // Only where no line has a value is it the blank that is read: another line has its own there.
              setStopIndex(stopAt(stops, shownGaps.filter(({ series: key }) => key === undefined || series.length === 1), from, from + share * (to - from)))
            }
            const readMark = stopIndex === null ? null : markAt(stopIndex, ((to - from) / box.width) * 9)
            const key = `${range?.key}:${stops.length}`
            // The words of an end stand beside the plot; the ends of a miss keep their line over and under its value.
            const endWords = apartBy(ends.flatMap(({ key: id, value, word, miss, date }) => {
              const y = yOf(value), room = miss ? Math.max(14, y - yOf(miss.high)) : 0
              return [...(word ? [{ id, y, word, main: date !== undefined }] : []), ...(miss ? [{ id: `${id}-low`, y: y + room, word: miss.words[0], main: false }, { id: `${id}-high`, y: y - room, word: miss.words[1], main: false }] : [])]
            }), 14)
            const endMarks = ends.length ? (
              <g data-series-ends="">
                {ends.map((end) => {
                  const y = yOf(end.value)
                  if (end.date === undefined) return <line key={end.key} x1={box.left} x2={box.left + box.width} y1={y} y2={y} className={end.look === 'reference' ? styles.reference : styles.across} data-line={end.look} />
                  const x = xOf(timeOf(end.date))
                  return (
                    <g key={end.key}>
                      {end.miss ? <path d={`M${x - 4} ${yOf(end.miss.high)}h8M${x} ${yOf(end.miss.high)}V${yOf(end.miss.low)}M${x - 4} ${yOf(end.miss.low)}h8`} className={styles.miss} data-line={end.look} /> : null}
                      <circle cx={x} cy={y} r={end.look === 'measure' ? 6 : 4.5} className={styles.dot} data-line={end.look} />
                    </g>
                  )
                })}
                {endWords.map(({ id, y, word, main }) => <text key={id} x={box.left + box.width + 12} y={y + 4} className={temporal.axisValue} data-end-word={main ? 'main' : ''}>{word}</text>)}
              </g>
            ) : null
            return (
              <div className={styles.canvas} data-chart-variant={compact ? 'compact' : 'wide'}>
                <svg width={width} height={tall} className={styles.svg} aria-hidden="true">
                  {ticks.map((tick, index) => (
                    <g key={tick}>
                      <line x1={box.left} x2={box.left + box.width} y1={yOf(tick)} y2={yOf(tick)} className={tick === 0 ? styles.zero : temporal.gridLine} />
                      <text x={scaled ? box.left - 8 : width - 2} y={yOf(tick) + 4} textAnchor="end" className={temporal.axisValue}>{labels[index]}</text>
                    </g>
                  ))}
                  {band ? <rect x={box.left} y={yOf(band.high)} width={box.width} height={Math.max(1, yOf(band.low) - yOf(band.high))} className={styles.band} /> : null}
                  {markedGaps.map((gap) => {
                    // As wide as the stretch, and never too thin to see in a history of decades.
                    const left = xOf(Math.max(from, timeOf(gap.from))), end = xOf(Math.min(to, timeOf(gap.until ?? gap.to)))
                    const wide = Math.max(6, end - left)
                    return <rect key={`${gap.series}:${gap.from}`} x={(left + end - wide) / 2} y={box.top} width={wide} height={box.height} rx={2} className={styles.gap} data-series-gap={gap.from} />
                  })}
                  {shownSpans.map((span) => {
                    // A quarter stands at its first day: its band reaches half a quarter to each side, so that one alone has its width.
                    const half = QUARTER.test(span.from) ? HALF_QUARTER : 0, left = xOf(Math.max(from, timeOf(span.from) - half)), end = xOf(Math.min(to, timeOf(span.to) + half))
                    return <rect key={span.from} x={left} y={box.top} width={Math.max(2, end - left)} height={box.height} className={styles.span} data-look={span.look} />
                  })}
                  {expectedFrom && cut < to ? <rect x={xOf(cut)} y={box.top} width={box.left + box.width - xOf(cut)} height={box.height} className={styles.ahead} /> : null}
                  {outline && area?.crossed ? (
                    <>
                      <clipPath id={`${clipId}-a`}><path d={outline.underUpper} /></clipPath>
                      <clipPath id={`${clipId}-b`}><path d={outline.underLower} /></clipPath>
                      <path d={outline.all} className={styles.between} clipPath={`url(#${clipId}-a)`} />
                      <path d={outline.all} className={styles.crossed} clipPath={`url(#${clipId}-b)`} />
                    </>
                  ) : outline ? <path d={outline.all} className={styles.between} data-own={areaBand ? 'true' : undefined} /> : null}
                  {shading === 'none' ? null : paths[0].map((run, index) => (
                    <path key={`area-${key}-${index}`} d={run.area} className={styles.area} />
                  ))}
                  <RecountMarks at={recounts.flat().map(({ time }) => xOf(time))} top={box.top} bottom={box.top + box.height} />
                  {reference ? <line x1={box.left} x2={box.left + box.width} y1={yOf(reference.value)} y2={yOf(reference.value)} className={styles.reference} /> : null}
                  {/* The subject is drawn last, over the others. */}
                  {paths.map((runs, line) => ({ runs, line })).reverse().map(({ runs, line }) => series[line].draw === 'dots' ? lines[line].map((point) => lookOf(line) === 'dashed' ? (
                    <rect key={`${key}-${line}-${point.date}`} x={xOf(point.time) - 3.5} y={yOf(point.value) - 3.5} width={7} height={7} transform={`rotate(45 ${xOf(point.time)} ${yOf(point.value)})`} className={styles.spot} data-line="dashed" />
                  ) : (
                    <circle key={`${key}-${line}-${point.date}`} cx={xOf(point.time)} cy={yOf(point.value)} r={compact ? 3 : 4} className={styles.spot} data-line={lookOf(line)} />
                  )) : runs.map((run, index) => (
                    <g key={`${key}-${line}-${index}`}>
                      <path d={run.line} className={styles.line} data-line={lookOf(line)} pathLength={line === 0 ? 1 : undefined} />
                      {run.alone ? <circle cx={run.alone.x} cy={run.alone.y} r={3} className={styles.spot} data-line={lookOf(line)} data-alone="" /> : null}
                      {run.expected ? <path d={run.expected} className={styles.expected} data-line={lookOf(line)} /> : null}
                    </g>
                  )))}
                  {endMarks}
                  {names.map((name) => (
                    <g key={name.mark.key}>
                      <line x1={name.x} x2={name.x} y1={name.y - 9} y2={name.y0 - 7} className={styles.markStem} />
                      <text x={name.atRight ? name.left : name.right} y={name.y} textAnchor={name.atRight ? 'start' : 'end'} className={styles.markName}>{name.mark.label}</text>
                    </g>
                  ))}
                  {spots.map((spot) => (compact ? (
                    <g key={spot.mark.key}>
                      <circle cx={spot.x} cy={spot.y} r="8" className={styles.mark} />
                      <text x={spot.x} y={spot.y + 3.5} textAnchor="middle" className={styles.markNumber}>{spot.number}</text>
                    </g>
                  ) : <circle key={spot.mark.key} cx={spot.x} cy={spot.y} r="4" className={styles.mark} />))}
                  {xLabels.map(({ key: id, x, label }) => (
                    <text key={id} x={x} y={tall - 4} textAnchor="middle" className={temporal.axisLabel}>{label}</text>
                  ))}
                  {at ? <line x1={at.x} x2={at.x} y1={box.top} y2={box.top + box.height} className={styles.crosshair} /> : null}
                  {at ? marked.map((row) => (
                    <circle key={row.key} cx={at.x} cy={row.y} r="4.5" className={styles.dot} data-line={lookOf(row.line)} />
                  )) : null}
                  <rect
                    x={box.left}
                    y={box.top}
                    width={box.width}
                    height={box.height}
                    fill="transparent"
                    onPointerDown={read}
                    onPointerMove={read}
                    onPointerLeave={(event) => { if (event.pointerType === 'mouse') setStopIndex(null) }}
                  />
                </svg>
                {stop && place ? (
                  <div ref={measureReading} className={styles.reading} style={place} aria-hidden="true" data-series-reading="">
                    <p className={styles.readingDate}>{dateAt(stopIndex!)}</p>
                    {sharedGap(stopIndex!) ? <p className={styles.readingGap}>{sharedGap(stopIndex!)!.reason}</p> : null}
                    {rows.map((row) => (
                      <p key={row.key} className={styles.readingRow}>
                        {series.length > 1 ? <span><i className={styles.swatch} data-line={lookOf(row.line)} data-draw={series[row.line].draw} />{row.label}</span> : null}
                        <strong>{row.value}</strong>
                        {row.otherDate ? <small>{row.otherDate}</small> : null}
                        {row.recounted ? <small>{RECOUNTED_ALONE}</small> : null}
                      </p>
                    ))}
                    {bandAt(stopIndex!) ? <p className={styles.readingRow}><span>{area!.label}</span><strong>{bandAt(stopIndex!)}</strong></p> : null}
                    {readMark ? <p className={styles.readingMark}><strong>{readMark.label}</strong>{readMark.text ? <span>{readMark.text}</span> : null}</p> : null}
                  </div>
                ) : null}
              </div>
            )
          }}
        </ChartContainer>
      </div>}
      <RecountNotes lines={series.map(({ key, label }, line) => ({ key, of: series.length > 1 ? label : undefined, from: recounts[line].map(({ date }) => date) }))} />
      </div>
      {sides ? <p className={styles.side}><span aria-hidden="true">↓ </span>{sides[1]}</p> : null}

      {shownMarks.length > 0 ? (
        <ol className={styles.marks} aria-label="Marked dates">
          {shownMarks.map((mark) => <li key={mark.key}><span>{mark.label}</span> <time dateTime={mark.date}>{formatInstrumentDate(mark.date.slice(0, 7))}</time></li>)}
        </ol>
      ) : null}

      {shownGaps.length > 0 ? (
        <ul className={styles.gaps} aria-label="Missing dates">
          {reasons.map((gaps) => (
            <li key={`${gaps[0].series}:${gaps[0].from}`}><i className={styles.gapSwatch} aria-hidden="true" />{gapLabel(gaps)}: {gaps[0].reason.toLowerCase()}</li>
          ))}
          {[...counted].map(([key, said]) => <li key={key ?? ''} data-gaps-counted="">{ownerOf(key) ? `${ownerOf(key)}: ${said}` : said}</li>)}
        </ul>
      ) : null}
    </div>
  )
}
