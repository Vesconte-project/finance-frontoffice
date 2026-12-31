import { formatMoney } from './currency'
import { formatMonth } from './format-date'
import { figureSourceName } from './research-provenance'

/**
 * What the insiders of a company bought and sold, as `/v1/tickers/{ticker}/insider-trades` answers it. Only reading and words are
 * here: what counts, and who counts as one, is the backend's. Nothing is added up over those who filed, because two of them can each
 * file a form about one trade, and nothing is compared with the percentage held by insiders, which is another measure.
 */

const ROLES = { director: 'director', officer: 'officer', ten_percent_owner: 'owner of over 10%', other: 'other insider' } as const
const KINDS = ['purchase', 'sale', 'grant', 'exercise', 'tax', 'gift', 'conversion', 'other'] as const

export type Insider = { name: string; roles: (keyof typeof ROLES)[]; title: string | null }
/** `shares` and `value` are null where a form leaves them out, never zero. Amounts are dollars. */
export type InsiderSum = { insiders: Insider[]; trades: number; shares: number | null; value: number | null }
/** `filers`: those who filed, alone or together, and not persons. `more`: others than those of `byFiler`. */
export type InsiderSide = { filers: number; trades: number; more: boolean; byFiler: InsiderSum[] }
/** `unread`: a form of it could not be read, so a trade can be missing. `doubted`: a later amendment may change a trade of it, or bring one into it, and the forms do not say how. */
export type InsiderPeriod = { key: string; label: string; from: string; until: string; unread: boolean; doubted: boolean; bought: InsiderSide; sold: InsiderSide }
export type InsiderTrade = {
  id: string
  insiders: Insider[]
  tradedOn: string
  kind: (typeof KINDS)[number]
  direction: 'acquired' | 'disposed'
  /** An option or another right: its number counts those rights, not shares. */
  derivative: boolean
  security: string | null
  shares: number | null
  price: number | null
  form: string
  doubted: boolean
  documentUrl: string
}
export type InsiderTrades =
  | { state: 'being_built' }
  /** The company has no number at the SEC that we know. */
  | { state: 'not_there' }
  /** It could not be read, here or by the backend, and it can be the next time. */
  | { state: 'failed' }
  | { state: 'read'; periods: InsiderPeriod[]; latest: InsiderTrade[]; sourceName: string }

type Raw = Record<string, unknown>
/** What is not of the contract. It ends the reading, and the answer is then no answer. */
class Malformed extends Error {}
function must(held: boolean): asserts held { if (!held) throw new Malformed() }

const isRow = (value: unknown): value is Raw => typeof value === 'object' && value !== null && !Array.isArray(value)
const row = (value: unknown): Raw => { must(isRow(value)); return value }
function list<T>(value: unknown, read: (row: Raw) => T): T[] { must(Array.isArray(value)); return value.map((one) => read(row(one))) }
const text = (value: unknown): string => { must(typeof value === 'string' && value.trim() !== ''); return value }
const day = (value: unknown): string => { must(typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value))); return value }
const count = (value: unknown): number => { must(Number.isInteger(value) && (value as number) >= 0); return value as number }
const flag = (value: unknown): boolean => { must(typeof value === 'boolean'); return value }
const amount = (value: unknown): number | null => { must(value === null || (typeof value === 'number' && Number.isFinite(value) && value >= 0)); return value as number | null }
function orNull<T>(value: unknown, read: (value: unknown) => T): T | null { return value === null ? null : read(value) }
const document = (value: unknown): string => { must(typeof value === 'string' && value.startsWith('https://')); return value }

function insiders(value: unknown): Insider[] {
  const read = list(value, (one) => {
    must(Array.isArray(one.roles))
    // A word that the site does not have yet says nothing, and takes nothing away.
    return { name: text(one.name), roles: one.roles.filter((role): role is keyof typeof ROLES => Object.hasOwn(ROLES, role)), title: orNull(one.title, text) }
  })
  must(read.length > 0)
  return read
}

const side = (value: unknown): InsiderSide => {
  const { filers, trades, more, byFiler } = row(value)
  return {
    filers: count(filers), trades: count(trades), more: flag(more),
    byFiler: list(byFiler, (one) => ({ insiders: insiders(one.insiders), trades: count(one.trades), shares: amount(one.shares), value: amount(one.value) })),
  }
}

/** A period that is not whole begins later or ends earlier than its name says, or lacks a form: its first day names it. Two that begin together are one. */
function periods(value: unknown): InsiderPeriod[] {
  const read = list(value, (one) => {
    const months = count(one.months), from = day(one.from)
    return { key: String(months), label: flag(one.whole) ? `${months} months` : `Since ${formatMonth(from)}`, from, until: day(one.until), unread: flag(one.unread), doubted: flag(one.doubted), bought: side(one.purchases), sold: side(one.sales) }
  })
  return read.filter((period, index) => !read.slice(0, index).some(({ from }) => from === period.from))
}

const trade = (one: Raw): InsiderTrade => {
  must(one.direction === 'acquired' || one.direction === 'disposed')
  return {
    id: text(one.id), insiders: insiders(one.insiders), tradedOn: day(one.tradedOn), kind: KINDS.find((kind) => kind === one.kind) ?? 'other', direction: one.direction,
    derivative: flag(one.derivative), security: orNull(one.security, text), shares: amount(one.shares), price: amount(one.price), form: text(one.form), doubted: flag(one.doubted), documentUrl: document(one.documentUrl),
  }
}

/** Null for what is no such answer, or is one of another company. */
export function parseInsiderTrades(value: unknown, ticker: string): InsiderTrades | null {
  try {
    const answer = row(value)
    must(answer.symbol === ticker)
    if (!flag(answer.available)) return { state: 'failed' }
    if (answer.reason === 'no_insider_trades_collected_yet') return { state: 'being_built' }
    if (answer.reason === 'company_not_with_the_sec') return { state: 'not_there' }
    must(answer.reason === null || answer.reason === 'no_insider_trades' || answer.reason === 'some_forms_not_read')
    const sourceName = figureSourceName(answer), latest = list(answer.rows, trade), read = periods(answer.totals)
    must(sourceName !== null)
    // Without a stretch of days of which every form was read, or with one that ended before the periods begin, nobody can count.
    if (!read.length) return { state: 'being_built' }
    return { state: 'read', periods: read, latest, sourceName }
  } catch (error) {
    if (error instanceof Malformed) return null
    throw error
  }
}

/** The office, in the words of the form; without it, what the person is to the company. */
export function insiderRole({ title, roles }: Insider): string | null {
  if (title) return title
  const words = roles.map((role) => ROLES[role]).join(', ')
  return words ? words[0].toUpperCase() + words.slice(1) : null
}

/** Those who filed a form together are one: the first is named. */
export function insiderNames([first, ...others]: readonly Insider[]): string {
  return others.length ? `${first.name} and ${others.length} ${others.length === 1 ? 'other' : 'others'}` : first.name
}

/** A part of a share is not zero shares: a small number keeps two figures. */
const number = (value: number) => value.toLocaleString('en-US', value < 10 ? { maximumSignificantDigits: 2 } : { maximumFractionDigits: 0 })
export const shareWords = (shares: number) => `${number(shares)} ${number(shares) === '1' ? 'share' : 'shares'}`

const VERBS: Record<InsiderTrade['kind'], Record<InsiderTrade['direction'], readonly [verb: string, end?: string]>> = {
  purchase: { acquired: ['Bought'], disposed: ['Disposed of'] },
  sale: { acquired: ['Acquired'], disposed: ['Sold'] },
  grant: { acquired: ['Granted'], disposed: ['Returned'] },
  exercise: { acquired: ['Exercised'], disposed: ['Exercised'] },
  tax: { acquired: ['Acquired'], disposed: ['Gave up', 'for tax or costs'] },
  gift: { acquired: ['Received', 'as a gift'], disposed: ['Gave away'] },
  conversion: { acquired: ['Converted'], disposed: ['Converted'] },
  other: { acquired: ['Acquired'], disposed: ['Disposed of'] },
}

/** One trade in plain words. A price is said only where shares were bought or sold: that of an option is not what was paid for a share. */
export function tradeWords({ kind, direction, derivative, security, shares, price }: InsiderTrade): string {
  const [verb, end] = VERBS[kind][direction]
  const what = derivative ? [shares === null ? null : number(shares), security ?? 'options or other rights'].filter(Boolean).join(' · ') : shares === null ? 'shares' : shareWords(shares)
  const traded = !derivative && ((kind === 'purchase' && direction === 'acquired') || (kind === 'sale' && direction === 'disposed'))
  const paid = !traded ? null : price === null ? ', price not reported' : ` at ${formatMoney(price, 'USD')}`
  return `${[verb, what, end].filter(Boolean).join(' ')}${paid ?? ''}${shares === null ? ', number not reported' : ''}`
}
