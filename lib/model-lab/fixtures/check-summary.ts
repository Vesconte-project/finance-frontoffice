import type { CheckFamilies, CheckFamily, GuardCheck, Plan } from '../contract'
import { readCheckSummary, type CheckSummaryRead } from '../check-summary'
import { allows, PLAN_REASON, withholdLuckChecks } from './plan-gate'

/*
 * finance-backend `check_summary()` (`app/model_lab_detail.py`, behind `CHECK_SUMMARY_ENABLED`),
 * as the fixtures serve it: one group per served family in the order claim, stress, guard (and
 * placebo once policy v3 serves it), each counted on its own from the rows the plan is served,
 * `withheld` the judged luck rows the plan removes, and the keep rule's `guards_*`. Below Pro it
 * is null with the plan reason. The fixture writes the served JSON (camelized at the edge, as the
 * detail read does) and reads it back through the page's own reader, so a fixture cannot hand
 * the page a shape the backend does not serve. Fixtures may invent values; the page never does.
 */

/**
 * `served`; `absent` (the flag off, an older backend); `malformed` (a block that does not fit: the page fails closed);
 * `expired` / `not-built` (null with that reason); `no-guards` (an old run without guard records: a guard group of 0
 * checks, `guards_hold: false`, `guards_reason: guards_incomplete`, nothing named).
 */
export type SummaryFixture = 'served' | 'absent' | 'malformed' | 'expired' | 'not-built' | 'no-guards'
export const SUMMARY_FIXTURES: readonly SummaryFixture[] = ['served', 'absent', 'malformed', 'expired', 'not-built', 'no-guards']

const STATES = ['does_not_hold', 'unclear', 'not_evaluated', 'holds'] as const
type Counts = Readonly<{ holds: number; doesNotHold: number; unclear: number; notEvaluated: number; checks: number }>
const worst = (c: Counts) => STATES.find((s) => ({ does_not_hold: c.doesNotHold, unclear: c.unclear, not_evaluated: c.notEvaluated, holds: c.holds })[s] > 0) ?? null

function group(f: CheckFamily, withheld: number) {
  const n = (st: string) => f.checks.filter((c) => c.state === st).length
  const counts = { holds: n('holds'), doesNotHold: n('does_not_hold'), unclear: n('unclear'), notEvaluated: n('not_evaluated'), checks: f.checks.length }
  return { family: f.family, counts, worst: worst(counts), doesNotApply: f.doesNotApply.length, notRequested: f.notRequested.length, withheld }
}

function guardGroup(guards: readonly GuardCheck[]) {
  const n = (st: string) => guards.filter((g) => g.state === st).length
  const counts = { holds: n('holds'), doesNotHold: n('does_not_hold'), unclear: 0, notEvaluated: n('not_evaluated'), checks: guards.length - n('not_applicable') }
  return { family: 'guard', counts, worst: worst(counts), doesNotApply: n('not_applicable'), notRequested: 0, withheld: 0 }
}

/** The served JSON, camelized: null below Pro or with a fixture reason, a block otherwise. */
export function servedCheckSummary(families: CheckFamilies | null, guards: readonly GuardCheck[] | null, plan: Plan, fixture: SummaryFixture, pickedAfterResults: boolean | null): Readonly<{ value: unknown; reason: string | null }> {
  if (fixture === 'expired') return { value: null, reason: 'results_expired' }
  if (fixture === 'not-built') return { value: null, reason: 'not_built' }
  if (!allows(plan, 'robustness')) return { value: null, reason: PLAN_REASON }
  const all = fixture === 'no-guards' ? [] : guards ?? []
  const shown = families && !allows(plan, 'luck') ? withholdLuckChecks(families) : families
  const unavailable: Record<string, string> = {}
  const groups: unknown[] = []
  if (families && shown) {
    groups.push(group(shown.claim, families.claim.checks.length - shown.claim.checks.length))
    groups.push(group(shown.stress, families.stress.checks.length - shown.stress.checks.length))
  } else {
    unavailable.claim = 'rigor_not_recorded'
    unavailable.stress = 'rigor_not_recorded'
  }
  groups.push(guardGroup(all))
  if (shown?.placebo?.checks.length) groups.push(group(shown.placebo, 0))
  else unavailable.placebo = 'not_built'
  const blocking = all.filter((g) => g.state === 'does_not_hold' || g.state === 'not_evaluated').map((g) => ({ id: g.id, state: g.state, reason: g.reason ?? null }))
  const guardsReason = !all.length ? 'guards_incomplete' : blocking.some((g) => g.state === 'does_not_hold') ? 'guard_does_not_hold' : blocking.length ? 'guard_not_evaluated' : null
  const value = {
    version: 1,
    policy: families ? { version: 2, rigor: families.policy.rigor, source: families.policy.source, sha256: families.policy.sha256 } : null,
    judgedOn: 'test_periods',
    holdOutKept: families ? families.claim.holdOutKept : null,
    pickedAfterResults: pickedAfterResults ?? false,
    groups,
    guardsHold: guardsReason === null,
    guardsReason,
    guardsBlocking: blocking,
    unavailable,
  }
  // A block that does not fit: its claim counts no longer add up to its checks.
  if (fixture === 'malformed') return { value: { ...value, groups: groups.map((g, i) => (i === 0 ? { ...(g as object), counts: { holds: 9, doesNotHold: 0, unclear: 0, notEvaluated: 0, checks: 2 } } : g)) }, reason: null }
  return { value, reason: null }
}

/** The fixture's summary as the page reads it. */
export function checkSummaryOf(families: CheckFamilies | null, guards: readonly GuardCheck[] | null, plan: Plan, fixture: SummaryFixture, pickedAfterResults: boolean | null): CheckSummaryRead {
  if (fixture === 'absent') return { kind: 'absent' }
  const served = servedCheckSummary(families, guards, plan, fixture, pickedAfterResults)
  return readCheckSummary(served.value, served.reason, true)
}
