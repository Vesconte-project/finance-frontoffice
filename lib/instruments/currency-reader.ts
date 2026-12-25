import 'server-only'
import type { DensityRow } from './charts-market'
import { count, day, dayGaps, each, headOf, maybe, monthHoles, monthly, number, object, oneOf, orNull, PERIOD, points, readingOf, refuse, sourcesIn, usualWords, words, type Raw } from './contract'
import { PERIODS, type CurrencyChanges, type CurrencyRelated, type CurrencyStudy, type CurrencyUsers, type NoFigure } from './currencies'
import { formatInstrumentDate, listed } from './format'
import { instrumentHref } from './href'
import { moneyWords, oneOfMoney } from './money-words'
import type { StudyMeasure } from './study'
import type { Connection, InstrumentChange, InstrumentDate, InstrumentUnit, RankedRow, SeriesRange } from './view'

/**
 * The one file that knows how the backend speaks of currencies: `/study` for one in the reader's money, `/values` for all of them
 * in one, `/related` for those that move with it, `/links` for the countries that have it. It sends codes and figures; the words are written here, and nothing is worked out.
 */

const NONE = oneOf<NoFigure>('no_rate', 'no_basket')
const FIGURES = { rate: 'Exchange rate', basket: 'Trade basket', real_basket: 'After inflation', rate_gap: 'Policy rate gap' }
const CHANGES = Object.fromEntries(Object.keys(PERIODS).map((key) => [key, 'Change by currency'])), AROUND = { change_1y: 'Related currencies' }

/* ---------- What each thing is called ---------- */

/** Within a sentence: "euro", but "Swiss franc". */
const within = (name: string) => (name.includes(' ') ? name : name.toLowerCase())
const PUBLISHERS: Readonly<Record<string, string>> = { ecb: 'ECB', federal_reserve: 'Federal Reserve', bis: 'BIS', yahoo: 'Yahoo', yfinance: 'Yahoo' }
type Naming = (codes: readonly string[]) => string
/** Who published the two ends of a change: "from Federal Reserve and ECB figures". One without a name here has the first words of its credit. */
function publishers(sources: unknown): Naming {
  const credits = new Map(each((item, where) => { const one = object(item, where); return [words(one.provider, `${where}.provider`), words(one.attribution, `${where}.attribution`).replace(/^Source: /, '').split(/[,.:]/)[0]] as const })(sources, 'sources'))
  return (codes) => `from ${listed(codes.map((code) => (Object.hasOwn(PUBLISHERS, code) ? PUBLISHERS[code] : credits.get(code) ?? refuse('change.sources'))))} figures`
}
const both = maybe(each(words))

type Dated = { change: InstrumentChange; from: InstrumentDate; to: InstrumentDate; by: readonly string[] | null }
function changeOf(value: unknown, where: string, period: (from: InstrumentDate) => string, naming: Naming): Dated {
  const raw = object(value, where), from = day(raw.from, `${where}.from`), to = day(raw.to, `${where}.to`), by = both(raw.sources, `${where}.sources`)
  oneOf('percent')(raw.unit, `${where}.unit`)
  return { from, to, by, change: { value: number(raw.value, `${where}.value`), unit: 'percent', tone: 'price', period: [period(from), ...(by ? [naming(by)] : [])].join(', ') } }
}

function wordsOf(key: string, one: Raw, where: string, money: string): { label: string; name: string; unit: InstrumentUnit } | null {
  switch (key) {
    case 'usual_day': return { label: 'Daily move', name: 'The middle daily move of the last 3 months, up or down', unit: { kind: 'percent', decimals: 2 } }
    case 'real_basket': return { label: 'After inflation', name: `Its trade basket after inflation, ${baseOf(one.unit, `${where}.unit`)}`, unit: { kind: 'index', decimals: 1 } }
    case 'rate_gap': return { label: 'Policy rate gap', name: `Its policy rate less that of the ${oneOfMoney(money)}`, unit: { kind: 'points' } }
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

const REACH: Readonly<Record<string, string>> = { '1Y': '1 year', '5Y': '5 years', '10Y': '10 years' }
/** The end of a step, with the decimals of the step: "0.13378", "50". */
function edgesOf(from: number, step: number): (place: number) => string {
  let digits = 0
  while (digits < 12 && Number((step * 10 ** digits).toPrecision(6)) % 1) digits += 1
  return (place) => (from + step * place).toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits })
}
/** A window whose step is larger than today's rate says nothing of it, and is left out: the old leu was once worth hundreds of dollars. */
const levelsOf = (first: InstrumentDate, now: number) => each((item, where): DensityRow[] => {
  const raw = object(item, where), key = words(raw.key, `${where}.key`), step = number(raw.step, `${where}.step`), from = number(raw.from, `${where}.from`), days = each(count)(raw.days, `${where}.days`), most = Math.max(...days)
  if (!(step > 0) || !(most > 0)) refuse(`${where}.days`)
  if (step > now) return []
  const edge = edgesOf(from, step), at = days.indexOf(most)
  return [{
    key, label: REACH[key] ?? `Since ${first.slice(0, 4)}`, low: from, high: from + step * days.length, ends: [edge(0), edge(days.length)],
    density: days.map((held) => held / most), common: `${edge(at)} to ${edge(at + 1)}`,
  }]
})

/** What a page asks for: the currency's own code, which the search list knows, and the reader's money. */
export type ReadIn = { code: string | null; money: string }

export function readCurrencyStudy(payload: unknown, id: string, { code, money }: ReadIn): CurrencyStudy | null {
  const { raw, name } = headOf(payload, id, 'currency'), missing = orNull(NONE)(raw.missing, 'missing')
  if (missing) return { name, line: 'Currency', missing, value: null, change: null, chapter: null, levels: null, basket: missing === 'no_basket' ? false : null, sources: [] }
  const said = object(raw.value, 'value'), basket = oneOf('rate', 'basket')(said.says, 'value.says') === 'basket', now = day(said.date, 'value.date'), sent = object(raw.unit, 'unit'), naming = publishers(raw.sources)
  if (!basket && (oneOf('money')(sent.kind, 'unit.kind') !== 'money' || sent.currency !== money)) refuse('unit.currency')
  const unit: InstrumentUnit = basket ? { kind: 'index', decimals: 1 } : { kind: 'rate', currency: money }, [one, ...others] = each(object)(raw.series, 'series')
  if (!one || others.length) refuse('series')
  const line = points(one.points, 'series[0].points')
  if (line[line.length - 1].date !== now) refuse('value.date')
  const ranges = each((item, where): SeriesRange => {
    const range = object(item, where), key = words(range.key, `${where}.key`), period = (from: InstrumentDate) => (Object.hasOwn(PERIOD, key) ? PERIOD[key as keyof typeof PERIOD] : `since ${formatInstrumentDate(from)}`)
    return { key, from: day(range.from, `${where}.from`), changes: each((change, at) => ({ ...changeOf(change, at, period, naming).change, series: words(object(change, at).series, `${at}.series`) }))(range.changes, `${where}.changes`) }
  })(raw.ranges, 'ranges')
  if (!ranges.length) refuse('ranges')
  const ranged: { label: string; years: number }[] = []
  const measures = each((item, where): StudyMeasure[] => {
    const measure = object(item, where), key = words(measure.key, `${where}.key`), named = wordsOf(key, measure, where, money)
    if (!named) {
      // The backend can have a reading before the page has words for it.
      console.error('[currency]', `A reading without words here is left out: ${key}`)
      return []
    }
    const steps = maybe(oneOf('month'))(measure.every, `${where}.every`) === 'month', { points: held, of, years, usual, ...reading } = readingOf(measure, where)
    if (usual) ranged.push({ label: named.label, years })
    const last = steps ? of.slice(0, 7) : of
    return [{ key, ...named, ...reading, ...(usual ? { usual } : {}), points: steps ? monthly(held) : held, ...(last === now ? {} : { of: last }), ...(measure.holes === undefined ? {} : { gaps: (steps ? monthHoles : dayGaps)(measure.holes, `${where}.holes`) }) }]
  })(raw.measures, 'measures').flat()
  const own = within(name), pair = `${moneyWords(money)} for 1 ${own}`
  return {
    name, missing, line: basket ? `Trade basket, ${baseOf(sent, 'unit')}` : 'Currency',
    value: { value: number(said.value, 'value.value'), unit, date: now, dateLabel: basket ? 'Daily index' : 'Daily rate', ...(basket ? {} : { lead: `1 ${code ?? own} =` }) },
    change: orNull((item, where) => changeOf(item, where, (from) => `since ${formatInstrumentDate(from)}`, naming).change)(raw.change, 'change'),
    chapter: {
      context: basket ? 'against its trade basket' : pair,
      view: { series: [{ key: words(one.key, 'series[0].key'), label: basket ? 'Trade basket' : 'Rate', points: line }], unit, ranges, measures, gaps: dayGaps(one.holes, 'series[0].holes'), ...(ranged.length ? { usualLabel: usualWords(ranged) } : {}) },
    },
    levels: { value: number(said.value, 'value.value'), date: now, unit, of: basket ? 'Trade basket' : pair[0].toUpperCase() + pair.slice(1), rows: levelsOf(line[0].date, number(said.value, 'value.value'))(raw.levels, 'levels').flat() },
    basket: raw.lines === undefined ? null : each((item, where) => words(object(item, where).key, `${where}.key`))(raw.lines, 'lines').includes('basket'),
    sources: sourcesIn(raw.sources, FIGURES),
  }
}

/* ---------- /values ---------- */

const hrefOf = (id: string) => instrumentHref('currency', id.split(':')[1] ?? refuse('instrument'))

export function readCurrencyChanges(payload: unknown): CurrencyChanges {
  const raw = object(payload, 'answer'), missing = maybe(NONE)(raw.missing, 'missing'), naming = publishers(raw.sources)
  if (missing) return { missing, periods: {}, date: null, sources: [] }
  const names = each((item, where) => { const one = object(item, where); oneOf('currency')(one.kind, `${where}.kind`); return [words(one.id, `${where}.id`), words(one.name, `${where}.name`)] as const })(raw.instruments, 'instruments')
  const rows = each((item, where) => {
    const one = object(item, where), figure = oneOf(...Object.keys(PERIODS) as (keyof typeof PERIODS)[])(one.figure, `${where}.figure`)
    oneOf('percent')(object(one.unit, `${where}.unit`).kind, `${where}.unit.kind`)
    return { id: words(one.instrument, `${where}.instrument`), figure, newest: orNull((sent, at) => { const read = object(sent, at); return { date: day(read.date, `${at}.date`), value: number(read.value, `${at}.value`), by: both(read.sources, `${at}.sources`) } })(one.newest, `${where}.newest`) }
  })(raw.rows, 'rows')
  if (!names.length || !rows.length) refuse('rows')
  const dates = rows.flatMap(({ newest }) => (newest ? [newest.date] : [])), often = (date: string) => dates.filter((other) => other === date).length
  const date = [...new Set(dates)].sort((a, b) => often(b) - often(a) || (a < b ? 1 : -1))[0] ?? refuse('rows.newest')
  const list = (figure: string) => names.map(([id, name]): RankedRow => {
    const newest = rows.find((row) => row.id === id && row.figure === figure)?.newest, head = { key: id, name, href: hrefOf(id) }
    if (!newest) return { ...head, value: null, missing: 'Not published' }
    const basis = [...(newest.date === date ? [] : [`to ${formatInstrumentDate(newest.date)}`]), ...(newest.by ? [naming(newest.by)] : [])].join(', ')
    return { ...head, value: newest.value, ...(basis ? { basis } : {}) }
  }).sort((a, b) => (b.value ?? -Infinity) - (a.value ?? -Infinity) || 0)
  return { missing, date, periods: Object.fromEntries(Object.entries(PERIODS).map(([figure, period]) => [period, list(figure)])), sources: sourcesIn(raw.sources, CHANGES) }
}

/* ---------- /related ---------- */

const lineOf = orNull((value, where) => each(number)(object(value, where).values, `${where}.values`))

export function readCurrencyRelated(payload: unknown, id: string, { money, codes }: { money: string; codes: ReadonlyMap<string, string> }): CurrencyRelated {
  const { raw } = headOf(payload, id, 'currency'), own = object(raw.own, 'own')
  if (orNull(NONE)(own.missing, 'own.missing')) return { connections: [], line: null, own: true, still: [], sources: [] }
  const naming = publishers(raw.sources), basket = maybe(oneOf('basket'))(own.against, 'own.against') === 'basket', counted = basket ? 'its trade basket' : moneyWords(money)
  if (!basket && own.currency !== money) refuse('own.currency')
  const until = orNull((sent, where) => day(object(sent, where).to, `${where}.to`))(own.change, 'own.change')
  const peers = each((item, where) => {
    const peer = object(item, where), head = object(peer.instrument, `${where}.instrument`), key = words(head.id, `${where}.instrument.id`), name = words(head.name, `${where}.instrument.name`)
    oneOf('currency')(head.kind, `${where}.instrument.kind`)
    const tie = orNull(number)(peer.tie, `${where}.tie`), why = maybe(oneOf('held', 'own_held', 'few_weeks'))(peer.noTie, `${where}.noTie`), weeks = count(peer.weeks, `${where}.weeks`)
    const change = orNull((sent, at) => changeOf(sent, at, () => 'in 12 months', naming))(peer.change, `${where}.change`), line = lineOf(peer.line, `${where}.line`)
    const connection: Connection | null = tie === null ? null : {
      key, kind: 'currency', name, short: codes.get(key) ?? name, href: hrefOf(key), group: 'Currencies', tie, ...(line ? { mini: line } : {}),
      ...(change ? { change: { ...change.change, basis: `price, in ${counted}` as const } } : {}),
      basis: [`${weeks} weeks`, ...(change && until && change.to !== until ? [`to ${formatInstrumentDate(change.to)}`] : []), ...(change?.by ? [naming(change.by)] : [])].join(', '),
    }
    return { name, why, connection }
  })(raw.peers, 'peers')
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
