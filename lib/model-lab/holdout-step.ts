import type { HoldOut, HoldOutAsk, HoldOutJob, HoldOutOutcome, ModelLabError, Quote, QuoteHoldOut, Unit } from './contract'
import { HOLDOUT_REFUSED, NO_HOLDOUT_NUMBERS, SEEN_BEFORE, firstFigures, noNumbersWhy, onlyOpening, openedElsewhere, ownOpening } from './holdout'
import type { PollStop } from './run-poll'
import { shortVariant } from './results'
import { REASON_NOT_RECORDED, variantFailedWhy } from './test-periods'
import { formatDayRange, formatFullMoment } from '../format-date'

/*
 * The hold-out as a step of its own (ENG-504; docs/features/model-lab-checks.md §5). The months kept apart are left
 * out of the results of the main test. The owner asks for them later, for the kept variant, at a price shown first; it
 * runs as its own job, and only one that gives numbers is charged. Asking is opening: the numbers show when it ends.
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

/** A limit is exact: "90 minutes", "2 hours", "2.25 hours". */
function exactTime(seconds: number): string {
  const minutes = Math.floor(seconds / 60)
  if (minutes < 120) return `${minutes} ${minutes === 1 ? 'minute' : 'minutes'}`
  return `${Math.floor(seconds / 36) / 100} hours`
}

/** The time it takes beside its limit, in words that differ: "about 2 hours" against "2 hours" says nothing of a guess that is over it. */
function takes(ask: HoldOutAsk): string | null {
  if (ask.estimatedSeconds === null) return null
  const about = aboutTime(ask.estimatedSeconds)
  return ask.mayNotFinish && ask.limitSeconds && about === `about ${exactTime(ask.limitSeconds)}` ? `about ${Math.ceil(ask.estimatedSeconds / 60)} minutes` : about
}

/** A guess over the time limit: the limit, and what reaching it means. Null when it fits, or when nobody can say. */
function overLimit(ask: HoldOutAsk): string | null {
  if (!ask.mayNotFinish) return null
  return `${ask.limitSeconds ? `The limit is ${exactTime(ask.limitSeconds)}.` : 'That is longer than the time limit.'} Past it there are no numbers and no charge.`
}

/* ---------- the run page ---------- */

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
  const elsewhere = openedElsewhere(h, runId)
  // A run of one variant has nothing to tell apart, and neither has the variant on the page.
  const of = (id: string) => (set && id !== variantId ? ` of ${shortVariant(id)}` : '')

  let said: string | null = null
  if (job) {
    const other = of(job.variantId)
    const now = doing(job)
    const head = other ? `The hold-out${other} is ${now}.` : job.cancelRequested ? 'Cancelling.' : `${now[0].toUpperCase()}${now.slice(1)}.`
    // Until exact months can be opened more than once, the backend refuses the numbers of the second.
    said = `${head} ${job.cancelRequested ? 'You are not charged.' : elsewhere ? 'Another run has opened these months, so it will end without numbers and you are not charged.' : `You are charged ${exactPrice(job.cost, unit)} only if it gives numbers.`}`
  } else if (h.opened && ownOpening(h, runId, variantId)) {
    said = openedText(h, of(h.opened.variantId ?? ''))
  } else if (h.job) {
    said = endedText(h.job, of(h.job.variantId), unit, elsewhere)
  } else if (h.status === 'sealed' && !(variantId && noNumbersWhy(h, variantId))) {
    said = [
      'Kept apart.',
      own && ask.stored ? 'Its numbers on these months are stored and not shown yet.' : null,
      h.seenBefore ? SEEN_BEFORE.line : own && ask.stored ? null : 'This test has shown no numbers on these months.',
    ].filter(Boolean).join(' ')
  }

  let next: string | null = null
  if (!job && own) {
    const until = ask.until ? formatFullMoment(ask.until) : null
    next = [
      ask.stored ? 'Opening them costs nothing.' : null,
      takes(ask) ? `It takes ${takes(ask)}.` : null,
      overLimit(ask),
      until ? `You can ${ask.stored ? 'open them' : 'ask'} until ${until}.` : null,
    ].filter(Boolean).join(' ') || null
  } else if (!job && ask) {
    next = `Only the kept variant, ${shortVariant(ask.variantId)}, can ${ask.stored ? 'open' : 'run'} it.`
  } else if (!job && h.askUnavailable && !ownOpening(h, runId, variantId)) {
    next = closedText(h.askUnavailable, set)
  }

  return { said, next, job, canCancel: job !== null && !job.cancelRequested && h.askUnavailable !== 'read_only_role', ask: own && !job ? ask : null, again: h.job?.variantId === variantId && h.job.status !== 'completed', elsewhere: !job && ask && !own ? ask.variantId : null }
}

/** Opened for this variant: its first figures at once, since they are what was asked for; the rest is in the record under the bar. */
function openedText(h: HoldOut, of: string): string {
  const figures = firstFigures(h.results)
  return `${h.job?.status === 'completed' ? `The hold-out${of} gave its numbers` : `The hold-out${of} is open`}${figures ? `: ${figures}` : ''}. These months now count as seen.`
}

/** How the last hold-out ended, and what it cost. `elsewhere`: the opening that stands is of another run, so this one is told apart from it. */
function endedText(job: HoldOutJob, of: string, unit: Unit, elsewhere: boolean): string {
  const it = elsewhere ? `This run’s hold-out${of}` : `The hold-out${of}`
  if (job.status === 'completed') return `${it} gave its numbers. These months now count as seen.`
  const charged = job.cost === 0 ? 'You were not charged' : `You were charged ${exactPrice(job.cost, unit)}`
  if (job.status === 'cancelled') return `${of || elsewhere ? `${it} was cancelled` : 'Cancelled'}. ${charged} and saw no numbers.`
  return `${it} gave no numbers. ${job.failure ? variantFailedWhy(job.failure) : REASON_NOT_RECORDED} ${charged}.`
}

/** What an opened hold-out was charged: only the one that was asked for and paid apart. */
export const openedCost = (h: HoldOut, unit: Unit): string | null =>
  h.job?.status === 'completed' && h.opened?.variantId === h.job.variantId ? exactPrice(h.job.cost, unit) : null

/** The hold-out in one line, for a phone: the check before it opens. */
export function holdOutLine(h: HoldOut, runId: string, variantId: string): string {
  if (!h.applied) return 'No hold-out in this run'
  const job = openJob(h)
  if (job) return job.status === 'queued' ? 'Waiting to start' : 'Running'
  if (noNumbersWhy(h, variantId) && !h.job) return NO_HOLDOUT_NUMBERS.title
  if (h.status === 'opened') return openedElsewhere(h, runId) ? 'Opened by another run' : 'Opened'
  return h.months ? `${h.months} months kept apart · not opened` : 'Kept apart · not opened'
}

/** Read before another variant is kept: the hold-out already asked for does not move with the choice. */
export function keepMeanwhile(h: HoldOut, variantId: string): string | null {
  const job = openJob(h)
  if (!job || job.variantId === variantId) return null
  const name = shortVariant(job.variantId)
  return `The hold-out of ${name} is ${doing(job)} and stays with ${name}.`
}

/* ---------- asking ---------- */

/** What the person reads before paying, under the price: one fact a line. `set`: the run has other variants, which the opening also stops. */
export function askFacts(h: HoldOut, ask: HoldOutAsk, set: boolean): readonly string[] {
  const days = h.from && h.to ? formatDayRange(h.from, h.to) : null
  const until = ask.until ? formatFullMoment(ask.until) : null
  return [
    days ? `Months kept apart: ${days}.` : null,
    h.seenBefore ? SEEN_BEFORE.line : null,
    'The numbers show when it ends, and these months then count as seen.',
    onlyOpening(set),
    'It uses the newest version of the program, which may not be the one your test used.',
    overLimit(ask),
    'If it gives no numbers, you are not charged.',
    until ? `The data of this test is kept until ${until}. After that it can’t be asked for again.` : null,
  ].filter((fact): fact is string => fact !== null)
}

/** The price and the time, for the dialog's sentence: "1.3 coins and takes about 20 minutes". */
export const askPrice = (cost: number, ask: HoldOutAsk, unit: Unit): string => `${exactPrice(cost, unit)}${takes(ask) ? ` and takes ${takes(ask)}` : ''}`

/**
 * Why the hold-out did not start, said in the dialog. `again`: the same press can still go through. `cost`: the price
 * now. `lost`: no answer says whether it started, so the page reads the hold-out until it does.
 */
export type AskProblem = Readonly<{ text: string; again: boolean; cost?: number; lost?: true; /** Nothing goes on without signing in again: the way there is offered with it. */ signIn?: true }>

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

const NEVER_TWICE = 'Asking again never charges twice.'
const LOST = `This page is reading it again. ${NEVER_TWICE}`

/** A refusal of every run (its allowance, its storage, its plan), or an answer that did not come. */
export function askFailed({ code, reason }: Pick<ModelLabError, 'code' | 'reason'>): AskProblem {
  if (code === 'quota') return { text: `${reason && Object.hasOwn(NOT_ENOUGH, reason) ? NOT_ENOUGH[reason] : NOT_ENOUGH.quota_exhausted} You were not charged.`, again: false }
  if (code === 'forbidden') return { text: 'Your account can’t start it. You were not charged.', again: false }
  if (code === 'unauthenticated') return { text: 'Your session ended. Sign in again, then ask.', again: false, signIn: true }
  if (code === 'rate-limited') return { text: 'Too many requests. You were not charged; wait a little, then ask again.', again: true }
  // The request may have gone through before the answer was lost, and a server in between also answers "not available":
  // neither says that nothing started. The same variant then answers with the job it already has, or with its numbers.
  if (code === 'unavailable') return { text: `The service is not available now, so it may or may not have started. ${LOST}`, again: true, lost: true }
  if (code === 'upstream') return { text: `No answer came back, so it may have started. ${LOST}`, again: true, lost: true }
  return { text: 'It couldn’t start. You were not charged.', again: false }
}
/**
 * After a lost answer, what the page has read since: nothing started yet, or it can no longer read. When it did start
 * the page is read again whole, and says where the hold-out stands in the place of this.
 */
export function lostRead(stopped: PollStop | null): AskProblem {
  if (stopped === 'signed-out') return { text: 'No answer came back, and your session ended. Sign in again to see whether it started.', again: false, lost: true, signIn: true }
  if (stopped === 'gone') return { text: 'No answer came back, and this page can no longer read the run. Reload it to see whether it started.', again: false, lost: true }
  return { text: `This page read it again, and nothing has started so far. ${NEVER_TWICE}`, again: true, lost: true }
}

/** Reads that find nothing started before the page stops asking: a request lives 35 seconds at most (`lib/platform-client.ts`), and one read comes every two. */
export const LOST_READS = 30

/* ---------- before the test: the quote ---------- */

/** The quote's hold-out, or null when there is none to show: not kept, not served, or a shape this page cannot read. */
export function quoteHoldOut(quote: Pick<Quote, 'holdout'>): QuoteHoldOut | null {
  const h = quote.holdout
  if (!h || typeof h !== 'object' || typeof h.from !== 'string' || typeof h.to !== 'string') return null
  return Number.isFinite(h.least) && Number.isFinite(h.most) && h.least > 0 && h.most >= h.least ? h : null
}
