import { CLAIM_CHECKS, ModelLabError, type GuardChecks, type HoldOutResults } from './contract'
import { isGuardChecks } from './results'
import { readJob, type Job } from './jobs'
import { withTestPeriods } from './test-periods'

/**
 * Models, their cards, the owner's proposal to Vesconte and the admins' review (plan
 * Phase 5, F5.1). The contract is finance-backend `app/model_lab_models.py` (B5.1, B5.2
 * with the owner's consent, B5.3 report): every response model there forbids extra
 * keys, so the shapes are fixed. Parsed here where they enter the frontoffice, after the
 * edge turned keys to camelCase. The parser is strict (README rule 3): a value outside a
 * closed set refuses the whole read, so a new reason ships here first.
 */

type Json = Record<string, unknown>

function fail(): never {
  throw new ModelLabError('upstream')
}

const isRecord = (value: unknown): value is Json => !!value && typeof value === 'object' && !Array.isArray(value)
const isText = (value: unknown): value is string => typeof value === 'string'
const isNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value)
const isInt = (value: unknown): value is number => isNumber(value) && Number.isInteger(value)
const isCount = (value: unknown): value is number => isInt(value) && value >= 0
const isMoment = (value: unknown): value is string => isText(value) && !Number.isNaN(Date.parse(value))
const textOrNull = (value: unknown): value is string | null => value === null || isText(value)
const numOrNull = (value: unknown): value is number | null => value === null || isNumber(value)
const countOrNull = (value: unknown): value is number | null => value === null || isCount(value)
const dayOrNull = (value: unknown): value is string | null => value === null || (isText(value) && /^\d{4}-\d{2}-\d{2}/.test(value))

function reasons(value: unknown): Readonly<Record<string, string>> {
  if (!isRecord(value) || !Object.values(value).every(isText)) fail()
  return value as Record<string, string>
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/
/** `<test id>-vNNN`: both parts are permanent, so the id is durable (B5.1). */
export const MODEL_ID = /^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})-(v[0-9]{3})$/
export const isModelId = (value: string): boolean => MODEL_ID.test(value)
const isUuid = (value: unknown): value is string => isText(value) && UUID.test(value)
const isVariant = (value: unknown): value is string => isText(value) && /^v[0-9]{3}$/.test(value)
const isModelRef = (value: unknown): value is string => isText(value) && MODEL_ID.test(value)

/* ---------- the model ---------- */

export type ModelKept = Readonly<{ keepIndex: number; keptBy: string; keptAt: string }>
/** One model: a kept variant, `<test id>-<variant>`, with its first keep and whether it stands for its thesis now. */
export type ModelSummary = Readonly<{
  id: string
  thesisId: string
  testId: string
  variantId: string
  statement: string
  mine: boolean
  kept: ModelKept
  standing: boolean
  /** The model's job (N-decisions §1); null when an older backend does not serve it. */
  job?: Job | null
}>

function summary(value: unknown): ModelSummary {
  if (!isRecord(value)) fail()
  const { id, thesisId, testId, variantId, statement, mine, kept, standing, job } = value
  if (!isModelRef(id) || !isUuid(thesisId) || !isUuid(testId) || !isVariant(variantId) || id !== `${testId}-${variantId}`) fail()
  if (!isText(statement) || typeof mine !== 'boolean' || typeof standing !== 'boolean') fail()
  if (!isRecord(kept) || !isCount(kept.keepIndex) || !isText(kept.keptBy) || !isMoment(kept.keptAt)) fail()
  return { id, thesisId, testId, variantId, statement, mine, standing, kept: { keepIndex: kept.keepIndex, keptBy: kept.keptBy, keptAt: kept.keptAt }, job: readJob(job) }
}

export function parseModels(value: unknown): readonly ModelSummary[] {
  if (!isRecord(value) || !Array.isArray(value.models)) fail()
  return value.models.map(summary)
}

/* ---------- card lines ---------- */

/**
 * Why a card line is null, in the backend's closed words. The reader's word for each is
 * in `LINE_REASON_WORD`; a new reason refuses the card until it is added there.
 */
export const LINE_REASONS = [
  'not_recorded',
  'served_by_run_route',
  'durable_record_missing',
  'holdout_not_kept',
  'not_put_forward',
  'submit_to_live_not_built',
  'not_built',
  'no_active_model',
  'job_purged',
  'choice_not_recorded',
] as const
export type LineReason = (typeof LINE_REASONS)[number]

/** One card line: a value with the source it was read from, or null with a closed reason. */
export type CardLine<T> = Readonly<{ value: T; source: string; reason: null }> | Readonly<{ value: null; source: string; reason: LineReason }>

function cardLine<T>(value: unknown, read: (value: unknown) => T): CardLine<T> {
  if (!isRecord(value) || !isText(value.source)) fail()
  if (value.value === null) {
    if (!isText(value.reason) || !(LINE_REASONS as readonly string[]).includes(value.reason)) fail()
    return { value: null, source: value.source, reason: value.reason as LineReason }
  }
  if (value.reason !== null) fail()
  return { value: read(value.value), source: value.source, reason: null }
}

/** A line the platform does not build yet: its value must stay null. */
const never = (): never => fail()

export type Predicts = Readonly<{ statement: string; assets: readonly string[]; label: string | null }>
export type Period = Readonly<{ effectiveStart: string | null; effectiveEnd: string | null; tradingDays: number | null; entities: number | null }>
export type Snapshot = Readonly<{ datasetSha256: string | null; datasetCutoff: string | null; lifecycleRevision: string | null; eventDataCutoff: string | null }>
/** Fractions, as the durable variant record stores them. */
export type OutOfSample = Readonly<{
  netTotal: number | null
  grossTotal: number | null
  costTotal: number | null
  benchmarkTotal: number | null
  maxDrawdown: number | null
  meanExposure: number | null
  turnoverTotal: number | null
}>
export type Counts = Readonly<{ completed: number; failed: number }>
export type Trials = Readonly<{ trialIndexInThesis: number | null; setSize: number | null; thesis: Counts | null; family: Counts | null; unavailable: Readonly<Record<string, string>> }>
export type Lineage = Readonly<{ thesisVersion: number; currentVersion: number }>
export type Report = Readonly<{ id: string; sha256: string }>

function predicts(value: unknown): Predicts {
  if (!isRecord(value) || !isText(value.statement) || !Array.isArray(value.assets) || !value.assets.every(isText) || !textOrNull(value.label)) fail()
  return { statement: value.statement, assets: value.assets, label: value.label }
}

/** Free-form maps the card lists as recorded (the variant's settings, its provenance). */
function facts(value: unknown): Readonly<Record<string, unknown>> {
  if (!isRecord(value)) fail()
  return value
}

function period(value: unknown): Period {
  if (!isRecord(value) || !dayOrNull(value.effectiveStart) || !dayOrNull(value.effectiveEnd) || !countOrNull(value.tradingDays) || !countOrNull(value.entities)) fail()
  return { effectiveStart: value.effectiveStart, effectiveEnd: value.effectiveEnd, tradingDays: value.tradingDays, entities: value.entities }
}

function snapshot(value: unknown): Snapshot {
  if (!isRecord(value) || !textOrNull(value.datasetSha256) || !dayOrNull(value.datasetCutoff) || !textOrNull(value.lifecycleRevision) || !dayOrNull(value.eventDataCutoff)) fail()
  return { datasetSha256: value.datasetSha256, datasetCutoff: value.datasetCutoff, lifecycleRevision: value.lifecycleRevision, eventDataCutoff: value.eventDataCutoff }
}

const OUT_OF_SAMPLE = ['netTotal', 'grossTotal', 'costTotal', 'benchmarkTotal', 'maxDrawdown', 'meanExposure', 'turnoverTotal'] as const
function outOfSample(value: unknown): OutOfSample {
  if (!isRecord(value) || !OUT_OF_SAMPLE.every((key) => numOrNull(value[key]))) fail()
  return Object.fromEntries(OUT_OF_SAMPLE.map((key) => [key, value[key]])) as OutOfSample
}

function counts(value: unknown): Counts | null {
  if (value === null || value === undefined) return null
  if (!isRecord(value) || !isCount(value.completed) || !isCount(value.failed)) fail()
  return { completed: value.completed, failed: value.failed }
}

function trials(value: unknown): Trials {
  if (!isRecord(value) || !(value.trialIndexInThesis === null || isInt(value.trialIndexInThesis)) || !countOrNull(value.setSize)) fail()
  return { trialIndexInThesis: value.trialIndexInThesis as number | null, setSize: value.setSize, thesis: counts(value.thesis), family: counts(value.family), unavailable: reasons(value.unavailable) }
}

function guards(value: unknown): GuardChecks {
  if (!isGuardChecks(value)) fail()
  return value
}

function lineage(value: unknown): Lineage {
  if (!isRecord(value) || !isCount(value.thesisVersion) || !isCount(value.currentVersion)) fail()
  return { thesisVersion: value.thesisVersion, currentVersion: value.currentVersion }
}

function report(value: unknown): Report {
  if (!isRecord(value) || !isText(value.id) || !isText(value.sha256) || !/^[0-9a-f]{64}$/.test(value.sha256) || !isRecord(value.lineage)) fail()
  return { id: value.id, sha256: value.sha256 }
}

/* ---------- the hold-out on the card and on a candidate ---------- */

export const HOLDOUT_STATUSES = ['sealed', 'opened', 'opened_by_another_model'] as const
export type HoldOutStatus = (typeof HOLDOUT_STATUSES)[number]
export const CLAIM_REASONS = ['sealed_numbers_missing', 'not_judged_on_hold_out', 'check_policy_unreadable', 'not_in_sealed_numbers'] as const
export type ClaimReason = (typeof CLAIM_REASONS)[number]
export type ClaimId = (typeof CLAIM_CHECKS)[number]
/** One claim judged a second time on the sealed numbers: one point against the plain threshold. */
export type SealedClaim = Readonly<{
  id: ClaimId
  metric: string | null
  value: number | null
  threshold: number | null
  comparison: 'gt'
  state: 'holds' | 'does_not_hold' | 'not_evaluated'
  reason: ClaimReason | null
}>
/** Who opened the hold-out and what they had seen first; only the fields the review reads. */
export type HoldOutAccess = Readonly<{ openedBy: string | null; openedAt: string | null; configurationsSeen: number | null; seenBefore: boolean | null }>
export type ModelHoldOut = Readonly<{
  from: string
  to: string
  status: HoldOutStatus
  opened: HoldOutAccess | null
  /** Sealed numbers, present once opened on this model. */
  results: Pick<HoldOutResults, 'tradingDays' | 'metrics' | 'testPeriods' | 'unavailable'> | null
  /** Only when opened on this model. */
  claims: readonly SealedClaim[] | null
}>

function claim(value: unknown): SealedClaim {
  if (!isRecord(value) || !isText(value.id) || !(CLAIM_CHECKS as readonly string[]).includes(value.id)) fail()
  if (!textOrNull(value.metric) || !numOrNull(value.value) || !numOrNull(value.threshold) || value.comparison !== 'gt') fail()
  if (value.state !== 'holds' && value.state !== 'does_not_hold' && value.state !== 'not_evaluated') fail()
  if (value.reason !== null && !(isText(value.reason) && (CLAIM_REASONS as readonly string[]).includes(value.reason))) fail()
  // A judged claim carries its value and no reason; one not evaluated says why.
  if (value.state === 'not_evaluated' ? value.reason === null : value.value === null || value.reason !== null) fail()
  return { id: value.id as ClaimId, metric: value.metric, value: value.value, threshold: value.threshold, comparison: 'gt', state: value.state, reason: value.reason as ClaimReason | null }
}

function access(value: unknown): HoldOutAccess | null {
  if (value === null) return null
  if (!isRecord(value)) fail()
  const { openedBy, openedAt, configurationsSeen, seenBefore } = value
  if (!(openedBy === undefined || textOrNull(openedBy)) || !(openedAt === undefined || openedAt === null || isMoment(openedAt))) fail()
  if (!(configurationsSeen === undefined || countOrNull(configurationsSeen)) || !(seenBefore === undefined || seenBefore === null || typeof seenBefore === 'boolean')) fail()
  return { openedBy: (openedBy as string | null | undefined) ?? null, openedAt: (openedAt as string | null | undefined) ?? null, configurationsSeen: (configurationsSeen as number | null | undefined) ?? null, seenBefore: (seenBefore as boolean | null | undefined) ?? null }
}

function sealedResults(value: unknown): ModelHoldOut['results'] {
  if (value === null) return null
  if (!isRecord(value) || !(value.tradingDays === undefined || countOrNull(value.tradingDays)) || !isRecord(value.metrics)) fail()
  if (!Object.values(value.metrics).every(numOrNull)) fail()
  const { testPeriods, unavailable } = withTestPeriods(value) as Pick<HoldOutResults, 'testPeriods' | 'unavailable'>
  // ENG-1570: absent from older backends.
  const periods = testPeriods === undefined ? {} : { testPeriods, unavailable }
  return { tradingDays: (value.tradingDays as number | null | undefined) ?? null, metrics: value.metrics as Record<string, number | null>, ...periods }
}

export function parseModelHoldOut(value: unknown): ModelHoldOut {
  if (!isRecord(value) || !isText(value.from) || !isText(value.to) || !isText(value.status) || !(HOLDOUT_STATUSES as readonly string[]).includes(value.status)) fail()
  const claims = value.claims === null ? null : Array.isArray(value.claims) ? value.claims.map(claim) : fail()
  const status = value.status as HoldOutStatus
  // Claims are judged only on a hold-out opened on this model.
  if ((status === 'opened') !== (claims !== null)) fail()
  return { from: value.from, to: value.to, status, opened: access(value.opened), results: sealedResults(value.results), claims }
}

/* ---------- the candidate ---------- */

export type CandidateLedger = Readonly<{ trialIndexInThesis: number | null; setSize: number | null; thesis: Counts | null; family: Counts | null }>
/**
 * A model its owner proposed to Vesconte, with their consent (B5.2). `review` is
 * reported, never decided here: the backoffice decides, and no decision exists yet.
 */
export type Candidate = Readonly<{
  id: string
  modelId: string
  thesisId: string
  testId: string
  variantId: string
  name: string
  putForwardBy: string
  putForwardAt: string
  ledger: CandidateLedger
  holdOut: ModelHoldOut
  platformModelsKept: number
  consent: Readonly<{ textVersion: string; textSha256: string; reportId: string }>
  status: 'proposed' | 'withdrawn'
  withdrawn: Readonly<{ withdrawnBy: string; withdrawnAt: string }> | null
  review: 'waiting' | 'approved' | 'declined'
  /** The backoffice decision; null until one exists (`unavailable.decision`). */
  decision: Readonly<Record<string, unknown>> | null
  unavailable: Readonly<Record<string, string>>
}>

function ledger(value: unknown): CandidateLedger {
  if (!isRecord(value)) fail()
  const index = value.trialIndexInThesis ?? null
  const size = value.setSize ?? null
  if (!(index === null || isInt(index)) || !countOrNull(size)) fail()
  return { trialIndexInThesis: index as number | null, setSize: size as number | null, thesis: counts(value.thesis), family: counts(value.family) }
}

export function parseCandidate(value: unknown): Candidate {
  if (!isRecord(value)) fail()
  const v = value
  if (!isUuid(v.id) || !isModelRef(v.modelId) || !isUuid(v.thesisId) || !isUuid(v.testId) || !isVariant(v.variantId) || v.modelId !== `${v.testId}-${v.variantId}`) fail()
  if (!isText(v.name) || !isText(v.putForwardBy) || !isMoment(v.putForwardAt) || !isCount(v.platformModelsKept)) fail()
  const c = v.consent
  if (!isRecord(c) || !isText(c.textVersion) || !isText(c.textSha256) || !isText(c.reportId)) fail()
  if (v.status !== 'proposed' && v.status !== 'withdrawn') fail()
  if (v.review !== 'waiting' && v.review !== 'approved' && v.review !== 'declined') fail()
  if (!(v.decision === null || isRecord(v.decision))) fail()
  const w = v.withdrawn
  // Withdrawn carries who and when; a standing proposal carries neither.
  if (v.status === 'withdrawn' ? !(isRecord(w) && isText(w.withdrawnBy) && isMoment(w.withdrawnAt)) : w !== null) fail()
  return {
    id: v.id, modelId: v.modelId, thesisId: v.thesisId, testId: v.testId, variantId: v.variantId, name: v.name,
    putForwardBy: v.putForwardBy, putForwardAt: v.putForwardAt, ledger: ledger(v.ledger), holdOut: parseModelHoldOut(v.holdOut),
    platformModelsKept: v.platformModelsKept, consent: { textVersion: c.textVersion, textSha256: c.textSha256, reportId: c.reportId },
    status: v.status, withdrawn: isRecord(w) ? { withdrawnBy: w.withdrawnBy as string, withdrawnAt: w.withdrawnAt as string } : null,
    review: v.review, decision: (v.decision as Record<string, unknown> | null), unavailable: reasons(v.unavailable),
  }
}

/* ---------- the card ---------- */

export type ModelCard = ModelSummary & Readonly<{
  lines: Readonly<{
    predicts: CardLine<Predicts>
    settings: CardLine<Readonly<Record<string, unknown>>>
    intendedUse: CardLine<never>
    period: CardLine<Period>
    snapshot: CardLine<Snapshot>
    outOfSample: CardLine<OutOfSample>
    intervals: CardLine<never>
    weakPeriods: CardLine<never>
    drivers: CardLine<never>
    trials: CardLine<Trials>
    guards: CardLine<GuardChecks>
    holdOut: CardLine<ModelHoldOut>
    provenance: CardLine<Readonly<Record<string, unknown>>>
    lineage: CardLine<Lineage>
    candidate: CardLine<Candidate>
    report: CardLine<Report>
    registry: CardLine<never>
    triggers: CardLine<never>
    panels: CardLine<never>
  }>
  unavailable: Readonly<Record<string, string>>
}>

export function parseModelCard(value: unknown): ModelCard {
  if (!isRecord(value) || !isRecord(value.lines)) fail()
  const l = value.lines
  const expected = ['predicts', 'settings', 'intendedUse', 'period', 'snapshot', 'outOfSample', 'intervals', 'weakPeriods', 'drivers', 'trials', 'guards', 'holdOut', 'provenance', 'lineage', 'candidate', 'report', 'registry', 'triggers', 'panels']
  if (Object.keys(l).length !== expected.length || !expected.every((key) => key in l)) fail()
  return {
    ...summary({ id: value.id, thesisId: value.thesisId, testId: value.testId, variantId: value.variantId, statement: value.statement, mine: value.mine, kept: value.kept, standing: value.standing, job: value.job }),
    lines: {
      predicts: cardLine(l.predicts, predicts),
      settings: cardLine(l.settings, facts),
      intendedUse: cardLine(l.intendedUse, never),
      period: cardLine(l.period, period),
      snapshot: cardLine(l.snapshot, snapshot),
      outOfSample: cardLine(l.outOfSample, outOfSample),
      intervals: cardLine(l.intervals, never),
      weakPeriods: cardLine(l.weakPeriods, never),
      drivers: cardLine(l.drivers, never),
      trials: cardLine(l.trials, trials),
      guards: cardLine(l.guards, guards),
      holdOut: cardLine(l.holdOut, parseModelHoldOut),
      provenance: cardLine(l.provenance, facts),
      lineage: cardLine(l.lineage, lineage),
      candidate: cardLine(l.candidate, parseCandidate),
      report: cardLine(l.report, report),
      registry: cardLine(l.registry, never),
      triggers: cardLine(l.triggers, never),
      panels: cardLine(l.panels, never),
    },
    unavailable: reasons(value.unavailable),
  }
}

/* ---------- admins: shared theses, candidates, one candidate ---------- */

/** A thesis an admin shared with the other admins, with the model that stands for it (null when nothing is kept). */
export type SharedThesis = Readonly<{
  thesisId: string
  statement: string
  sharedBy: string
  mine: boolean
  sharedAt: string
  modelId: string | null
  /** Percent, as on the thesis row. */
  returnAfterCosts: number | null
  benchmarkReturn: number | null
  unavailable: Readonly<Record<string, string>>
}>

function shared(value: unknown): SharedThesis {
  if (!isRecord(value)) fail()
  const v = value
  if (!isUuid(v.thesisId) || !isText(v.statement) || !isText(v.sharedBy) || typeof v.mine !== 'boolean' || !isMoment(v.sharedAt)) fail()
  if (!(v.modelId === null || isModelRef(v.modelId)) || !numOrNull(v.returnAfterCosts) || !numOrNull(v.benchmarkReturn)) fail()
  return { thesisId: v.thesisId, statement: v.statement, sharedBy: v.sharedBy, mine: v.mine, sharedAt: v.sharedAt as string, modelId: v.modelId as string | null, returnAfterCosts: v.returnAfterCosts, benchmarkReturn: v.benchmarkReturn, unavailable: reasons(v.unavailable) }
}

export function parseShared(value: unknown): readonly SharedThesis[] {
  if (!isRecord(value) || !Array.isArray(value.models)) fail()
  return value.models.map(shared)
}

/** Platform-wide: models kept, and models standing proposed. */
export type PlatformCounts = Readonly<{ modelsKept: number; candidates: number }>
function platform(value: unknown): PlatformCounts {
  if (!isRecord(value) || !isCount(value.modelsKept) || !isCount(value.candidates)) fail()
  return { modelsKept: value.modelsKept, candidates: value.candidates }
}

export type CandidateList = Readonly<{ candidates: readonly Candidate[]; platform: PlatformCounts }>
export function parseCandidates(value: unknown): CandidateList {
  if (!isRecord(value) || !Array.isArray(value.candidates)) fail()
  return { candidates: value.candidates.map(parseCandidate), platform: platform(value.platform) }
}

/** One candidate for review: the proposal, the model card, the paired difference against the active model (null until one exists), the counts. */
export type CandidateReview = Readonly<{ candidate: Candidate; model: ModelCard; vsActive: CardLine<never>; platform: PlatformCounts }>
export function parseCandidateReview(value: unknown): CandidateReview {
  if (!isRecord(value)) fail()
  return { candidate: parseCandidate(value.candidate), model: parseModelCard(value.model), vsActive: cardLine(value.vsActive, never), platform: platform(value.platform) }
}

/* ---------- the owner's proposal ---------- */

/** The consent text the owner reads before proposing; its version and SHA-256 go back exactly as shown. */
export type ConsentText = Readonly<{ version: string; text: string; sha256: string }>
export function parseConsent(value: unknown): ConsentText {
  if (!isRecord(value) || !isText(value.version) || !value.version || !isText(value.text) || !value.text.trim() || !isText(value.sha256) || !/^[0-9a-f]{64}$/.test(value.sha256)) fail()
  return { version: value.version, text: value.text, sha256: value.sha256 }
}

export const PROPOSE_REFUSALS = [
  'consent_text_outdated',
  'holdout_not_kept',
  'holdout_not_opened',
  'holdout_results_missing',
  'check_policy_unreadable',
  'holdout_claim_not_judged',
  'durable_record_missing',
  'proposal_withdrawn',
] as const
export type ProposeRefusal = (typeof PROPOSE_REFUSALS)[number]
export type ProposeOutcome =
  | Readonly<{ outcome: 'proposed'; created: boolean; candidate: Candidate }>
  | Readonly<{ outcome: 'refused'; reason: ProposeRefusal }>
export type WithdrawOutcome =
  | Readonly<{ outcome: 'withdrawn'; created: boolean; candidate: Candidate }>
  | Readonly<{ outcome: 'refused'; reason: 'not_proposed' }>

/** A 201 or 200 answer to propose or withdraw: `created` false when nothing new was recorded. */
export function parseProposal(value: unknown): Readonly<{ created: boolean; candidate: Candidate }> {
  if (!isRecord(value) || typeof value.created !== 'boolean') fail()
  return { created: value.created, candidate: parseCandidate(value.candidate) }
}

/** A 409's `detail`: one of the closed reasons, or not a refusal at all. */
export function proposeRefusal(detail: unknown): ProposeRefusal | null {
  return isRecord(detail) && isText(detail.reason) && (PROPOSE_REFUSALS as readonly string[]).includes(detail.reason) ? (detail.reason as ProposeRefusal) : null
}
export function withdrawRefusal(detail: unknown): 'not_proposed' | null {
  return isRecord(detail) && detail.reason === 'not_proposed' ? 'not_proposed' : null
}

/** The body the browser sends to propose: the consent version and SHA-256 it showed. */
export type ProposeBody = Readonly<{ consentTextVersion: string; consentTextSha256: string }>
export function parseProposeBody(body: unknown): ProposeBody {
  if (!isRecord(body) || Object.keys(body).length !== 2 || !isText(body.consentTextVersion) || !body.consentTextVersion || body.consentTextVersion.length > 64) throw new ModelLabError('invalid')
  if (!isText(body.consentTextSha256) || !/^[0-9a-f]{64}$/.test(body.consentTextSha256)) throw new ModelLabError('invalid')
  return { consentTextVersion: body.consentTextVersion, consentTextSha256: body.consentTextSha256 }
}

/* ---------- the reader's words ---------- */

/** One short reason per null line, for the dashed missing mark (FV-19). */
export const LINE_REASON_WORD: Readonly<Record<LineReason, string>> = {
  not_recorded: 'Not recorded',
  served_by_run_route: 'On the run page',
  durable_record_missing: 'Not recorded',
  holdout_not_kept: 'No hold-out',
  not_put_forward: 'Not proposed',
  submit_to_live_not_built: 'Not built yet',
  not_built: 'Not built yet',
  no_active_model: 'No active model',
  job_purged: 'Run removed',
  choice_not_recorded: 'Not recorded',
}

/** One sentence per refusal of a proposal, shown in its PromptPanel. */
export const PROPOSE_REFUSED: Readonly<Record<ProposeRefusal, string>> = {
  consent_text_outdated: 'The consent text changed. Read it again.',
  holdout_not_kept: 'This run kept no dates aside.',
  holdout_not_opened: 'Open the hold-out on this model first.',
  holdout_results_missing: 'The sealed numbers did not arrive.',
  check_policy_unreadable: 'The run’s check policy can’t be read.',
  holdout_claim_not_judged: 'No claim could be judged on the hold-out.',
  durable_record_missing: 'The run’s record is missing.',
  proposal_withdrawn: 'You withdrew it. It can’t be proposed again.',
}

export const HOLDOUT_STATUS_WORD: Readonly<Record<HoldOutStatus, string>> = {
  sealed: 'Sealed',
  opened: 'Opened',
  opened_by_another_model: 'Opened on another model',
}

export const CLAIM_REASON_WORD: Readonly<Record<ClaimReason, string>> = {
  sealed_numbers_missing: 'Not reported',
  not_judged_on_hold_out: 'Not judged here',
  check_policy_unreadable: 'Not known',
  not_in_sealed_numbers: 'Not reported',
}

/** What the owner can do with a model now: propose it, withdraw it, or nothing. */
export function proposalState(card: Pick<ModelCard, 'mine' | 'lines'>): 'propose' | 'proposed' | 'withdrawn' | 'not-ready' | 'not-owner' {
  if (!card.mine) return 'not-owner'
  const candidate = card.lines.candidate.value
  if (candidate) return candidate.status === 'withdrawn' ? 'withdrawn' : 'proposed'
  const holdOut = card.lines.holdOut.value
  // The backend decides; the page only hides an action it would certainly refuse.
  if (!holdOut || holdOut.status !== 'opened' || !holdOut.claims?.some((c) => c.state !== 'not_evaluated')) return 'not-ready'
  return 'propose'
}
