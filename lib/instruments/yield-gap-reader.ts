import 'server-only'
import { breaksOf, day, each, headOf, holesOf, inPeriods, lateIn, maybe, month, number, object, oneOf, orNull, periodOf, points, refuse, sourcesIn, words, type Read } from './contract'
import { placeOf } from './country-places'
import { linkIn } from './links-reader'
import { hrefOf } from './moving-reader'
import { RECOUNTED, sinceWords } from './recounted'
import type { Connection, InstrumentChange } from './view'
import type { BondsRelated, CountryGap } from './yield-gap'

/**
 * How the backend speaks of two governments' yields: the reading `gap` of `/study?against=`, and `/related?line=`. Both are of
 * the average of each month, with interest counted once a year in every country.
 */
export const LINE = 'ten_year_yield'
const EVERY = 'month'
const monthsTo = (date: string) => Number(date.slice(0, 4)) * 12 + Number(date.slice(5, 7)) - 1
const monthBefore = (month: string, by: number) => { const at = monthsTo(month) - by; return `${Math.floor(at / 12)}-${String(at % 12 + 1).padStart(2, '0')}` }
const shortOf = (id: string, name: string) => placeOf(id.split(':')[1] ?? '')?.short ?? name

const nameIn: Read<{ id: string; name: string }> = (value, where) => {
  const head = object(value, where)
  oneOf('country')(head.kind, `${where}.kind`)
  return { id: words(head.id, `${where}.id`), name: words(head.name, `${where}.name`) }
}

/** Null from a backend that does not know the question: it answers with the country alone. */
export function readCountryGap(payload: unknown, id: string, against: string): CountryGap | null {
  const { raw, name } = headOf(payload, id, 'country'), said = maybe(object)(raw.against, 'against')
  if (!said) return null
  oneOf(LINE)(raw.line, 'line')
  const other = nameIn(said.instrument, 'against.instrument'), missing = orNull(oneOf('no_source', 'not_alike', 'few_in_common'))(said.missing, 'against.missing')
  if (other.id !== against) refuse('against.instrument.id')
  const head = { own: shortOf(id, name), against: shortOf(other.id, other.name), missing }
  if (missing) return { ...head, gap: null }
  oneOf(EVERY)(raw.every, 'every')
  const one = each(object)(raw.measures, 'measures').find(({ key }) => key === 'gap') ?? refuse('measures')
  oneOf('points')(object(one.unit, 'gap.unit').kind, 'gap.unit.kind')
  if (one.against !== against) refuse('gap.against')
  const list = inPeriods(points(one.points, 'gap.points'), EVERY, 'gap.points'), first = list[0].date
  // The ranges are those of this country's own line. It can start before the other's, and end after it: each counts back from the gap's own last month.
  const ends = points(each(object)(raw.series, 'series')[0]?.points, 'series.points').at(-1)!.date, late = monthsTo(ends) - monthsTo(list.at(-1)!.date)
  const ranges = each((item, where) => { const range = object(item, where); return { key: words(range.key, `${where}.key`), from: monthBefore(periodOf(day(range.from, `${where}.from`), EVERY, `${where}.from`), late) } })(raw.ranges, 'ranges')
  return { ...head, gap: {
    series: { key: 'gap', label: 'Gap', points: list, ...breaksOf(one, 'gap', EVERY) }, gaps: holesOf(one.holes, 'gap.holes', EVERY),
    ranges: ranges.filter(({ key, from }) => key === 'All' || from >= first).map(({ key, from }) => ({ key, from: from > first ? from : first, changes: [] })),
  } }
}

const lineIn = orNull((value, where) => each(orNull(number))(object(value, where).values, `${where}.values`))
const changeIn = orNull((value, where): InstrumentChange => { const raw = object(value, where); return { value: number(raw.value, `${where}.value`), unit: oneOf('points')(raw.unit, `${where}.unit`), decimals: 2, period: 'in 12 months', ...lateIn('1Y', month(raw.from, `${where}.from`), month(raw.to, `${where}.to`)), tone: 'neutral' } })

/** Null from a backend that does not know the question: it answers on the country's stock market. */
export function readBondsRelated(payload: unknown, id: string): BondsRelated | null {
  const { raw, name } = headOf(payload, id, 'country')
  if (maybe(words)(raw.line, 'line') === null) return null
  oneOf(LINE)(raw.line, 'line')
  const missing = orNull(oneOf('no_source', 'not_monthly', 'ended', 'few_countries'))(raw.missing, 'missing'), own = shortOf(id, name)
  if (missing) return { own, missing, connections: [], line: null, from: null, to: null, sources: [] }
  const connections = each((item, where): Connection => {
    const peer = object(item, where), { id: key, name: called } = nameIn(peer.instrument, `${where}.instrument`), change = changeIn(peer.change, `${where}.change`), mini = lineIn(peer.line, `${where}.line`), { breaks } = breaksOf(peer, where, EVERY), link = orNull(linkIn)(peer.link, `${where}.link`)
    return {
      key, kind: 'country', name: called, short: shortOf(key, called), href: hrefOf('country', key), group: placeOf(key.split(':')[1])?.region ?? 'Other countries',
      ...(link ? { link } : {}), basis: [link ? `${link.rows} months` : 'did not move', ...(breaks && !change ? [`${RECOUNTED} ${sinceWords(breaks)}`] : [])].join(', '), ...(mini ? { mini } : {}), ...(change ? { change } : {}),
    }
  })(raw.peers, 'peers')
  const mine = object(raw.own, 'own'), line = lineIn(mine.line, 'own.line'), { breaks } = breaksOf(mine, 'own', EVERY)
  return { own, missing, connections, line, ...(breaks && !line ? { recounted: breaks } : {}), from: month(raw.tiedFrom, 'tiedFrom'), to: month(raw.tiedTo, 'tiedTo'), sources: sourcesIn(raw.sources, { change_1y: 'Related government bonds' }) }
}
