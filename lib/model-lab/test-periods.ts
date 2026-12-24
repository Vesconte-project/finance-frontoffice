import { MISSING_REASON } from '../missing-value'
import type { DetailFold, FailedVariant, RunFailure, TestPeriods } from './contract'

/*
 * The test periods of a run (finance-backend `app/model_lab_periods.py`, ENG-1570): how many were
 * planned, how many were scored, and why the others were left out. The engine names each reason
 * with a code of its own closed list; the words are here and nowhere else.
 *
 * Read alone, like every part added after the first contract: absent is an older backend and stays
 * absent; a shape that does not fit is null with `detail_part_unreadable`, never a failed page. A
 * code this page does not know is worded as not recorded, never shown.
 */

type Json = Record<string, unknown>
const isRecord = (value: unknown): value is Json => !!value && typeof value === 'object' && !Array.isArray(value)
const isText = (value: unknown): value is string => typeof value === 'string'
const isCount = (value: unknown): value is number => typeof value === 'number' && Number.isInteger(value) && value >= 0

const PERIODS_VERSION = 1

const REASON_TEXT: Readonly<Record<string, string>> = {
  no_learning_days: 'No learning day was left to use.',
  no_test_days: 'No test day was left to score.',
  outcome_missing_in_learning: 'One outcome never happened on the learning days.',
  outcome_seen_once: 'One outcome happened only once in the learning days. This model needs it at least twice.',
  no_usable_inputs: 'No input was left to learn from.',
  settings_search_failed: 'No settings could be tried on the learning days.',
  model_fit_failed: 'The model could not learn from this period.',
  step_after_learning_failed: 'A step after the learning failed.',
}
export const REASON_NOT_RECORDED = 'The reason was not recorded.'

const known = (code: unknown): string | null => (isText(code) && Object.hasOwn(REASON_TEXT, code) ? REASON_TEXT[code] : null)

/** Why a period was left out, in the reader's words. */
export const periodReasonText = (code: unknown): string => known(code) ?? REASON_NOT_RECORDED

/* ---------- the readers ---------- */

/** The block, version 1, or null when its shape does not fit or its counts do not add up. */
export function readTestPeriods(value: unknown): TestPeriods | null {
  if (!isRecord(value) || value.version !== PERIODS_VERSION || !isCount(value.planned) || !isCount(value.scored) || !isCount(value.leftOut) || !Array.isArray(value.reasons)) return null
  if (value.scored + value.leftOut !== value.planned) return null
  const reasons: { reason: string; count: number }[] = []
  for (const row of value.reasons as unknown[]) {
    if (!isRecord(row) || !isText(row.reason) || !isCount(row.count)) return null
    reasons.push({ reason: row.reason, count: row.count })
  }
  if (reasons.reduce((n, r) => n + r.count, 0) !== value.leftOut) return null
  return { version: PERIODS_VERSION, planned: value.planned, scored: value.scored, leftOut: value.leftOut, reasons }
}

/** An object that may carry `testPeriods` and its reason in `unavailable`: absent stays absent, a misfit is null and says so. */
export function withTestPeriods(value: Json): Json {
  if (value.testPeriods === undefined || value.testPeriods === null) return value
  const read = readTestPeriods(value.testPeriods)
  if (read) return { ...value, testPeriods: read }
  return { ...value, testPeriods: null, unavailable: { ...(isRecord(value.unavailable) ? value.unavailable : {}), testPeriods: 'detail_part_unreadable' } }
}

/** A reason code as served, null where there is none; anything else is a reason this page cannot read, so it is left out. */
export function readReasonCode(value: unknown): string | null | undefined {
  if (value === null) return null
  return isText(value) ? value : undefined
}

/** One period with its `reason` read alone: a misfit leaves the period without one, never without its row. */
export function withPeriodReason(row: Json): Json {
  return readReasonCode(row.reason) === row.reason ? row : { ...row, reason: undefined }
}

/* ---------- the words ---------- */

export const countText = (n: number): string => n.toLocaleString('en-US')

/**
 * Whether a period was left out. The status alone says so, as in the count of the platform: a period
 * that failed after it was scored can still carry numbers, and they are not a score of the run.
 */
export const periodLeftOut = (fold: Pick<DetailFold, 'status'>): boolean => fold.status !== 'completed'

/**
 * Why a period has no score, for the dashed mark in the score's place; null when it was scored. An
 * older backend says that a period was left out, by its status, and gives no reason.
 */
export function periodNotScored(fold: Pick<DetailFold, 'status' | 'reason'>): Readonly<{ word: string; detail: string }> | null {
  if (periodLeftOut(fold)) return { word: MISSING_REASON.notScored, detail: periodReasonText(fold.reason) }
  // Scored, so not left out; there is nothing to compare its predictions with yet.
  if (fold.reason === 'no_outcomes_yet') return { word: MISSING_REASON.notCalculated, detail: 'No outcome has happened yet on its test days.' }
  return null
}

/** "117 of 120". */
export const periodCountText = (p: TestPeriods): string => `${countText(p.scored)} of ${countText(p.planned)}`

/** The periods left out for each reason in words, the most common first; reasons that read the same are one line. */
export function leftOutLines(p: TestPeriods): readonly Readonly<{ text: string; count: number }>[] {
  const lines = new Map<string, number>()
  for (const { reason, count } of p.reasons) if (count) lines.set(periodReasonText(reason), (lines.get(periodReasonText(reason)) ?? 0) + count)
  return [...lines].map(([text, count]) => ({ text, count })).sort((a, b) => b.count - a.count)
}

/* ---------- a run or a variant that failed ---------- */

export type FailedWhy = Readonly<{ text: string; missing: null }> | Readonly<{ text: null; missing: Readonly<{ word: string; detail: string }> }>

/** It did not stop in a training, or it trains no model: no reason is missing, so nothing is said. */
const NOT_FROM_TRAINING: readonly unknown[] = ['not_a_training_failure', 'no_model_trained']
const NO_REASON: Readonly<Record<string, Readonly<{ word: string; detail: string }>>> = {
  results_expired: { word: MISSING_REASON.notReported, detail: 'Removed after its retention period.' },
}

/** The one reason every test period of a failed training was left out for, or why it is missing; null on an older backend and where no training failed. */
export function failedWhy(reason: unknown, unavailable: unknown): FailedWhy | null {
  if (reason === undefined || (reason === null && NOT_FROM_TRAINING.includes(unavailable))) return null
  const text = known(reason)
  if (text) return { text, missing: null }
  const code = isText(unavailable) && Object.hasOwn(NO_REASON, unavailable) ? unavailable : null
  return { text: null, missing: code ? NO_REASON[code] : { word: MISSING_REASON.notRecorded, detail: REASON_NOT_RECORDED } }
}

/** `failure` of `GET /runs/{id}`, which reaches the page as served: every field is read here. */
export const runFailedWhy = (failure: RunFailure | null): FailedWhy | null => (failure ? failedWhy(failure.reason, isRecord(failure.unavailable) ? failure.unavailable.reason : undefined) : null)
export const variantFailedWhy = (failed: FailedVariant): FailedWhy | null => failedWhy(failed.failureReason, failed.unavailable?.failureReason)

/* ---------- the opened hold-out ---------- */

/**
 * The names the worker sends the hold-out's period counts under, among its numbers. A backend that
 * reads them serves `testPeriods`; an older one leaves them with the metrics, camelized or not.
 */
export const isPeriodCountName = (name: string): boolean => /^(test_periods_(planned|left_out)|testPeriods(Planned|LeftOut)|left_out_.+|leftOut[A-Z].*)$/.test(name)
