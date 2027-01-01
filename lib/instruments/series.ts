import { formatDayMonth, formatMonthTick, formatYearTick, parseDate } from '../format-date'
import { listed } from './format'
import { RECOUNTED_ALONE } from './recounted'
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
    const time = timeOf(point.at ?? point.date)
    return time >= from && time <= to && Number.isFinite(point.value) ? [{ time, date: point.date, value: point.value, ...(point.to === undefined ? null : { to: point.to }) }] : []
  })
}

/** The gaps that stop one line: its own, and those that name no series. */
export function gapsOf(gaps: readonly SeriesGap[], key: string): SeriesGap[] {
  return gaps.filter((gap) => gap.series === undefined || gap.series === key)
}

/** The stretches of a line whose every date has a low and a high of its own: one ends before a date without, and before a gap. One date alone is no stretch. */
export function bandRuns(band: readonly { date: InstrumentDate; low: number; high: number }[], points: readonly TimedPoint[], gaps: readonly SeriesGap[]): { time: number; low: number; high: number }[][] {
  const places = new Map(points.map(({ time }, index) => [time, index])), runs: { time: number; low: number; high: number }[][] = []
  for (const { date, low, high } of band) {
    const time = timeOf(date), last = runs.at(-1)?.at(-1), place = places.get(time)
    if (place === undefined) continue
    if (last && places.get(last.time) === place - 1 && !gaps.some((gap) => timeOf(gap.from) > last.time && timeOf(gap.from) < time)) runs.at(-1)!.push({ time, low, high })
    else runs.push([{ time, low, high }])
  }
  return runs.filter((run) => run.length > 1)
}

/** The months a period has: a day has none. */
const monthsIn = (date: InstrumentDate) => (date.length === 4 ? 12 : date.includes('Q') ? 3 : date.includes('S') ? 6 : date.length === 7 ? 1 : 0)

/** The gap a date falls in. A month, a quarter and a year are missing to their last day. */
export function gapAt(gaps: readonly SeriesGap[], time: number): SeriesGap | null {
  return gaps.find((gap) => {
    const end = new Date(timeOf(gap.to)), months = monthsIn(gap.to)
    const last = months ? Date.UTC(end.getUTCFullYear(), end.getUTCMonth() + months, 0) : end.getTime()
    return time >= timeOf(gap.from) && time <= last
  }) ?? null
}

/** A period by its place among all of its length: of months, or of days. A week starts on Monday, and has its day whichever that is: a report a day late for a holiday is of its week. */
const placeOf = (time: number, months: number, days: number) => { const day = new Date(time); return months ? Math.floor((day.getUTCFullYear() * 12 + day.getUTCMonth()) / months) : Math.floor((time / DAY_MS + 3) / days) }
const PERIODS: Readonly<Record<number, string>> = { 1: 'months', 3: 'quarters', 6: 'halves', 12: 'years' }
/** Whether a line of days has one a week: most of its steps are of a week, give or take a holiday. */
function isWeekly(points: readonly TimedPoint[]): boolean {
  const steps = points.slice(1).map(({ time }, index) => (time - points[index].time) / DAY_MS)
  return steps.filter((step) => step >= 6 && step <= 8).length > steps.length / 2
}

/** The most stretches without a figure that a line has marked and named. The names of four take two or three lines on a phone; more are a row of boxes over the line, and a list that nobody reads. */
export const NAMED_GAPS = 4
/**
 * What is said of a line with more missing stretches than that, in place of a box and a name for each: "77 of 121 months
 * not published", from its first period drawn to its last. Null for a line with fewer. Periods missing one after the other
 * are one stretch. Of days only the stretches are counted, as nobody publishes on all of them; of a line with one day a week, the weeks.
 */
export function manyGaps(gaps: readonly SeriesGap[], points: readonly TimedPoint[], from: number, to: number): string | null {
  if (gaps.length <= NAMED_GAPS) return null
  const months = monthsIn(gaps[0].from), weekly = !months && isWeekly(points), of = (time: number) => placeOf(time, months, weekly ? 7 : 1), missing: [first: number, last: number][] = []
  for (const [first, last] of gaps.map((gap) => [of(Math.max(from, timeOf(gap.from))), of(Math.min(to, timeOf(gap.to)))]).sort(([one], [two]) => one - two)) {
    const before = missing.at(-1)
    if (before && first <= before[1] + 1) before[1] = Math.max(before[1], last)
    else missing.push([first, last])
  }
  if (missing.length <= NAMED_GAPS) return null
  const reasons = [...new Set(gaps.map(({ reason }) => `${reason[0].toLowerCase()}${reason.slice(1)}`))]
  const why = reasons.length > 1 ? ` without a figure: ${listed(reasons, 'or')}` : reasons[0] === 'not published' ? ' not published' : `: ${reasons[0]}`
  if (!months && !weekly) return `${missing.length} stretches of days${why}`
  const ends = points.map(({ time }) => of(time)), first = Math.min(...ends, missing[0][0]), last = Math.max(...ends, missing[missing.length - 1][1])
  return `${missing.reduce((sum, [start, end]) => sum + end - start + 1, 0)} of ${last - first + 1} ${weekly ? 'weeks' : PERIODS[months]}${why}`
}

/** The first period of another way of counting (`recounted.ts`), where it stands on the axis of its line. */
export type Recount = { time: number; date: InstrumentDate; /** The key of its line, where there are others. */ series?: string }

/** Those of a line that has something drawn before them: `drawn`, or all its points. */
export function recountsOf({ points, breaks = [] }: Pick<InstrumentSeries, 'points' | 'breaks'>, drawn?: readonly TimedPoint[]): Recount[] {
  const from = drawn ? drawn[0]?.time ?? Infinity : timeOf(points[0]?.at ?? points[0]?.date ?? '')
  return breaks.map((date) => ({ date, time: timeOf(points.find((point) => point.date === date)?.at ?? date) })).filter(({ time }) => time > from)
}
/** The first days at an exchange rate of another source (`rate-sources.ts`), by the same rule: they are marked, and the line goes on over them. */
export const rateBreaksIn = ({ points, rateBreaks }: Pick<InstrumentSeries, 'points' | 'rateBreaks'>, drawn?: readonly TimedPoint[]): Recount[] => recountsOf({ points, breaks: rateBreaks }, drawn)
/** The one that stands between two times: what was so at the first of them is not known to be so at the other. */
const crossed = (recounts: readonly Recount[], from: number, to: number) => recounts.some(({ time }) => time > from && time <= to)
/** The one since which a line has no figure yet at a time: a rate over 12 months has none until both its ends are counted alike. */
export function recountedAt(points: readonly TimedPoint[], recounts: readonly Recount[], time: number): Recount | null {
  const last = recounts.filter((one) => one.time <= time).at(-1)
  return last && !points.some((point) => point.time >= last.time && point.time <= time) ? last : null
}

/** The points as unbroken runs: a gap ends one and starts the next, and so does a new way of counting. */
export function runsOf(points: readonly TimedPoint[], gaps: readonly SeriesGap[], recounts: readonly Recount[] = [], steps = false): TimedPoint[][] {
  const holes = gaps.map((gap) => timeOf(gap.from)), breaks = [...holes, ...recounts.map(({ time }) => time)]
  const runs: TimedPoint[][] = []
  points.forEach((point, index) => {
    const previous = points[index - 1], crossed = previous ? breaks.filter((at) => at > previous.time && at <= point.time) : []
    // A figure in force is drawn to the day before another way of counting begins: there is no hole before it.
    const eve = Math.min(...crossed) - DAY_MS
    if (steps && crossed.length > 0 && eve > previous.time && !holes.includes(eve + DAY_MS)) runs.at(-1)!.push({ ...previous, time: eve })
    if (!previous || crossed.length > 0) runs.push([])
    runs.at(-1)!.push(point)
  })
  return runs
}

/**
 * One spacing for the whole line. Old days are often held by the week and late ones by the day:
 * drawn together, the end looks restless when nothing changed but the spacing. The spacing most
 * of the time is held at sets the line's; its last day and its two extremes always stay, and so do
 * the times in `marked`, whose value is read. Each way of counting is a line of its own.
 */
export function evened(points: readonly TimedPoint[], recounts: readonly Recount[] = [], marked: readonly number[] = []): readonly TimedPoint[] {
  if (recounts.length) return runsOf(points, [], recounts).flatMap((run) => evened(run, [], marked))
  if (points.length < 3) return points
  const gaps = points.slice(1).map((point, index) => point.time - points[index].time).sort((a, b) => a - b), whole = points[points.length - 1].time - points[0].time
  let held = 0
  const usual = gaps.find((gap) => (held += gap) >= whole / 2) ?? gaps[gaps.length - 1]
  if (gaps[0] > usual * 0.5) return points
  let low = 0, high = 0
  points.forEach((point, index) => { if (point.value < points[low].value) low = index; if (point.value > points[high].value) high = index })
  const kept: TimedPoint[] = []
  points.forEach((point, index) => {
    const since = kept.length ? point.time - kept[kept.length - 1].time : Infinity
    if (since >= usual * 0.9 || index === low || index === high || index === points.length - 1 || marked.includes(point.time)) kept.push(point)
  })
  return kept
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

/** A new way of counting whose first period has no figure is a stop too, which says why. */
export function stopsOf(series: readonly (readonly TimedPoint[])[], gaps: readonly SeriesGap[], from: number, recounts: readonly Recount[] = []): SeriesStop[] {
  const byTime = new Map<number, SeriesStop>()
  for (const points of series) for (const { time, date } of points) if (!byTime.has(time)) byTime.set(time, { time, date, gap: null })
  for (const gap of gaps) {
    // One that began before what is drawn is stopped on where the drawing begins. Two series can miss different dates: the stop is still a date to one of them.
    const start = Math.max(from, timeOf(gap.from))
    if (gapAt([gap], start) && !byTime.has(start)) byTime.set(start, { time: start, date: gap.from, gap })
  }
  for (const { time, date, series: line } of recounts) if (time >= from && !byTime.has(time)) byTime.set(time, { time, date, gap: { from: date, to: date, reason: RECOUNTED_ALONE, ...(line ? { series: line } : {}) } })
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

/** The stop that a place on the axis reads: anywhere in a blank stretch is that stretch, however near a value is. */
export function stopAt(stops: readonly SeriesStop[], gaps: readonly SeriesGap[], from: number, time: number): number {
  const gap = gapAt(gaps, time)
  return nearestStop(stops, gap ? Math.max(from, timeOf(gap.from)) : time)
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

/** Where the drawn line passes on a day, as `on` writes its values: its own point, or the stretch between the two beside it. Null before it, after it and where it is broken: no day is given the value of another. */
export function heightAt(runs: readonly (readonly TimedPoint[])[], time: number, on: (value: number) => number = (value) => value): number | null {
  const run = runs.find((points) => points[0].time <= time && points[points.length - 1].time >= time)
  if (!run) return null
  const next = run.findIndex((point) => point.time >= time), after = run[next], before = run[next - 1]
  return after.time === time ? on(after.value) : on(before.value) + ((time - before.time) / (after.time - before.time)) * (on(after.value) - on(before.value))
}

/** What a line says on a date. A figure in force (`steps`) holds until the next one, however long that is, but never past a gap, and no line says anything past a new way of counting; after its last point it is as old as any other, so a chart that draws it further gives the points it draws (`heldTo`). */
export function readAt(points: readonly TimedPoint[], time: number, steps: boolean, gaps: readonly SeriesGap[] = [], recounts: readonly Recount[] = []): TimedPoint | null {
  const held = !steps || points.length === 0 || time > points[points.length - 1].time ? valueAt(points, time) : points.reduce<TimedPoint | null>((found, point) => (point.time <= time ? point : found), null)
  if (held && crossed(recounts, held.time, time)) return null
  return steps && held && gaps.some((gap) => timeOf(gap.from) > held.time && timeOf(gap.from) <= time) ? null : held
}

/** A figure in force over a range: it opens on the one already in force that day, which can be years older. One whose last day is before the range has nothing in it. */
export function heldFrom(points: readonly TimedPoint[], from: InstrumentDate, gaps: readonly SeriesGap[] = [], recounts: readonly Recount[] = []): TimedPoint[] {
  const start = timeOf(from), inside = points.filter((point) => point.time >= start), before = readAt(points, start, true, gaps, recounts)
  return inside.length && before && before.time < start ? [{ time: start, date: from, value: before.value }, ...inside] : inside
}

/** A figure that holds until the next list or decision, as far as the last day of a chart, or up to what nobody published or what is counted in another way. Its line and its reading are both of these points. */
export function heldTo(points: readonly TimedPoint[], to: number, gaps: readonly SeriesGap[] = [], recounts: readonly Recount[] = []): readonly TimedPoint[] {
  const last = points.at(-1), end = last ? Math.min(to, ...[...gaps.map((gap) => timeOf(gap.from)), ...recounts.map(({ time }) => time)].map((time) => time - DAY_MS).filter((time) => time >= last.time)) : to
  return last && last.time < end ? [...points, { ...last, time: end }] : points
}

/** Past this many days a figure in force is read by the month. */
const BY_DAY = 200
/** The dates a figure in force can be read on: each day, or each month and every change. It has a value on all of them but its gaps. */
export function heldStops(points: readonly TimedPoint[], gaps: readonly SeriesGap[], recounts: readonly Recount[] = []): SeriesStop[] {
  const from = points[0].time, to = points[points.length - 1].time, daily = (to - from) / DAY_MS <= BY_DAY, stops = new Map(stopsOf([points], gaps, from, recounts).map((stop) => [stop.time, stop]))
  const start = new Date(from), next = (step: number) => (daily ? from + step * DAY_MS : Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + step, 1))
  for (let step = 1, time = next(step); time < to; step += 1, time = next(step)) if (!stops.has(time) && !gapAt(gaps, time) && !recountedAt(points, recounts, time)) stops.set(time, { time, date: new Date(time).toISOString().slice(0, 10), gap: null })
  return [...stops.values()].sort((a, b) => a.time - b.time)
}

const YEAR_STEPS = [1, 2, 5, 10, 20, 50]
const MONTH_STEPS = [1, 2, 3, 6]

/** `years`: every figure is of a year, and a short line then has the years alone, never the months between two. */
export function timeTicks(from: number, to: number, limit: number, years = false): { time: number; label: string }[] {
  const start = new Date(from), end = new Date(to)
  const days = (to - from) / DAY_MS
  if (days > 700) {
    const first = start.getUTCFullYear() + 1, last = end.getUTCFullYear()
    const step = YEAR_STEPS.find((years) => Math.floor((last - first) / years) + 1 <= limit) ?? 100
    const ticks = []
    for (let year = Math.ceil(first / step) * step; year <= last; year += step) ticks.push(Date.UTC(year, 0, 1))
    return ticks.map((time) => ({ time, label: formatYearTick(time) ?? '' }))
  }
  if (years) return Array.from({ length: end.getUTCFullYear() - start.getUTCFullYear() + 1 }, (_, at) => Date.UTC(start.getUTCFullYear() + at, 0, 1)).filter((time) => time >= from && time <= to).map((time) => ({ time, label: formatYearTick(time) ?? '' }))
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

/** Round numbers of a power of ten, from few to many. A scale takes the first list that gives it three. */
const LOG_UNITS = [[1], [1, 3], [1, 2, 5], [1, 1.5, 2, 3, 5, 7], [1, 1.2, 1.4, 1.6, 1.8, 2, 2.5, 3, 3.5, 4, 4.5, 5, 6, 7, 8, 9]]

/**
 * Round values on a scale of equal changes, clear of both edges: three at least, one of them in
 * the lower half, and never more than `limit`. Every chart with such a scale takes its labels here.
 */
export function logTicks(floor: number, ceiling: number, limit = 4): number[] {
  const span = Math.log(ceiling / floor)
  const placeOf = (value: number) => Math.log(value / floor) / span
  const found = LOG_UNITS.map((units) => units.flatMap((unit) => Array.from({ length: 24 }, (_, power) => Number((unit * 10 ** (power - 8)).toPrecision(2)))).filter((value) => placeOf(value) > 0.06 && placeOf(value) < 0.94).sort((a, b) => a - b))
    .find((ticks) => ticks.length >= 3 && placeOf(ticks[0]) < 0.5)
  // Values that barely move: three even steps, as round as their distance allows.
  if (!found) return [0.2, 0.5, 0.8].map((place) => Number((floor * Math.exp(span * place)).toPrecision(3)))
  if (found.length <= limit) return found
  const steps = Array.from({ length: limit }, (_, index) => 0.12 + (index / (limit - 1)) * 0.76)
  return [...new Set(steps.map((step) => found.reduce((best, value) => (Math.abs(placeOf(value) - step) < Math.abs(placeOf(best) - step) ? value : best))))]
}

/** The last date any of the series has. A line can end because it is counted in another way since. */
export function lastTime(series: readonly InstrumentSeries[]): number {
  return Math.max(...series.flatMap((one) => [timeOf(one.points.at(-1)?.at ?? one.points.at(-1)?.date ?? ''), ...recountsOf(one).map(({ time }) => time)]).filter(Number.isFinite))
}

const MANY_TIMES = 10
/** The highest value drawn is many times the lowest: on an even scale the first years of such a price are one flat line. */
export function manyTimes(lines: readonly (readonly TimedPoint[])[]): boolean {
  let low = Infinity, high = -Infinity
  for (const line of lines) for (const { value } of line) { if (value < low) low = value; if (value > high) high = value }
  return low > 0 && high >= low * MANY_TIMES
}
