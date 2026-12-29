import 'server-only'
import { count, day, each, number, object, oneOf, orNull, refuse, words, type Read } from './contract'
import { instrumentHref } from './href'
import type { Factor, Link, LinkRange, Links } from './links'

const within: Read<number> = (value, where) => { const read = number(value, where); return Math.abs(read) <= 1 ? read : refuse(where) }
/** A link and where it lies. Both ends or neither, with the link between them. */
const rangeIn: Read<LinkRange> = (sent, where) => {
  const raw = object(sent, where), value = within(raw.value, `${where}.value`), low = orNull(within)(raw.low, `${where}.low`), high = orNull(within)(raw.high, `${where}.high`), right = orNull(count)(raw.right, `${where}.right`)
  if ((low === null) !== (high === null) || (low === null) !== (right === null) || (low !== null && high !== null && (low > value || value > high))) refuse(where)
  return { value, low, high, right }
}
/** `link` of any answer: how closely two lines moved together, its range and its luck. */
export const linkIn: Read<Link> = (sent, where) => {
  const raw = object(sent, where), luck = orNull(number)(raw.luck, `${where}.luck`), compared = orNull(count)(raw.compared, `${where}.compared`)
  if ((luck === null) !== (compared === null) || (luck !== null && (luck <= 0 || luck > 100))) refuse(`${where}.luck`)
  return { ...rangeIn(sent, where), luck, compared, rows: count(raw.rows, `${where}.rows`), cases: orNull(count)(raw.cases, `${where}.cases`) }
}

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
    // Null when all the changes of one of the two are the same.
    const windows = each((item, at) => { const window = object(item, at); return { key: oneOf('1Y', '3Y', '10Y')(window.key, `${at}.key`), link: orNull(linkIn)(window.link, `${at}.link`) } })(one.windows, `${where}.windows`).flatMap(({ key, link }) => (link ? [{ key, link }] : []))
    const line = each((item, at) => { const point = object(item, at); return { date: day(point.date, `${at}.date`), link: orNull(rangeIn)(point.link, `${at}.link`) } })(one.through, `${where}.through`).flatMap(({ date, link }) => (link ? [{ date, ...link }] : []))
    const rights = line.flatMap(({ right }) => right ?? [])
    const weeks = object(one.weeks, `${where}.weeks`), dates = each(day)(weeks.dates, `${where}.weeks.dates`), moves = same(dates.length)
    if (windows.some(({ link }) => link.rows > dates.length)) refuse(`${where}.windows`)
    return {
      ...head, axis: { label: head.name, unit: WEEKLY, signed: true },
      link: Object.fromEntries(windows.map(({ key, link }) => [key, link])),
      weeks: { dates, own: moves(weeks.own, `${where}.weeks.own`), other: moves(weeks.other, `${where}.weeks.other`) },
      through: { series: { key: head.key, label: 'Correlation', points: line.map(({ date, value }) => ({ date, value })) }, range: line.flatMap(({ date, low, high }) => (low === null || high === null ? [] : [{ date, low, high }])), right: rights.length ? Math.min(...rights) : null },
    }
  })(others, 'others').filter(({ link }) => Object.keys(link).length)
  if (!factors.length) return null
  return { ownAxis: { label: own, unit: WEEKLY, signed: true }, windows: Object.entries(WINDOW).map(([key, label]) => ({ key, label })).filter(({ key }) => factors.some((factor) => factor.link[key])), factors }
}
