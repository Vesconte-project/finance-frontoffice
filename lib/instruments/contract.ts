import 'server-only'
import type { StudyMeasure } from './study'
import type { InstrumentDate, InstrumentUnit, SeriesGap, SeriesPoint } from './view'
import { ready, type Answer } from './answer'
import { parseDate } from '../format-date'
import { formatInstrumentDate, listed } from './format'
import type { InstrumentKind } from './kinds'
import type { OnlyRecounted } from './recounted'

/**
 * How the backend's answers on an instrument are read, field by field, and the parts that several of them
 * share. A reader of one kind (`fund-reader.ts`, `indicator-reader.ts`) says what its page draws with them.
 * An answer that is not what the contract says is refused whole, but for the parts that a reader takes `apart`.
 */

export class AnswerError extends Error {
  constructor(where: string) {
    super(`An answer is not what the contract says: ${where}`)
    this.name = 'AnswerError'
  }
}

export type Raw = Readonly<Record<string, unknown>>
export type Read<T> = (value: unknown, where: string) => T

export const refuse = (where: string): never => { throw new AnswerError(where) }
/** A part that an answer can do without: when it is not what the contract says its own block did not load, and the rest is read. */
export function apart<T>(kind: string, read: () => T): Answer<T> {
  try { return ready(read()) } catch (error) {
    if (!(error instanceof AnswerError)) throw error
    console.error(`[${kind}]`, error.message)
    return { state: 'failed' }
  }
}
const DAY = /^\d{4}-\d{2}-\d{2}$/

export const object: Read<Raw> = (value, where) => (value && typeof value === 'object' && !Array.isArray(value) ? value as Raw : refuse(where))
export const number: Read<number> = (value, where) => (typeof value === 'number' && Number.isFinite(value) ? value : refuse(where))
export const count: Read<number> = (value, where) => (Number.isInteger(value) && (value as number) >= 0 ? value as number : refuse(where))
export const words: Read<string> = (value, where) => (typeof value === 'string' && value.trim() ? value.trim() : refuse(where))
export const day: Read<string> = (value, where) => (typeof value === 'string' && DAY.test(value) ? value : refuse(where))
export const flag: Read<boolean> = (value, where) => (typeof value === 'boolean' ? value : refuse(where))
export const oneOf = <T extends string>(...known: readonly T[]): Read<T> => (value, where) => (known.includes(value as T) ? value as T : refuse(where))
/** Null as null; a field left out is not null. */
export const orNull = <T,>(read: Read<T>): Read<T | null> => (value, where) => (value === null ? null : read(value, where))
/** A field the source may leave out. */
export const maybe = <T,>(read: Read<T>): Read<T | null> => (value, where) => (value === undefined || value === null ? null : read(value, where))
export const each = <T,>(read: Read<T>): Read<T[]> => (value, where) => (Array.isArray(value) ? value.map((item, index) => read(item, `${where}[${index}]`)) : refuse(where))
/** Dated figures, oldest first. */
export const points: Read<SeriesPoint[]> = (value, where) => {
  const read = each((item, at): SeriesPoint => { const raw = object(item, at); return { date: day(raw.date, `${at}.date`), value: number(raw.value, `${at}.value`) } })(value, where)
  return read.length && read.every((point, index) => index === 0 || point.date > read[index - 1].date) ? read : refuse(where)
}

/** Whether some of the answer, or that `part` of it, is still being worked out: it is then asked for again. One that does not say has it all. */
export function isPending(payload: unknown, part?: string): boolean {
  const pending = maybe(each(words))(object(payload, 'answer').pending, 'pending') ?? []
  return part === undefined ? pending.length > 0 : pending.includes(part)
}

/** Who the answer is about: the instrument it was asked for, and its name. */
/** `kinds`: what it can be. Nobody has said yet what an `unclassified` listing is. */
export function headOf(payload: unknown, id: string, ...kinds: readonly (InstrumentKind | 'unclassified')[]): { raw: Raw; name: string } {
  const raw = object(payload, 'answer'), head = object(raw.instrument, 'instrument')
  if (head.id !== id) refuse('instrument.id')
  oneOf(...kinds)(head.kind, 'instrument.kind')
  return { raw, name: words(head.name, 'instrument.name') }
}

/** Where the terms of a source ask for the year, its line has this in place of it. */
const YEAR = '[year]'
/** The line a source asks for, whole. */
export const credit: Read<string> = (value, where) => words(value, where).replace(YEAR, String(new Date().getUTCFullYear()))
/** The day a source says it was last updated, of any that says one. */
export const updatedIn = (source: Raw, at: string): { updatedOn?: InstrumentDate } => (source.updatedOn === undefined ? {} : { updatedOn: day(source.updatedOn, `${at}.updatedOn`) })
/** A price by month is one of `ours` when its average is worked out from the price of each day. */
const BY_MONTH = 'monthly'
/** Who published the figures, in the words they ask for, and the site's names of the ones that came from each; of those, the ones the backend worked out. */
export const sourcesIn = (value: unknown, names: Readonly<Record<string, string>>) => each((item, at) => {
  const source = object(item, at), named = (keys: readonly string[]) => [...new Set(keys.flatMap((key) => (Object.hasOwn(names, key) ? [names[key]] : [])))]
  const ours = maybe(each(words))(source.ours, `${at}.ours`) ?? []
  return { words: credit(source.attribution, `${at}.attribution`), ...updatedIn(source, at), figures: named(each(words)(source.figures, `${at}.figures`)), ours: named(ours), ...(ours.includes(BY_MONTH) ? { ofDays: true as const } : {}) }
})(value, 'sources').filter(({ figures }) => figures.length)

const LINKS: Readonly<Record<string, string>> = { source: 'Source of the figures', licence: 'Licence' }
/** The pages of a source that stand beside its line. */
export const linksIn = (value: unknown) => each((item, at) => {
  const link = object(item, at), kind = words(link.kind, `${at}.kind`), href = words(link.url, `${at}.url`)
  return Object.hasOwn(LINKS, kind) && href.startsWith('https://') ? [{ label: LINKS[kind], href }] : []
})(value, 'links').flat()

/* ---------- Periods ---------- */

/** How often a figure comes. One of a whole month, quarter, half-year or year is sent by the first day of it. */
export type Every = 'day' | 'month' | 'quarter' | 'half_year' | 'year'
const MONTHS = { month: 1, quarter: 3, half_year: 6, year: 12 } as const
export function periodOf(date: string, every: Every, where: string): InstrumentDate {
  if (every === 'day') return date
  const year = date.slice(0, 4), first = Number(date.slice(5, 7))
  if (!date.endsWith('-01') || (first - 1) % MONTHS[every]) return refuse(where)
  return every === 'year' ? year : every === 'half_year' ? `${year}-S${(first + 5) / 6}` : every === 'quarter' ? `${year}-Q${(first + 2) / 3}` : date.slice(0, 7)
}
/** The first day of the period that a day is in. */
export const startOf = (date: string, every: Exclude<Every, 'day'>) => `${date.slice(0, 4)}-${String(Math.floor((Number(date.slice(5, 7)) - 1) / MONTHS[every]) * MONTHS[every] + 1).padStart(2, '0')}-01`
export const inPeriods = (list: readonly SeriesPoint[], every: Every, where: string): SeriesPoint[] => list.map(({ date, value }) => ({ date: periodOf(date, every, where), value }))
/** The first day of the period so many after the one of a date. */
const move = (date: string, every: Every, by: number) => (every === 'day' ? new Date(Date.parse(date) + by * 86_400_000) : new Date(Date.UTC(Number(date.slice(0, 4)), Number(date.slice(5, 7)) - 1 + by * MONTHS[every], 1))).toISOString().slice(0, 10)

export const month: Read<InstrumentDate> = (value, where) => periodOf(day(value, where), 'month', where)
export const monthly = (list: readonly SeriesPoint[]): SeriesPoint[] => list.map(({ date, value }) => ({ date: date.slice(0, 7), value }))
export const NOT_PUBLISHED = 'Not published'
/** The months, or quarters, a line has no figure of. A figure can need another one than its own: the same a year before. */
export const periodGaps = (value: unknown, where: string, every: Every = 'month', series?: string): SeriesGap[] => each((item, at): SeriesGap => {
  const read: Read<InstrumentDate> = (sent, place) => periodOf(day(sent, place), every, place)
  const gap = object(item, at), date = read(gap.date, `${at}.date`), without = each(read)(gap.without, `${at}.without`)
  const reason = without.includes(date) || !without.length ? NOT_PUBLISHED : `${without.map(formatInstrumentDate).join(' and ')} ${without.length > 1 ? 'were' : 'was'} not published`
  return { from: date, to: date, reason, ...(series ? { series } : {}) }
})(value, where)
/** The days, or periods, a line has no figure of. The backend names the last one before them and the first one after. */
export const holesOf = (value: unknown, where: string, every: Every = 'day', reason = NOT_PUBLISHED): SeriesGap[] => each((item, at): SeriesGap => {
  const hole = object(item, at), from = periodOf(move(day(hole.from, `${at}.from`), every, 1), every, at), to = periodOf(move(day(hole.to, `${at}.to`), every, -1), every, at)
  return from <= to ? { from, to, reason } : refuse(at)
})(value, where)

/** The first periods of another way of counting, for a line or a reading that has some (`recounted.ts`). An answer without any does not say the word. */
export function breaksOf(one: Raw, where: string, every: Every = 'day'): { breaks?: InstrumentDate[] } {
  const breaks = (maybe(each(day))(one.breaks, `${where}.breaks`) ?? []).map((date) => periodOf(date, every, `${where}.breaks`))
  if (breaks.some((date, at) => at > 0 && date <= breaks[at - 1])) refuse(`${where}.breaks`)
  return breaks.length ? { breaks } : {}
}

/** The first days at an exchange rate of another source, for an answer whose line was read in another money (`rate-sources.ts`). */
export function rateBreaksOf(raw: Raw): { rateBreaks?: InstrumentDate[] } {
  const { breaks } = breaksOf({ breaks: raw.rateBreaks }, 'rateBreaks')
  return breaks ? { rateBreaks: breaks } : {}
}
/** Whether the two ends of a change have exchange rates of different sources. */
export const acrossRates = (change: Raw, where: string) => maybe(flag)(change.acrossRateSources, `${where}.acrossRateSources`) === true

/** For a line of `/study` without any figure because each would be of two ways of counting. Null when that is not why. */
export function onlyRecounted(raw: Raw, every: Every = 'day'): OnlyRecounted | null {
  const { breaks } = breaksOf(raw, 'answer', every)
  return breaks && each(object)(raw.series, 'series').length === 0 ? { recounted: breaks } : null
}

/** What each period is called after the change over it, and how long it is, in days or in months. */
const PERIOD: Readonly<Record<string, { name: string } & ({ days: number } | { months: number })>> = {
  '1D': { name: 'in 1 day', days: 1 }, '1W': { name: 'in 1 week', days: 7 }, '1M': { name: 'in 1 month', months: 1 }, '6M': { name: 'in 6 months', months: 6 },
  '1Y': { name: 'in 1 year', months: 12 }, '5Y': { name: 'in 5 years', months: 60 }, '10Y': { name: 'in 10 years', months: 120 }, '20Y': { name: 'in 20 years', months: 240 },
}
/** A change starts on the last day with a value by its calendar date. So many days before it are a weekend with its holidays, as from Maundy Thursday to the Tuesday after; more are days without a figure. */
const WEEKEND = 4
export const sinceDay = (from: InstrumentDate) => `since ${formatInstrumentDate(from)}`
/** "since Apr 12, 2001" for a change that starts days before its period does. Null where the period says it well enough: the page then writes "1 day" or "1 week". */
export function lateStart(period: string, from: InstrumentDate, to: InstrumentDate): string | null {
  const start = parseDate(from), end = parseDate(to)
  if (!Object.hasOwn(PERIOD, period) || !start || !end) return null
  const length = PERIOD[period], year = end.getUTCFullYear(), month = end.getUTCMonth(), day = end.getUTCDate()
  const due = 'days' in length ? Date.UTC(year, month, day - length.days) : Date.UTC(year, month - length.months, Math.min(day, new Date(Date.UTC(year, month + 1 - length.months, 0)).getUTCDate()))
  return (due - start.getTime()) / 86_400_000 > WEEKEND ? sinceDay(from) : null
}
/** The same for a change that is shown where the name of its period already is. */
export const lateIn = (period: string, from: InstrumentDate, to: InstrumentDate): { late?: string } => { const late = lateStart(period, from, to); return late ? { late } : {} }
/** What stands after a change over a period: its name, or the day it starts on where that is not the one its name promises, or where it has no name. */
export const overPeriod = (period: string, from: InstrumentDate, to: InstrumentDate) => lateStart(period, from, to) ?? periodName(period, from)
/** Its name alone, for a line whose values are more days apart than that: a weekly report can always be six days before. */
export const periodName = (period: string, from: InstrumentDate) => (Object.hasOwn(PERIOD, period) ? PERIOD[period].name : sinceDay(from))
export const unitOf = (value: unknown, where: string): InstrumentUnit | null => {
  const raw = object(value, where), kind = oneOf('money', 'money-compact', 'percent')(raw.kind, `${where}.kind`), currency = orNull(words)(raw.currency, `${where}.currency`)
  // An amount in a currency nobody knows is written without one.
  return kind === 'percent' ? { kind } : currency ? { kind, currency } : kind === 'money' ? { kind: 'index', decimals: 2 } : null
}

/** The readings do not all go back as far: "Usual range, 20 years; Inflation, 5 years". */
export function usualWords(readings: readonly { label: string; years: number }[]): string {
  const [most, ...fewer] = [...new Set(readings.map(({ years }) => years))].sort((a, b) => b - a), length = (years: number) => `${years} ${years === 1 ? 'year' : 'years'}`
  return [`Usual range, ${length(most)}`, ...fewer.map((years) => `${listed(readings.filter((one) => one.years === years).map(({ label }) => label))}, ${length(years)}`)].join('; ')
}

/**
 * How often a reading of `/study` comes: by the day, unless it says by the month or the quarter. Null for a rhythm the backend has before the
 * page has words for it: the reading is then left out, and logged.
 */
export function rhythmOf(one: Raw, key: string, where: string, kind: string): Exclude<Every, 'half_year' | 'year'> | null {
  const every = maybe(words)(one.every, `${where}.every`) ?? 'day'
  if (every === 'day' || every === 'month' || every === 'quarter') return every
  console.error(`[${kind}]`, `A reading with a rhythm without words here is left out: ${key} ${every}`)
  return null
}

/** One reading of `/study`: its history, and where its last value stands. `of` is the day of that value, `years` how far back its usual range goes. It stands nowhere when a new way of counting began within those years. */
export function readingOf(one: Raw, where: string): Pick<StudyMeasure, 'points' | 'place' | 'usual'> & { draw: 'line' | 'steps'; of: string; years: number } {
  const draw = oneOf('line', 'steps')(one.draw, `${where}.draw`), held = points(one.points, `${where}.points`), place = orNull(object)(one.place, `${where}.place`)
  if (!place) return { draw, of: held[held.length - 1].date, years: 0, points: held }
  const usual = orNull(object)(place.usual, `${where}.place.usual`)
  const range = usual ? { low: number(usual.low, `${where}.place.usual.low`), high: number(usual.high, `${where}.place.usual.high`) } : null
  return {
    draw, points: held, of: day(place.date, `${where}.place.date`), years: Math.max(1, Math.round(number(place.years, `${where}.place.years`))),
    place: { low: number(place.low, `${where}.place.low`), high: number(place.high, `${where}.place.high`), ...(range ? { usual: [range.low, range.high] as const } : {}) }, ...(range ? { usual: range } : {}),
  }
}
