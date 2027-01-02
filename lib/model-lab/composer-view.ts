import type { ModelLabErrorCode, PreflightFinding, Quota, Quote, QuoteLine, Unit } from './contract'
import { QUOTA_COPY, STATE_COPY, type ActionStateId, type StateId } from '../state-copy'
import { formatDayRange } from '../format-date'
import { MISSING_REASON } from '../missing-value'
import { aboutTime, quoteHoldOut } from './holdout-step'
import { readQuoteRefusal, readStageCounts } from './results'
import { copiesIn, groupsText } from './set-honesty'

/*
 * What the composer's "Your run" block draws, worked out from the quote and the
 * viewer exactly as the platform sends them. Nothing here computes an amount the
 * page prints: counts and amounts are the quote's own, and the only arithmetic
 * is the position of a mark on a bar (a share of a served total or limit).
 */

/**
 * An amount as the quote sends it, rounded for reading: "12", "6.9", and two
 * decimals under 0.1 so a small charge never reads as "0.0". Zero stays "0".
 */
export function amountFigure(amount: number): string {
  if (amount === 0) return '0'
  if (Math.abs(amount) < 0.1) return amount.toFixed(2)
  return amount < 10 ? amount.toFixed(1) : String(Math.round(amount))
}

/** "1.0 coin", "6.9 coins", "12 coins": the unit as the API names it. */
export function amountText(amount: number, unit: Unit): string {
  const figure = amountFigure(amount)
  return `${figure} ${figure === '1.0' || figure === '1' ? unit.one : unit.many}`
}

/**
 * What the months kept apart mean for this price (ENG-504): they are left out of the test's results, and their
 * hold-out is asked for and paid later, or never. Null from a backend that prices it inside the run, and with no months kept.
 */
export function holdOutLater(quote: Pick<Quote, 'holdout' | 'unit'>, canAsk: boolean): Readonly<{ months: string; price: string }> | null {
  const h = quoteHoldOut(quote)
  if (!h) return null
  const range = amountFigure(h.least) === amountFigure(h.most) ? amountText(h.most, quote.unit) : `${amountFigure(h.least)} to ${amountText(h.most, quote.unit)}`
  return {
    months: `Months kept apart: ${formatDayRange(h.from, h.to)}. They are left out of this test’s results.`,
    // Every plan can keep months apart; only the internal one runs the hold-out.
    price: canAsk ? `Hold-out, later and only if you ask: ${range} for the variant you keep${h.seconds ? `, ${aboutTime(h.seconds)}` : ''}.` : 'Their hold-out is a later step. It needs the internal plan.',
  }
}

/** An allowance figure as the Lab frame writes it: one decimal at most ("74.9", "100"). */
export function allowanceFigure(amount: number): string {
  return String(Math.round(amount * 10) / 10)
}

/* ---------- what runs ---------- */

export type StageRow = Readonly<{ key: 'trainings' | 'ruleSets' | 'simulations'; label: string; count: number }>

/** At most this many dots per row; past it every row is a bar on one shared scale. */
export const STAGE_DOTS_MAX = 24

/**
 * The three stages of a run as the quote counts them: models trained, rule sets built,
 * simulations run. With the stage counts (finance-backend #164) they are the distinct work,
 * so 27 variants may be 3 trainings and 9 rule sets.
 */
export function stageRows(quote: Quote): StageRow[] {
  const distinct = readStageCounts(quote.stageCounts)
  if (distinct) {
    return [
      { key: 'trainings', label: 'Trainings', count: distinct.trainings },
      { key: 'ruleSets', label: 'Rule sets', count: distinct.ruleSets },
      { key: 'simulations', label: 'Simulations', count: distinct.simulations },
    ]
  }
  return [
    { key: 'trainings', label: 'Trainings', count: quote.trainings },
    { key: 'ruleSets', label: 'Rule sets', count: quote.ruleSets },
    { key: 'simulations', label: 'Simulations', count: quote.simulations },
  ]
}

/** Dots while every row fits, otherwise bars that share the largest count as their scale. */
export function stageEncoding(rows: readonly StageRow[]): 'dots' | 'bars' {
  return rows.every((row) => row.count <= STAGE_DOTS_MAX) ? 'dots' : 'bars'
}

export function variantsText(variants: number): string {
  return variants === 1 ? '1 variant' : `${variants} variants`
}

/* ---------- price ---------- */

export type PriceRow = Readonly<{ line: QuoteLine; share: number }>

/** Each quote line with its share of the quote's total, for a bar that starts at zero. */
export function priceRows(quote: Quote): PriceRow[] {
  const scale = Math.max(quote.total, ...quote.lines.map((line) => line.amount), 0)
  return quote.lines.map((line) => ({ line, share: scale > 0 ? clamp01(line.amount / scale) : 0 }))
}

/** Whether the quote says reuse makes this run cheaper: both totals are served; nothing is subtracted on screen. */
export function showsReuse(quote: Quote): boolean {
  return quote.naiveTotal - quote.total >= 0.1
}

/* ---------- the confirmation of a prepared test ---------- */

/** "4.6 coins, 6% of your balance"; the price alone when the balance cannot be read, or is nothing. */
export function spendText(quote: Quote, quota: Quota): string {
  const price = amountText(quote.total, quote.unit)
  if (quota.status === 'unavailable' || quota.remaining === null || quota.remaining <= 0) return price
  const share = (quote.total / quota.remaining) * 100
  return `${price}, ${share > 0 && share < 1 ? 'under 1' : String(Math.round(share))}% of your balance`
}

/* ---------- allowance ---------- */

/** Whether a Pro plan is all this account lacks to run a test. With any other reason the quote says what stops it. */
export function runsOpenWithPro(quota: Quota): boolean {
  return quota.reason === 'research_plan_required'
}

/**
 * The words for the allowance's state, from the backend's `status` and `reason`: used up,
 * or why the balance cannot be shown. Null while it is available and readable. A balance
 * that cannot be read is never worded as used up, and never given a number.
 */
export function allowanceWords(quota: Quota): Readonly<{ state: 'exhausted' | 'missing'; text: string }> | null {
  if (quota.status === 'exhausted') return { state: 'exhausted', text: QUOTA_COPY.exhausted }
  if (quota.status === 'unavailable') {
    return { state: 'missing', text: quota.reason === 'internal_budget_not_configured' ? QUOTA_COPY.notSetUp : MISSING_REASON.notAvailableNow }
  }
  return quota.remaining === null || quota.limit === null || quota.limit <= 0 ? { state: 'missing', text: MISSING_REASON.notKnown } : null
}

export type AllowanceMeter = Readonly<{
  remaining: number
  limit: number
  /** Fractions of the limit, 0–1: where the remaining allowance ends, and where this run's cost sits inside it. */
  left: number
  costFrom: number
  costTo: number
  /** The cost is more than what is left: the part past the remaining allowance, as a fraction of the limit. */
  over: number
}>

/**
 * The allowance as a bar on its limit: what is left, solid; this run's cost as a
 * hatched stretch at the end of it; any part of the cost past what is left as a
 * dashed stretch beyond. Null when the platform cannot read the balance: the page
 * says it is not known, never zero.
 */
export function allowanceMeter(quota: Quota, total: number | null): AllowanceMeter | null {
  if (quota.status === 'unavailable') return null
  if (quota.remaining === null || quota.limit === null || quota.limit <= 0) return null
  const remaining = Math.max(0, quota.remaining)
  const limit = quota.limit
  const left = clamp01(remaining / limit)
  if (total === null || total <= 0) return { remaining, limit, left, costFrom: left, costTo: left, over: 0 }
  const covered = Math.min(total, remaining)
  return {
    remaining,
    limit,
    left,
    costFrom: clamp01((remaining - covered) / limit),
    costTo: left,
    over: clamp01((total - covered) / limit),
  }
}

/* ---------- before you run ---------- */

/** The quote's exact-copies refusal (#166, R5 D5) as the composer shows it, or null. */
export function duplicateRefusal(quote: Quote): Readonly<{ copies: number; variants: number; list: string; groups: readonly (readonly string[])[] }> | null {
  const refusal = readQuoteRefusal(quote.refusal)
  if (!refusal || refusal.reason !== 'duplicate_variants' || !refusal.groups.length) return null
  return { copies: copiesIn(refusal.groups), variants: readStageCounts(quote.stageCounts)?.variants ?? quote.variants, list: groupsText(refusal.groups), groups: refusal.groups }
}

/** The findings the list draws: the copies finding is shown by its own panel when the refusal is served. */
export function listedFindings(quote: Quote): readonly PreflightFinding[] {
  return duplicateRefusal(quote) ? quote.findings.filter((f) => f.code !== 'duplicate_variants') : quote.findings
}

/** Blocking findings first, in the order the quote lists them. */
export function sortedFindings(findings: readonly PreflightFinding[]): PreflightFinding[] {
  return [...findings.filter((f) => f.severity === 'block'), ...findings.filter((f) => f.severity !== 'block')]
}

export function findingCounts(findings: readonly PreflightFinding[]): Readonly<{ block: number; warn: number }> {
  let block = 0
  for (const f of findings) if (f.severity === 'block') block += 1
  return { block, warn: findings.length - block }
}

/* ---------- a refused Run ---------- */

/** The reason of a run not found under a key whose first answer was lost: it may have started. */
export const SENT_BEFORE = 'sent-before'

/** What a refusal carries: its code, and the platform's closed reason when it sent one, or one the page knows. */
export type Refusal = Readonly<{ code: ModelLabErrorCode; reason?: string | null }>

/**
 * The catalog entry for a Run the platform refused. A closed reason with its own
 * entry (`lab.composer.refused.<reason>`) wins; otherwise the code decides. A
 * code without an entry (a results-only code) reads as the answer that did not
 * come back. The allowance entry names the renewal when the period end is known. A
 * prepared test chooses its thesis on the page itself.
 */
export function refusalStateId(refusal: Refusal, periodEnd: string | null, prepared = false): ActionStateId {
  if (refusal.reason) {
    const byReason = `lab.composer.refused.${refusal.reason}`
    if (Object.hasOwn(STATE_COPY, byReason)) return byReason as ActionStateId
  }
  if (refusal.code === 'quota') return periodEnd ? 'lab.composer.refused.quota.dated' : 'lab.composer.refused.quota'
  if (refusal.code === 'not-found' && prepared) return 'lab.composer.refused.not-found.prepared'
  const byCode = `lab.composer.refused.${refusal.code}`
  return (Object.hasOwn(STATE_COPY, byCode) ? byCode : 'lab.composer.refused.upstream') as ActionStateId
}

/**
 * The state of a quote that did not come: the draft's own refusal (422), or a failure that another try may mend.
 * While prepared tests are open (`prepared`), a conflict (409) is read as a refusal too, and a wait the server asks for (429) is said.
 */
export function quoteStateId(refusal: Refusal, prepared = false): StateId {
  if (prepared && refusal.code === 'rate-limited') return 'lab.composer.quote.rate-limited'
  if (refusal.code !== 'invalid' && !(prepared && refusal.code === 'conflict')) return 'lab.composer.quote.failed'
  const byReason = `lab.composer.quote.refused.${refusal.reason}`
  return (Object.hasOwn(STATE_COPY, byReason) ? byReason : 'lab.composer.quote.refused') as StateId
}

/** What the dialog's one action does. */
export type RefusalAction = 'retry' | 'plans' | 'plan' | 'review' | 'runs' | 'theses' | 'thesis' | 'sign-in'

const ACTIONS: Readonly<Partial<Record<ModelLabErrorCode, RefusalAction>>> = {
  quota: 'plans',
  forbidden: 'plan',
  invalid: 'review',
  'not-found': 'theses',
  unauthenticated: 'sign-in',
}

/** Where the reason, and not the code, says what helps. */
const REASON_ACTIONS: Readonly<Record<string, RefusalAction>> = {
  [SENT_BEFORE]: 'runs',
  storage_quota_exhausted: 'runs',
  storage_held_by_runs: 'runs',
  run_exceeds_storage: 'review',
  internal_cap_exhausted: 'review',
  internal_research_permission_required: 'runs',
  research_plan_required: 'plans',
}

export function refusalAction(refusal: Refusal, prepared = false): RefusalAction {
  const byReason = REASON_ACTIONS[refusal.reason ?? '']
  if (byReason) return byReason
  if (refusal.code === 'not-found' && prepared) return 'thesis'
  return ACTIONS[refusal.code] ?? 'retry'
}

/** What a Run was sent as: its draft, the key it goes under, and whether an answer to that key was lost. */
export type Submission = Readonly<{ draft: string; key: string; lost: boolean }>

/**
 * What the next Run of the same draft goes as, after one that failed; null for a new key.
 * Once the outcome under a key is unknown (`upstream`: the answer was lost) the key stays,
 * whatever is answered later, so a retry cannot start the run twice; only `SENT_BEFORE`,
 * once the reader is told to look in the runs, lets it go. Any other refusal
 * gets a new key: a backend that stores the refusal under the key would otherwise replay
 * it after a renewal, an upgrade or a fix.
 */
export function submissionAfter(sent: Submission, code: ModelLabErrorCode): Submission | null {
  const lost = sent.lost || code === 'upstream'
  return lost ? { ...sent, lost } : null
}

function clamp01(x: number): number {
  return Number.isFinite(x) ? Math.min(1, Math.max(0, x)) : 0
}
