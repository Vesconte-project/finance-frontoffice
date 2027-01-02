import { HOLDOUT_OFFERED } from './check-policy'
import { onScale } from './checks'
import type { FamilyCheck, FamilyCheckState, HoldOut, HoldOutOther, HoldOutOutcome, HoldOutRefusalReason, HoldOutResults, Quote } from './contract'
import type { ModelLabMode } from './mode'
import { reasonText, reasonWord } from './results'
import { isDayCountName } from './counted-days'
import { isPeriodCountName, variantFailedWhy } from './test-periods'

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
  // No numbers arrived, or none of the hold-out's days could be scored: it stays unopened.
  holdout_results_missing: 'There are no hold-out numbers to open.',
  read_only_role: 'Your role can only read.',
  price_not_confirmed: 'The price changed.',
  holdout_running: 'Another hold-out of this test is waiting or running.',
  run_not_repeatable: 'This test can no longer be repeated as it was. Run the test again.',
}

/**
 * Read where a hold-out is offered, and again before it opens or is paid for: how often these months were opened, in
 * any run. It warns and stops nothing. Null when they never were, or when the backend does not say.
 */
export const looksLine = (h: Pick<HoldOut, 'looks'>): string | null =>
  h.looks ? `These months were opened ${h.looks === 1 ? '1 time' : `${h.looks} times`}. Each look makes a good number easier to get by luck.` : null

/** A refused opening in words: the refusal, and why the variant has no numbers where that is the refusal. */
export function holdOutRefusedText(refusal: Extract<HoldOutOutcome, { outcome: 'refused' }>): string {
  return [HOLDOUT_REFUSED[refusal.reason], refusal.notScored ? variantFailedWhy(refusal.notScored) : null].filter(Boolean).join(' ')
}

/** The head and the foot around the reason of a variant without hold-out numbers (`not_scored`). `price`: only for a run that paid for its hold-out inside the main test, which is not refunded (`paidInRun`). One asked for apart costs nothing without numbers (`holdout-step.ts`). */
export const NO_HOLDOUT_NUMBERS = { title: 'No hold-out numbers', main: 'The main results are complete.', price: 'The hold-out was still charged.' } as const

/**
 * Whether the run paid for its hold-out inside its main test: its receipt has a line for it. The run says it, never
 * `not_scored` alone: a backend from before the step answers that row for the runs made with the step too, which paid
 * nothing for a hold-out.
 */
export const paidInRun = (receipt: Pick<Quote, 'lines'> | null): boolean => receipt?.lines.some((line) => line.key === 'holdout') ?? false

/** Why this variant has no hold-out numbers, or null when it has them or the backend does not say. */
export function noNumbersWhy(h: HoldOut, variantId: string): string | null {
  const row = h.notScored?.find((n) => n.variantId === variantId)
  return row ? variantFailedWhy(row) : null
}

/** Why a variant has no hold-out numbers, and what they cost where the main test paid for them (`paid`). Asked for again since, that is history: the step says how the last one stands. */
export function noNumbersText(h: HoldOut, variantId: string, paid: boolean): string | null {
  const why = noNumbersWhy(h, variantId)
  if (!why) return null
  if (h.job) return `An earlier hold-out, inside the main test, gave no numbers${paid ? ' and was charged' : ''}.`
  return [why, NO_HOLDOUT_NUMBERS.main, ...(paid ? [NO_HOLDOUT_NUMBERS.price] : [])].join(' ')
}

/** The hold-out as the page of one variant reads it: with that variant's own opening and numbers first, where it has them. */
export function ofVariant(h: HoldOut, variantId: string | null): HoldOut {
  const own = h.others?.find((o) => o.opened.variantId === variantId)
  if (!own || !h.opened) return h
  return { ...h, ...own, others: [{ opened: h.opened, results: h.results ?? null }, ...h.others!.filter((o) => o !== own)] }
}

/**
 * Whether the numbers served first are of this variant of this run: the numbers of one variant say nothing of the
 * others. A run whose variants are gone (null) has no other page to send its numbers to.
 */
export const ownOpening = (h: HoldOut, runId: string, variantId: string | null): boolean => h.opened?.testId === runId && (variantId === null || h.opened.variantId === variantId)

/** Seen before, wherever it is said. True of every kind the platform counts: another run's period, an opening, the evidence of a feature. */
export const SEEN_BEFORE = { word: 'Seen before', text: 'You have already seen results on some of these dates.', line: 'Seen before: you have already seen results on some of these dates.' } as const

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

/* ---------- the figures of the hold-out ---------- */

type Sent = 'percent' | 'fraction' | 'points' | 'ratio'
type SealedMetric = Readonly<{
  /** The site's own word where it has one, else the platform's name, readable. */
  name: string
  /** The names it is sent under, and the scale of each. The worker sends three of them twice, in percent or points and as a fraction: one figure, shown once. */
  sent: readonly (readonly [name: string, scale: Sent])[]
  /** Never below zero, so it carries no sign. */
  unsigned?: true
  digits?: number
}>
/** Every figure the worker sends (finance-research-orchestrator `platform_holdout.metrics`), in the order shown. A name of its list that is not here fails a test. */
const SEALED_METRICS: readonly SealedMetric[] = [
  { name: 'Return after costs', sent: [['net_return', 'percent'], ['total_return', 'fraction']] },
  { name: 'Sharpe', sent: [['sharpe', 'ratio']] },
  { name: 'Points ahead', sent: [['excess_points', 'points'], ['excess_return', 'fraction']] },
  { name: 'Worst fall', sent: [['max_drawdown', 'fraction']] },
  { name: 'Benchmark return', sent: [['benchmark_return', 'percent'], ['benchmark_total_return', 'fraction']] },
  { name: 'Annualized return', sent: [['annualized_return', 'fraction']] },
  { name: 'Annualized volatility', sent: [['annualized_volatility', 'fraction']], unsigned: true },
  { name: 'Sortino', sent: [['sortino', 'ratio']] },
  { name: 'Daily hit rate', sent: [['hit_rate_daily', 'fraction']], unsigned: true },
  { name: 'Average gross exposure', sent: [['avg_gross_exposure', 'fraction']], unsigned: true },
  { name: 'Average daily turnover', sent: [['avg_turnover', 'fraction']], unsigned: true },
  { name: 'Total cost', sent: [['total_cost', 'fraction']], unsigned: true, digits: 2 },
]
const POINTS_AHEAD = 'Points ahead'

/** In percent or points, whichever way it was sent. */
const scaled = (value: number, scale: Sent): number => (scale === 'fraction' ? value * 100 : value)
/** Rounded first, so that nothing reads "−0.0". */
const sign = (x: number, digits: number): string => (Number(x.toFixed(digits)) > 0 ? '+' : Number(x.toFixed(digits)) < 0 ? '−' : '')

function sealedText(metric: SealedMetric, value: number, scale: Sent): string {
  if (scale === 'ratio') return `${value < 0 ? '−' : ''}${Math.abs(value).toFixed(2)}`
  const digits = metric.digits ?? 1
  const x = scaled(value, scale)
  return `${metric.unsigned ? '' : sign(x, digits)}${Math.abs(x).toFixed(digits)}${metric.name === POINTS_AHEAD ? ' pts' : '%'}`
}

/** One figure of the list. `text` is null where the run has none; `unit` false is a name this page does not know, shown as it was sent. */
export type SealedRow = Readonly<{ key: string; name: string; value: number | null; text: string | null; unit: boolean }>

/**
 * The hold-out's figures, each with its unit: the known ones in a fixed order, then any other by its own name. The
 * counts of periods and of days an older backend leaves among them are not figures of the result.
 */
export function sealedMetricRows(results: HoldOutResults): readonly SealedRow[] {
  // Keys reach here camelized; the names of the platform are read too, in case a metric map is served as is.
  const served = new Map(Object.keys(results.metrics).filter((key) => !isPeriodCountName(key) && !isDayCountName(key)).map((key) => [key.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`), key] as const))
  const rows = SEALED_METRICS.flatMap((metric): SealedRow[] => {
    const sent = metric.sent.filter(([name]) => served.has(name))
    if (!sent.length) return []
    // The first that has a value; a figure sent without one is a row that says so.
    const [name, scale] = sent.find(([n]) => results.metrics[served.get(n)!] !== null) ?? sent[0]
    const key = served.get(name)!
    const value = results.metrics[key]
    return [{ key, name: metric.name, value, text: value === null ? null : sealedText(metric, value, scale), unit: true }]
  })
  const known = new Set(SEALED_METRICS.flatMap((metric) => metric.sent.map(([name]) => name)))
  const others = [...served].filter(([name]) => !known.has(name)).sort(([a], [b]) => a.localeCompare(b))
  return [...rows, ...others.map(([name, key]): SealedRow => {
    const value = results.metrics[key]
    return { key, name: name.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase()), value, text: value === null ? null : String(Number(value.toPrecision(4))), unit: false }
  })]
}

/** The two figures said before the rest: what it returned after costs, and how far ahead of its benchmark, or behind. Null when neither was sent. */
export function firstFigures(results: HoldOutResults | null | undefined): string | null {
  if (!results) return null
  const rows = sealedMetricRows(results)
  const net = rows.find((row) => row.name === 'Return after costs')?.text
  const ahead = rows.find((row) => row.name === POINTS_AHEAD)?.text
  const points = ahead?.replace(/^[+−]/, '').replace(' pts', ' points')
  return [net ? `return after costs ${net}` : null, ahead ? `${points} ${ahead.startsWith('−') ? 'behind' : 'ahead of'} the benchmark` : null].filter(Boolean).join(', ') || null
}

/** The openings of this run's variants to log, oldest first, each with its numbers. */
export function openings(h: HoldOut): readonly HoldOutOther[] {
  if (!h.opened) return []
  return [{ opened: h.opened, results: h.results ?? null }, ...(h.others ?? [])].sort((a, b) => Date.parse(a.opened.openedAt) - Date.parse(b.opened.openedAt))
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
