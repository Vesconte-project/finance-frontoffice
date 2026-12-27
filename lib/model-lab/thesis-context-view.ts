import { formatDay } from '../format-date'
import { reasonText, reasonWord } from './results'
import { percent, runMissing } from './runs-view'
import { LINE_NOT_SERVED, type ThesisContext } from './theses'

/*
 * The composer Review's run context (round-3 Composer7, `composer-review.run-context`), read from
 * `GET /theses/{id}` `context` (ENG-367): "This thesis has tried 17 variants" and "Lands in this
 * thesis as run 5. Last run, Dec 4: +35.7% vs benchmark +24.0%". Every value is served; none is derived.
 * A part the backend does not send yet is `being-built`; a null with its reason is `missing`
 * (the plan's reason reads "Locked · plan", as other plan-locked Lab cells).
 */

export type ContextPart<T> =
  | Readonly<{ kind: 'value'; value: T }>
  | Readonly<{ kind: 'missing'; word: string; detail: string }>
  | Readonly<{ kind: 'being-built' }>

const part = <T>(value: T | null, reason: string | undefined, missing?: (reason: string) => Readonly<{ word: string; detail: string }>): ContextPart<T> => {
  if (value !== null) return { kind: 'value', value }
  if (!reason || reason === LINE_NOT_SERVED) return { kind: 'being-built' }
  return { kind: 'missing', ...(missing ? missing(reason) : { word: reasonWord(reason), detail: reasonText(reason) }) }
}

export type RunContextView = Readonly<{
  /**
   * `variants_tried.counted_trials`: this thesis's count. The luck checks are judged on the larger
   * of it and the same stocks and rule's count (founder decision 2026-12-07), so it is not always theirs.
   */
  tried: ContextPart<number>
  nextRun: ContextPart<number>
  /** The last run's day, or `none` when the thesis has no run yet (`no_runs`). */
  lastRun: ContextPart<string> | Readonly<{ kind: 'none' }>
  /**
   * "+35.7% vs benchmark +24.0%": the last run's served return after costs and its benchmark's.
   * Neither the context nor the run's `numbers` serve that run's benchmark symbol, so it is not
   * named; never the composer's current choice, which may differ from the run's.
   */
  lastResult: ContextPart<string>
}>

/** The words a missing run number takes, as on Runs: "Per variant" for a set, and why a failed run failed. */
const runReason = (failureCode: string | null | undefined) => (reason: string) => {
  const r = runMissing({ status: failureCode === undefined ? 'completed' : 'failed', failureCode }, reason)
  return { word: r.word, detail: r.detail ?? reasonText(reason) }
}

export function runContextView(context: ThesisContext): RunContextView {
  const u = context.unavailable
  const lastRun = context.lastRun === null && u.lastRun === 'no_runs' ? ({ kind: 'none' } as const) : part(context.lastRun ? formatDay(context.lastRun.at) : null, u.lastRun)
  const n = context.lastRunNumbers
  let lastResult: ContextPart<string>
  if (!n) lastResult = part<string>(null, u.lastRunNumbers)
  else if (n.returnAfterCosts === null) lastResult = part<string>(null, n.unavailable.returnAfterCosts, runReason(context.lastRun?.failureCode))
  else lastResult = { kind: 'value', value: `${percent(n.returnAfterCosts)}${n.benchmarkReturn === null ? '' : ` vs benchmark ${percent(n.benchmarkReturn)}`}` }
  return {
    tried: part(context.variantsTried?.countedTrials ?? null, u.variantsTried),
    nextRun: part(context.nextRunNumber, u.nextRunNumber),
    lastRun,
    lastResult,
  }
}
