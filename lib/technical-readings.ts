import { shortHistoryStart } from './listing-lifecycle'
import type { MarketResolution, OhlcPoint } from './ohlc-data'

export type TechnicalTimeframe = '1D' | '1W' | '1M'

const DAY = 86_400_000

type Bar = {
  date: string
  high: number
  low: number
  close: number
  volume: number | null
}

export type AverageReading = {
  period: number
  simple: number | null
  /** Left out where the timeframe never has the bars for it: see `LONGEST_DAILY_EXPONENTIAL`. */
  exponential?: number | null
}

/** Values only, each over the timeframe's own periods; null when the bars cannot give it. */
export type TechnicalReadings = {
  close: number | null
  averages: AverageReading[]
  volumeWeighted20: number | null
  hull9: number | null
  /** Halfway between the highest high and the lowest low of 26 periods. */
  middle26: number | null
  /** On a scale of 0 to 100. */
  rsi14: number | null
  stochastic14: number | null
  stochasticRsi14: number | null
  adx14: number | null
  /** No fixed scale: in the price's currency, and the channel index in its own units. */
  change10: number | null
  macd: number | null
  macdAverage9: number | null
  cci20: number | null
}

/** The averages read beside the price: 50 and 200 days, 20 and 40 weeks, 10 and 20 months among them. */
export const AVERAGE_PERIODS: Record<TechnicalTimeframe, readonly number[]> = {
  '1D': [10, 20, 30, 50, 100, 150, 200],
  '1W': [10, 20, 30, 40, 50, 100, 200],
  '1M': [10, 20, 30, 50, 100],
}

/** Daily bars reach back one year at most, for every company: too short for an exponential average of 150 or 200 days. */
export const LONGEST_DAILY_EXPONENTIAL = 100

type Served = { rows: OhlcPoint[]; resolution: MarketResolution }

/**
 * Whether the last year of prices starts in the middle of a company's history. The complete
 * history says when that starts, give or take the week of its first bar; until it is here, a
 * year that is not full starts with the company.
 */
function startsMidway(year: readonly OhlcPoint[], complete: Served | null): boolean {
  const first = year[0]?.date, start = complete?.rows[0]?.date
  if (!first) return false
  return start ? Date.parse(first) - Date.parse(start) > 7 * DAY : shortHistoryStart(first, year.at(-1)!.date) === null
}

/**
 * The bars a timeframe reads, and whether they start in the middle of the company's history.
 * The complete history (null until it is here) is served as weekly bars, so days come only from
 * daily bars; weeks and months take the daily year at its end, where a weekly bar can run past
 * the end of a month.
 */
export function technicalBars(timeframe: TechnicalTimeframe, complete: Served | null, year: Served): { rows: OhlcPoint[]; midway: boolean } {
  const whole = (rows: OhlcPoint[]) => ({ rows, midway: false })
  if (complete?.resolution === 'daily') return whole(complete.rows)
  if (timeframe === '1D' && year.resolution !== 'daily') return whole([])
  if (timeframe === '1D' || !complete) return { rows: year.rows, midway: startsMidway(year.rows, complete) }
  const from = year.resolution === 'daily' ? year.rows[0]?.date : undefined
  if (!from) return whole(complete.rows)
  const before = complete.rows.filter((row) => row.date < from), edge = before.at(-1)
  if (!edge) return whole(year.rows)
  // The week the daily year starts in arrives twice, whole and by the day: its volume counts once.
  const week = periodKey(edge.date, 'week')
  const twice = year.rows.reduce((sum, row) => sum + (periodKey(row.date, 'week') === week ? row.volume ?? 0 : 0), 0)
  return whole([...before.slice(0, -1), { ...edge, volume: edge.volume === null ? null : Math.max(0, edge.volume - twice) }, ...year.rows])
}

function toBar(p: OhlcPoint): Bar {
  // Quando high/low faltam (histórico pré-2020), usa close como proxy.
  // The close is rounded on its way here and the ends of the day are not: at a low price it can pass them.
  return { date: p.date, high: Math.max(p.high ?? p.close, p.close), low: Math.min(p.low ?? p.close, p.close), close: p.close, volume: p.volume }
}

function periodKey(dateIso: string, grain: 'week' | 'month'): string {
  const d = new Date(`${dateIso}T00:00:00Z`)
  if (grain === 'month') {
    return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`
  }
  // ISO week
  const tmp = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()))
  const day = tmp.getUTCDay() || 7
  tmp.setUTCDate(tmp.getUTCDate() + 4 - day)
  const yearStart = new Date(Date.UTC(tmp.getUTCFullYear(), 0, 1))
  const week = Math.ceil(((tmp.getTime() - yearStart.getTime()) / 86400000 + 1) / 7)
  return `${tmp.getUTCFullYear()}-W${String(week).padStart(2, '0')}`
}

function buildBars(data: OhlcPoint[], timeframe: TechnicalTimeframe): Bar[] {
  const sorted = data.slice().sort((a, b) => a.date.localeCompare(b.date)).map(toBar)
  if (timeframe === '1D') return sorted

  const grain = timeframe === '1W' ? 'week' : 'month'
  const groups = new Map<string, Bar[]>()
  const order: string[] = []
  for (const p of sorted) {
    const key = periodKey(p.date, grain)
    if (!groups.has(key)) {
      groups.set(key, [])
      order.push(key)
    }
    groups.get(key)!.push(p)
  }

  return order.map((key) => {
    const pts = groups.get(key)!
    const vols = pts.map((p) => p.volume).filter((v): v is number => v !== null)
    return {
      date: pts[pts.length - 1].date,
      high: Math.max(...pts.map((p) => p.high)),
      low: Math.min(...pts.map((p) => p.low)),
      close: pts[pts.length - 1].close,
      volume: vols.length > 0 ? vols.reduce((s, v) => s + v, 0) : null,
    }
  })
}

/** One value for each bar; null where the bars up to it cannot give one. */
type Series = (number | null)[]

/** Each reading at every bar. Its last value is the reading of `TechnicalReadings`. */
export type TechnicalHistory = { [Key in Exclude<keyof TechnicalReadings, 'averages'>]: Series } & {
  /** A day, the Monday of a week, or a month (`2026-12`). */
  dates: string[]
  averages: { period: number; simple: Series; exponential?: Series }[]
}

function average(values: readonly number[]): number {
  return values.reduce((sum, value) => sum + value, 0) / values.length
}

/** Reads each bar from the `period` bars that end on it. */
function each(length: number, period: number, read: (from: number, to: number) => number | null): Series {
  return Array.from({ length }, (_, index) => {
    const value = index + 1 < period ? null : read(index + 1 - period, index + 1)
    return value !== null && Number.isFinite(value) ? value : null
  })
}

const sma = (values: readonly number[], period: number): Series => each(values.length, period, (from, to) => average(values.slice(from, to)))

/** Starts from the simple average of the first `period` values. */
function ema(values: readonly number[], period: number): Series {
  const multiplier = 2 / (period + 1)
  let level = average(values.slice(0, period))
  return each(values.length, period, (_, to) => (to === period ? level : (level += (values[to - 1] - level) * multiplier)))
}

/** How much of a value that carries its past along may still come from where the bars happen to start. */
const START_WEIGHT_LIMIT = 0.1

/**
 * The bars such a value needs before its start stops mattering, when each new bar takes a share
 * of `1 / period`. Smoothed twice, what is left of the start falls more slowly.
 */
function settles(period: number, twice = false): number {
  const left = (bars: number) => (1 - 1 / period) ** bars * (twice ? 1 + bars / period : 1)
  let bars = 0
  while (left(bars) > START_WEIGHT_LIMIT) bars += 1
  return bars
}

/** Leaves out the first `bars` values of a series. */
function without(series: Series, bars: number): Series {
  const start = series.findIndex((value) => value !== null)
  return start < 0 ? series : series.map((value, index) => (index < start + bars ? null : value))
}

/** An exponential average takes a share of `2 / (period + 1)`. Null until its start stops mattering. */
const settledEma = (values: readonly number[], period: number): Series => without(ema(values, period), settles((period + 1) / 2))

/** The same, for values that start late: a series keeps its bars. */
function fromFirst(series: Series, read: (values: number[]) => Series): Series {
  const start = series.findIndex((value) => value !== null)
  return start < 0 ? series : [...series.slice(0, start), ...read(series.slice(start) as number[])]
}

function wma(values: readonly number[], period: number): Series {
  return each(values.length, period, (from, to) => values.slice(from, to).reduce((sum, value, index) => sum + value * (index + 1), 0) / ((period * (period + 1)) / 2))
}

function hull(values: readonly number[], period: number): Series {
  const half = wma(values, Math.max(1, Math.floor(period / 2)))
  const doubled = wma(values, period).map((whole, index) => (whole === null ? null : 2 * half[index]! - whole))
  return fromFirst(doubled, (rest) => wma(rest, Math.max(1, Math.round(Math.sqrt(period)))))
}

function rsi(values: readonly number[], period: number): Series {
  let gain = 0, loss = 0
  return values.map((value, index) => {
    if (index === 0) return null
    const move = value - values[index - 1], up = Math.max(move, 0), down = Math.max(-move, 0)
    // The first `period` moves make a plain average; each later one replaces a share of it.
    gain = index <= period ? gain + up / period : (gain * (period - 1) + up) / period
    loss = index <= period ? loss + down / period : (loss * (period - 1) + down) / period
    // A price that never moved has no gains to compare with losses: no value, not an end of the scale.
    return index < period || gain + loss === 0 ? null : (100 * gain) / (gain + loss)
  })
}

/** A spread this small beside its own numbers is what rounding leaves of values that are all the same. */
const isNothing = (spread: number, beside: number) => spread <= Math.abs(beside) * 1e-9

/** Where a value sits between a low and a high, 0 to 100; null for a range of nothing. */
const placeIn = (value: number, among: { lows: readonly number[]; highs: readonly number[] }): number | null => {
  const low = Math.min(...among.lows), high = Math.max(...among.highs)
  return isNothing(high - low, high) ? null : ((value - low) / (high - low)) * 100
}

function cci(typical: readonly number[], period: number): Series {
  return each(typical.length, period, (from, to) => {
    const values = typical.slice(from, to), mean = average(values), spread = average(values.map((value) => Math.abs(value - mean)))
    return isNothing(spread, mean) ? null : (typical[to - 1] - mean) / (0.015 * spread)
  })
}

/** Wilder's average directional index, with his smoothing at each step. */
function adx(bars: readonly Bar[], period: number): Series {
  const smoothed = [0, 0, 0]
  let known = 0, sum = 0, level = 0
  return bars.map((bar, i) => {
    if (i === 0) return null
    const before = bars[i - 1], up = bar.high - before.high, down = before.low - bar.low
    const move = [
      Math.max(bar.high - bar.low, Math.abs(bar.high - before.close), Math.abs(bar.low - before.close)),
      up > down && up > 0 ? up : 0,
      down > up && down > 0 ? down : 0,
    ]
    // The first `period` moves are summed; each later one replaces a share of the sum.
    move.forEach((value, k) => { smoothed[k] += value - (i > period ? smoothed[k] / period : 0) })
    const [range, plus, minus] = smoothed
    // A price that never moved has no direction to read: no value, not an end of the scale.
    if (i < period || range === 0) return null
    // It moved, but as much one way as the other, or inside the day before.
    const spread = plus + minus === 0 ? 0 : (Math.abs(plus - minus) / (plus + minus)) * 100
    known += 1
    if (known <= period) {
      sum += spread
      level = sum / period
      return known < period ? null : level
    }
    level = (level * (period - 1) + spread) / period
    return level
  })
}

function volumeWeighted(bars: readonly Bar[], period: number): Series {
  return each(bars.length, period, (from, to) => {
    let paid = 0, traded = 0
    for (const { close, volume } of bars.slice(from, to)) {
      if (volume === null || !Number.isFinite(volume)) return null // sem volume → não calculável
      paid += close * volume
      traded += volume
    }
    return paid / traded
  })
}

/** The date a bar is written with: its day, its week's Monday or its month. */
function barDate(date: string, timeframe: TechnicalTimeframe): string {
  if (timeframe === '1D') return date
  if (timeframe === '1M') return date.slice(0, 7)
  const day = new Date(`${date}T00:00:00Z`)
  day.setUTCDate(day.getUTCDate() - ((day.getUTCDay() + 6) % 7))
  return day.toISOString().slice(0, 10)
}

/**
 * `midway`: the bars start in the middle of the company's history, so a reading that carries its
 * past along would be shown before it is right. Its first values are left out.
 */
export function technicalHistory(data: OhlcPoint[], timeframe: TechnicalTimeframe, midway = false): TechnicalHistory {
  const bars = buildBars(data, timeframe), count = bars.length
  const closes = bars.map((bar) => bar.close), highs = bars.map((bar) => bar.high), lows = bars.map((bar) => bar.low)
  const dates = bars.map((bar) => barDate(bar.date, timeframe))
  const settled = (series: Series, bars: number) => (midway ? without(series, bars) : series)
  const rsi14 = settled(rsi(closes, 14), settles(14)), fast = ema(closes, 12)
  const macd = settled(ema(closes, 26).map((slow, index) => (slow === null ? null : fast[index]! - slow)), settles(27 / 2))
  return {
    dates,
    close: closes,
    averages: AVERAGE_PERIODS[timeframe].map((period) => ({
      period,
      simple: sma(closes, period),
      ...(timeframe === '1D' && period > LONGEST_DAILY_EXPONENTIAL ? {} : { exponential: settledEma(closes, period) }),
    })),
    volumeWeighted20: volumeWeighted(bars, 20),
    hull9: hull(closes, 9),
    middle26: each(count, 26, (from, to) => (Math.max(...highs.slice(from, to)) + Math.min(...lows.slice(from, to))) / 2),
    rsi14,
    stochastic14: each(count, 14, (from, to) => placeIn(closes[to - 1], { lows: lows.slice(from, to), highs: highs.slice(from, to) })),
    stochasticRsi14: each(count, 14, (from, to) => {
      const values = rsi14.slice(from, to).filter((value) => value !== null)
      return values.length < 14 ? null : placeIn(values[13], { lows: values, highs: values })
    }),
    adx14: settled(adx(bars, 14), settles(14, true)),
    change10: closes.map((close, index) => (index < 10 ? null : close - closes[index - 10])),
    macd,
    macdAverage9: settled(fromFirst(macd, (values) => ema(values, 9)), settles(5)),
    cci20: cci(bars.map((bar) => (bar.high + bar.low + bar.close) / 3), 20),
  }
}

/** The last value of each history. */
export function latestReadings({ averages, ...rest }: TechnicalHistory): TechnicalReadings {
  const latest = (series: Series) => series.at(-1) ?? null
  const single = Object.entries(rest).filter((entry): entry is [string, Series] => entry[0] !== 'dates')
  return {
    ...(Object.fromEntries(single.map(([key, series]) => [key, latest(series)])) as Omit<TechnicalReadings, 'averages'>),
    averages: averages.map(({ period, simple, exponential }) => ({ period, simple: latest(simple), ...(exponential ? { exponential: latest(exponential) } : {}) })),
  }
}

export function buildTechnicalReadings(data: OhlcPoint[], timeframe: TechnicalTimeframe, midway = false): TechnicalReadings {
  return latestReadings(technicalHistory(data, timeframe, midway))
}

/** The bars each reading needs for its first value. */
const NEEDS: { [Key in Exclude<keyof TechnicalReadings, 'averages'>]: number } = {
  close: 1, volumeWeighted20: 20, hull9: 11, middle26: 26, rsi14: 15, stochastic14: 14, stochasticRsi14: 28, adx14: 28, change10: 11, macd: 26, macdAverage9: 34, cci20: 20,
}
/** The bars the closes are compared over when nothing else explains a missing reading. */
export const STILL_OVER = 14

/**
 * Why a reading has no value today: too few bars, no volume to weigh its bars by, or closes that
 * did not change over `STILL_OVER` bars. Null where the prices do not say.
 */
export function missingCause({ close }: TechnicalHistory, key: keyof typeof NEEDS): 'bars' | 'volume' | 'still' | null {
  if (close.length < NEEDS[key]) return 'bars'
  if (key === 'volumeWeighted20') return 'volume'
  return close.slice(-STILL_OVER).every((value) => value === close.at(-1)) ? 'still' : null
}

/** How far back a history is drawn, and the days its usual range is read from. Days reach back the year the page has. */
export const HISTORY_YEARS: Record<TechnicalTimeframe, number> = { '1D': 1, '1W': 5, '1M': 10 }

/** The first bar a history draws. */
export function historyStart({ dates }: TechnicalHistory, timeframe: TechnicalTimeframe): number {
  const last = dates.at(-1)
  if (!last) return 0
  const from = `${Number(last.slice(0, 4)) - HISTORY_YEARS[timeframe]}${last.slice(4)}`
  return dates.findIndex((date) => date >= from)
}

/** Under this many values a tenth of them is too few to name a range. */
const RANGE_NEEDS = 40

/** Where a reading stood on 8 bars in 10: the lowest and the highest tenth are left out. */
export function usualRange(series: Series): { low: number; high: number } | null {
  const sorted = series.filter((value) => value !== null).sort((a, b) => a - b)
  if (sorted.length < RANGE_NEEDS) return null
  const at = (share: number) => {
    const place = share * (sorted.length - 1), below = Math.floor(place)
    return sorted[below] + (sorted[Math.min(below + 1, sorted.length - 1)] - sorted[below]) * (place - below)
  }
  return { low: at(0.1), high: at(0.9) }
}

/** Under three averages (30 periods) a board of averages would be mostly empty. */
export function hasAverages(readings: TechnicalReadings): boolean {
  return readings.averages.filter((row) => row.simple !== null).length >= 3
}

/** How far the last close sits from an average, as a percentage of the average. */
export function distanceFromAverage(close: number | null, average: number | null): number | null {
  if (close === null || average === null || !Number.isFinite(close) || !Number.isFinite(average) || average === 0) return null
  return ((close - average) / average) * 100
}
