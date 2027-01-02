import 'server-only'
import { breaksOf, day, each, headOf, holesOf, inPeriods, maybe, number, object, oneOf, overPeriod, periodOf, points, refuse, sourcesIn, words, type Every, type Raw } from './contract'
import type { InstrumentChange, InstrumentSeries, SeriesGap, SeriesPoint, SeriesRange } from './view'

/** How a line of `/study` of a country is read, whatever it is of: its points, its ranges, and who gave them. An answer of another shape is refused whole. */

/** The ranges worth choosing on figures of a month or longer, each kept where the line is as long. */
const OFFERED: ReadonlySet<string> = new Set(['5Y', '10Y', '20Y', 'All'])

/** The answer on a line, or null where none of the sources has it for the country. It comes by one of the rhythms in `every`. */
export function lineIn(payload: unknown, id: string, line: string, ...every: readonly Every[]): { raw: Raw; name: string } | null {
  const { raw, name } = headOf(payload, id, 'country')
  oneOf(line)(raw.line, 'line')
  if (maybe(oneOf('no_source'))(raw.missing, 'missing')) return null
  oneOf(...every)(raw.every, 'every')
  return { raw, name }
}
export type Line = Pick<InstrumentSeries, 'key' | 'points' | 'breaks'> & { gaps: SeriesGap[] }
export function lineOf(value: unknown, where: string, every: Every): Line {
  const one = object(value, where), key = words(one.key, `${where}.key`)
  return { key, points: inPeriods(points(one.points, `${where}.points`), every, `${where}.points`), ...breaksOf(one, where, every), gaps: holesOf(one.holes, `${where}.holes`, every).map((gap) => ({ ...gap, series: key })) }
}
export const drawnOf = ({ key, points: of, breaks }: Line, label: string): InstrumentSeries => ({ key, label, points: of, ...(breaks ? { breaks } : {}) })
export const ownLine = (raw: Raw, id: string, every: Every): Line => { const [own] = each((item, where) => lineOf(item, where, every))(raw.series, 'series'); return own?.key === id ? own : refuse('series') }

/** Ranges with the changes of the lines that are drawn. `list`: the ones that begin and end where both lines have a figure. */
export const rangesOf = (raw: Raw, every: Every, unit: 'percent' | 'points', drawn: ReadonlySet<string>, list: 'ranges' | 'sameStart' = 'ranges'): SeriesRange[] => each((item, where): SeriesRange => {
  const range = object(item, where), key = words(range.key, `${where}.key`)
  return {
    key, from: periodOf(day(range.from, `${where}.from`), every, `${where}.from`),
    changes: each((one, at): InstrumentChange & { series: string } => {
      const change = object(one, at), [from, to] = (['from', 'to'] as const).map((end) => periodOf(day(change[end], `${at}.${end}`), every, `${at}.${end}`))
      oneOf(unit)(change.unit, `${at}.unit`)
      return { series: words(change.series, `${at}.series`), value: number(change.value, `${at}.value`), unit, tone: 'neutral', period: overPeriod(key, from, to), ...(unit === 'points' ? { decimals: 2 } : {}) }
    })(range.changes, `${where}.changes`).filter(({ series }) => drawn.has(series)),
  }
})(raw[list], list).filter(({ key }) => OFFERED.has(key))

/** A line as its change since the first period of a range. Nothing where the backend measures no change over it: the two ends are not of one line. */
export function since({ points: all }: Line, { from, changes }: SeriesRange, key: string): SeriesPoint[] {
  const base = all.find(({ date }) => date === from)
  return base && base.value > 0 && changes.some(({ series }) => series === key) ? all.filter(({ date }) => date >= from).map(({ date, value }) => ({ date, value: (value / base.value - 1) * 100 })) : []
}

/** What is worked out of a line, or null: where the line is counted in two ways, or has nothing recent to work with, it is not sent. */
export const measureOf = (raw: Raw, key: string) => { const all = each(object)(raw.measures, 'measures'), at = all.findIndex((one) => one.key === key); return at < 0 ? null : { one: all[at], where: `measures[${at}]` } }

/** What a source gave, with the changes, which are always worked out. */
export const creditsOf = (raw: Raw, names: Readonly<Record<string, string>>, changes: boolean) => sourcesIn(raw.sources, names).map((source) => (changes ? { ...source, figures: [...source.figures, 'changes'], ours: ['changes', ...source.ours] } : source))
