import type { CheckPolicy, GuardId, PolicyCheckId, Quote, Rigor } from './contract'
import { GUARD_WORDS } from './guards'

/*
 * The composer's "Checks" section (docs/features/model-lab-checks.md §4):
 * guards always on, claim checks always judged, stress checks chosen by `rigor`.
 * The criteria are the quote's `check_policy` (finance-backend B2.5, #163,
 * `app/model_lab_checks.py`), fixed at quote time and kept at admission. Each level's
 * column reads that level's own quote; thresholds print as the policy sends them,
 * with their scale. Nothing here is a verdict.
 */

export const RIGORS = ['quick', 'standard', 'thorough'] as const satisfies readonly Rigor[]

/**
 * The policy a level runs when no quote of it is on screen (Free, no stocks yet, a
 * level still pricing or failed): a declared copy of finance-backend policy v2
 * (`CLAIM_CHECKS`, `RIGOR_STRESS`, `THRESHOLDS_V2`). A served policy always wins over
 * it. `tests/fixtures/check-policy-v2.json` holds the backend's lists and a test
 * compares this copy with them.
 */
export const POLICY_FALLBACK: Readonly<{
  version: 2
  claimChecks: readonly PolicyCheckId[]
  stress: Readonly<Record<Rigor, readonly PolicyCheckId[]>>
  thresholds: Readonly<Record<PolicyCheckId, number>>
}> = {
  version: 2,
  claimChecks: ['excess_after_costs', 'sharpe_above_chance', 'deflated_sharpe', 'skill_above_base_rate', 'calibrated'],
  stress: {
    quick: [],
    standard: ['costs_x2', 'one_day_late', 'break_even_cost', 'each_sub_period', 'skill_positive_per_fold'],
    thorough: ['costs_x2', 'one_day_late', 'break_even_cost', 'each_sub_period', 'other_seeds_agree', 'skill_positive_per_fold'],
  },
  thresholds: {
    excess_after_costs: 0,
    sharpe_above_chance: 0,
    deflated_sharpe: 0.95,
    skill_above_base_rate: 0,
    calibrated: 0.05,
    costs_x2: 0,
    one_day_late: 0,
    break_even_cost: 3,
    each_sub_period: 3,
    other_seeds_agree: 0.5,
    skill_positive_per_fold: 0.75,
  },
}

export const RIGOR_WORDS: Readonly<Record<Rigor, { label: string }>> = {
  quick: { label: 'Quick' },
  standard: { label: 'Standard' },
  thorough: { label: 'Thorough' },
}

type Words = Readonly<{ question: string; comparison: 'gt' | 'gte' | 'lt'; scale: string; note?: string }>

/** The plain question, how the threshold compares, and its scale (the backend's `_SCALES`). */
export const CHECK_WORDS: Readonly<Record<PolicyCheckId, Words>> = {
  excess_after_costs: { question: 'Ahead of the benchmark after costs', comparison: 'gt', scale: 'points' },
  sharpe_above_chance: { question: 'Sharpe above chance', comparison: 'gt', scale: 'Sharpe', note: 'and above what the best of all trials reaches by chance' },
  deflated_sharpe: { question: 'Deflated Sharpe', comparison: 'gte', scale: 'probability' },
  skill_above_base_rate: { question: 'Better than the base rate', comparison: 'gt', scale: 'skill score', note: 'and above what the best of all trials reaches by chance' },
  calibrated: { question: 'Calibrated', comparison: 'lt', scale: 'probability gap' },
  costs_x2: { question: 'Costs ×2', comparison: 'gt', scale: 'points' },
  one_day_late: { question: 'One day late', comparison: 'gt', scale: 'points' },
  break_even_cost: { question: 'Break-even cost', comparison: 'gte', scale: '× the assumed cost' },
  each_sub_period: { question: 'Each third ahead', comparison: 'gte', scale: 'of 3 thirds' },
  other_seeds_agree: { question: 'Other seeds agree', comparison: 'gt', scale: 'ROC AUC, every seed', note: 'forest and SVM only' },
  skill_positive_per_fold: { question: 'Positive in each test step', comparison: 'gte', scale: 'share of folds' },
}

/** True when the site has words for a served check id (own keys only: never `constructor`). */
export const isPolicyCheck = (id: string): id is PolicyCheckId => Object.hasOwn(CHECK_WORDS, id)

/** Guards v1 (B1.5): always on, never priced, never optional. */
export const GUARD_IDS: readonly GuardId[] = [
  'inputs_known_before_use',
  'traded_after_signal',
  'costs_charged',
  'benchmark_priced_every_day',
  'period_used_vs_asked',
  'snapshot_by_content_hash',
]
export const guardQuestion = (id: GuardId) => GUARD_WORDS[id].question

/**
 * Placebo checks (B4.1): on in the backend (`PLACEBO_SUITE_ENABLED`), run on a thorough
 * test of one variant; the quote warns on any other draft (K increment 0).
 */
export const PLACEBO_OFFERED = true

/**
 * Hold-out (B3.1, B3.2): the draft field `holdout: {months}`, on in the backend
 * (`HOLDOUT_ENABLED`, K increment 0). The section offers the months and the quote
 * prices the sealed pass on its `holdout` line.
 */
export const HOLDOUT_OFFERED = true
export const HOLDOUT_MONTHS = [12, 24, 36] as const
/** Years of history a run with a hold-out uses by default (`HOLDOUT_DEFAULT_HISTORY`). */
export const HOLDOUT_HISTORY_YEARS = 6

const snake = (key: string) => key.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`)
const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const finite = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
const isRigor = (v: unknown): v is Rigor => v === 'quick' || v === 'standard' || v === 'thorough'

/**
 * The quote's `check_policy`, read tolerantly: the price never fails because of it.
 * Unknown versions, a missing hash or a malformed list give null (the section then
 * reads the declared fallback). Every served check id is kept, unknown ones included,
 * so a check the backend runs is never hidden; repeats and non-strings are dropped.
 * Thresholds are kept for ids with words only. Keys reach here camelized, so
 * threshold keys go back to the policy's own ids.
 */
export function parseCheckPolicy(raw: unknown): CheckPolicy | null {
  if (!isRecord(raw) || (raw.version !== 1 && raw.version !== 2) || !isRigor(raw.rigor)) return null
  if (typeof raw.sha256 !== 'string' || !/^[0-9a-f]{64}$/.test(raw.sha256)) return null
  if (!Array.isArray(raw.claimChecks) || !Array.isArray(raw.stressChecks) || !isRecord(raw.thresholds)) return null
  const thresholds: Partial<Record<PolicyCheckId, number>> = {}
  for (const [key, value] of Object.entries(raw.thresholds)) {
    const id = snake(key)
    if (isPolicyCheck(id) && finite(value)) thresholds[id] = value
  }
  return {
    version: raw.version,
    rigor: raw.rigor,
    claimChecks: ids(raw.claimChecks),
    stressChecks: ids(raw.stressChecks),
    thresholds,
    seedMetric: typeof raw.seedMetric === 'string' ? raw.seedMetric : null,
    seedMinimum: finite(raw.seedMinimum) ? raw.seedMinimum : null,
    sha256: raw.sha256,
  }
}

const ids = (list: readonly unknown[]): string[] => [...new Set(list.filter((id): id is string => typeof id === 'string' && id.length > 0))]

const n = (x: number) => x.toLocaleString('en-US', { maximumFractionDigits: 3 })

/** "> 0 points", "≥ 0.95 probability", "< 0.05 probability gap", "3 of 3 thirds", then its note; null without a threshold. */
export function thresholdText(id: string, policy: CheckPolicy | null): string | null {
  if (!isPolicyCheck(id)) return null
  const value = policy ? policy.thresholds[id] : POLICY_FALLBACK.thresholds[id]
  if (value === undefined) return null
  const words = CHECK_WORDS[id]
  const bar = id === 'each_sub_period' ? `${n(value)} ${words.scale}` : `${COMPARISON[words.comparison]} ${n(value)} ${words.scale}`
  // A note says when the bar is higher than the number alone (the luck hurdle) or who it applies to.
  return words.note ? `${bar}, ${words.note}` : bar
}

const COMPARISON = { gt: '>', gte: '≥', lt: '<' } as const

/** Each level's served policy: the one its own quote carries, or null (not priced, failed, none served). */
export type LevelPolicies = Readonly<Record<Rigor, CheckPolicy | null>>

/** A level's policy as served, never another level's: a quote that prices another level gives null. */
export function levelPolicy(rigor: Rigor, quote: Quote | null | 'failed' | undefined): CheckPolicy | null {
  if (!quote || quote === 'failed') return null
  const policy = parseCheckPolicy(quote.checkPolicy)
  return policy && policy.rigor === rigor ? policy : null
}

/** The stress checks a level runs: its own served list, else the declared fallback. */
export function stressFor(rigor: Rigor, policies: LevelPolicies): readonly string[] {
  return policies[rigor]?.stressChecks ?? POLICY_FALLBACK.stress[rigor]
}

/** The claim checks every level judges: the first served list (chosen level first), else the fallback. */
export function claimsFor(rigor: Rigor, policies: LevelPolicies): readonly string[] {
  return (policies[rigor] ?? RIGORS.map((level) => policies[level]).find((p) => p !== null))?.claimChecks ?? POLICY_FALLBACK.claimChecks
}

/** The quote's `checks` line (backend #160): what the checks cost at that level. */
export function checksLine(quote: Quote | null) {
  return quote?.lines.find((line) => line.key === 'checks') ?? null
}

/** The quote's `holdout` line, present when a hold-out was asked for. */
export function holdoutLine(quote: Quote | null) {
  return quote?.lines.find((line) => line.key === 'holdout') ?? null
}

/** "Criteria v1 · 3f2a9c1e": the version and the start of the hash admission keeps. */
export function policyStamp(policy: CheckPolicy): string {
  return `Criteria v${policy.version} · ${policy.sha256.slice(0, 8)}`
}
