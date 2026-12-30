import { formatInstrumentRange, formatInstrumentValue, formatSignedInstrumentValue } from './format'
import type { ChangeBasis, InstrumentChange, InstrumentDate, InstrumentSeries, InstrumentUnit, SeriesPoint, SeriesRange } from './view'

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
  /** How the line is drawn, so that its key looks like it. */
  draw: InstrumentSeries['draw']
  /** The line's own date, on every row when the lines do not end together. */
  otherDate: InstrumentDate | null
  change: InstrumentChange | null
  /** Written on the row when the lines count different things and its name does not say which. */
  basis: ChangeBasis | null
}

export type HeadlineView = {
  rows: readonly HeadlineRow[]
  /** The one date of the levels; null over a return, and where each row writes its own. */
  date: InstrumentDate | null
  /** One period and basis for every row; null when each row writes its own. */
  period: string | null
  basis: ChangeBasis | null
}

/** What stands between two lines today, as sent: "Euro less dollar, −1.33 pts". It is read first. `on` has the figure of each line, by its key, on the date it is of: they are written in the place of the newest ones, which can be of two days. */
export type HeadlineGap = { label: string; value: number; unit: InstrumentUnit; on?: Readonly<Record<string, SeriesPoint>> }

/** A return past this many percent says little: the price then and the price now take its place. Not on a line that counts payouts, whose old values were never prices. */
const TOO_LARGE = 1000

/** The headline of a chart, worked out once for every chart that has one. */
export function headlineOf({ headline, series, range, unit, expectedFrom, on, signed = false }: {
  headline: Headline
  series: readonly InstrumentSeries[]
  range?: SeriesRange
  unit: InstrumentUnit
  /** The last date that happened: a forecast is never today's level. */
  expectedFrom?: InstrumentDate
  /** The figure of a line, by its key, where it is not the newest one. */
  on?: HeadlineGap['on']
  /** Each level is a change by itself, and has its sign. */
  signed?: boolean
}): HeadlineView | null {
  if (headline === 'none') return null
  const changes = range?.changes ?? []
  const changeOf = (key: string) => changes.find((change) => change.series === key) ?? null
  // A line without a change stays in the legend, unless none has one: the levels then name them all.
  const shown = series.flatMap((item, line) => (headline === 'return' ? changeOf(item.key) : line === 0 || changes.length === 0 || item.breaks || changeOf(item.key)) ? [{ item, line }] : [])
  if (shown.length === 0) return null
  const nowOf = (item: InstrumentSeries) => {
    if (on?.[item.key]) return on[item.key]
    const known = expectedFrom ? item.points.filter((point) => point.date <= expectedFrom) : item.points
    return known[known.length - 1] ?? null
  }
  const dates = new Set(headline === 'level' ? shown.flatMap(({ item }) => nowOf(item)?.date ?? []) : [])
  const date = dates.size === 1 ? [...dates][0] : null
  const made = shown.flatMap(({ item }) => changeOf(item.key) ?? [])
  const onePeriod = made.every((change) => change.period === made[0].period)
  const oneBasis = made.every((change) => change.basis === made[0].basis)
  return {
    date,
    period: made.length > 0 && onePeriod ? made[0].period : null,
    basis: oneBasis ? made[0]?.basis ?? null : null,
    rows: shown.map(({ item, line }) => {
      const now = nowOf(item), change = changeOf(item.key)
      const huge = headline === 'return' && shown.length === 1 && change?.unit === 'percent' && change.value >= TOO_LARGE && !change.basis?.startsWith('with ') && !range?.series
      const then = huge ? item.points.find((point) => point.date >= range!.from) : undefined
      const basis = oneBasis || !change?.basis || item.label.toLowerCase().includes(change.basis.replace('with ', '')) ? null : change.basis
      return {
        key: item.key, label: item.label, line, draw: item.draw, change, basis,
        level: headline === 'level' && now
          ? (now.to === undefined ? (signed ? formatSignedInstrumentValue : formatInstrumentValue)(now.value, item.unit ?? unit) : formatInstrumentRange(now.value, now.to, item.unit ?? unit))
          : then && now ? `${formatInstrumentValue(then.value, unit)} to ${formatInstrumentValue(now.value, unit)}` : null,
        otherDate: dates.size > 1 && now ? now.date : null,
      }
    }),
  }
}
