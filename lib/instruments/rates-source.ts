import 'server-only'
import { cache } from 'react'
import type { Answer } from './answer'
import { answered, askAt, foundBy, inTime, reading, unsupportedMoney, type Found } from './ask'
import type { BankMoves, BankRates, BankStudy, CurveHistory, CurveNow, YieldStudy } from './rates'
import { CURVE_NEWER, curveQuery, readBankMoves, readBankRates, readBankStudy, readCurveHistory, readCurveNow, readYieldStudy } from './rates-reader'

/** Reads what the pages of government bonds and central banks draw: one request for each answer, however many blocks use it. */

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/
const KIND = 'rates'

/** `line` is a maturity, or null for the backend's own first one. */
const curve = cache((id: string, line: string | null) => reading<YieldStudy>(KIND, id, line ? `study?line=${line}` : 'study', readYieldStudy))
const bank = cache((id: string) => reading<BankStudy>(KIND, id, 'study', readBankStudy))
/** A block of a page that was found: the backend having none of it is a block that did not load. */
const held = async <T,>(answer: Promise<Answer<T | null>>): Promise<Answer<T>> => { const came = await answer; return came.state === 'ready' && came.data === null ? { state: 'failed' } : came as Answer<T> }

export const yieldStudy = (id: string, line: string | null): Promise<Answer<YieldStudy>> => held(curve(id, line))
export const bankStudy = (id: string): Promise<Answer<BankStudy>> => held(bank(id))
/** The same for a page of something else: null where the backend has none of it. */
export const bankIfAny = bank

const values = (query: string) => askAt(`/v1/instruments/values?${query}`, 'backend.rates.values')
const ofCurve = (id: string, query: string) => values(`instrument=${encodeURIComponent(id)}&${query}`)

/** The curve on the last day and on the days it is compared with. The first chapter says which days those are. */
export const curveNow = cache(async (id: string): Promise<Answer<CurveNow>> => {
  const study = await yieldStudy(id, null)
  if (study.state !== 'ready') return study
  const { days } = study.data
  /** Without the newest figures, one after the other, until the backend knows all that are asked for. */
  const ask = (known: readonly string[]): Promise<unknown> => ofCurve(id, curveQuery(days, known)).catch((error) => { if (known.length && unsupportedMoney(error)) return ask(known.slice(0, -1)); throw error })
  return answered(KIND, async () => readCurveNow(await ask(CURVE_NEWER), days))
})
/** Every month since the first, for one figure of the curve. Null for a curve that has none of it. */
export const curveHistory = cache((id: string, figure: 'yield' | 'real_yield'): Promise<Answer<CurveHistory | null>> => answered(KIND, async () => {
  const payload = await ofCurve(id, `every=month&figures=${figure}`)
  return Array.isArray((payload as { rows?: unknown } | null)?.rows) && !(payload as { rows: unknown[] }).rows.length ? null : readCurveHistory(payload)
}))

/** Moves of the last three years, each month against the one before it. */
const MONTHS = 36
export const today = () => new Date().toISOString().slice(0, 10)
export const monthsBefore = (day: string, count: number) => new Date(Date.UTC(Number(day.slice(0, 4)), Number(day.slice(5, 7)) - 1 - count, 1)).toISOString().slice(0, 10)
/** A year earlier: the 29 February has the 28th. */
const yearBefore = (day: string) => `${Number(day.slice(0, 4)) - 1}${day.slice(4).replace('-02-29', '-02-28')}`
export const bankMoves = cache((own: string): Promise<Answer<BankMoves>> => answered(KIND, async () => readBankMoves(await values(`kind=central-bank&every=month&from=${monthsBefore(today(), MONTHS)}`), own)))
export const bankRates = cache((own: string): Promise<Answer<BankRates>> => answered(KIND, async () => { const day = today(); return readBankRates(await values(`kind=central-bank&dates=${day},${yearBefore(day)}`), own) }))

const finding = <T extends { name: string }>(kind: 'yields' | 'central-bank', study: (id: string) => Promise<Answer<T | null>>) => cache(async (slug: string): Promise<Found<T> | null> => {
  if (!SLUG.test(slug)) return null
  const id = `${kind}:${slug}`, asked = study(id)
  return foundBy(id, asked, await inTime(asked))
})
/** The curve and the bank of an address, or null when the backend has no figure of it. */
export const findCurve = finding<YieldStudy>('yields', (id) => curve(id, null))
export const findBank = finding<BankStudy>('central-bank', bank)
