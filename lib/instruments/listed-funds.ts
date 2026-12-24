import 'server-only'
import { after } from 'next/server'
import { BackendDataError, fetchBackendJson } from '../backend'

/**
 * Which tickers are funds, for the address that funds and companies share. Every company page asks
 * before its band is drawn, so the answer stays in this server's memory: the public search list, read
 * once an hour, of which only the funds are kept. A list past its hour is still used while the next
 * one is read. No page waits long for a server's first read: it goes on without the page, which is then
 * the company's, and serves the next one. After a read that failed nobody waits again for a while.
 */
export type ListedFund = {
  symbol: string
  name: string
  /** What it is, in the registry's words: "ETF", "Country fund". */
  line: string | null
  /** The currency it trades in. */
  currency: string | null
}

type Funds = ReadonlyMap<string, ListedFund>

const FRESH_MS = 60 * 60_000
/** A company page never waits longer than this for a server's first read of the list. */
const WAIT_MS = 1_500
/** The read itself has the time of any other. */
const READ_MS = 9_000
const PAUSE_MS = 30_000
/** That a fund has no list of holdings is asked again after this: one answer may have been a mistake. */
const NO_LIST_MS = 60_000

let held: { funds: Funds; at: number } | null = null
let pausedUntil = 0
let reading: Promise<Funds> | null = null
/** Funds with a list of holdings (true) or without one (false), as last seen. */
const withList = new Map<string, { has: boolean; at: number }>()

const word = (value: unknown) => (typeof value === 'string' && value.trim() ? value.trim() : null)

/** The funds of the search list. Throws when the answer is not one. */
export function fundsOf(payload: unknown): Funds {
  const items = (payload as { items?: unknown } | null)?.items
  if (!Array.isArray(items)) throw new Error('The search list has no items')
  const funds = new Map<string, ListedFund>()
  for (const item of items as Record<string, unknown>[]) {
    const symbol = word(item?.id)?.toUpperCase()
    if (item?.kind !== 'fund' || !symbol || symbol.includes(':')) continue
    funds.set(symbol, { symbol, name: word(item.name) ?? symbol, line: word(item.line), currency: word(item.currency) })
  }
  return funds
}

/** One reader's limit or session says nothing about the list: the others may still read it. */
const ownRefusal = (error: unknown) => error instanceof BackendDataError && [401, 403, 429].includes(error.status ?? 0)

async function read(): Promise<Funds> {
  try {
    const funds = fundsOf(await fetchBackendJson<unknown>('/v1/instruments/index', { context: 'backend.instruments.funds', timeoutMs: READ_MS }))
    held = { funds, at: Date.now() }
    return funds
  } catch (error) {
    if (!ownRefusal(error)) pausedUntil = Date.now() + PAUSE_MS
    throw error
  }
}

/** One read at a time. */
function readOnce(): Promise<Funds> {
  reading ??= read().finally(() => { reading = null })
  return reading
}

/** Keeps the server at work on a list after this answer has left. */
const finishLater = (work: Promise<unknown>) => { after(work) }

type Hold = (work: Promise<unknown>) => void

/** The list, or null when the page has waited long enough: the read then goes on without it. */
async function soon(work: Promise<Funds>, hold: Hold): Promise<Funds | null> {
  let timer: ReturnType<typeof setTimeout> | undefined
  const wait = new Promise<null>((resolve) => { timer = setTimeout(() => resolve(null), WAIT_MS) })
  try {
    const funds = await Promise.race([work, wait])
    if (!funds) hold(work.catch(() => undefined))
    return funds
  } finally { clearTimeout(timer) }
}

/** The fund a ticker names, or null: a company, a ticker nobody lists, or a list that is not here yet. */
export async function listedFund(symbol: string, { hold = finishLater }: { hold?: Hold } = {}): Promise<ListedFund | null> {
  const key = symbol.toUpperCase()
  if (held) {
    if (Date.now() - held.at > FRESH_MS && Date.now() > pausedUntil && !reading) hold(readOnce().catch(() => undefined))
    return held.funds.get(key) ?? null
  }
  if (Date.now() < pausedUntil) return null
  const shared = reading !== null
  try {
    return (await soon(readOnce(), hold))?.get(key) ?? null
  } catch (error) {
    // The read was another reader's, and it was that reader who was refused.
    if (shared && ownRefusal(error)) return soon(read(), hold).then((funds) => funds?.get(key) ?? null, () => null)
    return null
  }
}

/** Whether a fund had a list of holdings when it was last asked for; undefined when nobody has asked lately. */
export function hadList(symbol: string): boolean | undefined {
  const seen = withList.get(symbol.toUpperCase())
  return seen && Date.now() - seen.at <= (seen.has ? FRESH_MS : NO_LIST_MS) ? seen.has : undefined
}
export function sawList(symbol: string, has: boolean) {
  withList.set(symbol.toUpperCase(), { has, at: Date.now() })
}

/** For tests: a server that has just started. */
export function forgetListedFunds() {
  held = null
  reading = null
  pausedUntil = 0
  withList.clear()
}
