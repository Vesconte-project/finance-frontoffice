import { gauss, rng, series } from './random'

/**
 * One synthetic year of "market" every fixture is drawn against: 252 sessions over
 * the 365 days that end yesterday (UTC), so the series ends on the day the
 * evidence is dated (`asOf`); the benchmark is a seeded random walk.
 */

export const N = 252
export const BENCH: readonly number[] = series(29, 0.0004, 0.0085, N)

const DAY = 86_400_000
const TODAY = new Date()
const START = Date.UTC(TODAY.getUTCFullYear(), TODAY.getUTCMonth(), TODAY.getUTCDate()) - 366 * DAY
export const DATES: readonly string[] = Array.from({ length: N }, (_, i) =>
  new Date(START + Math.round((i * 365) / 251) * DAY).toISOString().slice(0, 10)
)

/** An ISO time `days` before today (UTC), so the fixtures always read as recent. */
export function daysAgoIso(days: number, hour = 9): string {
  const d = new Date()
  d.setUTCHours(hour, 0, 0, 0)
  return new Date(d.getTime() - days * DAY).toISOString()
}

export const SNAPSHOT = { id: `snap-${DATES[N - 1]}`, hash: 'c4e90b17a2f6' } as const

export type Stats = Readonly<{ ret: number; dd: number; sharpe: number }>

export function stats(values: readonly number[]): Stats {
  const rets: number[] = []
  let peak = values[0]
  let dd = 0
  for (let i = 1; i < values.length; i++) {
    rets.push(values[i] / values[i - 1] - 1)
    peak = Math.max(peak, values[i])
    dd = Math.min(dd, values[i] / peak - 1)
  }
  const mean = rets.reduce((a, b) => a + b, 0) / rets.length
  const sd = Math.sqrt(rets.reduce((a, b) => a + (b - mean) * (b - mean), 0) / rets.length)
  return { ret: values[values.length - 1] - 1, dd, sharpe: sd ? (mean / sd) * Math.sqrt(252) : 0 }
}

export const BENCH_STATS = stats(BENCH)

/** A path that ends exactly `points` percentage points away from the benchmark. */
export function shaped(seed: number, points: number, amplitude = 1): number[] {
  const r = rng(seed)
  const w = [0]
  for (let i = 1; i < N; i++) w.push(w[i - 1] + gauss(r) * 0.0045)
  const end = w[N - 1]
  return BENCH.map((b, k) =>
    Math.max(0.2, b + (points / 100) * (k / (N - 1)) + (w[k] - (end * k) / (N - 1)) * amplitude)
  )
}

/** Keeps a long series small enough to send in a list. */
export function downsample(values: readonly number[], target = 60): number[] {
  if (values.length <= target) return [...values]
  const out: number[] = []
  for (let i = 0; i < target; i++) out.push(values[Math.round((i * (values.length - 1)) / (target - 1))])
  return out
}
