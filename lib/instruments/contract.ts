import 'server-only'
import type { StudyMeasure } from './study'
import type { InstrumentUnit, SeriesPoint } from './view'

/**
 * How the backend's answers on an instrument are read, field by field, and the parts that several of them
 * share. A reader of one kind (`fund-reader.ts`, `indicator-reader.ts`) says what its page draws with them.
 * An answer that is not what the contract says is refused whole.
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

/** A range's length, after the change over it. */
export const PERIOD = { '1W': 'in 1 week', '1M': 'in 1 month', '6M': 'in 6 months', '1Y': 'in 1 year', '5Y': 'in 5 years', '10Y': 'in 10 years' } as const
export const unitOf = (value: unknown, where: string): InstrumentUnit | null => {
  const raw = object(value, where), kind = oneOf('money', 'money-compact', 'percent')(raw.kind, `${where}.kind`), currency = orNull(words)(raw.currency, `${where}.currency`)
  // An amount in a currency nobody knows is written without one.
  return kind === 'percent' ? { kind } : currency ? { kind, currency } : kind === 'money' ? { kind: 'index', decimals: 2 } : null
}

/** The readings do not all go back as far: "Usual range, up to 20 years". */
export const usualWords = (years: readonly number[]) => { const most = Math.max(...years); return `Usual range, ${years.length > 1 ? 'up to ' : ''}${most} ${most === 1 ? 'year' : 'years'}` }

/** One reading of `/study`: its history, and where its last value stands. `of` is the day of that value, `years` how far back its usual range goes. */
export function readingOf(one: Raw, where: string): Pick<StudyMeasure, 'points' | 'place' | 'usual'> & { draw: 'line' | 'steps'; of: string; years: number } {
  const place = object(one.place, `${where}.place`), usual = orNull(object)(place.usual, `${where}.place.usual`)
  const range = usual ? { low: number(usual.low, `${where}.place.usual.low`), high: number(usual.high, `${where}.place.usual.high`) } : null
  return {
    draw: oneOf('line', 'steps')(one.draw, `${where}.draw`), of: day(place.date, `${where}.place.date`), years: Math.max(1, Math.round(number(place.years, `${where}.place.years`))),
    points: points(one.points, `${where}.points`),
    place: { low: number(place.low, `${where}.place.low`), high: number(place.high, `${where}.place.high`), ...(range ? { usual: [range.low, range.high] as const } : {}) }, ...(range ? { usual: range } : {}),
  }
}
