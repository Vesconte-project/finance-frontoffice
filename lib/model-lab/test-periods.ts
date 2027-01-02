import { MISSING_REASON } from '../missing-value'
import type { DetailFold, FailedVariant, FailureCodes, NotScored, Run, TestPeriods } from './contract'

/*
 * Why a run, a variant, a test period or a hold-out has no numbers, and how many test periods were
 * scored (finance-backend `app/research_failures.py` and `app/model_lab_periods.py`; ENG-1570,
 * ENG-1695). The platform sends closed codes; their words are here and nowhere else.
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

/**
 * One sentence or two for every code. Each is true of a run, of one variant and of a hold-out alike,
 * and says no more than the code does: `machine_ran_out` is memory, disk or database room, and a
 * look-ahead check that did not pass is not proof that an input saw the future.
 */
export const WHY: Readonly<Record<string, string>> = {
  // Where it stopped (`FAILURE_CODES`).
  policy_rejected: 'The server refused to start it.',
  dataset_download_failed: 'The data could not be fetched.',
  dataset_verification_failed: 'The data could not be loaded and checked.',
  scratch_unavailable: 'The server’s work space was not available.',
  disk_floor: 'The server did not have enough free disk space.',
  features_failed: 'The inputs could not be prepared.',
  // Also a signal test's own step, which trains no model.
  training_failed: 'It failed during its main calculation.',
  strategy_failed: 'The chosen rules could not be applied.',
  backtest_failed: 'The simulation could not be completed.',
  results_invalid: 'The results could not be checked and stored.',
  timeout: 'The time limit was reached before the work was done.',
  cancelled: 'It was cancelled before it finished.',
  internal_error: 'An unexpected error on the server stopped it.',
  request_refused: 'The request was refused before it started.',
  evidence_time_limit: 'The step that gathers the evidence reached its time limit.',
  evidence_memory_limit: 'The step that gathers the evidence reached its memory limit.',
  evidence_prices_unmatched: 'Too many rows of the data had no matching price.',
  // Only a hold-out: another run of the same stocks, outcome and rule opened its months while it waited or ran.
  already_opened_elsewhere: 'Another run opened these months first.',
  // A question of one base that did not end, and why its worker did not take it (`QUESTION_REASONS`).
  question_memory_limit: 'The question reached its memory limit.',
  question_time_limit: 'The question reached its time limit.',
  question_refused: 'The server did not take the question.',
  not_complete: 'The question reached the server with a part missing.',
  another_name: 'The question did not match its own name.',
  unknown_definition: 'The server does not know this version of the question.',
  another_manifest: 'The list of data files was not the expected one.',
  broken_header: 'A data file did not match its own description.',
  broken_block: 'A column of a data file was damaged.',
  file_of_no_publication: 'A data file did not belong to any published data.',
  not_your_forecast: 'A forecast did not belong to this question.',
  // Why a test period was left out, or a whole training failed (`EngineReason`).
  no_learning_days: 'No learning day was left to use.',
  no_test_days: 'No test day was left to score.',
  outcome_missing_in_learning: 'One outcome never happened on the learning days.',
  outcome_seen_once: 'One outcome happened only once in the learning days. This model needs it at least twice.',
  no_usable_inputs: 'No input was left to learn from.',
  settings_search_failed: 'No settings could be scored on the learning days.',
  model_fit_failed: 'The model could not learn from the learning days.',
  step_after_learning_failed: 'A step after the learning failed.',
  no_periods_planned: 'The dates are too short for one learning window and one test period. Use more history or a shorter window.',
  look_ahead_check_failed: 'The check that no input uses information from the future did not pass.',
  machine_ran_out: 'The server ran out of room before the work was done. This is a limit of the server, not a mistake in the run.',
  not_enough_time: 'It was stopped early, because the rest could not finish within the time limit.',
  periods_differ: 'No test period could be scored, for more than one reason.',
  other_error: 'An unexpected error stopped the step that trains the model.',
  // A scored period whose outcomes are still to come (`NO_OUTCOMES_YET`).
  no_outcomes_yet: 'No outcome has happened yet on its test days.',
}
export const REASON_NOT_RECORDED = 'The reason was not recorded.'
/** The retention removed the results of a failed run: its reason went with them, and later its code too. */
const DETAILS_REMOVED = 'Its details were removed after the retention period.'

const known = (code: unknown): string | null => (isText(code) && Object.hasOwn(WHY, code) ? WHY[code] : null)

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

/**
 * A run as `GET /runs/{id}` serves it, with what stopped it under the one name of each code (`FailureCodes`): its
 * `failure` calls them `code` and `reason`, every other answer `failure_code` and `failure_reason`. Both are read. One
 * that is not a code is null, like one that was not recorded; absent stays absent.
 */
export function readRun(run: Run): Run {
  const failure: unknown = isRecord(run) ? run.failure : null
  if (!isRecord(failure)) return run
  const { code, reason, unavailable, failureCode = code, failureReason = reason, ...rest } = failure
  const why = isRecord(unavailable) ? unavailable.failureReason ?? unavailable.reason : undefined
  return {
    ...run,
    failure: {
      ...rest,
      ...(failureCode === undefined ? {} : { failureCode: readReasonCode(failureCode) ?? null }),
      ...(failureReason === undefined ? {} : { failureReason: readReasonCode(failureReason) ?? null, unavailable: isText(why) ? { failureReason: why } : {} }),
    } as Run['failure'],
  }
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
  if (fold.reason === 'no_outcomes_yet') return { word: MISSING_REASON.notCalculated, detail: WHY.no_outcomes_yet }
  return null
}

/** "117 of 120". */
export const periodCountText = (p: TestPeriods): string => `${countText(p.scored)} of ${countText(p.planned)}`

/** Two compared runs whose counts differ, in one sentence; null when they are the same, or when one is not known. */
export function periodsDifferText(a: TestPeriods | null | undefined, b: TestPeriods | null | undefined): string | null {
  if (!a || !b || (a.scored === b.scored && a.planned === b.planned)) return null
  return `A had ${periodCountText(a)} test periods scored, and B ${periodCountText(b)}.`
}

/** The periods left out for each reason in words, the most common first; reasons that read the same are one line. */
export function leftOutLines(p: TestPeriods): readonly Readonly<{ text: string; count: number }>[] {
  const lines = new Map<string, number>()
  for (const { reason, count } of p.reasons) if (count) lines.set(periodReasonText(reason), (lines.get(periodReasonText(reason)) ?? 0) + count)
  return [...lines].map(([text, count]) => ({ text, count })).sort((a, b) => b.count - a.count)
}

/* ---------- a run, a variant or a hold-out that failed ---------- */

/**
 * Why it failed, in the reader's words: the training's own reason where there is one, else where it
 * stopped. A training that stopped without a reason says that too, and a run whose code or reason the
 * retention removed says so. Null only when the backend sent neither code, as an older one does.
 */
export function failedWhy({ failureCode: code, failureReason: reason, unavailable }: FailureCodes): string | null {
  if (code === undefined && reason === undefined) return null
  const text = known(reason) ?? known(code)
  const without = unavailable?.failureReason === 'results_expired' ? DETAILS_REMOVED : REASON_NOT_RECORDED
  if (!text) return without
  return code !== 'training_failed' || known(reason) || reason === undefined ? text : `${text} ${without}`
}

/** A set's variant that failed, or a variant whose hold-out has no numbers: both name what stopped them the same way, and always. */
export const variantFailedWhy = (failed: FailedVariant | NotScored): string => failedWhy(failed) ?? REASON_NOT_RECORDED

/* ---------- the opened hold-out ---------- */

/**
 * The names the worker sends the hold-out's period counts under, among its numbers. A backend that
 * reads them serves `testPeriods`; an older one leaves them with the metrics, camelized or not.
 */
export const isPeriodCountName = (name: string): boolean => /^(test_periods_(planned|left_out)|testPeriods(Planned|LeftOut)|left_out_.+|leftOut[A-Z].*)$/.test(name)
