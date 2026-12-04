import type { SettingsCatalogue } from './settings'
import type {
  AlertItem,
  CompareRef,
  RunComparison,
  Candidate,
  Draft,
  HoldOutOutcome,
  KeepOutcome,
  LibraryModel,
  Note,
  PanelAlerts,
  PanelDraft,
  PanelEvidence,
  PanelSummary,
  PanelToday,
  PipelineKind,
  PipelineView,
  Quote,
  Run,
  SharedModel,
  TestResults,
  ThesisDetail,
  ThesisEvidence,
  ThesisSummary,
  VariantDetail,
  Viewer,
  WatchSettings,
} from './contract'

export type PanelPatch = Readonly<{
  name?: string
  memberRunIds?: readonly string[]
  rule?: PanelSummary['rule']
  agreementNeeded?: number
  below?: PanelSummary['below']
  holdDays?: number
  quietDays?: number
  weeklyCap?: number
  alerts?: Partial<PanelSummary['alerts']>
  channels?: PanelSummary['channels']
}>

/**
 * Everything the Model Lab pages and routes need. The platform API implements it
 * for real; the fixture source implements it with synthetic data for design review
 * and browser QA. Both throw `ModelLabError` for anything the reader should see.
 */
export interface ModelLabSource {
  viewer(): Promise<Viewer>
  /** B4.8: the model settings catalogue, or null when the platform does not serve one this site can read. Never throws. */
  settings(): Promise<SettingsCatalogue | null>

  listTheses(): Promise<readonly ThesisSummary[]>
  getThesis(id: string): Promise<ThesisDetail>
  getEvidence(id: string): Promise<ThesisEvidence>
  getTestResults(testId: string): Promise<TestResults>
  /** One variant's stored bundle in full: daily series, months, years, falls and the optional engine exports. */
  getVariantDetail(testId: string, variantId: string): Promise<VariantDetail>
  /** Two of this account's runs: four comparability facts, the settings that differ, and A − B only when comparable. */
  compareRuns(a: CompareRef, b: CompareRef): Promise<RunComparison>
  addNote(thesisId: string, text: string): Promise<Note>
  updateWatch(thesisId: string, watch: WatchSettings): Promise<WatchSettings>
  /** Admins only, and only for their own thesis. */
  shareThesis(thesisId: string): Promise<ThesisSummary>
  /** Keep one variant as the thesis's standing (B2.6). A refusal is an answer with its closed reason, not an error. */
  keepVariant(testId: string, variantId: string): Promise<KeepOutcome>
  /** Open the kept variant's hold-out, once (B3.1). A refusal is an answer with its closed reason, not an error. */
  openHoldOut(testId: string, variantId: string): Promise<HoldOutOutcome>

  quote(draft: Draft): Promise<Quote>
  submitRun(draft: Draft, idempotencyKey: string): Promise<Run>
  getRun(runId: string): Promise<Run>
  cancelRun(runId: string): Promise<Run>

  listPanels(): Promise<readonly PanelSummary[]>
  getPanel(id: string): Promise<PanelSummary>
  createPanel(draft: PanelDraft): Promise<PanelSummary>
  updatePanel(id: string, patch: PanelPatch): Promise<PanelSummary>
  panelToday(id: string): Promise<PanelToday>
  panelEvidence(id: string): Promise<PanelEvidence>
  panelAlerts(id: string): Promise<PanelAlerts>
  libraryModels(): Promise<readonly LibraryModel[]>

  listAlerts(): Promise<readonly AlertItem[]>
  markAlertsRead(ids: readonly string[] | 'all'): Promise<void>

  /** Admins only. Approval, deployments, analytics and monitoring live in the backoffice. */
  adminShared(): Promise<readonly SharedModel[]>
  adminCandidates(): Promise<readonly Candidate[]>
  /** The thesis must be the admin's own or shared by another admin. */
  selectCandidate(thesisId: string): Promise<Candidate>
  adminPipeline(kind: PipelineKind): Promise<PipelineView>
}
