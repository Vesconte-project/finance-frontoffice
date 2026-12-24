import type { CheckFamilies, CheckFamily, FamilyCheck, Plan, SetResults, TestResults, VariantDetail } from '../contract'
import { atLeast } from './capabilities'

/*
 * finance-backend `app/model_lab_plan_gate.py` at main 419741c (ENG-352, FV-37), as the fixtures
 * serve it: which plan is served which result block and which action. The Pro plan sees the
 * envelope, guards, ranges, robustness checks, set results and the compare difference; the luck
 * parts, the sealed hold-out numbers, keeping a variant, opening a hold-out and the models stay
 * on the internal plan. Free sees none of the gated blocks. A withheld part is null with
 * `internal_plan_required`, the word an older backend serves for every block (main names the
 * block's minimum plan; `tests/model-lab-plan-reasons.test.ts` reads those bodies).
 */

export type GatedBlock = 'envelope' | 'checks' | 'intervals' | 'robustness' | 'set_results' | 'compare_difference' | 'luck'
  | 'hold_out_results' | 'keep' | 'hold_out_open' | 'models'

/**
 * finance-backend `MINIMUM_PLAN`, every key of it. The fixtures apply the read blocks, keep, the
 * hold-out's opening and its sealed numbers; `models` is applied by the models routes' own unit.
 */
export const MINIMUM_PLAN: Readonly<Record<GatedBlock, Plan>> = {
  envelope: 'pro',
  checks: 'pro',
  intervals: 'pro',
  robustness: 'pro',
  set_results: 'pro',
  compare_difference: 'pro',
  luck: 'internal',
  hold_out_results: 'internal',
  keep: 'internal',
  hold_out_open: 'internal',
  models: 'internal',
}

/** The one plan reason of an older backend. */
export const PLAN_REASON = 'internal_plan_required'

export const allows = (plan: Plan, block: GatedBlock): boolean => atLeast(plan, MINIMUM_PLAN[block])

/** finance-backend `LUCK_CHECKS` and `is_luck_row`. */
const LUCK_CHECKS: readonly string[] = ['sharpe_above_chance', 'deflated_sharpe', 'other_seeds_agree']
const isLuckRow = (row: FamilyCheck): boolean => LUCK_CHECKS.includes(row.id) || row.hurdleSource === 'best_of_n_by_chance' || row.why === 'hurdle_rose_with_trials'

function counts(rows: readonly FamilyCheck[]): CheckFamily['counts'] {
  const n = (state: string) => rows.filter((r) => r.state === state).length
  return { holds: n('holds'), doesNotHold: n('does_not_hold'), unclear: n('unclear'), notEvaluated: n('not_evaluated'), checks: rows.length }
}

/** finance-backend `withhold_luck_checks`: the luck rows withheld and named, the counts over what is served. */
export function withholdLuckChecks(families: CheckFamilies): CheckFamilies {
  const unavailable: Record<string, string> = { ...families.unavailable }
  const family = (f: CheckFamily): CheckFamily => {
    const kept = f.checks.filter((row) => !isLuckRow(row))
    const withheld = [...f.checks.filter(isLuckRow).map((row) => row.id), ...f.doesNotApply.filter((row) => LUCK_CHECKS.includes(row.id)).map((row) => row.id), ...f.notRequested.filter((key) => LUCK_CHECKS.includes(key))]
    for (const key of withheld) unavailable[`${f.family}.${key.replace(/_([a-z0-9])/g, (_, c: string) => c.toUpperCase())}`] = PLAN_REASON
    return { ...f, checks: kept, counts: counts(kept), doesNotApply: f.doesNotApply.filter((row) => !LUCK_CHECKS.includes(row.id)), notRequested: f.notRequested.filter((key) => !LUCK_CHECKS.includes(key)) }
  }
  return { ...families, claim: family(families.claim), stress: family(families.stress), unavailable }
}

/** finance-backend `withhold_luck_set_fields`. */
function withholdLuckSetFields(set: SetResults): SetResults {
  return { ...set, pickedForward: null, overfitProbability: null, jointBar: null, unavailable: { ...set.unavailable, pickedForward: PLAN_REASON, overfitProbability: PLAN_REASON, jointBar: PLAN_REASON } }
}

/** A completed run's results as main serves them to `plan` (`model_lab_api.py`, the results read). */
export function gateResults(results: TestResults, plan: Plan): TestResults {
  if (results.status !== 'completed') return results
  if (!allows(plan, 'envelope')) {
    return {
      ...results,
      envelope: null,
      chanceLine: null,
      ...(results.setResults !== undefined ? { setResults: null } : {}),
      unavailable: { ...results.unavailable, envelope: PLAN_REASON, chanceLine: PLAN_REASON, setResults: PLAN_REASON },
      variants: results.variants.map((v) => ({ ...v, envelope: null, checks: null, intervals: null, unavailable: { ...v.unavailable, envelope: PLAN_REASON, checks: PLAN_REASON, intervals: PLAN_REASON } })),
    }
  }
  const luck = allows(plan, 'luck')
  const set = results.setResults ? (luck ? results.setResults : withholdLuckSetFields(results.setResults)) : results.setResults
  return {
    ...results,
    ...(luck ? {} : { chanceLine: null }),
    ...(set !== undefined ? { setResults: set } : {}),
    unavailable: luck ? results.unavailable : { ...results.unavailable, chanceLine: PLAN_REASON },
  }
}

/**
 * One variant's detail as main serves it to `plan`: no ranges, checks or leakage audit below Pro
 * (`leakage_audit` null with the plan reason), no luck rows and no `prediction.luck` below internal.
 */
export function gateDetail(detail: VariantDetail, plan: Plan): VariantDetail {
  if (!allows(plan, 'robustness')) {
    return { ...detail, checkFamilies: null, leakageAudit: null, unavailable: { ...detail.unavailable, checkFamilies: PLAN_REASON, leakageAudit: PLAN_REASON, 'prediction.luck': PLAN_REASON } }
  }
  if (allows(plan, 'luck')) return detail
  const unavailable = { ...detail.unavailable, 'prediction.luck': PLAN_REASON }
  return { ...detail, ...(detail.checkFamilies ? { checkFamilies: withholdLuckChecks(detail.checkFamilies) } : {}), unavailable }
}
