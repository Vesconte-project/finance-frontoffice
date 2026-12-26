import 'server-only'
import { cache } from 'react'
import type { Answer } from './answer'
import { answered, askAt, foundBy, inTime, reading, type Found } from './ask'
import type { CurrencyChanges, CurrencyRelated, CurrencyShares, CurrencyStudy, CurrencyUsers } from './currencies'
import { readCurrencyChanges, readCurrencyRelated, readCurrencyShares, readCurrencyStudy, readCurrencyUsers } from './currency-reader'
import { listedOfKind } from './listed-funds'
import { PERIODS } from './moving-reader'

/** Reads what the page of a currency draws: one request for each answer, however many blocks use it. */

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/
const KIND = 'currency'
/** The money a currency is read in when the reader names none. */
export const OWN_MONEY = 'USD'

/** One currency, its code when the search list says it, and the reader's money. */
export type CurrencyIn = { id: string; code: string | null; money: string }

const study = cache((id: string, code: string | null, money: string) => reading<CurrencyStudy>(KIND, id, `study?currency=${money}`, (payload, of) => readCurrencyStudy(payload, of, { code, money })))
const related = cache(async (id: string, money: string) => {
  // Its answer has no code of the others: the search list does, and the orbit writes a name where that is not here.
  const codes = new Map((await listedOfKind('currency') ?? []).flatMap((one) => (one.code ? [[one.id, one.code] as const] : [])))
  return reading<CurrencyRelated>(KIND, id, `related?currency=${money}`, (payload, of) => readCurrencyRelated(payload, of, { money, codes }))
})
/** A block of a page that was found: the backend having none of it is a block that did not load. */
const held = async <T,>(answer: Promise<Answer<T | null>>): Promise<Answer<T>> => { const came = await answer; return came.state === 'ready' && came.data === null ? { state: 'failed' } : came as Answer<T> }

export const currencyStudy = ({ id, code, money }: CurrencyIn): Promise<Answer<CurrencyStudy>> => held(study(id, code, money))
export const currencyRelated = ({ id, money }: CurrencyIn): Promise<Answer<CurrencyRelated>> => held(related(id, money))
/** What stock markets did in its months, whatever the reader's money. Null for a backend that does not know the question. */
export const currencyShares = cache((id: string): Promise<Answer<CurrencyShares | null>> => reading<CurrencyShares>(KIND, id, 'exposure', readCurrencyShares))
/** None for one the backend ties to no country. */
export const currencyUsers = cache(async (id: string): Promise<Answer<CurrencyUsers>> => { const came = await reading<CurrencyUsers>(KIND, id, 'links?kind=country', readCurrencyUsers); return came.state === 'ready' ? { state: 'ready', data: came.data ?? [] } : came })
/** Every other currency counted in this one. Its last day is each row's own, so the day asked for only has to be a late one. */
export const currencyChanges = cache((code: string | null): Promise<Answer<CurrencyChanges>> => (code === null ? Promise.resolve({ state: 'failed' }) : answered(KIND, async () =>
  readCurrencyChanges(await askAt(`/v1/instruments/values?kind=currency&currency=${code}&figures=${Object.keys(PERIODS).join(',')}&dates=${new Date().toISOString().slice(0, 10)}`, 'backend.currency.values')))))

export type FoundCurrency = Found<CurrencyStudy> & { code: string | null; /** The money it can be read in, or null while the list of currencies is not here. */ codes: readonly string[] | null }

/** The currency of an address, read in dollars, or null when the backend has no figure of it. */
export const findCurrency = cache(async (slug: string): Promise<FoundCurrency | null> => {
  if (!SLUG.test(slug)) return null
  const id = `currency:${slug}`, all = await listedOfKind('currency'), code = all?.find((one) => one.id === id)?.code ?? null
  const asked = study(id, code, OWN_MONEY), found = await foundBy(id, asked, await inTime(asked))
  return found && { ...found, code, codes: all && all.flatMap((one) => one.code ?? []) }
})
