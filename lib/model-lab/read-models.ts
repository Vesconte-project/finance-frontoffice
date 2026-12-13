import { ModelLabError, type Draft } from './contract'
import { readJob, type Job } from './jobs'
import type { Capabilities } from './capabilities'
import type { RunIndexPage } from './run-index'
import type { UniverseResolution } from './universes'
import { isIsoDay, RUN_TICKER } from './run-search'

/*
 * Requests for the three backend routes the frontoffice reads before they are served
 * (N-decisions §10.3, FO-0): `GET /v1/model-lab/capabilities`, the run index
 * `GET /v1/model-lab/runs` and `POST /v1/model-lab/universes/resolve`. The BFF checks each
 * request here and rebuilds it key by key, so nothing the browser adds reaches the backend.
 * The responses are read by `capabilities.ts`, `run-index.ts` and `universes.ts` (FO-1).
 */

/** Universe kinds (N-decisions §2). */
export const UNIVERSE_KINDS = ['one', 'list', 'watchlist', 'sector', 'country', 'etf', 'platform'] as const
export type UniverseKind = (typeof UNIVERSE_KINDS)[number]
/** Kinds the user picks ticker by ticker: the request carries the tickers, never a rule `ref`. */
export const CHOSEN_KINDS: readonly UniverseKind[] = ['one', 'list']
/**
 * The universe kinds the run index can filter on today: no stored run records its rule yet
 * (V23, BE-6), so finance-backend (483d953) answers 422 to any other kind. Widen with BE-6.
 */
export const RUN_FILTER_KINDS = ['one', 'list'] as const
export type RunFilterKind = (typeof RUN_FILTER_KINDS)[number]
/** Kinds named by a `ref` (a sector, a country). */
export const REF_KINDS: readonly UniverseKind[] = ['sector', 'country']

/** The run index's page size: the backend's default and its ceiling (BE-4 `DEFAULT_LIMIT`, `MAX_LIMIT`). */
export const RUNS_PAGE = 25
export const RUNS_MAX_PAGE = 100

/**
 * The run index is always opened on one job (N-decisions §1), filtered, searched and paged by an
 * opaque cursor. `ticker`, `from` and `to` (REQ-053, ENG-369): an exact ticker among the run's
 * assets, and inclusive ISO days on the day the run was made (UTC).
 */
export type RunsQuery = Readonly<{ job: Job; universeKind?: RunFilterKind; kept?: boolean; q?: string; ticker?: string; from?: string; to?: string; thesisId?: string; cursor?: string; limit?: number }>

/** How a list was chosen; the server resolves it to at most 100 tickers. */
export type UniverseRule = Readonly<{ kind: UniverseKind; ref: string | null; cap: Readonly<{ by: 'market_cap'; n: number }> | null }>

/** What every source serves for these routes (FO-1). */
export type LabReadModels = {
  /** The capabilities payload, read (`capabilities.ts`). An older platform answers `not-found`. */
  capabilities(): Promise<Capabilities>
  /** One page of the viewer's runs of one job, newest first. An older platform answers `not-found`. */
  listRuns(query: RunsQuery): Promise<RunIndexPage>
  /**
   * A rule resolved to today's tickers. `tickers` carries a chosen list (`one`, `list`) and is
   * null for every rule kind. A platform without the route answers `not_open`, never an error.
   */
  resolveUniverse(rule: UniverseRule, tickers?: readonly string[] | null, draft?: Draft | null): Promise<UniverseResolution>
}

const invalid = (): never => {
  throw new ModelLabError('invalid')
}
const isRecord = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value)
const isKind = (value: unknown): value is UniverseKind => (UNIVERSE_KINDS as readonly unknown[]).includes(value)

const QUERY_KEYS = new Set(['job', 'universe_kind', 'kept', 'q', 'ticker', 'from', 'to', 'thesis_id', 'cursor', 'limit'])
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/
const TICKER = /^[A-Z0-9.^=-]{1,32}$/
const CURSOR = /^[A-Za-z0-9_.:=-]{1,512}$/
const MAX_SEARCH = 100

/** The run index's query string; an unknown, repeated or malformed parameter is `invalid`. */
export function parseRunsQuery(params: URLSearchParams | null | undefined): RunsQuery {
  if (!params) return invalid()
  const seen = new Set<string>()
  for (const key of params.keys()) {
    if (!QUERY_KEYS.has(key) || seen.has(key)) invalid()
    seen.add(key)
  }
  const job = readJob(params.get('job'))
  if (!job) return invalid()
  const out: { -readonly [K in keyof RunsQuery]: RunsQuery[K] } = { job }
  const kind = params.get('universe_kind')
  if (kind !== null) out.universeKind = (RUN_FILTER_KINDS as readonly string[]).includes(kind) ? (kind as RunFilterKind) : invalid()
  const kept = params.get('kept')
  if (kept !== null) out.kept = kept === 'true' ? true : kept === 'false' ? false : invalid()
  const q = params.get('q')
  if (q !== null) {
    const text = q.trim()
    if (!text || text.length > MAX_SEARCH) invalid()
    out.q = text
  }
  // ENG-369: the backend answers 422 to these; the BFF refuses them before it is asked.
  const ticker = params.get('ticker')
  if (ticker !== null) out.ticker = RUN_TICKER.test(ticker) ? ticker : invalid()
  const from = params.get('from')
  if (from !== null) out.from = isIsoDay(from) ? from : invalid()
  const to = params.get('to')
  if (to !== null) out.to = isIsoDay(to) ? to : invalid()
  if (out.from && out.to && out.from > out.to) invalid()
  const thesisId = params.get('thesis_id')
  if (thesisId !== null) out.thesisId = UUID.test(thesisId) ? thesisId : invalid()
  const cursor = params.get('cursor')
  if (cursor !== null) out.cursor = CURSOR.test(cursor) ? cursor : invalid()
  const limit = params.get('limit')
  if (limit !== null) {
    const n = /^[0-9]{1,3}$/.test(limit) ? Number(limit) : 0
    out.limit = n >= 1 && n <= RUNS_MAX_PAGE ? n : invalid()
  }
  return out
}

/** The query string the backend receives, rebuilt from a checked query. */
export function runsQueryString(query: RunsQuery): string {
  const params = new URLSearchParams({ job: query.job })
  if (query.universeKind) params.set('universe_kind', query.universeKind)
  if (query.kept !== undefined) params.set('kept', String(query.kept))
  if (query.q) params.set('q', query.q)
  if (query.ticker) params.set('ticker', query.ticker)
  if (query.from) params.set('from', query.from)
  if (query.to) params.set('to', query.to)
  if (query.thesisId) params.set('thesis_id', query.thesisId)
  if (query.cursor) params.set('cursor', query.cursor)
  if (query.limit !== undefined) params.set('limit', String(query.limit))
  return params.toString()
}

/**
 * `{ "rule": { kind, ref?, cap? }, "tickers"?: [...] }`: the body of a resolve request; anything else
 * is `invalid`. `sector` and `country` need a `ref`; `one` and `list` carry their tickers instead
 * (one, or 1 to 100) and take no cap; every other kind takes neither `ref` nor `tickers`.
 *
 * `tickers` is a frontoffice assumption (FO-1): N-decisions fixes no body for a chosen list.
 */
export function parseUniverseResolveBody(body: unknown, readDraft: (raw: unknown) => Draft = invalid): Readonly<{ rule: UniverseRule; tickers: readonly string[] | null; draft: Draft | null }> {
  if (!isRecord(body) || Object.keys(body).some((k) => k !== 'rule' && k !== 'tickers' && k !== 'draft')) return invalid()
  const rule = parseRule(body.rule)
  const chosen = CHOSEN_KINDS.includes(rule.kind)
  if ((rule.ref !== null) !== REF_KINDS.includes(rule.kind)) invalid()
  if (chosen && rule.cap !== null) invalid()
  // ENG-707: the test the list is for, checked by the caller's reader (the BFF passes the one the
  // quote uses; this module does not import it); absent as before.
  const draft = body.draft === undefined ? null : readDraft(body.draft)
  if (!chosen) return body.tickers === undefined ? { rule, tickers: null, draft } : invalid()
  const tickers = body.tickers
  if (!Array.isArray(tickers) || tickers.length < 1 || tickers.length > (rule.kind === 'one' ? 1 : 100)) return invalid()
  if (!tickers.every((t) => typeof t === 'string' && TICKER.test(t)) || new Set(tickers).size !== tickers.length) invalid()
  return { rule, tickers: tickers as string[], draft }
}

/** The rule alone, as FO-0 read it: `{ "rule": { kind, ref?, cap? } }`. */
export function parseUniverseResolve(body: unknown): UniverseRule {
  if (!isRecord(body) || Object.keys(body).some((k) => k !== 'rule')) return invalid()
  return parseRule(body.rule)
}

function parseRule(rule: unknown): UniverseRule {
  if (!isRecord(rule) || Object.keys(rule).some((k) => k !== 'kind' && k !== 'ref' && k !== 'cap') || !isKind(rule.kind)) return invalid()
  const ref = rule.ref === undefined ? null : rule.ref
  if (ref !== null && (typeof ref !== 'string' || !ref.trim() || ref.length > MAX_SEARCH)) invalid()
  const cap = rule.cap === undefined ? null : rule.cap
  if (cap !== null) {
    if (!isRecord(cap) || Object.keys(cap).length !== 2 || cap.by !== 'market_cap') invalid()
    const n = (cap as Record<string, unknown>).n
    if (typeof n !== 'number' || !Number.isInteger(n) || n < 1 || n > 100) invalid()
  }
  return { kind: rule.kind, ref: ref === null ? null : (ref as string).trim(), cap: cap === null ? null : { by: 'market_cap', n: (cap as { n: number }).n } }
}
