import { CAPABILITY_STATES, UNKNOWN_STATE_REASON, type CapabilityAvailability, type CapabilityState } from './capabilities'
import { ModelLabError } from './contract'
import type { UniverseRule } from './read-models'

/*
 * A universe rule resolved to today's tickers (finance-backend `POST /v1/model-lab/universes/resolve`,
 * unit BE-5, shape agreed in `docs/model-lab-capabilities.md` "Universes (BE-5)"; N-decisions §2).
 * The run still sends plain `assets` and `sentence.universe = "picks"`: the resolver only says
 * which tickers a rule means today.
 *
 * Decision 2: a rule universe is today's members, resolved once, and always names its limit
 * ("Today's members only"). The reader refuses a `current` resolution without it.
 *
 * Read raw (snake_case) and rebuilt in camelCase, like the capabilities.
 */

export const MEMBERS_TODAY = "Today's members only"
export const MEMBERS_TODAY_LIMIT = Object.freeze({ id: 'current_members', text: "Today's members only. Stocks that left or were delisted are missing." })

/** Closed reasons a ticker is left out, with their words; a newer word is shown as served. */
export const DROPPED_REASON: Readonly<Record<string, string>> = {
  not_in_dataset: 'Not in the research data',
  over_cap: 'Outside the largest by market value',
  thin_history: 'Too little price history',
}

/** The research dataset the tickers were checked against, with the day its prices end (finance-backend #207, REQ-043). */
export type ResolvedDataset = Readonly<{
  sha256: string
  /** The last day of prices a new run would use; null only with `unavailable.cutoff`. */
  cutoff: string | null
  unavailable: Readonly<Record<string, string>>
}>

/** One resolved ticker's prices inside that dataset (REQ-043), from its manifest alone; a null day has its reason. */
export type PriceSpan = Readonly<{
  ticker: string
  firstDay: string | null
  lastDay: string | null
  unavailable: Readonly<Record<string, string>>
}>

export type UniverseResolution =
  | Readonly<{
      outcome: 'resolved'
      rule: UniverseRule
      tickers: readonly string[]
      count: number
      asOf: string
      datasetSha256: string | null
      /** Additive (#207): null when the platform does not serve it or serves it unreadable, never invented. */
      dataset: ResolvedDataset | null
      universeSha256: string | null
      /** Additive (#207): one per ticker, in the order of `tickers`; null when not served or unreadable. */
      priceSpans: readonly PriceSpan[] | null
      /** `chosen` for a list the user picked; `current` for a rule resolved to today's members. */
      membership: 'chosen' | 'current'
      dropped: readonly Readonly<{ ticker: string; reason: string }>[]
      /** The run size in stock-years, when the platform measured it. */
      size: Readonly<{ used: number; limit: number }> | null
      availability: CapabilityAvailability
      limit: Readonly<{ id: string; text: string }> | null
    }>
  /** The platform answered, without a list: the kind is not available (its tag and reason say why). */
  | Readonly<{ outcome: 'unavailable'; rule: UniverseRule; availability: CapabilityAvailability }>
  /** The platform has no resolver yet (404): nothing is invented in its place. */
  | Readonly<{ outcome: 'not_open'; rule: UniverseRule }>

type Json = Record<string, unknown>

function fail(): never {
  throw new ModelLabError('upstream')
}

const isRecord = (value: unknown): value is Json => !!value && typeof value === 'object' && !Array.isArray(value)
const isText = (value: unknown): value is string => typeof value === 'string' && value.length > 0
const isCount = (value: unknown): value is number => typeof value === 'number' && Number.isInteger(value) && value >= 0
const textOrNull = (value: unknown): string | null => (value === null || value === undefined ? null : isText(value) ? value : fail())

function availabilityOf(value: unknown): CapabilityAvailability {
  if (!isRecord(value) || !isText(value.state)) fail()
  const state = value.state
  const reason = textOrNull(value.reason)
  // A word this site does not know is the most conservative tag (as in the capabilities).
  if (!(CAPABILITY_STATES as readonly string[]).includes(state)) return { state: 'not_yet', reason: reason ?? UNKNOWN_STATE_REASON, served: state }
  if (state !== 'available' && reason === null) fail()
  return { state: state as CapabilityState, reason: state === 'available' ? null : reason, served: state }
}

const DAY = /^\d{4}-\d{2}-\d{2}$/
const dayOrNull = (value: unknown): string | null | undefined => (value === null ? null : typeof value === 'string' && DAY.test(value) ? value : undefined)
/** `unavailable`: the backend serves `{}` when nothing is missing; null reads the same. Undefined: unreadable. */
function reasons(value: unknown): Readonly<Record<string, string>> | undefined {
  if (value === null || value === undefined) return {}
  if (!isRecord(value) || !Object.values(value).every(isText)) return undefined
  return value as Record<string, string>
}

/**
 * `resolved.dataset` (finance-backend #207, `platform_datasets.dataset_facts`), read optionally:
 * absent (an older platform) or unreadable is null, and the page keeps what it drew before; a
 * null cutoff stands only with its reason.
 */
export function readResolvedDataset(value: unknown): ResolvedDataset | null {
  if (!isRecord(value) || !isText(value.sha256)) return null
  const cutoff = dayOrNull(value.cutoff)
  const unavailable = reasons(value.unavailable)
  if (cutoff === undefined || unavailable === undefined) return null
  if (cutoff === null && !unavailable.cutoff) return null
  return { sha256: value.sha256, cutoff, unavailable }
}

/**
 * `resolved.price_spans` (#207), read optionally: one span per ticker in the order of `tickers`.
 * Absent, out of order or unreadable is null as a whole; a null day stands only with its reason,
 * and no day is after the dataset's cutoff.
 */
export function readPriceSpans(value: unknown, tickers: readonly string[], cutoff: string | null): PriceSpan[] | null {
  if (!Array.isArray(value) || value.length !== tickers.length) return null
  const spans: PriceSpan[] = []
  for (const [k, raw] of value.entries()) {
    if (!isRecord(raw) || raw.ticker !== tickers[k]) return null
    const firstDay = dayOrNull(raw.first_day)
    const lastDay = dayOrNull(raw.last_day)
    const unavailable = reasons(raw.unavailable)
    if (firstDay === undefined || lastDay === undefined || unavailable === undefined) return null
    if ((firstDay === null && !unavailable.first_day) || (lastDay === null && !unavailable.last_day)) return null
    if ((cutoff && lastDay && lastDay > cutoff) || (firstDay && lastDay && firstDay > lastDay)) return null
    spans.push({ ticker: tickers[k], firstDay, lastDay, unavailable })
  }
  return spans
}

/** The platform's answer to `rule`, raw. The rule is the one sent: the answer never changes it. */
export function parseUniverseResolution(body: unknown, rule: UniverseRule): UniverseResolution {
  if (!isRecord(body)) fail()
  const availability = availabilityOf(body.availability)
  const resolved = body.resolved
  if (resolved === null || resolved === undefined) {
    // No list is only an answer for a kind that is not available.
    if (availability.state === 'available') fail()
    return { outcome: 'unavailable', rule, availability }
  }
  if (!isRecord(resolved) || !Array.isArray(resolved.tickers) || !resolved.tickers.every(isText)) fail()
  const tickers = resolved.tickers as string[]
  if (tickers.length > 100 || resolved.count !== tickers.length || new Set(tickers).size !== tickers.length) fail()
  if (!isText(resolved.as_of) || !/^\d{4}-\d{2}-\d{2}/.test(resolved.as_of)) fail()
  const membership = resolved.membership === 'chosen' ? 'chosen' : 'current'
  const limit = body.limit === null || body.limit === undefined ? null : isRecord(body.limit) && isText(body.limit.id) && isText(body.limit.text) ? { id: body.limit.id, text: body.limit.text } : fail()
  if (membership === 'current' && limit === null) fail()
  const dropped = body.dropped === undefined ? [] : Array.isArray(body.dropped) ? body.dropped : fail()
  const dataset = readResolvedDataset(resolved.dataset)
  const size = body.size === null || body.size === undefined ? null : isRecord(body.size) && isCount(body.size.used) && isCount(body.size.limit) ? { used: body.size.used, limit: body.size.limit } : fail()
  return {
    outcome: 'resolved',
    rule,
    tickers,
    count: tickers.length,
    asOf: resolved.as_of,
    datasetSha256: textOrNull(resolved.dataset_sha256),
    dataset,
    universeSha256: textOrNull(resolved.universe_sha256),
    priceSpans: readPriceSpans(resolved.price_spans, tickers, dataset?.cutoff ?? null),
    membership,
    dropped: dropped.map((d) => (isRecord(d) && isText(d.ticker) && isText(d.reason) ? { ticker: d.ticker, reason: d.reason } : fail())),
    size,
    availability,
    limit,
  }
}

/** The words for a dropped ticker's reason. */
export function droppedReasonText(reason: string): string {
  return DROPPED_REASON[reason] ?? reason.replace(/_/g, ' ')
}
