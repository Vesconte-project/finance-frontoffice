import type { HyperBlock } from './settings'
import type { CheckSummaryRead } from './check-summary'
import type { ThesisSentence } from './thesis-sentence'
import type { Job } from './jobs'
import type { ThesisContext } from './theses'

/**
 * The Model Lab data contract: what the frontoffice reads from and sends to the
 * platform API under `/v1/model-lab`. The backend does not serve the alerts
 * inbox; a route it does not serve ends in `not-found` or `unavailable` and the
 * page says so.
 *
 * Rules the shapes follow:
 * - The platform shows numbers and the facts about them. No field carries a
 *   verdict on a thesis, and no text field is a forecast.
 * - Money-like amounts (`cost`, `quota`) are in the units the API names in
 *   `Unit`; the pages never assume what a unit is called.
 * - Every list is account-scoped by the server. A model is private to its
 *   owner. Only an admin can share one, and only with the other admins.
 * - The frontoffice is where everyone builds and tests models, admins included.
 *   Platform control (approval, deployments, analytics, monitoring, audit) is
 *   in the backoffice and has no route here.
 */

export type Unit = Readonly<{ one: string; many: string }>

export type Role = 'investor' | 'admin'
/** The platform's plans (finance-backend `app/platform_plans.py`); the Lab's statistics are `internal` only. */
export type Plan = 'free' | 'pro' | 'premium' | 'internal'

/** The balance's state as the backend names it; `unavailable` when it cannot read one. */
export type QuotaStatus = 'available' | 'exhausted' | 'unavailable'

export type Quota = Readonly<{
  /** `credits` for customers, `budget` for admins (an internal budget). */
  kind: 'credits' | 'budget'
  unit: Unit
  /** Null when the platform cannot read the balance. Never read it as zero. */
  remaining: number | null
  limit: number | null
  periodEndsAt: string | null
  /** Read from the backend, never worked out from `remaining`: used up and not readable are different states. */
  status: QuotaStatus
  /** Why the balance is `unavailable`, as the backend's code (`internal_budget_not_configured`, `usage_policy_unavailable`); null otherwise. */
  reason: string | null
}>

export type Viewer = Readonly<{
  role: Role
  plan: Plan
  quota: Quota
  unreadAlerts: number
  /** When the account lost Pro, premium content is kept until this date. */
  premiumDeletedAt: string | null
}>

/* ---------- theses ---------- */

export type ThesisStatus = 'watching' | 'tested' | 'draft'
export type CheckKey = 'costs' | 'periods' | 'robust' | 'recent' | 'baseline'
export type CheckState = 'holds' | 'partly' | 'fails'

export type Sparkline = Readonly<{ thesis: readonly number[]; benchmark: readonly number[] }>

/**
 * The benchmark a run or a thesis line is judged against, from the stored draft (finance-backend
 * #289, `RunBenchmark`; ENG-967). `kind` is the draft's choice (`market`, `big-tech`,
 * `total-market`, `small-caps`, `ticker`, `peers`, `cash`; one a newer backend adds reads as
 * itself); `symbol` the catalogue ETF or the chosen ticker, null for `peers` and `cash`. Two
 * results compare only when kind and symbol are both equal, and two `peers` results only within
 * one thesis with one list.
 */
export type ServedBenchmark = Readonly<{ kind: string; symbol: string | null }>

export type ThesisSummary = Readonly<{
  id: string
  statement: string
  sentence: ThesisSentence
  assets: readonly string[]
  status: ThesisStatus
  checksHolding: number
  checksTotal: number
  testedAt: string | null
  /**
   * PERCENT, as finance-backend serves it (51.125 is +51.1%), never a fraction: the same unit
   * as the run index `numbers` and the evidence `stats`. Read by `parseThesisSummary`
   * (`theses.ts`); format with `percent` (`runs-view.ts`), never `pct` (which takes a fraction).
   * Null with its reason in `unavailable`.
   */
  returnAfterCosts: number | null
  /** PERCENT, as `returnAfterCosts`: the benchmark's total over the same run. */
  benchmarkReturn: number | null
  /** Equity lines rebased to 1 (base 1), not returns. */
  sparkline: Sparkline | null
  /** The run these numbers come from (also served for a set); null with no completed run, absent in hand-made rows. */
  testId?: string | null
  /** When an admin shared it with the other admins; always null for customers. */
  sharedAt: string | null
  /** The thesis's job (N-decisions §1); absent from older backends, null when unread. */
  job?: Job | null
  /** Field → reason code; `checks: not_built` until the check contract exists. */
  unavailable?: Readonly<Record<string, string>>
  /**
   * POINTS ahead of the benchmark after costs for the line's run (BE-38): the results'
   * `variants[].excess_points`. Null with `unavailable.excessPoints`; absent in hand-made rows.
   */
  excessPoints?: number | null
  /** Its 90% range `[low, high]` in points: Pro and above; null with its reason (`internal_plan_required` below Pro). */
  excessPointsInterval90?: readonly [number, number] | null
  /** The line's run's model word, one entry (BE-38). */
  models?: readonly string[] | null
  /** The line's run's label horizon in sessions, one entry (BE-38). */
  horizons?: readonly number[] | null
  /**
   * The benchmark of the thesis's latest visible run that is not a signal test (finance-backend
   * #289). Null with `unavailable.benchmark`; `not_served` from an older backend; absent in hand-made rows.
   */
  benchmark?: ServedBenchmark | null
  /**
   * Whether the thesis's visible runs were judged against more than one benchmark. Only `false`
   * lets the line share a scale with other theses, and only then is `benchmark` also the
   * benchmark of the run `testId` names. Null with `unavailable.benchmarksMixed`
   * (`not_recorded`, or `not_served` from an older backend); absent in hand-made rows.
   */
  benchmarksMixed?: boolean | null
}>

export type EvidenceCheck = Readonly<{
  key: CheckKey
  title: string
  state: CheckState
  line: string
  why: string
  /** Points ahead of (+) or behind (−) the benchmark in each separate test period. */
  periods?: readonly number[]
}>

export type EquitySeries = Readonly<{
  dates: readonly string[]
  thesis: readonly number[]
  baseline: readonly number[]
  benchmark: readonly number[]
}>

export type OrderingMeasures = Readonly<{
  rankIc: number
  rankIcStability: number
  topMinusBottomBps: number
  positivePeriods: number
  periods: number
  permutationP: number
}>

/**
 * How a return was measured (finance-backend PR #133, `return_basis`): `price_return`
 * is the closing price alone, dividends not added back; `total_return` adds them.
 * An older response without the field reads as price return, as the backend's own default.
 */
export type ReturnBasis = 'price_return' | 'total_return'

/*
 * A thesis's evidence, as `GET /v1/model-lab/theses/{id}/evidence` serves it
 * (finance-backend PR #129, `ThesisEvidenceResponse`, camelCase after `case.ts`).
 * Units: percent for returns and worst fall; points for excess and costs; 0 to 1 for
 * hit rate and share. Every number may be null, with its reason in `unavailable`;
 * a null is never drawn as 0.
 */

/** `test_is_a_set` is not served as a status (it is `unavailable.performance`), but reads the same. */
export type EvidenceStatus = 'available' | 'untested' | 'expired' | 'test_is_a_set'

export type EvidenceSnapshot = Readonly<{ datasetSha256: string; cutoff: string | null; compilationContextSha256: string | null }>
export type EvidenceCoverage = Readonly<{ used: number; total: number; left: readonly string[] }>

export type EvidenceSeries = Readonly<{
  dates: readonly string[] | null
  thesis: readonly number[] | null
  /** Always null today (`not_built`): no baseline is run. */
  baseline: readonly number[] | null
  benchmark: readonly number[] | null
}>

export type EvidenceStats = Readonly<{
  returnAfterCosts: number | null
  worstFall: number | null
  sharpe: number | null
  benchmarkReturn: number | null
  excessPoints: number | null
  hitRate: number | null
  grossReturn?: number | null
  costPoints?: number | null
  costDragPoints?: number | null
}>

export type EvidencePerformance = Readonly<{
  series: EvidenceSeries
  stats: EvidenceStats
  benchmarkSymbol: string | null
  benchmarkDaysMissing: number | null
  benchmarkDaysTotal: number | null
  unavailable: Readonly<Record<string, string>>
  /** What every figure above is made of; absent (an older response) means price return. */
  returnBasis?: ReturnBasis
  /** False when the run's basis is not the one its label was built on. */
  matchesLabelBasis?: boolean
}>

/** One stock's part of the result. `share` is signed: a loss-maker is negative, the magnitudes add to 1. */
export type EvidenceContribution = Readonly<{
  ticker: string
  contributionPoints: number
  share: number | null
  hitRate: number | null
  heldDays: number
  /** Always null: the summary counts held days, not entries. */
  signals: number | null
}>

export type ThesisEvidence = Readonly<{
  thesisId: string
  status: EvidenceStatus
  /** The test the evidence reads; its results open at `/lab/runs/{testId}`. */
  testId: string | null
  variantId: string | null
  asOf: string | null
  snapshot: EvidenceSnapshot | null
  staleDays: number | null
  coverage: EvidenceCoverage | null
  /** Empty until the check contract exists (`unavailable.checks = not_built`). Never a count. */
  checks: readonly unknown[]
  change: null
  performance: EvidencePerformance | null
  contributions: readonly EvidenceContribution[]
  limits: readonly unknown[]
  /** Admins only, and not built yet. */
  ordering: OrderingMeasures | null
  history: readonly unknown[]
  fading: boolean | null
  /** Field → reason code, words in `lib/model-lab/results.ts`. */
  unavailable: Readonly<Record<string, string>>
}>

export type Version = Readonly<{ id: string; label: string; at: string; summary: string; current: boolean }>

export type TestKind = 'single' | 'set' | 'reuse'
/** `expired`: retention removed the results, so neither they nor the outcome can be read. */
export type TestStatus = 'completed' | 'failed' | 'running' | 'cancelled' | 'expired'
export type TestSummary = Readonly<{
  id: string
  kind: TestKind
  at: string
  variants: number
  /** Null when what was charged is not recorded. Never read it as free. */
  cost: number | null
  status: TestStatus
  /** The run's job; absent from older backends, null when unread. */
  job?: Job | null
  /** Where a failed run stopped, as in `FailureCodes`; the reason of a failed training is not served here. */
  failureCode?: string | null
}>

export type ThesisDetail = Readonly<{
  summary: ThesisSummary
  versions: readonly Version[]
  tests: readonly TestSummary[]
  /** The thesis's latest keep (finance-backend #155), or null when nothing was kept. Absent from older backends. */
  standing?: KeepRecord | null
  /** ENG-367: what was tried and where the next run lands (`theses.ts`, `parseThesisContext`); every field null with `not_served` on an older backend. */
  context?: ThesisContext
}>

/* ---------- tests, quotes and runs ---------- */

export type ParamValue = number | string
export type Rigor = 'quick' | 'standard' | 'thorough'

export type Draft = Readonly<{
  sentence: ThesisSentence
  /** Present when the universe is "my stocks". */
  assets: readonly string[]
  rigor: Rigor
  /** Parameter id to the values being tested. More than one value is a set. */
  values: Readonly<Record<string, readonly ParamValue[]>>
  families: readonly string[]
  diagnostics: Readonly<{ scout: boolean; decay: boolean; robust: boolean; lookahead: boolean }>
  /** Reuse the trained model from an earlier test. */
  reuseTestId: string | null
  /** The thesis this test belongs to; null starts a new thesis. */
  thesisId: string | null
  registerCandidate: boolean
  /** B3.1: months kept apart at the end of the period (12–36). Left out of the draft when no hold-out is asked for. */
  holdout?: Readonly<{ months: number }>
  /** finance-backend ENG-831: the symbol of the benchmark `ticker`; sent with that benchmark only, and always with it. */
  benchmarkSymbol?: string
  /** B4.8: a preset and the model settings changed from it (`lib/model-lab/settings.ts`). Left out unless the platform's settings route says `enabled`. */
  hyper?: HyperBlock
}>

/** A claim or stress check id the site has words for: the v2 lists below (`CLAIM_CHECKS`, `STRESS_CHECKS`). */
export type PolicyCheckId = (typeof CLAIM_CHECKS)[number] | (typeof STRESS_CHECKS)[number]

/**
 * The quote's `check_policy` (B2.5, #163): the criteria a run is judged by, fixed at
 * quote time and kept at admission. `sha256` hashes the rest. Read by
 * `parseCheckPolicy` (`lib/model-lab/check-policy.ts`), which keeps every served id:
 * the lists are the backend's, never filtered through a copy here (ENG-1058).
 */
export type CheckPolicy = Readonly<{
  /** 2 adds the prediction checks (B2.12). */
  version: 1 | 2
  rigor: Rigor
  claimChecks: readonly string[]
  stressChecks: readonly string[]
  thresholds: Readonly<Partial<Record<PolicyCheckId, number>>>
  seedMetric: string | null
  seedMinimum: number | null
  sha256: string
}>

/** `key` (finance-backend #160): a stable id, `data`, `training`, `rules`, `simulations`, `checks` or `holdout` (B3.1); older quotes omit it. `label` is display text only. */
export type QuoteLine = Readonly<{ key?: string; label: string; amount: number; note: string | null }>
export type PreflightSeverity = 'block' | 'warn'
export type PreflightFinding = Readonly<{
  severity: PreflightSeverity
  title: string
  detail: string
  fix: Readonly<{ key: string; label: string }> | null
  /** A stable id for a few findings (`duplicate_variants`, `decay_status_not_dated`); absent or null on the rest. */
  code?: string | null
}>

/*
 * Distinct work by stage (finance-backend #164, R5 unit 1): the number of distinct stage keys
 * among the variants. `duplicates` groups the variants equal at every stage (exact copies).
 */
export type StageCounts = Readonly<{
  version: 1
  variants: number
  data: number
  features: number
  labels: number
  trainings: number
  predictions: number
  ruleSets: number
  simulations: number
  evaluations: number
  distinctVariants: number
  duplicates: readonly (readonly string[])[]
}>
/** A draft the platform refuses before it runs (finance-backend #166, R5 D5); `duplicate_variants` only for now. */
export type QuoteRefusal = Readonly<{ reason: string; groups: readonly (readonly string[])[] }>
/** ENG-892: what one variant of `model` costs for this draft; `amount` null with its closed `reason`. */
export type ModelVariantPrice = Readonly<{ model: string; amount: number | null; reason: string | null }>
/** What a hold-out would cost later, if the owner asks: the cheapest and the dearest variant, and how long the longest takes. */
export type QuoteHoldOut = Readonly<{ from: string; to: string; months: number; least: number; most: number; seconds: number | null }>
export type Quote = Readonly<{
  unit: Unit
  lines: readonly QuoteLine[]
  total: number
  naiveTotal: number
  variants: number
  trainings: number
  ruleSets: number
  simulations: number
  findings: readonly PreflightFinding[]
  /** Distinct work by stage (#164); absent from older quotes, null with `stageCountsUnavailable`. */
  stageCounts?: StageCounts | null
  stageCountsUnavailable?: string | null
  /** #166: null unless the draft is refused as a whole. */
  refusal?: QuoteRefusal | null
  /** ENG-892: one variant of each model, priced as `total` is; absent from older quotes, null with `perModelUnavailable`. */
  perModel?: readonly ModelVariantPrice[] | null
  perModelUnavailable?: string | null
  /** B2.5: served raw and read with `parseCheckPolicy`; older quotes omit it. Never fails the quote. */
  checkPolicy?: unknown
  /** ENG-504: the hold-out of one variant, priced apart and never in `total`; null when no months are kept, or with `stageCountsUnavailable`. Absent from a backend that prices it inside the run (a line `holdout`). Served raw and read by `lib/model-lab/holdout-step.ts`. */
  holdout?: QuoteHoldOut | null
}>

export type RunState = 'queued' | 'running' | 'completed' | 'failed' | 'cancelled'
/**
 * What stopped a run, a variant or a hold-out. `failureCode` says where, null when no worker reported one.
 * `failureReason` is the engine's own reason for a failed training (ENG-1570, ENG-1695), null with
 * `unavailable.failureReason`. Worded by `failedWhy` of `lib/model-lab/test-periods.ts`; absent from older backends.
 */
export type FailureCodes = Readonly<{ failureCode?: string | null; failureReason?: string | null; unavailable?: Readonly<Record<string, string>> }>
/** `failure` of a run. The platform calls the two codes `code` and `reason` there; `readRun` gives them the names above. */
export type RunFailure = Readonly<{ stage: string; message: string; refunded: boolean }> & FailureCodes
export type RunStage = Readonly<{ index: number; name: string; owner: string; detail: string; skipped: boolean }>
export type Run = Readonly<{
  id: string
  /** The run's own id in every state, which it is deleted by: `id` is its job's. Absent from older backends. */
  testId?: string | null
  thesisId: string | null
  statement: string
  state: RunState
  progress: number
  stages: readonly RunStage[]
  currentStage: number
  cost: number
  unit: Unit
  reused: boolean
  isSet: boolean
  failure: RunFailure | null
  resultTestId: string | null
  receipt: Quote | null
}>

export type VariantValues = Readonly<Record<string, ParamValue>>
export type ResultMetric = 'netReturn' | 'excessPoints' | 'sharpe' | 'hitRate'
export type ResultField = ResultMetric | 'series' | 'dates' | 'benchmarkSeries' | 'receipt' | 'envelope' | 'checks' | 'intervals' | 'chanceLine' | 'stageCounts' | 'setResults' | 'worstFall' | 'testPeriods'
/** Why a field is null: a reason code from the platform. `lib/model-lab/results.ts` words it. */
export type Unavailable = Readonly<Partial<Record<ResultField, string>>>

/* ---------- test periods (finance-backend `app/model_lab_periods.py`, ENG-1570) ---------- */

/** How many test periods were left out for one reason; `lib/model-lab/test-periods.ts` words the code. */
export type PeriodReasonCount = Readonly<{ reason: string; count: number }>
/**
 * Every test period of a training: `planned` is `scored` plus `leftOut`, and the counts of `reasons`
 * add up to `leftOut`. Absent from older backends; null with `unavailable.testPeriods`.
 */
export type TestPeriods = Readonly<{ version: 1; planned: number; scored: number; leftOut: number; reasons: readonly PeriodReasonCount[] }>

/** One variant of a test. A field without a stored source is null, with its reason in `unavailable`. */
export type Variant = Readonly<{
  /** The engine's name for the variant (`v001`, ...). */
  id: string
  /** The variant's job; absent from older backends, null when unread. */
  job?: Job | null
  values: VariantValues
  /** Points ahead of (+) or behind (−) the benchmark. */
  excessPoints: number | null
  /** Percent, after costs. */
  netReturn: number | null
  sharpe: number | null
  /** 0 to 1: the share of held position-days with a positive contribution. Not model accuracy. */
  hitRate: number | null
  /**
   * PERCENT, 0 or negative: the variant's deepest fall, the durable record's `max_drawdown`
   * (finance-backend REQ-058, ENG-374), the same figure the run index serves in `numbers`.
   * Null with `unavailable.worstFall`; absent from an older backend (drawn "Being built").
   */
  worstFall?: number | null
  testPeriods?: TestPeriods | null
  /** Value of 1 held from the start; one point per date. */
  series: readonly number[] | null
  /** Set only when the variants do not share one axis; otherwise `TestResults.dates` applies. */
  dates: readonly string[] | null
  /** Set only when the variants do not share one benchmark; otherwise `TestResults.benchmarkSeries` applies. */
  benchmarkSeries: readonly number[] | null
  /** Null when the benchmark is not a single traded symbol, such as cash. */
  benchmarkSymbol: string | null
  /** Days the benchmark had no price, out of the days compared; null when the run does not prove it. */
  benchmarkDaysMissing: number | null
  benchmarkDaysTotal: number | null
  /** Percent before costs, and the cost in points; served since finance-backend #133. */
  grossReturn?: number | null
  costPoints?: number | null
  costDragPoints?: number | null
  /** The eight stage keys (finance-backend #164); absent from older backends. Not shown. */
  stageKeys?: Readonly<Record<string, string>> | null
  /** What `netReturn`, `series` and the benchmark are made of; absent means price return. */
  returnBasis?: ReturnBasis
  /** Null on a signal test, which trains no label (`unavailable.matchesLabelBasis`). */
  matchesLabelBasis?: boolean | null
  /** What the run was and the durable receipt (finance-backend #145). Absent from older backends; null with `unavailable.envelope`. */
  envelope?: VariantEnvelope | null
  /** The six v1 guards; null with `unavailable.checks`. */
  checks?: GuardChecks | null
  /** Bootstrap intervals and effective n (finance-backend #148). Absent from older backends; null with `unavailable.intervals`. */
  intervals?: PerformanceIntervals | null
  unavailable: Unavailable
}>

/*
 * Intervals and the chance line v1 (finance-backend #148, merge 26c1ce6;
 * `app/model_lab_statistics.py`, docs/model-lab-api.md). Internal plan only.
 * A null number has its reason beside it, never a zero.
 */
export type IntervalEstimate = Readonly<{
  point: number | null
  /** The 5th and 95th percentiles of the resampled values: `interval_90` camelized. */
  interval90: readonly [number, number] | null
  pointUnavailable: string | null
  intervalUnavailable: string | null
}>
export type EffectiveSample = Readonly<{
  tradingDays: number | null
  labelHorizonDays: number | null
  /** Whole days divided by the horizon: windows that do not overlap. */
  independentHorizonWindows: number | null
  unavailable: Readonly<Record<string, string>>
}>
export type PerformanceIntervals = Readonly<{
  /** 2 since ENG-346's coverage fix: the 90% range is an expanded percentile. */
  version: 1 | 2
  method: 'stationary_block_bootstrap'
  seed: number
  /** 0 when nothing was resampled (too few or too many days). */
  resamples: number
  meanBlockLengthDays: number | null
  meanBlockLengthRule: 'ceil_cube_root_trading_days'
  /** v2 only: the range is read at `intervalTail` (below 5%) for `independentBlocks` (2 to 12). */
  intervalRule?: 'expanded_percentile'
  independentBlocks?: number | null
  intervalTail?: number | null
  effectiveN: EffectiveSample
  /** Percent, after costs. */
  netReturn: IntervalEstimate
  /** Percentage points against the benchmark. */
  excessPoints: IntervalEstimate
  /** Annualized, on the engine's scale. */
  sharpe: IntervalEstimate
}>
export type ChanceScope = Readonly<{
  completedTrials: number | null
  trialSharpeObservations: number
  trialSharpeVariance: number | null
  /** The Sharpe the best of `completedTrials` reaches by chance; same scale as `sharpe`. */
  expectedBestSharpe: number | null
  reason: string | null
  /** 0 to 1. */
  deflatedSharpeProbability: number | null
  probabilityUnavailable: string | null
  /** R5 G1 (finance-backend #173): `completedTrials` counts distinct served results; the old count of variants. */
  trialCountBasis?: string | null
  completedVariants?: number | null
}>
/** The two scopes of the chance line: this thesis, or the same stocks and rule across theses. */
export type ChanceScopeName = 'thesis' | 'family'
export type ChanceLine = Readonly<{
  version: 1
  assumption: 'assuming independent trials'
  nullSharpe: number
  thesis: ChanceScope
  family: ChanceScope
}>

/*
 * The run envelope and guard checks v1 on `GET /v1/model-lab/tests/{id}/results`
 * (finance-backend #145, merge baa569a; `app/model_lab_envelope.py`). Internal plan
 * only: elsewhere null, with `internal_plan_required`. A null field inside an envelope
 * has its reason in that envelope's `unavailable`, by a relative path camelized at the
 * edge (`receipt.seed`, `assumptions.cashRate`, `ledger.trialIndexInThesis`).
 */
export type RunLayer = 'data' | 'prediction' | 'signal' | 'portfolio'
export type RunPeriod = Readonly<{ start: string | null; end: string | null }>
export type EffectivePeriod = RunPeriod & Readonly<{ tradingDays: number | null; entities: number | null }>
export type RunAssumptions = Readonly<{
  benchmarkSymbol: string | null
  benchmarkType: 'price' | 'total_return' | 'cash' | null
  costsEnabled: boolean | null
  transactionCostBps: number | null
  slippageBps: number | null
  executionMode: string | null
  /** 0 means idle cash earns nothing (the engine has no rate series). */
  cashRate: number | null
}>
export type DurableReceipt = Readonly<{
  configHash: string | null
  definitionHash: string | null
  executionConfigHash: string | null
  datasetSha256: string | null
  /** ISO day. */
  datasetCutoff: string | null
  lifecycleRevision: string | null
  /** By engine repository name (`finance-ml-lab`, `finance-strategy-lab`, `finance-backtest`). */
  engineShas: Readonly<Record<string, string | null>> | null
  backendCodeSha: string | null
  seed: number | null
}>
/** `signal_test` is kind K1 (finance-backend B4.3): no model trained, no positions simulated; its block is `VariantDetail.signalTest`. */
export type RunKind = 'strategy_backtest' | 'signal_test'
export type VariantEnvelope = Readonly<{
  kind: RunKind
  layers: readonly RunLayer[]
  panelShape: 'single_asset_timing' | 'basket' | null
  assumptions: RunAssumptions
  requestedPeriod: RunPeriod
  effectivePeriod: EffectivePeriod
  returnBasis: ReturnBasis
  receipt: DurableReceipt | null
  unavailable: Readonly<Record<string, string>>
}>
export type GuardId = 'inputs_known_before_use' | 'traded_after_signal' | 'costs_charged' | 'benchmark_priced_every_day' | 'period_used_vs_asked' | 'snapshot_by_content_hash'
/** `not_applicable` (N-decisions §8): the guard does not apply to this run (no benchmark); never a failure, never a pass. */
export type GuardState = 'holds' | 'does_not_hold' | 'not_evaluated' | 'not_applicable'
export type GuardScale = 'audit_failures' | 'trades' | 'days' | 'boundaries' | 'hashes' | 'sessions'
/** One guard on one variant: a point value against a fixed threshold. No interval and no sum across checks. */
export type GuardCheck = Readonly<{
  id: GuardId
  family: 'guard'
  state: GuardState
  /** Null when not evaluated or not applicable. */
  value: number | null
  threshold: number
  comparison: 'eq' | 'gte'
  scale: GuardScale
  /** The denominator, when stored or measurable. */
  sampleSize: number | null
  evidence: string
  /** Why it is `not_evaluated` or `not_applicable`; null otherwise. */
  reason: string | null
  /** The rule that judged it; a check kept with a model keeps the rule of its day. Absent from older backends. */
  definitionVersion?: number
}>
export type GuardChecks = Readonly<{ version: 1; guards: readonly GuardCheck[] }>
/** `completed` and `failed` count variant slots; the counted trials (R5 G1, #173) are absent from older backends. */
export type TrialCounts = Readonly<{
  completed: number
  failed: number
  distinctServedResults?: number | null
  unservedCompletedSlots?: number | null
  countedTrials?: number | null
}>
/** Counted at admission. `trialIndexInThesis` counts tests; `thesis` and `family` count variants. */
export type TrialLedger = Readonly<{
  trialIndexInThesis: number | null
  setSize: number
  thesis: TrialCounts | null
  family: TrialCounts | null
}>
export type TestEnvelope = Readonly<{ operator: 'single' | 'sweep'; ledger: TrialLedger; unavailable: Readonly<Record<string, string>> }>
export type ResultDimension = Readonly<{ id: string; label: string; values: readonly ParamValue[]; labels: readonly string[] }>
/** A part of the results the platform may not have built; `reason` says why. */
export type ResultFeature = Readonly<{ status: string; reason: string }>
export type TestResults = Readonly<{
  id: string
  thesisId: string
  statement: string
  /** The run's job; absent from older backends, null when unread. */
  job?: Job | null
  /** An `expired` test has no variants and no series. */
  status: 'completed' | 'expired'
  dimensions: readonly ResultDimension[]
  variants: readonly Variant[]
  benchmarkSeries: readonly number[] | null
  dates: readonly string[] | null
  unavailable: Unavailable
  receipt: Quote | null
  /** When `applied` is false nothing is held back: the series cover the whole out-of-sample period. */
  holdOut: HoldOut
  /** Precomputed settings for adjusting a result without a new run. */
  grids: ResultFeature
  /** The operator and the trial ledger (finance-backend #145). Absent from older backends; null with `unavailable.envelope`. */
  envelope?: TestEnvelope | null
  /** The level the best of the completed trials reaches by chance (finance-backend #148). Absent from older backends; null with `unavailable.chanceLine`. */
  chanceLine?: ChanceLine | null
  /**
   * The latest keep recorded from this test (finance-backend #155, B2.6), or null when none
   * of its variants was kept. Absent from older backends. Only `variantId` is read here.
   */
  kept?: KeptVariant | null
  /** Variants of a set that failed before a result (finance-backend #158). Absent from older backends; `[]` when none failed. */
  failedVariants?: readonly FailedVariant[]
  /** Distinct work by stage over every admitted variant (#164). Null with `unavailable.stageCounts`. */
  stageCounts?: StageCounts | null
  /** Honest set results (R5 G2, D6, #173). Internal plan; null with `unavailable.setResults`. */
  setResults?: SetResults | null
}>

/* ---------- honest set results (finance-backend #173, R5 G2 and D6) ---------- */

export type SetEstimate = Readonly<{ point: number | null; interval90: readonly [number, number] | null }>
/** What "pick the best so far" earned, using only the past: the base first, then the best to date every step. */
export type PickedForward = Readonly<{
  method: string
  firstStep: string
  switchingCosts: string
  stepDays?: number | null
  picks: readonly Readonly<{ fromDate: string; variantId: string }>[]
  switches: number
  /** Equity multipliers on the set's dates. */
  series: readonly number[] | null
  /** Set results v2 only: B2.1's expanded percentile at `intervalTail` (below 5%) for
   * `independentBlocks` (2 to 12), with the longest label horizon among the variants. */
  intervalRule?: 'expanded_percentile'
  labelHorizonDays?: number | null
  independentBlocks?: number
  intervalTail?: number
  netReturn: SetEstimate
  sharpe: SetEstimate
}>
/** CSCV: the share of splits where the best on one half ranks at or below the median on the other. */
export type OverfitProbability = Readonly<{ probability: number; medianLogit: number | null }>
/** White's reality check on the best Sharpe: the bar the best must clear when no variant has merit. */
export type JointBar = Readonly<{ barSharpe: number; bestVariantId: string; bestSharpe: number; clearsBar: boolean; pValue: number | null }>
export type SetResults = Readonly<{
  /** 2 since ENG-346's coverage fix: the picked-forward ranges are expanded percentiles. */
  version: 1 | 2
  baseVariantId: string
  distinctResults: number
  keptVariantId: string | null
  keptPickedAfterResults: boolean
  pickedForward: PickedForward | null
  overfitProbability: OverfitProbability | null
  jointBar: JointBar | null
  unavailable: Readonly<Record<string, string>>
}>

/* ---------- hold-out (finance-backend #162, B3.1) ---------- */

/**
 * One opening of a hold-out by its owner: of one variant of this run. Each variant can have its own,
 * on the same months.
 */
export type HoldOutOpening = Readonly<{
  testId: string
  variantId: string
  keepIndex: number
  openedBy: string
  openedAt: string
  from: string
  to: string
  configurationsSeen: number
  seenBefore: boolean
}>
/**
 * Which trading days the hold-out's numbers count (finance-backend `days`, ENG-1723). `version` is the rule of the
 * run: 2 counts the returns that end in its dates, 1 is every run before it. `sessions` is `counted` plus the two
 * parts left out, and `countedWithoutPrediction` is part of `counted`; what was not recorded is null.
 */
export type HoldOutDays = Readonly<{ version: 1 | 2; sessions: number | null; counted: number | null; countedWithoutPrediction: number | null; afterLastPeriod: number | null; noPrediction: number | null }>
/**
 * The sealed numbers, served once opened and only to the internal plan. `testPeriods` counts the periods whose test
 * days meet the hold-out's dates; `days` says which days `tradingDays` is out of. Both absent from older backends.
 */
export type HoldOutResults = Readonly<{ variantId: string; tradingDays: number | null; metrics: Readonly<Record<string, number | null>>; testPeriods?: TestPeriods | null; days?: HoldOutDays | null; /** The program that measured them is not the one of the main test (ENG-504); null when one of the two was not recorded. */ enginesChanged?: boolean | null; unavailable?: Readonly<Record<string, string>> }>
/**
 * A completed variant with no hold-out numbers to open, and why (ENG-1695): the codes of a `FailedVariant`,
 * all null when the worker recorded none. A null reason says why in `unavailable.failureReason`.
 */
export type NotScored = Readonly<{ variantId: string; failureStage: string | null }> & Required<FailureCodes>
/* The hold-out as its own step (ENG-504). The three fields are absent from a backend that runs it inside the main test. */
/**
 * What the owner can ask for now: the hold-out of the kept variant. `stored`: an older run already has its
 * numbers, so it opens free and at once; else it is a job of its own, at `cost`, the price to show and to send back.
 * `mayNotFinish`: the guess of `estimatedSeconds` is above `limitSeconds`, the longest such a job may run (null when not known; absent from older backends).
 * `until`: when the data of the main test goes, after which nothing can be asked; null is no last day.
 */
export type HoldOutAsk = Readonly<{ variantId: string; stored: boolean; cost: number | null; estimatedSeconds: number | null; limitSeconds?: number | null; mayNotFinish: boolean | null; until: string | null }>
export type HoldOutJobStatus = 'queued' | 'running' | 'completed' | 'failed' | 'cancelled'
/** The last hold-out job of a run. `cost`: what is reserved while it waits or runs, then what was charged (0 without numbers). `failure`: only when failed, null when no reason was stored. */
export type HoldOutJob = Readonly<{ id: string; variantId: string; status: HoldOutJobStatus; askedAt: string; cancelRequested: boolean; cost: number; failure: NotScored | null }>
/** The opened hold-out of another variant of the run. */
export type HoldOutOther = Readonly<{ opened: HoldOutOpening; results: HoldOutResults | null }>
/**
 * The results' `hold_out`. `status`: `not_available` (reason `not_built`, `not_requested`,
 * `not_enough_history`), `sealed` (`not_opened`) or `opened` (`opened_once`). The fields after
 * `applied` are absent from older backends.
 */
export type HoldOut = ResultFeature & Readonly<{
  applied: boolean
  months?: number | null
  from?: string | null
  to?: string | null
  /** The owner has already seen results on some of these dates: another run's period, an opening, or the evidence of a feature. */
  seenBefore?: boolean | null
  /** How often the owner opened any of these months for the same stocks, outcome and rule, in any run. Absent from older backends. */
  looks?: number | null
  /** Of the kept variant once it has opened them, else of the newest opening. */
  opened?: HoldOutOpening | null
  results?: HoldOutResults | null
  /** The hold-outs of the other variants of this run, the newest first. Absent from older backends. */
  others?: readonly HoldOutOther[]
  /** Every completed variant without hold-out numbers; empty when each has them. Absent from older backends. */
  notScored?: readonly NotScored[]
  /** Null when nothing can be asked now; `askUnavailable` then says why, unless there is nothing to ask. */
  ask?: HoldOutAsk | null
  askUnavailable?: string | null
  job?: HoldOutJob | null
}>
export const HOLDOUT_REFUSALS = ['run_not_completed', 'results_expired', 'internal_plan_required', 'holdout_not_kept', 'variant_not_kept', 'holdout_results_missing', 'read_only_role', 'price_not_confirmed', 'holdout_running', 'run_not_repeatable'] as const
export type HoldOutRefusalReason = (typeof HOLDOUT_REFUSALS)[number]
/** What asking came to: the numbers (stored ones open at once), a job that runs apart (`asked`; `created` false when it already ran), or a closed reason. */
export type HoldOutOutcome =
  | Readonly<{ outcome: 'opened' | 'asked'; created: boolean; holdOut: HoldOut }>
  | Readonly<{ outcome: 'refused'; reason: HoldOutRefusalReason; /** With `holdout_results_missing`: why the variant has no numbers. Absent from older backends. */ notScored?: NotScored | null; /** With `price_not_confirmed`: the price now. */ cost?: number | null }>
/** What a cancel came to: a job that waits ends at once, one that runs ends when the worker stops. */
export type HoldOutCancel = Readonly<{ status: HoldOutJobStatus; cancelRequested: boolean }>

export type KeptVariant = Readonly<{ variantId: string; keptAt?: string; testId?: string; thesisVersion?: number; ledger?: KeepLedger }>

/* ---------- keep a variant (finance-backend #155, B2.6) ---------- */

export type KeepLedger = Readonly<{ trialIndexInThesis: number | null; setSize: number; thesis: TrialCounts | null; family: TrialCounts | null }>
/** The keep that stands for a thesis: `standing` on the thesis, `kept` on the results. */
export type KeepRecord = Readonly<{
  thesisId: string
  keepIndex: number
  testId: string
  thesisVersion: number
  variantId: string
  keptBy: string
  keptAt: string
  ledger: KeepLedger
  unavailable: Readonly<Record<string, string>>
}>
export const KEEP_REFUSALS = ['run_not_completed', 'results_expired', 'internal_plan_required', 'guard_does_not_hold', 'guard_not_evaluated', 'guards_incomplete', 'read_only_role'] as const
export type KeepRefusalReason = (typeof KEEP_REFUSALS)[number]
export type KeepBlockingGuard = Readonly<{ id: string; state: 'does_not_hold' | 'not_evaluated'; reason: string | null }>
/** What a keep came to: recorded (or already standing), or refused with its closed reason and the guards that block. */
export type KeepOutcome =
  | Readonly<{ outcome: 'kept'; created: boolean; keep: KeepRecord }>
  | Readonly<{ outcome: 'refused'; reason: KeepRefusalReason; guards: readonly KeepBlockingGuard[] }>

/** A set's variant whose chain failed before it had a result (finance-backend #158, B2.3). */
export type FailedVariant = Readonly<{ variantId: string; failureCode: string; failureStage: string | null }> & FailureCodes

/* ---------- stress (finance-backend B2.4) and check families (B2.5) ---------- */

export const STRESS_REASONS = ['no_rows', 'simulation_failed', 'no_benchmark', 'excess_negative_at_zero_cost', 'beyond_grid', 'too_few_days'] as const
export type StressReason = (typeof STRESS_REASONS)[number]
export type StressScenario = Readonly<{
  scenario: 'base' | 'costs_x2' | 'delay_1d'
  transactionCostBps: number
  slippageBps: number
  delayDays: number | null
  days: number | null
  firstDate: string | null
  lastDate: string | null
  /** Percent. */
  netReturn: number | null
  annualizedReturn: number | null
  sharpe: number | null
  maxDrawdown: number | null
  /** Points. */
  costDragPoints: number | null
  benchmarkReturn: number | null
  excessPoints: number | null
  reason: StressReason | null
}>
/** Combined cost (transaction + slippage, bps of turnover) where the excess reaches zero, from the cost grid. */
export type StressBreakEven = Readonly<{ costBps: number | null; assumedCostBps: number; gridMaxCostBps: number; reason: StressReason | null }>
export type StressSubPeriod = Readonly<{ period: number; firstDate: string | null; lastDate: string | null; days: number | null; netReturn: number | null; benchmarkReturn: number | null; excessPoints: number | null; reason: StressReason | null }>
export type StressBlock = Readonly<{ version: 1; scenarios: readonly StressScenario[]; breakEven: StressBreakEven; subPeriods: readonly StressSubPeriod[] }>

/** Policy v2 (finance-backend B2.12, ENG-346) adds the prediction checks: two claims and one stress check. */
export const CLAIM_CHECKS = ['excess_after_costs', 'sharpe_above_chance', 'deflated_sharpe', 'skill_above_base_rate', 'calibrated'] as const
export const STRESS_CHECKS = ['costs_x2', 'one_day_late', 'break_even_cost', 'each_sub_period', 'other_seeds_agree', 'skill_positive_per_fold'] as const
export type FamilyCheckId = (typeof CLAIM_CHECKS)[number] | (typeof STRESS_CHECKS)[number]
export type FamilyName = 'claim' | 'stress' | 'placebo'
/** Holds, unclear (the interval straddles the hurdle), does not hold, or not evaluated with its reason (model-lab-checks §2). */
export type FamilyCheckState = 'holds' | 'unclear' | 'does_not_hold' | 'not_evaluated'
export const CHECK_SCALES = ['points', 'sharpe', 'probability', 'cost_multiple', 'periods', 'roc_auc', 'skill_score', 'probability_gap', 'share_of_folds'] as const
export type CheckScale = (typeof CHECK_SCALES)[number]
export type FamilyCheck = Readonly<{
  id: FamilyCheckId
  family: FamilyName
  state: FamilyCheckState
  value: number | null
  interval90: readonly [number, number] | null
  /** The plain threshold. */
  threshold: number
  /** What the state was judged against: the threshold, or the best of N trials by chance when higher. */
  hurdle: number
  hurdleSource: 'threshold' | 'best_of_n_by_chance'
  /** `lt`: the value must stay below the hurdle (B2.12 "Calibrated", a calibration gap). */
  comparison: 'gt' | 'gte' | 'lt'
  scale: CheckScale
  basis: 'interval' | 'point' | 'range'
  sampleSize: number | null
  /** The trial count the hurdle was judged on. */
  trials: number | null
  /**
   * The luck checks (`sharpe_above_chance`, `deflated_sharpe`, `skill_above_base_rate`): the chance
   * scope whose trial count set the hurdle, the larger of the two (founder decision 2026-12-07),
   * and both counts. Absent from older backends, which always judged on the thesis.
   */
  hurdleScope?: ChanceScopeName | null
  thesisTrials?: number | null
  familyTrials?: number | null
  /** The served path the value comes from, e.g. `chance_line.family.deflated_sharpe_probability`. */
  evidence: string
  reason: string | null
  /**
   * `picked_after_results` (R5 D6): the variant was picked after the set's results, so a claim
   * that would hold on public days is capped (served `unclear`, on any basis) until the hold-out.
   */
  why: 'hurdle_rose_with_trials' | 'picked_after_results' | null
}>
/** Counted inside one family only; never summed across families. */
export type FamilyCounts = Readonly<{ holds: number; doesNotHold: number; unclear: number; notEvaluated: number; checks: number }>
export type CheckFamily = Readonly<{
  family: FamilyName
  judgedOn: 'test_periods'
  holdOutKept: boolean
  checks: readonly FamilyCheck[]
  counts: FamilyCounts
  doesNotApply: readonly Readonly<{ id: string; reason: string }>[]
  notRequested: readonly string[]
  /** Claim family only (#173, D6): this variant was picked after the set's results; null on stress, absent from older backends. */
  pickedAfterResults?: boolean | null
}>
export type CheckPolicySource = 'admission' | 'not_recorded_at_admission'
export type CheckFamilies = Readonly<{
  version: 1
  policy: Readonly<{ rigor: Rigor; source: CheckPolicySource; sha256: string }>
  claim: CheckFamily
  stress: CheckFamily
  /** Reserved for finance-backend B4.1; null with `unavailable.placebo` (`not_built`). */
  placebo: CheckFamily | null
  unavailable: Readonly<Record<string, string>>
}>

/*
 * One variant in full: `GET /v1/model-lab/tests/{test_id}/variants/{variant_id}`
 * (finance-backend `app/model_lab_detail.py`, ENG-259 B1.1 and B1.2). Every field is
 * read from the variant's stored bundle; a block without a source is null with its
 * reason in `unavailable` (keys camelized at the edge: `series.netEquity`,
 * `calendarYears`, `drawdownEpisodes`, `periods.benchmarkReturn`, `folds`, …).
 */

/** The engine's own daily columns on `dates`. Equity lines start from 1 held before the first date; the rest are daily fractions. */
export type DetailSeries = Readonly<{
  netEquity: readonly number[] | null
  grossEquity: readonly number[] | null
  benchmarkEquity: readonly number[] | null
  /** 0 or negative: equity over its running peak, minus 1. */
  drawdown: readonly number[] | null
  grossExposure: readonly number[] | null
  netExposure: readonly number[] | null
  turnover: readonly number[] | null
  cost: readonly number[] | null
}>

/** A month or a year compounded from the stored equity. Returns in percent, costs in points. */
type DetailPeriod = Readonly<{
  netReturn: number
  benchmarkReturn: number | null
  excessPoints: number | null
  days: number
  firstDate: string
  lastDate: string
}>
export type DetailMonth = DetailPeriod & Readonly<{ month: string }>
export type DetailYear = DetailPeriod & Readonly<{ year: number; grossReturn: number | null; costPoints: number | null; costDragPoints: number | null }>

/** From a peak of the net equity to the first day back at it. Depth in percent, lengths in trading days. */
export type DetailEpisode = Readonly<{
  peakDate: string
  troughDate: string
  recoveryDate: string | null
  depth: number
  daysDown: number
  daysToRecover: number | null
}>

/** A fact that limits how far the numbers reach: a count out of a total. Never a verdict. */
export type DetailFinding = Readonly<{
  code: 'benchmark_days_missing' | 'rows_dropped_before_training' | 'regime_suppressed_rows' | 'regime_reduced_rows'
  count: number
  of: number | null
}>

/* The optional bundle v2 members, as the engines wrote them (null in every v1 bundle). */
/** `reason` (ENG-1570): why the period was left out, or `no_outcomes_yet`; null when it was scored, absent from older backends. */
export type DetailFold = Readonly<{ foldIndex: number; trainStart: string; trainEnd: string; testStart: string; testEnd: string; status: string; trainRows: number | null; testRows: number | null; reason?: string | null }>
export type DetailFoldMetric = Readonly<{ foldIndex: number | null; split: string | null; entityId: string | null; metricName: string; metricValue: number | null }>
export type DetailImportance = Readonly<{ foldIndex: number; feature: string; importance: number; source: string }>
export type DetailTrainingRows = Readonly<{
  rawRows: number | null
  rowsAfterFeatureSelection: number | null
  rowsAfterLabelCreation: number | null
  rowsAfterLagging: number | null
  rowsAfterDropna: number | null
  trainRows: number | null
  testRows: number | null
}>
/** One cost and slippage scenario of the robustness report. Returns and drawdown in percent. */
export type DetailCostScenario = Readonly<{
  transactionCostBps: number
  slippageBps: number
  totalReturn: number | null
  annualizedReturn: number | null
  maxDrawdown: number | null
  costDragPoints: number | null
  sharpe: number | null
  sortino: number | null
  avgTurnover: number | null
}>
export type DetailSignalAction = Readonly<{ column: string; value: string | null; rows: number }>

/*
 * Phase 4 ("try to break it") members of the variant detail. All optional: an older
 * backend omits them and the page reads as before. Every value set the backend declares
 * closed (a `Literal`) is closed here too, with the same members; only the backend's open
 * text (audit reasons, decision policy, time zone, config paths) stays a string. A value
 * outside a closed set, or a shape that does not fit, makes that one member null with
 * `detail_part_unreadable`, never the whole page (`results.ts`).
 */

/* The closed sets, as finance-backend declares them (`app/model_lab_timing.py`, `app/model_lab_detail.py`). */
export const TIMING_AT = ['close', 'open', 'decision'] as const
export const TIMING_ROLES = ['feature', 'context'] as const
/* Timing contract v2 (R6 C1/C4, ENG-339): the parts of a session, how precise a time is, and the bar a run reads. */
export const TIMING_VERSIONS = [1, 2] as const
export const TIMING_PARTS = ['pre', 'open', 'regular', 'close', 'post', 'night'] as const
export const TIMING_RESOLUTIONS = ['day', 'second', 'unknown'] as const
export const TIMING_INSTANT_FIELDS = ['measuredAt', 'publishedAt', 'availableAt', 'decidedAt', 'tradedAt'] as const
export const BAR_SESSIONS = ['regular', 'extended', 'all'] as const
export const BAR_CLOSES = ['official', 'last_trade'] as const
export const TIME_UNITS = ['session', 'bar'] as const
export const EXECUTION_MODES = ['signal_close', 'next_close', 'next_open'] as const
export const ROW_FILTERS = ['feature_selection', 'incomplete_rows', 'test_windows'] as const
export const ROW_FILTER_REASONS = ['entity_not_in_run', 'missing_feature_label_or_lag', 'not_in_a_completed_test_window'] as const
export const ROW_FILTER_UNAVAILABLE = ['not_recorded', 'counts_inconsistent'] as const
export const AUDIT_TESTS = ['permutation', 'shuffled_labels', 'label_shift', 'input_delay', 'planted_future_input'] as const
export const AUDIT_METRICS = ['roc_auc', 'spearman'] as const
export const AUDIT_STATUSES = ['ok', 'not_available'] as const

export type TimingAt = (typeof TIMING_AT)[number]
export type TimingRole = (typeof TIMING_ROLES)[number]
export type TimingPart = (typeof TIMING_PARTS)[number]
/** `day`: the source holds a date only, so any clock time shown with it is a convention, never a measured instant. */
export type TimingResolution = (typeof TIMING_RESOLUTIONS)[number]
export type TimingInstantField = (typeof TIMING_INSTANT_FIELDS)[number]
export type ExecutionMode = (typeof EXECUTION_MODES)[number]
export type RowFilterCode = (typeof ROW_FILTERS)[number]
export type RowFilterReason = (typeof ROW_FILTER_REASONS)[number]
export type RowFilterUnavailable = (typeof ROW_FILTER_UNAVAILABLE)[number]
export type AuditTestCode = (typeof AUDIT_TESTS)[number]
export type AuditMetric = (typeof AUDIT_METRICS)[number]
export type AuditStatus = (typeof AUDIT_STATUSES)[number]

/** A session counted on the entity's own rows from the measured row (0), and when in that session. */
export type TimingStop = Readonly<{
  session: number
  at: TimingAt
  source: string
  /** v2 only (absent in v1): the part of the session. */
  part?: TimingPart | null
  /** v2 only: an ISO-8601 instant with its offset, set only when `resolution` is `second`. */
  instant?: string | null
  /** v2 only. */
  resolution?: TimingResolution
}>

/** v2: when, in the exchange's or the decision's clock, a stop happens, and how precisely the source knows it. */
export type TimingClock = Readonly<{
  part: TimingPart | null
  /** Local wall-clock `HH:MM` in `timezone`; with resolution `day` it is a convention. */
  localTime: string | null
  timezone: string | null
  resolution: TimingResolution
  source: string
}>

/** v2: the bar the run reads (finance-backend dataset manifest `bars`). */
export type TimingBar = Readonly<{ frequency: string; session: (typeof BAR_SESSIONS)[number]; close: (typeof BAR_CLOSES)[number]; source: string }>

/** One input's measured → published → used → traded (finance-backend #149, `timing.inputs`). */
export type TimingInput = Readonly<{
  name: string
  /** An input that is both is served once as `feature`. */
  role: TimingRole
  /** A convention (the row's own close), not a stored fact. */
  measured: TimingStop | null
  /** Always null today: the worker does not export when an input was published. */
  published: TimingStop | null
  used: TimingStop | null
  traded: TimingStop | null
  unavailable: Readonly<Record<string, string>>
}>

/** The timing contract the variant ran under, as data (finance-backend #149). */
export type DetailTiming = Readonly<{
  version: (typeof TIMING_VERSIONS)[number]
  /** v2 only. */
  bar?: TimingBar
  /** v2 only: what `*Sessions` count. */
  timeUnit?: (typeof TIME_UNITS)[number]
  /** v2 only: measured, published, available, decided and traded, each with its resolution. */
  instants?: Readonly<Record<TimingInstantField, TimingClock>>
  featureLagSessions: number | null
  executionMode: ExecutionMode | null
  signalToReturnLagSessions: number | null
  labelHorizonSessions: number | null
  decisionTimePolicy: string | null
  decisionTimezone: string | null
  strictAvailability: boolean | null
  failClosedMissingTimestamp: boolean | null
  inputs: readonly TimingInput[] | null
  /** Each fact's config path. Not shown: it names the platform's storage. */
  sources: Readonly<Record<string, string>>
  unavailable: Readonly<Record<string, string>>
}>

/** Rows in and out of one filter before scoring (finance-backend #149, `rows_by_filter`). */
export type DetailRowFilter = Readonly<{
  filter: RowFilterCode
  rowsIn: number | null
  rowsOut: number | null
  dropped: number | null
  reason: RowFilterReason
  /** Set when the counts cannot be shown. */
  unavailable: RowFilterUnavailable | null
}>

/** The null distribution one audit test drew, with its seed on the row. */
export type AuditNull = Readonly<{
  mean: number
  std: number | null
  quantiles: Readonly<{ q01: number; q05: number; q50: number; q95: number; q99: number }> | null
  draws: readonly number[] | null
}>

/** One test that tried to break the result (finance-backend #152). Data, not a check: no state yet (B2.5). */
export type AuditTest = Readonly<{
  test: AuditTestCode
  shiftDays: number | null
  nRows: number | null
  nFolds: number | null
  nDraws: number | null
  seed: number | null
  /** `roc_auc` (chance 0.5) or `spearman` (chance 0). */
  metric: AuditMetric | null
  observed: number | null
  baseline: number | null
  chance: number | null
  pValue: number | null
  /** (observed − chance) / (baseline − chance), on `input_delay` rows only. */
  skillRetained: number | null
  null: AuditNull | null
  caught: boolean | null
  status: AuditStatus
  /** Open text on the backend: known codes get words, others are shown as written. */
  reason: string | null
  unavailable: Readonly<Record<string, string>>
}>

export type LeakageAudit = Readonly<{
  version: number
  counts: Readonly<{ tests: number; evaluated: number; notAvailable: number }>
  tests: readonly AuditTest[]
}>

/*
 * The prediction block (finance-backend #153, `app/model_lab_prediction.py`, version 1):
 * computed at read time from what the bundle stores, nothing re-estimated. A missing
 * part is null with its reason under `unavailable["prediction.<part>"]`, never 0.
 */
/** One metric of one fold: in sample (`train`) against out of sample (`test`); `gap` = in − out, null if either side is missing. */
export type PredictionMetricPair = Readonly<{ metricName: string; inSample: number | null; outOfSample: number | null; gap: number | null }>
export type PredictionFold = Readonly<{
  foldIndex: number
  trainStart: string
  trainEnd: string
  testStart: string
  testEnd: string
  status: string
  /** As `DetailFold.reason`. */
  reason?: string | null
  trainRows: number | null
  testRows: number | null
  baseRateInSample: number | null
  baseRateOutOfSample: number | null
  metrics: readonly PredictionMetricPair[]
}>
/** One input's importance over the folds that reported it (the engine keeps each fold's top 50). Magnitudes only: `signKeptFolds` is always null. */
export type PredictionImportanceRange = Readonly<{ feature: string; source: string; foldsReported: number; median: number; min: number; max: number; signKeptFolds: number | null }>
/** One of ten equal bins of the out-of-fold probability; the means are null in an empty bin. */
/**
 * `unscored_tail` v1 (finance-backend #250, `app/model_lab_tail.py`). `reason` is null when no
 * session is left without a return or a label; `hold_out_cut` when the public pass ends at the
 * hold-out, `data_end` when the data ends.
 *
 * The last three (ENG-616, finance-backend #259) come from the run's fold plan: the run's end,
 * the panel sessions after `lastSession` that no walk-forward fold scores, and why. Absent from
 * older backends; null when the run recorded none, or with `unavailable["unscoredTail.coverage"]`
 * (`coverage_mismatch`, `export_invalid`).
 */
export type UnscoredTail = Readonly<{
  version: 1
  reason: 'hold_out_cut' | 'data_end' | null
  lastSession: string
  lastBookedSession: string | null
  sessionsWithoutReturn: number
  signalRowsWithoutReturn: number
  lastLabelledSession: string | null
  sessionsWithoutLabel: number
  predictionRowsWithoutLabel: number
  runEndSession?: string | null
  sessionsWithoutPrediction?: number | null
  withoutPredictionReason?: 'test_window_past_run_end' | null
}>
export type ReliabilityBin = Readonly<{ lower: number; upper: number; count: number; meanPredicted: number | null; observedFrequency: number | null }>
/**
 * `skippedRows` is the sum of the two counts after it (ENG-664): rows without a probability,
 * and scored rows whose label has not matured yet. An older backend serves only the sum.
 */
export type PredictionReliability = Readonly<{ bins: readonly ReliabilityBin[]; count: number; skippedRows: number; rowsWithoutProbability?: number; rowsWithoutLabel?: number; folds: number; baseRate: number }>
export type DetailPrediction = Readonly<{
  version: 1
  folds: readonly PredictionFold[] | null
  importanceRanges: readonly PredictionImportanceRange[] | null
  importanceFolds: number | null
  reliability: PredictionReliability | null
}>

/*
 * The signal test (kind K1 on the user's picks, finance-backend B4.3,
 * `app/model_lab_signal.py` `SignalTestBlock`, contract `signal_test.v1`), camelized.
 * No route serves it yet (slice 4); the run page reads it from the variant detail.
 * Returns and spreads in percent; rank IC and monotonicity from -1 to 1. Every null
 * value has its reason in `unavailable`, keyed by its path as served and camelized at
 * the edge: `horizons[h=5].rankIc`, `horizons[h=5].tickers[DDD].rankIc`,
 * `staircase[h=5].bars[b=10].stats`, and the three fixed interval keys.
 */
export const SIGNAL_CONTRACT = 'signal_test.v1'
/** The layers a signal test does not exercise, and the one reason (`SignalNotExercised`). */
export const SIGNAL_NOT_EXERCISED = ['prediction', 'portfolio'] as const
export const SIGNAL_NOT_EXERCISED_REASONS = ['no_model_trained_no_positions_simulated'] as const
/** Why a statistic is null (finance-ml-lab `signal_test.UNAVAILABLE_REASONS`), plus the fixed interval reason. Closed. */
export const SIGNAL_UNAVAILABLE = ['no_observations', 'insufficient_observations', 'constant_signal', 'constant_return', 'intervals_not_built'] as const
export const SIGNAL_BUCKETS = 10

export type SignalUnavailable = (typeof SIGNAL_UNAVAILABLE)[number]
/** Lower first. Null in every block served today (`intervals_not_built`); drawn only once served. */
export type SignalInterval = readonly [number, number]
export type SignalBar = Readonly<{
  /** 1 (lowest tenth of the input) to 10 (highest). */
  bucket: number
  lowerPercentile: number
  upperPercentile: number
  observations: number
  /** Distinct dates among the observations. */
  dates: number
  /** Percent. The three statistics are all served or all null (an empty bar). */
  meanForwardReturn: number | null
  meanForwardReturnInterval: SignalInterval | null
  medianForwardReturn: number | null
  /** 0 to 1. */
  hitRate: number | null
}>
export type SignalStair = Readonly<{ horizonDays: number; bars: readonly SignalBar[] }>
export type SignalTicker = Readonly<{
  ticker: string
  rankIc: number | null
  observations: number
  independentWindows: number
  firstDate: string | null
  lastDate: string | null
}>
export type SignalHorizon = Readonly<{
  horizonDays: number
  /** The mean of the tickers' own rank ICs. */
  rankIc: number | null
  rankIcInterval: SignalInterval | null
  observations: number
  independentWindows: number
  firstDate: string | null
  lastDate: string | null
  /** Percentage points: the top bar's mean minus the bottom bar's. */
  topMinusBottom: number | null
  topMinusBottomInterval: SignalInterval | null
  /** How closely the ten bars rise in order, -1 to 1. */
  monotonicity: number | null
  tickers: readonly SignalTicker[]
}>
export type SignalNotExercised = Readonly<{ layers: readonly (typeof SIGNAL_NOT_EXERCISED)[number][]; reason: (typeof SIGNAL_NOT_EXERCISED_REASONS)[number] }>
/**
 * A part that does not fit is null with `detail_part_unreadable` under its own key
 * (`method`, `horizons`, `staircase`, `doesNotApply`): one bad horizon nulls all of
 * `horizons`, one bad bar all of `staircase`. A reason outside the closed set becomes
 * `detail_part_unreadable` for that one value (`results.ts`).
 */
export type SignalTest = Readonly<{
  contract: typeof SIGNAL_CONTRACT
  /** How the engine measures, fixed by the contract version (`buckets`, `bucketing`, `rankIc`, `pooledRankIc`, `forwardReturn`, `independentWindows`, `sample`). */
  method: Readonly<Record<string, string | number>> | null
  horizons: readonly SignalHorizon[] | null
  staircase: readonly SignalStair[] | null
  doesNotApply: SignalNotExercised | null
  unavailable: Readonly<Record<string, string>>
}>

export type VariantDetail = Readonly<{
  id: string
  thesisId: string
  variantId: string
  /** The variant's job; absent from older backends, null when unread. */
  job?: Job | null
  /**
   * The report as a list of blocks (K-architecture §2.10), when the backend serves one;
   * absent today. No block id is known yet, so every block draws as a generic table.
   */
  blocks?: readonly ResultBlock[]
  status: 'completed' | 'expired'
  values: VariantValues | null
  returnBasis: ReturnBasis | null
  matchesLabelBasis: boolean | null
  benchmarkSymbol: string | null
  dates: readonly string[] | null
  series: DetailSeries | null
  /** What puts a return in a month or a year: the day it ends, or the day of its signal in a run that did not record its ends. Absent from older backends. */
  datedBy?: 'return_end' | 'signal_day'
  monthly: readonly DetailMonth[] | null
  calendarYears: readonly DetailYear[] | null
  /** The ten deepest, deepest first; `drawdownEpisodeCount` says how many there were. */
  drawdownEpisodes: readonly DetailEpisode[] | null
  drawdownEpisodeCount: number | null
  findings: readonly DetailFinding[]
  testPeriods?: TestPeriods | null
  folds: readonly DetailFold[] | null
  foldMetrics: readonly DetailFoldMetric[] | null
  importance: readonly DetailImportance[] | null
  trainingRows: DetailTrainingRows | null
  costGrid: readonly DetailCostScenario[] | null
  signalActions: readonly DetailSignalAction[] | null
  /** Absent from a backend before finance-backend #149; null with its reason in `unavailable.timing`. */
  timing?: DetailTiming | null
  /** Absent before finance-backend #149; null with `unavailable.rowsByFilter`. */
  rowsByFilter?: readonly DetailRowFilter[] | null
  /** Absent before finance-backend #152; null with `unavailable.leakageAudit` (`not_requested` until thorough runs ask for it). */
  leakageAudit?: LeakageAudit | null
  /** Absent from a backend older than #153; null with `unavailable.prediction` when the bundle has no daily series. */
  prediction?: DetailPrediction | null
  /** Costs ×2, one day late, break-even and thirds (finance-backend B2.4). Absent from older backends; null with `unavailable.stress`. */
  stress?: StressBlock | null
  /** Claim and stress check families (finance-backend B2.5, #163). Absent from older backends; null with `unavailable.checkFamilies`. */
  checkFamilies?: CheckFamilies | null
  /**
   * The Checks tally (FV-41, `check_summary`), read by `lib/model-lab/check-summary.ts`: served,
   * unavailable with its reason, or absent (an older backend). Never thrown.
   */
  checkSummary?: CheckSummaryRead
  /** The last sessions with signals without a return and predictions without a label, and why (ENG-667). Absent from older backends; null with `unavailable.unscoredTail`. */
  unscoredTail?: UnscoredTail | null
  /** A signal test's block (kind K1); absent on a strategy run and from every backend today. Null with `unavailable.signalTest`. */
  signalTest?: SignalTest | null
  /* FO-4: four blocks the backend serves on variant detail (`run-context.ts`). Absent from older backends; null with their reason. */
  regimes?: RegimeBlock | null
  namedEpisodes?: NamedEpisodes | null
  seedVariance?: SeedVariance | null
  benchmarks?: BenchmarkBlock | null
  /* ENG-1061: what came first in the job "Gain before loss", and after how long. Absent from older backends; null with their reason. */
  winsLosses?: WinsLosses | null
  timeToOutcome?: TimeToOutcome | null
  unavailable: Readonly<Record<string, string>>
}>

/* ---------- alerts ---------- */

export type AlertTone = 'ok' | 'warn' | 'bad'
export type AlertItem = Readonly<{
  id: string
  kind: 'panel' | 'thesis'
  source: string
  sourceId: string
  tone: AlertTone
  at: string
  title: string
  why: string
  rule: string
  before: Readonly<{ count: number; of: number }> | null
  after: Readonly<{ count: number; of: number }> | null
  read: boolean
}>

/* ---------- compare two runs (finance-backend #156, B2.9) ---------- */

/** The four comparability facts, always in this order. */
/** Those four, and `job` (N-decisions §1), the fifth; an older backend sends it only as `job_fact`. */
export type CompareFactName = 'period' | 'snapshot' | 'benchmark' | 'costs' | 'job'
export type CompareFactState = 'same' | 'differs' | 'unknown'
export type PeriodFactValue = Readonly<{ start: string | null; end: string | null }>
export type SnapshotFactValue = Readonly<{ datasetSha256: string | null }>
export type BenchmarkFactValue = Readonly<{ symbol: string | null; type: 'price' | 'total_return' | 'cash' | null; returnBasis: ReturnBasis | null }>
export type CostsFactValue = Readonly<{ costsEnabled: boolean | null; transactionCostBps: number | null; slippageBps: number | null }>
export type JobFactValue = Readonly<{ job: Job | null }>

/** One fact with both sides' recorded values; `unknown` when either side did not record it. */
export type CompareFact =
  | Readonly<{ fact: 'period'; state: CompareFactState; a: PeriodFactValue; b: PeriodFactValue }>
  | Readonly<{ fact: 'snapshot'; state: CompareFactState; a: SnapshotFactValue; b: SnapshotFactValue }>
  | Readonly<{ fact: 'benchmark'; state: CompareFactState; a: BenchmarkFactValue; b: BenchmarkFactValue }>
  | Readonly<{ fact: 'costs'; state: CompareFactState; a: CostsFactValue; b: CostsFactValue }>
  | Readonly<{ fact: 'job'; state: CompareFactState; a: JobFactValue; b: JobFactValue }>
export type JobFact = Extract<CompareFact, { fact: 'job' }>

/** A setting that differs, already worded by the backend (`"60%"`, `"5 bps"`); null on the side that lacks it. */
export type ConfigDifference = Readonly<{ key: string; label: string; a: string | null; b: string | null }>

/** One calendar year on the shared dates: each side's return in percent, A − B in points. */
export type DifferenceYear = Readonly<{
  year: number
  aReturn: number | null
  bReturn: number | null
  differencePoints: number | null
  days: number
  firstDate: string
  lastDate: string
  /**
   * Why a figure of this year is null (finance-backend REQ-057, ENG-373), keyed by field
   * (`aReturn`, `bReturn`, `differencePoints`); empty when the three are served. Today the only
   * reason is `nonfinite_estimate`. Absent from an older backend.
   */
  unavailable?: Readonly<Record<string, string>>
}>

/** A minus B on the dates both runs share. `daily` is a fraction; totals are percentage points. */
export type PairedDifference = Readonly<{
  /** 2 since ENG-346's coverage fix: the 90% range is B2.1's expanded percentile. */
  version: 1 | 2
  method: 'stationary_block_bootstrap'
  seed: number
  resamples: number
  meanBlockLengthDays: number | null
  meanBlockLengthRule: 'ceil_cube_root_trading_days'
  /** v2 only: the range is read at `intervalTail` (below 5%) for `independentBlocks` (2 to 12),
   * with the longer label horizon of the two runs. */
  intervalRule?: 'expanded_percentile'
  independentBlocks?: number | null
  intervalTail?: number | null
  labelHorizonDays?: number | null
  sharedDays: number
  aOnlyDays: number
  bOnlyDays: number
  dates: readonly string[]
  daily: readonly number[]
  totalPoints: IntervalEstimate
  annualizedMeanPoints: IntervalEstimate
  calendarYears: readonly DifferenceYear[]
}>

/** `testPeriods`: this side's test periods (ENG-1570), null with `unavailable.testPeriods`; absent from older backends. */
export type CompareSide = Readonly<{ testId: string; thesisId: string; variantId: string | null; status: 'completed' | 'expired'; testPeriods?: TestPeriods | null; unavailable?: Readonly<Record<string, string>> }>

/**
 * `GET /v1/model-lab/compare` (camelized). Facts first; `difference` only when all
 * four are `same`, otherwise null with its reason in `unavailable.difference`.
 */
export type RunComparison = Readonly<{
  version: 1
  a: CompareSide
  b: CompareSide
  comparable: boolean
  facts: readonly CompareFact[] | null
  factsDiffer: readonly CompareFactName[]
  factsUnknown: readonly CompareFactName[]
  configDiff: readonly ConfigDifference[] | null
  difference: PairedDifference | null
  unavailable: Readonly<Record<string, string>>
  /**
   * The job guard, from either shape the backend may serve: the fifth row of `facts`,
   * or the separate `job_fact` field (finance-backend BE-2). Null while neither is served.
   */
  jobFact?: JobFact | null
}>

/** One side asked for: a run and, for a set, the variant. */
export type CompareRef = Readonly<{ testId: string; variantId: string | null }>

/* ---------- run context blocks on variant detail (FO-4; finance-backend B2.8, B4.4, R5 D2) ---------- */

/** The market label known on each day (B2.8, `app/model_lab_regimes.py`): `high` is a rough market, `low` a calm one. */
export type Regime = 'high' | 'low' | 'missing'
export type RegimeSummary = Readonly<{
  regime: Regime
  days: number
  spells: number
  rows: number
  suppressedRows: number
  reducedRows: number
  seriesDays: number
  /** Percent, compounded over the days of the daily series in this label. */
  netReturn: number | null
  benchmarkReturn: number | null
}>
export type RegimeSpell = Readonly<{ regime: Regime; firstDate: string; lastDate: string; days: number }>
export type RegimeBlock = Readonly<{
  version: 1
  column: 'vix_regime_high'
  threshold: number
  featureLagSessions: number | null
  labels: readonly Readonly<{ date: string; regime: 'high' | 'low' | null }>[]
  regimes: readonly RegimeSummary[]
  spells: readonly RegimeSpell[]
}>

/** A fixed, versioned market episode (B4.4, `app/model_lab_episodes.py`); numbers only when the run covers it whole. */
export type NamedEpisode = Readonly<{
  id: string
  name: string
  start: string
  end: string
  description: string
  coverage: 'covered' | 'partly_covered' | 'not_covered'
  firstDate: string | null
  lastDate: string | null
  sessions: number | null
  /** Percent, close of `firstDate` to close of `lastDate`. */
  strategyReturn: number | null
  benchmarkReturn: number | null
  /** Points. */
  excessPoints: number | null
  /** Mean daily gross exposure, percent. */
  averageGrossExposure: number | null
}>
export type NamedEpisodes = Readonly<{
  version: string
  contentSha256: string
  definition: string
  firstDate: string
  lastDate: string
  covered: number
  episodes: readonly NamedEpisode[]
}>

/** The run's own seed and the extra seeds the engine refitted (B4.4, `app/model_lab_seed_variance.py`). */
export type SeedRun = Readonly<{
  seed: number | null
  runSeed: boolean
  status: 'ok' | 'failed' | 'skipped'
  reason: 'time_budget' | null
  foldCount: number
  metrics: readonly Readonly<{ metricName: string; value: number | null }>[]
  netReturn: number | null
  excessReturn: number | null
}>
export type SeedMetricSpread = Readonly<{ metricName: string; n: number; runValue: number | null; min: number | null; median: number | null; max: number | null }>
export type SeedVariance = Readonly<{
  seedParameter: string
  runSeed: number | null
  n: number
  completed: number
  seeds: readonly SeedRun[]
  summary: readonly SeedMetricSpread[]
}>

/**
 * What the price of each stock did after each test day of a "Gain before loss" run (`app/model_lab_outcome.py`):
 * the gain first, the loss first, or neither in the days it was given. Not what the model said.
 */
export type OutcomeKey = 'gainFirst' | 'lossFirst' | 'neither'
/** `share` is of the rows with an answer, 0 to 1. */
export type OutcomeRows = Readonly<{ rows: number; share: number }>
export type WinsLosses = Readonly<{ version: 1; rows: number; rowsWithOutcome: number; rowsWithoutOutcome: number }> & Readonly<Record<OutcomeKey, OutcomeRows>>
/** Trading days from the test day to its answer, in equal parts of the days given; `toSessions` null reads "or more". */
export type OutcomeBin = Readonly<{ fromSessions: number; toSessions: number | null }> & Readonly<Record<OutcomeKey, number>>
export type OutcomeTime = Readonly<{ rows: number; medianSessions: number | null }>
export type TimeToOutcome = Readonly<{ version: 1; horizonSessions: number; calendars: readonly string[]; bins: readonly OutcomeBin[] }> & Readonly<Record<OutcomeKey, OutcomeTime>>

/** Every benchmark drawn together at read time (R5 D2, `app/model_lab_benchmarks.py`); not counted as trials. */
export type BenchmarkLine = Readonly<{
  symbol: string
  choice: 'market' | 'big-tech' | 'total-market' | 'small-caps' | null
  declared: boolean
  equity: readonly number[]
  /** Percent. */
  totalReturn: number
  excessPoints: number | null
  daysMissing: number
}>
export type BenchmarkBlock = Readonly<{
  version: 1
  declared: string
  basis: 'price' | 'total_return' | null
  countedAsTrials: false
  series: readonly BenchmarkLine[]
}>

/* ---------- result blocks (K-architecture §2.10) ---------- */

/** A block's state: drawn, does not apply (one quiet line), not evaluated (with its reason), or withheld by the plan. */
export type ResultBlockState = 'ok' | 'not_applicable' | 'not_evaluated' | 'locked'
/** One block of a report. `data` is read only by a block that knows its id; any other id is a generic table. */
export type ResultBlock = Readonly<{ id: string; state: ResultBlockState; reason: string | null; data: unknown }>

/* ---------- errors ---------- */

export type ModelLabErrorCode =
  | 'unauthenticated'
  | 'forbidden'
  | 'not-found'
  | 'conflict'
  | 'invalid'
  | 'quota'
  | 'rate-limited'
  | 'unavailable'
  | 'failed-verification'
  | 'upstream'

/**
 * One line per error code, for the places that say it inline right after a
 * reader's action (a quote, a run, a candidate).
 * The reader's words: no "we", no apology, no internal terms. Page and block
 * states use the PromptPanel catalog instead (`lib/state-copy.ts`, `lab.error.*`).
 */
export const MODEL_LAB_ERROR_MESSAGES: Readonly<Record<ModelLabErrorCode, string>> = {
  unauthenticated: 'Sign in to use Model Lab.',
  forbidden: 'Your account can’t do this.',
  'not-found': 'Not found in your Model Lab.',
  conflict: 'This changed since you opened it. Reload and try again.',
  invalid: 'Check what you entered and try again.',
  quota: 'Your account doesn’t have enough left for this run.',
  'rate-limited': 'Too many requests at once. Try again in a moment.',
  unavailable: 'Model Lab didn’t respond. Try again in a moment.',
  'failed-verification': 'These results failed verification. Trying again won’t change them.',
  upstream: 'That didn’t go through. Try again.',
}

export class ModelLabError extends Error {
  /** `reason`: the platform's own closed code for the refusal, when it sent one. The words are the site's. */
  constructor(
    readonly code: ModelLabErrorCode,
    readonly retryAfter: number | null = null,
    readonly reason: string | null = null
  ) {
    super(MODEL_LAB_ERROR_MESSAGES[code])
  }
}

/** The closed code of a refusal (`{reason}`), or null: a sentence, a list of field errors and an older backend's text are not one. */
export function refusalReason(detail: unknown): string | null {
  const reason = !!detail && typeof detail === 'object' ? (detail as { reason?: unknown }).reason : null
  return typeof reason === 'string' && /^[a-z][a-z0-9_]{0,63}$/.test(reason) ? reason : null
}

export function errorFromStatus(status: number, retryAfter: number | null = null, reason: string | null = null): ModelLabError {
  if (status === 401) return new ModelLabError('unauthenticated')
  if (status === 403) return new ModelLabError('forbidden', null, reason)
  if (status === 404) return new ModelLabError('not-found')
  if (status === 409) return new ModelLabError('conflict', null, reason)
  if (status === 400 || status === 422) return new ModelLabError('invalid', null, reason)
  if (status === 402) return new ModelLabError('quota', null, reason)
  if (status === 429) return new ModelLabError('rate-limited', retryAfter)
  if (status === 503) return new ModelLabError('unavailable', retryAfter)
  return new ModelLabError('upstream')
}

/** On test results a 500 says the stored results failed verification: a permanent failure, unlike elsewhere. */
export function errorFromResultsStatus(status: number, retryAfter: number | null = null): ModelLabError {
  return status === 500 ? new ModelLabError('failed-verification') : errorFromStatus(status, retryAfter)
}

export function statusFromError(error: ModelLabError): number {
  switch (error.code) {
    case 'unauthenticated': return 401
    case 'forbidden': return 403
    case 'not-found': return 404
    case 'conflict': return 409
    case 'invalid': return 422
    case 'quota': return 402
    case 'rate-limited': return 429
    case 'unavailable': return 503
    case 'failed-verification': return 500
    default: return 502
  }
}
