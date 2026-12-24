import type { DetailFold, FailedVariant, HoldOutResults, RunFailure, TestPeriods, TestResults, Variant } from '../contract'
import { hash } from './random'

/*
 * The test periods of a run as finance-backend `app/model_lab_periods.py` serves them (ENG-1570).
 * `absent`: an older backend, no field at all. `all`: every period scored. `left-out`: some left out,
 * each with its reason, one of them a code this site does not know, and the last period scored with
 * its outcomes still to come. `missing`: served as null with the reason, as for a run stored before
 * the worker recorded them.
 */
export type PeriodsFixture = 'absent' | 'all' | 'left-out' | 'missing'

const FAILED_LATE = 'a_reason_of_a_newer_worker'
/** In time order: the first periods have the least to learn from. The last one failed after it was scored, and an engine may keep the numbers of such a period. */
const LEFT_OUT = ['outcome_missing_in_learning', 'outcome_missing_in_learning', 'outcome_seen_once', FAILED_LATE] as const
const PLANNED = 12

/** Why each of a variant's periods was left out, by its place; a set's variants do not all lose the same ones. */
function leftOutOf(variantId: string): readonly string[] {
  return LEFT_OUT.slice(0, variantId === 'v001' ? LEFT_OUT.length : hash(variantId) % (LEFT_OUT.length + 1))
}

function blockOf(planned: number, codes: readonly string[]): TestPeriods {
  const counts = new Map<string, number>()
  for (const code of codes) counts.set(code, (counts.get(code) ?? 0) + 1)
  const reasons = [...counts].map(([reason, count]) => ({ reason, count })).sort((a, b) => b.count - a.count || a.reason.localeCompare(b.reason))
  return { version: 1, planned, scored: planned - codes.length, leftOut: codes.length, reasons }
}

type Carries = Readonly<{ testPeriods?: TestPeriods | null; unavailable?: Readonly<Record<string, string>> }>
const nullOf = (of: Carries | object, reason: string) => ({ testPeriods: null, unavailable: { ...('unavailable' in of ? (of.unavailable as Record<string, string>) : {}), testPeriods: reason } })

/** The results with each variant's count, and why a failed variant's training stopped. With every period scored its training did not fail: it stopped later. */
export function withPeriodCounts(results: TestResults, periods: PeriodsFixture): TestResults {
  if (periods === 'absent' || results.status !== 'completed') return results
  const count = (v: Variant): Variant => (periods === 'missing' ? { ...v, ...nullOf(v, 'not_exported') } : { ...v, testPeriods: blockOf(PLANNED, periods === 'all' ? [] : leftOutOf(v.id)) })
  const why = (f: FailedVariant): FailedVariant => {
    if (periods === 'all') return { ...f, failureReason: null, unavailable: { failureReason: 'not_a_training_failure' } }
    const training = { ...f, failureCode: 'training_failed', failureStage: 'ml_run' }
    return periods === 'missing' ? { ...training, failureReason: null, unavailable: { failureReason: 'not_recorded' } } : { ...training, failureReason: 'outcome_missing_in_learning', unavailable: {} }
  }
  return { ...results, variants: results.variants.map(count), ...(results.failedVariants ? { failedVariants: results.failedVariants.map(why) } : {}) }
}

/** The variant's periods for the detail: the same ones the count adds up. */
export function periodFolds(folds: readonly DetailFold[], variantId: string, periods: PeriodsFixture): DetailFold[] {
  if (periods === 'absent') return [...folds]
  const codes = periods === 'left-out' ? leftOutOf(variantId) : []
  return folds.map((f, i) => {
    if (i < codes.length) return { ...f, status: 'failed', reason: codes[i], ...(codes[i] === FAILED_LATE ? {} : { trainRows: null, testRows: null }) }
    return periods === 'left-out' && i === folds.length - 1 ? { ...f, testRows: 0, reason: 'no_outcomes_yet' } : { ...f, reason: null }
  })
}
export const plannedPeriods = (periods: PeriodsFixture): number => (periods === 'absent' ? 5 : PLANNED)

/** The sealed numbers with the periods whose test days meet the hold-out's dates. */
export function sealedPeriods<Sealed extends Pick<HoldOutResults, 'metrics'>>(results: Sealed | null, periods: PeriodsFixture): (Sealed & Pick<HoldOutResults, 'testPeriods' | 'unavailable'>) | null {
  if (!results || periods === 'absent') return results
  if (periods === 'missing') return { ...results, ...nullOf(results, 'not_recorded') }
  return { ...results, testPeriods: blockOf(3, periods === 'all' ? [] : ['outcome_seen_once']), unavailable: {} }
}

/** A training that scored no period: it stops at its own stage, and says why unless its worker kept no reason. */
export function trainingFailure(periods: PeriodsFixture, refunded: boolean): RunFailure | null {
  if (periods !== 'left-out' && periods !== 'missing') return null
  const why: Pick<RunFailure, 'reason' | 'unavailable'> = periods === 'missing' ? { reason: null, unavailable: { reason: 'not_recorded' } } : { reason: 'outcome_missing_in_learning', unavailable: {} }
  return { stage: 'Training on past periods only', message: 'No complete result was stored.', refunded, ...why }
}

/** A run that failed after its training: there is no reason of a period to give. */
export const laterFailure = (periods: PeriodsFixture): Pick<RunFailure, 'reason' | 'unavailable'> => (periods === 'absent' ? {} : { reason: null, unavailable: { reason: 'not_a_training_failure' } })

/** The run index's rows with `failure_reason`, in the platform's own shape: a failed training says why, or that it was not recorded. Changed in place: a row's assets are held by the row itself. */
export function withFailureReasons<Row extends Readonly<Record<string, unknown>>>(rows: readonly Row[], periods: PeriodsFixture): readonly Row[] {
  if (periods !== 'absent') {
    for (const row of rows) {
      const reason = row.status === 'failed' && periods !== 'missing' ? 'outcome_missing_in_learning' : null
      Object.assign(row, { failure_reason: reason, unavailable: { ...(row.unavailable as Record<string, string>), ...(row.status === 'failed' && !reason ? { failure_reason: 'not_recorded' } : {}) } })
    }
  }
  return rows
}
