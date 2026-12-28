import type { ExecutionMode, GuardCheck, GuardChecks, HoldOutDays, HoldOutResults, TestResults, VariantDetail } from '../contract'

/*
 * Which days the numbers of a run count, as finance-backend serves it (ENG-1723): `days` of the hold-out,
 * the period check's evidence and definition, and `dated_by` of the variant detail, camelized.
 */

/**
 * - `absent`: an older backend. It serves none of it, and the worker's own counts stay among the hold-out's metrics.
 * - `new`: a run by the rule of today, with one test period that gave no prediction.
 * - `old`: a run made before it, whose own rule left days out of each test. It used all the others, so its check holds.
 * - `old-short`: the same, and one test period gave no prediction.
 * - `unrecorded`: a run made before it that did not record which days, with a period check of the earlier definition.
 */
export type DaysFixture = 'absent' | 'new' | 'old' | 'old-short' | 'unrecorded'

/** The scenario of a page: every run of one kind, or `mixed`, a single run made before the rule of today and sets made by it. */
export type DaysScenario = DaysFixture | 'mixed'
export const runDays = (scenario: DaysScenario, variants: number): DaysFixture => (scenario === 'mixed' ? (variants > 1 ? 'new' : 'old') : scenario)

const HOLD_OUT: Readonly<Record<Exclude<DaysFixture, 'absent'>, HoldOutDays>> = {
  new: { version: 2, sessions: 250, counted: 243, countedWithoutPrediction: 21, afterLastPeriod: 7, noPrediction: 0 },
  old: { version: 1, sessions: 250, counted: 216, countedWithoutPrediction: null, afterLastPeriod: 9, noPrediction: 25 },
  'old-short': { version: 1, sessions: 250, counted: 179, countedWithoutPrediction: null, afterLastPeriod: 9, noPrediction: 62 },
  unrecorded: { version: 1, sessions: null, counted: 190, countedWithoutPrediction: null, afterLastPeriod: null, noPrediction: null },
}

/** The sealed numbers with the days they count. */
export function sealedDays<Sealed extends Pick<HoldOutResults, 'metrics'>>(results: Sealed | null, days: DaysFixture): Sealed | null {
  if (!results) return results
  if (days === 'absent') return { ...results, metrics: { ...results.metrics, holdoutSessions: 251, sessionsWithoutFold: 9, countedWithoutPrediction: 21 } }
  return { ...results, tradingDays: HOLD_OUT[days].counted, days: HOLD_OUT[days] }
}

/** Beside the days a run used: those its own rule left out of its tests, and those it was asked for and lacks. */
const PERIOD_CHECK: Readonly<Record<Exclude<DaysFixture, 'absent'>, Readonly<{ leftOut: number; missing: number; definitionVersion: number }>>> = {
  new: { leftOut: 0, missing: 43, definitionVersion: 4 },
  old: { leftOut: 45, missing: 0, definitionVersion: 4 },
  'old-short': { leftOut: 45, missing: 38, definitionVersion: 4 },
  unrecorded: { leftOut: 0, missing: 45, definitionVersion: 3 },
}

/** The period check as finance-backend serves it: the days used, of those the run's rule asks for, of all in its tests. */
function periodCheck(g: GuardCheck, used: number, { leftOut, missing, definitionVersion }: (typeof PERIOD_CHECK)['new']): GuardCheck {
  const threshold = used + missing
  return {
    ...g, state: missing ? 'does_not_hold' : 'holds', value: used, threshold, comparison: 'eq', scale: 'sessions', sampleSize: threshold + leftOut,
    evidence: leftOut ? 'tests_left_days_out' : 'requested_oos_sessions', reason: null, definitionVersion,
  }
}
const withPeriodCheck = (checks: GuardChecks, used: number, of: (typeof PERIOD_CHECK)['new']): GuardChecks => ({ ...checks, guards: checks.guards.map((g) => (g.id === 'period_used_vs_asked' ? periodCheck(g, used, of) : g)) })

/** Every variant's period check, by the days its kind of run used and left out; the run's own days are the ones it used. */
export function withPeriodDays(results: TestResults, scenario: DaysScenario): TestResults {
  const days = runDays(scenario, results.variants.length)
  if (days === 'absent' || results.status !== 'completed') return results
  return {
    ...results,
    variants: results.variants.map((v) => {
      const used = v.envelope?.effectivePeriod.tradingDays
      return v.checks && used ? { ...v, checks: withPeriodCheck(v.checks, used, PERIOD_CHECK[days]) } : v
    }),
  }
}

/** The guards a model was kept with: no day asked for was missing, or the run could not have been kept. */
export function keptPeriodDays(checks: GuardChecks, days: DaysFixture): GuardChecks {
  const used = checks.guards.find((g) => g.id === 'period_used_vs_asked')?.value
  return used && days !== 'absent' ? withPeriodCheck(checks, used, { ...PERIOD_CHECK[days], missing: 0 }) : checks
}

/**
 * The days a detail serves for its days of signal, as finance-backend's `served_dates`: the day each return ends in a run
 * that recorded it, one session after the signal (`signal_close`) or two, and the signals themselves in every other run.
 */
export function servedDates(signals: readonly string[], days: DaysFixture, exec: ExecutionMode | null): readonly string[] {
  if (days !== 'new') return signals
  const later = exec === 'signal_close' ? 1 : 2
  const after = (sessions: number) => new Date(Date.parse(signals[signals.length - 1]) + sessions * 86_400_000).toISOString().slice(0, 10)
  return signals.map((_, i) => signals[i + later] ?? after(i + later - signals.length + 1))
}

/** What puts a return in a month or a year of a variant detail. */
export const datedBy = (days: DaysFixture): Pick<VariantDetail, 'datedBy'> => (days === 'absent' ? {} : { datedBy: days === 'new' ? 'return_end' : 'signal_day' })
