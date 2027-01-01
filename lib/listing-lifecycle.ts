import { formatDay, formatFullDay } from './format-date'
import { MISSING_REASON } from './missing-value'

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

/**
 * Registry states whose listing is no longer refreshed: the source universe selects
 * `active` listings only (finance-data-ops `reconcile_source_refresh_universe`), and the
 * summary returns one of these only when the symbol has no active or suspended row. The
 * contract carries no date or reason for them, so the page names only that the listing
 * is not tracked and dates it by its last price.
 */
const NOT_TRACKED = new Set(['inactive', 'removed', 'rejected'])

export type LifecycleView =
  | { state: 'unavailable' }
  | { state: 'available' }
  /** `since` and `reviewBy` are UTC calendar days (`YYYY-MM-DD`). */
  | { state: 'suspended'; since: string; reviewBy: string | null }
  /** Not tracked any more: history only, up to its last price. */
  | { state: 'ended' }

export function lifecycleView(value: Partial<Lifecycle> | null | undefined): LifecycleView {
  if (!value || !value.lifecycle_state || !KNOWN.has(value.lifecycle_state)) return { state: 'unavailable' }
  if (NOT_TRACKED.has(value.lifecycle_state)) return { state: 'ended' }
  if (value.lifecycle_state !== 'suspended') return { state: 'available' }
  const since = value.suspended_at?.slice(0, 10)
  if (!value.suspension_reason || !REASONS.has(value.suspension_reason) || !since || !DAY.test(since)
    || !Number.isFinite(Date.parse(value.suspended_at ?? '')) || !value.lifecycle_revision) return { state: 'unavailable' }
  const reviewBy = value.review_by?.slice(0, 10) ?? null
  return { state: 'suspended', since, reviewBy: reviewBy && DAY.test(reviewBy) ? reviewBy : null }
}

/**
 * What the company band names in the price's place while the listing's current
 * figures are not shown, and why the other tabs do not open: every tab shows the
 * same history view.
 */
export type ListingMark =
  | { kind: 'paused'; since: string }
  | { kind: 'ended'; lastSession: string | null }

/** Paused or not tracked: every figure on the page is from the last session, none is current (FV-22). */
export function showsLastSession(view: LifecycleView): boolean {
  return view.state === 'suspended' || view.state === 'ended'
}

/** The day the figures of the page speak for: today, or for a listing that is paused or not tracked the day it stopped. */
export function figuresDay(view: LifecycleView, lastSession: string | null, today: string): string {
  return (view.state === 'suspended' ? view.since : view.state === 'ended' ? lastSession : null) ?? today
}

export function listingMark(view: LifecycleView, lastSession: string | null): ListingMark | null {
  if (view.state === 'suspended') return { kind: 'paused', since: view.since }
  if (view.state === 'ended') return { kind: 'ended', lastSession }
  return null
}

/**
 * The mark in words, wherever a price would stand: its state, the last session where that is the
 * only day known, and the same day in full.
 */
export function listingWords(mark: ListingMark): { state: string; lastSession: string | null; full: string | null } {
  if (mark.kind === 'paused') return { state: `Paused since ${formatDay(mark.since)}`, lastSession: null, full: `Current figures paused since ${formatFullDay(mark.since)}` }
  return {
    state: MISSING_REASON.notTracked,
    lastSession: mark.lastSession && `Last session ${formatDay(mark.lastSession)}`,
    full: mark.lastSession && `Last session ${formatFullDay(mark.lastSession)}`,
  }
}

/** Keep the source's dates; never extend a frozen history to today's date. */
export function historyThrough<T extends { date: string }>(rows: T[], suspendedAt: string): T[] {
  return rows.filter((row) => DAY.test(row.date) && row.date <= suspendedAt.slice(0, 10))
}

export type PauseEvent = {
  key: 'first-session' | 'last-session' | 'paused' | 'today' | 'review'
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

/**
 * A listing that is not tracked any more, as the reader reads it: the first and the
 * last session its history holds, and today. Unknown days (the history did not load)
 * keep their place, before today.
 */
export function endedEvents({ firstSession, lastSession, today }: {
  firstSession: string | null
  lastSession: string | null
  today: string
}): PauseEvent[] {
  return [
    { key: 'first-session', day: firstSession, ahead: false },
    { key: 'last-session', day: lastSession, ahead: false },
    { key: 'today', day: today, ahead: false },
  ]
}

/** A UTC calendar day, or null. */
export function calendarDay(value: string | null | undefined): string | null {
  const day = value?.slice(0, 10) ?? null
  return day && DAY.test(day) ? day : null
}

/** The overview chart's ranges (`components/charts/price/usePriceHistory.ts`). */
export type HeroRange = '1D' | '5D' | '1M' | '3M' | 'YTD' | '1Y' | '5Y' | '10Y' | 'ALL'

const SHORT_HISTORY_DAYS = 330

function daysBefore(day: string, days: number): string {
  return new Date(Date.parse(`${day}T00:00:00Z`) - days * 86_400_000).toISOString().slice(0, 10)
}

/**
 * A newly listed company: its history starts less than about a year (330 days)
 * before its last session. Returns that first day, or null for a longer history
 * (or none). The contract carries no listing date, so this is the history's start.
 */
export function shortHistoryStart(first: string | null, last: string | null): string | null {
  if (!first || !last || !DAY.test(first) || !DAY.test(last)) return null
  // 330 days, not 365: the overview first loads only the last year of a long history,
  // whose first session falls a few days inside that year; it must not read as new.
  return first > daysBefore(last, SHORT_HISTORY_DAYS) ? first : null
}

/**
 * Whether the daily year is a company's whole history. A listing reinstated after a
 * long suspension has a daily year that starts recently, but its complete history
 * starts years earlier: it is not new. `completeFirst` is the complete history's first
 * row once loaded (null while it is pending); a weekly first bar may begin a few days
 * before the first daily session, so one week of slack is allowed.
 */
export function dailyYearIsWholeHistory(daily: { first: string | null; last: string | null }, completeFirst: string | null): boolean {
  if (shortHistoryStart(daily.first, daily.last) === null) return false
  if (!completeFirst || !daily.first) return true
  return completeFirst >= daysBefore(daily.first, 7)
}

/**
 * The ranges a short history fills: a range that would draw the same line as ALL is
 * not offered, so a newly listed company's control never holds YTD, 1Y, 5Y and 10Y
 * that all look alike. ALL is always offered. A history a year long or longer keeps
 * every range.
 */
export function rangesForHistory(ranges: readonly HeroRange[], history: { first: string | null; last: string | null; sessions: number }): HeroRange[] {
  const first = shortHistoryStart(history.first, history.last)
  const last = history.last
  if (!first || !last) return [...ranges]
  const start: Record<Exclude<HeroRange, '1D' | '5D' | 'ALL'>, string> = {
    '1M': daysBefore(last, 30),
    '3M': daysBefore(last, 90),
    YTD: `${last.slice(0, 4)}-01-01`,
    '1Y': daysBefore(last, 365),
    '5Y': daysBefore(last, 1825),
    '10Y': daysBefore(last, 3650),
  }
  return ranges.filter((range) => {
    if (range === 'ALL') return true
    // The chart draws the last 2 or 5 sessions for these.
    if (range === '1D') return history.sessions > 2
    if (range === '5D') return history.sessions > 5
    return first < start[range]
  })
}
