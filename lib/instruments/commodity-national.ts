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
export type National = { place: string; stocks: readonly NationalStocks[]; flows: readonly NationalFlow[]; sources: IndicatorSources; links: readonly { label: string; href: string }[]; /** The day a change in them was last read. */ changedOn: string }

export const STOCKS: Readonly<Record<StocksKey, string>> = { stocks: 'Commercial', strategicReserve: 'Strategic reserve' }
export const FLOWS: Readonly<Record<FlowKey, string>> = { production: 'Produced', refineryUse: 'Refinery capacity in use', imports: 'Imported', exports: 'Exported', supplied: 'Products supplied', use: 'Used' }
/** The most lines that one chart tells apart. */
const MOST = 4
export const USUAL_YEARS = 5
/** What a flow is counted over: the average day of a week, or the sum of a month. */
const OVER = { week: 'average of each week', month: 'total of each month' } as const
export const PERCENT = 'percent'

/** Every point of some lines, by key, as the site's own address sends them once the page is open. */
export type NationalLines = Readonly<Record<string, { points: InstrumentSeries['points']; usual?: readonly NationalUsual[] }>>
/** The newest weeks that go with the page: enough to tell a line of weeks from one of days. */
const NEWEST = 5
const ends = (points: InstrumentSeries['points']) => [...points.slice(0, 1), ...points.slice(1).slice(-NEWEST)]
/** What a page carries: all but the long lines, of which it has the two ends. What is said under and over a chart needs no more, so it is as tall without them. */
export function openingOf(national: National): National {
  const short = <T extends Line>(line: T): T => ({ ...line, series: { ...line.series, points: ends(line.series.points) } })
  return {
    ...national, flows: national.flows.map(short),
    stocks: national.stocks.map((one) => {
      const byYears = [...one.usual].sort((a, b) => a.years - b.years), said = [byYears[0], byYears[byYears.length - 1], one.usual[one.usual.length - 1]]
      return { ...short(one), usual: one.usual.filter((week) => said.includes(week)) }
    }),
  }
}
export const linesOf = (national: National, part: 'stocks' | 'flows'): NationalLines => Object.fromEntries(part === 'stocks'
  ? national.stocks.map(({ key, series, usual }) => [key, { points: series.points, usual }]) : national.flows.map(({ key, series }) => [key, { points: series.points }]))
/** The lines of a page with all their points. */
export const withLines = <T extends Line & { key: string }>(some: readonly T[], lines: NationalLines | null): T[] => some.map((one) => {
  const own = lines?.[one.key]
  return own ? { ...one, series: { ...one.series, points: own.points }, ...(own.usual ? { usual: own.usual } : {}) } : one
})

/** "US, million barrels, end of each week". */
export const stocksMeta = (place: string, { unit, every }: Pick<Line, 'unit' | 'every'>) => `${place}, ${unit}, end of each ${every}`
/** "US, million barrels a day, average of each week", "US, share of refinery capacity, average of each week". */
const flowMeta = (place: string, { unit, every }: Pick<Line, 'unit' | 'every'>) => `${place}, ${unit === PERCENT ? 'share of refinery capacity' : unit}, ${unit === PERCENT ? OVER.week : OVER[every]}`
const said = (title: string) => `${title.replace(/\.$/, '')}.`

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
export function storageOf(stocks: NationalStocks, alone = false): StocksView & { gaps: readonly SeriesGap[]; note: string } {
  const { series, ranges, gaps, usual, weeks, title } = stocks, anew = series.breaks ?? []
  return {
    // The one kind there is needs no name to be told from another.
    series: [alone ? { ...series, label: 'In storage' } : series], ranges, gaps,
    usual: { label: 'Usual range', points: usual.map(({ date, low, high }) => ({ date, low, high })), exact: true },
    weeks: weeks.map(({ date, change, usual: same }): ColumnItem => ({
      key: date, label: formatInstrumentDate(date).replace(/, \d+$/, ''), name: `Week to ${formatInstrumentDate(date)}`, values: [change], ...(change === null ? { missing: 'Not known' } : {}), ...(same ? { tick: same.change } : {}), ...(anew.includes(date) ? { apart: RECOUNTED } : {}),
    })),
    note: [said(title), ...usualNote(stocks), ...(anew.length ? [recountedNote(anew)] : [])].join(' '),
  }
}

export type FlowView = { key: string; label: string; meta: string; note: string; charts: readonly { key: string; unit: string; series: readonly InstrumentSeries[]; ranges: readonly SeriesRange[]; gaps: readonly SeriesGap[] }[] }
/** Lines of one unit and one rhythm share a scale; the others are another choice. */
export function flowsOf({ place, stocks, flows }: National): FlowView[] {
  const keyOf = ({ unit, every }: NationalFlow) => `${every}/${unit}`, keys = [...new Set(flows.map(keyOf))]
  return keys.map((key) => [key, flows.filter((one) => keyOf(one) === key)] as const).map(([key, lines]) => ({
    key, label: lines[0].unit === PERCENT ? 'Refineries' : lines[0].every === 'week' ? 'By week' : 'By month', meta: flowMeta(place, lines[0]),
    note: [
      // One line alone has no name on its chart but the one of its block.
      ...(lines.length === 1 ? [said(lines[0].title)] : []),
      ...(lines.some((line) => line.key === 'imports') && stocks.some((one) => one.key === 'strategicReserve') ? ['Imports include those for the strategic reserve.'] : []),
      ...(lines.some((line) => line.key === 'supplied') ? ['Products supplied are what left refineries and stores. They stand in for demand, which is not measured.'] : []),
      // Beside what is of crude alone, on one scale with it.
      ...(lines.some((line) => line.key === 'supplied') && lines.some((line) => line.key !== 'supplied') ? ['Products supplied are of all oil products, not of crude alone.'] : []),
    ].join(' '),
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
