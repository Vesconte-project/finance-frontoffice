import type { GuardCheck, GuardId, GuardState, KeepRefusalReason } from './contract'

/*
 * Guard checks v1 in the reader's words (docs/features/model-lab-checks.md).
 * A guard is a point value against a fixed threshold on one variant. Counts stay
 * inside the guard family and are never added to another family's.
 */

/**
 * The plain question, the run-page block whose evidence answers it (the row sits there),
 * and how its value reads: "0 of 252 days unpriced", or "1 hash" without a denominator.
 */
export const GUARD_WORDS: Readonly<Record<GuardId, Readonly<{ question: string; block: string; one: string; many: string; of: string | null; tail: string; source: string }>>> = {
  inputs_known_before_use: { question: 'Inputs known before use', block: 'data', one: 'failed audit', many: 'failed audits', of: 'audits', tail: 'failed', source: 'Look-ahead audits' },
  traded_after_signal: { question: 'Traded after the signal', block: 'trade', one: 'trade out of order', many: 'trades out of order', of: 'trades', tail: 'out of order', source: 'Signal and trade times' },
  costs_charged: { question: 'Costs charged', block: 'trade', one: 'day off', many: 'days off', of: 'days', tail: 'off', source: 'Daily costs against the settings' },
  benchmark_priced_every_day: { question: 'Benchmark priced every day', block: 'data', one: 'day unpriced', many: 'days unpriced', of: 'days', tail: 'unpriced', source: 'Benchmark prices' },
  period_used_vs_asked: { question: 'Period used matches period asked', block: 'claim', one: 'end differs', many: 'ends differ', of: 'ends', tail: 'differ', source: 'Period asked and used' },
  snapshot_by_content_hash: { question: 'Snapshot identified by content hash', block: 'receipt', one: 'hash', many: 'hashes', of: null, tail: '', source: 'Dataset hash' },
}

export const GUARD_STATE_WORD: Readonly<Record<GuardState, string>> = {
  holds: 'Holds',
  does_not_hold: 'Does not hold',
  not_evaluated: 'Not evaluated',
  not_applicable: 'Does not apply',
}

/** Why a guard does not apply, in one quiet line (N-decisions §8); another reason keeps the state's word. */
const NOT_APPLICABLE_WHY: Readonly<Record<string, string>> = { benchmark_is_cash: 'no benchmark' }
export function notApplicableLine(g: GuardCheck): string {
  const why = g.reason ? NOT_APPLICABLE_WHY[g.reason] : undefined
  return why ? `Does not apply: ${why}` : 'Does not apply'
}

export const guardAnchor = (id: GuardId) => `check-${id}`

const n = (x: number) => x.toLocaleString('en-US')

/** "0 of 252 days unpriced", "1 hash"; null when not evaluated. */
export function guardValue(g: GuardCheck): string | null {
  if (g.value === null) return null
  // Period guard v2: sessions of the period asked that the run covered.
  if (g.scale === 'sessions' && g.sampleSize !== null) return `${n(g.value)} of ${n(g.sampleSize)} sessions covered`
  const w = GUARD_WORDS[g.id]
  if (g.sampleSize !== null && w.of) return `${n(g.value)} of ${n(g.sampleSize)} ${w.of} ${w.tail}`
  return `${n(g.value)} ${g.value === 1 ? w.one : w.many}`
}

/** "needs 0", "needs 1 or more" */
export function guardThreshold(g: GuardCheck): string {
  if (g.scale === 'sessions' && g.sampleSize !== null && g.threshold === g.sampleSize) return 'needs all'
  return g.comparison === 'gte' ? `needs ${n(g.threshold)} or more` : `needs ${n(g.threshold)}`
}

/** The guards of one block, in the platform's order. */
export function guardsIn(guards: readonly GuardCheck[] | null | undefined, block: string): GuardCheck[] {
  return (guards ?? []).filter((g) => GUARD_WORDS[g.id]?.block === block)
}

/**
 * "6 of 6", "4 of 6 · 1 does not hold · 1 not evaluated", and "5 of 5 that apply" once a
 * guard does not apply (N-decisions §8): inside the family only.
 */
export function guardCount(guards: readonly GuardCheck[]): string {
  const applicable = guards.filter((g) => g.state !== 'not_applicable')
  const holds = applicable.filter((g) => g.state === 'holds').length
  const fails = applicable.filter((g) => g.state === 'does_not_hold').length
  const open = applicable.filter((g) => g.state === 'not_evaluated').length
  const of = `${holds} of ${applicable.length}${applicable.length < guards.length ? ' that apply' : ''}`
  return [of, fails ? `${fails} ${fails === 1 ? 'does' : 'do'} not hold` : null, open ? `${open} not evaluated` : null].filter(Boolean).join(' · ')
}

/**
 * The keep rule as the backend will apply it (N-decisions §8): every guard that applies
 * holds, and at least one does. A guard not evaluated is never a pass.
 */
export function guardsHold(guards: readonly GuardCheck[] | null | undefined): boolean {
  if (!guards?.length) return false
  const applicable = guards.filter((g) => g.state !== 'not_applicable')
  return applicable.length > 0 && applicable.every((g) => g.state === 'holds')
}

/** Each closed refusal (finance-backend #155) in one short sentence. */
export const KEEP_REFUSED: Readonly<Record<KeepRefusalReason, string>> = {
  guard_does_not_hold: 'A guard does not hold.',
  guard_not_evaluated: 'A guard was not evaluated; that is never a pass.',
  guards_incomplete: 'Its guards were not served.',
  run_not_completed: 'The run has not finished.',
  results_expired: 'Its results were removed after the retention period.',
  internal_plan_required: 'Keeping needs the internal plan.',
  read_only_role: 'Your role can only read.',
}
