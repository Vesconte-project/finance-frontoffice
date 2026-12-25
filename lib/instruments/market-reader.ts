import 'server-only'
import { withViewParam } from '../view-params'
import type { EntryExitCell } from './charts-time'
import { day, each, headOf, maybe, number, object, oneOf, orNull, refuse, sourcesIn, words, type Raw } from './contract'
import { INSTRUMENT_KINDS } from './kinds'
import type { CoinYears, DailyMove, Dividends, MarketKind, MarketLine, MarketRelated, MarketStudy, WorldMarkets, WorldRow } from './markets'
import { moneyWords } from './money-words'
import { binsOf, changesIn, chapterOf, dailyMove, edgeOf, hrefOf, lineOf, outlinesOf, peersIn, PERIODS, publishers } from './moving-reader'
import type { InstrumentUnit } from './view'

/**
 * The one file that knows how the backend speaks of indexes, coins and company credit: `/study` for one of them, `/values` for the
 * markets of the world and for a coin at the end of each year, `/related` for those that move with it. It sends codes and figures;
 * the words are written here. The only arithmetic is what the contract leaves to the page: one year's last price over another's.
 */

const DIVIDENDS: Readonly<Record<string, Dividends>> = { with_dividends: 'with dividends', without_dividends: 'without dividends' }
export const basisIn = (value: unknown, where: string): Dividends => DIVIDENDS[oneOf('with_dividends', 'without_dividends')(value, where)]
/** The backend says `payouts` of a change that counts dividends, and nothing of one that does not. */
export const dividendsOf = (change: Raw, where: string): Dividends => (maybe(oneOf('payouts'))(change.basis, `${where}.basis`) ? 'with dividends' : 'without dividends')

/** Why there is no figure. Rates that cannot be read now are a block that did not load, not one without a figure. */
function missingIn(raw: Raw): 'no_rate' | 'no_source' | null {
  const missing = maybe(oneOf('no_rate', 'no_source', 'fx_rates_unavailable'))(raw.missing, 'missing')
  if (missing === 'fx_rates_unavailable') throw new Error('The exchange rates cannot be read')
  return missing
}

const FIGURES = { level: 'Level', total_return: 'Level with dividends', price_only: 'Level without dividends', price: 'Price', spread: 'Extra yield', excess_premium: 'Not explained by defaults', below_high: 'Below high', usual_day: 'Daily move', year_return: 'Past year' }
const PERCENT: InstrumentUnit = { kind: 'percent' }, POINTS: InstrumentUnit = { kind: 'points' }, LEVEL: InstrumentUnit = { kind: 'index', decimals: 2 }

/** Four digits that count for a coin worth a fraction of the money it is read in: $0.04974. */
function priceIn(currency: string, value: number): InstrumentUnit {
  const own = new Intl.NumberFormat('en', { style: 'currency', currency }).resolvedOptions().maximumFractionDigits ?? 2
  return { kind: 'money', currency, ...(value > 0 && value < (own ? 1 : 100) ? { decimals: 3 - Math.floor(Math.log10(value)) } : {}) }
}

/** The readings a page has words for. `counted` is what its prices count: "without dividends", "in euros". */
export const wordsOf = (counted: string) => (key: string) => {
  switch (key) {
    case 'below_high': return { label: 'Below high', name: `Below the last high, ${counted}`, unit: PERCENT }
    case 'usual_day': return dailyMove(counted.startsWith('in ') ? counted : undefined)
    case 'year_return': return { label: 'Past year', name: `${counted.startsWith('with ') ? 'Return' : 'Change'} over 12 months, ${counted}`, unit: PERCENT }
    case 'excess_premium': return { label: 'Not explained by defaults', name: 'Extra yield not explained by defaults', unit: POINTS }
    default: return null
  }
}

/* ---------- /study ---------- */

/** What a page asks for. Only the price of a coin is counted in the reader's money. */
export type MarketIn = { kind: MarketKind; money: string }

export function readMarketStudy(payload: unknown, id: string, { kind, money }: MarketIn): MarketStudy | null {
  const { raw, name } = headOf(payload, id, kind), line = INSTRUMENT_KINDS[kind].label, missing = missingIn(raw)
  const lines = (maybe(each((item, where): MarketLine => { const one = object(item, where); return { key: words(one.key, `${where}.key`), basis: one.basis === undefined ? null : basisIn(one.basis, `${where}.basis`) } }))(raw.lines, 'lines') ?? [])
  if (missing) return { name, line, missing, money: null, shares: false, basis: null, lines, value: null, change: null, chapter: null, levels: null, sources: [] }
  const basis = maybe(basisIn)(raw.basis, 'basis'), shares = basis !== null, coin = kind === 'crypto', months = maybe(oneOf('month'))(raw.every, 'every') === 'month', sent = object(raw.unit, 'unit')
  if (shares && kind !== 'index') refuse('basis')
  oneOf(coin ? 'money' : kind === 'credit' ? 'points' : 'index')(sent.kind, 'unit.kind')
  if (coin && sent.currency !== money) refuse('unit.currency')
  oneOf(...(coin ? ['price'] : lines.map(({ key }) => key)))(object(raw.value, 'value').says, 'value.says')
  const unit: InstrumentUnit = coin ? priceIn(money, number(object(raw.value, 'value').value, 'value.value')) : kind === 'credit' ? POINTS : LEVEL, counted = shares ? basis : `in ${moneyWords(money)}`
  const { now, value, line: drawn, view, change } = chapterOf(raw, {
    kind, naming: publishers(raw.sources), writes: unit, unit: shares || coin ? 'percent' : 'points', months, label: coin ? 'Price' : kind === 'credit' ? 'Extra yield' : 'Level', wordsOf: wordsOf(counted),
    basis: (one, where) => { const says = dividendsOf(one, where); return !shares ? (says === 'with dividends' ? refuse(`${where}.basis`) : undefined) : says === basis ? says : refuse(`${where}.basis`) },
  })
  const bins = maybe(binsOf(drawn[0].date))(raw.levels, 'levels')
  return {
    name, line, missing, money: coin ? money : null, shares, basis, lines, change,
    value: { value, unit, dateLabel: months ? 'Month' : 'Close', date: now },
    chapter: { view, ...(coin ? { counted: `In ${moneyWords(money)}` } : {}), ...(shares || coin ? { context: counted } : kind === 'credit' ? { over: 'over US government bonds' } : { over: 'expected swings in share prices' }) },
    levels: bins && { value, date: now, unit, rows: outlinesOf(bins, value), bins: bins.map((one) => ({ key: one.key, label: one.label, below: one.below, bins: one.days.map((held, place) => ({ from: edgeOf(one, place), to: edgeOf(one, place + 1), count: held })) })) },
    sources: sourcesIn(raw.sources, FIGURES),
  }
}

/* ---------- /values ---------- */

/** Every index of shares. The one people quote is at its page's own address, its other line at the same with that line chosen. */
export function readWorldMarkets(payload: unknown): WorldMarkets {
  const raw = object(payload, 'answer'), { names, rows, date } = changesIn(raw, 'index'), called = new Map(names), found = new Map<string, { basis: Dividends; dates: string[]; row: WorldRow }>()
  for (const { id, figure, newest, raw: one, where } of rows) {
    const line = words(one.line, `${where}.line`), key = `${id} ${line}`, basis = basisIn(one.basis, `${where}.basis`), page = hrefOf('index', id)
    const { dates, row } = found.get(key) ?? { dates: [], row: { key, id, name: called.get(id) ?? refuse(`${where}.instrument`), href: line === 'level' ? page : withViewParam(page, 'figure', line), changes: Object.fromEntries(Object.values(PERIODS).map((period) => [period, null])) } }
    found.set(key, { basis, dates: newest ? [...dates, newest.date] : dates, row: { ...row, changes: { ...row.changes, [PERIODS[figure]]: newest?.value ?? null } } })
  }
  return {
    date, periods: Object.values(PERIODS), sources: sourcesIn(raw.sources, Object.fromEntries(Object.keys(PERIODS).map((key) => [key, 'World markets']))),
    groups: (['without dividends', 'with dividends'] as const).map((basis) => ({
      basis, rows: [...found.values()].filter((one) => one.basis === basis).sort((a, b) => a.row.name.localeCompare(b.row.name)).map(({ dates, row }) => { const last = dates.sort().at(-1); return last === undefined || last === date ? row : { ...row, date: last } }),
    })).filter((group) => group.rows.length),
  }
}

const round = (value: number) => { const read = Number(value.toFixed(1)); return read === 0 ? 0 : read }
/** How much of its year a day has lived. */
const lived = (date: string) => { const year = Number(date.slice(0, 4)), first = Date.UTC(year, 0, 1); return ((Date.parse(date) - first) / 86_400_000 + 1) / ((Date.UTC(year + 1, 0, 1) - first) / 86_400_000) }

/** The last price of a year is where the next one starts. A year that still runs counts for the part of it that went by. */
export function readCoinYears(payload: unknown, id: string, money: string): CoinYears {
  const raw = object(payload, 'answer')
  if (missingIn(raw)) return { grid: null, money, missing: 'no_rate', sources: [] }
  const [row, ...others] = each(object)(raw.rows, 'rows')
  if (!row || others.length || row.instrument !== id || object(row.unit, 'unit').currency !== money) refuse('rows')
  oneOf('price')(row.figure, 'figure')
  const years = each(day)(raw.dates, 'dates').map((date) => Number(date.slice(0, 4))), values = each(orNull(number))(row.values, 'values'), days = each(orNull(day))(row.days, 'days'), to = years[years.length - 1], last = days[days.length - 1]
  if (values.length !== years.length || days.length !== years.length || years.some((year, index) => index > 0 && year !== years[index - 1] + 1)) refuse('values')
  const price = new Map(years.map((year, index) => [year, values[index]])), whole = !last || last.endsWith('-12-31')
  const cells = years.slice(1).flatMap((bought) => years.filter((year) => year >= bought).map((sold): EntryExitCell => {
    const start = price.get(bought - 1), end = price.get(sold)
    if (!start || !end) return { bought, sold, value: null, missing: 'No price' }
    const times = end / start, length = sold - bought + (sold === to && last ? lived(last) : 1), total = round((times - 1) * 100)
    return { bought, sold, total, value: length < 1 ? total : round((times ** (1 / length) - 1) * 100) }
  }))
  return { grid: cells.some(({ value }) => value !== null) ? { from: years[1], to, ...(whole ? {} : { lastDate: last }), cells } : null, money, missing: null, sources: sourcesIn(raw.sources, { price: 'Returns by holding period' }) }
}

const FIVE_YEARS = 5
/** From the `/study` of an asset of any kind, or null for one without it. */
export function readDailyMove(payload: unknown, id: string): DailyMove | null {
  const raw = object(payload, 'answer'), head = object(raw.instrument, 'instrument'), one = each(object)(raw.measures, 'measures').find(({ key }) => key === 'usual_day')
  if (head.id !== id) refuse('instrument.id')
  if (!one) return null
  const points = each((item, where) => { const point = object(item, where); return { date: day(point.date, `${where}.date`), value: number(point.value, `${where}.value`) } })(one.points, 'usual_day.points'), last = points.at(-1) ?? refuse('usual_day.points')
  const then = `${Number(last.date.slice(0, 4)) - FIVE_YEARS}${last.date.slice(4)}`
  return { key: id, name: words(head.name, 'instrument.name'), now: last.value, before: points.filter(({ date }) => date <= then).at(-1)?.value ?? null, date: last.date, sources: sourcesIn(raw.sources, { usual_day: 'Usual daily move' }) }
}

/* ---------- /related ---------- */

const GROUPS: Readonly<Record<MarketKind, string>> = { index: 'Share indexes', crypto: 'Coins', credit: 'Credit markets' }
const AROUND: Readonly<Record<MarketKind, string>> = { index: 'Related indexes', crypto: 'Related coins', credit: 'Related credit markets' }

/** More names than this cover each other on a phone. The table of the markets of the world has every one. */
const ON_THE_WHEEL = 20

/** Null for one with nothing to compare: an index that is no price of shares, a money without a rate, the only one of its kind. */
export function readMarketRelated(payload: unknown, id: string, { kind, money }: MarketIn): MarketRelated | null {
  const { raw } = headOf(payload, id, kind), own = orNull(object)(raw.own, 'own')
  if (!own || maybe(oneOf('no_return', 'no_rate', 'no_source'))(own.missing, 'own.missing')) return null
  if (kind === 'crypto' && own.currency !== money) refuse('own.currency')
  const counted = kind === 'crypto' ? `in ${moneyWords(money)}` : dividendsOf(object(own.change, 'own.change'), 'own.change')
  const peers = peersIn(raw, own, {
    kind, group: GROUPS[kind], naming: publishers(raw.sources),
    basis: kind === 'crypto' ? () => `price, ${counted}` as `price, in ${string}` : dividendsOf,
    said: (change) => (kind === 'index' && change.basis !== counted ? change.basis ?? null : null),
  })
  const near = peers.flatMap(({ connection }) => (connection ? [connection] : [])).sort((a, b) => Math.abs(b.tie ?? 0) - Math.abs(a.tie ?? 0))
  return { connections: near.slice(0, ON_THE_WHEEL), held: near.length, line: lineOf(own.line, 'own.line'), counted, sources: sourcesIn(raw.sources, { change_1y: AROUND[kind] }) }
}
