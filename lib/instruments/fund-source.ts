import 'server-only'
import { cache } from 'react'
import { fetchBackendJson } from '../backend'
import { currencyUnit } from '../currency'
import { exchangeDisplayName } from '../exchange-names'
import { getStockResearchData } from '../stock-research'
import { withCurrencyQuery } from '../display-currency'
import { resolveDisplayCurrency } from '../display-currency-server'
import { ready, type Answer } from './answer'
import { answered, ask, failure, later, notFound, PENDING_MS, readPath, TIMEOUT_MS, unsupportedMoney, withPending } from './ask'
import { isSeenThrough, listBefore, readChanges, readIncome, readMembers, readMoves, readOverlap, readRelated, readRows, readStudy, readThrough, type FundMembers, type FundStudy } from './fund-reader'
import { fundAboutOf, NOTHING_SAID, type FundAbout } from './fund-about'
import type { FundIncome, FundMapSoon, FundMoves, FundOverlap, FundRows, FundThrough, ListChanges, RelatedFunds } from './fund'
import { hadPart, hadRead, listedFund, sawPart, sawRead, type FundRead, type ListedFund } from './listed-funds'

/** Reads what a fund's page draws, and an index's of the fund it is seen through, by the id of either: one request for each answer however many blocks use it. */

/** Nothing is held of it. An index has no list too where the backend does not know the question of an index yet. */
const noneHeld = (id: string, error: unknown) => notFound(error) || (isSeenThrough(id) && unsupportedMoney(error))

const fetched = (symbol: string, end: string, context: string) => ask(symbol, end, `backend.fund.${context}`)

/** The first answer of each read of a request: the band takes its price from it, whatever is still being worked out. */
const first = cache((symbol: string, end: string, context: string) => fetched(symbol, end, context))
/** With what was still being worked out, when a second answer has it; the first one otherwise. */
const whole = async (symbol: string, end: string, context: string) => withPending(await first(symbol, end, context), () => fetched(symbol, end, context))

const today = () => new Date().toISOString().slice(0, 10)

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
    const members = readMembers(await first(symbol, 'members', 'members'), symbol, today())
    sawPart(symbol, 'list', members !== null)
    if (members) sawPart(symbol, 'spread', members.river !== null)
    return ready(members)
  } catch (error) {
    if (!noneHeld(symbol, error)) return failure('fund', error)
    sawPart(symbol, 'list', false)
    return ready(null)
  }
})

/** Its map: from what came, and again when the issuers of its bonds have been added up. The first one stays when they do not come. */
export const fundMap = cache(async (symbol: string): Promise<Answer<FundMapSoon | null>> => {
  const members = await fundMembers(symbol)
  if (members.state !== 'ready') return members
  // No list of it is held, which is no failure.
  if (!members.data) return ready(null)
  const { map, later: more } = members.data
  const read = async () => { await later(PENDING_MS); return readMembers(await fetched(symbol, 'members', 'members'), symbol, today())?.map ?? map }
  return ready({ map, next: more ? read().catch(() => map) : null })
})

const answer = <T,>(read: () => Promise<T>) => answered('fund', read)

/** What is said of it besides its list and its prices. */
export const fundAbout = cache((symbol: string, line: string | null): Promise<Answer<FundAbout>> => answer(async () => {
  try {
    const data = await getStockResearchData(symbol, null, 'fund')
    return fundAboutOf(data, line, exchangeDisplayName(data.summary.asset?.exchange ?? null))
  } catch (error) {
    // Nothing is said of it, which is no failure.
    if (notFound(error)) return { ...NOTHING_SAID, facts: line ? [{ label: 'Type', value: line }] : [] }
    throw error
  }
}))

/** What it held on every date. Null only for an index that no fund's list is held of. */
export const fundThrough = cache((symbol: string): Promise<Answer<FundThrough | null>> => answer(async () => {
  try {
    return readThrough(await fetched(symbol, 'members/history', 'history'), symbol, today())
  } catch (error) {
    if (isSeenThrough(symbol) && noneHeld(symbol, error)) return null
    throw error
  }
}))

/** Whether it is known that no list of it is held: a list that did not load is not that. */
const isWithoutList = async (symbol: string) => { const members = await fundMembers(symbol); return members.state === 'ready' && members.data === null }

/** An answer that rests on the list, or null for a fund without one, of which the backend may say that there is no such answer. */
export const fromList = async <T,>(symbol: string, answer: Promise<Answer<T>>): Promise<Answer<T | null>> => {
  const came = await answer
  return (came.state !== 'ready' || came.data === null) && await isWithoutList(symbol) ? ready(null) : came
}

/** What is in its newest list and not in the one before, and the other way round: both are read whole. */
export const fundChanges = cache((symbol: string): Promise<Answer<ListChanges | null>> => answer(async () => {
  let newest: unknown
  try {
    newest = await first(symbol, 'members', 'members')
  } catch (error) {
    if (noneHeld(symbol, error)) return null
    throw error
  }
  const lists = listBefore(newest, symbol)
  if (!lists) return null
  const page = (date: string, number: number) => fetched(symbol, `members?date=${date}&page=${number}`, 'changes')
  const rest = (date: string, pages: number) => Promise.all(Array.from({ length: pages - 1 }, (_, index) => page(date, index + 1)))
  const before = async (date: string) => { const start = await page(date, 0); return [start, ...await rest(date, listBefore(start, symbol)?.pages ?? 1)] }
  const [now, then] = await Promise.all([rest(lists.date, lists.pages), lists.before ? before(lists.before) : []])
  return readChanges([newest, ...now], then, symbol, today())
}))

export const fundOverlap = cache((symbol: string): Promise<Answer<FundOverlap | null>> =>
  answer(async () => readOverlap(await fetched(symbol, 'overlap', 'overlap'), symbol)))

/** In the reader's currency when one is named. One it cannot be counted in leaves it in the fund's own. Either way the page names the one it shows. */
export const fundStudy = cache((symbol: string, money: string | null): Promise<Answer<FundStudy>> => answer(async () => {
  const own = async () => readStudy(await whole(symbol, 'study', 'study'), symbol, money !== null)
  if (!money) return own()
  try {
    const study = readStudy(await whole(symbol, withCurrencyQuery('study', money), 'study'), symbol, true)
    return study.study ? study : own()
  } catch (error) {
    if (unsupportedMoney(error)) return own()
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
    if (unsupportedMoney(error)) return read(traded)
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
    if (unsupportedMoney(error)) return read(traded)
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
    if (unsupportedMoney(error)) return own()
    throw error
  }
}))

/** One page of its holdings, for the site's own route. Errors go out as they came. */
export async function fundRows(symbol: string, date: string, page: number): Promise<FundRows> {
  return readRows(await fetchBackendJson<unknown>(readPath(symbol, `members?date=${date}&page=${page}`), { context: 'backend.fund.rows', timeoutMs: TIMEOUT_MS }), symbol, page)
}

/** The currency an address asks for, when the backend counts in it and the fund does not trade in it. */
export async function moneyAsked(asked: string | undefined, traded: string | null): Promise<string | null> {
  const money = await resolveDisplayCurrency(asked)
  return money && money !== currencyUnit(traded)?.currency ? money : null
}

export type FoundFund = {
  fund: ListedFund
  /** What the band says of its price: nothing waits for it. Without figures it says none. */
  band: Promise<FundStudy['band']>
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
  if (!fund) return null
  const study = answer(async () => readStudy(await first(fund.symbol, 'study', 'study'), fund.symbol, false))
  const { symbol: code } = fund, band = study.then((known) => (known.state === 'ready' ? known.data.band : { value: null, change: null }))
  /** Read when nobody has lately; the tab then draws the same answer. */
  const has = (read: FundRead, had: () => boolean | undefined, ask: () => Promise<unknown>) => {
    const known = () => (hadRead(read) ? had() : hadRead(read))
    return known() ?? ask().then(() => known() !== false)
  }
  // A list in more than one sector or country is enough for its tab. Its links can take seconds: they are asked for here only where the list is not enough.
  const moves = () => has('exposure', () => hadPart(code, 'moves'), () => fundMoves(code, null, currencyUnit(fund.currency)?.currency ?? null))
  // Without a list the tab has what the fund's source says of its holdings and sectors, or the places of both.
  const list = () => (hadPart(code, 'list') === false ? true : hadPart(code, 'spread'))
  const spread = list() ?? fundMembers(code).then(() => list() ?? true)
  const exposure = typeof spread === 'boolean' ? spread || moves() : spread.then((any) => any || moves())
  const paid = has('income', () => hadPart(code, 'payouts'), () => fundIncome(code, null))
  // What its source says of its distributions is there too, also where no payout is known.
  const says = () => fundAbout(code, fund.line).then((about) => about.state !== 'ready' || about.data.distributions.length > 0)
  const income = paid === true || (paid === false ? says() : paid.then((any) => any || says()))
  return { fund, band, has: { exposure, income } }
}
