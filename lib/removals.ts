/*
 * The site's one way to delete something and to take it back: `/v1/removals` of finance-backend, the
 * same for the whole account (`lib/account/removals.ts`) and for what the Model Lab holds
 * (`lib/model-lab/removals.ts`). No React and no Clerk import: the caller hands in the request.
 *
 * What is deleted leaves at once and is erased after `erase_after`, a date only the backend knows: it
 * can move later, so it is read each time.
 */
import { retryAfterMs } from './retry-policy'

/** `fetch`, or a stand-in for it. */
export type Fetcher = (path: string, init?: RequestInit) => Promise<Response>

const REMOVALS = '/api/platform/removals'
/** A little more than the relay gives the backend, so its answer is the one that counts. */
const LIMIT_MS = 40_000

/* ---------- Reading ---------- */

/** One request, as the backend writes it. `title` and `number` say what was deleted; the account has neither. */
export type Removal = Readonly<{
  id: string
  kind: string
  targetId: string | null
  title: string | null
  /** Which run of its thesis it is, counting from 1; null for every other kind. */
  number: number | null
  askedAt: string
  eraseAfter: string
  /** `erasing`: it can no longer be taken back. */
  state: 'waiting' | 'erasing' | 'undone'
  /** What it belongs to is deleted too, and has to come back first. */
  parentDeleted: boolean
}>

const isDate = (value: unknown): value is string => typeof value === 'string' && Number.isFinite(Date.parse(value))
const textOrNull = (value: unknown) => (typeof value === 'string' ? value : null)

/** Null when the row does not fit. */
export function parseRemoval(row: unknown): Removal | null {
  const { id, kind, target_id, title, number, asked_at: askedAt, erase_after: eraseAfter, state, parent_deleted } = (row ?? {}) as Record<string, unknown>
  if (typeof id !== 'string' || typeof kind !== 'string' || !isDate(askedAt) || !isDate(eraseAfter)) return null
  if (state !== 'waiting' && state !== 'erasing' && state !== 'undone') return null
  return { id, kind, targetId: textOrNull(target_id), title: textOrNull(title), number: typeof number === 'number' ? number : null, askedAt, eraseAfter, state, parentDeleted: parent_deleted === true }
}

/** `GET /v1/removals` on a session of the backend: `request` is the server's own. */
export const readRemovals = async (request: (path: string) => Promise<Response>): Promise<unknown> => (await request('/removals')).json()

/** The requests of that answer, not yet read one by one; undefined when it is not a list, which is not the same as none. */
export function removalRows(body: unknown): readonly unknown[] | undefined {
  const rows = (body as { removals?: unknown } | null)?.removals
  return Array.isArray(rows) ? rows : undefined
}

/** What the backend deletes now. One that does not say deletes the account alone. */
export function removableKinds(body: unknown): readonly unknown[] {
  const kinds = (body as { kinds?: unknown } | null)?.kinds
  return Array.isArray(kinds) ? kinds : ['account']
}

/* ---------- Asking, and taking back ---------- */

export type RemovalAnswer = Readonly<{
  status: number
  /** Null when there is no body to read; the status then decides alone. */
  body: Readonly<{ detail?: unknown; state?: unknown }> | null
  /** The closed reason of a refusal, when there is one. */
  reason: unknown
  retryAfter: number | null
}>

async function post(fetcher: Fetcher, path: string, body?: object): Promise<RemovalAnswer> {
  const response = await fetcher(path, {
    method: 'POST', credentials: 'same-origin', cache: 'no-store', signal: AbortSignal.timeout(LIMIT_MS),
    ...(body ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {}),
  })
  const read = await response.json().catch(() => null) as RemovalAnswer['body']
  return { status: response.status, body: read, reason: (read?.detail as { reason?: unknown } | null | undefined)?.reason, retryAfter: retryAfterMs(response.headers.get('Retry-After')) }
}

/** `id` names the thing; the account is the session's own, so it has none. Asking twice changes nothing. */
export const askRemoval = (fetcher: Fetcher, thing: Readonly<{ kind: string; id?: string }>) => post(fetcher, REMOVALS, thing)

/** `id` is the request's. Taking back twice answers the same. */
export const undoRemoval = (fetcher: Fetcher, id: string) => post(fetcher, `${REMOVALS}/${id}/undo`)

const HOUR_MS = 3_600_000

/** The backend counts asks over a day and says so with a day's wait; its limit on requests of any kind asks for seconds. */
export const reachedTheDay = ({ status, retryAfter }: RemovalAnswer) => status === 429 && retryAfter !== null && retryAfter >= HOUR_MS
