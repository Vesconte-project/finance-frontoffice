import type { HoldOut, HoldOutAsk, HoldOutJob, HoldOutOpening, HoldOutResults, NotScored, Quote } from '../contract'
import { fixtureId } from './random'
import { withoutHoldOutNumbers } from './test-periods'
import { daysAgoIso } from './world'

/*
 * The hold-out as its own step (ENG-504), as finance-backend answers it: what can be asked, why not, and the
 * last job. `absent` is a backend that runs it inside the main test, as production does today.
 */

/**
 * `ask`: nothing asked yet. `bare`: the same, with no guess of the time and no last day. `long`: its guess is over the time limit.
 * `stored`: an older run, whose numbers open free. `queued`, `running`, `cancelling`: a job that stays so.
 * `failed`, `unrecorded` (no reason stored), `cancelled`: how the last one ended. `opened`: it gave its numbers.
 * `price`: the price changes between the page and the press. `overtaken`, `overtaken-ended`: another run opened the same
 * months while this one ran, and the platform then takes no numbers of it. `elsewhere`: another run opened them, and none was
 * asked for here. `gone`: the results of the run expired, with nothing asked.
 */
export const HOLDOUT_STEPS = ['absent', 'ask', 'bare', 'long', 'stored', 'queued', 'running', 'cancelling', 'failed', 'unrecorded', 'cancelled', 'opened', 'price', 'overtaken', 'overtaken-ended', 'elsewhere', 'gone'] as const
export type HoldOutStepFixture = (typeof HOLDOUT_STEPS)[number]

/** Seconds after it was asked: a worker takes it, and it ends. A cancel takes the worker two seconds. */
const STARTS_AT = 2
const ENDS_AT = 6
const STOPS_IN = 2
export const HOLDOUT_PRICE = 1.3
const PRICE_AFTER = 1.4
const PAID_IN_RUN = 0.6
/** The longest a hold-out may run: two hours. */
const LIMIT_SECONDS = 7200

/** `stands`: a scenario's job, which stays as it is until it is cancelled or another is asked for. */
export type FixtureHoldOutJob = Readonly<{ id: string; variantId: string; cost: number; askedAt: number; stands: HoldOutJob['status'] | null; neverStarts: boolean; failure: NotScored | null; cancelledAt: number | null }>

const statusAt = (job: FixtureHoldOutJob, at: number): HoldOutJob['status'] => {
  if (job.stands) return job.stands
  const seconds = (at - job.askedAt) / 1000
  if (job.neverStarts || seconds < STARTS_AT) return 'queued'
  return seconds < ENDS_AT ? 'running' : job.failure ? 'failed' : 'completed'
}

/** The job as served now. A job that waits is cancelled at once; one that runs, when its worker stops. */
export function servedJob(job: FixtureHoldOutJob, now: number): HoldOutJob {
  const before = statusAt(job, job.cancelledAt ?? now)
  const status = job.cancelledAt === null ? before : before === 'queued' || now >= job.cancelledAt + STOPS_IN * 1000 ? 'cancelled' : 'running'
  const open = status === 'queued' || status === 'running'
  return {
    id: job.id, variantId: job.variantId, status, askedAt: new Date(job.askedAt).toISOString(),
    cancelRequested: open && job.cancelledAt !== null,
    cost: open || status === 'completed' ? job.cost : 0,
    failure: status === 'failed' ? job.failure : null,
  }
}

/** When a job that completed ended: the moment its numbers were opened. */
export const endedAt = (job: FixtureHoldOutJob): number => (job.stands ? job.askedAt : job.askedAt + ENDS_AT * 1000)

/** The job a scenario starts with, asked for twenty minutes ago; none when nothing was asked. */
export function scenarioJob(step: HoldOutStepFixture, testId: string, variantId: string, now: number): FixtureHoldOutJob | null {
  const stands = step === 'cancelling' || step === 'overtaken' ? 'running' : step === 'unrecorded' || step === 'overtaken-ended' ? 'failed' : step === 'opened' ? 'completed' : step === 'queued' || step === 'running' || step === 'failed' || step === 'cancelled' ? step : null
  if (!stands) return null
  const askedAt = now - 20 * 60_000
  return {
    id: fixtureId(`holdout:${testId}:${step}`), variantId, cost: HOLDOUT_PRICE, askedAt, stands, neverStarts: false,
    failure: step === 'failed' ? withoutHoldOutNumbers([variantId])[0] : step === 'overtaken-ended' ? { ...withoutHoldOutNumbers([variantId])[0], failureCode: 'already_opened_elsewhere', failureStage: 'results' } : null,
    // Far ahead: the worker of this scenario never answers the cancel.
    cancelledAt: step === 'cancelling' ? now + 86_400_000 : null,
  }
}

export function newJob(testId: string, variantId: string, cost: number, now: number, ends: Readonly<{ failure: NotScored | null; neverStarts: boolean }>): FixtureHoldOutJob {
  return { id: fixtureId(`holdout:${testId}:${now}`), variantId, cost, askedAt: now, stands: null, cancelledAt: null, ...ends }
}

export function servedAsk(step: HoldOutStepFixture, variantId: string, priceMoved: boolean): HoldOutAsk {
  const until = daysAgoIso(-12)
  if (step === 'stored') return { variantId, stored: true, cost: null, estimatedSeconds: null, limitSeconds: null, mayNotFinish: null, until }
  // The limit goes with the guess: without one, the platform sends neither.
  if (step === 'bare') return { variantId, stored: false, cost: HOLDOUT_PRICE, estimatedSeconds: null, limitSeconds: null, mayNotFinish: null, until: null }
  if (step === 'long') return { variantId, stored: false, cost: HOLDOUT_PRICE, estimatedSeconds: 9000, limitSeconds: LIMIT_SECONDS, mayNotFinish: true, until }
  return { variantId, stored: false, cost: priceMoved ? PRICE_AFTER : HOLDOUT_PRICE, estimatedSeconds: 1210, limitSeconds: LIMIT_SECONDS, mayNotFinish: false, until }
}

/** The run whose opening stands in the `overtaken` scenarios. */
export const OTHER_RUN = fixtureId('test:another-run')

/** A receipt from before the step: the run paid for its hold-out inside its main test, on a line of its own. */
export const withPaidHoldOut = (receipt: Quote): Quote => ({ ...receipt, total: Math.round((receipt.total + PAID_IN_RUN) * 1000) / 1000, lines: [...receipt.lines, { key: 'holdout', label: 'Hold-out · sealed pass', amount: PAID_IN_RUN, note: 'Kept apart until opened once' }] })

const round = (x: number, digits: number) => Number(x.toFixed(digits))
/**
 * Every figure the worker sends for a hold-out (finance-research-orchestrator `platform_holdout.metrics`), under its own
 * names and scales: returns in percent, the difference in points, and most of them a second time as fractions.
 */
export function workerFigures({ net, points, sharpe }: Readonly<{ net: number | null; points: number | null; sharpe: number | null }>): Readonly<Record<string, number | null>> {
  const benchmark = net === null || points === null ? null : net - points
  const fraction = (x: number | null) => (x === null ? null : round(x / 100, 6))
  return {
    netReturn: net === null ? null : round(net, 4), benchmarkReturn: benchmark === null ? null : round(benchmark, 4), excessPoints: points === null ? null : round(points, 4),
    totalReturn: fraction(net), benchmarkTotalReturn: fraction(benchmark), excessReturn: fraction(points),
    annualizedReturn: fraction(net), annualizedVolatility: 0.1384, sharpe, sortino: sharpe === null ? null : round(sharpe * 1.42, 4), maxDrawdown: -0.0873,
    hitRateDaily: 0.5299, avgGrossExposure: 0.9612, avgTurnover: 0.0418, totalCost: 0.0053,
  }
}

/** The months kept apart by the run whose content expired, and the numbers its hold-out gave. */
const EXPIRED_MONTHS = { months: 12, from: '2025-10-01', to: '2026-09-30' } as const
export const EXPIRED_VARIANT = 'v002'
export const EXPIRED_NUMBERS: HoldOutResults = { variantId: EXPIRED_VARIANT, tradingDays: 251, metrics: workerFigures({ net: 3.12, points: 1.4, sharpe: 0.42 }), enginesChanged: false }

/** The hold-out of a run whose content expired: what was opened stays, a job goes on, and nothing more can be asked. */
export function expiredHoldOut(testId: string, job: HoldOutJob | null, openedBy: string, numbers: HoldOutResults | null): HoldOut {
  const base = { applied: true, ...EXPIRED_MONTHS, seenBefore: false, notScored: [], ask: null, askUnavailable: job?.status === 'queued' || job?.status === 'running' ? 'holdout_running' : 'results_expired', job }
  if (job?.status !== 'completed') return { status: 'sealed', reason: 'not_opened', ...base, opened: null, results: null }
  const opened: HoldOutOpening = { testId, variantId: job.variantId, keepIndex: 1, openedBy, openedAt: job.askedAt, from: EXPIRED_MONTHS.from, to: EXPIRED_MONTHS.to, configurationsSeen: 3, seenBefore: false }
  return { status: 'opened', reason: 'opened_once', ...base, opened, results: numbers }
}
