import 'server-only'
import { count, day, each, flag, headOf, maybe, month, number, object, oneOf, orNull, refuse, sourcesIn, words, type Raw } from './contract'
import { MIDDLE_CHANGE, type CurrencyChanges, type CurrencyRelated, type CurrencyShares, type CurrencyStudy, type CurrencyUsers, type MonthsOf, type NoFigure, type ShareMarket } from './currencies'
import { formatInstrumentDate, formatInstrumentValue } from './format'
import { instrumentHref } from './href'
import { DIVIDENDS } from './markets'
import { moneyWords, oneOfMoney } from './money-words'
import { binsOf, changesIn, chapterOf, dailyMove, hrefOf, lineOf, outlinesOf, peersIn, PERIODS, publishers } from './moving-reader'
import type { InstrumentUnit, RankedRow } from './view'

/**
 * The one file that knows how the backend speaks of currencies: `/study` for one in the reader's money, `/values` for all of them
 * in one, `/related` for those that move with it, `/exposure` for what stock markets did in its months, `/links` for the countries that have it. It sends codes and figures; the words are written here, and nothing is worked out.
 */

const NONE = oneOf<NoFigure>('no_rate', 'no_basket')
const FIGURES = { rate: 'Exchange rate', basket: 'Trade basket', real_basket: 'After inflation', rate_gap: 'Policy rate gap' }
const CHANGES = Object.fromEntries(Object.keys(PERIODS).map((key) => [key, 'Change by currency'])), AROUND = { change_1y: 'Related currencies' }

/* ---------- What each thing is called ---------- */

/** Within a sentence: "euro", but "Swiss franc". */
const within = (name: string) => (name.includes(' ') ? name : name.toLowerCase())
function wordsOf(key: string, one: Raw, where: string, money: string): { label: string; name: string; unit: InstrumentUnit } | null {
  switch (key) {
    case 'usual_day': return dailyMove()
    case 'real_basket': return { label: 'After inflation', name: `Trade basket after inflation, ${baseOf(one.unit, `${where}.unit`)}`, unit: { kind: 'index', decimals: 1 } }
    case 'rate_gap': return { label: 'Policy rate gap', name: `Policy rate less that of the ${oneOfMoney(money)}`, unit: { kind: 'points' } }
    default: return null
  }
}
/** The year an index is counted from: "2020 = 100". */
function baseOf(value: unknown, where: string): string {
  const unit = object(value, where)
  oneOf('index')(unit.kind, `${where}.kind`)
  return `${words(unit.base, `${where}.base`)} = 100`
}

/* ---------- /study ---------- */

/** What a page asks for: the currency's own code, which the search list knows, and the reader's money. */
export type ReadIn = { code: string | null; money: string }

export function readCurrencyStudy(payload: unknown, id: string, { code, money }: ReadIn): CurrencyStudy | null {
  const { raw, name } = headOf(payload, id, 'currency'), missing = orNull(NONE)(raw.missing, 'missing')
  if (missing) return { name, line: 'Currency', missing, value: null, change: null, chapter: null, levels: null, basket: missing === 'no_basket' ? false : null, sources: [] }
  const basket = oneOf('rate', 'basket')(object(raw.value, 'value').says, 'value.says') === 'basket', sent = object(raw.unit, 'unit')
  if (!basket && (oneOf('money')(sent.kind, 'unit.kind') !== 'money' || sent.currency !== money)) refuse('unit.currency')
  const unit: InstrumentUnit = basket ? { kind: 'index', decimals: 1 } : { kind: 'rate', currency: money }, own = within(name), pair = `${moneyWords(money)} for 1 ${own}`
  const { now, value, line, view, change } = chapterOf(raw, { kind: 'currency', naming: publishers(raw.sources), writes: unit, label: basket ? 'Trade basket' : 'Rate', wordsOf: (key, one, where) => wordsOf(key, one, where, money) })
  return {
    name, missing, line: basket ? `Trade basket, ${baseOf(sent, 'unit')}` : 'Currency', change,
    value: { value, unit, date: now, dateLabel: basket ? 'Daily index' : 'Daily rate', ...(basket ? {} : { lead: `1 ${code ?? own} =` }) },
    chapter: { context: basket ? 'against its trade basket' : pair, view },
    levels: { value, date: now, unit, of: basket ? 'Trade basket' : pair[0].toUpperCase() + pair.slice(1), rows: outlinesOf(binsOf(line[0].date)(raw.levels, 'levels'), value) },
    basket: raw.lines === undefined ? null : each((item, where) => words(object(item, where).key, `${where}.key`))(raw.lines, 'lines').includes('basket'),
    sources: sourcesIn(raw.sources, FIGURES),
  }
}

/* ---------- /values ---------- */

export function readCurrencyChanges(payload: unknown): CurrencyChanges {
  const raw = object(payload, 'answer'), missing = maybe(NONE)(raw.missing, 'missing'), naming = publishers(raw.sources)
  if (missing) return { missing, periods: {}, date: null, sources: [] }
  const { names, rows, date } = changesIn(raw, 'currency')
  const list = (figure: string) => names.map(([id, name]): RankedRow => {
    const newest = rows.find((row) => row.id === id && row.figure === figure)?.newest, head = { key: id, name, href: hrefOf('currency', id) }
    if (!newest) return { ...head, value: null, missing: 'Not published' }
    const basis = [...(newest.late ? [newest.late] : []), ...(newest.date === date ? [] : [`to ${formatInstrumentDate(newest.date)}`]), ...(newest.by ? [naming(newest.by)] : [])].join(', ')
    return { ...head, value: newest.value, ...(basis ? { basis } : {}) }
  }).sort((a, b) => (b.value ?? -Infinity) - (a.value ?? -Infinity) || 0)
  return { missing, date, periods: Object.fromEntries(Object.entries(PERIODS).map(([figure, period]) => [period, list(figure)])), sources: sourcesIn(raw.sources, CHANGES) }
}

/* ---------- /related ---------- */

export function readCurrencyRelated(payload: unknown, id: string, { money, codes }: { money: string; codes: ReadonlyMap<string, string> }): CurrencyRelated {
  const { raw } = headOf(payload, id, 'currency'), own = object(raw.own, 'own')
  if (orNull(NONE)(own.missing, 'own.missing')) return { connections: [], line: null, own: true, still: [], sources: [] }
  const basket = maybe(oneOf('basket'))(own.against, 'own.against') === 'basket', counted = basket ? 'its trade basket' : moneyWords(money)
  if (!basket && own.currency !== money) refuse('own.currency')
  const peers = peersIn(raw, own, { kind: 'currency', group: 'Currencies', naming: publishers(raw.sources), basis: () => `price, in ${counted}`, shortOf: (id) => codes.get(id) })
  return { connections: peers.flatMap(({ connection }) => (connection ? [connection] : [])), line: lineOf(own.line, 'own.line'), own: !peers.some(({ why }) => why === 'own_held'), still: peers.filter(({ why }) => why === 'held').map(({ name }) => name), sources: sourcesIn(raw.sources, AROUND) }
}

/* ---------- /links ---------- */

/** The countries the registry says have this money. */
export function readCurrencyUsers(payload: unknown, id: string): CurrencyUsers {
  return each((item, where) => {
    const link = object(item, where), one = object(link.instrument, `${where}.instrument`)
    oneOf('same_currency')(link.basis, `${where}.basis`)
    oneOf('country')(one.kind, `${where}.instrument.kind`)
    return { name: words(one.name, `${where}.instrument.name`), href: instrumentHref('country', words(one.id, `${where}.instrument.id`).split(':')[1] ?? refuse('instrument')) }
  })(headOf(payload, id, 'currency').raw.links, 'links')
}

/* ---------- /exposure ---------- */

const NO_SHARES: Readonly<Record<string, string>> = { held: 'Held currency', no_basket: 'No trade basket', no_rate: 'No rate', no_market: 'No stock market' }
const NOT_KNOWN = 'Not known'
/** The words of a code. One that the backend has before the page does costs its own line, and is logged. */
function said(known: Readonly<Record<string, string>>, code: string, of: string): string | null {
  if (Object.hasOwn(known, code)) return known[code]
  console.error('[currency]', `${of} without words here: ${code}`)
  return null
}

/** The backend tells the sides apart before anything is rounded: two middles that the page writes the same have no better side. */
function shareMarket(value: unknown, where: string): ShareMarket {
  const one = object(value, where), head = object(one.instrument, `${where}.instrument`), id = words(head.id, `${where}.instrument.id`)
  oneOf('index')(head.kind, `${where}.instrument.kind`)
  const missing = maybe(words)(one.missing, `${where}.missing`), basis = maybe(words)(one.basis, `${where}.basis`)
  const market = { key: id, name: words(head.name, `${where}.instrument.name`), href: hrefOf('index', id), money: moneyWords(words(one.currency, `${where}.currency`)), basis: basis === null ? null : said(DIVIDENDS, basis, 'A way of counting') as ShareMarket['basis'] }
  if (missing) return { ...market, missing: said({ few_months: 'Too few months' }, missing, 'A reason for no figures of a market') ?? NOT_KNOWN, months: null }
  const side = (key: 'rose' | 'fell'): MonthsOf => { const raw = object(one[key], `${where}.${key}`); return { months: count(raw.months, `${where}.${key}.months`), middle: number(raw.middle, `${where}.${key}.middle`) } }
  const since = month(one.since, `${where}.since`), until = month(one.until, `${where}.until`), rose = side('rose'), fell = side('fell')
  const apart = flag(one.stands, `${where}.stands`) && formatInstrumentValue(rose.middle, MIDDLE_CHANGE) !== formatInstrumentValue(fell.middle, MIDDLE_CHANGE)
  if (until < since) refuse(`${where}.until`)
  return { ...market, missing: null, months: { since, until, leftOut: count(one.leftOut, `${where}.leftOut`), rose, fell, better: !apart ? null : rose.middle > fell.middle ? 'rose' : 'fell' } }
}

/** Null for a backend that has neither the markets nor a reason for none: it does not know the question. */
export function readCurrencyShares(payload: unknown, id: string): CurrencyShares | null {
  const { raw } = headOf(payload, id, 'currency'), shares = maybe(object)(raw.shares, 'shares'), why = maybe(words)(raw.noShares, 'noShares')
  const sources = sourcesIn(raw.sources ?? [], { shares: 'Stock markets by month' })
  if (shares && why) refuse('noShares')
  if (shares) { const markets = each(shareMarket)(shares.markets, 'shares.markets'); return { markets: markets.length ? markets : refuse('shares.markets'), none: null, sources } }
  if (!why) return null
  if (why !== 'held') return { markets: [], none: { reason: said(NO_SHARES, why, 'A reason for no stock markets') ?? NOT_KNOWN, note: null }, sources }
  const to = oneOfMoney(oneOf('USD', 'EUR')(raw.heldTo, 'heldTo')), since = day(raw.heldSince, 'heldSince').slice(0, 4)
  return { markets: [], none: { reason: NO_SHARES.held, note: `It was held to the ${to} for most of the time since ${since}. How it moved was then mostly how the ${to} moved.` }, sources }
}
