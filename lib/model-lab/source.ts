import type { SettingsCatalogue } from './settings'
import type { RunSettingsOutcome } from './run-settings'
import type { LinkOutcome } from './draft-link'
import type {
  AlertItem,
  CompareRef,
  RunComparison,
  Draft,
  HoldOut,
  HoldOutCancel,
  HoldOutOutcome,
  KeepOutcome,
  Quote,
  Run,
  TestResults,
  ThesisDetail,
  ThesisEvidence,
  ThesisSummary,
  VariantDetail,
  Viewer,
} from './contract'
import type { LabReadModels } from './read-models'
import type { PredictionSeries } from './confidence'
import type { FeatureUse } from './feature-use'
import type { FeatureBoard, LensAsk } from './feature-board'
import type { EvidenceTarget, FeatureEvidence, FeatureMap } from './feature-stats'
import type { PanelJoin } from './panel-join'
import type { RatingKey, RatingsComparison, RatingsRead, RatingsWindow } from './ratings'
import type { ModelDaily, PanelPreview } from './daily'
import type { LabRemovals } from './removals'
import type { RunViewAnswer, RunViewChoice } from './run-view'
import type { CandidateList, CandidateReview, ConsentText, ModelCard, ModelSummary, ProposeBody, ProposeOutcome, SharedThesis, WithdrawOutcome } from './models'

/**
 * Everything the Model Lab pages and routes need. The platform API implements it
 * for real; the fixture source implements it with synthetic data for design review
 * and browser QA. Both throw `ModelLabError` for anything the reader should see.
 *
 * The redesign's read models (N-decisions §10.3, FO-1) come from `LabReadModels`:
 * `capabilities()`, `listRuns(query)` and `resolveUniverse(rule, tickers)`.
 */
export interface ModelLabSource extends LabReadModels {
  /** Who is reading: tells what one person kept in a browser tab from the next person's. Never shown. */
  readonly reader: string
  viewer(): Promise<Viewer>
  /** B4.8: the model settings catalogue, or null when the platform does not serve one this site can read. Never throws. */
  settings(): Promise<SettingsCatalogue | null>

  listTheses(): Promise<readonly ThesisSummary[]>
  getThesis(id: string): Promise<ThesisDetail>
  getEvidence(id: string): Promise<ThesisEvidence>
  getTestResults(testId: string): Promise<TestResults>
  /** BE-41 "Test again": a run's settings in the submit's keys; `not-found` when the run is not this viewer's, `refused` when it cannot be sent back unchanged. */
  runSettings(testId: string): Promise<RunSettingsOutcome>
  /** One variant's stored bundle in full: daily series, months, years, falls and the optional engine exports. */
  getVariantDetail(testId: string, variantId: string): Promise<VariantDetail>
  /** ENG-365: one stock's stored daily calls from a variant's predictions; without `symbol`, the stock with the most rows. */
  predictionSeries(testId: string, variantId: string, symbol?: string | null): Promise<PredictionSeries>
  /** ENG-1724: one variant worked out again in the money the address chooses, beside every comparison. A choice it does not take is an answer; free, stored nowhere. */
  runView(testId: string, variantId: string, choice: RunViewChoice): Promise<RunViewAnswer>
  /** Two of this account's runs: four comparability facts, the settings that differ, and A − B only when comparable. */
  compareRuns(a: CompareRef, b: CompareRef): Promise<RunComparison>
  /** Admins only, and only for their own thesis. */
  shareThesis(thesisId: string): Promise<ThesisSummary>
  /** Keep one variant as the thesis's standing (B2.6). A refusal is an answer with its closed reason, not an error. */
  keepVariant(testId: string, variantId: string): Promise<KeepOutcome>
  /**
   * Ask for the kept variant's hold-out (B3.1, ENG-504). `cost` is the price the person saw, sent only when the platform
   * asked for one: without it, stored numbers open at once. A refusal is an answer with its closed reason, not an error.
   */
  openHoldOut(testId: string, variantId: string, cost?: number): Promise<HoldOutOutcome>
  /** ENG-504: the run's hold-out alone, to follow one that waits or runs. */
  holdOut(testId: string): Promise<HoldOut>
  /** ENG-504: cancel a hold-out that waits or runs, by its job's id. Nothing is charged. */
  cancelHoldOut(jobId: string): Promise<HoldOutCancel>
  /** What was deleted and can come back, and what can be deleted now. The browser asks for both acts itself (`lib/removals.ts`). */
  removals(): Promise<LabRemovals>

  /** The test a prepared link describes, whole or refused with its reason. Stores nothing and runs nothing. */
  openLink(link: string): Promise<LinkOutcome>
  quote(draft: Draft): Promise<Quote>
  submitRun(draft: Draft, idempotencyKey: string): Promise<Run>
  getRun(runId: string): Promise<Run>
  cancelRun(runId: string): Promise<Run>

  /**
   * BE-42: which of the viewer's kept models can join a panel together, and with `modelId`
   * (member 1) which facts each one shares with it. Not served (an older backend's `not_yet`
   * or 404) reads as `{ state: 'not_yet' }`, never an empty list.
   */
  panelJoin(modelId?: string | null): Promise<PanelJoin>
  /** Our ratings and their weights (Models "Our ratings"). Not served: every part null. */
  ratings(): Promise<RatingsRead>
  /** One rating beside one model (RatingsVsModels). Not served: every part null. */
  ratingsComparison(modelId: string, rating: RatingKey, window: RatingsWindow): Promise<RatingsComparison>
  /** Each kept model's calls today, the live slots and gain-before-loss outcomes (Models). Not served: every part null (`daily.ts`). */
  modelDaily(): Promise<ModelDaily>
  /** Member 1's calls for the next day and its test-day shares (PanelToday). Not served: every part null. */
  panelPreview(modelId: string): Promise<PanelPreview>

  listAlerts(): Promise<readonly AlertItem[]>
  markAlertsRead(ids: readonly string[] | 'all'): Promise<void>

  /** The viewer's models (B5.1): every variant they kept, newest keep first. */
  listModels(): Promise<readonly ModelSummary[]>
  /** One model's card: every line with its source, or null with a closed reason. The owner, or an admin once shared or proposed. */
  getModel(modelId: string): Promise<ModelCard>
  /** The consent text an owner accepts when proposing a model, with its version and SHA-256. */
  proposeConsent(): Promise<ConsentText>
  /** The owner proposes their model to Vesconte, once, sending back the consent shown. A refusal is an answer with its closed reason. */
  proposeModel(modelId: string, consent: ProposeBody): Promise<ProposeOutcome>
  /** The owner withdraws a proposal before any decision; final. */
  withdrawModel(modelId: string): Promise<WithdrawOutcome>

  /** Admins only, read-only. Approval, deployments, analytics and monitoring live in the backoffice. */
  adminShared(): Promise<readonly SharedThesis[]>
  adminCandidates(): Promise<CandidateList>
  adminCandidate(candidateId: string): Promise<CandidateReview>

  /**
   * BE-40 "Used by": which of the viewer's kept models use each feature, in one read (all
   * features, or `feature` alone). Off, `availability` is `not_yet` with nulls; an older platform
   * answers `not-found`; below the internal plan, `forbidden` (`feature-use.ts`).
   */
  featureUse(feature: string | null): Promise<FeatureUse>
  /**
   * The round-3 boards' pictures (`feature-board.ts`). No platform route serves them: the
   * backend source answers null without a request; only fixtures fill them, with made-up values.
   */
  featureBoard(ask: LensAsk): Promise<FeatureBoard | null>
  /**
   * The engine's evidence artifact for one target (`feature-stats.ts`, `GET FEATURE_EVIDENCE_ROUTE?target=`):
   * null while the route is not served (404); below the internal plan, `forbidden`; an answer the
   * reader refuses, `upstream`.
   */
  featureStatistics(target: EvidenceTarget): Promise<FeatureEvidence | null>
  /**
   * The engine's label-free map (`feature-stats.ts`, `GET FEATURE_EVIDENCE_ROUTE` without a target): groups, "Same as",
   * units, data health and the trust line, no number computed from a return. Null while the route is not served
   * (404); below the internal plan, `forbidden`; an answer the reader refuses, `upstream`.
   */
  featureMap(): Promise<FeatureMap | null>
}
