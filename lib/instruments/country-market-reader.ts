import 'server-only'
import { ready } from './answer'
import { apart, count, day, each, headOf, maybe, number, object, oneOf, orNull, refuse, sourcesIn, unitOf, words, type Raw } from './contract'
import { returnPartsIn } from './return-parts-reader'
import { changeShade, WITHOUT_MARKET, type CountriesMarket, type CountryMarket, type DayStep, type DecisionDays, type LargestDays, type MarketMissing } from './countries'
import type { CountryBubble } from './country'
import { placeOf, REGIONS } from './country-places'
import { instrumentHref } from './href'
import { basisIn, dividendsOf, wordsOf } from './market-reader'
import type { MarketRelated, WorldRow } from './markets'
import { moneyWords, oneOfMoney } from './money-words'
import { changesIn, chapterOf, dailyMove, lineOf, peersIn, PERIODS, publishers, withChange } from './moving-reader'
import { closestFirst } from './related'
import type { ChangeBasis, InstrumentUnit } from './view'

/**
 * The one file that knows how the backend speaks of the stock market of a country, which is the line of an index or, where there is
 * none, of a fund: `/study?line=market`, the changes in `/values` and the others around it in `/related`. The changes are in the money
 * asked for. The level of an index is in no money, and stays the published one.
 */

const LINE = 'market'
/** The backend's words for why there is no figure. Any other is one that nobody says here. */
const MISSING: Readonly<Record<string, MarketMissing>> = { no_index: 'no_index', no_rate: 'no_rate', currency_unknown: 'currency_unknown', adjusted_price_input_invalid: 'price_wrong' }
const NOT_READ = 'fx_rates_unavailable'
const reasonOf = (missing: string): MarketMissing => (Object.hasOwn(MISSING, missing) ? MISSING[missing] : 'no_figures')
/** Rates that cannot be read now are a block that did not load, not one without a figure. */
function missingIn(value: unknown, where: string): MarketMissing | null {
  const missing = maybe(words)(value, where)
  if (missing === NOT_READ) throw new Error('The exchange rates cannot be read')
  return missing === null ? null : reasonOf(missing)
}

/** The index or the fund whose line it is. A fund is found by its ticker, is always called one, and is a link only where the answer says that it has a page. */
function followed(value: unknown, where: string) {
  const raw = object(value, where), kind = oneOf('index', 'fund')(raw.kind, `${where}.kind`), id = words(raw.id, `${where}.id`), fund = kind === 'fund'
  const href = !fund ? instrumentHref(kind, id.split(':')[1] ?? refuse(`${where}.id`)) : raw.hasPage === true ? instrumentHref(kind, id) : null
  return { name: words(raw.name, `${where}.name`), href, fund, own: maybe(words)(raw.currency, `${where}.currency`) }
}
const follows = (raw: Raw, where: string) => maybe(followed)(raw.follows, `${where}.follows`)
/** "Qa Shares", "Fund Qa Shares ETF". */
const called = ({ name, fund }: { name: string; fund: boolean }) => (fund ? `Fund ${name}` : name)

/* ---------- /study ---------- */

const FIGURES = { market: 'Stock market', parts: 'Return by source', below_high: 'Below high', usual_day: 'Daily move' }

const NOTHING = { follows: null, basis: null, money: null, own: null, context: null, counted: null, apart: null, value: null, change: null, view: null, days: ready(null), decisions: ready(null), parts: ready(null), sources: [] }
/** One whose fund has a price that is not right: the backend works nothing out from it. */
export const UNPRICED: CountryMarket = { ...NOTHING, missing: 'price_wrong' }
export const NOBODY_AROUND: MarketRelated = { connections: [], held: 0, line: null, counted: '', sources: [] }

/** The days as sent, the largest first. */
function daysIn(raw: Raw): LargestDays {
  const days = object(raw.largestDays, 'largestDays'), since = day(days.since, 'largestDays.since')
  const side = (key: 'best' | 'worst') => each((item, where): DayStep => {
    const one = object(item, where), from = day(one.from, `${where}.from`), to = day(one.to, `${where}.to`), value = number(one.value, `${where}.value`)
    return from >= since && from < to && (key === 'best' ? value > 0 : value < 0) ? { from, to, value } : refuse(where)
  })(days[key], `largestDays.${key}`)
  const holes = maybe(each((item, where) => { const hole = object(item, where), from = day(hole.from, `${where}.from`), to = day(hole.to, `${where}.to`); return from < to ? { from, to } : refuse(where) }))(days.holes, 'largestDays.holes') ?? []
  return { since, holes, best: side('best'), worst: side('worst'), sources: sourcesIn(raw.sources ?? [], { largest_days: 'Largest daily moves' }) }
}

/** How far it moved on the days its central bank decided, and on the others since the first of them. */
function decisionsIn(raw: Raw): DecisionDays {
  const found = object(raw.decisionDays, 'decisionDays'), since = day(found.since, 'decisionDays.since')
  const usual = (key: 'decisions' | 'others') => {
    const where = `decisionDays.${key}`, one = object(found[key], where), size = number(one.usual, `${where}.usual`), days = count(one.days, `${where}.days`)
    return size >= 0 && days > 0 ? { usual: size, days, without: count(one.without, `${where}.without`) } : refuse(where)
  }
  const largest = each((item, where): DayStep => {
    const one = object(item, where), from = day(one.from, `${where}.from`), to = day(one.to, `${where}.to`)
    return from < to && to >= since ? { from, to, value: number(one.value, `${where}.value`) } : refuse(where)
  })(found.largest, 'decisionDays.largest')
  return { since, decisions: usual('decisions'), others: usual('others'), largest, sources: sourcesIn(raw.sources ?? [], { decision_days: 'Moves on rate decisions', meetings: 'Rate decision dates' }) }
}

/** `asked` is the money the reader chose, or null for the market's own. */
export function readCountryMarket(payload: unknown, id: string, asked: string | null): CountryMarket | null {
  const { raw } = headOf(payload, id, 'country'), missing = missingIn(raw.missing, 'missing')
  if (missing === 'no_index') return { ...NOTHING, missing, parts: returnPartsIn('country', raw) }
  if (raw.line !== LINE) refuse('line')
  const of = follows(raw, 'answer'), follow = of && { name: of.name, href: of.href, fund: of.fund }
  if (missing && missing !== 'no_rate') return { ...NOTHING, missing, follows: follow, parts: returnPartsIn('country', raw) }
  // Nobody has said the money of a fund: its changes stand, and are in none.
  const money = of?.fund && !asked ? maybe(words)(raw.currency, 'currency') : words(raw.currency, 'currency'), own = of?.own ?? (asked ? null : money), basis = basisIn(raw.basis, 'basis')
  if (asked && money !== asked) refuse('currency')
  const converted = asked !== null && own !== asked, inMoney = money ? `in ${moneyWords(money)}` : '', context: ChangeBasis = converted ? `${basis}, in ${moneyWords(asked)}` : basis
  const head = { missing, follows: follow, basis, money, own, context, counted: converted ? `In ${moneyWords(asked)}` : null }
  if (missing) return { ...head, apart: null, value: null, change: null, view: null, days: ready(null), decisions: ready(null), parts: returnPartsIn('country', raw), sources: [] }
  if (object(raw.value, 'value').says !== LINE) refuse('value.says')
  const sent = object(raw.unit, 'unit'), level = oneOf('index', 'money')(sent.kind, 'unit.kind') === 'index', unit: InstrumentUnit = level ? { kind: 'index', decimals: 2 } : unitOf(sent, 'unit') ?? refuse('unit')
  const named = wordsOf(context), read = chapterOf(raw, {
    kind: 'country', naming: publishers(maybe(each(object))(raw.sources, 'sources') ?? []), writes: unit, label: 'Stock market', wordsOf: (key, one, where) => { const says = named(key, one, where); return says && key === 'usual_day' ? { ...says, ...dailyMove(converted ? inMoney : undefined) } : says },
    basis: (one, where) => { const says = dividendsOf(one, where); return says === basis ? says : refuse(`${where}.basis`) },
  })
  return {
    ...head, view: read.view, change: read.change, value: { value: read.value, unit, dateLabel: 'Close', date: read.now }, sources: sourcesIn(raw.sources ?? [], FIGURES),
    days: raw.largestDays === undefined ? ready(null) : apart('country', () => daysIn(raw)), decisions: raw.decisionDays === undefined ? ready(null) : apart('country', () => decisionsIn(raw)), parts: returnPartsIn('country', raw),
    apart: [
      ...(of?.fund ? [own ? `The price of a fund in ${moneyWords(own)}, not the country’s own index.` : 'The price of a fund, not the country’s own index. Its currency is not known.'] : []),
      ...(converted ? [`The change includes that of ${own ? `the ${oneOfMoney(own)}` : 'its own currency'} against the ${oneOfMoney(asked)}.`, ...(level ? ['The latest level is the published one, the ones before it are converted.'] : [])] : []),
    ].join(' ') || null,
  }
}

/* ---------- /values ---------- */

const NOT_OLD = 'Not that old'
const SIZES = [['output', 'Output'], ['population', 'Population']] as const
const unitOfSize = (key: string, sent: unknown): InstrumentUnit => (key === 'population' ? { kind: 'count' } : unitOf(sent, 'rows.unit') ?? refuse('rows.unit'))
const slugOf = (id: string) => id.split(':')[1] ?? refuse('rows.instrument')

/** The change of every market in one money. Null when no country has one: `listed` is every country there is, so that each of the others stays and says so. */
export function readCountriesMarket(payload: unknown, money: string, listed: readonly { id: string; name: string }[]): CountriesMarket | null {
  const raw = object(payload, 'answer'), all = each(object)(raw.rows, 'rows'), moves = all.filter(({ line }) => line === LINE), periods = Object.values(PERIODS), sources = sourcesIn(raw.sources, { ...Object.fromEntries(Object.keys(PERIODS).map((key) => [key, 'Stock markets'])), ...Object.fromEntries(SIZES) })
  const none = { set: 'Market' as const, money, periods, date: null, groups: [], none: [], map: { years: [], regions: REGIONS, sizes: [], shades: [], bubbles: [], unplaced: [] }, sources }
  if (missingIn(raw.missing, 'missing') === 'no_rate') return { ...none, missing: 'no_rate' }
  if (!moves.length) return null
  const { names, rows, date } = changesIn({ ...raw, rows: moves }, 'country'), lands = [...new Map([...listed.map(({ id, name }) => [id, name] as const), ...names])]
  const found = new Map<string, { row: WorldRow; marked: boolean; dates: string[] }>()
  for (const { id, figure, newest, raw: one, where } of rows) {
    const missing = maybe(words)(one.missing, `${where}.missing`), basis = basisIn(one.basis, `${where}.basis`), of = follows(one, where), marked = basis === 'with dividends'
    if (!missing && one.currency !== money) refuse(`${where}.currency`)
    const says = [...(of ? [called(of)] : []), ...(marked ? [basis] : [])].join(', ')
    const { row, dates } = found.get(id) ?? { dates: [], row: { key: slugOf(id), id, name: names.find(([own]) => own === id)?.[1] ?? refuse(`${where}.instrument`), href: instrumentHref('country', slugOf(id)), changes: Object.fromEntries(periods.map((period) => [period, null])), ...(says ? { says } : {}) } }
    found.set(id, { marked, dates: newest ? [...dates, newest.date] : dates, row: { ...withChange(row, PERIODS[figure], newest), ...(missing ? { why: missing === NOT_READ ? 'Rate not loaded' : WITHOUT_MARKET[reasonOf(missing)] } : {}) } })
  }
  // The last day of one that is behind the others, said beside its name.
  for (const one of found.values()) { const last = [...one.dates].sort().at(-1); if (last && last !== date) one.row = { ...one.row, date: last } }
  const size = (id: string, figure: string) => { const own = all.find((row) => row.instrument === id && row.figure === figure); return own ? orNull((sent, where) => number(object(sent, where).value, `${where}.value`))(own.newest, 'rows.newest') : null }
  const unplaced = lands.filter(([id]) => !placeOf(slugOf(id)))
  if (unplaced.length) console.error('[country]', `Without a place on the map: ${unplaced.map(([id]) => id).join(', ')}`)
  const bubbles = lands.flatMap(([id, name]): CountryBubble[] => {
    const place = placeOf(slugOf(id)), own = found.get(id)
    return place ? [{
      key: slugOf(id), name, href: instrumentHref('country', slugOf(id)), code: place.code, region: place.region, longitude: place.longitude, latitude: place.latitude, marked: own?.marked ?? false, ...(own?.row.date ? { date: own.row.date } : {}), ...(own?.row.says ? { says: own.row.says } : {}), ...(own?.row.late ? { late: own.row.late } : {}), ...(own?.row.acrossRates ? { acrossRates: own.row.acrossRates } : {}),
      sizes: Object.fromEntries(SIZES.map(([key]) => [key, [size(id, key)]])), shades: Object.fromEntries(periods.map((period) => [period, [own?.row.changes[period] ?? null]])),
      missing: Object.fromEntries(periods.flatMap((period) => (own && own.row.changes[period] !== null ? [] : [[period, own ? own.row.why ?? NOT_OLD : WITHOUT_MARKET.no_figures]]))),
    }] : []
  })
  const sizes = SIZES.flatMap(([key, label]) => { const held = bubbles.flatMap(({ sizes: { [key]: [value] } }) => (value === null ? [] : [value])), total = held.reduce((sum, value) => sum + value, 0); return held.length ? [{ key, label, unit: unitOfSize(key, all.find((row) => row.figure === key)!.unit), totals: [total], most: total }] : [] })
  return {
    ...none, missing: null, date,
    groups: (['without dividends', 'with dividends'] as const).map((basis) => ({ basis, rows: [...found.values()].filter(({ marked }) => marked === (basis === 'with dividends')).map(({ row }) => row).sort((a, b) => a.name.localeCompare(b.name)) })).filter((group) => group.rows.length),
    none: lands.filter(([id]) => !found.has(id)).map(([id, name]) => ({ key: slugOf(id), name, href: instrumentHref('country', slugOf(id)) })).sort((a, b) => a.name.localeCompare(b.name)),
    map: { years: [date], regions: REGIONS, sizes, shades: periods.map((period) => changeShade(period, `in ${moneyWords(money)}`)), bubbles, unplaced: unplaced.map(([id, name]) => ({ key: slugOf(id), name, href: instrumentHref('country', slugOf(id)) })) },
  }
}

/* ---------- /related ---------- */

/** Null while the backend says nothing of what is around a country. One without an index, or without a rate, has nobody around it. */
export function readCountryRelated(payload: unknown, id: string, asked: string | null): MarketRelated | null {
  const { raw } = headOf(payload, id, 'country'), own = orNull(object)(raw.own, 'own')
  if (!own) return null
  if (missingIn(own.missing, 'own.missing')) return NOBODY_AROUND
  if (asked && own.currency !== asked) refuse('own.currency')
  const basis = dividendsOf(object(own.change, 'own.change'), 'own.change'), sources = maybe(each(object))(raw.sources, 'sources') ?? []
  const peers = peersIn(raw, own, {
    kind: 'country', group: (key) => placeOf(slugOf(key))?.region ?? 'Other countries', shortOf: (key) => placeOf(slugOf(key))?.short, naming: publishers(sources), basis: dividendsOf,
    said: (change, peer, where) => { const of = follows(peer, where); return [...(of ? [of.fund ? `fund ${of.name}` : of.name] : []), ...(change.basis && change.basis !== basis ? [change.basis] : [])].join(', ') || null },
  })
  const connections = closestFirst(peers.map(({ connection }) => connection))
  return { connections, held: connections.length, line: lineOf(own.line, 'own.line'), counted: `${basis}, ${asked ? `in ${moneyWords(asked)}` : 'each in its own currency'}`, sources: sourcesIn(sources, { change_1y: 'Related countries' }) }
}
