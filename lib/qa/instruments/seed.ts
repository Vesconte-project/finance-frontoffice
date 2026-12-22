import type { SeriesPoint } from '../../instruments/view'

/**
 * Invented histories for the instrument boards: seeded, so a board draws the same picture
 * on every load, and shaped like the real thing (length, frequency, size of the moves).
 * Only boards import this. What follows from a series (changes, ranges) is in derive.ts.
 */

/** The last day of every daily fixture. */
export const LAST_DAY = '2026-12-18'
/** The last month of every monthly fixture. */
export const LAST_MONTH = '2026-11'

const DAY_MS = 86_400_000
const isoDay = (time: number) => new Date(time).toISOString().slice(0, 10)

export function seeded(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state)
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296
  }
}

const bell = (random: () => number) => (random() + random() + random() + random() - 2) * Math.sqrt(3)

type Shape = {
  seed: number
  /** Levels to pass through, by date: the outline the noise is laid on. */
  through: readonly (readonly [date: string, value: number])[]
  /** Size of the noise around the outline: a share of the value, or units with `absolute`. */
  noise: number
  absolute?: boolean
  decimals?: number
  /** How long a wander lasts, 0 to 1: near 1 for days, lower for months. */
  memory?: number
}

/** The outline at each time, joined by smooth steps, with noise that wanders and returns. */
function shaped(times: readonly number[], { seed, through, noise, absolute = false, decimals = 2, memory = 0.985 }: Shape, dateOf: (time: number) => string): SeriesPoint[] {
  const random = seeded(seed)
  const anchors = through.map(([date, value]) => [Date.parse(date.length === 7 ? `${date}-01` : date), value] as const)
  let wander = 0
  let at = 0
  return times.map((time) => {
    while (at < anchors.length - 2 && time > anchors[at + 1][0]) at += 1
    const [start, from] = anchors[at], [end, to] = anchors[Math.min(at + 1, anchors.length - 1)]
    const share = Math.min(1, Math.max(0, (time - start) / (end - start || 1)))
    const level = from + (to - from) * share * share * (3 - 2 * share)
    wander = wander * memory + bell(random) * Math.sqrt(1 - memory * memory)
    return { date: dateOf(time), value: Number((level + wander * noise * (absolute ? 1 : level)).toFixed(decimals)) }
  })
}

/** Weekdays from `from` to `to`. */
export function dailySeries(from: string, shape: Shape, to: string = LAST_DAY): SeriesPoint[] {
  const times: number[] = []
  for (let time = Date.parse(from); time <= Date.parse(to); time += DAY_MS) {
    const weekday = new Date(time).getUTCDay()
    if (weekday !== 0 && weekday !== 6) times.push(time)
  }
  return shaped(times, shape, isoDay)
}

/** One value a week, on the weekday of `from`. */
export function weeklySeries(from: string, shape: Shape, to: string = LAST_DAY): SeriesPoint[] {
  const times: number[] = []
  for (let time = Date.parse(from); time <= Date.parse(to); time += 7 * DAY_MS) times.push(time)
  return shaped(times, shape, isoDay)
}

/** One value a month, dated `2026-11`. `skip` leaves months out, for a gap. */
export function monthlySeries(from: string, shape: Shape, { to = LAST_MONTH, skip = [] }: { to?: string; skip?: readonly string[] } = {}): SeriesPoint[] {
  const times: number[] = []
  const [year, month] = from.split('-').map(Number)
  for (let step = 0; ; step += 1) {
    const time = Date.UTC(year, month - 1 + step, 1)
    if (isoDay(time).slice(0, 7) > to) break
    times.push(time)
  }
  return shaped(times, { memory: 0.8, ...shape }, (time) => isoDay(time).slice(0, 7)).filter((point) => !skip.includes(point.date))
}

/**
 * A price's payouts, four a year, and what one share grew into with them reinvested: one
 * price behind both lines, so they part only by what was paid. `yearly` is in percent.
 */
export function withPayouts(price: readonly SeriesPoint[], yearly: number): { payouts: SeriesPoint[]; reinvested: SeriesPoint[] } {
  const payouts: SeriesPoint[] = []
  let shares = 1
  const reinvested = price.map(({ date, value }, index) => {
    // The first day traded from the 15th of March, June, September and December.
    const due = Number(date.slice(5, 7)) % 3 === 0 && date.slice(8) >= '15'
    if (due && index > 0 && price[index - 1].date < `${date.slice(0, 8)}15`) {
      const paid = Number((value * (yearly / 400)).toFixed(3))
      payouts.push({ date, value: paid })
      shares *= 1 + paid / value
    }
    return { date, value: Number((value * shares).toFixed(4)) }
  })
  return { payouts, reinvested }
}
