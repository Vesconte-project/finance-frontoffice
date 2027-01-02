import { runContextOf } from './run-context'
import { withRunContext } from '../run-context'
import {
  ModelLabError,
  type ModelLabErrorCode,
  type AlertItem,
  type Draft,
  type GuardCheck,
  type HoldOut,
  type HoldOutCancel,
  type HoldOutJob,
  type HoldOutOpening,
  type HoldOutOutcome,
  type HoldOutResults,
  type KeepOutcome,
  type KeepRecord,
  type Plan,
  type Quote,
  type Role,
  type Run,
  type RunStage,
  type SetResults,
  type TestResults,
  type TrialCounts,
  type Variant,
  type CompareRef,
  type RunComparison,
  type TestSummary,
  type ThesisDetail,
  type ThesisEvidence,
  type ThesisSummary,
  type VariantDetail,
  type Version,
  type Viewer,
} from '../contract'
import { PARAM_IDS, defaultValues, isSetOfTests, type ParamValues } from '../params'
import type { ModelLabSource } from '../source'
import { describeThesis } from '../thesis-sentence'
import { CREDIT_UNIT, quoteDraft } from './quote'
import { parseSettings, type SettingsCatalogue } from '../settings'
import { SETTINGS_V1 } from './settings-v1'
import { keptPeriodDays, runDays, sealedDays, withPeriodDays, type DaysScenario } from './counted-days'
import { variantDetailOf, type DetailFixture } from './detail'
import { SIGNAL_THESIS_SPEC, servedSignalDraft, signalDetail, signalResults, signalSummary, signalTestId } from './signal'
import { buildResults, expired, resultsId, seedFor, withGaps, withUnprovenBenchmark, withoutBenchmarkSeries, withoutDailySeries } from './sets'
import { withEnvelope } from './envelope'
import { draftSearch } from '../search'
import { chanceLineOf, intervalsOf } from './intervals'
import { FAMILY_EXTRA_TRIALS, checkFamiliesOf, stressOf, type ChecksFixture } from './checks'
import { comparisonOf, withChangedEngines, withChangedInputs, withNonfiniteYear, type FixtureSide } from './compare'
import { CONSENT, candidateOf, cardOf, fixtureSpec, othersCandidates, othersShared, ownModels, ownModelFacts, type Lineup } from './models'
import type { CandidateList, CandidateReview, ConsentText, ModelCard, ModelSummary, ProposeBody, ProposeOutcome, SharedThesis, WithdrawOutcome } from '../models'
import { BOARD_THESIS_SPECS, MANY_THESIS_SPECS, MODELS_BOARD_SPECS, THESIS_SPECS, evidenceOf, specId, summaryOf, testId, type ThesisSpec } from './theses'
import { fixtureId, hash, rng } from './random'
import { RUN_VIEW_FIXTURES, fixtureRunView, type RunViewFixture } from './run-view'
import type { RunViewAnswer, RunViewChoice } from '../run-view'
import { fixtureAlerts, type AlertsScenario } from './alerts'
import { BENCH, daysAgoIso, downsample } from './world'
import { formatDay } from '../../format-date'
import { thesisDetailVariant, thesisEvidenceVariant, type ThesisDetailScenario } from './thesis-detail'
import { isSignalTest } from '../jobs'
import { parseCapabilities, type Capabilities } from '../capabilities'
import { parseRunIndex, type RunIndexPage } from '../run-index'
import { parseTheses, parseThesisContext, parseThesisSummary } from '../theses'
import { camelizeKeys, platformBody, snakeizeKeys } from '../case'
import { parseRunSettings, runSettingsRefusal, type RunSettingsOutcome } from '../run-settings'
import { openFixtureLink } from './prepared'
import type { LinkOutcome } from '../draft-link'
import type { RunsQuery, UniverseRule } from '../read-models'
import type { UniverseResolution } from '../universes'
import { NEEDS_DATA_REASON, fixtureCapabilities, type CapabilitiesFixture, type UniversesFixture } from './capabilities'
import { HEAVY_THESES, heavyRunRows, heavyThesisId, runIndexPage, withRunAssets, type RawRunItem } from './run-index'
import { fixtureDataset, resolveFixtureUniverse } from './coverage'
import { allows, gateDetail, gateResults } from './plan-gate'
import { checkSummaryOf, type SummaryFixture } from './check-summary'
import { JOIN_NOT_SERVED, parsePanelJoin, type PanelJoin } from '../panel-join'
import { COMPARISON_NOT_SERVED, RATINGS_NOT_SERVED, type RatingKey, type RatingsComparison, type RatingsRead, type RatingsWindow } from '../ratings'
import { JOIN_OFF_WIRE, whoCanJoinWire } from './panel-join'
import { fixtureComparison, fixtureRatings } from './ratings'
import { fixtureDaily, fixturePreview } from './daily'
import { DAILY_NOT_SERVED, PREVIEW_NOT_SERVED, type ModelDaily, type PanelPreview } from '../daily'
import { parseFeatureUse, type FeatureUse } from '../feature-use'
import type { FeatureBoard, LensAsk } from '../feature-board'
import { madeUpFeatureStatistics } from './feature-stats'
import { parseEvidenceResponse, parseMapResponse, type EvidenceTarget, type FeatureEvidence, type FeatureMap } from '../feature-stats'
import { FEATURE_EVIDENCE_SYNTHETIC } from './feature-evidence'
import { FEATURE_MAP_SYNTHETIC } from './feature-map'
import { fixtureFeatureUse, withBe40Catalogue, withoutCatalogue } from './feature-use'
import { isLabKind, labRemovals, type LabKind, type LabRemovals } from '../removals'
import { parsePredictionSeries, type PredictionSeries } from '../confidence'
import { fixturePredictionSeries } from './confidence-example'
import { withStoredWarnings, type WarningsFixture } from './warnings'
import { EXPIRED_NUMBERS, EXPIRED_VARIANT, HOLDOUT_STEPS, OTHER_RUN, endedAt, expiredHoldOut, newJob, scenarioJob, servedAsk, servedJob, withPaidHoldOut, workerFigures, type FixtureHoldOutJob, type HoldOutStepFixture } from './holdout-step'
import { failedRun, sealedPeriods, withFailureReasons, withPeriodCounts, withoutHoldOutNumbers, type FailedRunFixture, type PeriodsFixture } from './test-periods'

const REMOVE_FIXTURES = ['ok', 'off', 'busy', 'proposed', 'read-only', 'often', 'erasing', 'fail', 'signed-out', 'unread', 'slow'] as const
type RemoveFixture = (typeof REMOVE_FIXTURES)[number]

export type FixtureState = Readonly<{
  /** The access answer: features open to the account, closed to it (404), released and read with no session (sign in), or an answer that cannot be read. Read by `fixtures/access.ts`, which reads `plan` too: on Free the features are open and the account has no right to them. */
  access: 'open' | 'closed' | 'signed-out' | 'unreadable'
  /** The assistant, its chat, the AI connections and prepared tests, all four together: closed, open to this account, or released to everyone. With `access=signed-out`, `open` is released too. Read by `fixtures/access.ts`. */
  qa: 'closed' | 'open' | 'released'
  role: Role
  plan: Plan
  /**
   * `many`: eleven theses, with long names, drafts and missing values (home unit). `board`: the
   * round-3 Home board's states, seven theses over three jobs and "Job not recorded", with
   * drafts. Neither lists the `quiet` thesis: its `fall-less` job cannot be derived, so it could
   * have no runs (the default account keeps it for the specs that read its sets). `signed-out`: no session.
   */
  account: 'full' | 'many' | 'board' | 'empty' | 'signed-out'
  credits: 'plenty' | 'low' | 'none'
  /** thesis unit: `fail-kept` fails without a refund, `fail-time` runs out of time, `fail-room` out of room on the server, `queued` never starts, `stalls` stops answering after the page loads. */
  run: 'ok' | FailedRunFixture | 'queued' | 'stalls'
  data: 'fresh' | 'partial' | 'stale'
  /** The alerts inbox: a few, a busy two months, none, a failed read, or not served (404, as in production today). */
  alerts: AlertsScenario | 'none' | 'fail' | 'closed'
  // thesis unit: begin
  /** One thesis's detail: as built, brand new (no tests, one version), busy (many of each, long names), or its evidence read failing. */
  thesis: ThesisDetailScenario
  // thesis unit: end
  /** `unconfirmed`: the account's billing cannot be confirmed (`billing_stale`), so no test runs, on any plan. A Free account with `open` lacks only the plan. */
  runs: 'open' | 'unconfirmed'
  /* composer unit (lab.composer.*): a long list of chosen stocks, a failing quote, or a Run the platform refuses. */
  /** `duplicates`: the quote refuses exact copies (finance-backend #166, R5 D5). `again-refused`: the settings of every run answer 409 `draft_not_resubmittable` (BE-41). `again-hyper`: the run Test again reads carries its own model settings (`hyper`). `again-search`: it carried a search (ENG-836), dumped back as the platform does (null fields kept). */
  composer: 'ok' | 'long-list' | 'quote-fail' | 'quote-refused' | 'refuse-quota' | 'refuse-storage' | 'refuse-forbidden' | 'refuse-unavailable' | 'duplicates' | 'again-refused' | 'again-hyper' | 'again-search'
  /**
   * B4.8: the settings catalogue served (production), or the route not read (404 or a failed
   * read) while the platform takes settings.
   */
  settings: 'on' | 'absent'
  /**
   * ENG-828: "Search settings for me" with its feature closed in the backend's feature catalogue
   * (`off`: the setting "Not yet" and a draft with `search` refused) or open (`on`).
   */
  search: 'off' | 'on'
  /** Run page: what a variant's bundle holds; `v2` adds the optional engine exports (folds, drivers, cost grid…), `audit` the leakage audit of a thorough run, `no-lag` a v1 bundle whose feature lag was not recorded, `no-series` a run that kept no daily series. */
  detail: DetailFixture
  /** Run page, a set: `kept` keeps its middle variant (B2.6); `partial` also loses one variant, as B2.3 will publish a set with a failed member. */
  /** `honest`: `kept` plus the set's honest results, stage counts and counted trials (finance-backend #164, #173; R5 G1, G2, D6). */
  set: 'plain' | 'kept' | 'partial' | 'honest'
  /** Review: `closed` answers 404 for shared theses and candidates, as production does today. */
  review: 'some' | 'closed'
  /** Run page: claim and stress checks served (B2.5), served on a thesis whose trials raised the bar, served where the same stocks and rule have more trials than the thesis (they set the bar, founder decision 2026-12-07), or absent (an older backend). */
  checks: ChecksFixture
  /** Run page: the Checks tally (`check_summary`, FV-41) served, absent (an older backend), malformed, or null with a reason. */
  summary: SummaryFixture
  /** Run page: the guards as the run judged them, one that does not hold, the served sample (one does not hold, two not run), or two not run and none failing. */
  guards: 'as-run' | 'one-fails' | 'sample' | 'not-run'
  /** Keep (B2.6): `ok` judges the guards as the backend does; `refuse` refuses as when a guard changed after the page was read. */
  keep: 'ok' | 'refuse'
  /**
   * Hold-out (B3.1) on a completed run: `none` as before it was built; `kept` keeps a year apart
   * and keeps the run's variant (a set's middle one), so it can open once per thesis (the family
   * here); `seen` also reads those dates as shown before; `other` keeps the dates but no variant;
   * `missing` is `kept` with one variant that has no hold-out numbers: the only one, or the first of a set. Its run paid
   * for them, on a line of its receipt; `unpaid` is the same answer for a run that did not.
   */
  holdout: 'none' | 'kept' | 'seen' | 'other' | 'missing' | 'unpaid'
  /** ENG-504: the hold-out as its own step, on a run that keeps months apart: not served (production today), or one of its states (`fixtures/holdout-step.ts`). One asked for here runs a few seconds, then ends as `run` says. The composer's price then leaves it out. */
  holdoutStep: HoldOutStepFixture
  /** FO-1: the capabilities payload as served today (`v1`), the backend's layout example (`rich`), or not served (404, an older platform). */
  capabilities: CapabilitiesFixture
  /** FO-1: the run index on this account's runs (`normal`) or on the 486-run account of the design data (`heavy`). */
  scale: 'normal' | 'heavy'
  /** FO-1: how the universe resolver (BE-5) answers: `served` as today, or one of the other states of `UniversesFixture`. */
  universes: UniversesFixture
  /** FO-5: the run index as served (`served`), not installed (404, before finance-backend#199), failing, timing out, or refusing the session. */
  runIndex: RunIndexFixture
  // Feature Lab unit: begin
  /** BE-40: the capabilities catalogue off (`catalogue: null`, an older backend) or on (every definition with its `source` and `in_runs`, the served export). */
  catalogue: 'off' | 'on'
  /** BE-40 "Used by": served, served with a model not read, off (`not_yet`), not installed (404) or failing. Below the internal plan it answers 403, as the backend does. */
  featureUse: 'served' | 'partial' | 'off' | 'absent' | 'fail'
  /** The Feature Lab's statistics: made up (fixtures only, FV-37) or none (as production). */
  /** `made-up`: board statistics, the map and the raw-return evidence; `map`: the label-free map only (stage A); `none`: nothing served. */
  featureStats: 'made-up' | 'map' | 'none'
  // Feature Lab unit: end
  /** Models unit, BE-42: who can join a panel served (`on`), `not_yet` from an older backend (`off`), the route absent (404), or failing. */
  join: 'on' | 'off' | 'absent' | 'fail'
  /** Models unit: models served, or refused as main refuses them below the internal plan (403 `internal_plan_required`). */
  models: 'served' | 'locked'
  /** Models unit: the viewer's three models (`standard`), or also the Models board's beat and gain-before-loss models, each on its own run (`board`). */
  lineup: Lineup
  /**
   * Models unit: the parts no route serves (daily calls, live slots, test-call shares, ratings
   * beside models) drawn from made-up facts (`drawn`), or as production reads them (`off`: the
   * `BackendSource` constants, every part "Being built").
   */
  daily: 'drawn' | 'off'
  /**
   * Delete a run or a thesis: as the platform would (`ok`: gone from every read, refused while a run
   * is running, back with undo), refused as if a run were queued or running (`busy`) or a model
   * proposed (`proposed`), for the role (`read-only`), for the day (`often`) or for the session
   * (`signed-out`); the request failing (`fail`); undo refused because the erase began (`erasing`);
   * a platform that deletes only the account (`off`); the list unreadable (`unread`) or late (`slow`).
   */
  remove: RemoveFixture
  /** Run page (ENG-600): the warnings the receipt stores, as the fixture quote gave them, none, the survivorship notice, or several. */
  warnings: WarningsFixture
  /** ENG-1570: the count of test periods and its reasons on results, detail, hold-out and failed runs: not served (an older backend), all scored, some left out, or null with a reason. */
  periods: PeriodsFixture
  /** ENG-1723: which days a run's numbers count, on the opened hold-out, the period check and the detail's months: not served (an older backend), a new run, a run made before the change (with every day its rule asked for, or short of some), one that did not record them, or a single run of before beside sets of today (`mixed`). */
  days: DaysScenario
  /** ENG-623: two runs compared had the same model inputs, one ran before the change of the input tables (`tables`), or they chose other families (`families`). */
  inputs: 'same' | 'tables' | 'families'
  /** ENG-1567: the same engines calculated two runs compared (or an older backend serves no row), other versions did, or one run recorded none. */
  engines: 'same' | 'differ' | 'not-recorded'
  /** ENG-1724: how the view of a finished run answers (`fixtures/run-view.ts`). */
  view: RunViewFixture
}>

/** `paged`: served in pages of two when no limit is asked, as a long history pages at 25 (BE-4 cursor and next_cursor). `slow`: served, a second late. */
export type RunIndexFixture = 'served' | 'paged' | 'slow' | 'absent' | 'fail' | 'timeout' | 'unauthorized'

export const DEFAULT_FIXTURE_STATE: FixtureState = { access: 'open', qa: 'closed', role: 'investor', plan: 'pro', account: 'full', credits: 'plenty', run: 'ok', data: 'fresh', alerts: 'some', thesis: 'full', runs: 'open', composer: 'ok', detail: 'v1', set: 'plain', review: 'some', checks: 'served', summary: 'served', guards: 'as-run', keep: 'ok', holdout: 'none', holdoutStep: 'absent', settings: 'on', search: 'off', capabilities: 'v1', scale: 'normal', universes: 'served', runIndex: 'served', join: 'on', models: 'served', lineup: 'standard', daily: 'drawn', catalogue: 'off', featureUse: 'served', featureStats: 'made-up', remove: 'ok', warnings: 'as-run', periods: 'absent', days: 'absent', inputs: 'same', engines: 'same', view: 'served' }

const CHOICES = {
  access: ['open', 'closed', 'signed-out', 'unreadable'],
  qa: ['closed', 'open', 'released'],
  role: ['investor', 'admin'],
  plan: ['pro', 'free', 'internal'],
  account: ['full', 'many', 'board', 'empty', 'signed-out'],
  credits: ['plenty', 'low', 'none'],
  run: ['ok', 'fail', 'fail-kept', 'fail-time', 'fail-room', 'queued', 'stalls'],
  data: ['fresh', 'partial', 'stale'],
  alerts: ['some', 'many', 'none', 'fail', 'closed'],
  thesis: ['full', 'new', 'busy', 'failing'],
  runs: ['open', 'unconfirmed'],
  composer: ['ok', 'long-list', 'quote-fail', 'quote-refused', 'refuse-quota', 'refuse-storage', 'refuse-forbidden', 'refuse-unavailable', 'duplicates', 'again-refused', 'again-hyper', 'again-search'],
  settings: ['on', 'absent'],
  search: ['off', 'on'],
  detail: ['v1', 'v2', 'audit', 'no-lag', 'no-series'],
  set: ['plain', 'kept', 'partial', 'honest'],
  review: ['some', 'closed'],
  checks: ['served', 'trials', 'family', 'absent'],
  summary: ['served', 'absent', 'malformed', 'expired', 'not-built', 'no-guards'],
  guards: ['as-run', 'one-fails', 'sample', 'not-run'],
  keep: ['ok', 'refuse'],
  holdout: ['none', 'kept', 'seen', 'other', 'missing', 'unpaid'],
  holdoutStep: HOLDOUT_STEPS,
  capabilities: ['v1', 'rich', 'absent', 'fail'],
  scale: ['normal', 'heavy'],
  universes: ['served', 'thin-history', 'dataset-gaps', 'pre-dataset', 'dataset-not-published', 'dataset-unreadable', 'needs-data', 'not-open'],
  // FO-5.
  runIndex: ['served', 'paged', 'slow', 'absent', 'fail', 'timeout', 'unauthorized'],
  // Feature Lab unit.
  catalogue: ['off', 'on'],
  featureUse: ['served', 'partial', 'off', 'absent', 'fail'],
  featureStats: ['made-up', 'map', 'none'],
  // Models unit.
  join: ['on', 'off', 'absent', 'fail'],
  models: ['served', 'locked'],
  lineup: ['standard', 'board', 'many'],
  daily: ['drawn', 'off'],
  remove: REMOVE_FIXTURES,
  warnings: ['as-run', 'none', 'survivorship', 'several'],
  periods: ['absent', 'all', 'left-out', 'missing'],
  days: ['absent', 'new', 'old', 'old-short', 'unrecorded', 'mixed'],
  inputs: ['same', 'tables', 'families'],
  engines: ['same', 'differ', 'not-recorded'],
  view: RUN_VIEW_FIXTURES,
} as const

export const FIXTURE_STATE_COOKIE = 'model_lab_preview'

/** The state is kept in one cookie, `role=admin;plan=free`, set by the preview panel. */
export function parseFixtureState(raw: string | undefined): FixtureState {
  const out: Record<string, string> = { ...DEFAULT_FIXTURE_STATE }
  for (const part of (raw ?? '').split(';')) {
    const [k, v] = part.split('=')
    const allowed = (CHOICES as Record<string, readonly string[]>)[k]
    if (allowed && allowed.includes(v)) out[k] = v
  }
  return out as unknown as FixtureState
}

export function serializeFixtureState(state: FixtureState): string {
  return Object.entries(state).map(([k, v]) => `${k}=${v}`).join(';')
}

const RUN_SECONDS = 8
const FAIL_AT = 50
/** In the training's own stage. */
const FAIL_IN_TRAINING_AT = 30
const fails = (run: FixtureState['run']): run is FailedRunFixture => run.startsWith('fail')
export const WATCHLIST_SAMPLE = ['AAPL', 'MSFT', 'NVDA', 'COST', 'V', 'LLY']
const STAGES: readonly (readonly [string, string, string])[] = [
  ['Preparing your assets and data', 'feature-store', 'Snapshot snap-2026-10-14 attached'],
  ['Training on past periods only', 'ml-lab', 'Walk-forward folds trained'],
  ['Turning predictions into positions', 'strategy-lab', 'Signal panel built'],
  ['Simulating trades with costs', 'backtest', 'Equity curve and costs recorded'],
  ['Checking it holds up', 'ml-lab robustness', 'Robustness suite complete'],
]

type RunRecord = {
  id: string
  draft: Draft
  quote: Quote
  startedAt: number
  failAt: number | null
  finalized: boolean
  cancelled: boolean
  thesisId: string | null
  /** Its own from the start, whatever becomes of it. */
  testId: string
  isSet: boolean
  key: string
  /** thesis unit: reads of this run so far, for the `stalls` preview. */
  reads: number
}

type WorldRemoval = {
  id: string
  kind: LabKind
  targetId: string
  thesisId: string | null
  title: string | null
  number: number | null
  askedAt: string
  state: 'waiting' | 'undone'
  putBack: () => void
}

/** What a delete would take out of the world. `hide` does it, and returns how to put it back. */
type ToDelete = Pick<WorldRemoval, 'thesisId' | 'title' | 'number'> & { tests: readonly string[]; active: boolean; hide: () => () => void }

type World = {
  specs: ThesisSpec[]
  /** Thesis id to when the admin shared it. */
  shared: Map<string, string>
  tests: Map<string, TestSummary[]>
  results: Map<string, TestResults>
  runs: Map<string, RunRecord>
  idempotency: Map<string, { body: string; runId: string }>
  read: Set<string>
  /** The viewer's proposals by model id: when proposed, and when withdrawn (append-only). */
  proposals: Map<string, { at: string; withdrawnAt: string | null }>
  /** Thesis id to its keeps, oldest first; the last is its standing (B2.6). */
  keeps: Map<string, KeepRecord[]>
  /** Thesis id (the family here) to the openings of its hold-outs (B3.1), oldest first. Those of a deleted run stay: the months stay seen. */
  holdOuts: Map<string, readonly HoldOutOpening[]>
  /** ENG-504: the last hold-out job of a run, by test id and scenario. */
  holdOutJobs: Map<string, FixtureHoldOutJob>
  /** The runs whose hold-out was refused because its price had changed: they show the new one. */
  holdOutPriceMoved: Set<string>
  /** What was deleted, oldest first, with how to put it back. */
  removals: WorldRemoval[]
  /** Theses deleted with all their runs: gone from every read (a deleted run leaves its thesis's tests). */
  removedTheses: Set<string>
  /** Tests deleted on their own or with their thesis: their models are gone too. */
  removedTests: Set<string>
  credits: number
  counter: number
}

const UNVERIFIABLE = 'set-unverifiable'
const SET1_VALUES: ParamValues = { ...defaultValues(), label: ['outperform'], model: ['logit', 'forest', 'gbm'], conf: [50, 55, 60], horizon: [5, 10, 20] }

const isoDaysAgo = (days: number): string => daysAgoIso(days)
/** When the viewer's allowance renews: the meter and the quote's findings both read it. */
const periodEndsAt = (): string => daysAgoIso(-22, 0)

function createWorld(): World {
  const specs = [...THESIS_SPECS]
  const set1Receipt = quoteDraft(
    { sentence: specs[0].sentence, assets: specs[0].assets, rigor: 'standard', values: SET1_VALUES, families: ['Momentum'], diagnostics: { scout: true, decay: true, robust: true, lookahead: true }, reuseTestId: null, thesisId: specId('winners'), registerCandidate: false },
    1000,
    'ok',
    '3 Nov'
  )
  const set1 = buildResults({ id: resultsId('set-1'), thesisId: specId('winners'), statement: specs[0].statement, values: SET1_VALUES, seed: 400, base: 1.1, receipt: set1Receipt })
  const quiet = specs.find((s) => s.key === 'quiet')!
  const quietSet = (key: string, values: ParamValues, seed: number) =>
    buildResults({ id: resultsId(key), thesisId: specId('quiet'), statement: quiet.statement, values, seed, base: 0.8, receipt: set1Receipt })
  const gaps = withGaps(quietSet('set-gaps', { ...defaultValues(), history: [1, 3], bench: ['market', 'big-tech', 'cash'] }, 520))
  const old = expired(quietSet('set-expired', { ...defaultValues(), conf: [50, 55, 60] }, 610), true)
  const plain = withoutBenchmarkSeries(quietSet('set-no-benchmark', { ...defaultValues(), model: ['logit', 'forest'] }, 705))
  const unproven = withUnprovenBenchmark(quietSet('set-unproven', { ...defaultValues(), model: ['logit', 'forest'], conf: [50, 55] }, 815))
  // Single runs have results too: one variant on the thesis's default settings.
  // A single run's receipt prices one variant, so the run page and the thesis's Runs block agree.
  const singleReceipt = (spec: ThesisSpec) =>
    quoteDraft({ sentence: spec.sentence, assets: spec.assets, rigor: 'standard', values: defaultValues(), families: ['Momentum'], diagnostics: { scout: false, decay: false, robust: false, lookahead: false }, reuseTestId: null, thesisId: specId(spec.key), registerCandidate: false }, 1000, 'ok', '3 Nov')
  const single = (key: string, spec: ThesisSpec, seed: number, base: number, values: ParamValues = defaultValues()) =>
    buildResults({ id: testId(key), thesisId: specId(spec.key), statement: spec.statement, values, seed, base, receipt: singleReceipt(spec) })
  // Home unit (round-3 Home): the winners thesis has several single runs, so its run strip has
  // more than one mark and the Runs page's Compare has two runs of one thesis that differ in model and window.
  const singles = [
    single('one-1', specs[0], 431, 1.4),
    single('one-2', quiet, 457, 2.1),
    single('one-3', specs.find((s) => s.key === 'cheap')!, 489, -1.6),
    single('one-4', specs[0], 463, 2.6, { ...defaultValues(), model: ['logit'], train: [756] }),
    single('one-5', specs[0], 477, -0.6, { ...defaultValues(), model: ['forest'] }),
  ]
  // The `board` account's tested theses (round-3 Home): single runs, listed only on that account.
  const boardSpec = (key: string) => BOARD_THESIS_SPECS.find((s) => s.key === key)!
  const boardSingles = [
    single('b-quality-1', boardSpec('b-quality'), 611, 1.8),
    single('b-quality-2', boardSpec('b-quality'), 623, 0.9, { ...defaultValues(), model: ['forest'] }),
    single('b-quality-3', boardSpec('b-quality'), 637, -0.7, { ...defaultValues(), model: ['logit'] }),
    single('b-growth-1', boardSpec('b-growth'), 641, 2.4),
    single('b-growth-2', boardSpec('b-growth'), 653, 1.1, { ...defaultValues(), model: ['gbm'] }),
  ]
  // The Models board's two jobs (`lineup=board`, models unit): each kept from its own single run.
  // The settings of "Gain before loss" are its sentence's, so its page names the gain and the loss it was asked for.
  const barrierValues = ({ sentence: { gains, losses, horizons } }: ThesisSpec): ParamValues => ({ ...defaultValues(), label: ['barrier'], gain: gains, loss: losses, horizon: horizons })
  const modelsBoardSingles = MODELS_BOARD_SPECS.map((spec, i) => single(`${spec.key}-1`, spec, 511 + i * 17, 2.2 - i * 0.6, spec.sentence.does === 'barrier' ? barrierValues(spec) : undefined))
  // A set of three, for one variant without hold-out numbers beside two with them (ENG-1695). Read by its id only: no thesis lists it.
  const three = quietSet('set-three', { ...defaultValues(), conf: [50, 55, 60] }, 733)
  // A signal test (kind K1) and the thesis it started are read by their ids only: no list has them.
  const signal = signalResults()
  const results = new Map<string, TestResults>([[set1.id, set1], [gaps.id, gaps], [plain.id, plain], [unproven.id, unproven], [old.id, old], [three.id, three], ...[...singles, ...boardSingles, ...modelsBoardSingles].map((r) => [r.id, r] as const), [signal.id, signal]])
  const tests = new Map<string, TestSummary[]>([
    [specId('winners'), [
      { id: set1.id, kind: 'set', at: isoDaysAgo(2), variants: set1.variants.length, cost: set1Receipt.total, status: 'completed' },
      { id: testId('one-4'), kind: 'single', at: isoDaysAgo(9), variants: 1, cost: singles[3].receipt?.total ?? null, status: 'completed' },
      { id: testId('one-5'), kind: 'single', at: isoDaysAgo(15), variants: 1, cost: singles[4].receipt?.total ?? null, status: 'completed' },
      { id: testId('one-1'), kind: 'single', at: isoDaysAgo(21), variants: 1, cost: singles[0].receipt?.total ?? null, status: 'completed' },
    ]],
    [specId('quiet'), [
      { id: testId('one-2'), kind: 'single', at: isoDaysAgo(1), variants: 1, cost: singles[1].receipt?.total ?? null, status: 'completed' },
      { id: gaps.id, kind: 'set', at: isoDaysAgo(6), variants: gaps.variants.length, cost: 4.8, status: 'completed' },
      { id: plain.id, kind: 'set', at: isoDaysAgo(8), variants: plain.variants.length, cost: 3.2, status: 'completed' },
      { id: unproven.id, kind: 'set', at: isoDaysAgo(11), variants: unproven.variants.length, cost: 3.6, status: 'completed' },
      { id: resultsId(UNVERIFIABLE), kind: 'set', at: isoDaysAgo(14), variants: 5, cost: 4.1, status: 'completed' },
      { id: old.id, kind: 'set', at: isoDaysAgo(120), variants: 3, cost: null, status: 'expired' },
    ]],
    [specId('signal'), [signalSummary()]],
    [specId('cheap'), [{ id: testId('one-3'), kind: 'single', at: isoDaysAgo(21), variants: 1, cost: singles[2].receipt?.total ?? null, status: 'completed' }]],
    [specId('b-quality'), [
      { id: testId('b-quality-1'), kind: 'single', at: isoDaysAgo(3), variants: 1, cost: boardSingles[0].receipt?.total ?? null, status: 'completed' },
      { id: testId('b-quality-2'), kind: 'single', at: isoDaysAgo(10), variants: 1, cost: boardSingles[1].receipt?.total ?? null, status: 'completed' },
      { id: testId('b-quality-3'), kind: 'single', at: isoDaysAgo(24), variants: 1, cost: boardSingles[2].receipt?.total ?? null, status: 'completed' },
    ]],
    [specId('b-growth'), [
      { id: testId('b-growth-1'), kind: 'single', at: isoDaysAgo(5), variants: 1, cost: boardSingles[3].receipt?.total ?? null, status: 'completed' },
      { id: testId('b-growth-2'), kind: 'single', at: isoDaysAgo(17), variants: 1, cost: boardSingles[4].receipt?.total ?? null, status: 'completed' },
    ]],
    ...MODELS_BOARD_SPECS.map((spec, i): [string, TestSummary[]] => [specId(spec.key), [{ id: modelsBoardSingles[i].id, kind: 'single', at: isoDaysAgo(spec.testedDaysAgo), variants: 1, cost: modelsBoardSingles[i].receipt?.total ?? null, status: 'completed' }]]),
  ])
  return {
    specs,
    shared: new Map(),
    tests,
    results,
    runs: new Map(),
    idempotency: new Map(),
    read: new Set(),
    proposals: new Map(),
    keeps: new Map(),
    holdOuts: new Map(),
    holdOutJobs: new Map(),
    holdOutPriceMoved: new Set(),
    removals: [],
    removedTheses: new Set(),
    removedTests: new Set(),
    credits: 78,
    counter: 0,
  }
}

const globalRef = globalThis as unknown as { __modelLabFixtureWorld?: World; __modelLabFixtureWorlds?: Map<string, World> }
function sharedWorld(): World {
  globalRef.__modelLabFixtureWorld ??= createWorld()
  return globalRef.__modelLabFixtureWorld
}

export function resetFixtureWorld(): void {
  globalRef.__modelLabFixtureWorld = createWorld()
  globalRef.__modelLabFixtureWorlds?.clear()
}

/** A world name in the preview cookie (`world=home`): letters, digits and dashes. */
const WORLD_NAME = /^[a-z0-9][a-z0-9-]{0,39}$/
/** At most this many named worlds per server, so a stray cookie cannot grow memory without end. */
const MAX_WORLDS = 64

/**
 * The world a preview cookie names (`…;world=<name>`), created fresh the first time the name is
 * seen; the shared world without a name. Each e2e spec names its own world, so one spec's writes
 * (a thesis added, an inbox read) never change what another spec counts.
 */
export function fixtureWorldName(raw: string | undefined): string | null {
  for (const part of (raw ?? '').split(';')) {
    const [k, v] = part.split('=')
    if (k === 'world' && v && WORLD_NAME.test(v)) return v
  }
  return null
}

export function worldNamed(name: string | null): World {
  if (name === null) return sharedWorld()
  const worlds = (globalRef.__modelLabFixtureWorlds ??= new Map())
  let world = worlds.get(name)
  if (!world) {
    if (worlds.size >= MAX_WORLDS) worlds.delete(worlds.keys().next().value as string)
    world = createWorld()
    worlds.set(name, world)
  }
  return world
}

export type { World as FixtureWorld }

/** FO-5: the error each run index preview state answers with; timeouts reach pages as `unavailable`. */
const RUN_INDEX_FAILURE: Readonly<Record<RunIndexFixture, ModelLabErrorCode | null>> = {
  served: null,
  paged: null,
  slow: null,
  absent: 'not-found',
  fail: 'upstream',
  timeout: 'unavailable',
  unauthorized: 'unauthenticated',
}

/** FO-5: a thesis as the platform serves it since BE-2, with the job its sentence derives. */
const withJob = (summary: ThesisSummary, spec: ThesisSpec): ThesisSummary => ({ ...summary, job: jobOf(spec) })

/** A thesis line as finance-backend sends it: snake_case keys (also in `unavailable`), numbers untouched. */
const onTheWire = (summary: ThesisSummary): unknown => {
  // `snakeizeKeys` writes `excess_points_interval90`; the backend's name ends in `_90` (BE-38).
  const wire = snakeizeKeys(summary) as Record<string, unknown> & { unavailable?: Record<string, string> }
  const fix = (o: Record<string, unknown>) => {
    if ('excess_points_interval90' in o) {
      o.excess_points_interval_90 = o.excess_points_interval90
      delete o.excess_points_interval90
    }
  }
  fix(wire)
  if (wire.unavailable) fix(wire.unavailable)
  return wire
}

/** finance-backend `DOES_JOB`: the job a stored sentence's `does` derives; `fall-less` has none. */
const JOB_OF_DOES: Readonly<Record<string, string>> = { outperform: 'beat', rise: 'rise', barrier: 'barrier' }
/** finance-backend `job_of`: a signal test's sentence says its kind in place of a verb. */
const jobOf = ({ sentence }: ThesisSpec): string | null => ('kind' in sentence ? 'signal' : JOB_OF_DOES[sentence.does] ?? null)

/** The heavy account's theses: the sentence kinds their families cycle through, and their stocks (synthetic lists of real tickers). */
const HEAVY_WHO = ['momentum', 'lowvol', 'value', 'quality', 'growth', 'liquid'] as const
const HEAVY_ALONE: Readonly<Record<string, string>> = { 'Apple alone': 'AAPL', 'Tesla alone': 'TSLA', 'Small caps': 'IWM', 'Microsoft alone': 'MSFT', 'Nvidia swings': 'NVDA', 'Amazon move size': 'AMZN' }
const HEAVY_POOL = [
  'AAPL', 'MSFT', 'NVDA', 'AMZN', 'GOOGL', 'META', 'AVGO', 'TSLA', 'BRK.B', 'JPM', 'LLY', 'V', 'UNH', 'XOM', 'MA', 'JNJ', 'PG', 'HD', 'COST', 'ABBV',
  'MRK', 'CVX', 'KO', 'PEP', 'ADBE', 'WMT', 'BAC', 'CRM', 'TMO', 'MCD', 'CSCO', 'ACN', 'ABT', 'LIN', 'DHR', 'NFLX', 'AMD', 'ORCL', 'TXN', 'WFC',
  'PM', 'INTU', 'QCOM', 'CAT', 'IBM', 'AMGN', 'GE', 'NOW', 'SPGI', 'HON', 'UNP', 'BA', 'GS', 'LOW', 'ELV', 'PLD', 'RTX', 'SBUX', 'ISRG', 'BLK',
  'MDT', 'DE', 'GILD', 'ADP', 'TJX', 'CMCSA', 'VZ', 'NKE',
] as const

/** FO-4: the run's job on the results and each variant, as finance-backend serves it (BE-2). */
function withRunJob(results: TestResults, job: string | null): TestResults {
  if (results.status !== 'completed') return { ...results, job }
  return { ...results, job, variants: results.variants.map((v) => ({ ...v, job })) }
}

function round1(x: number): number {
  return Math.round(x * 10) / 10
}

/**
 * BE-38 on a line with no completed run of its own (a draft, or a `many` line drawn from its
 * spec): every new field null with the backend's reason, so the fixture line has main's shape.
 */
function withLineDefaults(summary: ThesisSummary): ThesisSummary {
  const why = summary.status === 'draft' ? 'no_completed_test' : 'not_read_in_list'
  return { ...summary, excessPoints: null, excessPointsInterval90: null, models: null, horizons: null, unavailable: { ...summary.unavailable, excessPoints: why, excessPointsInterval90: why, models: why, horizons: why } }
}

/** BE-38 `models` / `horizons`: the distinct model words and label horizons a run's variants compared, in order. */
function comparedOf(results: TestResults | undefined): Readonly<{ models: string[]; horizons: number[] }> | null {
  if (!results || results.status !== 'completed' || results.variants.length === 0) return null
  const models = [...new Set(results.variants.map((v) => String(v.values.model ?? '')).filter(Boolean))]
  const horizons = [...new Set(results.variants.map((v) => Number(v.values.horizon)).filter((h) => Number.isInteger(h) && h > 0))]
  return models.length && horizons.length ? { models, horizons } : null
}

export class FixtureSource implements ModelLabSource {
  constructor(
    private readonly state: FixtureState = DEFAULT_FIXTURE_STATE,
    private readonly world: World = sharedWorld(),
    private readonly now: () => number = Date.now
  ) {}

  /** Each preview account is another person. */
  get reader(): string {
    return `fixture-${this.state.role}-${this.state.account}`
  }

  private isAdmin(): boolean {
    return this.state.role === 'admin'
  }

  private requireAdmin(): void {
    if (!this.isAdmin()) throw new ModelLabError('forbidden')
  }

  /** Customers never see sharing: it is between admins only. */
  private sharedAt(id: string): string | null {
    return this.isAdmin() ? this.world.shared.get(id) ?? null : null
  }

  private spec(id: string): ThesisSpec {
    if (this.world.removedTheses.has(id)) throw new ModelLabError('not-found')
    const spec = this.specOf(id)
    if (!spec) throw new ModelLabError('not-found')
    return spec
  }

  /** The extra theses of the `many` and `board` accounts resolve too, so every row of those lists opens, with its job. */
  private specOf(id: string): ThesisSpec | undefined {
    return this.world.specs.find((s) => specId(s.key) === id) ?? [...MANY_THESIS_SPECS, ...BOARD_THESIS_SPECS, ...MODELS_BOARD_SPECS, SIGNAL_THESIS_SPEC].find((s) => specId(s.key) === id)
  }

  private remaining(): number {
    if (this.state.credits === 'none') return 0 // composer unit: an allowance used up
    return this.state.credits === 'low' ? Math.min(2.4, this.world.credits) : this.world.credits
  }

  /** Why the platform would refuse this viewer's run, as `quota.reason` says it (finance-backend `_run_right`). */
  private runRefusal(): 'billing_stale' | 'research_plan_required' | null {
    if (this.isAdmin()) return null
    return this.state.runs === 'unconfirmed' ? 'billing_stale' : this.state.plan === 'free' ? 'research_plan_required' : null
  }

  async viewer(): Promise<Viewer> {
    if (this.state.account === 'signed-out') throw new ModelLabError('unauthenticated')
    return {
      role: this.state.role,
      plan: this.state.plan,
      // The period ends 22 days from today, so the frame always reads a future renewal.
      quota: this.runRefusal()
        ? { kind: 'credits', unit: CREDIT_UNIT, remaining: null, limit: null, periodEndsAt: null, status: 'unavailable', reason: this.runRefusal() }
        : { kind: this.isAdmin() ? 'budget' : 'credits', unit: CREDIT_UNIT, remaining: round1(this.remaining()), limit: 100, periodEndsAt: periodEndsAt(), status: this.remaining() > 0 ? 'available' : 'exhausted', reason: null },
      unreadAlerts: await this.unreadAlerts(),
      premiumDeletedAt: this.state.plan === 'free' ? '2027-01-12T00:00:00.000Z' : null,
    }
  }

  /* ---------- FO-1: capabilities, run index, universe resolve ---------- */

  async capabilities(): Promise<Capabilities> {
    if (this.state.capabilities === 'absent') throw new ModelLabError('not-found')
    if (this.state.capabilities === 'fail') throw new ModelLabError('upstream')
    const body = fixtureCapabilities(this.state.capabilities, this.state.plan)
    if (this.state.search === 'on') withSearchOn(body)
    // BE-40: the catalogue and its sources, as the backend builds them (the served export carries
    // them); off, an older backend's null and no sources.
    if (this.state.capabilities === 'v1') (this.state.catalogue === 'on' ? withBe40Catalogue : withoutCatalogue)(body)
    // The research dataset a new run would use (additive top-level `dataset`): the same one the
    // resolver names, so the home's price stamp and the composer's agree. `pre-dataset` is a
    // platform that sends neither key (the stamp stays Being built); `dataset-gaps` serves no
    // cutoff; the two `dataset-*` states serve null with the top-level reason.
    const withheld = this.state.universes === 'dataset-not-published' ? 'dataset_not_published' : this.state.universes === 'dataset-unreadable' ? 'dataset_unreadable' : null
    const dataset = fixtureDataset(new Date(this.now()).toISOString().slice(0, 10), this.datasetMode())
    if (withheld) {
      body.dataset = null
      body.unavailable = { dataset: withheld }
    } else if (dataset) body.dataset = dataset
    return parseCapabilities(body)
  }

  async listRuns(query: RunsQuery): Promise<RunIndexPage> {
    // FO-5: the states a page reading the index must survive.
    const failure = RUN_INDEX_FAILURE[this.state.runIndex]
    if (failure) throw new ModelLabError(failure)
    if (this.state.runIndex === 'slow') await new Promise((late) => setTimeout(late, 1_000))
    const rows = this.state.scale === 'heavy' ? withFailureReasons(heavyRunRows(this.now()), this.state.periods) : this.accountRunRows()
    return parseRunIndex(runIndexPage(rows, this.state.runIndex === 'paged' && query.limit === undefined ? { ...query, limit: 2 } : query))
  }

  async resolveUniverse(rule: UniverseRule, tickers: readonly string[] | null = null, draft: Draft | null = null): Promise<UniverseResolution> {
    // An older platform has no resolver: the same honest answer as `BackendSource` on a 404.
    if (this.state.universes === 'not-open') return { outcome: 'not_open', rule }
    const served = this.state.capabilities === 'absent' || this.state.capabilities === 'fail' ? null : (await this.capabilities()).universes.find((u) => u.kind === rule.kind)
    // A kind that is not available answers without a list (whole platform: "Needs a decision"), as BE-5 does.
    if (served && served.availability.state !== 'available') return { outcome: 'unavailable', rule, availability: served.availability }
    // BE-5 159301e: missing or empty backing data answers `needs_data` with its reason, whatever the tag says.
    const missing = this.state.universes === 'needs-data' ? NEEDS_DATA_REASON[rule.kind] : undefined
    if (missing) return { outcome: 'unavailable', rule, availability: { state: 'needs_data', reason: missing, served: 'needs_data' } }
    return resolveFixtureUniverse(rule, tickers, {
      watchlist: WATCHLIST_SAMPLE,
      asOf: new Date(this.now()).toISOString().slice(0, 10),
      availability: served?.availability ?? null,
      dataset: this.datasetMode(),
      // ENG-707: a list asked for one test names the basis of a cut; `thin-history` also leaves stocks out.
      forTest: draft ? (this.state.universes === 'thin-history' ? 'thin' : 'full') : null,
    })
  }

  /** The research dataset's fixture state, from the stock rules switch (finance-backend #207). */
  private datasetMode(): 'served' | 'gaps' | 'absent' {
    const u = this.state.universes
    return u === 'dataset-gaps' ? 'gaps' : u === 'pre-dataset' || u === 'dataset-not-published' || u === 'dataset-unreadable' ? 'absent' : 'served'
  }

  /** This account's theses: `many` and `board` add theirs and leave out `quiet` (see `FixtureState.account`). */
  private accountSpecs(): readonly ThesisSpec[] {
    const account = this.state.account
    if (account === 'empty') return []
    const removed = (s: ThesisSpec) => !this.world.removedTheses.has(specId(s.key))
    if (account === 'full') return this.world.specs.filter(removed)
    const own = this.world.specs.filter((s) => s.key !== 'quiet')
    return [...own, ...(account === 'many' ? MANY_THESIS_SPECS : BOARD_THESIS_SPECS)].filter(removed)
  }

  /** The run index rows of this account's theses, in the platform's shape, from the same tests the thesis pages show. */
  private accountRunRows(): RawRunItem[] {
    const rows: RawRunItem[] = []
    // A run is kept when its model is listed (Models, the home's kept models) or kept here since:
    // the home and Runs read one set of keeps, so the ✓ agrees on both.
    const keptModels = new Set(this.ownModelsLeft().map((m) => m.testId))
    for (const spec of this.accountSpecs()) {
      const thesisId = specId(spec.key)
      const keptTests = new Set([...(this.world.keeps.get(thesisId) ?? []).map((k) => k.testId), ...[...keptModels].filter((id) => (this.world.tests.get(thesisId) ?? []).some((t) => t.id === id))])
      for (const test of this.world.tests.get(thesisId) ?? []) {
        const only = test.variants === 1 ? this.world.results.get(test.id)?.variants[0] : undefined
        const net = only?.netReturn ?? null
        const bench = net !== null && only?.excessPoints != null ? net - only.excessPoints : null
        const settled = test.status === 'completed' || test.status === 'expired'
        const reason = test.variants !== 1 ? 'test_is_a_set' : !settled ? 'not_completed' : null
        const excess = reason === null && only?.excessPoints != null ? only.excessPoints : null
        const compared = comparedOf(this.world.results.get(test.id))
        // A missing number always says why. The worst fall is the results' own (ENG-374: the same durable figure).
        const fall = reason === null ? only?.worstFall ?? null : null
        const missing = (value: number | null) => (value === null ? reason ?? 'durable_record_missing' : null)
        const unavailable = Object.fromEntries(
          Object.entries({ return_after_costs: missing(net), benchmark_return: missing(bench), worst_fall: fall === null ? reason ?? only?.unavailable.worstFall ?? 'durable_record_missing' : null }).filter(([, why]) => why !== null)
        )
        rows.push(withRunAssets({
          test_id: test.id,
          run_id: test.status === 'expired' ? null : fixtureId(`run-of:${test.id}`),
          thesis_id: thesisId,
          thesis_title: spec.statement,
          statement: spec.statement,
          job: jobOf(spec),
          // finance-backend `universe_of`: one asset is `one`, more is `list`, none has no kind.
          universe: { kind: spec.assets.length === 0 ? null : spec.assets.length === 1 ? 'one' : 'list', count: spec.assets.length },
          at: test.at,
          finished_at: test.status === 'running' || test.status === 'expired' ? null : test.at,
          status: test.status,
          failure_code: null,
          variants: test.variants,
          kept: keptTests.has(test.id),
          cost: test.cost,
          // BE-38: points ahead (the results' excess points) and what the run compared. The index never has the range.
          numbers: {
            return_after_costs: net,
            benchmark_return: bench,
            worst_fall: fall,
            excess_points: excess,
            excess_points_interval_90: null,
            unavailable: { ...unavailable, ...(excess === null ? { excess_points: reason ?? 'durable_record_missing' } : {}), excess_points_interval_90: excess === null ? reason ?? 'durable_record_missing' : 'not_in_durable_record' },
          },
          models: compared ? compared.models : null,
          horizons: compared ? compared.horizons : null,
          unavailable: {
            ...(test.status === 'running' ? { finished_at: 'not_finished' } : test.status === 'expired' ? { finished_at: 'job_purged' } : {}),
            ...(spec.assets.length === 0 ? { universe: 'no_assets' } : {}),
            ...(compared ? {} : { models: 'not_recorded', horizons: 'not_recorded' }),
          },
        }, spec.assets))
      }
    }
    return rows
  }

  async listTheses(): Promise<readonly ThesisSummary[]> {
    if (this.state.account === 'empty') return []
    // The scale account lists the theses its run index holds, so Runs reads their names, families and stocks.
    if (this.state.scale === 'heavy') return parseTheses({ theses: this.heavyTheses().map(onTheWire) })
    // The Models board's two own-run models (`lineup=board`, models unit) list their theses too.
    const specs = this.state.lineup !== 'standard' ? [...this.accountSpecs(), ...MODELS_BOARD_SPECS.filter((s) => !this.world.removedTheses.has(specId(s.key)))] : this.accountSpecs()
    const lines = specs.map((s) => this.withLatestRun(withLineDefaults(withJob(summaryOf(s, this.sharedAt(specId(s.key))), s))))
    // As the platform sends them (snake_case, percent), through the reader the backend source uses.
    return parseTheses({ theses: lines.map(onTheWire) })
  }

  /**
   * The heavy account's theses as list lines (FO-1 scale world): each named as its runs are, its
   * family from a sentence kind, its stocks as many as its runs' universe counts, and its line
   * numbers from its newest finished run, as the backend copies them (a set: none, with why).
   */
  private heavyTheses(): ThesisSummary[] {
    const rows = heavyRunRows(this.now())
    return HEAVY_THESES.map((h, i) => {
      const id = heavyThesisId(h.title)
      const spec: ThesisSpec = {
        key: `heavy-${i}`,
        statement: h.title,
        assets: h.universe.kind === 'one' ? [HEAVY_ALONE[h.title] ?? 'SPY'] : HEAVY_POOL.slice(i % 7, (i % 7) + h.universe.count),
        sentence: { who: HEAVY_WHO[i % HEAVY_WHO.length], universe: 'picks', does: h.job === 'rise' ? 'rise' : h.job === 'barrier' ? 'barrier' : 'outperform', benchmark: 'market', condition: 'any', horizons: [10], gains: [5], losses: [3] },
        status: 'tested', seed: 300 + i, ex: 0, checks: ['ok', 'ok', 'ok', 'ok', 'ok'], robust: 9, turnover: 18, fading: false, testedDaysAgo: 0,
      }
      // The run index's job for each thesis, as the runs carry it (the design data's `size` included).
      const base: ThesisSummary = { ...withLineDefaults(summaryOf(spec, null)), id, job: h.job }
      const latest = rows.find((r) => r.thesis_id === id && r.status === 'completed')
      if (!latest) return base
      const n = latest.numbers as Readonly<Record<string, unknown>> & { unavailable: Readonly<Record<string, string>> }
      const num = (key: string) => (typeof n[key] === 'number' ? (n[key] as number) : null)
      const why = (key: string) => n.unavailable[key] ?? 'not_recorded'
      const excess = num('excess_points')
      const net = num('return_after_costs')
      const bench = num('benchmark_return')
      const unavailable: Record<string, string> = { ...base.unavailable, sparkline: 'not_read_in_list', excessPointsInterval90: excess === null ? why('excess_points') : 'not_in_durable_record' }
      for (const key of ['returnAfterCosts', 'benchmarkReturn', 'excessPoints', 'models', 'horizons']) delete unavailable[key]
      if (net === null) unavailable.returnAfterCosts = why('return_after_costs')
      if (bench === null) unavailable.benchmarkReturn = why('benchmark_return')
      if (excess === null) unavailable.excessPoints = why('excess_points')
      const set = (latest.variants as number) !== 1
      if (set) Object.assign(unavailable, { models: 'test_is_a_set', horizons: 'test_is_a_set' })
      return {
        ...base,
        testId: latest.test_id,
        testedAt: latest.at,
        returnAfterCosts: net,
        benchmarkReturn: bench,
        sparkline: null,
        excessPoints: excess,
        excessPointsInterval90: null,
        models: set ? null : ((latest.models as string[] | null) ?? null),
        horizons: set ? null : ((latest.horizons as number[] | null) ?? null),
        unavailable,
      }
    })
  }

  /**
   * The list's return, benchmark and path come from the same stored variant the
   * thesis's latest run shows, so home, thesis and run agree (critic r2, N2). A thesis
   * whose latest run is a set keeps them null: no variant is picked for a set.
   */
  private withLatestRun(summary: ThesisSummary): ThesisSummary {
    const latest = (this.world.tests.get(summary.id) ?? []).find((t) => t.status === 'completed')
    if (!latest) return summary
    const v = this.world.results.get(latest.id)?.variants
    // finance-backend `summary_unavailable('test_is_a_set', test_id)`: every number says why.
    if (!v || v.length !== 1) {
      const set = 'test_is_a_set'
      return { ...summary, testId: latest.id, returnAfterCosts: null, benchmarkReturn: null, sparkline: null, excessPoints: null, excessPointsInterval90: null, models: null, horizons: null, unavailable: { ...summary.unavailable, returnAfterCosts: set, benchmarkReturn: set, sparkline: set, excessPoints: set, excessPointsInterval90: set, models: set, horizons: set } }
    }
    const [only] = v
    // BE-38 on the line: the variant's excess points; its 90% range from Pro up (ENG-352), as the results' intervals.
    // Computed live from the stored run, as `summary_performance` does (`excess_interval`): the same
    // estimate the run's results serve (`intervalsOf`), so the home and the run page agree.
    const excess = only.excessPoints
    const results = this.world.results.get(latest.id)
    const horizon = typeof only.values.horizon === 'number' ? only.values.horizon : null
    const estimate = (only.intervals ?? (results ? intervalsOf(results, only, horizon) : null))?.excessPoints
    const range = estimate?.interval90 ?? null
    // Below Pro the plan's reason, as the backend's `plan_gate.reason('intervals')`.
    const rangeWhy = excess === null ? 'not_recorded' : this.state.plan === 'free' ? 'pro_plan_required' : range ? null : estimate?.intervalUnavailable ?? 'too_few_trading_days'
    const lineFields = {
      excessPoints: excess,
      excessPointsInterval90: rangeWhy ? null : range,
      models: only.values.model ? [String(only.values.model)] : null,
      horizons: only.values.horizon ? [Number(only.values.horizon)] : null,
    }
    // Percent, as the results serve `net_return` and the backend copies it to the line, unscaled.
    const net = only.netReturn
    const bench = net !== null && only.excessPoints !== null ? net - only.excessPoints : null
    const unavailable = { ...summary.unavailable }
    for (const key of ['returnAfterCosts', 'benchmarkReturn', 'sparkline', 'excessPoints', 'excessPointsInterval90', 'models', 'horizons']) delete unavailable[key]
    if (excess === null) unavailable.excessPoints = 'not_recorded'
    if (rangeWhy) unavailable.excessPointsInterval90 = rangeWhy
    if (!lineFields.models) unavailable.models = 'not_recorded'
    if (!lineFields.horizons) unavailable.horizons = 'not_recorded'
    if (net === null) unavailable.returnAfterCosts = 'not_recorded'
    if (bench === null) unavailable.benchmarkReturn = 'not_recorded'
    if (!only.series) unavailable.sparkline = 'not_recorded'
    return {
      ...summary,
      testId: latest.id,
      returnAfterCosts: net,
      benchmarkReturn: bench,
      sparkline: only.series ? { thesis: downsample(only.series), benchmark: downsample(BENCH) } : null,
      ...lineFields,
      unavailable,
    }
  }

  async getThesis(id: string): Promise<ThesisDetail> {
    const spec = this.spec(id)
    const summary = withJob(summaryOf(spec, this.sharedAt(id)), spec)
    const job = summary.job ?? null
    const versions: Version[] = [
      { id: fixtureId(`version:${id}:1`), label: 'v1', at: isoDaysAgo(21), summary: 'First version', current: false },
      { id: fixtureId(`version:${id}:2`), label: 'v2', at: isoDaysAgo(9), summary: `Horizon changed from 5 days to ${spec.sentence.horizons[0]} days. Two stocks added.`, current: true },
    ]
    const detail = thesisDetailVariant(this.state.thesis, {
      summary,
      versions,
      tests: (this.world.tests.get(id) ?? []).map((t) => ({ ...t, job })),
      standing: (this.world.keeps.get(id) ?? []).at(-1) ?? null,
    })
    // ENG-367: `context` in the platform's snake_case, through the reader `BackendSource` uses.
    const raw = this.rawThesisContext(detail.tests)
    return { ...detail, context: parseThesisContext(raw.context, raw.tests) }
  }

  /**
   * `context` and `tests[]` as finance-backend `_thesis_context` serves them: the runs newest
   * first, the next number past them, and the ledger's thesis scope on Pro and up (nothing served
   * yet, so every completed slot counts until it is). `tests[].numbers` are the run index's.
   */
  private rawThesisContext(tests: readonly TestSummary[]): { context: Record<string, unknown>; tests: Record<string, unknown>[] } {
    const rows = new Map(this.accountRunRows().map((r) => [r.test_id, r.numbers] as const))
    const slots = (status: string) => tests.filter((t) => t.status === status).reduce((n, t) => n + t.variants, 0)
    const completed = slots('completed') + slots('expired')
    const unavailable: Record<string, string> = {}
    const pro = allows(this.state.plan, 'envelope')
    if (!pro) unavailable.variants_tried = 'pro_plan_required'
    const last = tests[0] ?? null
    if (!last) unavailable.last_run = 'no_runs'
    return {
      context: {
        variants_tried: pro ? { completed, failed: slots('failed'), distinct_served_results: 0, unserved_completed_slots: completed, counted_trials: completed } : null,
        runs: tests.length,
        next_run_number: tests.length + 1,
        last_run: last ? { test_id: last.id, at: last.at } : null,
        unavailable,
      },
      tests: tests.map((t) => ({ id: t.id, at: t.at, ...(rows.has(t.id) ? { numbers: rows.get(t.id) } : {}) })),
    }
  }

  async getEvidence(id: string): Promise<ThesisEvidence> {
    const spec = this.spec(id)
    if (this.state.thesis === 'failing') throw new ModelLabError('upstream')
    // The latest settled test, as the platform reads it; a running one has no evidence yet, and a signal test never has.
    const tests = (await this.getThesis(id)).tests
    const latest = tests.find((t) => !isSignalTest(t) && (t.status === 'completed' || t.status === 'expired'))
    const evidence = evidenceOf(spec, latest, latest ? this.world.results.get(latest.id) : undefined, { stale: this.state.data === 'stale' ? 2 : null, partial: this.state.data === 'partial' })
    return thesisEvidenceVariant(this.state.thesis, evidence)
  }

  /**
   * composer unit, BE-41: a run's settings, built in the backend's snake_case shape and read
   * through the real reader (`parseRunSettings`), as `GET /tests/{id}/draft` serves them.
   */
  async runSettings(id: string): Promise<RunSettingsOutcome> {
    // A run of this session keeps its draft in every state; the made-up ones say theirs in their results.
    const record = [...this.world.runs.values()].find((r) => r.testId === id)
    const results = record ? null : await this.ungatedResults(id)
    if (this.state.composer === 'again-refused') return runSettingsRefusal(409, { reason: 'draft_not_resubmittable' })!
    if (id === signalTestId()) return parseRunSettings(servedSignalDraft())
    const thesisId = record ? record.thesisId : results!.thesisId
    // A thesis starts with its first finished run here (`finalize`); the platform writes it with the run.
    if (thesisId === null) throw new ModelLabError('not-found')
    let draft: Draft
    if (record) {
      draft = record.draft
    } else {
      const summary = (await this.getThesis(thesisId)).summary
      // Every value the run's variants took, as its report shows them; the sentence's own fields say the rest.
      const tried = (param: string) => [...new Set(results!.variants.flatMap((v) => v.values[param] ?? []))]
      const horizons = tried('horizon').length > 1 ? tried('horizon').map(Number) : [...summary.sentence.horizons]
      const sentence = { ...summary.sentence, horizons }
      const own = Object.fromEntries(PARAM_IDS.map((param) => [param, tried(param)] as const).filter(([, values]) => values.length > 0))
      const values = { ...defaultValues(), ...own, horizon: horizons, label: [sentence.does], gain: [...sentence.gains], loss: [...sentence.losses], regime: [sentence.condition], bench: [sentence.benchmark] }
      draft = { sentence, assets: summary.assets, rigor: 'standard', values, families: ['Momentum', 'Volatility', 'Liquidity'], diagnostics: { scout: false, decay: true, robust: true, lookahead: true }, reuseTestId: null, thesisId: null, registerCandidate: false }
    }
    // A run that carried its own model settings (B4.8): Test again must send them back unchanged.
    if (this.state.composer === 'again-hyper') draft = { ...draft, hyper: { catalogue: SETTINGS_V1.version, preset: 'prudent', values: { 'gbm.max_depth': [4] } } }
    const body = platformBody({ ...draft, thesisId, reuseTestId: null })
    if (this.state.composer === 'again-search') body.search = { catalogue: SETTINGS_V1.version, budget: 40, space: { 'gbm.max_depth': { min: 4, max: 6, options: null } } }
    const job = draft.sentence.does === 'outperform' ? 'beat' : draft.sentence.does === 'rise' ? 'rise' : draft.sentence.does === 'barrier' ? 'barrier' : null
    return parseRunSettings({ test_id: id, thesis_id: thesisId, job, draft: body })
  }

  /** A run's results as main serves them to this plan (ENG-352): the gated parts null, with their reason. */
  async getTestResults(id: string): Promise<TestResults> {
    const results = withStoredWarnings(await this.ungatedResults(id), this.state.warnings)
    return id === signalTestId() ? results : gateResults(results, this.state.plan)
  }

  /** The results before the plan gate: what the platform computes, and judges the checks on. */
  private async ungatedResults(id: string): Promise<TestResults> {
    // The platform answers 500 for a test whose stored results fail verification.
    if (id === resultsId(UNVERIFIABLE)) throw new ModelLabError('failed-verification')
    const stored = this.world.results.get(id)
    const found = stored && this.state.detail === 'no-series' ? withoutDailySeries(stored) : stored
    // The platform answers 409 for a run that is there without results.
    if (!found) throw new ModelLabError([...this.world.runs.values()].some((r) => r.testId === id) ? 'conflict' : 'not-found')
    // A signal test carries its own envelope: no guard or interval is built for the kind yet.
    if (id === signalTestId()) return found
    // The envelope and guards are read with the run, against the thesis's runs as they stand now.
    const spec = this.specOf(found.thesisId)
    // A bundle v2 exports when each signal was traded (finance-backend #159): the guard is evaluated.
    const served = withEnvelope(found, this.world.tests.get(found.thesisId) ?? [], spec ? spec.assets.length : null, { signalExecution: this.state.detail !== 'v1', familyExtra: this.state.checks === 'family' ? FAMILY_EXTRA_TRIALS : 0 })
    const kept = this.keptFrom(served)
    const out: TestResults = served.status === 'completed' ? { ...served, failedVariants: [], ...(kept ? { kept } : {}) } : served
    const set = withPeriodCounts(this.state.set === 'plain' ? out : withKeep(out, this.state.set === 'partial'), this.state.periods)
    const runResults = withPeriodDays(withGuards(withRunJob(this.withHoldOut(this.state.set === 'honest' ? withHonestSet(set) : set), spec ? jobOf(spec) : null), this.state.guards), this.state.days)
    return this.state.search === 'on' ? withSearchTrials(runResults) : runResults
  }

  /** The hold-out as finance-backend #162 serves it, for the `holdout` scenario. */
  private withHoldOut(results: TestResults): TestResults {
    if (this.state.holdout === 'none') return results
    const step = this.state.holdoutStep
    if (step === 'gone' && results.status === 'completed') return this.withHoldOut(expired(results, false))
    if (results.status === 'expired' && step !== 'absent') {
      const job = this.holdOutJob(results, EXPIRED_VARIANT)
      return { ...results, holdOut: expiredHoldOut(results.id, job && servedJob(job, this.now()), fixtureId('user:viewer'), allows(this.state.plan, 'hold_out_results') ? EXPIRED_NUMBERS : null) }
    }
    if (results.status !== 'completed') return results
    const dates = results.dates ?? results.variants[0]?.dates ?? []
    if (dates.length < 10) return results
    // The fixture's runs cover about a year and end today: their last fifth stands for the
    // stretch kept apart (the backend keeps the larger of the months asked and a fifth).
    const to = dates[dates.length - 1].slice(0, 10)
    const from = dates[Math.floor(dates.length * 0.8)].slice(0, 10)
    const keptId = results.variants[results.variants.length > 1 ? Math.floor(results.variants.length / 2) : 0].id
    const kept = (step === 'absent' ? null : this.keptFrom(results)) ?? (this.state.holdout === 'other' ? null : { variantId: keptId, keptAt: '2026-12-03T21:00:00Z' })
    const job = step === 'absent' ? null : this.holdOutJob(results, keptId)
    const served = job && servedJob(job, this.now())
    if (served?.status === 'completed' && !this.ownOpening(results, served.variantId)) {
      this.addOpening(results, served.variantId, from, to, endedAt(job!))
      this.world.credits = round1(this.world.credits - served.cost)
    }
    if (step === 'looked' && !this.world.holdOuts.has(results.thesisId)) {
      for (const [k, minutes] of [30, 10].entries()) this.addOpening({ ...results, id: OTHER_RUN }, `v00${k + 1}`, from, to, this.now() - minutes * 60_000)
    }
    if (step === 'sibling' && !this.world.holdOuts.has(results.thesisId)) this.addOpening(results, results.variants[0].id, from, to, this.now() - 600_000)
    const family = this.world.holdOuts.get(results.thesisId) ?? []
    const found = family.filter((o) => o.testId === results.id).reverse()
    const opening = found.find((o) => o.variantId === kept?.variantId) ?? found[0]
    const seenBefore = this.state.holdout === 'seen' || family.some((o) => o.testId !== results.id)
    const missing = this.state.holdout === 'missing' || this.state.holdout === 'unpaid' ? { notScored: withoutHoldOutNumbers(results.variants.map((v) => v.id)) } : step === 'absent' ? {} : { notScored: [] }
    const base = { applied: true, months: null, from, to, seenBefore, ...missing, ...(step === 'absent' ? {} : { looks: family.length, others: [], job: served, ...this.askNow(step, results, kept?.variantId ?? null, served) }) }
    // The sealed numbers are served to the internal plan only (`MINIMUM_PLAN.hold_out_results`).
    const numbers = (o: HoldOutOpening) => (allows(this.state.plan, 'hold_out_results') ? this.withEngines(sealedDays(sealedPeriods(sealedNumbers(results, o.variantId), this.state.periods), runDays(this.state.days, results.variants.length))) : null)
    const others = found.filter((o) => o !== opening).map((o) => ({ opened: o, results: numbers(o) }))
    const holdOut: HoldOut = opening
      ? { status: 'opened', reason: 'opened_once', ...base, opened: opening, results: numbers(opening), ...(step === 'absent' ? {} : { others }) }
      : { status: 'sealed', reason: 'not_opened', ...base, opened: null, results: null }
    return { ...results, kept, holdOut, receipt: this.state.holdout === 'missing' && results.receipt ? withPaidHoldOut(results.receipt) : results.receipt }
  }

  /** The run's last hold-out job: the one asked for in this world, or the scenario's. */
  private holdOutJob(results: TestResults, variantId: string): FixtureHoldOutJob | null {
    const key = `${results.id}:${this.state.holdoutStep}`
    const found = this.world.holdOutJobs.get(key) ?? scenarioJob(this.state.holdoutStep, results.id, variantId, this.now())
    if (found) this.world.holdOutJobs.set(key, found)
    return found
  }

  /** `ask` or `ask_unavailable`, in the order finance-backend decides them. */
  private askNow(step: HoldOutStepFixture, results: TestResults, kept: string | null, job: HoldOutJob | null): Pick<HoldOut, 'ask' | 'askUnavailable'> {
    const no = (askUnavailable: string | null) => ({ ask: null, askUnavailable })
    if (job?.status === 'queued' || job?.status === 'running') return no('holdout_running')
    if (!allows(this.state.plan, 'hold_out_open')) return no('internal_plan_required')
    if (kept === null) return no('variant_not_kept')
    return this.ownOpening(results, kept) ? no(null) : { ask: servedAsk(step, kept, this.world.holdOutPriceMoved.has(results.id)), askUnavailable: null }
  }

  /** Whether another program measured the hold-out (`engines=`): never recorded for numbers stored by an older run. */
  private withEngines(numbers: HoldOutResults | null): HoldOutResults | null {
    if (!numbers || this.state.holdoutStep === 'absent') return numbers
    if (this.state.engines === 'not-recorded' || this.state.holdoutStep === 'stored') return { ...numbers, enginesChanged: null, unavailable: { ...numbers.unavailable, enginesChanged: 'not_recorded' } }
    return { ...numbers, enginesChanged: this.state.engines === 'differ' }
  }

  private openingOf(results: TestResults, variantId: string, from: string, to: string, seenBefore: boolean, at: number): HoldOutOpening {
    return {
      testId: results.id, variantId, keepIndex: 1, openedBy: fixtureId('user:viewer'), openedAt: new Date(at).toISOString(),
      from, to, configurationsSeen: results.envelope?.ledger.family?.completed ?? results.variants.length, seenBefore,
    }
  }

  private ownOpening(results: TestResults, variantId: string): HoldOutOpening | undefined {
    return this.world.holdOuts.get(results.thesisId)?.find((o) => o.testId === results.id && o.variantId === variantId)
  }

  private addOpening(results: TestResults, variantId: string, from: string, to: string, at: number): void {
    const before = this.world.holdOuts.get(results.thesisId) ?? []
    const seenBefore = this.state.holdout === 'seen' || before.length > 0
    this.world.holdOuts.set(results.thesisId, [...before, this.openingOf(results, variantId, from, to, seenBefore, at)])
  }

  async holdOut(testId: string): Promise<HoldOut> {
    // Not served by the platform of today, and `stalls` answers the page, then nothing.
    if (this.state.holdoutStep === 'absent') throw new ModelLabError('not-found')
    if (this.state.run === 'stalls') throw new ModelLabError('upstream')
    return (await this.getTestResults(testId)).holdOut
  }

  async cancelHoldOut(jobId: string): Promise<HoldOutCancel> {
    const found = [...this.world.holdOutJobs].find(([, job]) => job.id === jobId)
    if (!found) throw new ModelLabError('not-found')
    const [key, job] = found
    const open = ['queued', 'running'].includes(servedJob(job, this.now()).status)
    if (open && job.cancelledAt === null) this.world.holdOutJobs.set(key, { ...job, cancelledAt: this.now() })
    const { status, cancelRequested } = servedJob(this.world.holdOutJobs.get(key)!, this.now())
    return { status, cancelRequested }
  }

  /** A job of its own, once nothing refuses it: at the price the page showed, and only with that much left. */
  private askHoldOut(results: TestResults, variantId: string, cost: number | undefined): HoldOutOutcome {
    const { ask, job } = results.holdOut
    if (job?.status === 'queued' || job?.status === 'running') {
      return job.variantId === variantId ? { outcome: 'asked', created: false, holdOut: results.holdOut } : { outcome: 'refused', reason: 'holdout_running' }
    }
    if (this.state.holdoutStep === 'price') this.world.holdOutPriceMoved.add(results.id)
    const price = this.state.holdoutStep === 'price' ? servedAsk('price', variantId, true).cost! : ask!.cost!
    if (cost !== price) return { outcome: 'refused', reason: 'price_not_confirmed', cost: price }
    if (price > this.remaining()) throw new ModelLabError('quota', null, 'quota_exhausted')
    const failure = this.state.run === 'fail-room' ? withoutHoldOutNumbers([variantId, '']) : fails(this.state.run) ? withoutHoldOutNumbers([variantId]) : null
    this.world.holdOutJobs.set(`${results.id}:${this.state.holdoutStep}`, newJob(results.id, variantId, price, this.now(), { failure: failure?.[0] ?? null, neverStarts: this.state.run === 'queued' }))
    return { outcome: 'asked', created: true, holdOut: results.holdOut }
  }

  async openHoldOut(testId: string, variantId: string, cost?: number): Promise<HoldOutOutcome> {
    const results = await this.getTestResults(testId)
    if (results.status === 'expired') return { outcome: 'refused', reason: 'results_expired' }
    if (!results.variants.some((v) => v.id === variantId)) throw new ModelLabError('not-found')
    // Opening stays on the internal plan (`MINIMUM_PLAN.hold_out_open`), refused with main's 403 word.
    if (!allows(this.state.plan, 'hold_out_open')) return { outcome: 'refused', reason: 'internal_plan_required' }
    const h = results.holdOut
    if (!h.applied || !h.from || !h.to) return { outcome: 'refused', reason: 'holdout_not_kept' }
    const standing = this.ownOpening(results, variantId)
    if (!standing && results.kept?.variantId !== variantId) return { outcome: 'refused', reason: 'variant_not_kept' }
    if (!standing && this.state.holdoutStep !== 'absent' && this.state.holdoutStep !== 'stored') {
      const asked = this.askHoldOut(results, variantId, cost)
      return asked.outcome === 'asked' ? { ...asked, holdOut: (await this.getTestResults(testId)).holdOut } : asked
    }
    // Refused before anything is revealed: the hold-out stays unopened (ENG-1695).
    const notScored = h.notScored?.find((n) => n.variantId === variantId)
    if (notScored) return { outcome: 'refused', reason: 'holdout_results_missing', notScored }
    if (!standing) this.addOpening(results, variantId, h.from, h.to, this.now())
    return { outcome: 'opened', created: !standing, holdOut: (await this.getTestResults(testId)).holdOut }
  }

  /** The latest keep recorded from this test, as `kept` on its results. */
  private keptFrom(results: TestResults): KeepRecord | null {
    const keeps = (this.world.keeps.get(results.thesisId) ?? []).filter((k) => k.testId === results.id)
    return keeps[keeps.length - 1] ?? null
  }

  /* ---------- Deleting, and bringing back ---------- */

  /** `GET /v1/removals` of this world, in the platform's shape. */
  async removals(): Promise<LabRemovals> {
    if (this.state.remove === 'unread') throw new ModelLabError('upstream')
    if (this.state.remove === 'slow') await new Promise((late) => setTimeout(late, 3_000))
    const read = labRemovals({
      // A thing leaves the list when its erase begins.
      removals: this.world.removals.filter((r) => r.state === 'waiting' && this.state.remove !== 'erasing').map((r) => this.removalRow(r)).reverse(),
      kinds: this.state.remove === 'off' ? ['account'] : ['account', 'thesis', 'run', 'definition'],
    })
    if (!read) throw new ModelLabError('upstream')
    return read
  }

  private standing(kind: LabKind, id: string | null): WorldRemoval | undefined {
    return this.world.removals.find((r) => r.kind === kind && r.targetId === id && r.state === 'waiting')
  }

  private parentOf(removal: WorldRemoval): WorldRemoval | undefined {
    return this.standing('thesis', removal.thesisId)
  }

  private removalRow(r: WorldRemoval) {
    return {
      id: r.id, kind: r.kind, target_id: r.targetId, title: r.title, number: r.number, asked_at: r.askedAt,
      erase_after: new Date(Date.parse(r.askedAt) + 30 * 86_400_000).toISOString(), state: r.state,
      parent_deleted: r.kind === 'run' && this.parentOf(r) !== undefined,
    }
  }

  /**
   * What the platform answers to `POST /v1/removals` and `/v1/removals/{id}/undo` for this world, in
   * its own words; null for a request that is not the Lab's.
   */
  async answerRemoval(path: readonly string[], body: unknown): Promise<Response | null> {
    const refuse = (status: number, reason: string) => Response.json({ detail: { reason } }, { status })
    if (path.length === 2) {
      const removal = this.world.removals.find((r) => r.id === path[0])
      if (!removal) return null
      if (this.state.remove === 'fail') return new Response(null, { status: 503 })
      if (this.state.remove === 'erasing') return refuse(409, 'erasing')
      // Taken back and deleted again since: that one is another request.
      if (removal.state === 'undone' && this.standing(removal.kind, removal.targetId)) return new Response(null, { status: 404 })
      if (removal.state !== 'undone') {
        if (removal.kind === 'run' && this.parentOf(removal)) return refuse(409, 'parent_deleted')
        removal.putBack()
        removal.state = 'undone'
      }
      return Response.json(this.removalRow(removal))
    }
    const { kind, id } = (body ?? {}) as { kind?: unknown; id?: unknown }
    if (path.length !== 0 || !isLabKind(kind) || typeof id !== 'string') return null
    if (this.state.remove === 'fail' || this.state.remove === 'off') return new Response(null, { status: 503 })
    if (this.state.remove === 'signed-out') return new Response(null, { status: 401 })
    if (this.state.remove === 'read-only') return refuse(403, 'read_only_role')
    const standing = this.standing(kind, id)
    if (standing) return Response.json(this.removalRow(standing))
    const found = kind === 'thesis' ? this.thesisToDelete(id) : kind === 'run' ? await this.runToDelete(id) : null
    if (!found) return new Response(null, { status: 404 })
    if (this.state.remove === 'busy' || found.active) return refuse(409, kind === 'run' ? 'run_active' : 'thesis_run_active')
    const proposed = [...this.world.proposals].some(([modelId, p]) => p.withdrawnAt === null && found.tests.includes(modelId.slice(0, modelId.lastIndexOf('-'))))
    if (this.state.remove === 'proposed' || proposed) return refuse(409, kind === 'run' ? 'run_model_proposed' : 'thesis_model_proposed')
    if (this.state.remove === 'often') return new Response(null, { status: 429, headers: { 'Retry-After': '86400' } })
    const removal: WorldRemoval = {
      id: fixtureId(`removal:${this.world.removals.length}`), kind, targetId: id, thesisId: found.thesisId, title: found.title, number: found.number,
      askedAt: new Date(this.now()).toISOString(), state: 'waiting', putBack: found.hide(),
    }
    this.world.removals.push(removal)
    return Response.json(this.removalRow(removal), { status: 201 })
  }

  private thesisToDelete(id: string): ToDelete | null {
    const spec = this.accountSpecs().find((s) => specId(s.key) === id)
    if (!spec) return null
    const tests = this.world.tests.get(id) ?? []
    const records = [...this.world.runs.values()].filter((r) => r.thesisId === id)
    return {
      thesisId: id, title: spec.statement, number: null, tests: tests.map((t) => t.id),
      active: tests.some((t) => t.status === 'running') || records.some((r) => !r.finalized && !r.cancelled),
      hide: () => {
        const putBack = this.hideTests(id, [...tests.map((t) => t.id), ...records.map((r) => r.testId)])
        this.world.removedTheses.add(id)
        return () => {
          this.world.removedTheses.delete(id)
          putBack()
        }
      },
    }
  }

  /** By its test id, whatever its state: a failed or cancelled run is in no list of tests. */
  private async runToDelete(id: string): Promise<ToDelete | null> {
    const record = [...this.world.runs.values()].find((r) => r.testId === id)
    const run = record && await this.getRun(record.id)
    const thesisId = record?.thesisId ?? [...this.world.tests].find(([, tests]) => tests.some((t) => t.id === id))?.[0] ?? null
    if ((!record && !thesisId) || (thesisId && this.world.removedTheses.has(thesisId))) return null
    const tests = (thesisId && this.world.tests.get(thesisId)) || []
    const at = tests.findIndex((t) => t.id === id)
    const spec = [...this.world.specs, ...MANY_THESIS_SPECS, ...BOARD_THESIS_SPECS, ...MODELS_BOARD_SPECS].find((s) => specId(s.key) === thesisId)
    // Its number counts the deleted runs before it too.
    const taken = this.world.removals.flatMap((r) => (r.kind === 'run' && r.thesisId === thesisId && r.state === 'waiting' && r.number !== null ? [r.number] : [])).sort((a, b) => a - b)
    return {
      thesisId, title: spec?.statement ?? run?.statement ?? null, tests: [id],
      number: taken.reduce((number, deleted) => (deleted <= number ? number + 1 : number), at < 0 ? tests.length + 1 : tests.length - at),
      active: run?.state === 'queued' || run?.state === 'running' || tests[at]?.status === 'running',
      hide: () => this.hideTests(thesisId, [id]),
    }
  }

  /**
   * Takes these runs out of every read: results, keeps, proposals, progress; their models then read
   * as gone. An opened hold-out stays opened, without saying by which run. Returns how to put them back.
   */
  private hideTests(thesisId: string | null, ids: readonly string[]): () => void {
    const { world } = this
    const gone = new Set(ids)
    const pull = <V,>(map: Map<string, V>, isGone: (key: string, value: V) => boolean) => {
      const out = [...map].filter(([key, value]) => isGone(key, value))
      for (const [key] of out) map.delete(key)
      return () => { for (const [key, value] of out) map.set(key, value) }
    }
    const pullFrom = <V,>(map: Map<string, V[]>, idOf: (each: V) => string, dateOf: (each: V) => string, newestFirst: boolean) => {
      const all = (thesisId && map.get(thesisId)) || []
      const out = all.filter((each) => gone.has(idOf(each)))
      if (!thesisId || out.length === 0) return () => {}
      map.set(thesisId, all.filter((each) => !gone.has(idOf(each))))
      return () => { map.set(thesisId, [...(map.get(thesisId) ?? []), ...out].sort((a, b) => dateOf(a).localeCompare(dateOf(b)) * (newestFirst ? -1 : 1))) }
    }
    const putBack = [
      pull(world.results, (id) => gone.has(id)),
      pull(world.runs, (_, record) => gone.has(record.testId)),
      pull(world.proposals, (modelId) => gone.has(modelId.slice(0, modelId.lastIndexOf('-')))),
      pullFrom(world.tests, (t) => t.id, (t) => t.at, true),
      pullFrom(world.keeps, (k) => k.testId, (k) => k.keptAt, false),
    ]
    for (const id of ids) world.removedTests.add(id)
    return () => {
      for (const id of ids) world.removedTests.delete(id)
      for (const back of putBack) back()
    }
  }

  /** A model whose run or thesis was deleted is gone with it. */
  private modelGone(m: Readonly<{ testId: string; thesisId: string }>): boolean {
    return this.world.removedTests.has(m.testId) || this.world.removedTheses.has(m.thesisId)
  }

  /** The viewer's models still standing in this world. */
  private ownModelsLeft(which: Lineup = 'standard'): readonly ModelSummary[] {
    return ownModels(which).filter((m) => !this.modelGone(m))
  }

  async keepVariant(testId: string, variantId: string): Promise<KeepOutcome> {
    const results = await this.getTestResults(testId)
    if (results.status === 'expired') return { outcome: 'refused', reason: 'results_expired', guards: [] }
    const variant = results.variants.find((v) => v.id === variantId)
    if (!variant) throw new ModelLabError('not-found')
    // Keeping stays on the internal plan (`MINIMUM_PLAN.keep`), refused with main's 403 word.
    if (!allows(this.state.plan, 'keep')) return { outcome: 'refused', reason: 'internal_plan_required', guards: [] }
    // `refuse`: a guard judged again at keep time no longer holds, as the backend reads it after the page.
    const guards: readonly GuardCheck[] = this.state.keep === 'refuse'
      ? (variant.checks?.guards ?? []).map((g) => (g.id === 'costs_charged' ? { ...g, state: 'does_not_hold', reason: null } : g))
      : variant.checks?.guards ?? []
    if (!guards.length) return { outcome: 'refused', reason: 'guards_incomplete', guards: [] }
    const blocking = guards.filter((g) => g.state !== 'holds').map((g) => ({ id: g.id, state: g.state as 'does_not_hold' | 'not_evaluated', reason: g.reason }))
    if (blocking.length) return { outcome: 'refused', reason: blocking.some((g) => g.state === 'does_not_hold') ? 'guard_does_not_hold' : 'guard_not_evaluated', guards: blocking }
    const keeps = this.world.keeps.get(results.thesisId) ?? []
    const standing = keeps[keeps.length - 1]
    if (standing && standing.testId === testId && standing.variantId === variantId) return { outcome: 'kept', created: false, keep: standing }
    const ledger = results.envelope?.ledger ?? null
    const keep: KeepRecord = {
      thesisId: results.thesisId, keepIndex: keeps.length + 1, testId, thesisVersion: 2, variantId,
      keptBy: fixtureId('user:viewer'), keptAt: new Date(this.now()).toISOString(),
      ledger: { trialIndexInThesis: ledger?.trialIndexInThesis ?? null, setSize: ledger?.setSize ?? results.variants.length, thesis: ledger?.thesis ?? null, family: ledger?.family ?? null },
      unavailable: {},
    }
    this.world.keeps.set(results.thesisId, [...keeps, keep])
    return { outcome: 'kept', created: true, keep }
  }

  /** ENG-365: made-up daily calls for a completed run of this account (fixtures only). */
  async predictionSeries(testId: string, variantId: string, symbol: string | null = null): Promise<PredictionSeries> {
    const results = await this.ungatedResults(testId)
    if (results.status !== 'completed') {
      return parsePredictionSeries({ version: 1, id: testId, variant_id: variantId, status: 'expired', symbol: null, symbols: null, rows: null, rows_without_probability: null, unavailable: { rows: 'results_expired' } })
    }
    if (!results.variants.some((v) => v.id === variantId)) throw new ModelLabError('not-found')
    const stock = symbol ?? this.world.specs.find((sp) => specId(sp.key) === results.thesisId)?.assets[0] ?? 'ACME'
    return fixturePredictionSeries(testId, variantId, stock, this.now())
  }
  async runView(testId: string, variantId: string, choice: RunViewChoice): Promise<RunViewAnswer> {
    const results = await this.getTestResults(testId)
    // A signal test has no money.
    const variant = results.variants.find((v) => v.id === variantId) ?? null
    if (testId === signalTestId() || (results.status !== 'expired' && !variant)) throw new ModelLabError('not-found')
    return fixtureRunView({ results, variant, detail: variant ? await this.getVariantDetail(testId, variantId) : null, choice, state: this.state.view })
  }
  async getVariantDetail(id: string, variantId: string): Promise<VariantDetail> {
    const detail = await this.ungatedDetail(id, variantId)
    if (id === signalTestId()) return detail
    const gated = gateDetail(detail, this.state.plan)
    if (detail.status !== 'completed' || this.state.checks === 'absent') return gated
    // The Checks tally (FV-41): counted by the platform from what the plan is served, never by the page.
    const guards = (await this.ungatedResults(id)).variants.find((v) => v.id === variantId)?.checks?.guards ?? null
    return { ...gated, checkSummary: checkSummaryOf(detail.checkFamilies ?? null, guards, this.state.plan, this.state.summary, detail.checkFamilies?.claim.pickedAfterResults ?? null) }
  }

  /** One variant's detail before the plan gate; the checks are judged on the full chance line, as the platform does. */
  private async ungatedDetail(id: string, variantId: string): Promise<VariantDetail> {
    const results = await this.ungatedResults(id)
    if (results.status === 'expired') {
      return { id, thesisId: results.thesisId, variantId, status: 'expired', values: null, returnBasis: null, matchesLabelBasis: null, benchmarkSymbol: null, dates: null, series: null, monthly: null, calendarYears: null, drawdownEpisodes: null, drawdownEpisodeCount: null, findings: [], folds: null, foldMetrics: null, importance: null, trainingRows: null, costGrid: null, signalActions: null, prediction: null, unavailable: {} }
    }
    const variant = results.variants.find((v) => v.id === variantId)
    if (!variant) throw new ModelLabError('not-found')
    if (id === signalTestId()) return signalDetail(results, variant.id)
    const detail = this.withContext(variantDetailOf(results, variant, { bundle: this.state.detail, periods: this.state.periods, days: runDays(this.state.days, results.variants.length) }), results.job ?? null, variant.netReturn)
    if (this.state.checks === 'absent') return detail
    // Stress members come with bundle v2 (B2.4); the plan gate (`plan-gate.ts`) withholds the checks below Pro.
    const stress = this.state.detail === 'v1' ? null : stressOf(results, variant)
    const unavailable: Record<string, string> = { ...detail.unavailable, ...(stress ? {} : { stress: 'not_exported' }) }
    const families = checkFamiliesOf(results, variant, stress, this.state.checks)
    // R5 D6 (finance-backend #173): the kept variant of an honest set was picked after its results;
    // a claim that would hold on public days is capped as the backend will serve it.
    const after = this.state.set === 'honest' && results.setResults?.keptPickedAfterResults === true && results.setResults.keptVariantId === variant.id
    if (!after) return { ...detail, stress, checkFamilies: families, unavailable }
    const checks = families.claim.checks.map((c) => (c.state === 'holds' ? { ...c, state: 'unclear' as const, why: 'picked_after_results' as const } : c))
    const n = (st: string) => checks.filter((c) => c.state === st).length
    const claim = { ...families.claim, checks, pickedAfterResults: true, counts: { holds: n('holds'), doesNotHold: n('does_not_hold'), unclear: n('unclear'), notEvaluated: n('not_evaluated'), checks: checks.length } }
    return { ...detail, stress, checkFamilies: { ...families, claim, stress: { ...families.stress, pickedAfterResults: null } }, unavailable }
  }

  /** FO-4: the run context blocks, served raw and read by the page's own parser (`run-context.ts`). */
  private withContext(detail: VariantDetail, job: string | null, netReturn: number | null): VariantDetail {
    const context = runContextOf(detail, { bundle: this.state.detail, job, netReturn })
    return withRunContext({ ...detail, ...context.blocks, unavailable: { ...detail.unavailable, ...context.unavailable } }) as VariantDetail
  }

  async compareRuns(a: CompareRef, b: CompareRef): Promise<RunComparison> {
    const read = async (ref: CompareRef): Promise<FixtureSide | TestResults> => {
      const results = await this.getTestResults(ref.testId)
      if (results.status === 'expired') return results
      // A set needs its variant named (422); a single run's one variant is implied.
      if (!ref.variantId && results.variants.length !== 1) throw new ModelLabError('invalid')
      const variant = ref.variantId ? results.variants.find((v) => v.id === ref.variantId) : results.variants[0]
      if (!variant) throw new ModelLabError('not-found')
      return { results, variant, detail: await this.getVariantDetail(results.id, variant.id), signals: variant.dates ?? results.dates, assets: this.spec(results.thesisId).assets }
    }
    const sides = await Promise.all([read(a), read(b)])
    if (sides.some((s) => !('variant' in s))) {
      const gone = 'results_expired'
      const periods = (why: string) => (this.state.periods === 'absent' ? {} : { testPeriods: null, unavailable: { testPeriods: why } })
      const view = (s: FixtureSide | TestResults, ref: CompareRef) => 'variant' in s
        ? { testId: s.results.id, thesisId: s.results.thesisId, variantId: s.variant.id, status: 'completed' as const, ...periods('other_run_expired') }
        : { testId: s.id, thesisId: s.thesisId, variantId: ref.variantId, status: 'expired' as const, ...periods(gone) }
      return { version: 1, a: view(sides[0], a), b: view(sides[1], b), comparable: false, facts: null, factsDiffer: [], factsUnknown: [], configDiff: null, difference: null, unavailable: { facts: gone, configDiff: gone, difference: gone } }
    }
    // The difference is served from the Pro plan up (`MINIMUM_PLAN.compare_difference`).
    const compared = comparisonOf(sides[0] as FixtureSide, sides[1] as FixtureSide, allows(this.state.plan, 'compare_difference'))
    const served = this.state.data === 'partial' ? withNonfiniteYear(compared) : compared
    const inputs = this.state.inputs === 'same' ? served : withChangedInputs(served, this.state.inputs)
    const comparison = this.state.engines === 'same' ? inputs : withChangedEngines(inputs, this.state.engines)
    // The job guard, as the separate `job_fact` an older backend serves with no row for it in `facts` (FO-6).
    const ja = jobOf(this.spec(comparison.a.thesisId))
    const jb = jobOf(this.spec(comparison.b.thesisId))
    return { ...comparison, jobFact: { fact: 'job', state: ja === null || jb === null ? 'unknown' : ja === jb ? 'same' : 'differs', a: { job: ja }, b: { job: jb } } }
  }

  async shareThesis(thesisId: string): Promise<ThesisSummary> {
    this.requireAdmin()
    const spec = this.spec(thesisId)
    if (!this.world.shared.has(thesisId)) this.world.shared.set(thesisId, new Date(this.now()).toISOString())
    return parseThesisSummary(onTheWire(summaryOf(spec, this.sharedAt(thesisId))))
  }

  async settings(): Promise<SettingsCatalogue | null> {
    if (this.state.settings === 'absent') return null
    // The platform's v1 catalogue, as the route serves it (finance-backend `configs/model-lab-settings/v1.json`).
    return parseSettings({ enabled: true, version: SETTINGS_V1.version, sha256: '4d'.repeat(32), catalogue: SETTINGS_V1 })
  }

  async openLink(link: string): Promise<LinkOutcome> {
    if (this.state.account === 'signed-out') throw new ModelLabError('unauthenticated')
    if (this.state.qa === 'closed') throw new ModelLabError('not-found')
    return openFixtureLink(link, await this.capabilities())
  }

  async quote(draft: Draft): Promise<Quote> {
    // ENG-828: the composer never sends `search` while the platform serves it off.
    if (draftSearch(draft) && this.state.search === 'off') throw new ModelLabError('invalid')
    // composer unit: the quote failing; the renewal day month first (FV-20).
    if (this.state.composer === 'quote-fail') throw new ModelLabError('unavailable')
    if (this.state.composer === 'quote-refused') throw new ModelLabError('invalid', null, 'too_many_variants')
    // The finding names the same renewal day the allowance meter reads (viewer `periodEndsAt`).
    const renews = formatDay(periodEndsAt()) ?? 'the next period'
    const refusal = this.runRefusal()
    const quote = quoteDraft(draft, refusal ? Infinity : this.remaining(), this.state.data === 'stale' ? 'stale' : this.state.data === 'partial' ? 'partial' : 'ok', renews, this.state.holdoutStep !== 'absent')
    if (this.state.composer === 'duplicates' && quote.stageCounts) {
      // `alpha` does nothing for a forest: three variants differ only there (R5 D5).
      const group = Array.from({ length: Math.min(3, Math.max(2, quote.variants)) }, (_, i) => `v${String(i + 1).padStart(3, '0')}`)
      const groups = [group]
      const copies = group.length - 1
      return {
        ...quote,
        stageCounts: { ...quote.stageCounts, distinctVariants: quote.stageCounts.variants - copies, duplicates: groups },
        refusal: { reason: 'duplicate_variants', groups },
        findings: [{ severity: 'block', title: 'Some tests repeat each other', detail: `${copies} of the ${quote.variants} tests repeat another test exactly, because a compared value does not apply to them (${group.join(' = ')}). Remove the values that change nothing.`, fix: null, code: 'duplicate_variants' }, ...quote.findings],
      }
    }
    if (refusal) {
      const finding = refusal === 'billing_stale'
        ? { title: 'Your plan cannot be confirmed', detail: 'Your plan cannot be confirmed right now, so no test can run. Nothing has been charged.' }
        : { title: 'Runs need Pro', detail: 'Free accounts can read results but not start new runs.' }
      return { ...quote, findings: [{ severity: 'block', fix: null, ...finding }, ...quote.findings] }
    }
    return quote
  }

  async submitRun(draft: Draft, key: string): Promise<Run> {
    const body = JSON.stringify(draft)
    const earlier = this.world.idempotency.get(key)
    if (earlier) {
      if (earlier.body !== body) throw new ModelLabError('conflict')
      return this.getRun(earlier.runId)
    }
    const refusal = this.runRefusal()
    if (refusal) throw new ModelLabError(refusal === 'billing_stale' ? 'unavailable' : 'forbidden')
    // composer unit: a Run the platform refuses after a clean quote (allowance spent meanwhile, no access, not ready).
    if (this.state.composer === 'refuse-quota') throw new ModelLabError('quota')
    if (this.state.composer === 'refuse-storage') throw new ModelLabError('quota', null, 'storage_quota_exhausted')
    if (this.state.composer === 'refuse-forbidden') throw new ModelLabError('forbidden')
    if (this.state.composer === 'refuse-unavailable') throw new ModelLabError('unavailable', 30)
    if (draft.thesisId && this.world.removedTheses.has(draft.thesisId)) throw new ModelLabError('not-found')
    const quote = await this.quote(draft)
    if (quote.findings.some((f) => f.severity === 'block')) throw new ModelLabError(quote.total > this.remaining() ? 'quota' : 'invalid')
    const id = fixtureId(`run:${this.world.counter++}`)
    const isSet = isSetOfTests(draft.values)
    const record: RunRecord = {
      id, draft, quote, startedAt: this.now(),
      failAt: fails(this.state.run) ? (failedRun(this.state.run, this.state.periods).inTraining ? FAIL_IN_TRAINING_AT : FAIL_AT) : null,
      finalized: false, cancelled: false,
      thesisId: draft.thesisId, testId: isSet ? resultsId(`run-${id}`) : testId(`run-${id}`),
      isSet, key, reads: 0,
    }
    this.world.runs.set(id, record)
    this.world.idempotency.set(key, { body, runId: id })
    this.world.credits = round1(this.world.credits - quote.total)
    return this.getRun(id)
  }

  private stagesFor(rec: RunRecord): RunStage[] {
    return STAGES.map(([name, owner, detail], index) => ({ index, name, owner, detail, skipped: rec.draft.reuseTestId !== null && index < 2 }))
  }

  private finalize(rec: RunRecord): void {
    if (rec.finalized) return
    rec.finalized = true
    const draft = rec.draft
    let id = rec.thesisId
    if (!id) {
      const statement = describeThesis(draft.sentence)
      const seed = hash(statement) % 1000
      const rr = rng(seed)
      const q = [rr(), rr(), rr(), rr(), rr()].map((x) => (x > 0.62 ? 'ok' : x > 0.3 ? 'warn' : 'bad')) as unknown as ThesisSpec['checks']
      const key = `new-${this.world.specs.length + 1}`
      const spec: ThesisSpec = {
        key, sentence: draft.sentence, statement: `${statement.charAt(0).toUpperCase()}${statement.slice(1)}`,
        assets: draft.sentence.universe === 'picks' ? draft.assets : WATCHLIST_SAMPLE,
        status: 'tested', seed, ex: rr() * 8 - 2.5, checks: q, robust: 6 + Math.floor(rr() * 12), turnover: 10 + Math.floor(rr() * 25), fading: false, testedDaysAgo: 0,
      }
      this.world.specs.unshift(spec)
      id = specId(key)
      rec.thesisId = id
    }
    const tid = rec.testId
    // Every run has results, single ones too (finance-backend serves them for every completed test).
    {
      const spec = this.spec(id)
      this.world.results.set(tid, buildResults({ id: tid, thesisId: id, statement: spec.statement, values: draft.values, seed: seedFor(rec.id), base: 0.3 + rng(hash(rec.id))() * 1.2, receipt: rec.quote }))
    }
    const list = this.world.tests.get(id) ?? []
    this.world.tests.set(id, [{ id: tid, kind: rec.isSet ? 'set' : draft.reuseTestId ? 'reuse' : 'single', at: new Date(this.now()).toISOString(), variants: rec.quote.variants, cost: rec.quote.total, status: 'completed' }, ...list])
  }

  async getRun(runId: string): Promise<Run> {
    const rec = this.world.runs.get(runId)
    if (!rec) throw new ModelLabError('not-found')
    // thesis unit: begin. `stalls` answers the submit and the page, then every read fails.
    rec.reads += 1
    if (this.state.run === 'stalls' && rec.reads > 2) throw new ModelLabError('upstream')
    // thesis unit: end
    const spec = rec.thesisId ? this.world.specs.find((s) => specId(s.key) === rec.thesisId) : undefined
    const statement = spec?.statement ?? describeThesis(rec.draft.sentence)
    const elapsed = (this.now() - rec.startedAt) / 1000
    const raw = Math.min(100, (elapsed / RUN_SECONDS) * 100)
    // thesis unit: `queued` keeps the run waiting for a worker.
    const queued = this.state.run === 'queued' && !rec.cancelled
    let state: Run['state'] = rec.cancelled ? 'cancelled' : queued ? 'queued' : raw >= 100 ? 'completed' : 'running'
    let progress = queued ? 0 : raw
    let failure: Run['failure'] = null
    if (!rec.cancelled && !queued && rec.failAt !== null && raw >= rec.failAt) {
      const refunded = this.state.run !== 'fail-kept'
      state = 'failed'
      progress = rec.failAt
      const { inTraining, stopped } = failedRun(fails(this.state.run) ? this.state.run : 'fail', this.state.periods)
      failure = { stage: inTraining ? 'Training on past periods only' : 'Turning predictions into positions', message: 'No complete result was stored.', refunded, ...stopped }
      if (!rec.finalized) {
        rec.finalized = true
        if (refunded) this.world.credits = round1(this.world.credits + rec.quote.total)
      }
    }
    if (state === 'completed') this.finalize(rec)
    const current = Math.min(4, Math.floor(progress / 20))
    return {
      id: rec.id,
      testId: rec.testId,
      thesisId: rec.thesisId,
      statement,
      state,
      progress: Math.round(progress),
      stages: this.stagesFor(rec),
      currentStage: current,
      cost: rec.quote.total,
      unit: rec.quote.unit,
      reused: rec.draft.reuseTestId !== null,
      isSet: rec.isSet,
      failure,
      resultTestId: state === 'completed' ? rec.testId : null,
      receipt: state === 'completed' ? rec.quote : null,
    }
  }

  async cancelRun(runId: string): Promise<Run> {
    const rec = this.world.runs.get(runId)
    if (!rec) throw new ModelLabError('not-found')
    const before = await this.getRun(runId)
    if (before.state !== 'running' && before.state !== 'queued') return before
    rec.cancelled = true
    rec.finalized = true
    this.world.credits = round1(this.world.credits + rec.quote.total)
    return this.getRun(runId)
  }

  async listAlerts(): Promise<readonly AlertItem[]> {
    if (this.state.alerts === 'fail') throw new ModelLabError('upstream')
    if (this.state.alerts === 'closed') throw new ModelLabError('not-found')
    if (this.state.account === 'empty' || this.state.alerts === 'none') return []
    // An alert names its thesis by its statement, the name the Lab uses (critic r2, N3).
    const theses = (await this.listTheses()).filter((t) => this.world.specs.some((s) => specId(s.key) === t.id)).map((t) => ({ ...t, name: t.statement }))
    const aheadOf27 = this.world.results.get(resultsId('set-1'))?.variants.filter((v) => v.excessPoints !== null && v.excessPoints > 0).length ?? 0
    return fixtureAlerts(this.state.alerts, { theses, aheadOf27 }, this.world.read)
  }

  /** The viewer's unread count; a failed or unserved inbox leaves it at zero. */
  private async unreadAlerts(): Promise<number> {
    if (this.state.alerts === 'fail' || this.state.alerts === 'closed') return 0
    return (await this.listAlerts()).filter((a) => !a.read).length
  }

  async markAlertsRead(ids: readonly string[] | 'all'): Promise<void> {
    const all = await this.listAlerts()
    for (const a of all) if (ids === 'all' || ids.includes(a.id)) this.world.read.add(a.id)
  }

  /** Models unit: main serves models on the internal plan only (`model_lab_plan_gate.py` `models`); `models=locked` answers as it does below it. */
  private modelsGate(): void {
    if (this.state.models === 'locked') throw new ModelLabError('forbidden')
  }

  /** The viewer's models with the facts BE-42 reads: the horizon from each kept run's own values, as the thesis line reads it. */
  private ownFacts() {
    if (this.state.account === 'empty') return []
    return ownModelFacts(this.state.lineup, (test, variant) => {
      const horizon = this.world.results.get(test)?.variants.find((v) => v.id === variant)?.values.horizon
      return typeof horizon === 'number' ? horizon : null
    }).filter((f) => !this.modelGone(f.summary))
  }

  async panelJoin(modelId: string | null = null): Promise<PanelJoin> {
    this.modelsGate()
    if (this.state.join === 'fail') throw new ModelLabError('upstream')
    if (this.state.join === 'absent') {
      if (modelId) throw new ModelLabError('not-found')
      return JOIN_NOT_SERVED
    }
    if (this.state.join === 'off') return parsePanelJoin(JOIN_OFF_WIRE)
    // As the route: a member 1 that is not the viewer's model is 404.
    const own = this.ownFacts()
    if (modelId && !own.some((m) => m.summary.id === modelId)) throw new ModelLabError('not-found')
    return parsePanelJoin(whoCanJoinWire(own, modelId))
  }

  async ratings(): Promise<RatingsRead> {
    return this.state.daily === 'off' ? RATINGS_NOT_SERVED : fixtureRatings()
  }

  async ratingsComparison(modelId: string, rating: RatingKey, window: RatingsWindow): Promise<RatingsComparison> {
    this.modelsGate()
    const facts = this.ownFacts().find((m) => m.summary.id === modelId)
    if (!facts) throw new ModelLabError('not-found')
    if (this.state.daily === 'off') return COMPARISON_NOT_SERVED
    const comparison = fixtureComparison(modelId, facts.assets, rating, window)
    // As main's plan gate: the luck parts stay on the internal plan (`MINIMUM_PLAN['luck']`).
    return allows(this.state.plan, 'luck') ? comparison : { ...comparison, luck: null }
  }

  async modelDaily(): Promise<ModelDaily> {
    this.modelsGate()
    if (this.state.daily === 'off') return DAILY_NOT_SERVED
    return fixtureDaily(this.ownFacts(), this.state.plan)
  }

  async panelPreview(modelId: string): Promise<PanelPreview> {
    this.modelsGate()
    const facts = this.ownFacts().find((m) => m.summary.id === modelId)
    if (!facts) throw new ModelLabError('not-found')
    if (this.state.daily === 'off') return PREVIEW_NOT_SERVED
    return fixturePreview(modelId, facts.assets)
  }

  async listModels(): Promise<readonly ModelSummary[]> {
    this.modelsGate()
    if (this.state.account === 'empty') return []
    return this.ownModelsLeft(this.state.lineup)
  }

  private proposalOf(modelId: string) {
    const spec = fixtureSpec(modelId)
    const p = this.world.proposals.get(modelId)
    return spec && p ? candidateOf(spec, p.at, p.withdrawnAt) : null
  }

  async getModel(modelId: string): Promise<ModelCard> {
    this.modelsGate()
    const spec = fixtureSpec(modelId)
    // As the backend: the owner reads their card; an admin reads another's once shared or proposed.
    if (!spec || (spec.owner !== 'viewer' && !this.isAdmin()) || (spec.owner === 'viewer' && this.state.account === 'empty')) throw new ModelLabError('not-found')
    if (this.modelGone({ testId: spec.test, thesisId: spec.thesis })) throw new ModelLabError('not-found')
    const card = cardOf(modelId, spec.owner === 'viewer' ? this.proposalOf(modelId) : othersCandidates().find((c) => c.modelId === modelId) ?? null)
    if (!card) throw new ModelLabError('not-found')
    const days = runDays(this.state.days, this.world.results.get(spec.test)?.variants.length ?? 1)
    const { guards, holdOut } = card.lines
    return {
      ...card,
      lines: {
        ...card.lines,
        ...(guards.value ? { guards: { value: keptPeriodDays(guards.value, days), source: guards.source, reason: null } } : {}),
        ...(holdOut.value ? { holdOut: { value: { ...holdOut.value, results: sealedDays(sealedPeriods(holdOut.value.results, this.state.periods), days) }, source: holdOut.source, reason: null } } : {}),
      },
    }
  }

  async proposeConsent(): Promise<ConsentText> {
    return CONSENT
  }

  private ownSpec(modelId: string) {
    const spec = fixtureSpec(modelId)
    if (!spec || spec.owner !== 'viewer' || this.state.account === 'empty' || this.modelGone({ testId: spec.test, thesisId: spec.thesis })) throw new ModelLabError('not-found')
    return spec
  }

  async proposeModel(modelId: string, consent: ProposeBody): Promise<ProposeOutcome> {
    const spec = this.ownSpec(modelId)
    // States → Run → fail also fails a proposal, to show its dialog.
    if (this.state.run === 'fail') throw new ModelLabError('upstream')
    const earlier = this.world.proposals.get(modelId)
    if (earlier?.withdrawnAt) return { outcome: 'refused', reason: 'proposal_withdrawn' }
    if (earlier) return { outcome: 'proposed', created: false, candidate: this.proposalOf(modelId)! }
    if (consent.consentTextVersion !== CONSENT.version || consent.consentTextSha256 !== CONSENT.sha256) return { outcome: 'refused', reason: 'consent_text_outdated' }
    if (spec.holdOut === 'none') return { outcome: 'refused', reason: 'holdout_not_kept' }
    if (spec.holdOut === 'sealed') return { outcome: 'refused', reason: 'holdout_not_opened' }
    this.world.proposals.set(modelId, { at: new Date(this.now()).toISOString(), withdrawnAt: null })
    return { outcome: 'proposed', created: true, candidate: this.proposalOf(modelId)! }
  }

  async withdrawModel(modelId: string): Promise<WithdrawOutcome> {
    this.ownSpec(modelId)
    if (this.state.run === 'fail') throw new ModelLabError('upstream')
    const p = this.world.proposals.get(modelId)
    if (!p) return { outcome: 'refused', reason: 'not_proposed' }
    const created = p.withdrawnAt === null
    if (created) p.withdrawnAt = new Date(this.now()).toISOString()
    return { outcome: 'withdrawn', created, candidate: this.proposalOf(modelId)! }
  }

  async adminShared(): Promise<readonly SharedThesis[]> {
    this.requireAdmin()
    if (this.state.review === 'closed') throw new ModelLabError('not-found')
    // An empty fixture account: nothing shared by anyone, no candidates.
    if (this.state.account === 'empty') return []
    const own = this.ownModelsLeft()
    const mine = this.world.specs.flatMap((spec): SharedThesis[] => {
      const at = this.world.shared.get(specId(spec.key))
      if (!at) return []
      const s = summaryOf(spec, at)
      const model = own.find((m) => m.thesisId === s.id && m.standing)?.id ?? null
      return [{
        thesisId: s.id, statement: s.statement, sharedBy: 'user_fixture_viewer', mine: true, sharedAt: at, modelId: model,
        returnAfterCosts: model ? s.returnAfterCosts : null, benchmarkReturn: model ? s.benchmarkReturn : null,
        unavailable: model ? {} : { modelId: 'nothing_kept', returnAfterCosts: 'nothing_kept', benchmarkReturn: 'nothing_kept' },
      }]
    })
    return [...mine, ...othersShared()]
  }

  private standingCandidates() {
    const own = [...this.world.proposals.keys()].map((id) => this.proposalOf(id)!).filter((c) => c.status === 'proposed')
    return [...own.sort((a, b) => b.putForwardAt.localeCompare(a.putForwardAt)), ...othersCandidates()]
  }

  async adminCandidates(): Promise<CandidateList> {
    this.requireAdmin()
    if (this.state.review === 'closed') throw new ModelLabError('not-found')
    if (this.state.account === 'empty') return { candidates: [], platform: { modelsKept: 0, candidates: 0 } }
    const candidates = this.standingCandidates()
    return { candidates, platform: { modelsKept: 7, candidates: candidates.length } }
  }

  async adminCandidate(candidateId: string): Promise<CandidateReview> {
    const { candidates, platform } = await this.adminCandidates()
    const candidate = candidates.find((c) => c.id === candidateId)
    const model = candidate ? cardOf(candidate.modelId, candidate) : null
    if (!candidate || !model) throw new ModelLabError('not-found')
    return { candidate, model, vsActive: { value: null, source: 'registry.deployment_heads', reason: 'no_active_model' }, platform }
  }

  /* ---------- Feature Lab unit: BE-40 "Used by" and the made-up statistics ---------- */

  async featureUse(feature: string | null): Promise<FeatureUse> {
    if (this.state.featureUse === 'absent') throw new ModelLabError('not-found')
    if (this.state.featureUse === 'fail') throw new ModelLabError('upstream')
    // The backend's `_lab_context`: 403 `internal_plan_required` below the internal plan.
    if (this.state.plan !== 'internal') throw new ModelLabError('forbidden')
    const models = this.state.account === 'empty' ? [] : this.ownModelsLeft()
    const raw = fixtureFeatureUse(models, feature, this.state.featureUse)
    // The backend source's path: camelized keys, then the same reader.
    return parseFeatureUse(camelizeKeys(raw))
  }

  async featureBoard(ask: LensAsk): Promise<FeatureBoard | null> {
    if (this.state.featureStats !== 'made-up') return null
    const caps = this.state.capabilities === 'absent' || this.state.capabilities === 'fail' ? null : await this.capabilities()
    if (!caps) return null
    const ids = caps.features.catalogue ? caps.features.catalogue.map((e) => e.id) : [...caps.features.baseColumns, ...caps.features.families.flatMap((f) => f.columns)]
    const sets = Object.fromEntries(caps.features.families.filter((f) => f.columns.length > 0).map((f) => [f.id, f.columns]))
    return madeUpFeatureStatistics(ids, sets, ask)
  }

  /** The engine's evidence (an artifact the engine wrote on a synthetic panel), through the backend source's reader. */
  async featureStatistics(target: EvidenceTarget): Promise<FeatureEvidence | null> {
    // The backend's `_lab_context`: 403 `internal_plan_required` below the internal plan.
    if (this.state.plan !== 'internal') throw new ModelLabError('forbidden')
    // The engine wrote the fixture for the raw return only: other targets are not served, as production today.
    if (this.state.featureStats !== 'made-up' || target !== 'forward_total_return') return null
    const evidence = parseEvidenceResponse({ artifact: structuredClone(FEATURE_EVIDENCE_SYNTHETIC), exposure: null }, target)
    if (!evidence) throw new ModelLabError('upstream')
    return evidence
  }

  /** The engine's label-free map (written on the same synthetic panel), through the backend source's reader. */
  async featureMap(): Promise<FeatureMap | null> {
    if (this.state.plan !== 'internal') throw new ModelLabError('forbidden')
    if (this.state.featureStats === 'none') return null
    const map = parseMapResponse({ artifact: structuredClone(FEATURE_MAP_SYNTHETIC), exposure: null })
    if (!map) throw new ModelLabError('upstream')
    return map
  }
}

/**
 * A set with its middle variant kept (finance-backend #155, `kept` on the results), and
 * with `partial` one other variant gone while the ledger still counts it, as a set with a
 * failed member reads once B2.3 publishes completed variants.
 */

/** The sealed pass's numbers: a year the variant never saw, weaker than its public figures. */
function sealedNumbers(results: TestResults, variantId: string): HoldOutResults | null {
  const v = results.variants.find((x) => x.id === variantId)
  if (!v) return null
  const r2 = (x: number) => Math.round(x * 100) / 100
  return {
    variantId,
    tradingDays: 251,
    metrics: workerFigures({
      net: v.netReturn === null ? null : r2(v.netReturn * 0.45),
      points: v.excessPoints === null ? null : Math.round(v.excessPoints * 0.4 * 10) / 10,
      sharpe: v.sharpe === null ? null : r2(v.sharpe * 0.55),
    }),
  }
}

function withKeep(results: TestResults, partial: boolean): TestResults {
  if (results.status !== 'completed' || results.variants.length < 3) return results
  const keep = results.variants[Math.floor(results.variants.length / 2)]
  const variants = partial ? results.variants.filter((_, i) => i !== 1) : results.variants
  const failedVariants = partial ? [{ variantId: results.variants[1].id, failureCode: 'backtest_failed', failureStage: 'backtest' }] : []
  return { ...results, variants, failedVariants, kept: results.kept ?? { variantId: keep.id, keptAt: '2026-12-03T21:00:00Z' } }
}

/**
 * The honest set results (finance-backend #173): the base `v001`, the picked-forward line
 * computed from the fixture's own equity lines (the best to date every 63 sessions), the
 * joint bar a little above the best Sharpe, and a probability that the best fails. The kept
 * variant is not the base, so it reads as picked after results (D6).
 */
function withHonestSet(results: TestResults): TestResults {
  if (results.status !== 'completed' || results.variants.length < 3) return results
  const variants = results.variants.filter((v) => v.series && v.series.length > 1)
  const base = variants.find((v) => v.id === 'v001') ?? variants[0]
  const n = base.series!.length
  const daily = (v: Variant) => v.series!.map((x, i) => (i === 0 ? x - 1 : x / v.series![i - 1] - 1))
  const returns = new Map(variants.map((v) => [v.id, daily(v)]))
  const step = 63
  const picks: { fromDate: string; variantId: string }[] = []
  const line: number[] = []
  let equity = 1
  let current = base.id
  const dates = base.dates ?? results.dates ?? []
  for (let i = 0; i < n; i++) {
    if (i > 0 && i % step === 0) {
      let best = current
      let bestLog = -Infinity
      for (const v of variants) {
        const r = returns.get(v.id)!
        let log = 0
        for (let k = 0; k < i; k++) log += Math.log(1 + r[k])
        if (log > bestLog + 1e-12) { bestLog = log; best = v.id }
      }
      if (best !== current) { current = best; picks.push({ fromDate: String(dates[i] ?? '').slice(0, 10), variantId: best }) }
    }
    equity *= 1 + returns.get(current)![i]
    line.push(Math.round(equity * 10000) / 10000)
  }
  const net = Math.round((equity - 1) * 1000) / 10
  const sharpes = results.variants.map((v) => v.sharpe).filter((x): x is number => x !== null)
  const best = results.variants.reduce((a, v) => ((v.sharpe ?? -Infinity) > (a.sharpe ?? -Infinity) ? v : a))
  const bestSharpe = Math.max(...sharpes)
  const kept = results.kept?.variantId ?? null
  const r2 = (x: number) => Math.round(x * 100) / 100
  const setResults: SetResults = {
    version: 1,
    baseVariantId: base.id,
    distinctResults: results.variants.length,
    keptVariantId: kept,
    keptPickedAfterResults: kept !== null && kept !== base.id,
    pickedForward: {
      method: 'expanding_window_best_net_return',
      firstStep: 'base_variant',
      switchingCosts: 'not_charged',
      stepDays: step,
      picks,
      switches: picks.length,
      series: line,
      netReturn: { point: net, interval90: [Math.round((net - 14.2) * 10) / 10, Math.round((net + 12.8) * 10) / 10] },
      sharpe: { point: r2(bestSharpe * 0.55), interval90: [r2(bestSharpe * 0.55 - 0.62), r2(bestSharpe * 0.55 + 0.58)] },
    },
    overfitProbability: { probability: 0.38, medianLogit: 0.31 },
    jointBar: { barSharpe: r2(bestSharpe + 0.12), bestVariantId: best.id, bestSharpe: r2(bestSharpe), clearsBar: false, pValue: 0.08 },
    unavailable: {},
  }
  // 27 variants from 3 models, 3 confidence levels and 3 costs: 3 trainings, 9 rule sets.
  const dims = results.dimensions
  const combos = (ids: readonly string[]) => dims.filter((d) => ids.includes(d.id)).reduce((a, d) => a * d.values.length, 1)
  const trainings = combos(['model', 'horizon', 'train', 'history', 'label', 'bench'])
  const ruleSets = trainings * combos(['conf', 'smooth', 'minhold', 'exitgap'])
  const stageCounts = { version: 1 as const, variants: results.variants.length, data: 1, features: 1, labels: 1, trainings, predictions: trainings, ruleSets, simulations: results.variants.length, evaluations: results.variants.length, distinctVariants: results.variants.length, duplicates: [] }
  const ledger = results.envelope?.ledger
  const counted = (c: TrialCounts | null | undefined) => (c ? { ...c, distinctServedResults: Math.max(0, c.completed - 2), unservedCompletedSlots: 0, countedTrials: Math.max(0, c.completed - 2) } : c ?? null)
  const envelope = results.envelope && ledger ? { ...results.envelope, ledger: { ...ledger, thesis: counted(ledger.thesis), family: counted(ledger.family) } } : results.envelope
  return { ...results, setResults, stageCounts, envelope }
}

/** The `guards` scenario: the run's guards as judged, one that does not hold, or the served sample (FV-41 board C2-guards-served). */
function withGuards(results: TestResults, mode: FixtureState['guards']): TestResults {
  if (mode === 'as-run' || results.status !== 'completed') return results
  const judged: Readonly<Partial<Record<GuardCheck['id'], Readonly<{ state: GuardCheck['state']; reason: string | null }>>>> = mode === 'one-fails'
    ? { period_used_vs_asked: { state: 'does_not_hold', reason: null } }
    : mode === 'not-run'
      ? { traded_after_signal: { state: 'not_evaluated', reason: 'signal_execution_timestamps_not_exported' }, costs_charged: { state: 'not_evaluated', reason: 'no_turnover' } }
      : { traded_after_signal: { state: 'not_evaluated', reason: 'signal_execution_timestamps_not_exported' }, costs_charged: { state: 'not_evaluated', reason: 'no_turnover' }, period_used_vs_asked: { state: 'does_not_hold', reason: null } }
  return {
    ...results,
    variants: results.variants.map((v) => (v.checks ? {
      ...v,
      checks: { ...v.checks, guards: v.checks.guards.map((g) => {
        const to = judged[g.id] ?? (mode === 'sample' || mode === 'not-run' ? { state: 'holds' as const, reason: null } : null)
        // A period judged in sessions that does not hold is short of some: its number says how many.
        const short = to?.state === 'does_not_hold' && g.scale === 'sessions' && g.value !== null ? 45 : 0
        return to ? { ...g, state: to.state, reason: to.reason, value: to.state === 'not_evaluated' ? null : g.value === null ? null : g.value - short } : g
      }) },
    } : v)),
  }
}

/**
 * ENG-828 with the search's feature open: the capabilities' `search.enabled` and the Model step's `search`
 * setting served available, as the backend serves them once the worker rebuilds the block.
 */
function withSearchOn(body: Record<string, unknown>): void {
  const search = body.search
  if (search && typeof search === 'object' && !Array.isArray(search)) body.search = { ...search, enabled: true }
  const sections = Array.isArray(body.sections) ? (body.sections as unknown[]) : []
  body.sections = sections.map((section) => {
    if (!section || typeof section !== 'object' || !Array.isArray((section as { settings?: unknown }).settings)) return section
    const s = section as { settings: unknown[] }
    return {
      ...s,
      settings: s.settings.map((setting) =>
        setting && typeof setting === 'object' && (setting as { id?: unknown }).id === 'search' ? { ...setting, availability: { reason: null, state: 'available' } } : setting
      ),
    }
  })
}

/**
 * ENG-828 with the search on: the thesis's runs searched 20 settings per window, so the ledger adds
 * (20 − 1) configurations per completed variant to `searchTrials` and to the counted trials.
 */
function withSearchTrials(results: TestResults): TestResults {
  const ledger = results.envelope?.ledger
  if (!results.envelope || !ledger) return results
  const searched = (c: TrialCounts | null) => {
    if (!c) return c
    const search = 19 * c.completed
    const distinct = c.distinctServedResults ?? c.completed
    const unserved = c.unservedCompletedSlots ?? 0
    return { ...c, distinctServedResults: distinct, unservedCompletedSlots: unserved, searchTrials: search, countedTrials: distinct + unserved + search }
  }
  const envelope = { ...results.envelope, ledger: { ...ledger, thesis: searched(ledger.thesis), family: searched(ledger.family) } }
  // The served chance line counts N with the search's trials (finance-backend `counted_trials`).
  const asCounted = (c: TrialCounts | null) => (c ? { ...c, completed: c.countedTrials ?? c.completed } : c)
  const chanceLine = results.chanceLine ? chanceLineOf(results, { ...envelope, ledger: { ...envelope.ledger, thesis: asCounted(envelope.ledger.thesis), family: asCounted(envelope.ledger.family) } }) : results.chanceLine
  return { ...results, envelope, chanceLine }
}
