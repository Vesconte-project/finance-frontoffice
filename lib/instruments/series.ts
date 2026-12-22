import { formatDayMonth, formatMonthTick, formatYearTick, parseDate } from '../format-date'
import type { InstrumentDate, InstrumentSeries, SeriesGap, SeriesPoint } from './view'

/** The geometry a long series is drawn from: time positions, gaps, thinning and ticks. */

const DAY_MS = 86_400_000

export type TimedPoint = { time: number; date: InstrumentDate; value: number; to?: number }

/** A place the reader can stop on: a date with a value, or a stretch without one. */
export type SeriesStop = { time: number; date: InstrumentDate; gap: SeriesGap | null }

export function timeOf(date: InstrumentDate): number {
  return parseDate(date)?.getTime() ?? Number.NaN
}

export function timed(points: readonly SeriesPoint[], from: number, to = Infinity): TimedPoint[] {
  return points.flatMap((point) => {
    const time = timeOf(point.date)
    return time >= from && time <= to && Number.isFinite(point.value) ? [{ time, date: point.date, value: point.value, ...(point.to === undefined ? null : { to: point.to }) }] : []
  })
}

/** The gaps that stop one line: its own, and those that name no series. */
export function gapsOf(gaps: readonly SeriesGap[], key: string): SeriesGap[] {
  return gaps.filter((gap) => gap.series === undefined || gap.series === key)
}

/** The gap a date falls in. A month is missing to its last day. */
export function gapAt(gaps: readonly SeriesGap[], time: number): SeriesGap | null {
  return gaps.find((gap) => {
    const end = new Date(timeOf(gap.to))
    const last = gap.to.length === 7 ? Date.UTC(end.getUTCFullYear(), end.getUTCMonth() + 1, 0) : end.getTime()
    return time >= timeOf(gap.from) && time <= last
  }) ?? null
}

/** The points as unbroken runs: a gap ends one and starts the next. */
export function runsOf(points: readonly TimedPoint[], gaps: readonly SeriesGap[]): TimedPoint[][] {
  const breaks = gaps.map((gap) => timeOf(gap.from))
  const runs: TimedPoint[][] = []
  points.forEach((point, index) => {
    const previous = points[index - 1]
    if (!previous || breaks.some((at) => at > previous.time && at <= point.time)) runs.push([])
    runs.at(-1)!.push(point)
  })
  return runs
}

/**
 * Four points at most for each column of pixels: the first, the lowest, the highest and
 * the last. A single day far from the rest (oil below zero) is never thinned away.
 */
export function thin(points: readonly TimedPoint[], columnOf: (time: number) => number): TimedPoint[] {
  const kept: TimedPoint[] = []
  let start = 0
  while (start < points.length) {
    const column = columnOf(points[start].time)
    let end = start, low = start, high = start
    while (end + 1 < points.length && columnOf(points[end + 1].time) === column) {
      end += 1
      if (points[end].value < points[low].value) low = end
      if (points[end].value > points[high].value) high = end
    }
    for (const index of [...new Set([start, low, high, end])].sort((a, b) => a - b)) kept.push(points[index])
    start = end + 1
  }
  return kept
}

export function stopsOf(series: readonly (readonly TimedPoint[])[], gaps: readonly SeriesGap[], from: number): SeriesStop[] {
  const byTime = new Map<number, SeriesStop>()
  for (const points of series) for (const { time, date } of points) if (!byTime.has(time)) byTime.set(time, { time, date, gap: null })
  for (const gap of gaps) {
    const start = timeOf(gap.from)
    // Two series can miss different dates: the stop is still a date to one of them.
    if (start >= from && !byTime.has(start)) byTime.set(start, { time: start, date: gap.from, gap })
  }
  return [...byTime.values()].sort((a, b) => a.time - b.time)
}

export function nearestStop(stops: readonly SeriesStop[], time: number): number {
  let low = 0, high = stops.length - 1
  while (low < high) {
    const middle = (low + high) >> 1
    if (stops[middle].time < time) low = middle + 1
    else high = middle
  }
  return low > 0 && time - stops[low - 1].time < stops[low].time - time ? low - 1 : low
}

/** What a series says on a date: its latest value by then, or nothing before it starts. */
export function valueAt(points: readonly TimedPoint[], time: number): TimedPoint | null {
  let low = 0, high = points.length
  while (low < high) {
    const middle = (low + high) >> 1
    if (points[middle].time <= time) low = middle + 1
    else high = middle
  }
  const point = points[low - 1]
  // Older than a quarter and a bit, it no longer speaks for that date.
  return point && time - point.time <= 100 * DAY_MS ? point : null
}

const YEAR_STEPS = [1, 2, 5, 10, 20, 50]
const MONTH_STEPS = [1, 2, 3, 6]

export function timeTicks(from: number, to: number, limit: number): { time: number; label: string }[] {
  const start = new Date(from), end = new Date(to)
  const days = (to - from) / DAY_MS
  if (days > 700) {
    const first = start.getUTCFullYear() + 1, last = end.getUTCFullYear()
    const step = YEAR_STEPS.find((years) => Math.floor((last - first) / years) + 1 <= limit) ?? 100
    const ticks = []
    for (let year = Math.ceil(first / step) * step; year <= last; year += step) ticks.push(Date.UTC(year, 0, 1))
    return ticks.map((time) => ({ time, label: formatYearTick(time) ?? '' }))
  }
  if (days > 45) {
    const months = (end.getUTCFullYear() - start.getUTCFullYear()) * 12 + end.getUTCMonth() - start.getUTCMonth()
    const step = MONTH_STEPS.find((count) => months / count <= limit) ?? 12
    const ticks = []
    for (let month = 1; month <= months; month += 1) {
      const time = Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + month, 1)
      if (new Date(time).getUTCMonth() % step === 0) ticks.push(time)
    }
    return ticks.map((time) => ({ time, label: (new Date(time).getUTCMonth() === 0 ? formatYearTick(time) : formatMonthTick(time)) ?? '' }))
  }
  const count = Math.max(2, Math.min(limit, 5))
  return Array.from({ length: count }, (_, index) => {
    const time = from + Math.round(((to - from) / DAY_MS) * (index / (count - 1))) * DAY_MS
    return { time, label: formatDayMonth(time) ?? '' }
  })
}

/** Round values on a scale of equal changes, two or three of them, clear of both edges. */
export function logTicks(floor: number, ceiling: number): number[] {
  const span = Math.log(ceiling / floor)
  const inside = (value: number) => Math.log(value / floor) > span * 0.08 && Math.log(ceiling / value) > span * 0.08
  const found = [1, 2, 5].flatMap((unit) => Array.from({ length: 16 }, (_, power) => unit * 10 ** (power - 4))).filter(inside).sort((a, b) => a - b)
  if (found.length < 2) {
    const step = span / 3
    return [floor * Math.exp(step), floor * Math.exp(step * 2)].map((value) => Number(value.toPrecision(2)))
  }
  return found.length < 4 ? found : [found[0], found[Math.floor((found.length - 1) / 2)], found[found.length - 1]]
}

/** The last date any of the series has. */
export function lastTime(series: readonly InstrumentSeries[]): number {
  return Math.max(...series.map((item) => timeOf(item.points.at(-1)?.date ?? '')).filter(Number.isFinite))
}
