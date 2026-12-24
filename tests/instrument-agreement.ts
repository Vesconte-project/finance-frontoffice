import { formatInstrumentChange, formatInstrumentDate, formatInstrumentValue } from '../lib/instruments/format'
import { gapsOf, timeOf } from '../lib/instruments/series'
import type { Connection, InstrumentChange, InstrumentIdentity, InstrumentSeries, RankedRow, SeriesGap, SeriesPoint, SeriesRange } from '../lib/instruments/view'

/**
 * What an example page says, checked against its own series. The sums are done again here
 * rather than with lib/instruments/examples/derive.ts, so a mistake there is caught too.
 */
export type ExamplePage = {
  identity: InstrumentIdentity
  /** The first series is the band's value. */
  series?: readonly InstrumentSeries[]
  ranges?: readonly SeriesRange[]
  gaps?: readonly SeriesGap[]
  connections?: readonly Connection[]
  /** The series the band's value is read from, when it is not the first one drawn. */
  main?: string
  /** Lists whose rows are shares of one whole. */
  shares?: readonly (readonly RankedRow[])[]
}

const near = (a: number, b: number, room = 0.0051) => Math.abs(a - b) <= room

function moved(points: readonly { value: number }[], unit: InstrumentChange['unit']): number {
  const start = points[0].value, end = points[points.length - 1].value
  return unit === 'percent' ? (end / start - 1) * 100 : end - start
}

/** The first date of "in 5 years" or "10-year range", counted back from the last one. */
function startOf(words: string, last: string): string | null {
  const [, count, unit] = /(\d+)[ -](month|year)/.exec(words) ?? []
  if (!count) return null
  const date = new Date(timeOf(last))
  date.setUTCMonth(date.getUTCMonth() - Number(count) * (unit === 'year' ? 12 : 1))
  return date.toISOString().slice(0, last.length)
}

/** Every place where a page's band, chart and connections disagree. */
export function disagreements(page: ExamplePage): string[] {
  const { identity, series = [], ranges = [], gaps = [], connections = [], shares = [] } = page
  const found: string[] = []
  const expect = (agrees: boolean, words: string) => { if (!agrees) found.push(`${identity.name}: ${words}`) }
  const main: readonly SeriesPoint[] | undefined = (series.find((item) => item.key === page.main) ?? series[0])?.points
  const end = main?.[main.length - 1]
  const since = (from: string) => main!.filter((point) => point.date >= from)

  if (identity.value && end) {
    const { value, date, unit } = identity.value
    expect(value === end.value, `the band says ${value === null ? 'nothing' : formatInstrumentValue(value, unit)}, the chart ends at ${formatInstrumentValue(end.value, unit)}`)
    expect(date === end.date, `the band is dated ${formatInstrumentDate(date)}, the chart ends on ${formatInstrumentDate(end.date)}`)
  }
  if (identity.change && main && end) {
    const { change } = identity
    const from = startOf(change.period, end.date)
    const points = change.period === 'in 1 day' ? main.slice(-2) : from ? since(from) : main
    expect(near(change.value, moved(points, change.unit)), `the band says ${formatInstrumentChange(change)} ${change.period}, its series ${moved(points, change.unit).toFixed(2)}`)
  }

  for (const range of ranges) {
    for (const change of range.changes) {
      const source = series.find((item) => item.key === change.series)
      const points = source?.points.filter((point) => point.date >= range.from) ?? []
      expect(points.length > 1 && near(change.value, moved(points, change.unit)), `${range.key} writes ${formatInstrumentChange(change)} for ${change.series}, its line does not`)
      // From a common start a line ends at the change written above it.
      const own = range.series?.find((item) => item.key === change.series)
      if (own) expect(near(own.points[own.points.length - 1].value - own.points[0].value, change.value), `${range.key} draws ${change.series} to another end than ${formatInstrumentChange(change)}`)
    }
    if (range.series) expect(new Set(range.series.map((item) => item.points[0].value)).size === 1, `the lines of ${range.key} do not start together`)
  }

  for (const item of series) for (const gap of gapsOf(gaps, item.key)) {
    expect(!item.points.some((point) => point.date >= gap.from && point.date <= gap.to), `${item.key} has a value inside the gap of ${gap.from}`)
  }
  for (const { name, basis, mini, change } of connections) {
    expect(basis.trim() !== '', `${name} has no basis`)
    const known = (mini ?? []).flatMap((value) => (value === null ? [] : [{ value }]))
    if (change && known.length > 1) expect(near(change.value, moved(known, change.unit)), `${name} says ${formatInstrumentChange(change)}, its small line does not`)
    if (known.length > 1) expect(change !== undefined, `${name} has a small line and no change`)
  }
  for (const rows of shares) {
    const total = rows.reduce((sum, row) => sum + (row.value ?? 0), 0)
    expect(near(total, 100, 0.06), `shares add up to ${total.toFixed(2)}`)
  }
  return found
}
