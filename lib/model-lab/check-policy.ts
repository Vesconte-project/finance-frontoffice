import type { CheckPolicy, ClaimCheckId, GuardId, PolicyCheckId, Quote, Rigor, StressCheckId } from './contract'
import { GUARD_WORDS } from './guards'

/*
 * The composer's "Checks" section (plan F2.3; docs/model-lab/ia-and-checks.md §3):
 * guards always on, claim checks always judged, stress checks chosen by `rigor`.
 * The criteria are the quote's `check_policy` (finance-backend B2.5, #163,
 * `app/model_lab_checks.py`), fixed at quote time and kept at admission. Thresholds
 * print as the policy sends them, with their scale; nothing here is a verdict.
 */

export const RIGORS = ['quick', 'standard', 'thorough'] as const satisfies readonly Rigor[]

export const CLAIM_CHECKS: readonly ClaimCheckId[] = ['excess_after_costs', 'sharpe_above_chance', 'deflated_sharpe']
export const STRESS_CHECKS: readonly StressCheckId[] = ['costs_x2', 'one_day_late', 'break_even_cost', 'each_sub_period', 'other_seeds_agree']

/**
 * Policy v1's stress set per level (`RIGOR_STRESS` in the backend). The quote serves
 * only its own level's list; the other two columns read from this mirror, and the
 * chosen column is always the served one.
 */
export const RIGOR_STRESS_V1: Readonly<Record<Rigor, readonly StressCheckId[]>> = {
  quick: [],
  standard: ['costs_x2', 'one_day_late', 'break_even_cost', 'each_sub_period'],
  thorough: STRESS_CHECKS,
}

export const RIGOR_WORDS: Readonly<Record<Rigor, { label: string; title: string }>> = {
  quick: { label: 'Quick', title: 'No stress checks, the cheapest' },
  standard: { label: 'Standard', title: 'Four stress checks' },
  thorough: { label: 'Thorough', title: 'Five stress checks and more training, the most expensive' },
}

type Words = Readonly<{ question: string; comparison: 'gt' | 'gte'; scale: string; note?: string }>

/** The plain question, how the threshold compares, and its scale (the backend's `_SCALES`). */
export const CHECK_WORDS: Readonly<Record<PolicyCheckId, Words>> = {
  excess_after_costs: { question: 'Ahead of the benchmark after costs', comparison: 'gt', scale: 'points' },
  sharpe_above_chance: { question: 'Sharpe above chance', comparison: 'gt', scale: 'Sharpe', note: 'and above what the best of all trials reaches by chance' },
  deflated_sharpe: { question: 'Deflated Sharpe', comparison: 'gte', scale: 'probability' },
  costs_x2: { question: 'Costs ×2', comparison: 'gt', scale: 'points' },
  one_day_late: { question: 'One day late', comparison: 'gt', scale: 'points' },
  break_even_cost: { question: 'Break-even cost', comparison: 'gte', scale: '× the assumed cost' },
  each_sub_period: { question: 'Each third ahead', comparison: 'gte', scale: 'of 3 thirds' },
  other_seeds_agree: { question: 'Other seeds agree', comparison: 'gt', scale: 'ROC AUC, every seed', note: 'forest and SVM only' },
}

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
 * shows its words without thresholds); unknown check ids and fields are dropped.
 * Keys reach here camelized, so threshold keys go back to the policy's own ids.
 */
export function parseCheckPolicy(raw: unknown): CheckPolicy | null {
  if (!isRecord(raw) || (raw.version !== 1 && raw.version !== 2) || !isRigor(raw.rigor)) return null
  if (typeof raw.sha256 !== 'string' || !/^[0-9a-f]{64}$/.test(raw.sha256)) return null
  if (!Array.isArray(raw.claimChecks) || !Array.isArray(raw.stressChecks) || !isRecord(raw.thresholds)) return null
  const thresholds: Partial<Record<PolicyCheckId, number>> = {}
  for (const [key, value] of Object.entries(raw.thresholds)) {
    const id = snake(key)
    if (id in CHECK_WORDS && finite(value)) thresholds[id as PolicyCheckId] = value
  }
  return {
    version: raw.version,
    rigor: raw.rigor,
    claimChecks: raw.claimChecks.filter((id): id is ClaimCheckId => (CLAIM_CHECKS as readonly unknown[]).includes(id)),
    stressChecks: raw.stressChecks.filter((id): id is StressCheckId => (STRESS_CHECKS as readonly unknown[]).includes(id)),
    thresholds,
    seedMetric: typeof raw.seedMetric === 'string' ? raw.seedMetric : null,
    seedMinimum: finite(raw.seedMinimum) ? raw.seedMinimum : null,
    sha256: raw.sha256,
  }
}

const n = (x: number) => x.toLocaleString('en-US', { maximumFractionDigits: 3 })

/** "> 0 points", "≥ 0.95 probability", "≥ 3 × the assumed cost", "3 of 3 thirds"; null without a served threshold. */
export function thresholdText(id: PolicyCheckId, policy: CheckPolicy | null): string | null {
  const value = policy?.thresholds[id]
  if (value === undefined) return null
  const words = CHECK_WORDS[id]
  if (id === 'each_sub_period') return `${n(value)} ${words.scale}`
  return `${words.comparison === 'gte' ? '≥' : '>'} ${n(value)} ${words.scale}`
}

/** The stress checks a level runs: the served list for the quoted level, the v1 mirror for the others. */
export function stressFor(rigor: Rigor, policy: CheckPolicy | null): readonly StressCheckId[] {
  return policy && policy.rigor === rigor ? policy.stressChecks : RIGOR_STRESS_V1[rigor]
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
