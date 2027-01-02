import { formatMoney, normalizeMoneyValue } from './currency'
import { sectorKey, weekDays, type CalendarCategory, type CalendarEvent, type SectorKey } from './calendar-model'
import { whenWords, type When, type WhenWords } from './when'

/**
 * One week of the public calendar, ready to draw: which companies a day holds, in what
 * order and under which heading. Pure, so the server and the browser build the same week.
 *
 * The order says who is larger and nothing else (founder FV-93, FV-94): the reader's own
 * companies come first, then the rest by market value, under headings that give the range.
 * It is never numbered, because a number would read as the order of the day.
 */
export type BoardEvent = {
  id: string
  date: string
  kind: CalendarEvent['category']
  /** What it is, by the name of its kind. */
  what: string
  /** The listing, null for an economic release and a meeting. */
  symbol: string | null
  /** The name drawn: the company's without its legal form, the release's or the bank's. */
  name: string
  /** The colour it is drawn in; null when its sector is not known. */
  sector: SectorKey | null
  /** Market value in USD; null when it is not known. */
  size: number | null
  /** On the reader's watchlist. */
  own: boolean
  /** The dividend per share, with its currency. */
  amount: string | null
  /** The earnings per share, reported or expected. */
  eps: string | null
  /** When it happens and where that comes from. Only of an event opened: a list says who, never when. */
  line: string
  technical: string | null
  /** What stands under that line, and what of it is said beside the name. */
  change: string | null
  lastDay: string | null
  sign: WhenWords['sign']
  /** Of one that is still to come at a known hour: that hour, for how long is left. */
  left: Pick<When, 'state' | 'at' | 'hourIs'> | null
}

export type BoardDay = {
  date: string
  companies: BoardEvent[]
  releases: BoardEvent[]
}

export type BoardKind = CalendarCategory

const LEGAL_FORM = /[\s,]+(?:incorporated|inc|corporation|corp|company|co|limited|ltd|plc|llc|l\.?p|n\.?v|s\.?a|s\.?a\.?b|s\.?e|s\.?p\.?a|a\/s|asa|ab|ag|oyj)\.?$/i
const SHARE_CLASS = /[\s,]+(?:class [a-c]|common stock|ordinary shares?|american depositary shares?|adr|ads)$/i

/** A company's name without its legal form ("Apple Inc." → "Apple"). Never re-cased. */
export function shortCompanyName(name: string): string {
  let short = name.trim()
  for (let pass = 0; pass < 4; pass += 1) {
    const next = short.replace(SHARE_CLASS, '').replace(LEGAL_FORM, '').replace(/[\s,&]+$/, '')
    if (next === short || next.length < 2) break
    short = next
  }
  return short
}

/** Two decimals, and more when two would read as nothing. */
const figure = (value: number) => value !== 0 && Math.abs(value) < 0.005 ? String(Number(value.toPrecision(2))) : value.toFixed(2)

/** A dividend per share is often a fraction of a cent or of a yen: it is never rounded to nothing. */
function perShare(value: number | null | undefined, currency: string): string | null {
  const text = formatMoney(value ?? null, currency)
  if (!text || !value) return text
  const amount = Math.abs(normalizeMoneyValue(value, currency).value)
  const exact = amount < 0.1
    ? amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: amount < 0.01 ? 6 : 4 })
    : /[.]/.test(text) || Number.isInteger(amount) ? null : amount.toLocaleString('en-US', { maximumFractionDigits: 2 })
  return exact ? text.replace(/[\d.,]+/, exact) : text
}

function epsText(event: CalendarEvent): string | null {
  const actual = event.epsActual ?? null
  const estimate = event.epsEstimate ?? null
  if (actual !== null) return estimate !== null ? `EPS ${figure(actual)}, est. ${figure(estimate)}` : `EPS ${figure(actual)}`
  return estimate !== null ? `EPS est. ${figure(estimate)}` : null
}

/** The fields the week draws, and no more: this is what travels to the browser. */
export function boardEvent(event: CalendarEvent, names: Record<string, string>, watchlist: ReadonlySet<string>): BoardEvent {
  const symbol = event.symbol?.toUpperCase() ?? null
  const name = symbol ? names[symbol] : undefined
  const size = event.marketCapUsd ?? null
  const { state, at, hourIs } = event.when, { line, technical, change, lastDay, sign } = whenWords(event.when, event.kind)
  return {
    id: event.id,
    date: event.date,
    kind: event.category,
    what: event.kindName,
    symbol,
    // One month can have two releases, and the second is known by what it brings.
    name: symbol ? (name ? shortCompanyName(name) : symbol) : event.again ? `${event.title}, full figures` : event.title,
    sector: symbol ? sectorKey(event.sector) : null,
    size: size !== null && size > 0 ? size : null,
    own: symbol !== null && watchlist.has(symbol),
    amount: event.category === 'dividends' && event.currency ? perShare(event.cashAmount, event.currency) : null,
    eps: event.category === 'earnings' ? epsText(event) : null,
    line,
    technical,
    change,
    lastDay,
    sign,
    left: state === 'to_come' && at ? { state, at, hourIs } : null,
  }
}

/** The reader's own first, then results before dividends, each by market value: the largest circle is the first name. */
function byWeight(a: BoardEvent, b: BoardEvent): number {
  return Number(b.own) - Number(a.own) || Number(b.kind === 'earnings') - Number(a.kind === 'earnings') || (b.size ?? 0) - (a.size ?? 0) || a.name.localeCompare(b.name, 'en') || a.id.localeCompare(b.id, 'en')
}

/** The dates given, each day ordered. The same company, day and type is one event, however many rows name it. */
export function daysOf(dates: readonly string[], events: readonly BoardEvent[]): BoardDay[] {
  const days = new Map<string, BoardDay>(dates.map((date) => [date, { date, companies: [], releases: [] }]))
  const seen = new Set<string>()
  for (const event of events) {
    const day = days.get(event.date)
    const key = `${event.date}|${event.kind}|${event.symbol ?? event.name}`
    if (!day || seen.has(key)) continue
    seen.add(key)
    if (event.symbol) day.companies.push(event)
    else day.releases.push(event)
  }
  for (const day of days.values()) {
    day.companies.sort(byWeight)
    day.releases.sort((a, b) => a.name.localeCompare(b.name, 'en'))
  }
  return [...days.values()]
}

/** Monday to Sunday. */
export const boardDays = (week: string, events: readonly BoardEvent[]): BoardDay[] => daysOf(weekDays(week), events)

export type BoardFilter = { kind: BoardKind; own: boolean; find: string; sector?: SectorKey | null }

/** What the reader's filters keep. A search, the watchlist or a sector asks about companies, so releases step aside. */
export function filterDays(days: readonly BoardDay[], { kind, own, find, sector = null }: BoardFilter): BoardDay[] {
  const query = find.trim().toLowerCase()
  if (kind === 'all' && !own && !query && !sector) return [...days]
  return days.map((day) => ({
    date: day.date,
    companies: day.companies.filter((event) =>
      (kind === 'all' || event.kind === kind)
      && (!own || event.own)
      && (!sector || event.sector === sector)
      && (!query || `${event.symbol} ${event.name}`.toLowerCase().includes(query))),
    releases: (kind === 'all' || kind === 'macro') && !own && !query && !sector ? day.releases : [],
  }))
}

export function countKinds(days: readonly BoardDay[]): Record<BoardKind, number> {
  const counts = { all: 0, earnings: 0, dividends: 0, macro: 0 }
  for (const day of days) {
    for (const event of day.companies) counts[event.kind] += 1
    counts.macro += day.releases.length
  }
  counts.all = counts.earnings + counts.dividends + counts.macro
  return counts
}

export type BoardGroup = {
  key: 'own' | 'large' | 'middle' | 'small' | 'unknown' | 'every'
  /** Null when no company of the day has a known size: there is no range to name. */
  label: string | null
  events: BoardEvent[]
  /** Too many small companies for a row each: drawn as tickers. */
  compact: boolean
}

/** Above this many, a day's smallest companies are tickers instead of rows. */
const COMPACT_FROM = 19

export function dayGroups(companies: readonly BoardEvent[]): BoardGroup[] {
  const own = companies.filter((event) => event.own)
  const rest = companies.filter((event) => !event.own)
  const sized = rest.some((event) => event.size !== null)
  const groups: BoardGroup[] = [
    { key: 'own', label: 'Your watchlist', events: own, compact: false },
    ...(sized ? [
      { key: 'large', label: 'Over $100B', events: rest.filter((event) => event.size !== null && event.size >= 1e11) },
      { key: 'middle', label: '$10B to $100B', events: rest.filter((event) => event.size !== null && event.size >= 1e10 && event.size < 1e11) },
      { key: 'small', label: 'Under $10B', events: rest.filter((event) => event.size !== null && event.size < 1e10) },
      { key: 'unknown', label: 'Size not known', events: rest.filter((event) => event.size === null) },
    ] as const : [{ key: 'every', label: null, events: rest }] as const).map((group) => ({
      ...group,
      compact: (group.key === 'small' || group.key === 'unknown') && group.events.length >= COMPACT_FROM,
    })),
  ]
  return groups.filter((group) => group.events.length > 0)
}

/** The first companies of a day's groups, in order. `keep` stays even past the cut, so a circle pressed opens its line. */
export function firstOfGroups(groups: readonly BoardGroup[], limit: number, keep: string | null): BoardGroup[] {
  const shown: BoardGroup[] = []
  let left = limit
  for (const group of groups) {
    const events = group.events.slice(0, left)
    left -= events.length
    const beyond = group.events.slice(events.length).find((event) => event.id === keep)
    if (beyond) events.push(beyond)
    if (events.length) shown.push({ ...group, events })
  }
  return shown
}

/** The day a narrow screen opens on: today, else the day with the largest company reporting. */
export function openingDay(days: readonly BoardDay[], today: string): string {
  if (days.some((day) => day.date === today)) return today
  const largest = (day: BoardDay) => Math.max(0, ...day.companies.filter((event) => event.kind === 'earnings').map((event) => event.size ?? 0))
  return days.reduce((best, day) => {
    const difference = largest(day) - largest(best)
    return difference > 0 || (difference === 0 && day.companies.length > best.companies.length) ? day : best
  }).date
}

/** A Tokyo or Seoul listing's ticker is a number: it is never shown beside a name, where it would read as a value. */
export function tickerIsNumber(symbol: string): boolean {
  return /^\d/.test(symbol)
}

/**
 * The company the reader is asking about, for "Related to": the ticker typed in full, or the
 * only company found. One with no date this week counts when it is written as a ticker, in capitals.
 */
export function namedCompany(days: readonly BoardDay[], find: string): string | null {
  const typed = find.trim()
  const query = typed.toUpperCase()
  if (!query) return null
  const found = new Set(filterDays(days, { kind: 'all', own: false, find: query }).flatMap((day) => day.companies.map((event) => event.symbol ?? '')))
  if (found.has(query)) return query
  if (found.size === 1) return [...found][0]
  return found.size === 0 && /^(?=.*[A-Z])[A-Z0-9][A-Z0-9.-]{0,14}$/.test(typed) ? typed : null
}
