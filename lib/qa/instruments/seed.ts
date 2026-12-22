import type { InstrumentChange, SeriesPoint, SeriesRange } from '@/lib/instruments/view'

/**
 * Invented histories for the instrument boards: seeded, so a board draws the same picture
 * on every load, and shaped like the real thing (length, frequency, size of the moves).
 * Only boards import this. The changes worked out here stand in for fields that arrive.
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

const SPANS: Record<string, { months: number; period: string }> = {
  '1M': { months: 1, period: 'in 1 month' },
  '3M': { months: 3, period: 'in 3 months' },
  '1Y': { months: 12, period: 'in 1 year' },
  '5Y': { months: 60, period: 'in 5 years' },
  '10Y': { months: 120, period: 'in 10 years' },
  '20Y': { months: 240, period: 'in 20 years' },
}

function monthsBefore(date: string, months: number): string {
  const [year, month, day] = date.split('-').map(Number)
  if (!day) return isoDay(Date.UTC(year, month - 1 - months, 1)).slice(0, 7)
  const lastOfMonth = new Date(Date.UTC(year, month - months, 0)).getUTCDate()
  return isoDay(Date.UTC(year, month - 1 - months, Math.min(day, lastOfMonth)))
}

/**
 * The ranges of a chart with the change over each, as they would arrive. A percent change
 * is left out when it starts at or below zero, where it means nothing.
 */
export function rangesFor(
  series: readonly { key: string; points: readonly SeriesPoint[] }[],
  keys: readonly ('1M' | '3M' | '1Y' | '5Y' | '10Y' | '20Y' | 'All')[],
  { unit, tone }: Pick<InstrumentChange, 'unit' | 'tone'>,
): SeriesRange[] {
  const first = series.map((item) => item.points[0].date).sort()[0]
  const last = series.map((item) => item.points.at(-1)!.date).sort().at(-1)!
  return keys.map((key) => {
    const span = SPANS[key]
    const from = span ? monthsBefore(last, span.months) : first
    const period = span?.period ?? `since ${first.slice(0, 4)}`
    return {
      key,
      from,
      changes: series.flatMap((item) => {
        const start = item.points.find((point) => point.date >= from)
        const end = item.points.at(-1)
        if (!start || !end || (unit === 'percent' && start.value <= 0)) return []
        const value = unit === 'percent' ? (end.value / start.value - 1) * 100 : end.value - start.value
        return [{ series: item.key, value: Number(value.toFixed(2)), unit, tone, period }]
      }),
    }
  })
}

/** The last `count` values, evenly spaced over the last `span` points, for a small line. */
export function miniOf(points: readonly SeriesPoint[], span: number, count = 40): number[] {
  const tail = points.slice(-span)
  const steps = Math.min(count, tail.length)
  return Array.from({ length: steps }, (_, index) => tail[Math.round((index / Math.max(1, steps - 1)) * (tail.length - 1))].value)
}
