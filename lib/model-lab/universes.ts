import { CAPABILITY_STATES, UNKNOWN_STATE_REASON, type CapabilityAvailability, type CapabilityState } from './capabilities'
import { ModelLabError, type Draft } from './contract'
import type { UniverseRule } from './read-models'
import { dayOrNull, readResolvedDataset, reasons, type ResolvedDataset } from './dataset'

/*
 * A universe rule resolved to today's tickers (finance-backend `POST /v1/model-lab/universes/resolve`,
 * unit BE-5, shape agreed in `docs/model-lab-capabilities.md` "Universes (BE-5)"; N-decisions §2).
 * The run still sends plain `assets` and `sentence.universe = "picks"`: the resolver only says
 * which tickers a rule means today.
 *
 * Decision 2: a rule universe is today's members, resolved once, and always names its limit
 * ("Today's members only"). The reader refuses a `current` resolution without it.
 *
 * A resolution made for one test (finance-backend ENG-707): the request carries the composer's
 * `draft`, and a rule's members are admitted by their prices in that test's period. A member
 * without a year of them is `dropped` as `thin_history`. Sector, country and market value are
 * still today's: the answer then carries the limit of a list made for a test
 * (`test_period_members`), and a list cut to the largest says so in `cap_basis` and in that text.
 *
 * Read raw (snake_case) and rebuilt in camelCase, like the capabilities.
 */

export const MEMBERS_TODAY = "Today's members only"
export const MEMBERS_TODAY_LIMIT = Object.freeze({ id: 'current_members', text: "Today's members only. Stocks that left or were delisted are missing." })

/** The reasons a ticker is left out, with their words: the closed list of the contract (`Dropped`). */
export const DROPPED_REASON = {
  not_in_dataset: 'Not in the research data',
  over_cap: 'Outside the largest by market value',
  market_cap_unknown: 'Market value not known',
  over_cap_by_total_assets: 'Outside the largest by total assets',
  total_assets_unknown: 'Total assets not known',
  not_a_company: 'A fund, with no market value',
  unclassified: 'Not yet known as a company or a fund',
  other_market: 'Not priced in US dollars',
  market_unknown: 'Price currency not known',
  thin_history: 'Too little price history',
} as const satisfies Readonly<Record<string, string>>

export type DroppedReason = keyof typeof DROPPED_REASON

const isDroppedReason = (reason: string): reason is DroppedReason => Object.hasOwn(DROPPED_REASON, reason)

/** The research dataset the tickers were checked against (`dataset.ts`; the capabilities serve the same shape). */
export { readResolvedDataset, type ResolvedDataset }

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
      /**
       * `today` when the list was cut to the largest by today's market value in a resolution made
       * for one test (ENG-707); null when it was not cut, or the platform does not say.
       */
      capBasis: 'today' | null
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
    // Only the word this site knows: another basis is not put into words here.
    capBasis: resolved.cap_basis === 'today' ? 'today' : null,
    dropped: dropped.map((d) => (isRecord(d) && isText(d.ticker) && isText(d.reason) ? { ticker: d.ticker, reason: d.reason } : fail())),
    size,
    availability,
    limit,
  }
}

/** The words for a dropped ticker's reason; one this site does not know never shows its code. */
export function droppedReasonText(reason: string): string {
  return isDroppedReason(reason) ? DROPPED_REASON[reason] : 'Another reason'
}

/** The limit finance-backend serves with a rule list made for one test (a request with `draft`). */
export const TEST_PERIOD_LIMIT = Object.freeze({ id: 'test_period_members', text: "Today's sector, country and fund type. Each stock has a year of prices in this test's period." })

type Resolved = Extract<UniverseResolution, { outcome: 'resolved' }>

/**
 * True when the answer carries its own limit words: any limit other than plain `current_members`
 * (a list made for one test). The kind's limit is then not said a second time.
 */
export function servesOwnLimit(resolution: Resolved): boolean {
  return resolution.membership === 'current' && resolution.limit !== null && resolution.limit.id !== MEMBERS_TODAY_LIMIT.id
}

/**
 * The kind's own limit, said above the answer: not when the answer under it carries the
 * platform's words for this list (`servesOwnLimit`), so the limit is said once.
 */
export function kindLimitLine(kindLimit: string | null, answer: UniverseResolution | null): string | null {
  return answer?.outcome === 'resolved' && servesOwnLimit(answer) ? null : kindLimit
}

/**
 * The limit line under a resolved rule list: the platform's own text when the answer carries it
 * (`servesOwnLimit`), else the constant "Today's members only". Null for a chosen list.
 */
export function limitLine(resolution: Resolved): string | null {
  if (resolution.membership !== 'current' || !resolution.limit) return null
  return servesOwnLimit(resolution) ? resolution.limit.text : MEMBERS_TODAY
}

/**
 * What in a draft moves the period a rule's members are admitted by (finance-backend
 * `model_lab_universes._Admission`): the history, the hold-out, the learning and test windows
 * (they place the hold-out) and the benchmark (its symbol's first day can move the start; with
 * "A ticker", the symbol picked, ENG-833). A resolved rule list is asked again when this changes,
 * and only then.
 */
export function universeWindowKey(draft: Pick<Draft, 'values' | 'holdout' | 'benchmarkSymbol'>): string {
  const of = (id: string) => draft.values[id] ?? null
  return JSON.stringify([of('history'), of('train'), of('test'), of('bench'), draft.holdout?.months ?? null, draft.benchmarkSymbol ?? null])
}

type ResolveBody = Readonly<{ rule: UniverseRule; draft?: Draft }>

/**
 * Ask for a rule's list for this draft. When the request is refused as invalid (a draft the
 * platform does not take yet, or a platform that takes none), the rule is asked alone: today's
 * list, as before. Any other failure is the caller's.
 */
export async function resolveForDraft(
  post: (body: ResolveBody) => Promise<UniverseResolution>,
  rule: UniverseRule,
  draft: Draft
): Promise<UniverseResolution> {
  try {
    return await post({ rule, draft })
  } catch (error) {
    if (!(error instanceof ModelLabError) || error.code !== 'invalid') throw error
    return post({ rule })
  }
}
