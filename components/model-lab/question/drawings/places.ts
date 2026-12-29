import { drawn, written } from '../../../../lib/model-lab/question/numbers'
import type { Unit } from '../../../../lib/model-lab/question/types'

/** Where a drawing puts what the server sent. Nothing here is written as a number of the answer. */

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

export const yearsBetween = (first: string, last: string): number => Math.max(1, Math.round((time(last) - time(first)) / DAY / 365.25))
export const yearsBefore = (day: string, years: number): string => dayOf(Date.UTC(Number(day.slice(0, 4)) - years, Number(day.slice(5, 7)) - 1, Number(day.slice(8))))

