import 'server-only'
import { count, day, each, flag, maybe, number, object, oneOf, orNull, refuse, words, type Raw, type Read } from './contract'
import { instrumentHref } from './href'
import type { Factor, Fifth, Fifths, Link, LinkRange, Links, LinksThrough, OwnMoves, RangedLink, Stretch } from './links'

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

/** `others` and `moves` of `/exposure`: what a fund, an index or a coin moved with, by weekly changes. */

/** What each fund that others are measured against stands for. One that is not here has its own name. */
const STANDS_FOR: Readonly<Record<string, string>> = {
  SPY: 'Large US companies', IWM: 'Smaller US companies', VGK: 'European companies', EWJ: 'Japanese companies', MCHI: 'Chinese companies',
  QQQ: 'Largest Nasdaq companies', TLT: 'Long US government bonds', AGG: 'US bonds', DBC: 'Commodities', GLD: 'Gold',
}
const WINDOW = { '1Y': '1 year', '3Y': '3 years', '10Y': '10 years' } as const
const windowKey = oneOf('1Y', '3Y', '10Y')
/** The first week that both have can end a little after the ten years begin: an exchange was closed. Only one that is later than that began later. */
const LATE_DAYS = 31
/** By dates: how many weeks there are also falls with each that an exchange was closed. */
const sinceIn = (dates: readonly string[]) => {
  if (!dates.length) return null
  const start = new Date(dates[dates.length - 1])
  start.setUTCFullYear(start.getUTCFullYear() - 10)
  return Date.parse(dates[0]) - start.getTime() > LATE_DAYS * 86_400_000 ? dates[0].slice(0, 7) : null
}
const BASIS = { from_yield: 'worked out from its yield', without_dividends: 'without dividends', with_dividends: 'with dividends' } as const

const headIn: Read<Pick<Factor, 'key' | 'code' | 'name' | 'href'>> = (value, where) => {
  const raw = object(value, where), id = words(raw.id, `${where}.id`), name = orNull(words)(raw.name, `${where}.name`)
  if (oneOf('fund', 'currency')(raw.kind, `${where}.kind`) === 'fund') { const code = id.toUpperCase(); return { key: code, code, name: STANDS_FOR[code] ?? name ?? code, href: instrumentHref('fund', code) } }
  return { key: id, code: 'against other currencies', name: name ?? refuse(`${where}.name`), href: instrumentHref('currency', id.split(':')[1] ?? refuse(`${where}.id`)) }
}

const fifthIn: Read<Fifth> = (sent, where) => {
  const raw = object(sent, where), low = number(raw.low, `${where}.low`), high = number(raw.high, `${where}.high`)
  return low <= high ? { weeks: count(raw.weeks, `${where}.weeks`), average: number(raw.average, `${where}.average`), low, high } : refuse(where)
}
const fifthsIn = (raw: Raw, where: string): Fifths | null => {
  const worst = maybe(fifthIn)(raw.worst, `${where}.worst`), best = maybe(fifthIn)(raw.best, `${where}.best`)
  if (worst && best) return { worst, best }
  return worst || best ? refuse(where) : null
}
const rangedIn = (raw: Raw, link: Link, where: string): RangedLink => ({ link, acrossZero: maybe(flag)(raw.acrossZero, `${where}.acrossZero`) })
const stretchIn: Read<Stretch> = (sent, where) => {
  const raw = object(sent, where), firstYear = count(raw.firstYear, `${where}.firstYear`), lastYear = count(raw.lastYear, `${where}.lastYear`)
  if (firstYear > lastYear) refuse(where)
  return { ...rangedIn(raw, linkIn(raw.link, `${where}.link`), where), firstYear, lastYear, from: day(raw.from, `${where}.from`), to: day(raw.to, `${where}.to`), standIn: flag(raw.standIn, `${where}.standIn`) }
}
const standInIn: Read<NonNullable<Factor['standIn']>> = (sent, where) => {
  const raw = object(sent, where), line = orNull(words)(raw.line, `${where}.line`)
  return { kind: words(raw.kind, `${where}.kind`), name: words(raw.name, `${where}.name`), before: count(raw.before, `${where}.before`), basis: [line?.replace(/^(\d+)Y$/i, '$1-year'), BASIS[oneOf('from_yield', 'without_dividends', 'with_dividends')(raw.basis, `${where}.basis`)]].filter(Boolean).join(', ') }
}

/** Of the same question, in the money this answer was counted in. */
const addressOf = (answer: Raw) => {
  const id = words(object(answer.instrument, 'instrument').id, 'instrument.id'), currency = maybe(words)(answer.currency, 'currency')
  return `/api/instruments/${encodeURIComponent(id)}/moved-with${currency ? `?currency=${encodeURIComponent(currency)}` : ''}`
}

/** `through` and `weeks` of each of `others`. */
export function throughIn(payload: unknown, id: string): LinksThrough {
  const answer = object(payload, 'answer')
  if (object(answer.instrument, 'instrument').id !== id) refuse('instrument.id')
  return Object.fromEntries(each((value, where) => {
    const one = object(value, where), weeks = object(one.weeks, `${where}.weeks`), dates = each(day)(weeks.dates, `${where}.weeks.dates`)
    const moves: Read<number[]> = (sent, at) => { const read = each(number)(sent, at); return read.length === dates.length ? read : refuse(at) }
    const line = each((item, at) => { const point = object(item, at), link = orNull(rangeIn)(point.link, `${at}.link`), date = day(point.date, `${at}.date`); return link && { date, ...link } })(one.through, `${where}.through`).flatMap((point) => point ?? [])
    const rights = line.flatMap(({ right }) => right ?? [])
    return [headIn(one.instrument, `${where}.instrument`).key, {
      points: line.map(({ date, value }) => ({ date, value })), range: line.flatMap(({ date, low, high }) => (low === null || high === null ? [] : [{ date, low, high }])), right: rights.length ? Math.min(...rights) : null,
      weeks: { dates, own: moves(weeks.own, `${where}.weeks.own`), other: moves(weeks.other, `${where}.weeks.other`) },
    }] as const
  })(answer.others, 'others'))
}

/** Null when it was measured against nothing. */
export function linksIn(answer: Raw, own: string): Links | null {
  const factors = each((value, where): Factor => {
    const one = object(value, where)
    // A link is null when all the changes of one of the two are the same.
    const windows = each((item, at) => {
      const raw = object(item, at), link = orNull(linkIn)(raw.link, `${at}.link`)
      return [windowKey(raw.key, `${at}.key`), link && { ...rangedIn(raw, link, at), moves: fifthsIn(raw, at) }] as const
    })(one.windows, `${where}.windows`).flatMap(([key, found]) => (found ? [[key, found] as const] : []))
    const earlier = maybe(each(stretchIn))(one.earlier, `${where}.earlier`) ?? [], standIn = maybe(standInIn)(one.standIn, `${where}.standIn`)
    if (earlier.some((stretch) => stretch.standIn) !== Boolean(standIn)) refuse(`${where}.standIn`)
    const dates = maybe((sent, at) => each(day)(object(sent, at).dates, `${at}.dates`))(one.weeks, `${where}.weeks`) ?? []
    return { ...headIn(one.instrument, `${where}.instrument`), windows: Object.fromEntries(windows), earlier, standIn, since: sinceIn(dates) }
  })(answer.others, 'others').filter(({ windows }) => Object.keys(windows).length)
  if (!factors.length) return null
  const moves = (maybe(each((value, where) => {
    const raw = object(value, where)
    return [windowKey(raw.key, `${where}.key`), { weeks: count(raw.weeks, `${where}.weeks`), from: orNull(day)(raw.from, `${where}.from`), to: orNull(day)(raw.to, `${where}.to`), moves: fifthsIn(raw, where), unmeasured: maybe(words)(raw.missing, `${where}.missing`) !== null } satisfies OwnMoves] as const
  }))(answer.moves, 'moves') ?? [])
  return { own, windows: Object.entries(WINDOW).map(([key, label]) => ({ key, label })).filter(({ key }) => factors.some(({ windows }) => windows[key])), moves: Object.fromEntries(moves), factors, address: addressOf(answer) }
}
