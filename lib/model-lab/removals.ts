import { ModelLabError } from './contract'
import type { ModelLabMode } from './mode'
import { isUuid } from './validate'

/*
 * Delete a run or a thesis (founder, 2026-12-07): `POST /v1/model-lab/removals` with
 * `{kind, id}`. A removed run or thesis disappears from every list and read; its trials still
 * count toward the luck hurdle, coins are not refunded, and there is no archive or undo.
 * A refusal is an answer with its closed reason (409), not a fault: the dialog says it inline.
 */

/**
 * The platform does not serve `POST /model-lab/removals` yet: the delete actions show only on
 * fixtures until it does. Turn on when finance-backend's route is in production.
 */
export const REMOVALS_SERVED = false

/** One flag for every delete action, as `holdOutShown` is for the hold-out. */
export function removalsShown(mode: ModelLabMode): boolean {
  return REMOVALS_SERVED || mode === 'fixtures'
}

export const REMOVAL_KINDS = ['run', 'thesis'] as const
export type RemovalKind = (typeof REMOVAL_KINDS)[number]
/** A run is named by its test id, the id its page is read by; a thesis by its own id. */
export type RemovalTarget = Readonly<{ kind: RemovalKind; id: string }>
export type RemovalOutcome = Readonly<{ outcome: 'removed' }> | Readonly<{ outcome: 'refused'; reason: string }>

// PROVISIONAL: these reason codes are the agreed meanings, not yet served by finance-backend; align the keys when the backend lands.
/** Each closed refusal in one short sentence. Every other reason reads as `REMOVAL_REFUSED_OTHER`. */
export const REMOVAL_REFUSED: Readonly<Record<string, string>> = {
  run_active: 'The run is still queued or running.',
  run_model_proposed: 'Its model is proposed. Withdraw the proposal first.',
  thesis_run_active: 'One of its runs is still queued or running.',
  thesis_model_proposed: 'Its model is proposed. Withdraw the proposal first.',
}
export const REMOVAL_REFUSED_OTHER = 'It can’t be deleted now.'

export function removalRefusedText(reason: string): string {
  return Object.hasOwn(REMOVAL_REFUSED, reason) ? REMOVAL_REFUSED[reason] : REMOVAL_REFUSED_OTHER
}

const REASON = /^[a-z][a-z0-9_]{0,63}$/

/** The body the local route accepts: one kind and one uuid, nothing else read. */
export function parseRemovalBody(body: unknown): RemovalTarget {
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw new ModelLabError('invalid')
  const { kind, id } = body as Record<string, unknown>
  if (!(REMOVAL_KINDS as readonly unknown[]).includes(kind) || typeof id !== 'string' || !isUuid(id)) throw new ModelLabError('invalid')
  return { kind: kind as RemovalKind, id }
}

/**
 * A 409 carrying a reason is a refusal; the reason is kept as sent (when it is a plain code) so an
 * unknown one still reads, through the generic sentence. Anything else is not a refusal.
 */
export function removalRefusal(status: number, detail: unknown): RemovalOutcome | null {
  if (status !== 409 || !detail || typeof detail !== 'object' || Array.isArray(detail)) return null
  const reason = (detail as Record<string, unknown>).reason
  if (typeof reason !== 'string' || !reason) return null
  return { outcome: 'refused', reason: REASON.test(reason) ? reason : 'unknown' }
}

/**
 * A failed request that still settles the removal: not found means it is already gone (a retry
 * after a lost answer, or another tab), so the reader moves on as after a removal.
 */
export function removalSettledBy(error: unknown): boolean {
  return error instanceof ModelLabError && error.code === 'not-found'
}

/** What the browser reads back from the local route: a removal or a refusal; anything else failed. */
export function readRemovalOutcome(value: unknown): RemovalOutcome {
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    const v = value as Record<string, unknown>
    if (v.outcome === 'removed') return { outcome: 'removed' }
    if (v.outcome === 'refused' && typeof v.reason === 'string') return { outcome: 'refused', reason: v.reason }
  }
  throw new ModelLabError('upstream')
}
