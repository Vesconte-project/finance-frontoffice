import 'server-only'
import { each, headOf, maybe, number, object, oneOf, orNull, refuse, sourcesIn, unitOf, words, type Raw } from './contract'
import { changeShade, type CountriesMarket, type CountryMarket } from './countries'
import type { CountryBubble } from './country'
import { placeOf, REGIONS } from './country-places'
import { instrumentHref } from './href'
import { basisIn, dividendsOf, wordsOf } from './market-reader'
import type { MarketRelated, WorldRow } from './markets'
import { moneyWords, oneOfMoney } from './money-words'
import { changesIn, chapterOf, dailyMove, lineOf, peersIn, PERIODS, publishers } from './moving-reader'
import type { ChangeBasis, InstrumentUnit } from './view'

/**
 * The one file that knows how the backend speaks of the stock market of a country, which is the line of an index or, where there is
 * none, of a fund: `/study?line=market`, the changes in `/values` and the others around it in `/related`. The changes are in the money
 * asked for. The level of an index is in no money, and stays the published one.
 */

const LINE = 'market'
/** Why there is no figure. Rates that cannot be read now are a block that did not load, not one without a figure. */
function missingIn(value: unknown, where: string): CountryMarket['missing'] {
  const missing = maybe(words)(value, where)
  if (missing === 'fx_rates_unavailable') throw new Error('The exchange rates cannot be read')
  // One whose index has no price that may be shown today has none to show.
  if (missing === null) return null
  if (missing === 'no_source') return 'no_index'
  // A reason without words here is one without figures now.
  return (['no_index', 'no_rate', 'currency_unknown'] as const).find((known) => known === missing) ?? 'no_price'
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

const FIGURES = { market: 'Stock market', below_high: 'Below high', usual_day: 'Daily move' }

const NOTHING = { follows: null, basis: null, money: null, own: null, context: null, counted: null, apart: null, value: null, change: null, view: null, sources: [] }
/** A market whose prices are not right now: what the backend refuses to work out from them. */
export const UNPRICED: CountryMarket = { ...NOTHING, missing: 'no_price' }
export const NOBODY_AROUND: MarketRelated = { connections: [], held: 0, line: null, counted: '', sources: [] }

/** `asked` is the money the reader chose, or null for the market's own. */
export function readCountryMarket(payload: unknown, id: string, asked: string | null): CountryMarket | null {
  const { raw } = headOf(payload, id, 'country'), missing = missingIn(raw.missing, 'missing')
  if (missing === 'no_index') return { ...NOTHING, missing }
  if (raw.line !== LINE) refuse('line')
  const of = follows(raw, 'answer'), follow = of && { name: of.name, href: of.href, fund: of.fund }
  // A price in a money nobody has said is no price to show.
  if (missing === 'currency_unknown' || ((raw.currency ?? null) === null && of?.fund)) return { ...NOTHING, missing: 'currency_unknown', follows: follow }
  const money = words(raw.currency, 'currency'), own = of?.own ?? (asked ? null : money), basis = basisIn(raw.basis, 'basis')
  if (asked && money !== asked) refuse('currency')
  const converted = asked !== null && own !== asked, inMoney = `in ${moneyWords(money)}`, context: ChangeBasis = converted ? `${basis}, in ${moneyWords(money)}` : basis
  const head = { missing, follows: follow, basis, money, own, context, counted: converted ? `In ${moneyWords(money)}` : null }
  if (missing) return { ...head, apart: null, value: null, change: null, view: null, sources: [] }
  if (object(raw.value, 'value').says !== LINE) refuse('value.says')
  const sent = object(raw.unit, 'unit'), level = oneOf('index', 'money')(sent.kind, 'unit.kind') === 'index', unit: InstrumentUnit = level ? { kind: 'index', decimals: 2 } : unitOf(sent, 'unit') ?? refuse('unit')
  const named = wordsOf(context), read = chapterOf(raw, {
    kind: 'country', naming: publishers(maybe(each(object))(raw.sources, 'sources') ?? []), writes: unit, label: 'Stock market', listing: of?.fund, wordsOf: (key) => (key === 'usual_day' ? dailyMove(converted ? inMoney : undefined) : named(key)),
    basis: (one, where) => { const says = dividendsOf(one, where); return says === basis ? says : refuse(`${where}.basis`) },
  })
  return {
    ...head, view: read.view, change: read.change, value: { value: read.value, unit, dateLabel: 'Close', date: read.now }, sources: sourcesIn(raw.sources ?? [], FIGURES),
    apart: [
      ...(of?.fund ? [`The price of a fund${own ? ` in ${moneyWords(own)}` : ''}, not the country’s own index.`] : []),
      ...(converted ? [`The change includes that of ${own ? `the ${oneOfMoney(own)}` : 'its own currency'} against the ${oneOfMoney(money)}.`, ...(level ? ['The level is the published one.'] : [])] : []),
    ].join(' ') || null,
  }
}

/* ---------- /values ---------- */

/** A rate nobody has, a fund whose money nobody has said, and rates that could not be read just now. */
const WHY: Readonly<Record<string, string>> = { currency_unknown: 'Currency unknown', no_rate: 'No exchange rate', fx_rates_unavailable: 'Rate not loaded' }
const NOT_OLD = 'Not that old', NO_FIGURES = 'No market figures'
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
    found.set(id, { marked, dates: newest ? [...dates, newest.date] : dates, row: { ...row, ...(missing ? { why: WHY[missing] ?? NO_FIGURES } : {}), changes: { ...row.changes, [PERIODS[figure]]: newest?.value ?? null } } })
  }
  // The last day of one that is behind the others, said beside its name.
  for (const one of found.values()) { const last = [...one.dates].sort().at(-1); if (last && last !== date) one.row = { ...one.row, date: last } }
  const size = (id: string, figure: string) => { const own = all.find((row) => row.instrument === id && row.figure === figure); return own ? orNull((sent, where) => number(object(sent, where).value, `${where}.value`))(own.newest, 'rows.newest') : null }
  const unplaced = lands.filter(([id]) => !placeOf(slugOf(id)))
  if (unplaced.length) console.error('[country]', `Without a place on the map: ${unplaced.map(([id]) => id).join(', ')}`)
  const bubbles = lands.flatMap(([id, name]): CountryBubble[] => {
    const place = placeOf(slugOf(id)), own = found.get(id)
    return place ? [{
      key: slugOf(id), name, href: instrumentHref('country', slugOf(id)), code: place.code, region: place.region, longitude: place.longitude, latitude: place.latitude, marked: own?.marked ?? false, ...(own?.row.date ? { date: own.row.date } : {}), ...(own?.row.says ? { says: own.row.says } : {}),
      sizes: Object.fromEntries(SIZES.map(([key]) => [key, [size(id, key)]])), shades: Object.fromEntries(periods.map((period) => [period, [own?.row.changes[period] ?? null]])),
      missing: Object.fromEntries(periods.flatMap((period) => (own && own.row.changes[period] !== null ? [] : [[period, own ? own.row.why ?? NOT_OLD : NO_FIGURES]]))),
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
  const connections = peers.flatMap(({ connection }) => (connection ? [connection] : [])).sort((a, b) => Math.abs(b.tie ?? 0) - Math.abs(a.tie ?? 0))
  return { connections, held: connections.length, line: lineOf(own.line, 'own.line'), counted: `${basis}, ${asked ? `in ${moneyWords(asked)}` : 'each in its own currency'}`, sources: sourcesIn(sources, { change_1y: 'Related countries' }) }
}
