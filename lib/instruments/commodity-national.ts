import type { ColumnItem } from './charts-rows'
import type { StocksView } from './commodity'
import { formatInstrumentDate } from './format'
import type { IndicatorSources } from './indicator'
import { RECOUNTED, recountedNote } from './recounted'
import type { InstrumentSeries, SeriesGap, SeriesRange } from './view'

/**
 * What one country keeps, makes, uses and trades of a commodity in its newest weeks and months, and every word about it.
 * It stands beside the years of the world and says its country on each block. The backend works out every change and range.
 */

export type StocksKey = 'stocks' | 'strategicReserve'
export type FlowKey = 'production' | 'refineryUse' | 'imports' | 'exports' | 'supplied' | 'use'
type Line = { /** What it is, in the words of the catalogue. */ title: string; /** "million barrels" */ unit: string; every: 'week' | 'month'; series: InstrumentSeries; gaps: readonly SeriesGap[]; ranges: readonly SeriesRange[] }
export type NationalWeek = { date: string; change: number | null; usual: { change: number; years: number } | null }
/** The same week of the five years before, and how many of them have it. */
export type NationalUsual = { date: string; low: number; high: number; years: number }
export type NationalStocks = Line & { key: StocksKey; usual: readonly NationalUsual[]; weeks: readonly NationalWeek[] }
export type NationalFlow = Line & { key: FlowKey }
/** `place`: "US". */
export type National = { place: string; stocks: readonly NationalStocks[]; flows: readonly NationalFlow[]; sources: IndicatorSources; links: readonly { label: string; href: string }[] }

export const STOCKS: Readonly<Record<StocksKey, string>> = { stocks: 'Commercial', strategicReserve: 'Strategic reserve' }
export const FLOWS: Readonly<Record<FlowKey, string>> = { production: 'Produced', refineryUse: 'Used by refineries', imports: 'Imported', exports: 'Exported', supplied: 'Supplied to the market', use: 'Used' }
/** The most lines that one chart tells apart. */
const MOST = 4
export const USUAL_YEARS = 5
const RHYTHM = { week: 'each week', month: 'each month' } as const

/** "US, million barrels, each week". */
export const metaOf = (place: string, { unit, every }: Pick<Line, 'unit' | 'every'>) => `${place}, ${unit}, ${RHYTHM[every]}`

/** How many years a range holds: of the newest week, and of those that have fewer. */
function usualNote({ usual, series }: NationalStocks): string[] {
  const last = series.points[series.points.length - 1].date, now = usual.find(({ date }) => date === last), least = Math.min(...usual.map(({ years }) => years))
  if (!usual.length) return []
  const years = now?.years ?? Math.max(...usual.map((week) => week.years))
  return [
    `Usual range: lowest and highest of the same week in ${years === USUAL_YEARS ? `the ${USUAL_YEARS} years before` : `${years} of the ${USUAL_YEARS} years before`}.`,
    ...(least < years ? [`For some weeks only ${least} of those years are known.`] : []), ...(now ? [] : [`Not known for ${formatInstrumentDate(last)}.`]),
  ]
}

/** The line of every week beside its usual range, and the change of the newest weeks beside the usual one. */
export function storageOf(stocks: NationalStocks): StocksView & { gaps: readonly SeriesGap[]; note: string } {
  const { series, ranges, gaps, usual, weeks, title } = stocks, anew = series.breaks ?? []
  return {
    series: [series], ranges, gaps,
    usual: { label: 'Usual range', points: usual.map(({ date, low, high }) => ({ date, low, high })), exact: true },
    weeks: weeks.map(({ date, change, usual: same }): ColumnItem => ({
      key: date, label: formatInstrumentDate(date).replace(/, \d+$/, ''), name: `Week to ${formatInstrumentDate(date)}`, values: [change], ...(change === null ? { missing: 'Not known' } : {}), ...(same ? { tick: same.change } : {}), ...(anew.includes(date) ? { apart: RECOUNTED } : {}),
    })),
    note: [`${title.replace(/\.$/, '')}.`, ...usualNote(stocks), ...(anew.length ? [recountedNote(anew)] : [])].join(' '),
  }
}

export type FlowView = { key: string; label: string; meta: string; charts: readonly { key: string; unit: string; series: readonly InstrumentSeries[]; ranges: readonly SeriesRange[]; gaps: readonly SeriesGap[] }[] }
/** Lines of one unit and one rhythm share a scale; the others are another choice. */
export function flowsOf({ place, flows }: National): FlowView[] {
  const keyOf = ({ unit, every }: NationalFlow) => `${every}/${unit}`, keys = [...new Set(flows.map(keyOf))]
  return keys.map((key) => [key, flows.filter((one) => keyOf(one) === key)] as const).map(([key, lines]) => ({
    key, label: lines[0].every === 'week' ? 'By week' : 'By month', meta: metaOf(place, lines[0]),
    charts: Array.from({ length: Math.ceil(lines.length / MOST) }, (_, at) => lines.slice(at * MOST, (at + 1) * MOST)).map((some) => ({
      key: some[0].key, unit: some[0].unit, series: some.map(({ series }) => series), gaps: some.flatMap(({ gaps }) => gaps), ranges: together(some),
    })),
  }))
}

/** The ranges of the longest line, each with the change of every line that has it. */
function together(lines: readonly NationalFlow[]): SeriesRange[] {
  const [longest] = [...lines].sort((one, other) => other.ranges.length - one.ranges.length || one.series.points[0].date.localeCompare(other.series.points[0].date))
  return longest.ranges.map(({ key, from }) => {
    const own = lines.flatMap(({ ranges }) => ranges.filter((range) => range.key === key))
    return { key, from: own.reduce((first, range) => (range.from < first ? range.from : first), from), changes: own.flatMap(({ changes }) => changes) }
  })
}
