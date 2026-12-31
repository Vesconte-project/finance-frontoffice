import { earlyWords } from './indicator'
import type { MarketStudy } from './markets'
import type { InstrumentDate, InstrumentSeries, InstrumentUnit, SeriesGap, SeriesRange } from './view'

/**
 * The extra yield of company bonds in two parts, for the months that both lines have: what expected defaults explain,
 * which is the extra yield less the other part, and what they do not, as its source sends it. The second can be under
 * zero, so the two are lines and never stand one on the other. Every word about them is here.
 */
export type YieldBreakdown = {
  series: readonly [explained: InstrumentSeries, rest: InstrumentSeries]
  unit: InstrumentUnit
  ranges: readonly SeriesRange[]
  gaps: readonly SeriesGap[]
  /** The newest month of both. */
  month: InstrumentDate
  /** The month of an early estimate, where the source marks one. */
  early?: InstrumentDate
}

export const EXPLAINED = 'Explained by defaults', NOT_EXPLAINED = 'Not explained by defaults'
const monthAfter = (month: InstrumentDate) => { const [year, number] = month.split('-').map(Number); return number === 12 ? `${year + 1}-01` : `${year}-${String(number + 1).padStart(2, '0')}` }

/**
 * Null where it cannot be told: without both lines, or where a line has months left out and nothing says so. An answer
 * thinned for its size is such a one. Drawn, it would join months that are far apart, and call "not published" what is.
 */
export function breakdownOf({ chapter, value, early }: Pick<MarketStudy, 'chapter' | 'value' | 'early'>): YieldBreakdown | null {
  const view = chapter?.view, whole = view?.series[0], rest = view?.measures.find(({ key }) => key === 'excess_premium')
  if (!view || !whole || !rest) return null
  const lines = [{ points: whole.points, gaps: view.gaps ?? [] }, { points: rest.points, gaps: rest.gaps ?? [] }].map(({ points, gaps }) => ({ gaps, at: new Map(points.map((point) => [point.date, point.value])) }))
  const [ofWhole, ofRest] = lines, months = whole.points.map(({ date }) => date).filter((date) => ofRest.at.has(date))
  if (months.length < 2) return null
  const first = months[0], last = months[months.length - 1], both = new Set(months), gaps: SeriesGap[] = []
  let open: SeriesGap | null = null
  for (let month = first; month <= last; month = monthAfter(month)) {
    if (both.has(month)) { open = null; continue }
    const said = lines.flatMap(({ at, gaps }) => (at.has(month) ? [] : [gaps.find(({ from, to }) => month >= from && month <= to)]))
    if (said.some((gap) => !gap)) return null
    if (open) open.to = month
    else gaps.push(open = { from: month, to: month, reason: said[0]!.reason })
  }
  const starts = view.ranges.map(({ key, from }) => ({ key, from: from < first ? first : from, changes: [] }))
  return {
    series: [
      { key: 'explained', label: EXPLAINED, points: months.map((date) => ({ date, value: Number((ofWhole.at.get(date)! - ofRest.at.get(date)!).toFixed(6)) })) },
      { key: 'rest', label: NOT_EXPLAINED, points: months.map((date) => ({ date, value: ofRest.at.get(date)! })) },
    ],
    // Of the ranges that begin with the lines, the last is all of them.
    unit: view.unit, gaps, month: last, ranges: starts.filter(({ from }, index) => from < last && (from !== first || index === starts.length - 1)),
    ...(early && value?.date ? { early: value.date } : {}),
  }
}

/** Whose split it is, in whose words, and what a part under zero says. */
export const breakdownNote = ({ month, early }: Pick<YieldBreakdown, 'month' | 'early'>): string => [
  'From a model by Federal Reserve staff and co-authors, who can revise every past month. They call the part not explained by defaults the “excess bond premium”; the other part is the extra yield less that premium. A premium below zero means that companies paid less than expected defaults alone explain.',
  ...(early === month ? [earlyWords('The extra yield', month)] : []),
].join(' ')
