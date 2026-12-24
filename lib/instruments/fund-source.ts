import 'server-only'
import { cache } from 'react'
import { BackendDataError, fetchBackendJson } from '../backend'
import { getViewerUserId } from '../auth'
import { withCurrencyQuery } from '../display-currency'
import { resolveDisplayCurrency } from '../display-currency-server'
import { isoCurrency } from '../display-currency'
import { marketLimitNotice, marketLimitWait } from '../market-limit'
import { retryAfterMs } from '../retry-policy'
import { ready, type Answer } from './answer'
import { FundAnswerError, isPending, readIncome, readMembers, readMoves, readOverlap, readRelated, readRows, readStudy, readThrough, type FundMembers, type FundStudy } from './fund-reader'
import type { FundIncome, FundMapSoon, FundMoves, FundOverlap, FundRows, FundThrough, RelatedFunds } from './fund'
import { hadPart, hadRead, listedFund, sawPart, sawRead, type FundRead, type ListedFund } from './listed-funds'

/** Reads what a fund's page draws, one request for each answer however many blocks use it. */

const TIMEOUT_MS = 9_000
/** An answer still being prepared is asked for once more, after the time it names and never later than this. */
const PREPARED_MS = 5_000
/** What an answer says is still being worked out is asked for once more after this. */
const PENDING_MS = 3_000
/** The band waits this long for the last price, and is drawn without it after that. */
const BAND_MS = 2_500

const later = (ms: number) => new Promise<void>((resolve) => { setTimeout(resolve, ms) })
const path = (symbol: string, end: string) => `/v1/instruments/${encodeURIComponent(symbol)}/${end}`

async function fetched(symbol: string, end: string, context: string): Promise<unknown> {
  const read = () => fetchBackendJson<unknown>(path(symbol, end), { context: `backend.fund.${context}`, timeoutMs: TIMEOUT_MS })
  try {
    return await read()
  } catch (error) {
    const wait = error instanceof BackendDataError && error.status === 503 ? retryAfterMs(error.retryAfter) : null
    if (wait === null || wait > PREPARED_MS) throw error
    await later(wait)
    return read()
  }
}

/** The first answer of each read of a request: the band takes its price from it, whatever is still being worked out. */
const first = cache((symbol: string, end: string, context: string) => fetched(symbol, end, context))
/** With what was still being worked out, when a second answer has it; the first one otherwise. */
async function whole(symbol: string, end: string, context: string): Promise<unknown> {
  const answer = await first(symbol, end, context)
  if (!isPending(answer)) return answer
  await later(PENDING_MS)
  return fetched(symbol, end, context).catch(() => answer)
}

/** An error as the page can say it. What is not the contract's is told to the server's log: it is ours to mend. */
async function failure(error: unknown): Promise<Answer<never>> {
  if (error instanceof FundAnswerError) console.error('[fund]', error.message)
  if (error instanceof BackendDataError && error.status === 409) return { state: 'refused' }
  const limit = marketLimitNotice(error)
  return limit ? { state: 'limit', wait: marketLimitWait(limit), signedIn: Boolean(await getViewerUserId().catch(() => null)) } : { state: 'failed' }
}

const today = () => new Date().toISOString().slice(0, 10)

const notFound = (error: unknown) => error instanceof BackendDataError && error.status === 404

/** A read the backend may not have yet, which is no error: null while it does not. */
async function added(symbol: string, read: FundRead, money: string | null): Promise<unknown> {
  try {
    const answer = await fetched(symbol, money ? withCurrencyQuery(read, money) : read, read)
    sawRead(read, true)
    return answer
  } catch (error) {
    if (!notFound(error)) throw error
    sawRead(read, false)
    return null
  }
}

/** What it holds now; `data` is null when no list of it is held, or nobody knows the ticker. */
export const fundMembers = cache(async (symbol: string): Promise<Answer<FundMembers | null>> => {
  try {
    const members = readMembers(await fetched(symbol, 'members', 'members'), symbol, today())
    sawPart(symbol, 'list', members !== null)
    if (members) sawPart(symbol, 'spread', members.river !== null)
    return ready(members)
  } catch (error) {
    if (!notFound(error)) return failure(error)
    sawPart(symbol, 'list', false)
    return ready(null)
  }
})

/** Its map: from what came, and again when the issuers of its bonds have been added up. The first one stays when they do not come. */
export const fundMap = cache(async (symbol: string): Promise<Answer<FundMapSoon>> => {
  const members = await fundMembers(symbol)
  // A list that was here when the page was found and is not any more did not load.
  if (members.state !== 'ready' || !members.data) return members.state === 'ready' ? { state: 'failed' } : members
  const { map, later: more } = members.data
  const read = async () => { await later(PENDING_MS); return readMembers(await fetched(symbol, 'members', 'members'), symbol, today())?.map ?? map }
  return ready({ map, next: more ? read().catch(() => map) : null })
})

const answer = async <T>(read: () => Promise<T>): Promise<Answer<T>> => { try { return ready(await read()) } catch (error) { return failure(error) } }

export const fundThrough = cache((symbol: string): Promise<Answer<FundThrough>> =>
  answer(async () => readThrough(await fetched(symbol, 'members/history', 'history'), symbol)))

export const fundOverlap = cache((symbol: string): Promise<Answer<FundOverlap | null>> =>
  answer(async () => readOverlap(await fetched(symbol, 'overlap', 'overlap'), symbol)))

/** The backend does not count in the currency it was asked for. */
const unsupported = (error: unknown) => error instanceof BackendDataError && error.status === 422

/** In the reader's currency when one is named. One it cannot be counted in leaves it in the fund's own. Either way the page names the one it shows. */
export const fundStudy = cache((symbol: string, money: string | null): Promise<Answer<FundStudy>> => answer(async () => {
  const own = async () => readStudy(await whole(symbol, 'study', 'study'), symbol, money !== null)
  if (!money) return own()
  try {
    const study = readStudy(await whole(symbol, withCurrencyQuery('study', money), 'study'), symbol, true)
    return study.study ? study : own()
  } catch (error) {
    if (unsupported(error)) return own()
    throw error
  }
}))

/** Every fund's year in one currency: the reader's, or the one this fund trades in when that cannot be counted in. */
export const fundRelated = cache((symbol: string, money: string | null, traded: string | null): Promise<Answer<RelatedFunds>> => answer(async () => {
  const read = async (count: string | null) => readRelated(await whole(symbol, count ? withCurrencyQuery('related', count) : 'related', 'related'), symbol, money !== null, today())
  if (!money) return read(traded)
  try {
    const related = await read(money)
    return related.missing ? read(traded) : related
  } catch (error) {
    if (unsupported(error)) return read(traded)
    throw error
  }
}))

/** What moves it, from prices: the others in the reader's currency, or in the one this fund trades in when that cannot be counted in. */
export const fundMoves = cache((symbol: string, money: string | null, traded: string | null): Promise<Answer<FundMoves>> => answer(async () => {
  const read = async (count: string | null) => {
    const answer = await added(symbol, 'exposure', count)
    if (answer === null) return { missing: false, link: null, currency: null }
    const moves = readMoves(answer, symbol)
    if (!moves.missing) sawPart(symbol, 'moves', moves.link !== null || moves.currency !== null)
    return moves
  }
  if (!money) return read(traded)
  try {
    const moves = await read(money)
    return moves.missing ? read(traded) : moves
  } catch (error) {
    if (unsupported(error)) return read(traded)
    throw error
  }
}))

/** What it paid, in the reader's currency, or in its own when that cannot be counted in. Null when nothing of it can be said. */
export const fundIncome = cache((symbol: string, money: string | null): Promise<Answer<FundIncome | null>> => answer(async () => {
  const own = async () => {
    const answer = await added(symbol, 'income', null)
    if (answer === null) return null
    const income = readIncome(answer, symbol)
    sawPart(symbol, 'payouts', income !== null)
    return income
  }
  if (!money) return own()
  try {
    const answer = await added(symbol, 'income', money)
    return answer === null ? null : readIncome(answer, symbol) ?? own()
  } catch (error) {
    if (unsupported(error)) return own()
    throw error
  }
}))

/** One page of its holdings, for the site's own route. Errors go out as they came. */
export async function fundRows(symbol: string, date: string, page: number): Promise<FundRows> {
  return readRows(await fetchBackendJson<unknown>(path(symbol, `members?date=${date}&page=${page}`), { context: 'backend.fund.rows', timeoutMs: TIMEOUT_MS }), symbol, page)
}

/** The currency an address asks for, when the backend counts in it and the fund does not trade in it. */
export async function moneyAsked(asked: string | undefined, traded: string | null): Promise<string | null> {
  const money = await resolveDisplayCurrency(asked)
  return money && money !== isoCurrency(traded) ? money : null
}

export type FoundFund = {
  fund: ListedFund
  band: FundStudy['band']
  /** The tabs that only some funds have: whether this one does, or the answer that will say so, which nothing waits for. */
  has: Record<FundRead, boolean | Promise<boolean>>
}

/**
 * The fund a ticker names, with what its band says, or null for a ticker that is not a fund, or a fund with no
 * list of holdings: those keep the company's page. A company is told apart from what this server remembers of the
 * search list, so its page asks the backend for nothing here. Holdings that did not come are not a fund without
 * them: its page is drawn, and its blocks say what is missing. In the same way a tab is left out only when it is
 * known to have nothing, or when the backend does not have its read yet.
 */
export async function findFund(symbol: string): Promise<FoundFund | null> {
  const fund = await listedFund(symbol)
  if (!fund || hadPart(fund.symbol, 'list') === false) return null
  const study = answer(async () => readStudy(await first(fund.symbol, 'study', 'study'), fund.symbol, false))
  const { symbol: code } = fund, soon = later(BAND_MS).then(() => null)
  if (hadPart(code, 'list') === undefined) {
    const members = await fundMembers(fund.symbol)
    if (members.state === 'ready' && !members.data) return null
  }
  /** Read when nobody has lately; the tab then draws the same answer. */
  const has = (read: FundRead, had: () => boolean | undefined, ask: () => Promise<unknown>) => {
    const known = () => (hadRead(read) ? had() : hadRead(read))
    return known() ?? ask().then(() => known() !== false)
  }
  const exposure = has('exposure', () => hadPart(code, 'spread') || hadPart(code, 'moves'), () => fundMoves(code, null, isoCurrency(fund.currency)))
  const income = has('income', () => hadPart(code, 'payouts'), () => fundIncome(code, null))
  const known = await Promise.race([study, soon])
  return { fund, band: known?.state === 'ready' ? known.data.band : { value: null, change: null }, has: { exposure, income } }
}
