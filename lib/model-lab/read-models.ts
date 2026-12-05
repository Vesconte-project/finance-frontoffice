import { ModelLabError } from './contract'
import { readJob, type Job } from './jobs'

/*
 * Requests for the three backend routes the frontoffice reads before they are served
 * (N-decisions §10.3, FO-0): `GET /v1/model-lab/capabilities`, the run index
 * `GET /v1/model-lab/runs` and `POST /v1/model-lab/universes/resolve`. The BFF checks each
 * request here and rebuilds it key by key, so nothing the browser adds reaches the backend.
 * The responses are read by the sources (unit FO-1); until a source serves a route, the
 * route answers `not-found`.
 */

/** Universe kinds (N-decisions §2). */
export const UNIVERSE_KINDS = ['one', 'list', 'watchlist', 'sector', 'country', 'etf', 'platform'] as const
export type UniverseKind = (typeof UNIVERSE_KINDS)[number]

/** The run index is always opened on one job (N-decisions §1), filtered, searched and paged by an opaque cursor. */
export type RunsQuery = Readonly<{ job: Job; universeKind?: UniverseKind; kept?: boolean; q?: string; cursor?: string }>

/** How a list was chosen; the server resolves it to at most 100 tickers. */
export type UniverseRule = Readonly<{ kind: UniverseKind; ref: string | null; cap: Readonly<{ by: 'market_cap'; n: number }> | null }>

/** What the sources add for these routes (FO-1). Optional until then: a source without one answers `not-found`. */
export type LabReadModels = Partial<{
  capabilities(): Promise<unknown>
  listRuns(query: RunsQuery): Promise<unknown>
  resolveUniverse(rule: UniverseRule): Promise<unknown>
}>

const invalid = (): never => {
  throw new ModelLabError('invalid')
}
const isRecord = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value)
const isKind = (value: unknown): value is UniverseKind => (UNIVERSE_KINDS as readonly unknown[]).includes(value)

const QUERY_KEYS = new Set(['job', 'universe_kind', 'kept', 'q', 'cursor'])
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
  const out: { job: Job; universeKind?: UniverseKind; kept?: boolean; q?: string; cursor?: string } = { job }
  const kind = params.get('universe_kind')
  if (kind !== null) out.universeKind = isKind(kind) ? kind : invalid()
  const kept = params.get('kept')
  if (kept !== null) out.kept = kept === 'true' ? true : kept === 'false' ? false : invalid()
  const q = params.get('q')
  if (q !== null) {
    const text = q.trim()
    if (!text || text.length > MAX_SEARCH) invalid()
    out.q = text
  }
  const cursor = params.get('cursor')
  if (cursor !== null) out.cursor = CURSOR.test(cursor) ? cursor : invalid()
  return out
}

/** The query string the backend receives, rebuilt from a checked query. */
export function runsQueryString(query: RunsQuery): string {
  const params = new URLSearchParams({ job: query.job })
  if (query.universeKind) params.set('universe_kind', query.universeKind)
  if (query.kept !== undefined) params.set('kept', String(query.kept))
  if (query.q) params.set('q', query.q)
  if (query.cursor) params.set('cursor', query.cursor)
  return params.toString()
}

/** `{ "rule": { kind, ref?, cap? } }`: the body of a resolve request; anything else is `invalid`. */
export function parseUniverseResolve(body: unknown): UniverseRule {
  if (!isRecord(body) || Object.keys(body).some((k) => k !== 'rule')) return invalid()
  const rule = body.rule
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
