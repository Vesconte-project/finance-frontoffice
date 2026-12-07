import type { ChanceScopeName, CheckFamilies, CheckFamily, CheckScale, FamilyCheckState, FamilyCheck, FamilyCheckId, FamilyCounts } from './contract'

/*
 * Claim and stress checks (finance-backend B2.5, `check_families` on the variant detail;
 * docs/features/model-lab-checks.md). Words, numbers on their scale, and the one-line why. The same
 * figures at every depth; no verdict words beyond the four states.
 */

export const CHECK_STATE_WORD: Readonly<Record<FamilyCheckState, string>> = {
  holds: 'Holds',
  unclear: 'Unclear',
  does_not_hold: 'Does not hold',
  not_evaluated: 'Not evaluated',
}

/** The plain question, and the block whose chart proves it. */
export const FAMILY_CHECK_WORDS: Readonly<Record<FamilyCheckId, Readonly<{ question: string; block: 'outcome' | 'sure' | 'trade' }>>> = {
  excess_after_costs: { question: 'Ahead of the benchmark after costs', block: 'outcome' },
  sharpe_above_chance: { question: 'Sharpe above the best by chance', block: 'sure' },
  deflated_sharpe: { question: 'Sharpe survives the number of trials', block: 'sure' },
  costs_x2: { question: 'Still ahead at costs ×2', block: 'trade' },
  one_day_late: { question: 'Still ahead one day late', block: 'trade' },
  break_even_cost: { question: 'Break-even cost well above the one assumed', block: 'trade' },
  each_sub_period: { question: 'Ahead in each third of the period', block: 'trade' },
  other_seeds_agree: { question: 'Other seeds agree', block: 'trade' },
  // B2.12 (ENG-346): prediction checks, judged on the out-of-fold predictions. Words wait for the UI pass.
  skill_above_base_rate: { question: 'Skill above the base rate', block: 'sure' },
  calibrated: { question: 'Calibrated', block: 'sure' },
  skill_positive_per_fold: { question: 'Skill positive per fold', block: 'sure' },
}

/** R5 D6: a variant picked after the set's results; its claims hold only on the hold-out. */
export const PICKED_AFTER_RESULTS = 'Picked after results'
export const PICKED_AFTER_RESULTS_LINE = 'Picked after results: can hold only on the hold-out.'

export const checkAnchor = (id: string) => `check-${id}`

const signedFixed = (x: number, digits: number) => `${x > 0 ? '+' : x < 0 ? '−' : ''}${Math.abs(x).toFixed(digits)}`

/** A number on its check's scale, with its unit. */
export function onScale(x: number, scale: CheckScale): string {
  switch (scale) {
    case 'points': return `${signedFixed(x, 1)} pts`
    case 'sharpe': return x.toFixed(2)
    case 'probability': return x.toFixed(2)
    case 'cost_multiple': return `${x.toFixed(1)}×`
    case 'periods': return `${Math.round(x)} of 3`
    case 'roc_auc': return x.toFixed(3)
    case 'skill_score': return `${signedFixed(x * 100, 1)}%`
    case 'probability_gap': return `${(x * 100).toFixed(1)} pts`
    case 'share_of_folds': return `${Math.round(x * 100)}%`
  }
}

/** "needs above 0 pts", "needs 95% or more". The hurdle is what the state was judged against. */
export function hurdleText(c: FamilyCheck): string {
  const at = c.scale === 'periods' ? `${Math.round(c.hurdle)}` : onScale(c.hurdle, c.scale).replace(/^\+/, '')
  if (c.scale === 'periods') return `needs ${at} of 3`
  if (c.comparison === 'lt') return `needs below ${at}`
  return c.comparison === 'gt' ? `needs above ${at}` : `needs ${at} or more`
}

/** The value as the row reads it: the point, and the 90% range or the seeds' range when there is one. */
export function valueText(c: FamilyCheck): string | null {
  if (c.value === null) return null
  const point = onScale(c.value, c.scale)
  if (!c.interval90) return point
  const [lo, hi] = c.interval90
  return `${point} (${onScale(lo, c.scale)} to ${onScale(hi, c.scale)})`
}

/** One short line of why: the hurdle that rose with trials, a point without a range, or what is missing. */
export function whyLine(c: FamilyCheck, reason: (code: string) => string): string | null {
  if (c.why === 'picked_after_results') return PICKED_AFTER_RESULTS_LINE
  if (c.why === 'hurdle_rose_with_trials') {
    // Founder decision 2026-12-07: when the same stocks and rule set the bar, the line says whose trials.
    const whose = c.hurdleScope === 'family' ? ' on the same stocks and rule' : ''
    return `The bar rose from ${onScale(c.threshold, c.scale)} to ${onScale(c.hurdle, c.scale)}${c.trials !== null ? ` with ${c.trials} trials` : ' with the trials'}${whose}.`
  }
  if (c.state === 'not_evaluated') return c.reason ? reason(c.reason) : null
  // A point value draws no whisker; the track says it without a line of words.
  if (c.reason === 'no_interval') return null
  if (c.reason) return reason(c.reason)
  return null
}

/** "1 of 3 · 2 unclear · 1 not evaluated": inside one family only, never a total across families. */
export function familyCount(n: FamilyCounts): string {
  const parts = [`${n.holds} of ${n.checks}`]
  if (n.unclear) parts.push(`${n.unclear} unclear`)
  if (n.notEvaluated) parts.push(`${n.notEvaluated} not evaluated`)
  return parts.join(' · ')
}

/** The checks of one family whose chart is in this block. */
export function checksIn(family: CheckFamily | null | undefined, block: 'outcome' | 'sure' | 'trade'): readonly FamilyCheck[] {
  return family ? family.checks.filter((c) => FAMILY_CHECK_WORDS[c.id].block === block) : []
}

/** Both families' checks for a block, claim first. */
export function familyChecksIn(families: CheckFamilies | null | undefined, block: 'outcome' | 'sure' | 'trade'): readonly FamilyCheck[] {
  return families ? [...checksIn(families.claim, block), ...checksIn(families.stress, block)] : []
}

/** The checks whose hurdle is the chance line's best of N (founder decision 2026-12-07). */
export const CHANCE_HURDLE_CHECKS: readonly FamilyCheckId[] = ['sharpe_above_chance', 'deflated_sharpe', 'skill_above_base_rate']

/** The luck rows that name a scope (an older backend names none). */
const scopedRows = (families: CheckFamilies | null | undefined): readonly FamilyCheck[] =>
  (families ? [...families.claim.checks, ...families.stress.checks] : [])
    .filter((c) => CHANCE_HURDLE_CHECKS.includes(c.id) && (c.hurdleScope === 'thesis' || c.hurdleScope === 'family'))

/** The chance scope the luck rows say set the bar; null when none serves one, or when they disagree. */
export function servedHurdleScope(families: CheckFamilies | null | undefined): ChanceScopeName | null {
  const scopes = new Set(scopedRows(families).map((c) => c.hurdleScope as ChanceScopeName))
  return scopes.size === 1 ? [...scopes][0] : null
}

/**
 * The scope to mark "Sets the bar": the served one, only when the two counts differ or one is
 * unknown. On a tie (or with the fields absent) nothing is marked, as before the decision.
 */
export function markedHurdleScope(families: CheckFamilies | null | undefined): ChanceScopeName | null {
  const scope = servedHurdleScope(families)
  if (scope === null) return null
  return scopedRows(families).some((c) => (c.thesisTrials ?? null) !== (c.familyTrials ?? null)) ? scope : null
}

/** Which chance scope set the bar for this variant: the served one, else the thesis (as before the decision). */
export function hurdleScopeOf(families: CheckFamilies | null | undefined): ChanceScopeName {
  return servedHurdleScope(families) ?? 'thesis'
}
