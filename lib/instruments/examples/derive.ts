import type { Link } from '../links'
import type {
  Connection, InstrumentChange, InstrumentDate, InstrumentRange, InstrumentSeries, InstrumentUnit, RankedRow, SeriesPoint, SeriesRange,
} from '../view'
import type { Fall, FallsData } from '../charts-time'
import type { HistogramBin } from '../charts-rows'
import type { StudyMeasure } from '../study'
import { seeded } from './seed'
import { round } from './sums'

/**
 * Every figure of an example page that follows from a series: its changes, its place in a range,
 * its small line. No page types one by hand, so the band, the readings, the chart and
 * "Related" cannot disagree. Only example pages import this; real figures arrive as fields.
 *
 * All of them measure a period the same way: from the first date the chart shows for that
 * range to the last date of the series.
 */

type SpanKey = '1M' | '3M' | '6M' | '1Y' | '3Y' | '5Y' | '10Y' | '20Y'
/** `1D` is the step from the date before; `All` is the whole series. */
export type PeriodKey = '1D' | SpanKey | 'All'
export type ChangeStyle = Pick<InstrumentChange, 'unit' | 'tone' | 'decimals' | 'basis'>

/** A price: percent, coloured up and down. */
export const PRICE_CHANGE = { unit: 'percent', tone: 'price' } as const satisfies ChangeStyle
/** The same, where a holder is also paid: a change then says whether that is counted. */
export const PRICE_ONLY = { ...PRICE_CHANGE, basis: 'price' } as const satisfies ChangeStyle
export const WITH_DIVIDENDS = { ...PRICE_CHANGE, basis: 'with dividends' } as const satisfies ChangeStyle
/** A yield or a policy rate: percentage points, no colour. */
export const RATE_CHANGE = { unit: 'points', tone: 'neutral' } as const satisfies ChangeStyle
/** A statistic published to one decimal (inflation, unemployment). */
export const STATISTIC_CHANGE = { unit: 'points', tone: 'neutral', decimals: 1 } as const satisfies ChangeStyle

const MONTHS: Record<SpanKey, number> = { '1M': 1, '3M': 3, '6M': 6, '1Y': 12, '3Y': 36, '5Y': 60, '10Y': 120, '20Y': 240 }

function periodName(key: SpanKey): string {
  const months = MONTHS[key]
  const count = months < 12 ? months : months / 12
  return `${count} ${months < 12 ? 'month' : 'year'}${count === 1 ? '' : 's'}`
}

function monthsBefore(date: InstrumentDate, months: number): InstrumentDate {
  const [year, month, day] = date.split('-').map(Number)
  const at = (dayOfMonth: number) => new Date(Date.UTC(year, month - 1 - months, dayOfMonth)).toISOString()
  if (!day) return at(1).slice(0, 7)
  const lastOfMonth = new Date(Date.UTC(year, month - months, 0)).getUTCDate()
  return at(Math.min(day, lastOfMonth)).slice(0, 10)
}

const lastOf = (points: readonly SeriesPoint[]) => points[points.length - 1]

/** The latest value, for the band. `const now = latest(euro)` */
export const latest = (points: readonly SeriesPoint[]): SeriesPoint => lastOf(points)

/** The points of a period, both ends included. */
function within(points: readonly SeriesPoint[], key: PeriodKey): readonly SeriesPoint[] {
  if (key === 'All') return points
  if (key === '1D') return points.slice(-2)
  const from = monthsBefore(lastOf(points).date, MONTHS[key])
  return points.filter((point) => point.date >= from)
}

function moveOf(points: readonly SeriesPoint[], { unit }: ChangeStyle): number | null {
  const start = points[0], end = lastOf(points)
  // From zero or below, a percent change means nothing.
  if (points.length < 2 || (unit === 'percent' && start.value <= 0)) return null
  return round(unit === 'percent' ? (end.value / start.value - 1) * 100 : end.value - start.value)
}

/** The change over a period, for the band or a connection: `changeOver(euro, '1D', PRICE_CHANGE)`. */
export function changeOver(points: readonly SeriesPoint[], key: PeriodKey, style: ChangeStyle): InstrumentChange | null {
  const value = moveOf(within(points, key), style)
  const period = key === '1D' ? 'in 1 day' : key === 'All' ? `since ${points[0].date.slice(0, 4)}` : `in ${periodName(key)}`
  return value === null ? null : { value, period, ...style }
}

/** Where the latest value sits between the lowest and the highest of a period: `rangeOver(euro, '1Y', { kind: 'rate' })`. */
export function rangeOver(points: readonly SeriesPoint[], key: PeriodKey, unit: InstrumentUnit): InstrumentRange {
  const shown = within(points, key)
  // Not Math.min(...shown): a daily history of decades is too many arguments.
  const low = shown.reduce((least, point) => Math.min(least, point.value), Infinity)
  const high = shown.reduce((most, point) => Math.max(most, point.value), -Infinity)
  return { low, high, position: high > low ? round((lastOf(shown).value - low) / (high - low), 4) : 0.5, unit }
}

/** The size of a middling day over a period, in percent, up or down: `usualMove(euro, '1Y')`. */
export function usualMove(points: readonly SeriesPoint[], key: PeriodKey): number {
  const shown = within(points, key)
  const moves = shown.slice(1).map((point, index) => Math.abs(point.value / shown[index].value - 1) * 100).sort((a, b) => a - b)
  return round(moves[Math.floor(moves.length / 2)] ?? 0)
}

/** The usual move of the period that ended on each week, up to today's `usualMove`: `usualMoves(euro, '3M')`. */
export function usualMoves(points: readonly SeriesPoint[], key: SpanKey): SeriesPoint[] {
  const moves = points.map((point, index) => (index ? Math.abs(point.value / points[index - 1].value - 1) * 100 : 0)), found: SeriesPoint[] = []
  const days = (Date.parse(lastOf(points).date) - Date.parse(points[0].date)) / 86_400_000, week = Math.round((7 * (points.length - 1)) / days)
  let first = 0
  for (let index = (points.length - 1) % week; index < points.length; index += week) {
    const from = monthsBefore(points[index].date, MONTHS[key])
    if (points[0].date > from) continue
    while (points[first].date < from) first += 1
    const shown = moves.slice(first + 1, index + 1).sort((a, b) => a - b)
    found.push({ date: points[index].date, value: round(shown[Math.floor(shown.length / 2)]) })
  }
  return found
}

/** What a holder was paid over a period, in percent of the latest price: `paidOver(fund.payouts, fund.price, '1Y')`. */
export function paidOver(payouts: readonly SeriesPoint[], price: readonly SeriesPoint[], key: PeriodKey): number {
  const from = within(price, key)[0].date
  return round((payouts.reduce((sum, payout) => (payout.date > from ? sum + payout.value : sum), 0) / lastOf(price).value) * 100)
}

/**
 * A connection's small line and the change it draws, first value to last. A month missing
 * from a monthly series breaks the line.
 * `{ key: 'oil', kind: 'commodity', name, href, basis, ...trendOver(oil, '1Y', PRICE_CHANGE) }`
 */
export function trendOver(points: readonly SeriesPoint[], key: SpanKey, style: ChangeStyle): Required<Pick<Connection, 'mini' | 'change'>> {
  const shown = within(points, key)
  const change = changeOver(points, key, style)
  if (!change) throw new Error(`No ${key} change to print beside this line`)
  if (shown[0].date.length === 7) {
    const values = new Map(shown.map((point) => [point.date, point.value]))
    const last = lastOf(shown).date
    const months = Array.from({ length: MONTHS[key] + 1 }, (_, index) => monthsBefore(last, MONTHS[key] - index)).filter((month) => month >= shown[0].date)
    return { change, mini: months.map((month) => values.get(month) ?? null) }
  }
  const steps = Math.min(40, shown.length)
  return { change, mini: Array.from({ length: steps }, (_, index) => shown[Math.round((index / (steps - 1)) * (shown.length - 1))].value) }
}

/** The middle half of the last 20 years: a quarter of the values lie below it and a quarter above. */
export function middleHalf(points: readonly SeriesPoint[]): { low: number; high: number } {
  const sorted = within(points, '20Y').map((point) => point.value).sort((a, b) => a - b), at = (share: number) => sorted[Math.round((sorted.length - 1) * share)]
  return { low: at(0.25), high: at(0.75) }
}

/** A reading's usual range over 20 years, and where today stands in all it has been: `...standing(priced)`. */
export function standing(points: readonly SeriesPoint[], usual = middleHalf(points)): Pick<StudyMeasure, 'usual' | 'place'> {
  const { low, high } = rangeOver(points, '20Y', { kind: 'index' })
  return { usual, place: { low, high, usual: [usual.low, usual.high] } }
}

/**
 * The link of something made up, of `rows` changes and one of `compared`: its range and its luck by the arithmetic of a textbook, which agree on 0.
 */
export function madeLink(value: number, compared: number, rows = 52): Link {
  // How often luck goes so many doubts from 0, either way, and the other way round.
  const tail = (doubts: number) => Math.exp(-0.717 * doubts - 0.416 * doubts ** 2), reach = (part: number) => (Math.sqrt(0.717 ** 2 - 1.664 * Math.log(part)) - 0.717) / 0.832
  const doubt = 1 / Math.sqrt(rows - 3), at = Math.atanh(Math.max(-0.995, Math.min(0.995, value))), side = doubt * reach(1 - 0.95 ** (1 / compared))
  return { value, low: round(Math.min(value, Math.tanh(at - side)), 3), high: round(Math.max(value, Math.tanh(at + side)), 3), right: 95, luck: Math.max(0.1, round(100 * (1 - (1 - tail(Math.abs(at) / doubt)) ** compared), 1)), compared, rows, cases: rows }
}

/**
 * A made-up year of something that moves with `own` as closely as `tie` says, and ends at
 * `change`: `beside(OIL_PRICE, 0.7, 12.4, 31)`. For the small lines of what has no series here.
 */
export function beside(own: readonly SeriesPoint[], tie: number, change: number, seed: number, style: ChangeStyle = PRICE_CHANGE): Required<Pick<Connection, 'mini' | 'change'>> {
  const line = trendOver(own, '1Y', PRICE_CHANGE).mini.map((value) => value ?? 0), last = line.length - 1, random = seeded(seed)
  const level = (values: readonly number[]) => values.map((value, index) => value - values[0] - (index / last) * (values[last] - values[0]))
  const size = (values: readonly number[]) => Math.max(...values.map(Math.abs)) || 1
  let step = 0
  const shape = level(line), noise = level(line.map(() => (step = step * 0.8 + random() - 0.5)))
  const swing = Math.max(6, Math.abs(change) * 0.6)
  return {
    change: { value: change, period: 'in 1 year', ...style },
    mini: shape.map((value, index) => round(100 + (change * index) / last + swing * ((tie * value) / size(shape) + ((1 - Math.abs(tie)) * noise[index]) / size(noise)), 2)),
  }
}

/** A chart's ranges, each with the change over it: `rangesFor(series, ['1Y', '5Y', 'All'], PRICE_CHANGE)`. */
export function rangesFor(series: readonly InstrumentSeries[], keys: readonly Exclude<PeriodKey, '1D'>[], style: ChangeStyle): SeriesRange[] {
  const first = series.map((item) => item.points[0].date).sort()[0]
  const last = series.map((item) => lastOf(item.points).date).sort().at(-1)!
  return keys.map((key) => {
    const from = key === 'All' ? first : monthsBefore(last, MONTHS[key])
    const period = key === 'All' ? `since ${first.slice(0, 4)}` : `in ${periodName(key)}`
    return {
      key,
      from,
      changes: series.flatMap((item) => {
        const value = moveOf(item.points.filter((point) => point.date >= from), style)
        return value === null ? [] : [{ series: item.key, value, period, ...style }]
      }),
    }
  })
}

/**
 * The same ranges with every line begun at 0% on the range's first date, for lines that are
 * compared: `commonStart(series, rangesFor(series, keys, PRICE_CHANGE))`. The chart's unit is
 * then `{ kind: 'percent' }`, and each line ends at the change written above it.
 */
export function commonStart(series: readonly InstrumentSeries[], ranges: readonly SeriesRange[]): SeriesRange[] {
  return ranges.map((range) => ({
    ...range,
    series: series.map((item) => {
      const shown = item.points.filter((point) => point.date >= range.from)
      const base = shown[0].value
      if (base <= 0) throw new Error(`${item.label} starts ${range.key} at or below zero`)
      return { ...item, points: shown.map((point) => ({ date: point.date, value: round((point.value / base - 1) * 100) })) }
    }),
  }))
}

const MONTH_MS = 30.4375 * 86_400_000
const monthsBetween = (from: string, to: string) => Math.max(1, Math.round((Date.parse(to) - Date.parse(from)) / MONTH_MS))

/**
 * The falls of a daily series, for every page that shows one: a fall starts at a high and is
 * over on the day that same value is seen again. Until then it is "not back yet", with today's
 * distance (`now`). `points` is the distance below the last high on every day.
 *
 * The price of a commodity may never see an old high again, and all since would be one fall.
 * With `back: 'half'` a fall is over once half of what was lost is regained, six months or more
 * after the low (a rally on the way down ends nothing), and the next high counts from there.
 *
 * `fallsOf(price).falls`, or with names and a least depth:
 * `fallsOf(price, { names: { 2020: 'Pandemic' }, beyond: -20, most: Infinity })`
 */
export function fallsOf(points: readonly SeriesPoint[], { names = {}, beyond = 0, most = 5, back = 'high' }: { names?: Readonly<Record<string, string>>; beyond?: number; most?: number; back?: FallsData['back'] } = {}): { points: SeriesPoint[]; falls: Fall[] } {
  const under = (value: number, high: number) => round((value / high - 1) * 100, 1)
  const falls: Fall[] = [], below: SeriesPoint[] = []
  let top = 0, low = 0
  const close = (end: number | null) => {
    const high = points[top], least = points[low], depth = under(least.value, high.value)
    if (low === top || depth >= 0 || depth > beyond) return
    const last = end ?? points.length - 1, every = Math.max(1, Math.ceil((last - top) / 120))
    falls.push({
      key: high.date, label: names[least.date.slice(0, 4)] ?? least.date.slice(0, 4), depth, from: high.date, low: least.date, recovered: end === null ? null : points[end].date,
      monthsDown: monthsBetween(high.date, least.date), monthsBack: end === null ? null : monthsBetween(least.date, points[end].date), now: end === null ? under(points[last].value, high.value) : null,
      ...(least.value < 0 ? { belowZero: true as const } : {}),
      path: points.slice(top, last + 1).flatMap((point, index) => (index % every === 0 || top + index === low || top + index === last
        ? [{ step: round((Date.parse(point.date) - Date.parse(high.date)) / MONTH_MS), value: under(point.value, high.value) }] : [])),
    })
  }
  points.forEach((point, index) => {
    const over = point.value >= points[top].value || (back === 'half' && point.value * 2 >= points[top].value + points[low].value && Date.parse(point.date) - Date.parse(points[low].date) >= 6 * MONTH_MS)
    if (index > 0 && over) { close(index); top = index; low = index } else if (point.value < points[low].value) low = index
    below.push({ date: point.date, value: under(point.value, points[top].value) })
  })
  close(null)
  return { points: below, falls: falls.sort((a, b) => a.depth - b.depth).slice(0, most) }
}

/** The dates a drawing of falls may never leave out when it thins the older years. */
export const datesOf = (falls: readonly Fall[]): string[] => falls.flatMap((fall) => [fall.from, fall.low, ...(fall.recovered ? [fall.recovered] : [])])

/** Fewer days of the older years, enough to draw: every `every`th before `whole`, and all of `keep`. */
export function fewerDays(points: readonly SeriesPoint[], keep: readonly string[], every = 4, whole = '2025-06-01'): SeriesPoint[] {
  const kept = new Set(keep)
  return points.filter((point, index) => point.date >= whole || index % every === 0 || kept.has(point.date))
}

/**
 * The bars of a histogram, `step` wide. The bar that `marker` cuts carries how many of its own
 * stand past it, so the coloured bars add up to the count said beside the chart.
 */
export function binsOf(values: readonly number[], step: number, marker: number, side: 'above' | 'below', first?: number): HistogramBin[] {
  const from = Math.floor((first ?? Math.min(...values)) / step), to = Math.floor(Math.max(...values) / step)
  return Array.from({ length: to - from + 1 }, (_, index) => {
    const bin = { from: round((from + index) * step), to: round((from + index + 1) * step) }
    const own = values.filter((value) => value >= bin.from && value < bin.to)
    return { ...bin, count: own.length, ...(bin.from < marker && marker < bin.to ? { past: own.filter((value) => (side === 'above' ? value > marker : value < marker)).length } : {}) }
  })
}

/** The last row of a list of shares, what the rows above leave: `[...rows, restOf(rows)]`. */
export function restOf(rows: readonly RankedRow[], name = 'Everything else'): RankedRow {
  return { key: 'rest', name, value: round(100 - rows.reduce((sum, row) => sum + (row.value ?? 0), 0)), rest: true }
}
