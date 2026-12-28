import type { HoldOutDays, HoldOutResults, VariantDetail } from './contract'
import { countText } from './test-periods'

/*
 * Which days the numbers of a run count (finance-backend `days` of the hold-out and `dated_by` of the
 * variant detail, ENG-1723), and their words. Runs before the change left days out of their numbers, and
 * nothing recalculates them: each run is worded by the rule it was made with, which the backend sends.
 *
 * Read alone, like every part added after the first contract: absent is an older backend and stays absent;
 * a shape that does not fit is null with `detail_part_unreadable`, never a failed page.
 */

type Json = Record<string, unknown>
const isRecord = (value: unknown): value is Json => !!value && typeof value === 'object' && !Array.isArray(value)
const countOrNull = (value: unknown): value is number | null => value === null || (typeof value === 'number' && Number.isInteger(value) && value >= 0)

/* ---------- the hold-out ---------- */

/** The block, or null when its shape or its rule is not one this page knows, or its counts do not add up. */
export function readHoldOutDays(value: unknown): HoldOutDays | null {
  if (!isRecord(value) || (value.version !== 1 && value.version !== 2)) return null
  const { version, sessions, counted, countedWithoutPrediction = null, afterLastPeriod, noPrediction } = value
  if (!countOrNull(sessions) || !countOrNull(counted) || !countOrNull(countedWithoutPrediction) || !countOrNull(afterLastPeriod) || !countOrNull(noPrediction)) return null
  if (counted !== null && countedWithoutPrediction !== null && countedWithoutPrediction > counted) return null
  if (sessions !== null && counted !== null) {
    const known = counted + (afterLastPeriod ?? 0) + (noPrediction ?? 0)
    if (known > sessions || (afterLastPeriod !== null && noPrediction !== null && known !== sessions)) return null
  }
  return { version, sessions, counted, countedWithoutPrediction, afterLastPeriod, noPrediction }
}

/** Hold-out numbers that may carry `days`: absent stays absent, a misfit is null and says so. */
export function withHoldOutDays(results: Json): Json {
  if (results.days === undefined || results.days === null) return results
  const read = readHoldOutDays(results.days)
  if (read) return { ...results, days: read }
  return { ...results, days: null, unavailable: { ...(isRecord(results.unavailable) ? results.unavailable : {}), days: 'detail_part_unreadable' } }
}

/**
 * The names the worker sends the hold-out's day counts and its rule under, among its numbers. A backend that
 * reads them serves `days`; an older one leaves them with the metrics, camelized or not. They are not figures.
 */
export const isDayCountName = (name: string): boolean => /^(holdout_sessions|holdoutSessions|sessions_without_fold|sessionsWithoutFold|counted_without_prediction|countedWithoutPrediction|days_rule|daysRule)$/.test(name)

/** What each rule counts, in one sentence. */
const HOLD_OUT_RULE: Readonly<Record<HoldOutDays['version'], string>> = {
  1: 'Returns into the first sessions are not counted.',
  2: 'Counts returns that end in these dates.',
}

/** Why days of a new run are left out: the days after the last whole test period have no return at all. */
function leftOutNew(after: number, without: number): string[] {
  return [
    ...(after === 1 ? ['1 has no return: it comes after the last test period.'] : after ? [`${countText(after)} have no return: they come after the last test period.`] : []),
    ...(without ? [`${countText(without)} had no prediction.`] : []),
  ]
}

function leftOutOld(after: number, without: number): string[] {
  const parts = [...(after ? [`${countText(after)} came after the last test period`] : []), ...(without ? [`${countText(without)} had no prediction`] : [])]
  return parts.length ? [`${parts.join(' and ')}.`] : []
}

/** "243 of 250" and why the rest is left out, or the count alone; `counted` is null when no count was recorded. */
export type CountedDays = Readonly<{ counted: string | null; why: string | null }>

/** Left out, and the run did not record where they are (its engine did not say which days no test period reaches). */
const leftOutUnsaid = (missing: number): string[] => (missing ? [`${countText(missing)} ${missing === 1 ? 'is' : 'are'} left out, and the run did not record why.`] : [])

/** The days left out, each with the reason that is known: all of them, those after the last test period only, or none. */
function leftOut({ version, afterLastPeriod: after, noPrediction: without }: HoldOutDays, missing: number): string[] {
  const words = version === 2 ? leftOutNew : leftOutOld
  if (after !== null && without !== null) return words(after, without)
  const others = missing - (after ?? 0)
  if (!after || !others) return after ? words(after, 0) : leftOutUnsaid(missing)
  return [...words(after, 0), `The run did not record why the other ${others === 1 ? 'one is' : `${countText(others)} are`} left out.`]
}

/** Counted, with no prediction for any stock: the run held cash, and those returns are in the numbers. */
const inCash = (days: number | null): string[] => (days ? [`On ${countText(days)} of the days counted no stock had a prediction, and the run held cash.`] : [])

/**
 * The days the hold-out's numbers count. Without what they are out of (an older backend, or a run that did not
 * record it) there is only the count, and nothing is said about the rest.
 */
export function holdOutDays(results: Pick<HoldOutResults, 'tradingDays' | 'days'>): CountedDays {
  const d = results.days
  const counted = d?.counted ?? results.tradingDays
  if (!d || d.sessions === null || d.counted === null) return { counted: counted === null ? null : countText(counted), why: null }
  return { counted: `${countText(d.counted)} of ${countText(d.sessions)}`, why: [...leftOut(d, d.sessions - d.counted), ...inCash(d.countedWithoutPrediction), HOLD_OUT_RULE[d.version]].join(' ') }
}

/* ---------- years ---------- */

/** A detail whose `datedBy` is not one of the two answers is read as one that does not say. */
export function withDatedBy(detail: Json): Json {
  return detail.datedBy === undefined || detail.datedBy === 'return_end' || detail.datedBy === 'signal_day' ? detail : { ...detail, datedBy: undefined }
}

/** What a year of the detail counts; null for a run that did not record when its returns end, and from an older backend. */
export const yearsCount = (detail: Pick<VariantDetail, 'datedBy'>): string | null => (detail.datedBy === 'return_end' ? 'A year counts the returns that end in it.' : null)
