import type { ChanceScopeName, CheckFamilies, CheckFamily, FamilyCheckState, FamilyCheck, StressBlock, TestResults, Variant } from '../contract'
import { hash, rng, round } from './random'

/*
 * The fixture side of `stress` (finance-backend B2.4, app/model_lab_stress.py) and
 * `check_families` (B2.5, app/model_lab_checks.py) on the variant detail. The checks are
 * judged with the backend's v1 thresholds and state rules from the fixture's own numbers.
 * `trials` plays a thesis whose ledger grew: the chance hurdle rises above the Sharpe's range.
 * The luck hurdle is judged on the larger of the thesis's and the same stocks and rule's trial
 * counts (founder decision 2026-12-07; the thesis on a tie), and its rows name that scope.
 * `family` plays a thesis whose stocks and rule other theses already ran (`FAMILY_EXTRA_TRIALS`
 * more on the family's ledger), so the family sets the bar.
 */

export type ChecksFixture = 'served' | 'trials' | 'family' | 'absent'

/** The `family` state: completed trials the same stocks and rule have from other theses. */
export const FAMILY_EXTRA_TRIALS = 60

/** Bundle v1 has no stress members: `stress` is null with `not_exported`. */
export function stressOf(results: TestResults, v: Variant): StressBlock {
  const r = rng(hash(`stress:${results.id}:${v.id}`))
  const base = v.excessPoints ?? 0
  const cost = (typeof v.values.cost === 'number' ? v.values.cost : 5) + (typeof v.values.slip === 'number' ? v.values.slip : 2)
  const drag = Math.abs(v.costDragPoints ?? 1.2)
  const scenario = (key: 'base' | 'costs_x2' | 'delay_1d', excess: number, k: number) => ({
    scenario: key,
    transactionCostBps: (typeof v.values.cost === 'number' ? v.values.cost : 5) * k,
    slippageBps: (typeof v.values.slip === 'number' ? v.values.slip : 2) * k,
    delayDays: key === 'delay_1d' ? 1 : 0,
    days: 251,
    firstDate: '2025-10-14',
    lastDate: '2026-10-14',
    netReturn: round((v.netReturn ?? 0) + (excess - base), 2),
    annualizedReturn: null,
    sharpe: null,
    maxDrawdown: null,
    costDragPoints: round(drag * k, 2),
    benchmarkReturn: v.netReturn !== null ? round(v.netReturn - base, 2) : null,
    excessPoints: round(excess, 2),
    reason: null,
  })
  const x2 = base - drag
  const late = base - 1.4 - r() * 2
  // The lead falls by `drag` per assumed cost; it reaches zero at base / drag × the cost.
  const breakEven = base > 0 ? (base / drag + 1) * cost : null
  const grid = cost * 6
  return {
    version: 1,
    scenarios: [scenario('base', base, 1), scenario('costs_x2', x2, 2), scenario('delay_1d', late, 1)],
    breakEven: breakEven === null
      ? { costBps: null, assumedCostBps: cost, gridMaxCostBps: grid, reason: 'excess_negative_at_zero_cost' }
      : breakEven > grid ? { costBps: null, assumedCostBps: cost, gridMaxCostBps: grid, reason: 'beyond_grid' } : { costBps: round(breakEven, 1), assumedCostBps: cost, gridMaxCostBps: grid, reason: null },
    subPeriods: [1, 2, 3].map((period) => ({
      period, firstDate: null, lastDate: null, days: 84, netReturn: null, benchmarkReturn: null,
      excessPoints: round(base / 3 + (r() - 0.45) * 4, 2), reason: null,
    })),
  }
}

function judge(value: number, interval: readonly [number, number] | null, hurdle: number, comparison: FamilyCheck['comparison']): FamilyCheckState {
  const passes = (x: number) => (comparison === 'gt' ? x > hurdle : comparison === 'lt' ? x < hurdle : x >= hurdle)
  if (!interval) return passes(value) ? 'holds' : 'does_not_hold'
  // Below a limit (`lt`), the far end of the interval is the high one.
  const [near, far] = comparison === 'lt' ? [interval[1], interval[0]] : [interval[0], interval[1]]
  if (passes(near)) return 'holds'
  if (!passes(far)) return 'does_not_hold'
  return 'unclear'
}

function check(id: FamilyCheck['id'], family: 'claim' | 'stress', at: Partial<FamilyCheck> & Pick<FamilyCheck, 'scale' | 'evidence'>): FamilyCheck {
  const threshold = at.threshold ?? 0
  const hurdle = at.hurdle ?? threshold
  const comparison = at.comparison ?? 'gt'
  const value = at.value ?? null
  const interval = at.interval90 ?? null
  const state = value === null ? 'not_evaluated' : judge(value, interval, hurdle, comparison)
  const plain = value === null ? state : judge(value, interval, threshold, comparison)
  const order = { holds: 0, unclear: 1, does_not_hold: 2, not_evaluated: 3 }
  return {
    id, family, state, value, interval90: interval, threshold, hurdle,
    hurdleSource: hurdle !== threshold ? 'best_of_n_by_chance' : 'threshold', comparison,
    scale: at.scale, basis: at.basis ?? (interval ? 'interval' : 'point'),
    sampleSize: at.sampleSize ?? null, trials: at.trials ?? null, evidence: at.evidence,
    reason: value === null ? at.reason ?? 'not_recorded' : interval || at.basis === 'range' ? null : 'no_interval',
    why: hurdle !== threshold && order[state] > order[plain] ? 'hurdle_rose_with_trials' : null,
  }
}

function family(name: 'claim' | 'stress', checks: FamilyCheck[], extra: Partial<CheckFamily> = {}): CheckFamily {
  const n = (s: FamilyCheckState) => checks.filter((c) => c.state === s).length
  return {
    family: name, judgedOn: 'test_periods', holdOutKept: false, checks,
    counts: { holds: n('holds'), doesNotHold: n('does_not_hold'), unclear: n('unclear'), notEvaluated: n('not_evaluated'), checks: checks.length },
    doesNotApply: [], notRequested: [], ...extra,
  }
}

export function checkFamiliesOf(results: TestResults, v: Variant, stress: StressBlock | null, scenario: ChecksFixture): CheckFamilies {
  const iv = v.intervals ?? null
  const line = results.chanceLine ?? null
  const thesisTrials = scenario === 'trials' ? 57 : line?.thesis.completedTrials ?? null
  // The family includes this thesis, so its count is never below the thesis's (the `trials` state raises the thesis's to 57).
  const familyTrials = line?.family.completedTrials == null ? null : Math.max(line.family.completedTrials, thesisTrials ?? 0)
  // The larger count sets the bar; the thesis on a tie or when the family's count is unknown.
  const scope: ChanceScopeName = familyTrials !== null && familyTrials > (thesisTrials ?? 0) ? 'family' : 'thesis'
  const chance = line?.[scope] ?? null
  const trials = scope === 'thesis' ? thesisTrials : familyTrials
  const luck = { hurdleScope: line ? scope : null, thesisTrials, familyTrials }
  const sharpe = iv?.sharpe ?? null
  // `trials`: the best of 57 by chance reaches into the Sharpe's range, so the plain threshold would hold.
  // A range wholly above 0 becomes unclear (the bar lands inside it); one that straddles 0 does not hold (the bar passes it).
  const iv90 = sharpe?.interval90 ?? null
  const best = scenario === 'trials' && iv90 ? round(iv90[0] > 0 ? (iv90[0] + iv90[1]) / 2 : iv90[1] + 0.1, 2) : chance?.expectedBestSharpe ?? null
  const claim = [
    check('excess_after_costs', 'claim', { value: iv?.excessPoints.point ?? null, interval90: iv?.excessPoints.interval90 ?? null, scale: 'points', evidence: 'intervals.excess_points', sampleSize: iv?.effectiveN.tradingDays ?? null, reason: 'intervals_not_served' }),
    { ...check('sharpe_above_chance', 'claim', { value: sharpe?.point ?? null, interval90: sharpe?.interval90 ?? null, hurdle: best !== null && best > 0 ? best : 0, scale: 'sharpe', evidence: 'intervals.sharpe', trials, reason: 'chance_line_not_served' }), ...luck },
    { ...check('deflated_sharpe', 'claim', { value: chance?.deflatedSharpeProbability ?? null, threshold: 0.95, comparison: 'gte', scale: 'probability', evidence: `chance_line.${scope}.deflated_sharpe_probability`, trials, reason: chance?.probabilityUnavailable ?? 'chance_line_not_served' }), ...luck },
  ]
  const row = (key: string) => stress?.scenarios.find((s) => s.scenario === key) ?? null
  const even = stress?.breakEven ?? null
  const thirds = stress ? stress.subPeriods.filter((p) => (p.excessPoints ?? 0) > 0).length : null
  const missing = 'not_exported'
  const stressChecks = [
    check('costs_x2', 'stress', { value: row('costs_x2')?.excessPoints ?? null, scale: 'points', evidence: 'stress.scenarios.costs_x2.excess_points', sampleSize: row('costs_x2')?.days ?? null, reason: missing }),
    check('one_day_late', 'stress', { value: row('delay_1d')?.excessPoints ?? null, scale: 'points', evidence: 'stress.scenarios.delay_1d.excess_points', sampleSize: row('delay_1d')?.days ?? null, reason: missing }),
    check('break_even_cost', 'stress', { value: even?.costBps != null ? round(even.costBps / even.assumedCostBps, 2) : null, threshold: 3, comparison: 'gte', scale: 'cost_multiple', evidence: 'stress.break_even', reason: even?.reason ?? missing }),
    check('each_sub_period', 'stress', { value: thirds, threshold: 3, comparison: 'gte', scale: 'periods', evidence: 'stress.sub_periods', sampleSize: 3, reason: missing }),
  ]
  return {
    version: 1,
    policy: { rigor: 'standard', source: 'admission', sha256: 'f'.repeat(64) },
    claim: family('claim', claim),
    stress: family('stress', stressChecks, { notRequested: ['other_seeds_agree'] }),
    placebo: null,
    unavailable: { placebo: 'not_built' },
  }
}
