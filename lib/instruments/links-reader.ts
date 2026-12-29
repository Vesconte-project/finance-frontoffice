import 'server-only'
import { count, day, each, maybe, number, object, oneOf, orNull, refuse, words, type Read } from './contract'
import { instrumentHref } from './href'
import type { Factor, Link, Links } from './links'

/** `others` of `/exposure`: what a fund or a coin moved with, by weekly changes. */

/** What each fund that others are measured against stands for. One that is not here has its own name. */
const STANDS_FOR: Readonly<Record<string, string>> = {
  SPY: 'Large US companies', IWM: 'Smaller US companies', VGK: 'European companies', EWJ: 'Japanese companies', MCHI: 'Chinese companies',
  QQQ: 'Largest Nasdaq companies', TLT: 'Long US government bonds', AGG: 'US bonds', DBC: 'Commodities', GLD: 'Gold',
}
const WINDOW = { '1Y': '1 year', '3Y': '3 years', '10Y': '10 years' } as const
const WEEKLY = { kind: 'percent' } as const
const same = (rows: number): Read<number[]> => (value, where) => { const read = each(number)(value, where); return read.length === rows ? read : refuse(where) }

const headIn: Read<Pick<Factor, 'key' | 'code' | 'name' | 'href'>> = (value, where) => {
  const raw = object(value, where), id = words(raw.id, `${where}.id`), name = orNull(words)(raw.name, `${where}.name`)
  if (oneOf('fund', 'currency')(raw.kind, `${where}.kind`) === 'fund') { const code = id.toUpperCase(); return { key: code, code, name: STANDS_FOR[code] ?? name ?? code, href: instrumentHref('fund', code) } }
  return { key: id, code: 'against other currencies', name: name ?? refuse(`${where}.name`), href: instrumentHref('currency', id.split(':')[1] ?? refuse(`${where}.id`)) }
}

/** Null when it was measured against nothing. */
export function linksIn(others: unknown, own: string): Links | null {
  const factors = each((value, where): Factor => {
    const one = object(value, where), head = headIn(one.instrument, `${where}.instrument`)
    const windows = each((item, at): Link & { key: keyof typeof WINDOW } => {
      const window = object(item, at), tie = number(window.tie, `${at}.tie`), low = maybe(number)(window.low, `${at}.low`), high = maybe(number)(window.high, `${at}.high`)
      if ((low === null) !== (high === null) || (low !== null && high !== null && (low > tie || tie > high))) refuse(at)
      return { key: oneOf('1Y', '3Y', '10Y')(window.key, `${at}.key`), tie, weeks: count(window.weeks, `${at}.weeks`), ...(low !== null && high !== null ? { low, high } : {}) }
    })(one.windows, `${where}.windows`)
    const line = each((item, at) => { const point = object(item, at); return { date: day(point.date, `${at}.date`), value: number(point.tie, `${at}.tie`), low: number(point.low, `${at}.low`), high: number(point.high, `${at}.high`) } })(one.through, `${where}.through`)
    const weeks = object(one.weeks, `${where}.weeks`), dates = each(day)(weeks.dates, `${where}.weeks.dates`), moves = same(dates.length)
    if (!windows.length || windows.some((window) => window.weeks > dates.length)) refuse(`${where}.windows`)
    return {
      ...head, axis: { label: head.name, unit: WEEKLY, signed: true },
      link: Object.fromEntries(windows.map(({ key, ...window }) => [key, window])),
      weeks: { dates, own: moves(weeks.own, `${where}.weeks.own`), other: moves(weeks.other, `${where}.weeks.other`) },
      through: { series: { key: head.key, label: 'Correlation', points: line.map(({ date, value }) => ({ date, value })) }, range: line.map(({ date, low, high }) => ({ date, low, high })) },
    }
  })(others, 'others')
  if (!factors.length) return null
  return { ownAxis: { label: own, unit: WEEKLY, signed: true }, windows: Object.entries(WINDOW).map(([key, label]) => ({ key, label })).filter(({ key }) => factors.some((factor) => factor.link[key])), factors }
}
