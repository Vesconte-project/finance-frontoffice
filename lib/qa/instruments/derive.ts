import type {
  Connection, InstrumentChange, InstrumentDate, InstrumentFact, InstrumentRange, InstrumentSeries, InstrumentUnit, RankedRow, SeriesPoint, SeriesRange,
} from '../../instruments/view'

/**
 * Every figure of a board that follows from a series: its changes, its place in a range,
 * its small line. A board never types one by hand, so the band, the facts, the chart and
 * "Connected to" cannot disagree. Only boards import this; on the site these arrive as fields.
 *
 * All of them measure a period the same way: from the first date the chart shows for that
 * range to the last date of the series.
 */

type SpanKey = '1M' | '3M' | '6M' | '1Y' | '3Y' | '5Y' | '10Y' | '20Y'
/** `1D` is the step from the date before; `All` is the whole series. */
export type PeriodKey = '1D' | SpanKey | 'All'
export type ChangeStyle = Pick<InstrumentChange, 'unit' | 'tone' | 'decimals'>

/** A price: percent, coloured up and down. */
export const PRICE_CHANGE = { unit: 'percent', tone: 'price' } as const satisfies ChangeStyle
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

const round = (value: number, digits = 2) => Number(value.toFixed(digits))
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

/** The same change as a fact, "In 1 year": `changeFact(euro, '1Y', PRICE_CHANGE)`. */
export function changeFact(points: readonly SeriesPoint[], key: PeriodKey, style: ChangeStyle): InstrumentFact {
  const change = changeOver(points, key, style)
  if (!change) return { key: `change-${key}`, label: key, value: { missing: 'Not known' } }
  return {
    key: `change-${key}`,
    label: change.period.replace(/^./, (letter) => letter.toUpperCase()),
    value: { number: change.value, unit: change.unit === 'points' ? { kind: 'points', decimals: change.decimals } : { kind: 'percent' }, signed: change.tone },
  }
}

/** Where the latest value sits between the lowest and the highest of a period: `rangeOver(euro, '1Y', { kind: 'rate' })`. */
export function rangeOver(points: readonly SeriesPoint[], key: PeriodKey, unit: InstrumentUnit): InstrumentRange {
  const shown = within(points, key)
  // Not Math.min(...shown): a daily history of decades is too many arguments.
  const low = shown.reduce((least, point) => Math.min(least, point.value), Infinity)
  const high = shown.reduce((most, point) => Math.max(most, point.value), -Infinity)
  return { low, high, position: high > low ? round((lastOf(shown).value - low) / (high - low), 4) : 0.5, unit }
}

/** The latest value with its place in a range, "10-year range": `rangeFact(oil, '10Y', { kind: 'money', currency: 'USD' })`. */
export function rangeFact(points: readonly SeriesPoint[], key: SpanKey, unit: InstrumentUnit): InstrumentFact {
  return {
    key: `range-${key}`,
    label: `${periodName(key).replace(/s$/, '').replace(' ', '-')} range`,
    value: { number: lastOf(points).value, unit },
    range: rangeOver(points, key, unit),
  }
}

/** The size of a middling day over a period, in percent, up or down: `usualMove(euro, '1Y')`. */
export function usualMove(points: readonly SeriesPoint[], key: PeriodKey): number {
  const shown = within(points, key)
  const moves = shown.slice(1).map((point, index) => Math.abs(point.value / shown[index].value - 1) * 100).sort((a, b) => a - b)
  return round(moves[Math.floor(moves.length / 2)] ?? 0)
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

/** The last row of a list of shares, what the rows above leave: `[...rows, restOf(rows)]`. */
export function restOf(rows: readonly RankedRow[], name = 'Everything else'): RankedRow {
  return { key: 'rest', name, value: round(100 - rows.reduce((sum, row) => sum + (row.value ?? 0), 0)), rest: true }
}
