/** Public reason codes are translation keys; private approval/evidence never belong here. */
export type Lifecycle = {
  lifecycle_state: string
  suspension_reason: string | null
  suspended_at: string | null
  review_by: string | null
  lifecycle_revision: string
}

/**
 * The public reason codes the backend may send (finance-backend
 * `app/listing_lifecycle.py`, `REASONS`). They are checked, never shown: the
 * reader learns that the figures are paused for review, not why the source
 * failed (founder, 2026-12-01: no vendor or internal reasons on screen). An
 * unknown code still fails closed.
 */
const REASONS = new Set(['provider_unavailable', 'identity_migration_pending', 'invalid_source_data'])
const KNOWN = new Set(['active', 'suspended', 'pending_validation', 'rejected', 'removed', 'inactive', 'legacy_unregistered'])
const DAY = /^\d{4}-\d{2}-\d{2}$/

export type LifecycleView =
  | { state: 'unavailable' }
  | { state: 'available' }
  /** `since` and `reviewBy` are UTC calendar days (`YYYY-MM-DD`). */
  | { state: 'suspended'; since: string; reviewBy: string | null }

export function lifecycleView(value: Partial<Lifecycle> | null | undefined): LifecycleView {
  if (!value || !value.lifecycle_state || !KNOWN.has(value.lifecycle_state)) return { state: 'unavailable' }
  if (value.lifecycle_state !== 'suspended') return { state: 'available' }
  const since = value.suspended_at?.slice(0, 10)
  if (!value.suspension_reason || !REASONS.has(value.suspension_reason) || !since || !DAY.test(since)
    || !Number.isFinite(Date.parse(value.suspended_at ?? '')) || !value.lifecycle_revision) return { state: 'unavailable' }
  const reviewBy = value.review_by?.slice(0, 10) ?? null
  return { state: 'suspended', since, reviewBy: reviewBy && DAY.test(reviewBy) ? reviewBy : null }
}

/** Keep the source's dates; never extend a frozen history to today's date. */
export function historyThrough<T extends { date: string }>(rows: T[], suspendedAt: string): T[] {
  return rows.filter((row) => DAY.test(row.date) && row.date <= suspendedAt.slice(0, 10))
}

export type PauseEvent = {
  key: 'last-session' | 'paused' | 'today' | 'review'
  /** `YYYY-MM-DD`, or null when the day is not known (the history did not load). */
  day: string | null
  /** The day has not come yet. */
  ahead: boolean
}

/**
 * The pause, as the reader reads it: the last session the history holds, the day
 * the figures were paused, today and the review date, in the order they fall.
 * A day nobody knows keeps its place in the list, before the pause.
 */
export function pauseEvents({ lastSession, since, reviewBy, today }: {
  lastSession: string | null
  since: string
  reviewBy: string | null
  today: string
}): PauseEvent[] {
  const events: PauseEvent[] = [
    { key: 'last-session', day: lastSession, ahead: false },
    { key: 'paused', day: since, ahead: since > today },
    { key: 'today', day: today, ahead: false },
  ]
  if (reviewBy) events.push({ key: 'review', day: reviewBy, ahead: reviewBy > today })
  const rank = (event: PauseEvent) => event.day ?? since
  // Stable: on the same day the order above holds (last session, paused, today, review).
  return events
    .map((event, index) => ({ event, index }))
    .sort((a, b) => (rank(a.event) < rank(b.event) ? -1 : rank(a.event) > rank(b.event) ? 1 : a.index - b.index))
    .map(({ event }) => event)
}
