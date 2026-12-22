import { formatInstrumentRange, formatInstrumentValue } from './format'
import type { ChangeBasis, InstrumentChange, InstrumentDate, InstrumentSeries, InstrumentUnit, SeriesRange } from './view'

/**
 * What the large figure over a line chart is. `level`: today's value with its date, the change
 * second (a yield, a spread, a rate, a gap, inflation, an amount). `return`: the change (a price
 * or what a holder earned). `none`: the block writes its own figures beside the chart, or the lines have no single one.
 */
export type Headline = 'level' | 'return' | 'none'

export type HeadlineRow = {
  key: string
  label: string
  /** The place of its line in the chart, for its swatch. */
  line: number
  level: string | null
  /** The line's own date, when it is not the headline's. */
  otherDate: InstrumentDate | null
  change: InstrumentChange | null
  /** Written on the row when the lines count different things and its name does not say which. */
  basis: ChangeBasis | null
}

export type HeadlineView = {
  rows: readonly HeadlineRow[]
  /** The date of the levels; null over a return. */
  date: InstrumentDate | null
  /** One period and basis for every row; null when each row writes its own. */
  period: string | null
  basis: ChangeBasis | null
}

/** A return past this many percent says little: the price then and the price now take its place. */
const TOO_LARGE = 1000

/** The headline of a chart, worked out once for every chart that has one. */
export function headlineOf({ headline, series, range, unit, expectedFrom }: {
  headline: Headline
  series: readonly InstrumentSeries[]
  range?: SeriesRange
  unit: InstrumentUnit
  /** The last date that happened: a forecast is never today's level. */
  expectedFrom?: InstrumentDate
}): HeadlineView | null {
  if (headline === 'none') return null
  const changes = range?.changes ?? []
  const changeOf = (key: string) => changes.find((change) => change.series === key) ?? null
  // A line without a change stays in the legend, unless none has one: the levels then name them all.
  const shown = series.flatMap((item, line) => (headline === 'return' ? changeOf(item.key) : line === 0 || changes.length === 0 || changeOf(item.key)) ? [{ item, line }] : [])
  if (shown.length === 0) return null
  const nowOf = (item: InstrumentSeries) => {
    const known = expectedFrom ? item.points.filter((point) => point.date <= expectedFrom) : item.points
    return known[known.length - 1] ?? null
  }
  const date = headline === 'level' ? nowOf(shown[0].item)?.date ?? null : null
  const made = shown.flatMap(({ item }) => changeOf(item.key) ?? [])
  const onePeriod = made.every((change) => change.period === made[0].period)
  const oneBasis = made.every((change) => change.basis === made[0].basis)
  return {
    date,
    period: made.length > 0 && onePeriod ? made[0].period : null,
    basis: oneBasis ? made[0]?.basis ?? null : null,
    rows: shown.map(({ item, line }) => {
      const now = nowOf(item), change = changeOf(item.key)
      const huge = headline === 'return' && shown.length === 1 && change?.unit === 'percent' && change.value >= TOO_LARGE && !range?.series
      const then = huge ? item.points.find((point) => point.date >= range!.from) : undefined
      const basis = oneBasis || !change?.basis || item.label.toLowerCase().includes(change.basis) ? null : change.basis
      return {
        key: item.key, label: item.label, line, change, basis,
        level: headline === 'level' && now
          ? (now.to === undefined ? formatInstrumentValue(now.value, unit) : formatInstrumentRange(now.value, now.to, unit))
          : then && now ? `${formatInstrumentValue(then.value, unit)} to ${formatInstrumentValue(now.value, unit)}` : null,
        otherDate: date && now && now.date !== date ? now.date : null,
      }
    }),
  }
}
