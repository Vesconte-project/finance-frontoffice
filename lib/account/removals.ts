/*
 * Asking for the end of the account, and taking it back. No React and no Clerk import: the container
 * hands in the request and Clerk's check, and the tests hand in stand-ins.
 *
 * The contract is `/v1/removals` of finance-backend. The account closes at once and is deleted after
 * `erase_after`, a date only the backend knows: it can move later, so it is read each time.
 */
import { CONTACT_EMAIL } from '../../components/marketing/site-config'
import { isReverificationHint, type ReverificationHint } from '../platform-client'
import { retryAfterMs } from '../retry-policy'
import { accountCloses, isLockedDetail, saysAccountClosing } from './closing'
import { actionRefusal } from './clerk-model'
import { ACCOUNT_COPY, fillCopy } from './copy'
import type { ActionResult } from './model'

const words = ACCOUNT_COPY.deletion

/** `fetch`, or a stand-in for it. */
export type Fetcher = (path: string, init?: RequestInit) => Promise<Response>

const REMOVALS = '/api/platform/removals'
/** A little more than the relay gives the backend, so its answer is the one that counts. */
const LIMIT_MS = 40_000

/** The request that stands. `erasing`: it can no longer be taken back. */
export type StandingRemoval = Readonly<{ id: string; eraseAfter: string; state: 'waiting' | 'erasing' }>

/**
 * The request for the whole account in `GET /v1/removals`, which lists none that was taken back.
 * Null when there is none; undefined when the answer cannot be read, which is not the same.
 */
export function standingRemoval(body: unknown): StandingRemoval | null | undefined {
  const rows = (body as { removals?: unknown } | null)?.removals
  if (!Array.isArray(rows)) return undefined
  const row = rows.find((each) => each?.kind === 'account' && each.state !== 'undone')
  if (!row) return null
  const { id, erase_after: eraseAfter, state } = row
  if (typeof id !== 'string' || typeof eraseAfter !== 'string' || !Number.isFinite(Date.parse(eraseAfter))) return undefined
  return state === 'waiting' || state === 'erasing' ? { id, eraseAfter, state } : undefined
}

const send = (fetcher: Fetcher, path: string, init: RequestInit = {}) =>
  fetcher(path, { credentials: 'same-origin', cache: 'no-store', signal: AbortSignal.timeout(LIMIT_MS), ...init })

/** Null when there is no body to read; the status then decides alone. */
async function bodyOf(response: Response): Promise<{ detail?: unknown; state?: unknown } | null> {
  try {
    return await response.json()
  } catch {
    return null
  }
}

const reasonOf = (body: { detail?: unknown } | null) => (body?.detail as { reason?: unknown } | null | undefined)?.reason

/* ---------- Asking ---------- */

const FAILED: ActionResult = { ok: false, reason: 'failed' }

/** The reason, for a refusal that the same press would only meet again. */
const refused = (message: string): ActionResult => ({ ok: false, reason: 'refused', message: fillCopy(message, { email: CONTACT_EMAIL }) })

/** An answer to the ask. Clerk's hint stays the whole value: its window opens for that shape alone. */
type Answer = Readonly<{ status: number; body: { detail?: unknown } | null; retryAfter: number | null }> | ReverificationHint

async function ask(fetcher: Fetcher): Promise<Answer> {
  const response = await send(fetcher, REMOVALS, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ kind: 'account' }),
  })
  const body = await bodyOf(response)
  if (response.status === 403 && isReverificationHint(body)) return { clerk_error: body.clerk_error }
  return { status: response.status, body, retryAfter: retryAfterMs(response.headers.get('Retry-After')) }
}

/** The backend counts asks over a day and says so with a day's wait; its limit on requests of any kind asks for seconds. */
const HOUR_MS = 3_600_000

type AskService = Readonly<{
  fetcher: Fetcher
  /** Runs the ask; when it answers with Clerk's hint, asks the reader who they are and runs it once more. */
  recheck<Result>(change: () => Promise<Result>): Promise<Result>
  /** A new session token. The proof just given is in it, and the one the browser holds can be a minute old. */
  freshToken(): Promise<unknown>
}>

/** `ok` once the account is closed, whoever asked first. */
export async function askToDelete({ fetcher, recheck, freshToken }: AskService): Promise<ActionResult> {
  let tries = 0
  let answer: Answer
  try {
    answer = await recheck(async () => {
      tries += 1
      if (tries > 1) await freshToken()
      return ask(fetcher)
    })
  } catch (error) {
    if (actionRefusal(error).reason === 'cancelled') return { ok: false, reason: 'cancelled' }
    return whatHappened(fetcher)
  }
  // Still the hint after the reader was asked once.
  if ('clerk_error' in answer) return FAILED
  const { status, body, retryAfter } = answer
  if (status >= 200 && status < 300) return { ok: true }
  if (saysAccountClosing(status, body)) return { ok: true }
  if (status >= 500) return whatHappened(fetcher)
  if (status === 403 && isLockedDetail(body?.detail)) return refused(words.locked)
  if (status === 409) {
    const reason = reasonOf(body)
    if (reason === 'team_member' || reason === 'organization' || reason === 'billing_record') return refused(words.refusals[reason])
  }
  if (status === 429) return retryAfter !== null && retryAfter >= HOUR_MS ? refused(words.tooOften) : { ok: false, reason: 'limited' }
  return FAILED
}

/** The ask may have gone through although its answer was lost, so the account is read before anything is said. */
async function whatHappened(fetcher: Fetcher): Promise<ActionResult> {
  const closes = await accountCloses(fetcher)
  if (closes === null) return refused(words.unknown)
  return closes ? { ok: true } : FAILED
}

/* ---------- Taking it back ---------- */

/**
 * What the page of a closed account shows. `elsewhere`: the session sits in an organization, where
 * the backend answers nothing about the reader's own account.
 */
export type ClosingAnswer =
  /** `eraseAfter` is null once it has passed: the account can still be kept, and be deleted at any moment. */
  | Readonly<{ state: 'waiting'; id: string; eraseAfter: string | null }>
  | Readonly<{ state: 'erasing' | 'locked' | 'elsewhere' | 'failed' }>

/** `stale`: the page no longer shows what is true, so it is read again. `unknown`: nobody can say whether it was kept. */
export type Kept = 'kept' | 'erasing' | 'locked' | 'stale' | 'failed' | 'unknown'

export async function keepAccount(id: string, fetcher: Fetcher): Promise<Kept> {
  try {
    const response = await send(fetcher, `${REMOVALS}/${id}/undo`, { method: 'POST' })
    const body = await bodyOf(response)
    const { status } = response
    if (response.ok) return body?.state === 'undone' ? 'kept' : 'stale'
    if (status === 409 && reasonOf(body) === 'erasing') return 'erasing'
    if (status === 404 || saysAccountClosing(status, body)) return 'stale'
    if (status === 403 && isLockedDetail(body?.detail)) return 'locked'
    if (status < 500) return 'failed'
  } catch {
    // The answer was lost, which says nothing about the act.
  }
  const closes = await accountCloses(fetcher)
  if (closes === null) return 'unknown'
  return closes ? 'failed' : 'kept'
}
