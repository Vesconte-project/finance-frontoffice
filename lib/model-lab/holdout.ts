import { HOLDOUT_OFFERED } from './check-policy'
import { onScale } from './checks'
import type { FamilyCheck, FamilyCheckState, HoldOut, HoldOutOpening, HoldOutOutcome, HoldOutRefusalReason, HoldOutResults } from './contract'
import type { ModelLabMode } from './mode'
import { reasonText, reasonWord } from './results'
import { isDayCountName } from './counted-days'
import { isPeriodCountName, variantFailedWhy } from './test-periods'
import { formatFullDay } from '../format-date'

/*
 * The hold-out on the run page (finance-backend #162, B3.1;
 * docs/features/model-lab-checks.md §5): the period bar with the reserved stretch hatched, a mark for each
 * opening, "Open hold-out" on the kept variant only, and the claims judged a second time
 * on its numbers. Shown where the platform offers it (`HOLDOUT_OFFERED`), and on the
 * fixtures. Asking for it as a step of its own, and following it, is in `holdout-step.ts`.
 */

/** One flag for every hold-out surface on the run page. */
export function holdOutShown(mode: ModelLabMode): boolean {
  return HOLDOUT_OFFERED || mode === 'fixtures'
}

export type HoldOutPhase = 'sealed' | 'opened' | 'none' | 'unread'

/** What the run's hold-out is now: kept and sealed, opened, none kept, or a status this page cannot read. */
export function holdOutPhase(h: HoldOut): HoldOutPhase {
  if (h.status === 'sealed' && h.applied && h.from && h.to) return 'sealed'
  if (h.status === 'opened' && h.applied && h.from && h.to && h.opened) return 'opened'
  if (h.status === 'not_available') return 'none'
  return 'unread'
}

/** Why no hold-out shows, in the dashed mark's words. `not_requested` is the hold-out's own: elsewhere it is an audit nobody asked for. */
export const holdOutNone = (reason: string): Readonly<{ word: string; detail: string }> =>
  reason === 'not_requested' ? { word: 'Not asked for', detail: 'No dates were kept aside.' } : { word: reasonWord(reason), detail: reasonText(reason) }

/** Each closed refusal (finance-backend `HoldoutRefusal`) in one or two short sentences. */
export const HOLDOUT_REFUSED: Readonly<Record<HoldOutRefusalReason, string>> = {
  run_not_completed: 'The run has not finished.',
  results_expired: 'The data of this test no longer exists. Run the test again.',
  internal_plan_required: 'The hold-out needs the internal plan.',
  holdout_not_kept: 'This run kept no dates aside.',
  variant_not_kept: 'Only the kept variant can open it.',
  holdout_already_opened: 'It was already opened for these stocks, rule and dates.',
  // No numbers arrived, or none of the hold-out's days could be scored: it stays unopened.
  holdout_results_missing: 'There are no hold-out numbers to open.',
  read_only_role: 'Your role can only read.',
  price_not_confirmed: 'The price changed.',
  holdout_running: 'Another hold-out of this test is running.',
  run_not_repeatable: 'This test can no longer be repeated as it was. Run the test again.',
}

/** A refused opening in words: the refusal, why the variant has no numbers where that is the refusal, and the day of the opening that stands. */
export function holdOutRefusedText(refusal: Extract<HoldOutOutcome, { outcome: 'refused' }>): string {
  const opened = refusal.opened ? formatFullDay(refusal.opened.openedAt) : null
  return [HOLDOUT_REFUSED[refusal.reason], refusal.notScored ? variantFailedWhy(refusal.notScored) : null, opened ? `Opened ${opened}.` : null].filter(Boolean).join(' ')
}

/** The head and the foot around the reason of a variant without hold-out numbers (`not_scored`): a run that paid for its hold-out inside the main test, which is not refunded. One asked for apart costs nothing without numbers (`holdout-step.ts`). */
export const NO_HOLDOUT_NUMBERS = { title: 'No hold-out numbers', main: 'The main results are complete.', price: 'The hold-out was still charged.' } as const

/** Why this variant has no hold-out numbers, or null when it has them or the backend does not say. */
export function noNumbersWhy(h: HoldOut, variantId: string): string | null {
  const row = h.notScored?.find((n) => n.variantId === variantId)
  return row ? variantFailedWhy(row) : null
}

/** Why a variant has no hold-out numbers and what they cost, where the main test paid for them. Asked for again since, that is history: the step says how the last one stands. */
export function noNumbersText(h: HoldOut, variantId: string): string | null {
  const why = noNumbersWhy(h, variantId)
  if (!why) return null
  return h.job ? 'An earlier hold-out, inside the main test, gave no numbers and was charged.' : [why, NO_HOLDOUT_NUMBERS.main, NO_HOLDOUT_NUMBERS.price].join(' ')
}

/**
 * Whether the numbers served are of this variant of this run. A set opens the hold-out of one variant: its numbers
 * say nothing of the others. A run whose variants are gone (null) has no other page to send its numbers to.
 */
export const ownOpening = (h: HoldOut, runId: string, variantId: string | null): boolean => h.opened?.testId === runId && (variantId === null || h.opened.variantId === variantId)

/** Only the claims this page can judge on the hold-out's numbers: the metric each reads, on its scale. */
const SEALED_METRIC: Readonly<Partial<Record<FamilyCheck['id'], readonly string[]>>> = {
  // Keys reach here camelized; the snake form is read too, in case a metric map is served as is.
  excess_after_costs: ['excessPoints', 'excess_points'],
  sharpe_above_chance: ['sharpe'],
}

/** Opened, and this account is not served the numbers. */
export const NO_NUMBERS_SERVED = 'Hold-out numbers not served.'

export type SecondJudgment = Readonly<{ value: number | null; state: FamilyCheckState; text: string | null; why: string | null }>

/**
 * A claim judged a second time on the hold-out's numbers: one point, no range, against the plain
 * threshold. The hold-out is one look at one variant, so no trial count raises the bar there.
 * A claim they do not carry is not evaluated, with why; it never reads as a pass.
 */
export function secondJudgment(check: FamilyCheck, results: HoldOutResults | null | undefined): SecondJudgment {
  if (!results) return { value: null, state: 'not_evaluated', text: null, why: NO_NUMBERS_SERVED }
  const keys = SEALED_METRIC[check.id]
  if (!keys) return { value: null, state: 'not_evaluated', text: null, why: 'Not judged on the hold-out.' }
  const found = keys.map((k) => results.metrics[k]).find((x) => x !== undefined)
  if (found === undefined || found === null) return { value: null, state: 'not_evaluated', text: null, why: 'Not in the hold-out numbers.' }
  const passes = check.comparison === 'gt' ? found > check.threshold : check.comparison === 'lt' ? found < check.threshold : found >= check.threshold
  return { value: found, state: passes ? 'holds' : 'does_not_hold', text: onScale(found, check.scale), why: null }
}

/** The hold-out's metrics shown as served, in a fixed order first, then the rest by name. The counts of periods and of days an older backend leaves among them are not metrics. */
export function sealedMetricRows(results: HoldOutResults): readonly Readonly<{ key: string; name: string; value: number | null }>[] {
  const names: Readonly<Record<string, string>> = { totalReturn: 'Return after costs', sharpe: 'Sharpe', excessPoints: 'Points ahead', maxDrawdown: 'Worst fall' }
  const order = Object.keys(names)
  const keys = Object.keys(results.metrics).filter((key) => !isPeriodCountName(key) && !isDayCountName(key)).sort((a, b) => {
    const ia = order.indexOf(a), ib = order.indexOf(b)
    return (ia < 0 ? order.length : ia) - (ib < 0 ? order.length : ib) || a.localeCompare(b)
  })
  return keys.map((key) => ({ key, name: names[key] ?? key.replace(/([A-Z])/g, ' $1').replace(/_/g, ' ').toLowerCase().replace(/^./, (c) => c.toUpperCase()), value: results.metrics[key] ?? null }))
}

/** The openings to log, oldest first. The platform serves the one that stands for these dates. */
export function openings(h: HoldOut): readonly HoldOutOpening[] {
  return h.opened ? [h.opened] : []
}

const DAY = 86_400_000
const time = (day: string) => Date.parse(`${day.slice(0, 10)}T00:00:00Z`)

export type PeriodBar = Readonly<{ start: string; end: string; from: string; to: string; publicShare: number; holdShare: number; months: number | null }>

/**
 * The period bar: the public run from its first day, then the reserved stretch to the last.
 * Shares are of calendar days. Null when the dates are missing or out of order.
 */
export function periodBar(h: HoldOut, publicStart: string | null): PeriodBar | null {
  if (!h.from || !h.to || !publicStart) return null
  const s = time(publicStart), f = time(h.from), t = time(h.to)
  if (!(s < f && f <= t)) return null
  const total = (t - s) / DAY + 1
  const hold = (t - f) / DAY + 1
  return { start: publicStart.slice(0, 10), end: h.to, from: h.from, to: h.to, publicShare: (total - hold) / total, holdShare: hold / total, months: h.months ?? null }
}
