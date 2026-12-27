import 'server-only'
import type { DensityRow } from './charts-market'
import { breaksOf, count, day, each, flag, holesOf, inPeriods, maybe, monthly, number, object, oneOf, orNull, PERIOD, periodOf, points, readingOf, refuse, rhythmOf, usualWords, words, type Raw } from './contract'
import { formatInstrumentDate, listed } from './format'
import { companyHref, instrumentHref } from './href'
import type { InstrumentKind } from './kinds'
import type { WorldRow } from './markets'
import type { StudyMeasure, StudyView } from './study'
import type { ChangeBasis, Connection, InstrumentChange, InstrumentDate, InstrumentUnit, SeriesPoint, SeriesRange } from './view'

/**
 * The parts of `/study`, `/values` and `/related` that are one for every kind quoted from day to day: currencies, indexes, coins and
 * company credit. The reader of a kind (`currency-reader.ts`, `market-reader.ts`) says what its figures are called.
 */

/* ---------- Changes ---------- */

const PUBLISHERS: Readonly<Record<string, string>> = { ecb: 'ECB', federal_reserve: 'Federal Reserve', bis: 'BIS', yahoo: 'Yahoo', yfinance: 'Yahoo' }
export type Naming = (codes: readonly string[]) => string
/** Who published the two ends of a change: "from Federal Reserve and ECB figures". One without a name here has the first words of its credit. */
export function publishers(sources: unknown): Naming {
  const credits = new Map(each((item, where) => { const one = object(item, where); return [words(one.provider, `${where}.provider`), words(one.attribution, `${where}.attribution`).replace(/^Source: /, '').split(/[,.:]/)[0]] as const })(sources, 'sources'))
  return (codes) => `from ${listed(codes.map((code) => (Object.hasOwn(PUBLISHERS, code) ? PUBLISHERS[code] : credits.get(code) ?? refuse('change.sources'))))} figures`
}
const both = maybe(each(words))

/** How the changes of one answer are read. */
export type Counting = {
  naming: Naming
  /** Percent of a price unless named. Points are of a level, which is no price: no colour. */
  unit?: 'percent' | 'points'
  /** What a change says it counts, from the answer's own word for it. */
  basis?: (change: Raw, where: string) => ChangeBasis | undefined
  /** The figures are of whole months, each sent by its first day. */
  months?: boolean
}
export type Dated = { change: InstrumentChange; from: InstrumentDate; to: InstrumentDate; by: readonly string[] | null }
export const dateIn = (months: boolean | undefined) => (value: unknown, where: string): InstrumentDate => { const read = day(value, where); return !months ? read : read.endsWith('-01') ? read.slice(0, 7) : refuse(where) }
export const sinceDay = (from: InstrumentDate) => `since ${formatInstrumentDate(from)}`

/** How long each period is, in days or in months. */
const LENGTH: Readonly<Record<string, { days: number } | { months: number }>> = { '1D': { days: 1 }, '1W': { days: 7 }, '1M': { months: 1 }, '6M': { months: 6 }, '1Y': { months: 12 }, '5Y': { months: 60 }, '10Y': { months: 120 } }
/** A change starts on the last day with a value by its calendar date. So many days before it are a weekend with its holidays, as from Maundy Thursday to the Tuesday after; more are days without a figure. */
const WEEKEND = 4
const DAY = 86_400_000
/** "since Apr 12, 2001" for a change that starts days before its period does. Null where the period says it well enough: the page then writes "1 day" or "1 week". */
export function lateStart(period: string, from: InstrumentDate, to: InstrumentDate): string | null {
  if (!Object.hasOwn(LENGTH, period)) return null
  const length = LENGTH[period], [year, month, day = 1] = to.split('-').map(Number)
  const due = 'days' in length ? Date.UTC(year, month - 1, day - length.days) : Date.UTC(year, month - 1 - length.months, Math.min(day, new Date(Date.UTC(year, month - length.months, 0)).getUTCDate()))
  return (due - Date.parse(from)) / DAY > WEEKEND ? sinceDay(from) : null
}

export function changeOf(value: unknown, where: string, period: (from: InstrumentDate) => string, { naming, unit = 'percent', basis, months }: Counting): Dated {
  const raw = object(value, where), from = dateIn(months)(raw.from, `${where}.from`), to = dateIn(months)(raw.to, `${where}.to`), by = both(raw.sources, `${where}.sources`), counts = basis?.(raw, where)
  oneOf(unit)(raw.unit, `${where}.unit`)
  return { from, to, by, change: { value: number(raw.value, `${where}.value`), unit, tone: unit === 'percent' ? 'price' : 'neutral', period: [period(from), ...(by ? [naming(by)] : [])].join(', '), ...(counts ? { basis: counts } : {}) } }
}

/* ---------- /study ---------- */

type Reading = Pick<StudyMeasure, 'label' | 'name' | 'unit' | 'doubt'>
/** `counted`: the money the price it is of is read in, where the reader chooses it: "in euros". */
export const dailyMove = (counted?: string): Reading => ({ label: 'Daily move', name: `The middle daily move of the last 3 months, up or down${counted ? `, ${counted}` : ''}`, unit: { kind: 'percent', decimals: 2 } })

export const rangesOf = (counting: Counting, now: InstrumentDate) => each((item, where): SeriesRange => {
  const range = object(item, where), key = words(range.key, `${where}.key`), first = dateIn(counting.months)(range.from, `${where}.from`), late = lateStart(key, first, now)
  const period = (from: InstrumentDate) => late ?? (Object.hasOwn(PERIOD, key) ? PERIOD[key as keyof typeof PERIOD] : sinceDay(from))
  return { key, from: first, ...(late ? { late } : {}), changes: each((change, at) => ({ ...changeOf(change, at, period, counting).change, series: words(object(change, at).series, `${at}.series`) }))(range.changes, `${where}.changes`) }
})

/** The readings beside the chart, by the words the page has for each. */
/** A hole of a line is only days without a figure: a holiday, a closed exchange or figures taken back. */
const NOTHING_THEN: Readonly<Partial<Record<InstrumentKind, string>>> = { currency: 'No rates', credit: 'Not published' }
function measuresOf(value: unknown, kind: string, now: InstrumentDate, wordsOf: (key: string, one: Raw, where: string) => Reading | null) {
  const ranged: { label: string; years: number }[] = []
  const measures = each((item, where): StudyMeasure[] => {
    const measure = object(item, where), key = words(measure.key, `${where}.key`), named = wordsOf(key, measure, where)
    if (!named) {
      // The backend can have a reading before the page has words for it.
      console.error(`[${kind}]`, `A reading without words here is left out: ${key}`)
      return []
    }
    const every = rhythmOf(measure, key, where, kind)
    if (!every) return []
    const { points: held, of, years, usual, ...reading } = readingOf(measure, where)
    if (usual) ranged.push({ label: named.label, years })
    const last = periodOf(of, every, `${where}.place.date`)
    return [{ key, ...named, ...reading, ...(usual ? { usual } : {}), points: inPeriods(held, every, `${where}.points`), ...breaksOf(measure, where, every), ...(last === now ? {} : { of: last }), ...(measure.holes === undefined ? {} : { gaps: holesOf(measure.holes, `${where}.holes`, every) }) }]
  })(value, 'measures').flat()
  return { measures, ...(ranged.length ? { usualLabel: usualWords(ranged) } : {}) }
}

/** The points of a line of prices, levels or rates come rounded; its newest value comes whole beside them. */
const SENT = 6
const asSent = (unit: InstrumentUnit): InstrumentUnit => (unit.kind === 'money' || unit.kind === 'rate' || unit.kind === 'index' ? { ...unit, sent: SENT } : unit)

/** The first chapter of an answer with one line: that line to the day of its value, its ranges and its readings. */
export function chapterOf(raw: Raw, { kind, writes, label, wordsOf, ...counting }: Counting & { kind: InstrumentKind; /** How its values are written. */ writes: InstrumentUnit; label: string; wordsOf: (key: string, one: Raw, where: string) => Reading | null }): { now: InstrumentDate; value: number; line: readonly SeriesPoint[]; view: StudyView; change: InstrumentChange | null } {
  const said = object(raw.value, 'value'), now = dateIn(counting.months)(said.date, 'value.date'), [one, ...others] = each(object)(raw.series, 'series')
  if (!one || others.length) refuse('series')
  const read = points(one.points, 'series[0].points'), line = counting.months ? monthly(read) : read
  if (line[line.length - 1].date !== now) refuse('value.date')
  const ranges = rangesOf(counting, now)(raw.ranges, 'ranges')
  if (!ranges.length) refuse('ranges')
  return {
    now, line, value: number(said.value, 'value.value'), change: orNull((item, where) => changeOf(item, where, sinceDay, counting).change)(raw.change, 'change'),
    view: { series: [{ key: words(one.key, 'series[0].key'), label, points: line, ...breaksOf(one, 'series[0]', counting.months ? 'month' : 'day') }], unit: asSent(writes), ranges, ...measuresOf(raw.measures, kind, now, wordsOf), gaps: holesOf(one.holes, 'series[0].holes', counting.months ? 'month' : 'day', NOTHING_THEN[kind] ?? 'No prices') },
  }
}

/* ---------- Days at each level ---------- */

const REACH: Readonly<Record<string, string>> = { '1Y': '1 year', '5Y': '5 years', '10Y': '10 years' }
export type LevelBins = { key: string; label: string; step: number; from: number; days: readonly number[]; /** Share of the days lower than the latest value, in percent, where the answer says it. */ below: number | null }
/** How many days, or months, stood in each step, by how far back. */
export const binsOf = (first: InstrumentDate) => each((item, where): LevelBins => {
  const raw = object(item, where), key = words(raw.key, `${where}.key`), step = number(raw.step, `${where}.step`), from = number(raw.from, `${where}.from`), days = each(count)(raw.days, `${where}.days`), below = maybe(number)(raw.below, `${where}.below`)
  if (!(step > 0) || !(Math.max(...days) > 0) || (below !== null && (below < 0 || below > 100))) refuse(`${where}.days`)
  return { key, label: REACH[key] ?? `Since ${first.slice(0, 4)}`, step, from, days, below }
})
export const edgeOf = ({ from, step }: LevelBins, place: number) => Number((from + step * place).toPrecision(12))
/** The end of a step as it is written, with the decimals of the step: "0.13378", "50". */
function endOf(bins: LevelBins, place: number): string {
  let digits = 0
  while (digits < 12 && Number((bins.step * 10 ** digits).toPrecision(6)) % 1) digits += 1
  return edgeOf(bins, place).toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits })
}
const outlineOf = (bins: LevelBins): DensityRow => {
  const { key, label, days, below } = bins, most = Math.max(...days), at = days.indexOf(most)
  return {
    key, label, low: edgeOf(bins, 0), high: edgeOf(bins, days.length), ends: [endOf(bins, 0), endOf(bins, days.length)], density: days.map((held) => held / most),
    ...(below === null ? { common: `${endOf(bins, at)} to ${endOf(bins, at + 1)}` } : { below }),
  }
}
/** A window whose step is larger than today's value says nothing of it, and is left out: the old leu was once worth hundreds of dollars. */
export const outlinesOf = (windows: readonly LevelBins[], now: number) => windows.filter(({ step }) => step <= now).map(outlineOf)

/* ---------- /values ---------- */

/** The periods a change is measured over, by the backend's name of each. */
export const PERIODS = { change_1d: '1D', change_1w: '1W', change_1m: '1M', change_1y: '1Y', change_5y: '5Y' } as const
export type Newest = { date: InstrumentDate; value: number; by: readonly string[] | null; /** "since Apr 12, 2001", where it does not start when its period does. */ late: string | null }

/** A company's id is its symbol, and has no kind before it. */
export const hrefOf = (kind: InstrumentKind, id: string) => (kind === 'company' ? companyHref(id) : instrumentHref(kind, id.split(':')[1] ?? refuse('instrument')))

/** The changes of every instrument of a kind: their names, one row for each line and period, and the last day most of them have. */
export function changesIn(raw: Raw, kind: InstrumentKind) {
  const names = each((item, where) => { const one = object(item, where); oneOf(kind)(one.kind, `${where}.kind`); return [words(one.id, `${where}.id`), words(one.name, `${where}.name`)] as const })(raw.instruments, 'instruments')
  const rows = each((item, where) => {
    const one = object(item, where), figure = oneOf(...Object.keys(PERIODS) as (keyof typeof PERIODS)[])(one.figure, `${where}.figure`)
    oneOf('percent')(object(one.unit, `${where}.unit`).kind, `${where}.unit.kind`)
    return { id: words(one.instrument, `${where}.instrument`), figure, raw: one, where, newest: orNull((sent, at): Newest => { const read = object(sent, at), date = day(read.date, `${at}.date`), from = maybe(day)(read.from, `${at}.from`); return { date, value: number(read.value, `${at}.value`), by: both(read.sources, `${at}.sources`), late: from && lateStart(PERIODS[figure], from, date) } })(one.newest, `${where}.newest`) }
  })(raw.rows, 'rows')
  if (!names.length || !rows.length) refuse('rows')
  const dates = rows.flatMap(({ newest }) => (newest ? [newest.date] : [])), often = (date: string) => dates.filter((other) => other === date).length
  return { names, rows, date: [...new Set(dates)].sort((a, b) => often(b) - often(a) || (a < b ? 1 : -1))[0] ?? refuse('rows.newest') }
}

/** The row of an instrument with one more of its changes. */
export const withChange = (row: WorldRow, period: string, newest: Newest | null): WorldRow => ({ ...row, changes: { ...row.changes, [period]: newest?.value ?? null }, ...(newest?.late ? { late: { ...row.late, [period]: newest.late } } : {}) })

/* ---------- /related ---------- */

export const lineOf = orNull((value, where) => each(number)(object(value, where).values, `${where}.values`))

/** The others of its kind around it, by how closely each moved with it. One without a tie says why. */
export function peersIn(raw: Raw, own: Raw, { kind, group, shortOf, said, ...counting }: Counting & { kind: InstrumentKind; group: string | ((id: string) => string); shortOf?: (id: string) => string | undefined; /** What its line under the wheel says of its change. */ said?: (change: InstrumentChange, peer: Raw, where: string) => string | null }) {
  const until = orNull((sent, where) => day(object(sent, where).to, `${where}.to`))(own.change, 'own.change')
  return each((item, where) => {
    const peer = object(item, where), head = object(peer.instrument, `${where}.instrument`), key = words(head.id, `${where}.instrument.id`), name = words(head.name, `${where}.instrument.name`)
    oneOf(kind)(head.kind, `${where}.instrument.kind`)
    const tie = orNull(number)(peer.tie, `${where}.tie`), why = maybe(oneOf('held', 'own_held', 'few_weeks'))(peer.noTie, `${where}.noTie`), weeks = count(peer.weeks, `${where}.weeks`)
    const change = orNull((sent, at) => changeOf(sent, at, () => 'in 12 months', counting))(peer.change, `${where}.change`), line = lineOf(peer.line, `${where}.line`), says = change && said?.(change.change, peer, where)
    const connection: Connection | null = tie === null ? null : {
      key, kind, name, short: shortOf ? shortOf(key) ?? name : undefined, ...(maybe(flag)(head.hasPage, `${where}.instrument.hasPage`) === false ? {} : { href: hrefOf(kind, key) }), group: typeof group === 'string' ? group : group(key), tie, ...(line ? { mini: line } : {}), ...(change ? { change: change.change } : {}),
      basis: [`${weeks} weeks`, ...(says ? [says] : []), ...(change && until && change.to !== until ? [`to ${formatInstrumentDate(change.to)}`] : []), ...(change?.by ? [counting.naming(change.by)] : [])].join(', '),
    }
    return { name, why, connection }
  })(raw.peers, 'peers')
}
