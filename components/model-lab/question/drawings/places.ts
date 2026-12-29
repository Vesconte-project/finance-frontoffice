import { drawn, written } from '../../../../lib/model-lab/question/numbers'
import type { Drawing, RowIs, Unit } from '../../../../lib/model-lab/question/types'

/** Where a drawing puts what the server sent. Nothing here is written as a number of the answer. */
type Forecast = Extract<Drawing, { kind: 'forecast' }>

/** Round values that hold all of `values`, at most `most` steps. A scale whose lowest value is near zero begins at zero. */
export function scaleFor(values: readonly number[], most: number): readonly number[] {
  let low = Infinity, high = -Infinity
  for (const value of values) { low = Math.min(low, value); high = Math.max(high, value) }
  if (low > high) return [0, 1]
  if (low > 0 && low < high * 0.4) low = 0
  if (high < 0 && high > low * 0.4) high = 0
  if (low === high) { low -= Math.abs(low) * 0.1 || 1; high += Math.abs(high) * 0.1 || 1 }
  const size = 10 ** Math.floor(Math.log10((high - low) / most))
  const step = [1, 2, 2.5, 5, 10, 20].map((n) => n * size).find((n) => Math.ceil(high / n - 1e-9) - Math.floor(low / n + 1e-9) <= most) ?? high - low
  const first = Math.floor(low / step + 1e-9), last = Math.ceil(high / step - 1e-9)
  return Array.from({ length: last - first + 1 }, (_, index) => Math.round((first + index) * step * 1e9) / 1e9)
}

/** The words of a scale: as many places as its steps need, and the unit on the highest alone. */
export function scaleWords(ticks: readonly number[], unit: Unit | null, signed = false): readonly { at: number; word: string }[] {
  const places = [0, 1, 2, 3, 4].find((n) => ticks.every((tick) => Math.abs(tick * 10 ** n - Math.round(tick * 10 ** n)) < 1e-6)) ?? 4
  const withUnit = unit === 'percent' || (unit !== null && /^[A-Z]{3}$/.test(unit))
  return ticks.map((at, index) => ({ at, word: (withUnit && index === ticks.length - 1 ? written : drawn)(at, unit, { places, signed }) }))
}

const DAY = 86_400_000
const time = (day: string) => Date.parse(`${day}T00:00:00Z`)
const dayOf = (at: number) => new Date(at).toISOString().slice(0, 10)
const monthOf = (day: string) => Number(day.slice(0, 4)) * 12 + Number(day.slice(5, 7)) - 1

/** So many months on. The last day of a month goes to the last day of a month. */
function monthsOn(day: string, months: number): string {
  const month = monthOf(day) + months, last = (of: number) => new Date(Date.UTC(Math.floor(of / 12), (of % 12) + 1, 0)).getUTCDate()
  const own = Number(day.slice(8)), date = own === last(monthOf(day)) ? last(month) : Math.min(own, last(month))
  return dayOf(Date.UTC(Math.floor(month / 12), month % 12, date))
}

/**
 * The day that each answer spoke of. The server sends the day it was said and what came, not the day of what came:
 * that is the day on which the level is what came, the same number of rows later for every answer. An answer that
 * still waits stands as far from its day as the others.
 */
export function spokenOf({ said, level, now, apart_from: apart }: Forecast, rowIs: RowIs): (on: string) => string {
  const days = level?.day ?? [], place = new Map(days.map((day, index) => [day, index]))
  const known = said.on.flatMap((on, index) => { const came = said.came[index], from = place.get(on); return came === null || from === undefined ? [] : [{ on, from, came }] })
  const same = (one: number, other: number) => Math.abs(one - other) <= 1e-6 * Math.max(1, Math.abs(other))
  const rows = known.length ? Array.from({ length: 400 }, (_, index) => index + 1).find((ahead) => known.every(({ from, came }) => level!.value[from + ahead] !== undefined && same(level!.value[from + ahead], came))) : undefined
  const last = known.at(-1), newest = said.on.at(-1)
  const pair = rows !== undefined && last ? [last.on, days[last.from + rows]] : now && !apart && newest ? [newest, now.until] : null
  if (!pair) return (on) => on
  const byMonth = rowIs === 'month' || rowIs === 'quarter' || rowIs === 'year'
  const later = byMonth ? (on: string) => monthsOn(on, monthOf(pair[1]) - monthOf(pair[0])) : (on: string) => dayOf(time(on) + time(pair[1]) - time(pair[0]))
  // A month can end on a Friday: the level's own day is taken when it is a few days away at most.
  return (on) => {
    const day = later(on), from = place.get(on), own = rows === undefined || from === undefined ? undefined : days[from + rows]
    return own !== undefined && Math.abs(time(own) - time(day)) <= 4 * DAY ? own : day
  }
}

export const yearsBetween = (first: string, last: string): number => Math.max(1, Math.round((time(last) - time(first)) / DAY / 365.25))
export const yearsBefore = (day: string, years: number): string => dayOf(Date.UTC(Number(day.slice(0, 4)) - years, Number(day.slice(5, 7)) - 1, Number(day.slice(8))))

const middle = (values: readonly number[]): number => { const sorted = [...values].sort((a, b) => a - b), half = sorted.length >> 1; return sorted.length % 2 ? sorted[half] : (sorted[half - 1] + sorted[half]) / 2 }
/** The line through the dots: the middle one of the slopes between every two of them, through the middle of both. */
export function lineThrough(a: readonly number[], b: readonly number[]): { slope: number; start: number } | null {
  const step = Math.ceil(a.length / 600), at = a.map((_, index) => index).filter((index) => index % step === 0), slopes: number[] = []
  for (let one = 0; one < at.length; one += 1) for (let two = one + 1; two < at.length; two += 1) if (a[at[one]] !== a[at[two]]) slopes.push((b[at[one]] - b[at[two]]) / (a[at[one]] - a[at[two]]))
  if (!slopes.length) return null
  const slope = middle(slopes)
  return { slope, start: middle(b) - slope * middle(a) }
}
