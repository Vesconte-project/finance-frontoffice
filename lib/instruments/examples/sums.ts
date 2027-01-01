import type { InstrumentDate, SeriesPoint } from '../view'

/** The small sums the example pages share: rounding, averages, months. One of each. */

/** Never minus zero: a page would write its sign. */
export const round = (value: number, digits = 2): number => {
  const rounded = Number(value.toFixed(digits))
  return rounded === 0 ? 0 : rounded
}
export const sum = (values: readonly number[]): number => values.reduce((all, value) => all + value, 0)
/** A whole number of things shared out by weight, so that the parts add up to it. */
export function allot(total: number, weights: readonly number[]): number[] {
  const whole = sum(weights), exact = weights.map((weight) => (whole > 0 ? (total * weight) / whole : 0))
  const parts = exact.map(Math.floor)
  const order = exact.map((_, index) => index).sort((a, b) => exact[b] - parts[b] - (exact[a] - parts[a]))
  for (let left = total - sum(parts), next = 0; whole > 0 && left > 0; left -= 1, next += 1) parts[order[next % order.length]] += 1
  return parts
}
export const average = (values: readonly number[]): number => sum(values) / values.length
export const byKey = <K extends string, T>(keys: readonly K[], make: (key: K) => T) => Object.fromEntries(keys.map((key) => [key, make(key)])) as Record<K, T>

/** The month some months after another; before it, with a count below zero. */
export const monthsAfter = (from: string, count: number): string =>
  new Date(Date.UTC(Number(from.slice(0, 4)), Number(from.slice(5, 7)) - 1 + count, 1)).toISOString().slice(0, 7)

/** A series read by its dates. */
export const byDate = (points: readonly SeriesPoint[]) => new Map(points.map((point) => [point.date, point.value]))
/** Where a series is on a date, or first after it. */
export function placeOn(points: readonly SeriesPoint[], date: InstrumentDate): number {
  let from = 0, to = points.length
  while (from < to) { const middle = (from + to) >> 1; if (points[middle].date < date) from = middle + 1; else to = middle }
  return from
}
/** The last value on or before a date. */
export function valueOn(points: readonly SeriesPoint[], date: InstrumentDate): number {
  let found = points[0].value
  for (const point of points) { if (point.date > date) break; found = point.value }
  return found
}
/** The last point of every month, on its own day. */
export const lastDays = (points: readonly SeriesPoint[]): SeriesPoint[] => points.filter((point, index) => points[index + 1]?.date.slice(0, 7) !== point.date.slice(0, 7))
/** The last value of every month, dated by the month. */
export const monthEnds = (points: readonly SeriesPoint[]): SeriesPoint[] => lastDays(points).map((point) => ({ date: point.date.slice(0, 7), value: point.value }))
