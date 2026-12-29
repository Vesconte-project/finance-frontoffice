import { AUDIT_METRICS, AUDIT_STATUSES, AUDIT_TESTS, CHECK_SCALES, CLAIM_CHECKS, EXECUTION_MODES, STRESS_CHECKS, STRESS_REASONS, ModelLabError, ROW_FILTERS, ROW_FILTER_REASONS, ROW_FILTER_UNAVAILABLE, SIGNAL_BUCKETS, SIGNAL_CONTRACT, SIGNAL_NOT_EXERCISED, SIGNAL_NOT_EXERCISED_REASONS, SIGNAL_UNAVAILABLE, TIMING_AT, TIMING_ROLES, TIMING_PARTS, TIMING_RESOLUTIONS, TIMING_INSTANT_FIELDS, BAR_SESSIONS, BAR_CLOSES, TIME_UNITS, type TimingClock, type AuditTest, type CheckFamilies, type CheckFamily, type DetailRowFilter, type FamilyCheck, type GuardChecks, type HoldOut, type HoldOutJob, type HoldOutJobStatus, type JointBar, type NotScored, type PreflightFinding, type OverfitProbability, type PickedForward, type QuoteRefusal, type SetResults, type StageCounts, type StressBlock, type DetailTiming, type LeakageAudit, type ReturnBasis, type SignalBar, type SignalHorizon, type SignalInterval, type SignalNotExercised, type SignalStair, type SignalTest, type SignalTicker, type TestResults, type TimingInput, type TimingStop, type UnscoredTail, type Variant, type VariantDetail } from './contract'
import { readCheckSummary } from './check-summary'
import { MISSING_REASON } from '../missing-value'
import { readJob } from './jobs'
import { readResultBlocks } from './result-blocks'
import { withRunContext } from './run-context'
import { servedSettingText } from './calendar-days'
import { withDatedBy, withHoldOutDays } from './counted-days'
import { readReasonCode, withPeriodReason, withTestPeriods } from './test-periods'


/** The word for a part the viewer's plan does not see: the same as a locked block's tag (one term per thing). */
export const PLAN_LOCKED_WORD = 'Locked · plan'

/**
 * Test results: the check made where they enter the frontoffice, the words for
 * what the platform could not provide, and how variants are grouped on a chart.
 * Nothing here fills a gap: a missing number stays missing.
 */

type Json = Record<string, unknown>

function fail(): never {
  throw new ModelLabError('upstream')
}

function isRecord(value: unknown): value is Json {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}

const isText = (value: unknown): value is string => typeof value === 'string'
const isNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value)
const isCount = (value: unknown): value is number => isNumber(value) && Number.isInteger(value) && value >= 0

/** `null` is an answer; a key that is absent is a different contract and is refused. */
function orNull(value: unknown, check: (item: unknown) => boolean): void {
  if (value !== null && !check(value)) fail()
}

function listOf(value: unknown, check: (item: unknown) => boolean): boolean {
  return Array.isArray(value) && value.every(check)
}

function checkAxes(dates: unknown, ...series: unknown[]): void {
  if (!Array.isArray(dates) || dates.length === 0) fail()
  for (const line of series) if (line !== null && (line as unknown[]).length !== dates.length) fail()
}

function checkReasons(value: unknown): void {
  if (!isRecord(value) || !Object.values(value).every(isText)) fail()
}

function checkFeature(value: unknown): asserts value is Json {
  if (!isRecord(value) || !isText(value.status) || !isText(value.reason)) fail()
}

/* ---------- run envelope and guards (finance-backend #145) ---------- */

const GUARD_IDS = new Set(['inputs_known_before_use', 'traded_after_signal', 'costs_charged', 'benchmark_priced_every_day', 'period_used_vs_asked', 'snapshot_by_content_hash'])
const GUARD_SCALES = new Set(['audit_failures', 'trades', 'days', 'boundaries', 'hashes', 'sessions'])
const LAYERS = new Set(['data', 'prediction', 'signal', 'portfolio'])
const isInt = (value: unknown): value is number => isNumber(value) && Number.isInteger(value)
const dayOrNull = (value: unknown) => value === null || (isText(value) && /^\d{4}-\d{2}-\d{2}$/.test(value))
const intOrNull = (value: unknown) => value === null || isInt(value)
const textOrNull = (value: unknown) => value === null || isText(value)
const numOrNull = (value: unknown) => value === null || isNumber(value)
const countOrNull = (value: unknown) => value === null || isCount(value)
const isDay = (value: unknown) => isText(value) && /^\d{4}-\d{2}-\d{2}/.test(value)

const period = (value: unknown) => isRecord(value) && dayOrNull(value.start) && dayOrNull(value.end)
const counts = (value: unknown) => value === null || (isRecord(value) && isCount(value.completed) && isCount(value.failed))

function checkReceipt(value: unknown): void {
  if (value === null) return
  if (!isRecord(value)) fail()
  for (const key of ['configHash', 'definitionHash', 'executionConfigHash', 'datasetSha256', 'lifecycleRevision', 'backendCodeSha']) if (!textOrNull(value[key])) fail()
  if (!dayOrNull(value.datasetCutoff) || !intOrNull(value.seed)) fail()
  if (value.engineShas !== null && !(isRecord(value.engineShas) && Object.values(value.engineShas).every(textOrNull))) fail()
}

/** A variant's envelope; `undefined` is an older backend and is left as it is. */
function checkVariantEnvelope(value: unknown): void {
  if (value === undefined || value === null) return
  if (!isRecord(value) || (value.kind !== 'strategy_backtest' && value.kind !== 'signal_test') || !listOf(value.layers, (l) => isText(l) && LAYERS.has(l))) fail()
  if (value.panelShape !== null && value.panelShape !== 'single_asset_timing' && value.panelShape !== 'basket') fail()
  const a = value.assumptions
  if (!isRecord(a) || !textOrNull(a.benchmarkSymbol) || !textOrNull(a.executionMode)) fail()
  if (a.benchmarkType !== null && a.benchmarkType !== 'price' && a.benchmarkType !== 'total_return' && a.benchmarkType !== 'cash') fail()
  if (a.costsEnabled !== null && typeof a.costsEnabled !== 'boolean') fail()
  if (!numOrNull(a.transactionCostBps) || !numOrNull(a.slippageBps) || !numOrNull(a.cashRate)) fail()
  if (!period(value.requestedPeriod) || !period(value.effectivePeriod)) fail()
  const e = value.effectivePeriod as Json
  if (!countOrNull(e.tradingDays) || !countOrNull(e.entities)) fail()
  if (value.returnBasis !== 'price_return' && value.returnBasis !== 'total_return') fail()
  checkReceipt(value.receipt)
  checkReasons(value.unavailable)
}

const guard = (g: unknown) => isRecord(g) && isText(g.id) && GUARD_IDS.has(g.id) && g.family === 'guard'
  && (g.state === 'holds' || g.state === 'does_not_hold' || g.state === 'not_evaluated' || g.state === 'not_applicable')
  && intOrNull(g.value) && isInt(g.threshold) && (g.comparison === 'eq' || g.comparison === 'gte')
  && isText(g.scale) && GUARD_SCALES.has(g.scale) && countOrNull(g.sampleSize) && isText(g.evidence)
  // A guard the platform did not evaluate, or that does not apply (N-decisions §8), says why and
  // carries no value; one it judged has a value and no reason.
  && (g.state === 'not_evaluated' || g.state === 'not_applicable' ? isText(g.reason) && g.value === null : g.reason === null && g.value !== null)

/** Guard checks v1, as a run and a model card (the guards at the first keep) serve them. */
export function isGuardChecks(value: unknown): value is GuardChecks {
  return isRecord(value) && value.version === 1 && listOf(value.guards, guard)
}

function checkGuards(value: unknown): void {
  if (value === undefined || value === null) return
  if (!isGuardChecks(value)) fail()
}

function checkTestEnvelope(value: unknown): void {
  if (value === undefined || value === null) return
  if (!isRecord(value) || (value.operator !== 'single' && value.operator !== 'sweep')) fail()
  const l = value.ledger
  if (!isRecord(l) || !intOrNull(l.trialIndexInThesis) || !isCount(l.setSize) || !counts(l.thesis) || !counts(l.family)) fail()
  checkReasons(value.unavailable)
}

/* ---------- intervals and the chance line (finance-backend #148) ---------- */

/** A served number, or null with its reason; an interval only around a point, lower first. */
const estimate = (e: unknown) => {
  if (!isRecord(e) || !numOrNull(e.point) || !textOrNull(e.pointUnavailable) || !textOrNull(e.intervalUnavailable)) return false
  if ((e.point === null) !== isText(e.pointUnavailable)) return false
  if (e.interval90 === null) return isText(e.intervalUnavailable)
  return e.point !== null && e.intervalUnavailable === null && Array.isArray(e.interval90) && e.interval90.length === 2
    && isNumber(e.interval90[0]) && isNumber(e.interval90[1]) && e.interval90[0] <= e.interval90[1]
}

/** A variant's intervals; `undefined` is an older backend and is left as it is. */
function checkIntervals(value: unknown): void {
  if (value === undefined || value === null) return
  if (!isRecord(value) || (value.version !== 1 && value.version !== 2) || value.method !== 'stationary_block_bootstrap' || value.meanBlockLengthRule !== 'ceil_cube_root_trading_days') fail()
  // v2 (finance-backend, ENG-346 coverage): the range is read at a tail below 5%, from 2 to 12 blocks.
  if (value.version === 2) {
    if (value.intervalRule !== 'expanded_percentile') fail()
    if (!(value.independentBlocks === null || (isNumber(value.independentBlocks) && value.independentBlocks >= 2 && value.independentBlocks <= 12))) fail()
    if (!(value.intervalTail === null || (isNumber(value.intervalTail) && value.intervalTail > 0 && value.intervalTail <= 0.05))) fail()
  }
  if (!isInt(value.seed) || !isCount(value.resamples) || !countOrNull(value.meanBlockLengthDays)) fail()
  const n = value.effectiveN
  if (!isRecord(n) || !countOrNull(n.tradingDays) || !countOrNull(n.labelHorizonDays) || !countOrNull(n.independentHorizonWindows)) fail()
  checkReasons(n.unavailable)
  if (!estimate(value.netReturn) || !estimate(value.excessPoints) || !estimate(value.sharpe)) fail()
}

const probability = (p: unknown) => p === null || (isNumber(p) && p >= 0 && p <= 1)
const chanceScope = (s: unknown) => isRecord(s) && countOrNull(s.completedTrials) && isCount(s.trialSharpeObservations)
  && numOrNull(s.trialSharpeVariance) && numOrNull(s.expectedBestSharpe) && textOrNull(s.reason)
  && probability(s.deflatedSharpeProbability) && textOrNull(s.probabilityUnavailable)
  // A missing line or probability says why.
  && (s.expectedBestSharpe !== null || isText(s.reason))
  && (s.deflatedSharpeProbability !== null || isText(s.probabilityUnavailable))

function checkChanceLine(value: unknown): void {
  if (value === undefined || value === null) return
  if (!isRecord(value) || value.version !== 1 || value.assumption !== 'assuming independent trials' || !isNumber(value.nullSharpe)) fail()
  if (!chanceScope(value.thesis) || !chanceScope(value.family)) fail()
}

function checkVariant(variant: unknown, sharedDates: unknown, sharedBenchmark: unknown): void {
  if (!isRecord(variant) || !isText(variant.id) || !isRecord(variant.values)) fail()
  checkVariantEnvelope(variant.envelope)
  checkGuards(variant.checks)
  checkIntervals(variant.intervals)
  for (const key of ['excessPoints', 'netReturn', 'sharpe', 'hitRate']) orNull(variant[key], isNumber)
  orNull(variant.series, (v) => listOf(v, isNumber))
  orNull(variant.dates, (v) => listOf(v, isText))
  orNull(variant.benchmarkSeries, (v) => listOf(v, isNumber))
  orNull(variant.benchmarkSymbol, isText)
  orNull(variant.benchmarkDaysMissing, isCount)
  orNull(variant.benchmarkDaysTotal, isCount)
  checkReasons(variant.unavailable)
  // ENG-374, additive: absent on an older backend; served, a fall is 0 or below, and a null says why.
  if (variant.worstFall !== undefined) {
    if (variant.worstFall === null) {
      if (!isText((variant.unavailable as Json).worstFall)) fail()
    } else if (!isNumber(variant.worstFall) || variant.worstFall > 0) fail()
  }
  const dates = variant.dates ?? sharedDates
  const benchmark = variant.benchmarkSeries ?? sharedBenchmark
  // A line without its dates cannot be placed in time.
  if (variant.series !== null || benchmark !== null) checkAxes(dates, variant.series, benchmark)
}

/**
 * The variant kept from this set (B2.6), or null. A keep the page cannot read is
 * treated as no keep rather than failing the results: it only adds a ring.
 */
export function keptVariantId(results: TestResults): string | null {
  const kept: unknown = results.kept
  if (!isRecord(kept) || !isText(kept.variantId)) return null
  return results.variants.some((v) => v.id === kept.variantId) ? kept.variantId : null
}

/** A variant as the pages name it: "v3" for `v003`. */
export const shortVariant = (id: string): string => id.replace(/^v0*/, 'v')

const HOLDOUT_STATUSES = new Set(['not_available', 'sealed', 'opened'])
const HOLDOUT_JOB_STATUSES: readonly HoldOutJobStatus[] = ['queued', 'running', 'completed', 'failed', 'cancelled']

/** An opening as the platform serves it (`HoldoutOpening`); false when any field is off. An older backend names no run once that run is deleted. */
function isHoldOutOpening(o: unknown): boolean {
  return isRecord(o) && textOrNull(o.testId) && textOrNull(o.variantId) && (o.keepIndex === null || isCount(o.keepIndex)) && isText(o.openedBy) && isText(o.openedAt) && !Number.isNaN(Date.parse(o.openedAt))
    && isDay(o.from) && isDay(o.to) && isCount(o.configurationsSeen) && typeof o.seenBefore === 'boolean'
}

/** Why one variant has no hold-out numbers (ENG-1695); false when any field is off. A null reason always says why it is null. */
export function isNotScored(row: unknown): boolean {
  return isRecord(row) && isText(row.variantId) && textOrNull(row.failureCode) && textOrNull(row.failureStage) && textOrNull(row.failureReason)
    && isRecord(row.unavailable) && Object.values(row.unavailable).every(isText) && (row.failureReason !== null || isText(row.unavailable.failureReason))
}

const isHoldOutResults = (r: unknown): r is Json =>
  isRecord(r) && isText(r.variantId) && (r.tradingDays === null || isCount(r.tradingDays)) && isRecord(r.metrics) && Object.values(r.metrics).every((m) => m === null || isNumber(m))

/**
 * The hold-out (B3.1, finance-backend #162): strict on what it reads, additive on the rest.
 * The fields after `applied` may be absent (older backends); present, each must fit. A known
 * status must agree with them: `sealed` and `opened` keep dates apart, and `opened` names its
 * opening. An unknown status keeps the old answer's shape and is shown as not readable.
 */
function checkHoldOut(value: unknown): void {
  checkFeature(value)
  if (typeof value.applied !== 'boolean') fail()
  if (value.months !== undefined && value.months !== null && !isCount(value.months)) fail()
  for (const key of ['from', 'to'] as const) if (value[key] !== undefined && value[key] !== null && !isDay(value[key])) fail()
  if (value.seenBefore !== undefined && value.seenBefore !== null && typeof value.seenBefore !== 'boolean') fail()
  if (value.opened !== undefined && value.opened !== null && !isHoldOutOpening(value.opened)) fail()
  if (value.notScored !== undefined && !listOf(value.notScored, isNotScored)) fail()
  if (value.results !== undefined && value.results !== null && !isHoldOutResults(value.results)) fail()
  if (!HOLDOUT_STATUSES.has(value.status as string)) return
  if (value.status !== 'not_available' && (value.applied !== true || !isDay(value.from) || !isDay(value.to))) fail()
  if (value.status === 'opened' && !isRecord(value.opened)) fail()
}

/* What can be asked and the last job (ENG-504), each read alone: absent stays absent, a shape that does not fit is null and offers nothing, never a failed page. */

const isMoment = (value: unknown): value is string => isText(value) && !Number.isNaN(Date.parse(value))

/** A price goes with a job of its own, and none with stored numbers, which open free. */
function isHoldOutAsk(ask: unknown): boolean {
  return isRecord(ask) && isText(ask.variantId) && typeof ask.stored === 'boolean' && (ask.stored ? ask.cost === null : isNumber(ask.cost) && ask.cost > 0)
    && (ask.estimatedSeconds === null || (isNumber(ask.estimatedSeconds) && ask.estimatedSeconds >= 0)) && (ask.mayNotFinish === null || typeof ask.mayNotFinish === 'boolean') && (ask.until === null || isMoment(ask.until))
}

/** The jobs of the platform are written `canceled`, its runs and this job `cancelled`: one word here. */
export function readHoldOutJobStatus(value: unknown): HoldOutJobStatus | null {
  const status = value === 'canceled' ? 'cancelled' : value
  return HOLDOUT_JOB_STATUSES.find((known) => known === status) ?? null
}

function readHoldOutJob(job: unknown): HoldOutJob | null {
  if (!isRecord(job) || !isText(job.id) || !isText(job.variantId) || !isMoment(job.askedAt) || typeof job.cancelRequested !== 'boolean' || !isNumber(job.cost) || job.cost < 0) return null
  const status = readHoldOutJobStatus(job.status)
  // A reason that does not fit is one this page cannot read: the job still ended, and still cost what it says.
  return status && { id: job.id, variantId: job.variantId, status, askedAt: job.askedAt, cancelRequested: job.cancelRequested, cost: job.cost, failure: isNotScored(job.failure) ? (job.failure as unknown as NotScored) : null }
}

/** The longest it may run is said when it is known: absent stays absent, and anything but a length of time is not known. */
const withLimit = (ask: unknown): unknown => (isRecord(ask) && ask.limitSeconds !== undefined && !(isNumber(ask.limitSeconds) && ask.limitSeconds > 0) ? { ...ask, limitSeconds: null } : ask)

function withHoldOutStep(value: Record<string, unknown>): Record<string, unknown> {
  const { ask, askUnavailable, job, ...rest } = value
  const misfit = ask !== undefined && ask !== null && !isHoldOutAsk(ask)
  return {
    ...rest,
    ...(ask === undefined ? {} : { ask: misfit ? null : withLimit(ask) }),
    ...(misfit ? { askUnavailable: 'detail_part_unreadable' } : askUnavailable === undefined ? {} : { askUnavailable: askUnavailable === null || isText(askUnavailable) ? askUnavailable : 'detail_part_unreadable' }),
    ...(job === undefined ? {} : { job: readHoldOutJob(job) }),
  }
}

/** Whether another program measured the hold-out (ENG-504): absent stays absent, and anything but yes or no is not known. */
const withEnginesChanged = (results: Record<string, unknown>): Record<string, unknown> =>
  results.enginesChanged === undefined || typeof results.enginesChanged === 'boolean' ? results : { ...results, enginesChanged: null }

/** The numbers of one hold-out, with their test periods (ENG-1570) and days (ENG-1723) read alone. */
const withNumbersParts = (results: Record<string, unknown>): Record<string, unknown> => withEnginesChanged(withHoldOutDays(withTestPeriods(results)))

/**
 * How often these months were opened, and the other variants' hold-outs (ENG-504 part E), each read alone: absent stays
 * absent, a count that does not fit is not known, a row without a readable opening is left out, and numbers that do not
 * fit are not served.
 */
function withLooks(value: Record<string, unknown>): Record<string, unknown> {
  const { looks, others, ...rest } = value
  const rows = Array.isArray(others) ? others.filter((o): o is Json => isRecord(o) && isHoldOutOpening(o.opened)) : []
  return {
    ...rest,
    ...(looks === undefined ? {} : { looks: isCount(looks) ? looks : null }),
    ...(others === undefined ? {} : { others: rows.map((o) => ({ opened: o.opened, results: isHoldOutResults(o.results) ? withNumbersParts(o.results) : null })) }),
  }
}

/** An older backend answers with the opening of another run, or of a deleted one: this run's hold-out is not opened by it, and `seenBefore` says that the dates were seen. */
const withOwnOpening = (value: Record<string, unknown>, runId: unknown): Record<string, unknown> =>
  value.status === 'opened' && isRecord(value.opened) && value.opened.testId !== runId ? { ...value, status: 'sealed', reason: 'not_opened', opened: null, results: null } : value

/** The hold-out of the run `runId` as served, with its step, its looks and its numbers' parts read alone. */
function withSealedParts(value: unknown, runId: unknown): unknown {
  if (!isRecord(value)) return value
  const step = withOwnOpening(withLooks(withHoldOutStep(value)), runId)
  return isRecord(step.results) ? { ...step, results: withNumbersParts(step.results) } : step
}

/** The `hold_out` of an opening's answer, read as on the results. */
export function parseHoldOut(value: unknown, runId: string): HoldOut {
  checkHoldOut(value)
  return withSealedParts(value, runId) as HoldOut
}

/* ---------- stage counts and honest set results (finance-backend #164, #173; R5 G1, G2, D6) ---------- */

const STAGE_COUNT_KEYS = ['variants', 'data', 'features', 'labels', 'trainings', 'predictions', 'ruleSets', 'simulations', 'evaluations', 'distinctVariants'] as const
const variantGroups = (x: unknown) => listOf(x, (g) => listOf(g, isText))

/** Distinct work by stage, or null when absent or not in the served shape. Never fails a page. */
export function readStageCounts(value: unknown): StageCounts | null {
  if (!isRecord(value) || value.version !== 1 || !STAGE_COUNT_KEYS.every((k) => isCount(value[k])) || !variantGroups(value.duplicates)) return null
  return value as unknown as StageCounts
}

/**
 * The warnings stored with a run (ENG-600): the `warn` findings of its receipt, as the quote
 * gave them before it ran (finance-backend #238, the survivorship notice among them), in the
 * stored order and with the stored words. The receipt is read as a record only, so an entry
 * without a title or a detail is left out, and an older receipt without findings has none.
 */
export function storedWarnings(receipt: unknown): PreflightFinding[] {
  if (!isRecord(receipt) || !Array.isArray(receipt.findings)) return []
  return receipt.findings
    .filter((f): f is Json => isRecord(f) && f.severity === 'warn' && isText(f.title) && f.title.trim() !== '' && isText(f.detail))
    .map((f) => ({ severity: 'warn' as const, title: f.title as string, detail: f.detail as string, fix: null }))
}

/** The quote's refusal (#166), or null; a reason or group the page cannot read is no refusal. */
export function readQuoteRefusal(value: unknown): QuoteRefusal | null {
  if (!isRecord(value) || !isText(value.reason) || !variantGroups(value.groups)) return null
  return value as unknown as QuoteRefusal
}

const setEstimate = (e: unknown) => isRecord(e) && numOrNull(e.point)
  && (e.interval90 === null || (Array.isArray(e.interval90) && e.interval90.length === 2 && isNumber(e.interval90[0]) && isNumber(e.interval90[1]) && e.interval90[0] <= e.interval90[1]))
const pickedForward = (p: unknown) => isRecord(p) && isText(p.method) && isText(p.firstStep) && isText(p.switchingCosts) && isCount(p.switches)
  && listOf(p.picks, (x) => isRecord(x) && isDay(x.fromDate) && isText(x.variantId)) && (p.series === null || listOf(p.series, isNumber))
  && (p.stepDays === undefined || countOrNull(p.stepDays)) && setEstimate(p.netReturn) && setEstimate(p.sharpe)
/** Set results v2 (ENG-346 coverage): the picked-forward line states its expanded percentile. */
const pickedForwardV2 = (p: unknown) => pickedForward(p) && isRecord(p) && p.intervalRule === 'expanded_percentile'
  && countOrNull(p.labelHorizonDays) && isNumber(p.independentBlocks) && p.independentBlocks >= 2 && p.independentBlocks <= 12
  && isNumber(p.intervalTail) && p.intervalTail > 0 && p.intervalTail <= 0.05
const overfit = (o: unknown) => isRecord(o) && unit(o.probability) && numOrNull(o.medianLogit)
const jointBar = (j: unknown) => isRecord(j) && isNumber(j.barSharpe) && isText(j.bestVariantId) && isNumber(j.bestSharpe) && typeof j.clearsBar === 'boolean' && (j.pValue === undefined || unitOrNull(j.pValue))

/** The set's honest results, or null when absent or not in the served shape. Each part is read alone. */
export function readSetResults(value: unknown): SetResults | null {
  if (!isRecord(value) || (value.version !== 1 && value.version !== 2) || !isText(value.baseVariantId) || !isCount(value.distinctResults)) return null
  if (!textOrNull(value.keptVariantId) || typeof value.keptPickedAfterResults !== 'boolean') return null
  const unavailable: Record<string, string> = isRecord(value.unavailable) ? Object.fromEntries(Object.entries(value.unavailable).filter(([, v]) => isText(v))) as Record<string, string> : {}
  const part = <T,>(key: 'pickedForward' | 'overfitProbability' | 'jointBar', ok: (x: unknown) => boolean): T | null => {
    const x = value[key]
    if (x === null || x === undefined) return null
    if (ok(x)) return x as T
    unavailable[key] = 'detail_part_unreadable'
    return null
  }
  return {
    version: value.version,
    baseVariantId: value.baseVariantId,
    distinctResults: value.distinctResults,
    keptVariantId: (value.keptVariantId as string | null) ?? null,
    keptPickedAfterResults: value.keptPickedAfterResults,
    pickedForward: part<PickedForward>('pickedForward', value.version === 2 ? pickedForwardV2 : pickedForward),
    overfitProbability: part<OverfitProbability>('overfitProbability', overfit),
    jointBar: part<JointBar>('jointBar', jointBar),
    unavailable,
  }
}

/** The ledger's counted trials (#173) when each is a count; otherwise they are left out and the old counts stand. */
function ledgerScope(value: unknown): unknown {
  if (!isRecord(value)) return value
  const extra = ['distinctServedResults', 'unservedCompletedSlots', 'searchTrials', 'countedTrials'] as const
  if (extra.every((k) => value[k] === undefined || countOrNull(value[k]))) return value
  return Object.fromEntries(Object.entries(value).filter(([k]) => !(extra as readonly string[]).includes(k)))
}

/** The new parts, each read alone: a part that does not fit is null with `detail_part_unreadable`, never a failed page. */
function withSetParts(value: Json): Json {
  const unavailable = { ...(value.unavailable as Record<string, string>) }
  const out: Json = { ...value }
  if (value.stageCounts !== undefined) {
    out.stageCounts = readStageCounts(value.stageCounts)
    if (value.stageCounts !== null && out.stageCounts === null) unavailable.stageCounts = 'detail_part_unreadable'
  }
  if (value.setResults !== undefined) {
    out.setResults = readSetResults(value.setResults)
    if (value.setResults !== null && out.setResults === null) unavailable.setResults = 'detail_part_unreadable'
  }
  const env = value.envelope
  if (isRecord(env) && isRecord(env.ledger)) {
    out.envelope = { ...env, ledger: { ...env.ledger, thesis: ledgerScope(env.ledger.thesis), family: ledgerScope(env.ledger.family) } }
  }
  out.unavailable = unavailable
  return out
}

/** The platform's answer, already in camelCase. A shape that does not fit is `upstream`. */
export function parseTestResults(value: unknown): TestResults {
  if (!isRecord(value)) fail()
  if (!isText(value.id) || !isText(value.thesisId) || !isText(value.statement)) fail()
  if (value.status !== 'completed' && value.status !== 'expired') fail()
  if (!listOf(value.dimensions, (d) => isRecord(d) && isText(d.id) && isText(d.label) && Array.isArray(d.values) && listOf(d.labels, isText))) fail()
  orNull(value.dates, (v) => listOf(v, isText))
  orNull(value.benchmarkSeries, (v) => listOf(v, isNumber))
  orNull(value.receipt, isRecord)
  checkReasons(value.unavailable)
  checkHoldOut(value.holdOut)
  checkFeature(value.grids)
  checkTestEnvelope(value.envelope)
  checkChanceLine(value.chanceLine)
  if (!Array.isArray(value.variants)) fail()
  if (value.status === 'completed' && value.variants.length === 0) fail()
  if (value.status === 'expired' && (value.variants.length !== 0 || value.dates !== null || value.benchmarkSeries !== null)) fail()
  if (value.benchmarkSeries !== null && value.dates !== null) checkAxes(value.dates, value.benchmarkSeries)
  for (const variant of value.variants) checkVariant(variant, value.dates, value.benchmarkSeries)
  // B2.3 (finance-backend #158): absent from older backends; the codes are the backend's closed `/fail` set, shown as words or not at all.
  if (value.failedVariants !== undefined && !listOf(value.failedVariants, (f) => isRecord(f) && isText(f.variantId) && isText(f.failureCode) && textOrNull(f.failureStage))) fail()
  return withPeriods(withJobs(withSettingWords(withSetParts(value)))) as unknown as TestResults
}

/** The compared settings, with the lengths in calendar days in the site's words (`servedSettingText`). */
function withSettingWords(value: Json): Json {
  return { ...value, dimensions: (value.dimensions as Json[]).map((d) => ({ ...d, labels: (d.labels as string[]).map((label) => servedSettingText(d.id as string, label)) })) }
}

/** ENG-1570: each variant's test periods, the hold-out's, and why a failed variant's training stopped. */
function withPeriods(value: Json): Json {
  const failed = value.failedVariants as Json[] | undefined
  return {
    ...value,
    variants: (value.variants as Json[]).map(withTestPeriods),
    holdOut: withSealedParts(value.holdOut, value.id),
    ...(failed ? { failedVariants: failed.map((f) => (readReasonCode(f.failureReason) === f.failureReason ? f : { ...f, failureReason: null })) } : {}),
  }
}

/** The additive `job` (N-decisions §1) on the run and each variant: null when absent or not a job word, never a failed page. */
function withJobs(value: Json): Json {
  const variants = (value.variants as Json[]).map((v) => ({ ...v, job: readJob(v.job) }))
  return { ...value, job: readJob(value.job), variants }
}

const SERIES_KEYS = ['netEquity', 'grossEquity', 'benchmarkEquity', 'drawdown', 'grossExposure', 'netExposure', 'turnover', 'cost'] as const
const FINDINGS = new Set(['benchmark_days_missing', 'rows_dropped_before_training', 'regime_suppressed_rows', 'regime_reduced_rows'])

function periodRow(row: unknown, key: 'month' | 'year'): boolean {
  if (!isRecord(row) || !isNumber(row.netReturn) || !numOrNull(row.benchmarkReturn) || !numOrNull(row.excessPoints)) return false
  if (!isCount(row.days) || !isDay(row.firstDate) || !isDay(row.lastDate)) return false
  if (key === 'month') return isText(row.month)
  return isNumber(row.year) && numOrNull(row.grossReturn) && numOrNull(row.costPoints) && numOrNull(row.costDragPoints)
}

const episode = (row: unknown) => isRecord(row) && isDay(row.peakDate) && isDay(row.troughDate) && (row.recoveryDate === null || isDay(row.recoveryDate))
  && isNumber(row.depth) && isCount(row.daysDown) && countOrNull(row.daysToRecover)
const finding = (row: unknown) => isRecord(row) && isText(row.code) && FINDINGS.has(row.code) && isCount(row.count) && countOrNull(row.of)
const fold = (row: unknown) => isRecord(row) && isCount(row.foldIndex) && isDay(row.trainStart) && isDay(row.trainEnd) && isDay(row.testStart) && isDay(row.testEnd)
  && isText(row.status) && countOrNull(row.trainRows) && countOrNull(row.testRows)
const foldMetric = (row: unknown) => isRecord(row) && countOrNull(row.foldIndex) && textOrNull(row.split) && textOrNull(row.entityId) && isText(row.metricName) && numOrNull(row.metricValue)
const importance = (row: unknown) => isRecord(row) && isCount(row.foldIndex) && isText(row.feature) && isNumber(row.importance) && isText(row.source)
const scenario = (row: unknown) => isRecord(row) && isNumber(row.transactionCostBps) && isNumber(row.slippageBps)
  && ['totalReturn', 'annualizedReturn', 'maxDrawdown', 'costDragPoints', 'sharpe', 'sortino', 'avgTurnover'].every((k) => numOrNull(row[k]))
const action = (row: unknown) => isRecord(row) && isText(row.column) && textOrNull(row.value) && isCount(row.rows)
const unit = (x: unknown) => isNumber(x) && x >= 0 && x <= 1
const unitOrNull = (x: unknown) => x === null || unit(x)
const pair = (row: unknown) => isRecord(row) && isText(row.metricName) && numOrNull(row.inSample) && numOrNull(row.outOfSample) && numOrNull(row.gap)
  // The gap exists exactly when both sides do.
  && (row.gap === null) === (row.inSample === null || row.outOfSample === null)
const predictionFold = (row: unknown) => fold(row) && isRecord(row) && unitOrNull(row.baseRateInSample) && unitOrNull(row.baseRateOutOfSample) && listOf(row.metrics, pair)
const importanceRange = (row: unknown) => isRecord(row) && isText(row.feature) && isText(row.source) && isCount(row.foldsReported) && row.foldsReported > 0
  && isNumber(row.median) && isNumber(row.min) && isNumber(row.max) && row.min <= row.median && row.median <= row.max && countOrNull(row.signKeptFolds)
const bin = (row: unknown) => isRecord(row) && unit(row.lower) && unit(row.upper) && isCount(row.count) && unitOrNull(row.meanPredicted) && unitOrNull(row.observedFrequency)
  // An empty bin has no means; a filled one has both.
  && (row.count === 0) === (row.meanPredicted === null) && (row.meanPredicted === null) === (row.observedFrequency === null)
const reliability = (r: unknown) => isRecord(r) && listOf(r.bins, bin) && isCount(r.count) && isCount(r.skippedRows) && isCount(r.folds) && unit(r.baseRate)
  // ENG-664: absent on an older backend.
  && (r.rowsWithoutProbability === undefined || isCount(r.rowsWithoutProbability)) && (r.rowsWithoutLabel === undefined || isCount(r.rowsWithoutLabel))

/** The prediction block, version 1. Absent (an older backend) is allowed; another version is not. */
function checkPrediction(value: unknown): void {
  if (value === undefined || value === null) return
  if (!isRecord(value) || value.version !== 1) fail()
  orNull(value.folds, (v) => listOf(v, predictionFold))
  orNull(value.importanceRanges, (v) => listOf(v, importanceRange))
  orNull(value.importanceFolds, isCount)
  orNull(value.reliability, reliability)
}
const trainingRows = (row: unknown) => isRecord(row) && Object.values(row).every(countOrNull)

/**
 * One variant in full, as `GET …/tests/{id}/variants/{variant}` serves it (camelCase).
 * A shape that does not fit is `upstream`; a daily column must have one value per date.
 */
export function parseVariantDetail(value: unknown): VariantDetail {
  if (!isRecord(value) || !isText(value.id) || !isText(value.thesisId) || !isText(value.variantId)) fail()
  if (value.status !== 'completed' && value.status !== 'expired') fail()
  orNull(value.values, isRecord)
  orNull(value.returnBasis, (v) => v === 'price_return' || v === 'total_return')
  orNull(value.matchesLabelBasis, (v) => typeof v === 'boolean')
  orNull(value.benchmarkSymbol, isText)
  orNull(value.dates, (v) => listOf(v, isDay))
  orNull(value.series, isRecord)
  if (isRecord(value.series)) {
    for (const key of SERIES_KEYS) orNull(value.series[key], (v) => listOf(v, isNumber))
    const lines = SERIES_KEYS.map((key) => (value.series as Json)[key]).filter((line) => line !== null)
    if (lines.length) checkAxes(value.dates, ...lines)
  }
  orNull(value.monthly, (v) => listOf(v, (row) => periodRow(row, 'month')))
  orNull(value.calendarYears, (v) => listOf(v, (row) => periodRow(row, 'year')))
  orNull(value.drawdownEpisodes, (v) => listOf(v, episode))
  orNull(value.drawdownEpisodeCount, isCount)
  if (!listOf(value.findings, finding)) fail()
  orNull(value.folds, (v) => listOf(v, fold))
  orNull(value.foldMetrics, (v) => listOf(v, foldMetric))
  orNull(value.importance, (v) => listOf(v, importance))
  orNull(value.trainingRows, trainingRows)
  orNull(value.costGrid, (v) => listOf(v, scenario))
  orNull(value.signalActions, (v) => listOf(v, action))
  checkPrediction(value.prediction)
  checkReasons(value.unavailable)
  // The Checks tally (FV-41): absent stays absent, null keeps its reason, a misfit is unavailable; never thrown.
  const summary = readCheckSummary(value.checkSummary, isRecord(value.unavailable) ? value.unavailable.checkSummary : undefined, 'checkSummary' in value)
  return withBlocks(withRunContext(withPhase4(withPeriodReasons(withTestPeriods(withDatedBy({ ...value, job: readJob(value.job), checkSummary: summary })))))) as unknown as VariantDetail
}

/** Each period's `reason` in the two lists that carry it (ENG-1570). */
function withPeriodReasons(value: Json): Json {
  const read = (rows: unknown) => (Array.isArray(rows) ? (rows as Json[]).map(withPeriodReason) : rows)
  const prediction = value.prediction
  return { ...value, folds: read(value.folds), ...(isRecord(prediction) ? { prediction: { ...prediction, folds: read(prediction.folds) } } : {}) }
}

/** The report's block list, read alone: absent stays absent; a list that is not one, or a block that does not fit, is `detail_part_unreadable`. */
function withBlocks(value: Json): Json {
  const read = readResultBlocks(value.blocks)
  if (read === undefined) return value
  const out: Json = { ...value, blocks: read?.blocks ?? [] }
  if (!read || read.dropped) out.unavailable = { ...(value.unavailable as Record<string, string>), blocks: 'detail_part_unreadable' }
  return out
}

/* ---------- Phase 4 members (finance-backend #149 timing and rows by filter, #152 leakage audit) ---------- */

/*
 * These three are read field by field and never break the page: a key that is absent
 * is an older backend and stays absent; a member whose shape does not fit, or that
 * carries a value outside a set the backend declares closed, becomes null with
 * `detail_part_unreadable` in `unavailable`, and the rest of the run still shows. The
 * page never labels a value it does not know. Only the backend's open text (audit
 * reasons, decision policy, time zone, config paths) accepts any string.
 */

class Unreadable extends Error {}
function no(): never {
  throw new Unreadable()
}
const boolOrNull = (value: unknown) => value === null || typeof value === 'boolean'
const reasons = (value: unknown): Record<string, string> => {
  if (value === undefined) return {}
  if (!isRecord(value) || !Object.values(value).every(isText)) no()
  return value as Record<string, string>
}
const need = (ok: boolean) => (ok ? undefined : no())
const oneOf = (set: readonly string[], value: unknown) => isText(value) && set.includes(value)
const oneOfOrNull = (set: readonly string[], value: unknown) => value === null || oneOf(set, value)

/* v2 (R6 C4): an instant always carries its offset, and only a `second`-resolution field may hold one, so a date is never read as a precise instant. */
const INSTANT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/
const LOCAL_TIME = /^([01]\d|2[0-3]):[0-5]\d$/
const FREQUENCY = /^[1-9]\d{0,3}(s|m|h|d|w)$/

function readStop(value: unknown, version: number): TimingStop | null {
  if (value === null) return null
  if (!isRecord(value) || !isInt(value.session) || !oneOf(TIMING_AT, value.at) || !isText(value.source)) no()
  if (version === 1) return value as unknown as TimingStop
  need(oneOfOrNull(TIMING_PARTS, value.part) && oneOf(TIMING_RESOLUTIONS, value.resolution))
  need(value.instant === null || (value.resolution === 'second' && isText(value.instant) && INSTANT.test(value.instant)))
  return value as unknown as TimingStop
}

function readClock(value: unknown): TimingClock {
  if (!isRecord(value) || !oneOfOrNull(TIMING_PARTS, value.part) || !oneOf(TIMING_RESOLUTIONS, value.resolution) || !isText(value.source)) no()
  need(value.localTime === null || (isText(value.localTime) && LOCAL_TIME.test(value.localTime)))
  need(textOrNull(value.timezone) && (value.localTime === null) === (value.timezone === null))
  return value as unknown as TimingClock
}

function readTimingInput(value: unknown, version: number): TimingInput {
  if (!isRecord(value) || !isText(value.name) || !oneOf(TIMING_ROLES, value.role)) no()
  return {
    name: value.name as string,
    role: value.role as TimingInput['role'],
    measured: readStop(value.measured, version),
    published: readStop(value.published, version),
    used: readStop(value.used, version),
    traded: readStop(value.traded, version),
    unavailable: reasons(value.unavailable),
  }
}

function readTimingV2(v: Json): Pick<DetailTiming, 'bar' | 'timeUnit' | 'instants'> {
  const bar = v.bar
  if (!isRecord(bar) || !isText(bar.frequency) || !FREQUENCY.test(bar.frequency) || !oneOf(BAR_SESSIONS, bar.session) || !oneOf(BAR_CLOSES, bar.close) || !isText(bar.source)) no()
  need(oneOf(TIME_UNITS, v.timeUnit))
  if (!isRecord(v.instants)) no()
  const instants = v.instants as Json
  return {
    bar: bar as unknown as DetailTiming['bar'],
    timeUnit: v.timeUnit as DetailTiming['timeUnit'],
    instants: Object.fromEntries(TIMING_INSTANT_FIELDS.map((field) => [field, readClock(instants[field])])) as DetailTiming['instants'],
  }
}

export function readTiming(value: unknown): DetailTiming {
  if (!isRecord(value) || (value.version !== 1 && value.version !== 2)) no()
  const v = value as Json
  const version = value.version as 1 | 2
  for (const key of ['featureLagSessions', 'signalToReturnLagSessions', 'labelHorizonSessions']) need(intOrNull(v[key]))
  need(oneOfOrNull(EXECUTION_MODES, v.executionMode))
  for (const key of ['decisionTimePolicy', 'decisionTimezone']) need(textOrNull(v[key]))
  for (const key of ['strictAvailability', 'failClosedMissingTimestamp']) need(boolOrNull(v[key]))
  if (v.inputs !== null && !Array.isArray(v.inputs)) no()
  return {
    ...(v as unknown as DetailTiming),
    ...(version === 2 ? readTimingV2(v) : {}),
    inputs: v.inputs === null ? null : (v.inputs as unknown[]).map((input) => readTimingInput(input, version)),
    sources: reasons(v.sources),
    unavailable: reasons(v.unavailable),
  }
}

export function readRowsByFilter(value: unknown): DetailRowFilter[] {
  if (!Array.isArray(value)) no()
  return (value as unknown[]).map((row) => {
    if (!isRecord(row) || !oneOf(ROW_FILTERS, row.filter) || !oneOf(ROW_FILTER_REASONS, row.reason) || !oneOfOrNull(ROW_FILTER_UNAVAILABLE, row.unavailable ?? null)) no()
    const r = row as Json
    for (const key of ['rowsIn', 'rowsOut', 'dropped']) need(countOrNull(r[key]))
    return {
      filter: r.filter as DetailRowFilter['filter'],
      rowsIn: r.rowsIn as number | null,
      rowsOut: r.rowsOut as number | null,
      dropped: r.dropped as number | null,
      reason: r.reason as DetailRowFilter['reason'],
      unavailable: (r.unavailable ?? null) as DetailRowFilter['unavailable'],
    }
  })
}

const QUANTILES = ['q01', 'q05', 'q50', 'q95', 'q99'] as const

function readAuditTest(value: unknown): AuditTest {
  if (!isRecord(value) || !oneOf(AUDIT_TESTS, value.test) || !oneOf(AUDIT_STATUSES, value.status)) no()
  const t = value as Json
  for (const key of ['shiftDays', 'seed']) need(intOrNull(t[key]))
  for (const key of ['nRows', 'nFolds', 'nDraws']) need(countOrNull(t[key]))
  for (const key of ['observed', 'baseline', 'chance', 'pValue', 'skillRetained']) need(numOrNull(t[key]))
  need(oneOfOrNull(AUDIT_METRICS, t.metric) && textOrNull(t.reason) && boolOrNull(t.caught))
  const n = t.null
  if (n !== null) {
    if (!isRecord(n) || !isNumber(n.mean) || !numOrNull(n.std)) no()
    const q = (n as Json).quantiles
    if (q !== null && !(isRecord(q) && QUANTILES.every((k) => isNumber(q[k])))) no()
    if ((n as Json).draws !== null && !listOf((n as Json).draws, isNumber)) no()
  }
  return { ...(t as unknown as AuditTest), unavailable: reasons(t.unavailable) }
}

export function readLeakageAudit(value: unknown): LeakageAudit {
  if (!isRecord(value) || !isInt(value.version) || !isRecord(value.counts) || !Array.isArray(value.tests)) no()
  const c = (value as Json).counts as Json
  if (!isCount(c.tests) || !isCount(c.evaluated) || !isCount(c.notAvailable)) no()
  return { version: value.version as number, counts: { tests: c.tests as number, evaluated: c.evaluated as number, notAvailable: c.notAvailable as number }, tests: ((value as Json).tests as unknown[]).map(readAuditTest) }
}

/* ---------- stress (finance-backend B2.4) and check families (B2.5, #163) ---------- */

const SCENARIOS = ['base', 'costs_x2', 'delay_1d'] as const
const stressReason = (value: unknown) => oneOfOrNull(STRESS_REASONS, value)

export function readStress(value: unknown): StressBlock {
  if (!isRecord(value) || value.version !== 1 || !Array.isArray(value.scenarios) || !Array.isArray(value.subPeriods) || !isRecord(value.breakEven)) no()
  const v = value as Json
  for (const row of v.scenarios as unknown[]) {
    if (!isRecord(row) || !oneOf(SCENARIOS, row.scenario) || !isNumber(row.transactionCostBps) || !isNumber(row.slippageBps) || !stressReason(row.reason)) no()
    const r = row as Json
    need(intOrNull(r.delayDays) && countOrNull(r.days) && dayOrNull(r.firstDate) && dayOrNull(r.lastDate))
    for (const key of ['netReturn', 'annualizedReturn', 'sharpe', 'maxDrawdown', 'costDragPoints', 'benchmarkReturn', 'excessPoints']) need(numOrNull(r[key]))
  }
  const b = v.breakEven as Json
  need(numOrNull(b.costBps) && isNumber(b.assumedCostBps) && isNumber(b.gridMaxCostBps) && stressReason(b.reason))
  for (const row of v.subPeriods as unknown[]) {
    if (!isRecord(row) || !isInt(row.period) || !stressReason(row.reason)) no()
    const r = row as Json
    need(dayOrNull(r.firstDate) && dayOrNull(r.lastDate) && countOrNull(r.days))
    for (const key of ['netReturn', 'benchmarkReturn', 'excessPoints']) need(numOrNull(r[key]))
  }
  return value as unknown as StressBlock
}

const STATES = ['holds', 'unclear', 'does_not_hold', 'not_evaluated'] as const

function readFamilyCheck(value: unknown, family: string): FamilyCheck {
  if (!isRecord(value) || value.family !== family || !oneOf(STATES, value.state) || !oneOf(CHECK_SCALES, value.scale)) no()
  const c = value as Json
  need(oneOf(family === 'claim' ? CLAIM_CHECKS : STRESS_CHECKS, c.id))
  need(numOrNull(c.value) && isNumber(c.threshold) && isNumber(c.hurdle) && countOrNull(c.sampleSize) && countOrNull(c.trials) && isText(c.evidence) && textOrNull(c.reason))
  need(oneOf(['threshold', 'best_of_n_by_chance'], c.hurdleSource) && oneOf(['gt', 'gte', 'lt'], c.comparison) && oneOf(['interval', 'point', 'range'], c.basis))
  need(c.why === null || c.why === 'hurdle_rose_with_trials' || c.why === 'picked_after_results')
  const iv = c.interval90
  need(iv === null || (Array.isArray(iv) && iv.length === 2 && isNumber(iv[0]) && isNumber(iv[1]) && iv[0] <= iv[1]))
  // Not evaluated says why and has no state to draw on a track; a point judgement is never unclear.
  if (c.state === 'not_evaluated' && !isText(c.reason)) no()
  // A claim capped because its variant was picked after results (R5 D6) may be unclear on any basis.
  if (c.basis === 'point' && c.state === 'unclear' && c.why !== 'picked_after_results') no()
  return withHurdleScope(c) as unknown as FamilyCheck
}

/*
 * The luck hurdle's scope and both trial counts (founder decision 2026-12-07), additive on the
 * luck rows. Absent, the row is returned untouched (an older backend: judged on the thesis); a
 * field in the wrong shape reads as null and never refuses the row.
 */
const SCOPE_FIELDS: Readonly<Record<string, (x: unknown) => boolean>> = {
  hurdleScope: (x) => x === null || x === 'thesis' || x === 'family',
  thesisTrials: countOrNull,
  familyTrials: countOrNull,
}
function withHurdleScope(c: Json): Json {
  const bad = Object.keys(SCOPE_FIELDS).filter((k) => c[k] !== undefined && !SCOPE_FIELDS[k](c[k]))
  return bad.length ? { ...c, ...Object.fromEntries(bad.map((k) => [k, null])) } : c
}

function readFamily(value: unknown, family: string): CheckFamily {
  if (!isRecord(value) || value.family !== family || value.judgedOn !== 'test_periods' || typeof value.holdOutKept !== 'boolean' || !Array.isArray(value.checks)) no()
  const f = value as Json
  const n = f.counts
  if (!isRecord(n) || !['holds', 'doesNotHold', 'unclear', 'notEvaluated', 'checks'].every((k) => isCount(n[k]))) no()
  need(listOf(f.doesNotApply, (x) => isRecord(x) && isText(x.id) && isText(x.reason)) && listOf(f.notRequested, isText))
  need(f.pickedAfterResults === undefined || f.pickedAfterResults === null || typeof f.pickedAfterResults === 'boolean')
  return { ...(f as unknown as CheckFamily), checks: (f.checks as unknown[]).map((c) => readFamilyCheck(c, family)) }
}

export function readCheckFamilies(value: unknown): CheckFamilies {
  if (!isRecord(value) || value.version !== 1 || !isRecord(value.policy)) no()
  const v = value as Json
  const p = v.policy as Json
  need(oneOf(['quick', 'standard', 'thorough'], p.rigor) && oneOf(['admission', 'not_recorded_at_admission'], p.source) && isText(p.sha256))
  return {
    version: 1,
    policy: { rigor: p.rigor as CheckFamilies['policy']['rigor'], source: p.source as CheckFamilies['policy']['source'], sha256: p.sha256 as string },
    claim: readFamily(v.claim, 'claim'),
    stress: readFamily(v.stress, 'stress'),
    // Placebo is B4.1's slot: its checks get their own words when it is built; until then it reads as not built.
    placebo: null,
    unavailable: v.placebo === null ? reasons(v.unavailable) : { ...reasons(v.unavailable), placebo: 'detail_part_unreadable' },
  }
}
/* ---------- The signal test (kind K1, finance-backend B4.3 `SignalTestBlock`) ---------- */

/*
 * Read part by part: a part that does not fit (`method`, `horizons`, `staircase` or the closed
 * `doesNotApply`) becomes null with `detail_part_unreadable` under its own key in the block's
 * `unavailable`, and the other parts still show. One bad horizon or bar nulls its whole part:
 * all of `horizons`, or all of `staircase`. A reason outside the closed set becomes
 * `detail_part_unreadable` for that one value. Another contract version is the whole block.
 */
const correlation = (x: unknown) => isNumber(x) && x >= -1 && x <= 1
const correlationOrNull = (x: unknown) => x === null || correlation(x)
const signalDay = (value: unknown) => value === null || (isText(value) && /^\d{4}-\d{2}-\d{2}$/.test(value))

/** Null, or a served pair, lower first. Any other shape is not one this page knows how to draw. */
function readInterval(value: unknown): SignalInterval | null {
  if (value === null) return null
  if (!Array.isArray(value) || value.length !== 2 || !isNumber(value[0]) || !isNumber(value[1]) || value[0] > value[1]) no()
  return [value[0], value[1]]
}

function readTicker(value: unknown): SignalTicker {
  if (!isRecord(value) || !isText(value.ticker) || !correlationOrNull(value.rankIc) || !isCount(value.observations) || !isCount(value.independentWindows)) no()
  if (!signalDay(value.firstDate) || !signalDay(value.lastDate)) no()
  const v = value as Json
  return { ticker: v.ticker as string, rankIc: v.rankIc as number | null, observations: v.observations as number, independentWindows: v.independentWindows as number, firstDate: v.firstDate as string | null, lastDate: v.lastDate as string | null }
}

function readHorizon(value: unknown): SignalHorizon {
  if (!isRecord(value) || !isCount(value.horizonDays) || !correlationOrNull(value.rankIc) || !isCount(value.observations) || !isCount(value.independentWindows)) no()
  const v = value as Json
  need(signalDay(v.firstDate) && signalDay(v.lastDate) && numOrNull(v.topMinusBottom) && correlationOrNull(v.monotonicity) && Array.isArray(v.tickers))
  return {
    horizonDays: v.horizonDays as number,
    rankIc: v.rankIc as number | null,
    rankIcInterval: readInterval(v.rankIcInterval),
    observations: v.observations as number,
    independentWindows: v.independentWindows as number,
    firstDate: v.firstDate as string | null,
    lastDate: v.lastDate as string | null,
    topMinusBottom: v.topMinusBottom as number | null,
    topMinusBottomInterval: readInterval(v.topMinusBottomInterval),
    monotonicity: v.monotonicity as number | null,
    tickers: (v.tickers as unknown[]).map(readTicker),
  }
}

function readBar(value: unknown, bucket: number): SignalBar {
  if (!isRecord(value) || value.bucket !== bucket || !unit(value.lowerPercentile) || !unit(value.upperPercentile) || !isCount(value.observations) || !isCount(value.dates)) no()
  const v = value as Json
  const stats = [v.meanForwardReturn, v.medianForwardReturn, v.hitRate]
  need(numOrNull(v.meanForwardReturn) && numOrNull(v.medianForwardReturn) && unitOrNull(v.hitRate))
  // A bar has its three statistics or none.
  need(stats.every((x) => x === null) || stats.every((x) => x !== null))
  return {
    bucket,
    lowerPercentile: v.lowerPercentile as number,
    upperPercentile: v.upperPercentile as number,
    observations: v.observations as number,
    dates: v.dates as number,
    meanForwardReturn: v.meanForwardReturn as number | null,
    meanForwardReturnInterval: readInterval(v.meanForwardReturnInterval),
    medianForwardReturn: v.medianForwardReturn as number | null,
    hitRate: v.hitRate as number | null,
  }
}

function readStair(value: unknown): SignalStair {
  // Ten bars, buckets 1 to 10 in order: the staircase is drawn by position.
  if (!isRecord(value) || !isCount(value.horizonDays) || !Array.isArray(value.bars) || value.bars.length !== SIGNAL_BUCKETS) no()
  return { horizonDays: value.horizonDays as number, bars: (value.bars as unknown[]).map((bar, k) => readBar(bar, k + 1)) }
}

function readNotExercised(value: unknown): SignalNotExercised {
  if (!isRecord(value) || !listOf(value.layers, (l) => oneOf(SIGNAL_NOT_EXERCISED, l)) || !oneOf(SIGNAL_NOT_EXERCISED_REASONS, value.reason)) no()
  return { layers: value.layers as SignalNotExercised['layers'], reason: value.reason as SignalNotExercised['reason'] }
}

function readMethod(value: unknown): Readonly<Record<string, string | number>> {
  if (!isRecord(value) || !Object.values(value).every((x) => isText(x) || isInt(x))) no()
  return value as Record<string, string | number>
}

export function readSignalTest(value: unknown): SignalTest {
  if (!isRecord(value) || value.contract !== SIGNAL_CONTRACT) no()
  const v = value as Json
  const unavailable: Record<string, string> = {}
  for (const [key, reason] of Object.entries(reasons(v.unavailable))) unavailable[key] = oneOf(SIGNAL_UNAVAILABLE, reason) ? reason : 'detail_part_unreadable'
  const part = <T>(key: string, read: (x: unknown) => T): T | null => {
    try {
      return read(v[key])
    } catch (error) {
      if (!(error instanceof Unreadable)) throw error
      unavailable[key] = 'detail_part_unreadable'
      return null
    }
  }
  return {
    contract: SIGNAL_CONTRACT,
    method: part('method', readMethod),
    horizons: part('horizons', (x) => (Array.isArray(x) ? x.map(readHorizon) : no())),
    staircase: part('staircase', (x) => (Array.isArray(x) ? x.map(readStair) : no())),
    doesNotApply: part('doesNotApply', readNotExercised),
    unavailable,
  }
}

/** `unscored_tail` v1 (ENG-667): a reason the page does not know, or a count that is not one, is unreadable. */
function readUnscoredTail(value: unknown): UnscoredTail {
  if (!isRecord(value) || value.version !== 1) no()
  need(value.reason === null || value.reason === 'hold_out_cut' || value.reason === 'data_end')
  need(isDay(value.lastSession) && (value.lastBookedSession === null || isDay(value.lastBookedSession)) && (value.lastLabelledSession === null || isDay(value.lastLabelledSession)))
  need(isCount(value.sessionsWithoutReturn) && isCount(value.signalRowsWithoutReturn) && isCount(value.sessionsWithoutLabel) && isCount(value.predictionRowsWithoutLabel))
  const coverage = readTailCoverage(value)
  return { ...(value as unknown as UnscoredTail), ...(coverage ?? NO_TAIL_COVERAGE) }
}

const NO_TAIL_COVERAGE = { runEndSession: null, sessionsWithoutPrediction: null, withoutPredictionReason: null } as const

/**
 * The fold-plan part of `unscored_tail` (ENG-616), read alone: absent reads as null; null when
 * one of the three does not fit, so the rest of the block still shows and no count is guessed.
 */
function readTailCoverage(v: Json): Pick<UnscoredTail, 'runEndSession' | 'sessionsWithoutPrediction' | 'withoutPredictionReason'> | null {
  const runEndSession = v.runEndSession ?? null
  const sessionsWithoutPrediction = v.sessionsWithoutPrediction ?? null
  const withoutPredictionReason = v.withoutPredictionReason ?? null
  if (!(runEndSession === null || isDay(runEndSession))) return null
  if (!(sessionsWithoutPrediction === null || isCount(sessionsWithoutPrediction))) return null
  if (!(withoutPredictionReason === null || withoutPredictionReason === 'test_window_past_run_end')) return null
  return { runEndSession, sessionsWithoutPrediction, withoutPredictionReason } as Pick<UnscoredTail, 'runEndSession' | 'sessionsWithoutPrediction' | 'withoutPredictionReason'>
}

const PHASE4 = [['timing', readTiming], ['rowsByFilter', readRowsByFilter], ['leakageAudit', readLeakageAudit], ['signalTest', readSignalTest], ['stress', readStress], ['checkFamilies', readCheckFamilies], ['unscoredTail', readUnscoredTail]] as const

function withPhase4(value: Json): Json {
  const out: Json = { ...value }
  const unavailable: Record<string, string> = { ...(value.unavailable as Record<string, string>) }
  for (const [key, read] of PHASE4) {
    if (!(key in value) || value[key] === undefined) continue
    if (value[key] === null) continue
    try {
      out[key] = read(value[key])
      if (key === 'unscoredTail' && readTailCoverage(value[key] as Json) === null) unavailable['unscoredTail.coverage'] = 'detail_part_unreadable'
    } catch (error) {
      if (!(error instanceof Unreadable)) throw error
      out[key] = null
      unavailable[key] = 'detail_part_unreadable'
    }
  }
  out.unavailable = unavailable
  return out
}

/** The retention took it: one word for the run, its results and its receipt, whichever of them the code names. */
const REMOVED = { word: 'Removed', detail: 'Removed after its retention period.' } as const

/*
 * Why a value is missing, in two parts (FV-19): a reason of one to three words for
 * the dashed mark, and a short detail in the reader's words for its tip. The detail
 * says what is missing, never how the platform stores it (ENG-302 asked for the two
 * benchmark reasons; they are `benchmark_completeness_unknown` and `benchmark_series_invalid`).
 */
const REASONS: Readonly<Record<string, Readonly<{ word: string; detail: string }>>> = {
  benchmark_is_cash: { word: MISSING_REASON.notCalculated, detail: 'Compared with cash, which has no benchmark line.' },
  benchmark_completeness_unknown: { word: MISSING_REASON.notKnown, detail: 'Benchmark prices are not confirmed for every day.' },
  benchmark_days_missing: { word: MISSING_REASON.notCalculated, detail: 'The benchmark had days without a price.' },
  // The view of a finished run (ENG-1724, `run-view.ts` `missingText`, which adds the stock and the days).
  return_days_not_recorded: { word: MISSING_REASON.notRecorded, detail: 'This run is from before its days were kept.' },
  currency_choice_needed: { word: 'Choose a currency', detail: 'The stocks are in several currencies, so one must be chosen.' },
  currency_unknown: { word: MISSING_REASON.notKnown, detail: 'The currency of one stock is not known.' },
  no_rate: { word: MISSING_REASON.notKnown, detail: 'An exchange rate is missing on one of the days.' },
  fx_rates_unavailable: { word: MISSING_REASON.notAvailableNow, detail: 'The exchange rates cannot be read right now.' },
  prices_start_after_run: { word: MISSING_REASON.notKnown, detail: 'Its prices start after this test does.' },
  prices_end_before_run: { word: MISSING_REASON.notKnown, detail: 'Its prices end before this test does.' },
  prices_have_a_gap: { word: MISSING_REASON.notKnown, detail: 'Its prices have a gap inside this test.' },
  prices_do_not_match: { word: MISSING_REASON.notCalculated, detail: 'The prices held now do not match those of this run.' },
  policy_rate_not_held: { word: MISSING_REASON.notKnown, detail: 'There is no central bank rate here for this currency.' },
  policy_rate_starts_after_run: { word: MISSING_REASON.notKnown, detail: 'The central bank rate starts after this test does.' },
  policy_rate_has_a_gap: { word: MISSING_REASON.notKnown, detail: 'The central bank rate has a gap inside this test.' },
  policy_rate_not_known_yet: { word: MISSING_REASON.notKnown, detail: 'The central bank rate is not known yet to the end of this test.' },
  policy_rate_unavailable: { word: MISSING_REASON.notAvailableNow, detail: 'The central bank rates cannot be read right now.' },
  benchmark_series_invalid: { word: MISSING_REASON.notKnown, detail: 'The benchmark line does not match its total.' },
  benchmark_incomplete: { word: MISSING_REASON.notReported, detail: 'Some variants have no benchmark line.' },
  daily_series_incomplete: { word: MISSING_REASON.notReported, detail: 'Some variants have no daily series.' },
  variants_use_different_periods: { word: MISSING_REASON.notReported, detail: 'The variants cover different periods.' },
  variants_use_different_benchmarks_or_periods: { word: MISSING_REASON.notReported, detail: 'The variants use different benchmarks or periods.' },
  daily_series_not_exported: { word: MISSING_REASON.notReported, detail: 'The daily series was not kept for this run.' },
  daily_series_invalid: { word: MISSING_REASON.notKnown, detail: 'The daily series cannot be read.' },
  no_active_positions: { word: MISSING_REASON.notCalculated, detail: 'No held position to count.' },
  symbol_summary_invalid: { word: MISSING_REASON.notKnown, detail: 'The per-stock summary cannot be read.' },
  undefined_no_volatility: { word: MISSING_REASON.notCalculated, detail: 'Daily returns never moved, so the ratio has no value.' },
  no_activity: { word: MISSING_REASON.notCalculated, detail: 'The strategy never held a position.' },
  test_purged: REMOVED,
  not_recorded: { word: MISSING_REASON.notRecorded, detail: 'Not recorded for this run.' },
  not_built: { word: MISSING_REASON.notBuilt, detail: 'Not built yet.' },
  // The report page names this block but has no drawing for it yet.
  not_drawn: { word: MISSING_REASON.notBuilt, detail: 'Not drawn here yet.' },
  holdout_not_offered: { word: MISSING_REASON.notTested, detail: 'The platform does not offer a hold-out yet.' },
  // The variant detail route (finance-backend app/model_lab_detail.py).
  not_exported: { word: MISSING_REASON.notRecorded, detail: 'The engine did not export this for the run.' },
  export_invalid: { word: MISSING_REASON.notKnown, detail: 'The engine’s export cannot be read.' },
  equity_not_positive: { word: MISSING_REASON.notCalculated, detail: 'The value fell to zero, so periods have no base.' },
  benchmark_series_unavailable: { word: MISSING_REASON.notReported, detail: 'No benchmark line for this run.' },
  daily_gross_unavailable: { word: MISSING_REASON.notRecorded, detail: 'Returns before costs were not kept.' },
  daily_costs_unavailable: { word: MISSING_REASON.notRecorded, detail: 'Daily costs were not kept.' },
  // ENG-1000: gross exposure counts shorts, so a long-short run has no fair same-exposure benchmark.
  long_short_not_comparable: { word: MISSING_REASON.notCalculated, detail: 'A long-short run has no like-for-like benchmark.' },
  // FO-4: why a run context block is absent (finance-backend regimes, seed variance, benchmarks).
  no_market_context: { word: MISSING_REASON.notCalculated, detail: 'This run had no market condition to label.' },
  model_has_no_seed: { word: MISSING_REASON.notCalculated, detail: 'This model has no seed to change.' },
  seed_variance_off: { word: MISSING_REASON.notTested, detail: 'Other seeds were not asked for.' },
  benchmark_is_hypothesis: { word: MISSING_REASON.notCalculated, detail: 'The benchmark is part of the question here.' },
  not_in_run: { word: MISSING_REASON.notRecorded, detail: 'Other benchmarks were not priced for this run.' },
  // Read from the thesis's evidence, which covers its latest run only.
  // The variant detail read failed: nothing is known about what the run stored.
  detail_unread: { word: MISSING_REASON.notKnown, detail: 'This part of the run did not load.' },
  latest_run_only: { word: MISSING_REASON.notReported, detail: 'Served for the thesis’s latest run only.' },
  test_is_a_set: { word: MISSING_REASON.notCalculated, detail: 'This run was a set of variants; none is picked here.' },
  untested: { word: MISSING_REASON.notTested, detail: 'No run has finished yet.' },
  // The run envelope and its receipt (finance-backend #145, app/model_lab_envelope.py).
  envelope_not_served: { word: MISSING_REASON.notReported, detail: 'Not served for this run yet.' },
  // A part the viewer's plan does not see: the backend names the minimum plan of the part. An older
  // backend sends `internal_plan_required` for a part withheld from Free (served from Pro up) as well
  // as for the luck parts (internal only), so the words of that one name no plan.
  internal_plan_required: { word: PLAN_LOCKED_WORD, detail: 'Not shown on your plan.' },
  pro_plan_required: { word: PLAN_LOCKED_WORD, detail: 'Shown on the Pro plan and above.' },
  premium_plan_required: { word: PLAN_LOCKED_WORD, detail: 'Shown on the Premium plan and above.' },
  results_expired: REMOVED,
  durable_result_not_recorded: { word: MISSING_REASON.notRecorded, detail: 'This run kept no durable record.' },
  not_reported: { word: MISSING_REASON.notReported, detail: 'The engine did not report it.' },
  not_completed: { word: MISSING_REASON.notRecorded, detail: 'The run did not complete this part.' },
  bundle_unreadable: { word: MISSING_REASON.notKnown, detail: 'The stored results cannot be read.' },
  bundle_read_deadline: { word: MISSING_REASON.notKnown, detail: 'The stored results took too long to read.' },
  engine_default_not_recorded: { word: MISSING_REASON.notRecorded, detail: 'The engine’s default was not written down.' },
  entities_not_recorded: { word: MISSING_REASON.notRecorded, detail: 'The stocks used were not recorded.' },
  trial_index_not_recorded: { word: MISSING_REASON.notRecorded, detail: 'Runs before trial counting have no number.' },
  historical_outcome_not_recorded: { word: MISSING_REASON.notRecorded, detail: 'An older run has no recorded outcome.' },
  family_ingredients_not_recorded: { word: MISSING_REASON.notRecorded, detail: 'This run predates family counting.' },
  // Why a guard was not evaluated.
  audit_counts_not_recorded: { word: MISSING_REASON.notRecorded, detail: 'The look-ahead audits were not recorded.' },
  audit_counts_incomplete: { word: MISSING_REASON.notRecorded, detail: 'Some look-ahead audits have no count.' },
  audits_not_validated: { word: MISSING_REASON.notKnown, detail: 'The audits left rows unchecked.' },
  signal_execution_timestamps_not_exported: { word: MISSING_REASON.notRecorded, detail: 'Needs signal and trade times, not kept yet.' },
  cost_assumptions_not_recorded: { word: MISSING_REASON.notRecorded, detail: 'The cost settings were not recorded.' },
  daily_cost_reconciliation_not_exported: { word: MISSING_REASON.notRecorded, detail: 'Daily costs were not kept.' },
  no_turnover: { word: MISSING_REASON.notCalculated, detail: 'Nothing was traded, so no cost was due.' },
  benchmark_day_count_unverified: { word: MISSING_REASON.notKnown, detail: 'The benchmark’s day count does not match the run.' },
  period_boundaries_not_recorded: { word: MISSING_REASON.notRecorded, detail: 'The period asked or used was not recorded.' },
  snapshot_hash_not_recorded: { word: MISSING_REASON.notRecorded, detail: 'No content hash was recorded.' },
  // The resolved dataset and each stock's prices in it (finance-backend #207, `platform_datasets.dataset_facts`).
  cutoff_not_recorded: { word: MISSING_REASON.notRecorded, detail: 'The day this research data ends was not recorded.' },
  // Why the capabilities serve no dataset at all (top-level `unavailable.dataset`).
  dataset_not_published: { word: MISSING_REASON.notReported, detail: 'No research data is published.' },
  capabilities_unread: { word: MISSING_REASON.notLoaded, detail: 'The date did not load.' },
  dataset_unreadable: { word: MISSING_REASON.notKnown, detail: 'The research data cannot be read.' },
  not_in_dataset: { word: MISSING_REASON.notKnown, detail: 'This stock is not in the research data.' },
  first_day_not_recorded: { word: MISSING_REASON.notRecorded, detail: 'The first day of prices was not recorded.' },
  no_price_shard: { word: MISSING_REASON.notKnown, detail: 'The research data holds no prices for this stock.' },
  days_not_recorded: { word: MISSING_REASON.notRecorded, detail: 'The days with prices were not recorded.' },
  // A timing v2 bar the dataset declares in a form the contract refuses: served as the daily default (finance-backend `bar_of`).
  dataset_bars_unreadable: { word: MISSING_REASON.notKnown, detail: 'The data’s bars could not be read; shown as the daily default.' },
  // Phase 4 members of the variant detail (finance-backend #149, #152).
  detail_part_unreadable: { word: MISSING_REASON.notKnown, detail: 'This part of the run cannot be read.' },
  availability_not_exported: { word: MISSING_REASON.notRecorded, detail: 'When each input was published was not kept.' },
  counts_inconsistent: { word: MISSING_REASON.notKnown, detail: 'The counts do not add up.' },
  not_requested: { word: MISSING_REASON.notTested, detail: 'Asked for on thorough runs only.' },
  // An input-delay row whose run had no skill over chance to keep (finance-backend #152, `skill_retained`).
  no_skill_to_retain: { word: MISSING_REASON.notCalculated, detail: 'The run had no edge over chance to keep.' },
  // Intervals and the chance line (finance-backend #148, app/model_lab_statistics.py).
  too_few_trading_days: { word: MISSING_REASON.notCalculated, detail: 'Fewer than 30 days to resample.' },
  // Honest set results and stage counts (finance-backend #164, #173).
  single_variant: { word: MISSING_REASON.notCalculated, detail: 'One variant: nothing was picked.' },
  one_distinct_result: { word: MISSING_REASON.notCalculated, detail: 'Every variant gave the same result.' },
  base_variant_failed: { word: MISSING_REASON.notCalculated, detail: 'The base variant has no result.' },
  variant_dates_differ: { word: MISSING_REASON.notCalculated, detail: 'The variants do not share their days.' },
  too_few_trading_days_for_blocks: { word: MISSING_REASON.notCalculated, detail: 'Needs at least 210 days.' },
  stored_config_unreadable: { word: MISSING_REASON.notKnown, detail: 'The stored settings cannot be read.' },
  trading_day_limit_exceeded: { word: MISSING_REASON.notCalculated, detail: 'More than 4,096 days to resample.' },
  daily_returns_invalid: { word: MISSING_REASON.notKnown, detail: 'The daily returns cannot be read.' },
  daily_returns_unavailable: { word: MISSING_REASON.notRecorded, detail: 'Daily returns were not kept.' },
  benchmark_daily_returns_invalid: { word: MISSING_REASON.notKnown, detail: 'The benchmark’s daily returns cannot be read.' },
  undefined_bootstrap_resamples: { word: MISSING_REASON.notCalculated, detail: 'Some resampled paths have no value.' },
  nonfinite_estimate: { word: MISSING_REASON.notCalculated, detail: 'The value is too large to state.' },
  trading_days_not_recorded: { word: MISSING_REASON.notRecorded, detail: 'The day count was not recorded.' },
  label_horizon_not_recorded: { word: MISSING_REASON.notRecorded, detail: 'The horizon was not recorded.' },
  days_or_horizon_not_recorded: { word: MISSING_REASON.notRecorded, detail: 'Needs the day count and the horizon.' },
  completed_trial_count_unknown: { word: MISSING_REASON.notKnown, detail: 'The number of trials is not known.' },
  one_trial_null: { word: MISSING_REASON.notCalculated, detail: 'One trial: chance has nothing to pick from.' },
  trial_sharpe_variance_unavailable: { word: MISSING_REASON.notCalculated, detail: 'Needs two earlier trials with a Sharpe.' },
  no_kept_variant: { word: MISSING_REASON.notCalculated, detail: 'No variant of this set has been kept.' },
  // The prediction block (finance-backend #153, app/model_lab_prediction.py).
  prediction_not_served: { word: MISSING_REASON.notReported, detail: 'Not served for this run yet.' },
  bundle_v1: { word: MISSING_REASON.notRecorded, detail: 'Runs before the fuller export keep no folds.' },
  no_folds: { word: MISSING_REASON.notRecorded, detail: 'The engine recorded no folds.' },
  storage_unavailable: { word: MISSING_REASON.notLoaded, detail: 'The stored results did not load.' },
  no_importance: { word: MISSING_REASON.notRecorded, detail: 'The engine recorded no input weights.' },
  importance_sources_differ: { word: MISSING_REASON.notCalculated, detail: 'Folds measured weight in different ways.' },
  importance_unsigned: { word: MISSING_REASON.notRecorded, detail: 'Weights are sizes only; their direction was not kept.' },
  oof_predictions_not_exported: { word: MISSING_REASON.notRecorded, detail: 'No out-of-sample predictions were kept.' },
  probabilities_not_reported: { word: MISSING_REASON.notReported, detail: 'The model gave no probabilities.' },
  // ENG-696: every scored row still waits for its label (finance-backend `reliability`).
  labels_not_matured: { word: MISSING_REASON.notCalculated, detail: 'No prediction has a label yet.' },
  not_binary: { word: MISSING_REASON.notCalculated, detail: 'The target is not up or down.' },
  several_model_roles: { word: MISSING_REASON.notCalculated, detail: 'Predictions from more than one model.' },
  predictions_too_large: { word: MISSING_REASON.notCalculated, detail: 'Too many predictions to read here.' },
  // The platform reads the predictions of only a few runs at a time (finance-backend app/model_lab_stored_predictions.py).
  predictions_busy: { word: MISSING_REASON.notLoaded, detail: 'Other runs are being read right now. Open this page again in a minute.' },
  // What came first in a "Gain before loss" run (finance-backend app/model_lab_outcome.py, ENG-1061).
  not_this_job: { word: MISSING_REASON.notCalculated, detail: 'Only a “Gain before loss” run has a gain and a loss to reach.' },
  outcomes_not_exported: { word: MISSING_REASON.notRecorded, detail: 'This run did not keep the day each answer came.' },
  exchange_sessions_unavailable: { word: MISSING_REASON.notKnown, detail: 'The exchange’s trading days could not be read.' },
  deflated_sharpe_variance_undefined: { word: MISSING_REASON.notCalculated, detail: 'The daily returns give no spread to test.' },
  // Stress (finance-backend B2.4) and check families (B2.5, app/model_lab_checks.py).
  no_rows: { word: MISSING_REASON.notCalculated, detail: 'No days to simulate.' },
  simulation_failed: { word: MISSING_REASON.notCalculated, detail: 'The re-simulation failed.' },
  no_benchmark: { word: MISSING_REASON.notCalculated, detail: 'No benchmark to be ahead of.' },
  excess_negative_at_zero_cost: { word: MISSING_REASON.notCalculated, detail: 'Behind the benchmark even with no costs.' },
  beyond_grid: { word: MISSING_REASON.notCalculated, detail: 'Still ahead at the highest cost tried.' },
  too_few_days: { word: MISSING_REASON.notCalculated, detail: 'Too few days to split.' },
  intervals_not_served: { word: MISSING_REASON.notReported, detail: 'Needs the 90% range, not served here.' },
  chance_line_not_served: { word: MISSING_REASON.notReported, detail: 'Needs the chance line, not served here.' },
  no_interval: { word: MISSING_REASON.notCalculated, detail: 'Judged on the value; no range.' },
  too_few_seeds: { word: MISSING_REASON.notCalculated, detail: 'Needs at least 4 seeds.' },
  no_assumed_cost: { word: MISSING_REASON.notRecorded, detail: 'The run assumed no cost to multiply.' },
  model_seed_has_no_effect: { word: MISSING_REASON.notCalculated, detail: 'This model ignores its seed.' },
  check_policy_invalid: { word: MISSING_REASON.notKnown, detail: 'The criteria stored with the run do not match.' },
  check_policy_version_unknown: { word: MISSING_REASON.notKnown, detail: 'The criteria are a newer version.' },
  rigor_not_recorded: { word: MISSING_REASON.notRecorded, detail: 'The rigor was not recorded for this run.' },
  // A keep refused (finance-backend #155): the closed reasons.
  run_not_completed: { word: 'Not finished', detail: 'The run has not finished.' },
  guard_does_not_hold: { word: MISSING_REASON.notCalculated, detail: 'A guard does not hold.' },
  guard_not_evaluated: { word: MISSING_REASON.notKnown, detail: 'A guard was not evaluated.' },
  guards_incomplete: { word: MISSING_REASON.notReported, detail: 'The guards were not served.' },
  // The signal test (finance-backend B4.3, finance-ml-lab `signal_test.UNAVAILABLE_REASONS`).
  no_observations: { word: MISSING_REASON.notCalculated, detail: 'No rows fell here.' },
  insufficient_observations: { word: MISSING_REASON.notCalculated, detail: 'Too few rows or separate windows.' },
  constant_signal: { word: MISSING_REASON.notCalculated, detail: 'The input never changed here.' },
  constant_return: { word: MISSING_REASON.notCalculated, detail: 'The later returns never changed.' },
  intervals_not_built: { word: MISSING_REASON.notBuilt, detail: 'Ranges are not built for signal tests yet.' },
  // What a signal test never has (decision 5 of ENG-339): the durable row's reasons, which the
  // results route may serve in place of its generic `not_exported` (finance-backend #161).
  no_model_trained: { word: MISSING_REASON.notCalculated, detail: 'No model was trained in this run.' },
  no_model_audit: { word: MISSING_REASON.notCalculated, detail: 'No model, so no look-ahead audit ran.' },
  no_positions_simulated: { word: 'No positions', detail: 'No positions were simulated in this run.' },
  // Written by this site for a field that an older backend does not send (`NOT_SERVED`, run-index.ts and theses.ts).
  not_served: { word: MISSING_REASON.notKnown, detail: 'Not known on this page yet.' },
  distinct_dates_not_exported: { word: MISSING_REASON.notRecorded, detail: 'Only separate windows were counted, not days.' },
  bundle_unavailable: { word: MISSING_REASON.notKnown, detail: 'The stored results were not read when recorded.' },
  // ENG-367: the thesis read for the composer's run context failed.
  thesis_unread: { word: MISSING_REASON.notLoaded, detail: 'The thesis did not load.' },
  // ENG-892: the model cards' facts and one-variant price (finance-backend `model_lab_model_facts`, `per_model`).
  not_described: { word: MISSING_REASON.notKnown, detail: 'This model is not described yet.' },
  not_for_this_draft: { word: MISSING_REASON.notCalculated, detail: 'This model cannot run with this draft.' },
  // ENG-374: why a variant's worst fall is not in its durable record.
  series_invalid: { word: MISSING_REASON.notKnown, detail: 'The daily series cannot be read.' },
  durable_record_missing: { word: MISSING_REASON.notRecorded, detail: 'This run’s durable record has no figure for it.' },
  bundle_not_published: { word: MISSING_REASON.notKnown, detail: 'The results were not published when recorded.' },
  // The daily curve and the periods of a variant (finance-backend `model_lab_results`, `model_lab_envelope`).
  net_series_invalid: { word: MISSING_REASON.notKnown, detail: 'The daily returns do not match the run’s total.' },
  gross_series_invalid: { word: MISSING_REASON.notKnown, detail: 'The daily returns before costs do not match their total.' },
  daily_series_not_recorded: { word: MISSING_REASON.notRecorded, detail: 'The daily series was not kept for this run.' },
  period_schedule_not_recorded: { word: MISSING_REASON.notRecorded, detail: 'The test periods were not recorded.' },
  no_eligible_oos_sessions: { word: MISSING_REASON.notCalculated, detail: 'No trading day of the test counted.' },
  feature_lag_not_recorded: { word: MISSING_REASON.notRecorded, detail: 'The days between the inputs and the trade were not recorded.' },
  signal_execution_invalid: { word: MISSING_REASON.notKnown, detail: 'A signal or trade date cannot be read.' },
  calendar_not_versioned: { word: MISSING_REASON.notRecorded, detail: 'The trading calendar has no version number yet.' },
  no_event_inputs: { word: MISSING_REASON.notCalculated, detail: 'This run used no dated events.' },
  no_symbol_summary: { word: MISSING_REASON.notRecorded, detail: 'The per-stock summary was not kept.' },
  backtest_not_rerun_per_seed: { word: MISSING_REASON.notTested, detail: 'Only the model is refitted per seed; the trades are not.' },
  time_budget: { word: MISSING_REASON.notTested, detail: 'The time for this check ran out.' },
  variant_failed: { word: 'Variant failed', detail: 'This variant has no result.' },
  not_a_training_failure: { word: MISSING_REASON.notKnown, detail: 'It did not fail while the model was training.' },
  // The end of the public test (`UnscoredTail`) and the training rows left out (`TrainingRowFilter`).
  hold_out_cut: { word: 'Kept for the hold-out', detail: 'The days after this one are kept for the hold-out.' },
  data_end: { word: 'Data ends', detail: 'The research data ends here.' },
  test_window_past_run_end: { word: MISSING_REASON.notScored, detail: 'The next test period would end after the run does.' },
  coverage_mismatch: { word: MISSING_REASON.notKnown, detail: 'The predictions do not match the run’s days.' },
  entity_not_in_run: { word: 'Not in this run', detail: 'The stock is not in this run.' },
  missing_feature_label_or_lag: { word: 'Incomplete row', detail: 'An input, the outcome or the lag was missing.' },
  not_in_a_completed_test_window: { word: 'Outside the test', detail: 'It is outside every finished test period.' },
  no_model_trained_no_positions_simulated: { word: MISSING_REASON.notCalculated, detail: 'No model was trained and no positions were simulated.' },
  // How the predictions compare with chance (`model_lab_luck`) and day by day (`model_lab_prediction_series`).
  too_many_predictions: { word: MISSING_REASON.notCalculated, detail: 'This run has too many predictions to compare with chance here.' },
  label_horizon_unknown: { word: MISSING_REASON.notKnown, detail: 'The horizon of the outcome is not known.' },
  timestamps_not_exported: { word: MISSING_REASON.notRecorded, detail: 'The predictions were kept without their dates.' },
  one_class: { word: MISSING_REASON.notCalculated, detail: 'Every outcome was the same, so there is nothing to tell apart.' },
  one_class_in_fold: { word: MISSING_REASON.notCalculated, detail: 'Every outcome in this period was the same.' },
  too_few_windows: { word: MISSING_REASON.notCalculated, detail: 'Too few separate stretches of days.' },
  too_few_folds: { word: MISSING_REASON.notCalculated, detail: 'Needs at least two test periods.' },
  null_degenerate: { word: MISSING_REASON.notCalculated, detail: 'Too few of the chance draws have a value.' },
  resamples_degenerate: { word: MISSING_REASON.notCalculated, detail: 'Too many resampled paths have no value.' },
  folds_not_served: { word: MISSING_REASON.notReported, detail: 'The test periods were not served.' },
  in_sample_not_recorded: { word: MISSING_REASON.notRecorded, detail: 'The score on the days it learned from was not kept.' },
  symbol_not_in_run: { word: MISSING_REASON.notScored, detail: 'This stock has no predictions in this run.' },
  dates_invalid: { word: MISSING_REASON.notKnown, detail: 'The dates of the daily series cannot be read.' },
  dates_repeat: { word: MISSING_REASON.notKnown, detail: 'Some days have more than one prediction.' },
  // A check marked down (`why` of a claim).
  hurdle_rose_with_trials: { word: 'Higher bar', detail: 'More variants were tried, so the bar is higher.' },
  picked_after_results: { word: 'Picked after', detail: 'The variant was picked after the results were seen.' },
  // The hold-out of a run and of a model.
  not_opened: { word: 'Not opened', detail: 'The hold-out has not been opened.' },
  opened_once: { word: 'Opened', detail: 'The hold-out was opened.' },
  not_applied: { word: MISSING_REASON.notTested, detail: 'No dates were kept aside.' },
  not_enough_history: { word: 'Too short', detail: 'The history was too short to keep dates aside.' },
  holdout_not_kept: { word: 'No hold-out', detail: 'This run kept no dates aside.' },
  sealed_numbers_missing: { word: MISSING_REASON.notReported, detail: 'The hold-out numbers did not arrive.' },
  not_in_sealed_numbers: { word: MISSING_REASON.notReported, detail: 'The hold-out numbers do not have this figure.' },
  not_judged_on_hold_out: { word: 'Not judged here', detail: 'This claim is not judged on the hold-out.' },
  check_policy_unreadable: { word: MISSING_REASON.notKnown, detail: 'The criteria stored with the run cannot be read.' },
  // The model card, a panel of models and the inputs they use (`model_lab_models`, `model_lab_panels`, `model_lab_feature_use`).
  served_by_run_route: { word: 'On the run page', detail: 'The run page shows it.' },
  not_put_forward: { word: 'Not proposed', detail: 'This model has not been proposed.' },
  submit_to_live_not_built: { word: MISSING_REASON.notBuilt, detail: 'Sending a model to live is not built yet.' },
  backoffice_decision_not_built: { word: MISSING_REASON.notBuilt, detail: 'The decision on a proposal is not built yet.' },
  no_active_model: { word: 'No active model', detail: 'No model is active, so there is none to compare with.' },
  nothing_kept: { word: 'None kept', detail: 'No variant has been kept.' },
  job_purged: { word: 'Run removed', detail: 'The run’s files were removed after their retention period.' },
  choice_not_recorded: { word: MISSING_REASON.notRecorded, detail: 'The run does not record this for the variant.' },
  horizon_not_whole_days: { word: 'Not whole days', detail: 'The horizon is not a whole number of trading days.' },
  not_read_in_list: { word: 'Not read', detail: 'There are too many to read at once.' },
  read_budget_exhausted: { word: 'Not read', detail: 'Reading them took too long. Try again.' },
  daily_inference_not_available: { word: MISSING_REASON.notBuilt, detail: 'Daily calls are not built yet.' },
  test_calls_not_served: { word: MISSING_REASON.notReported, detail: 'The calls on past test days are not served.' },
  importance_all_zero: { word: 'No weights', detail: 'The model gave no weight to any input.' },
  importance_negative: { word: MISSING_REASON.notCalculated, detail: 'Some weights are below zero, so they have no shares.' },
  // The run index, a thesis and its latest run (`model_lab_run_index`, `model_lab_api`).
  not_finished: { word: 'Still running', detail: 'The run has not finished.' },
  not_in_durable_record: { word: MISSING_REASON.notRecorded, detail: 'This run’s durable record has no figure for it.' },
  no_assets: { word: MISSING_REASON.notRecorded, detail: 'The run records no stocks.' },
  several_benchmarks_compared: { word: MISSING_REASON.notKnown, detail: 'The run compares more than one benchmark.' },
  no_runs: { word: MISSING_REASON.notTested, detail: 'No run has been started yet.' },
  no_completed_test: { word: MISSING_REASON.notTested, detail: 'No run has finished yet.' },
  test_expired: REMOVED,
  // Of a run that is still there, beside one that is not (`model_lab_compare`): only the other one was removed.
  other_run_expired: { word: 'Not compared', detail: 'The other run was removed, so nothing is compared.' },
  changed_while_read: { word: MISSING_REASON.notLoaded, detail: 'It changed while it was being read. Reload the page.' },
  results_not_configured: { word: MISSING_REASON.notAvailableNow, detail: 'The stored results cannot be reached right now.' },
  results_temporarily_unavailable: { word: MISSING_REASON.notLoaded, detail: 'The results did not load.' },
  results_unreadable: { word: MISSING_REASON.notKnown, detail: 'The stored results cannot be read.' },
  stored_results_invalid: { word: 'Failed checks', detail: 'The stored results failed their checks.' },
  // Two runs side by side (`model_lab_compare`). `jobs_differ` and `job_not_recorded` come from a backend that kept the job apart from the other facts.
  not_comparable: { word: MISSING_REASON.notCalculated, detail: 'The runs differ on a fact above.' },
  comparability_not_recorded: { word: MISSING_REASON.notRecorded, detail: 'A fact above was not recorded for one run.' },
  no_shared_dates: { word: MISSING_REASON.notCalculated, detail: 'The runs share no dates.' },
  jobs_differ: { word: MISSING_REASON.notCalculated, detail: 'These runs do different jobs, so their results are not compared.' },
  job_not_recorded: { word: MISSING_REASON.notRecorded, detail: 'One run has no recorded job, so results are not compared.' },
  // The composer: a job’s facts, the size of a run, the allowance and who may use it (`model_lab_capabilities`, `model_lab_api`).
  job_not_built: { word: MISSING_REASON.notBuilt, detail: 'This job is not built yet.' },
  measure_not_named: { word: MISSING_REASON.notNamed, detail: 'The figure this job is judged on is not named yet.' },
  needs_history: { word: MISSING_REASON.notCalculated, detail: 'The size is known once the run is priced.' },
  research_data_unavailable: { word: MISSING_REASON.notAvailableNow, detail: 'The research data cannot be read right now.' },
  draft_blocked: { word: MISSING_REASON.notCalculated, detail: 'Something in this draft has to change first.' },
  not_compiled: { word: MISSING_REASON.notCalculated, detail: 'This draft could not be prepared as a run.' },
  internal_budget_not_configured: { word: MISSING_REASON.notAvailableNow, detail: 'No allowance has been set up for this month.' },
  usage_policy_unavailable: { word: MISSING_REASON.notAvailableNow, detail: 'The allowance cannot be read right now.' },
  research_plan_required: { word: PLAN_LOCKED_WORD, detail: 'Your plan does not include runs.' },
  internal_research_permission_required: { word: 'No permission', detail: 'Your role can’t start runs.' },
  no_research_permission: { word: 'No permission', detail: 'Your role can’t read the numbers of this run.' },
  admin_required: { word: 'No permission', detail: 'Only an administrator can read this.' },
  // The Feature Lab’s evidence (`feature_evidence_routes`).
  not_produced: { word: MISSING_REASON.notCalculated, detail: 'No evidence has been worked out for this yet.' },
  map_not_served: { word: MISSING_REASON.notReported, detail: 'Evidence is served for one outcome at a time.' },
  group_not_found: { word: MISSING_REASON.notKnown, detail: 'This evidence has no such group.' },
  artifact_store_not_bound: { word: MISSING_REASON.notAvailableNow, detail: 'The stored evidence cannot be reached right now.' },
  not_stated: { word: MISSING_REASON.notKnown, detail: 'The evidence does not say how prices were adjusted.' },
}

const UNKNOWN = { word: MISSING_REASON.notKnown, detail: 'No reason given.' } as const

type BenchmarkDays = Pick<Variant, 'benchmarkDaysMissing' | 'benchmarkDaysTotal'>

/**
 * A reason code as a short detail; `days` adds the variant's own count of missing
 * benchmark days. A code this page does not know is not shown as one.
 */
export function reasonText(reason: string | undefined, days?: BenchmarkDays): string {
  if (reason === 'benchmark_days_missing' && days?.benchmarkDaysMissing && days.benchmarkDaysTotal) {
    return `The benchmark had no price on ${days.benchmarkDaysMissing} of ${days.benchmarkDaysTotal} days.`
  }
  return ((reason && REASONS[reason]) || UNKNOWN).detail
}

/** ENG-1000: the reason a long-short run serves no same-exposure benchmark line, else null (the line is still a part to build). */
export function sameExposureWithheld(unavailable: Readonly<Record<string, string>>): string | null {
  const reason = unavailable['series.sameExposureBenchmarkEquity']
  return reason === 'long_short_not_comparable' ? reason : null
}

/** The one to three words the dashed mark carries for a reason code (`lib/missing-value.ts`). */
export function reasonWord(reason: string | undefined): string {
  return ((reason && REASONS[reason]) || UNKNOWN).word
}

export function benchmarkName(symbol: string | null): string {
  return symbol ? `Benchmark (${symbol})` : 'Benchmark'
}

/**
 * How a return was measured, in the reader's words (finance-backend PR #133,
 * `return_basis`). Absent, from an older response, reads as price return: the
 * backend's own default.
 */
export function basisLabel(basis: ReturnBasis | null | undefined): string {
  return basis === 'total_return' ? 'Total return' : 'Price return'
}
