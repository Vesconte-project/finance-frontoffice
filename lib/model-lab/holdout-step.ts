import type { HoldOut, HoldOutAsk, HoldOutJob, HoldOutOutcome, ModelLabError, Quote, QuoteHoldOut, Unit } from './contract'
import { HOLDOUT_REFUSED, NO_HOLDOUT_NUMBERS, noNumbersWhy, ownOpening } from './holdout'
import { shortVariant } from './results'
import { REASON_NOT_RECORDED, variantFailedWhy } from './test-periods'
import { formatDayRange, formatFullMoment } from '../format-date'

/*
 * The hold-out as a step of its own (ENG-504; docs/features/model-lab-checks.md §5). The main test never reads the
 * months kept apart. The owner asks for them later, for the kept variant, at a price shown first; it runs as its own
 * job, and only one that gives numbers is charged. Asking is opening: the numbers show when it ends.
 *
 * What can be asked, or why not, is the backend's answer (`ask`, `ask_unavailable`, `job`); this file only words it.
 * A backend that runs the hold-out inside the main test sends none of the three, and the block stays as it was.
 */

/** Whether this backend runs the hold-out as its own step. */
export const servesStep = (h: HoldOut): boolean => h.ask !== undefined || h.askUnavailable !== undefined || h.job !== undefined

/** The hold-out that waits or runs now, whichever variant it is of. */
export const openJob = (h: HoldOut): HoldOutJob | null => (h.job?.status === 'queued' || h.job?.status === 'running' ? h.job : null)

/** Where the hold-out stands: the page is read again when a followed one no longer stands where it was drawn. */
export const stepMark = (h: HoldOut): string => [h.status, h.job?.id, h.job?.status, h.job?.cancelRequested].map(String).join('|')

/** Whether a run whose results are gone still has something to show of its hold-out: its numbers, which stay, or a job. An older backend serves the opening without the numbers. */
export const outlivesResults = (h: HoldOut): boolean => h.job != null || (h.opened != null && (servesStep(h) || h.results != null))

/* ---------- amounts and times ---------- */

/** The price as it is sent back, to its last decimal ("1.275 coins"): rounded, a price that changed could read the same. */
export function exactPrice(cost: number, unit: Unit): string {
  const figure = String(Math.round(cost * 1000) / 1000)
  return `${figure} ${figure === '1' ? unit.one : unit.many}`
}

/** A guess is said as one: whole minutes, then half hours. */
export function aboutTime(seconds: number): string {
  const minutes = Math.max(1, Math.round(seconds / 60))
  if (minutes < 90) return `about ${minutes} ${minutes === 1 ? 'minute' : 'minutes'}`
  return `about ${Math.round(seconds / 1800) / 2} hours`
}

/* ---------- the run page ---------- */

const SEEN_BEFORE = 'Seen before: these dates were shown for the same stocks and rule.'
const MAY_NOT_FINISH = 'It may reach the time limit first; then it gives no numbers and costs nothing.'

/** Why nothing can be asked now. A set names one of its variants; a run of one variant has only itself to keep. */
function closedText(reason: string, set: boolean): string {
  if (reason === 'variant_not_kept') return set ? 'Keep one variant to run its hold-out.' : 'Keep this variant to run its hold-out.'
  if (reason === 'holdout_running') return 'A hold-out of this test waits or runs.'
  if (reason === 'holdout_results_missing') return 'The stored hold-out has no scored day and cannot be repeated.'
  return Object.hasOwn(HOLDOUT_REFUSED, reason) ? HOLDOUT_REFUSED[reason as keyof typeof HOLDOUT_REFUSED] : 'It can’t be asked for now, for a reason this page can’t read.'
}

const doing = (job: HoldOutJob): string => (job.cancelRequested ? 'being cancelled' : job.status === 'queued' ? 'waiting to start' : 'running')

export type HoldOutStep = Readonly<{
  /** Where the hold-out stands, and what that costs. Announced when it changes. */
  said: string | null
  /** What can be done next, or why nothing can. */
  next: string | null
  /** The hold-out that waits or runs, to follow. */
  job: HoldOutJob | null
  /** Whether it can be cancelled: not twice, and not by a role that only reads. */
  canCancel: boolean
  /** What the variant on the page can ask for: its button. */
  ask: HoldOutAsk | null
  /** This variant's last hold-out gave no numbers, so its button asks again. */
  again: boolean
  /** The kept variant, where it is another one: the page its button is on. */
  elsewhere: string | null
}>

/** The step for one variant of the run, or for the run whose variants are gone (`variantId` null). Null from a backend without it. */
export function holdOutStep(h: HoldOut, { runId, variantId, set, unit }: Readonly<{ runId: string; variantId: string | null; set: boolean; unit: Unit }>): HoldOutStep | null {
  if (!servesStep(h) || !h.applied) return null
  const job = openJob(h)
  const ask = h.ask ?? null
  const own = ask !== null && ask.variantId === variantId
  // A run of one variant has nothing to tell apart, and neither has the variant on the page.
  const of = (id: string) => (set && id !== variantId ? ` of ${shortVariant(id)}` : '')

  let said: string | null = null
  if (job) {
    const other = of(job.variantId)
    const now = doing(job)
    const head = other ? `The hold-out${other} is ${now}.` : job.cancelRequested ? 'Cancelling.' : `${now[0].toUpperCase()}${now.slice(1)}.`
    said = `${head} ${job.cancelRequested ? 'You are not charged.' : `You are charged ${exactPrice(job.cost, unit)} only if it gives numbers.`}`
  } else if (h.job) {
    said = endedText(h.job, of(h.job.variantId), unit)
  } else if (h.status === 'sealed' && !(variantId && noNumbersWhy(h, variantId))) {
    said = [
      'Kept apart.',
      own && ask.stored ? 'Its numbers on these months are stored and not shown yet.' : null,
      h.seenBefore ? SEEN_BEFORE : own && ask.stored ? null : 'This test has shown no numbers on these months.',
    ].filter(Boolean).join(' ')
  }

  let next: string | null = null
  if (!job && own) {
    const until = ask.until ? formatFullMoment(ask.until) : null
    next = [
      ask.stored ? 'Opening them costs nothing.' : null,
      ask.estimatedSeconds === null ? null : `It takes ${aboutTime(ask.estimatedSeconds)}.`,
      ask.mayNotFinish ? MAY_NOT_FINISH : null,
      until ? `You can ${ask.stored ? 'open them' : 'ask'} until ${until}.` : null,
    ].filter(Boolean).join(' ') || null
  } else if (!job && ask) {
    next = `Only the kept variant, ${shortVariant(ask.variantId)}, can ${ask.stored ? 'open' : 'run'} it.`
  } else if (!job && h.askUnavailable && !ownOpening(h, runId, variantId)) {
    next = closedText(h.askUnavailable, set)
  }

  return { said, next, job, canCancel: job !== null && !job.cancelRequested && h.askUnavailable !== 'read_only_role', ask: own && !job ? ask : null, again: h.job?.variantId === variantId && h.job.status !== 'completed', elsewhere: !job && ask && !own ? ask.variantId : null }
}

/** How the last hold-out ended, and what it cost. */
function endedText(job: HoldOutJob, of: string, unit: Unit): string {
  if (job.status === 'completed') return `The hold-out${of} gave its numbers. These months now count as seen.`
  const charged = job.cost === 0 ? 'You were not charged' : `You were charged ${exactPrice(job.cost, unit)}`
  if (job.status === 'cancelled') return `${of ? `The hold-out${of} was cancelled` : 'Cancelled'}. ${charged} and saw no numbers.`
  return `The hold-out${of} gave no numbers. ${job.failure ? variantFailedWhy(job.failure) : REASON_NOT_RECORDED} ${charged}.`
}

/** What an opened hold-out was charged: only the one that was asked for and paid apart. */
export const openedCost = (h: HoldOut, unit: Unit): string | null =>
  h.job?.status === 'completed' && h.opened?.variantId === h.job.variantId ? exactPrice(h.job.cost, unit) : null

/** The hold-out in one line, for a phone: the check before it opens. */
export function holdOutLine(h: HoldOut, variantId: string): string {
  if (!h.applied) return 'No hold-out in this run'
  const job = openJob(h)
  if (job) return job.status === 'queued' ? 'Waiting to start' : 'Running'
  if (noNumbersWhy(h, variantId) && !h.job) return NO_HOLDOUT_NUMBERS.title
  if (h.status === 'opened') return 'Opened'
  return h.months ? `${h.months} months kept apart · not opened` : 'Kept apart · not opened'
}

/** Read before another variant is kept: the hold-out already asked for does not move with the choice. */
export function keepMeanwhile(h: HoldOut, variantId: string): string | null {
  const job = openJob(h)
  if (!job || job.variantId === variantId) return null
  const name = shortVariant(job.variantId)
  return `The hold-out of ${name} is ${doing(job)} and stays with ${name}. The variant you keep now can have its own only after it ends.`
}

/* ---------- asking ---------- */

/** What the person reads before paying, under the price: one fact a line. */
export function askFacts(h: HoldOut, ask: HoldOutAsk): readonly string[] {
  const days = h.from && h.to ? formatDayRange(h.from, h.to) : null
  return [
    days ? `Months kept apart: ${days}.` : null,
    h.seenBefore ? SEEN_BEFORE : null,
    'The numbers show when it ends, and these months then count as seen.',
    'It uses the newest version of the program, which may not be the one your test used.',
    ask.mayNotFinish ? MAY_NOT_FINISH : null,
    'If it gives no numbers, you are not charged and can ask again.',
  ].filter((fact): fact is string => fact !== null)
}

/** The price and the time, for the dialog's sentence: "1.3 coins and takes about 20 minutes". */
export const askPrice = (cost: number, seconds: number | null, unit: Unit): string => `${exactPrice(cost, unit)}${seconds === null ? '' : ` and takes ${aboutTime(seconds)}`}`

/** Why the hold-out did not start, said in the dialog. `again`: the same press can still go through. `cost`: the price now. */
export type AskProblem = Readonly<{ text: string; again: boolean; cost?: number }>

export function askRefused(refusal: Extract<HoldOutOutcome, { outcome: 'refused' }>, unit: Unit): AskProblem {
  if (refusal.reason !== 'price_not_confirmed') return { text: `${HOLDOUT_REFUSED[refusal.reason]} You were not charged.`, again: false }
  return refusal.cost ? { text: `The price is now ${exactPrice(refusal.cost, unit)}. You were not charged.`, again: true, cost: refusal.cost } : { text: `${HOLDOUT_REFUSED.price_not_confirmed} You were not charged.`, again: false }
}

/** The refusals of every run for its allowance or its storage (402), as the composer names them. */
const NOT_ENOUGH: Readonly<Record<string, string>> = {
  quota_exhausted: 'Not enough allowance left.',
  internal_cap_exhausted: 'Not enough left this month.',
  storage_quota_exhausted: 'Not enough free storage.',
  storage_held_by_runs: 'Runs in progress hold the storage.',
  run_exceeds_storage: 'It needs more storage than your plan has.',
}

/** A refusal of every run (its allowance, its storage, its plan), or an answer that did not come. */
export function askFailed({ code, reason }: Pick<ModelLabError, 'code' | 'reason'>): AskProblem {
  if (code === 'quota') return { text: `${reason && Object.hasOwn(NOT_ENOUGH, reason) ? NOT_ENOUGH[reason] : NOT_ENOUGH.quota_exhausted} You were not charged.`, again: false }
  if (code === 'forbidden') return { text: 'Your account can’t start it. You were not charged.', again: false }
  if (code === 'unauthenticated') return { text: 'Your session ended. Sign in again, then ask.', again: false }
  if (code === 'rate-limited') return { text: 'Too many requests. You were not charged; wait a little, then ask again.', again: true }
  if (code === 'unavailable') return { text: 'It couldn’t start. You were not charged; ask again later.', again: true }
  // The same variant answers with the job it already has, or with its numbers: never a second charge.
  if (code === 'upstream') return { text: 'No answer came back. Asking again never charges twice.', again: true }
  return { text: 'It couldn’t start. You were not charged.', again: false }
}

/* ---------- before the test: the quote ---------- */

/** The quote's hold-out, or null when there is none to show: not kept, not served, or a shape this page cannot read. */
export function quoteHoldOut(quote: Pick<Quote, 'holdout'>): QuoteHoldOut | null {
  const h = quote.holdout
  if (!h || typeof h !== 'object' || typeof h.from !== 'string' || typeof h.to !== 'string') return null
  return Number.isFinite(h.least) && Number.isFinite(h.most) && h.least > 0 && h.most >= h.least ? h : null
}
