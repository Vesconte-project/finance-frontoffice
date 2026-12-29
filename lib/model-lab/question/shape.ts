import { ModelLabError } from '../contract'

/**
 * Strict readers for the answers about a question. A field that the contract does not have, a code or
 * a unit that it does not know, or a field that is missing is refused (`upstream`), never drawn as a gap.
 * The keys keep their spelling: names of lines and of technical numbers are data.
 */
export type Read<T> = (value: unknown, at: string) => T
export type Of<R> = R extends Read<infer T> ? T : never

export function refuse(at: string, why: string): never {
  const error = new ModelLabError('upstream')
  Object.defineProperty(error, 'cause', { value: `${at}: ${why}` })
  throw error
}

export const str: Read<string> = (v, at) => (typeof v === 'string' ? v : refuse(at, 'not text'))
export const num: Read<number> = (v, at) => (typeof v === 'number' && Number.isFinite(v) ? v : refuse(at, 'not a number'))
export const bool: Read<boolean> = (v, at) => (typeof v === 'boolean' ? v : refuse(at, 'not true or false'))
export const uuid: Read<string> = (v, at) => (typeof v === 'string' && /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(v) ? v : refuse(at, 'not an id'))
/** A calendar day, `2022-11-30`. */
export const day: Read<string> = (v, at) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : refuse(at, 'not a day'))
/** A moment in UTC, with its `Z`. */
export const moment: Read<string> = (v, at) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/.test(v) ? v : refuse(at, 'not a moment in UTC'))
export const nothing: Read<null> = (v, at) => (v === null ? null : refuse(at, 'not null'))
/** The stored question and what only goes back to the server: kept as it came, byte for byte. */
export const kept: Read<Json> = (v) => v as Json

export type Json = null | boolean | number | string | readonly Json[] | { readonly [key: string]: Json }

export const orNull = <T>(read: Read<T>): Read<T | null> => (v, at) => (v === null ? null : read(v, at))
export const list = <T>(read: Read<T>): Read<readonly T[]> => (v, at) => (Array.isArray(v) ? v.map((x, i) => read(x, `${at}[${i}]`)) : refuse(at, 'not a list'))
export const oneOf = <const C extends readonly string[]>(codes: C): Read<C[number]> => (v, at) => (typeof v === 'string' && codes.includes(v) ? v : refuse(at, `not a known code: ${String(v)}`))
export const pair: Read<readonly [string, string]> = (v, at) => (Array.isArray(v) && v.length === 2 ? [day(v[0], at), day(v[1], at)] : refuse(at, 'not two days'))
export const either = <A, B>(a: Read<A>, b: Read<B>): Read<A | B> => (v, at) => {
  try {
    return a(v, at)
  } catch {
    return b(v, at)
  }
}

export function record(v: unknown, at: string): Record<string, unknown> {
  return v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : refuse(at, 'not an object')
}

export const mapOf = <T>(read: Read<T>): Read<Readonly<Record<string, T>>> => (v, at) =>
  Object.fromEntries(Object.entries(record(v, at)).map(([k, x]) => [k, read(x, `${at}.${k}`)]))

type Fields = Readonly<Record<string, Read<unknown>>>
type Fixed<F extends Fields> = { readonly [K in keyof F]: Of<F[K]> }

/** Every field is there, and no other. `some` holds the ones that only some states have. */
export function obj<F extends Fields>(fields: F): Read<Fixed<F>>
export function obj<F extends Fields, S extends Fields>(fields: F, some: S): Read<Fixed<F> & Partial<Fixed<S>>>
export function obj(fields: Fields, some: Fields = {}): Read<unknown> {
  return (v, at) => {
    const from = record(v, at)
    const out: Record<string, unknown> = {}
    for (const key of Object.keys(from)) if (!(key in fields) && !(key in some)) refuse(`${at}.${key}`, 'not in the contract')
    for (const [key, read] of Object.entries(fields)) out[key] = key in from ? read(from[key], `${at}.${key}`) : refuse(`${at}.${key}`, 'missing')
    for (const [key, read] of Object.entries(some)) if (key in from) out[key] = read(from[key], `${at}.${key}`)
    return out
  }
}
