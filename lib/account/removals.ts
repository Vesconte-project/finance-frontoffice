/*
 * Asking for the end of the account, and taking it back, on the site's one client for both
 * (`lib/removals.ts`). No React and no Clerk import: the container hands in the request and Clerk's
 * check, and the tests hand in stand-ins.
 */
import { CONTACT_EMAIL } from '../../components/marketing/site-config'
import { isReverificationHint, type ReverificationHint } from '../platform-client'
import { askRemoval, parseRemoval, reachedTheDay, removalRows, undoRemoval, type Fetcher, type Removal, type RemovalAnswer } from '../removals'
import { accountCloses, isLockedDetail, saysAccountClosing } from './closing'
import { actionRefusal } from './clerk-model'
import { ACCOUNT_COPY, fillCopy } from './copy'
import type { ActionResult } from './model'

export type { Fetcher } from '../removals'

const words = ACCOUNT_COPY.deletion

/** The request that stands. */
export type StandingRemoval = Readonly<{ id: string; eraseAfter: string; state: Exclude<Removal['state'], 'undone'> }>

/**
 * The request for the whole account in `GET /v1/removals`, which lists none that was taken back.
 * Null when there is none; undefined when the answer cannot be read, which is not the same.
 */
export function standingRemoval(body: unknown): StandingRemoval | null | undefined {
  const rows = removalRows(body) as ReadonlyArray<{ kind?: unknown; state?: unknown } | null> | undefined
  if (!rows) return undefined
  const row = rows.find((each) => each?.kind === 'account' && each.state !== 'undone')
  if (!row) return null
  const read = parseRemoval(row)
  return read && read.state !== 'undone' ? { id: read.id, eraseAfter: read.eraseAfter, state: read.state } : undefined
}

/* ---------- Asking ---------- */

const FAILED: ActionResult = { ok: false, reason: 'failed' }

/** The reason, for a refusal that the same press would only meet again. */
const refused = (message: string): ActionResult => ({ ok: false, reason: 'refused', message: fillCopy(message, { email: CONTACT_EMAIL }) })

/** An answer to the ask. Clerk's hint stays the whole value: its window opens for that shape alone. */
type Answer = RemovalAnswer | ReverificationHint

async function ask(fetcher: Fetcher): Promise<Answer> {
  const answer = await askRemoval(fetcher, { kind: 'account' })
  const body: unknown = answer.body
  return answer.status === 403 && isReverificationHint(body) ? { clerk_error: body.clerk_error } : answer
}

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
  const { status, body, reason } = answer
  if (status >= 200 && status < 300) return { ok: true }
  if (saysAccountClosing(status, body)) return { ok: true }
  if (status >= 500) return whatHappened(fetcher)
  if (status === 403 && isLockedDetail(body?.detail)) return refused(words.locked)
  if (status === 409 && (reason === 'team_member' || reason === 'organization' || reason === 'billing_record')) return refused(words.refusals[reason])
  if (status === 429) return reachedTheDay(answer) ? refused(words.tooOften) : { ok: false, reason: 'limited' }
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
    const { status, body, reason } = await undoRemoval(fetcher, id)
    if (status >= 200 && status < 300) return body?.state === 'undone' ? 'kept' : 'stale'
    if (status === 409 && reason === 'erasing') return 'erasing'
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
