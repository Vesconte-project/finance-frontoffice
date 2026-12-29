import 'server-only'
import { camelizeKeys, platformBody } from './case'
import { isHoldOutOpening, isNotScored, parseHoldOut, parseTestResults, parseVariantDetail, readHoldOutJobStatus } from './results'
import { parseComparison } from './compare'
import { withDetailJobs } from './jobs'
import { readRun } from './test-periods'
import { parseViewer } from './quota'
import { parseThesisSummary, parseThesisContext, parseTheses } from './theses'
import {
  HOLDOUT_REFUSALS,
  KEEP_REFUSALS,
  ModelLabError,
  errorFromResultsStatus,
  errorFromStatus,
  refusalReason,
  type AlertItem,
  type CompareRef,
  type RunComparison,
  type Draft,
  type HoldOut,
  type HoldOutCancel,
  type HoldOutOpening,
  type HoldOutOutcome,
  type HoldOutRefusalReason,
  type KeepOutcome,
  type KeepRecord,
  type NotScored,
  type Quote,
  type Run,
  type TestResults,
  type ThesisDetail,
  type ThesisEvidence,
  type ThesisSummary,
  type VariantDetail,
} from './contract'
import { PlatformError } from '../platform-client'
import { readRemovals } from '../removals'
import {
  parseCandidateReview,
  parseCandidates,
  parseConsent,
  parseModelCard,
  parseModels,
  parseProposal,
  parseShared,
  proposeRefusal,
  withdrawRefusal,
  type ProposeBody,
  type ProposeOutcome,
  type WithdrawOutcome,
} from './models'
import { parseSettings, type SettingsCatalogue } from './settings'
import { parseCapabilities, type Capabilities } from './capabilities'
import { parseRunIndex, type RunIndexPage } from './run-index'
import { parsePredictionSeries, type PredictionSeries } from './confidence'
import { runsQueryString, type RunsQuery, type UniverseRule } from './read-models'
import { parseUniverseResolution, type UniverseResolution } from './universes'
import type { PlatformSession } from '../platform-server'
import { labRemovals, type LabRemovals } from './removals'
import { choiceParams, parseRunView, viewRefusal, type RunViewAnswer, type RunViewChoice } from './run-view'
import { parseRunSettings, runSettingsRefusal, type RunSettingsOutcome } from './run-settings'
import { linkRefusal, parseOpenedLink, type LinkOutcome } from './draft-link'
import { parseFeatureUse, type FeatureUse } from './feature-use'
import type { FeatureBoard } from './feature-board'
import { featureEvidencePath, featureMapPath, parseEvidenceResponse, parseMapResponse, type EvidenceTarget, type FeatureEvidence, type FeatureMap } from './feature-stats'
import { JOIN_NOT_SERVED, parsePanelJoin, type PanelJoin } from './panel-join'
import { COMPARISON_NOT_SERVED, RATINGS_NOT_SERVED, type RatingsComparison, type RatingsRead } from './ratings'
import { DAILY_NOT_SERVED, PREVIEW_NOT_SERVED, type ModelDaily, type PanelPreview } from './daily'
import type { ModelLabSource } from './source'

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}

/**
 * The real source: the platform API under `/v1/model-lab`, scoped to the signed-in
 * account. The API is described in `docs/api/model-lab.md`. A route the backend
 * does not serve ends in `unavailable` or `not-found`, and the pages show that
 * state instead of inventing data.
 */
export class BackendSource implements ModelLabSource {
  private constructor(private readonly session: PlatformSession) {}

  static open(session: PlatformSession): BackendSource {
    return new BackendSource(session)
  }

  get reader(): string {
    return this.session.userId
  }

  private scoped(path: string): string {
    return `${path}${path.includes('?') ? '&' : '?'}account_id=${this.session.account.id}`
  }

  private async read<T>(path: string, failure: (error: unknown) => ModelLabError = toModelLabError): Promise<T> {
    try {
      const response = await this.session.request(this.scoped(path))
      return camelizeKeys<T>(await response.json())
    } catch (error) {
      throw failure(error)
    }
  }

  private async send<T>(path: string, body: unknown, idempotencyKey?: string): Promise<T> {
    try {
      // B4.8: a draft's `hyper` block keeps the catalogue's keys (`platformBody`).
      const payload = platformBody({ accountId: this.session.account.id, ...(isRecord(body) ? body : { value: body }) })
      const response = await this.session.request(path, { method: 'POST', body: payload, idempotencyKey })
      return camelizeKeys<T>(await response.json())
    } catch (error) {
      throw toModelLabError(error)
    }
  }

  private list<T>(value: unknown, key: string): readonly T[] {
    if (!isRecord(value) || !Array.isArray(value[key])) throw new ModelLabError('upstream')
    return value[key] as T[]
  }

  viewer = async () => parseViewer(await this.read<unknown>('/model-lab/viewer'))
  /**
   * Read raw: its ids are library names (`n_neighbors`, `C`) that `camelizeKeys` would change.
   * Any failure (an older backend answers 404) leaves the composer without the section.
   */
  async settings(): Promise<SettingsCatalogue | null> {
    try {
      const response = await this.session.request(this.scoped('/model-lab/settings'))
      return parseSettings(await response.json())
    } catch {
      return null
    }
  }
  /** Read raw: setting ids and option ids keep the platform's spelling (`capabilities.ts`). */
  async capabilities(): Promise<Capabilities> {
    try {
      const response = await this.session.request(this.scoped('/model-lab/capabilities'))
      return parseCapabilities(await response.json())
    } catch (error) {
      throw toModelLabError(error)
    }
  }
  /** Read raw: `counts.by_job` is keyed by job words (`run-index.ts`). */
  async listRuns(query: RunsQuery): Promise<RunIndexPage> {
    try {
      const response = await this.session.request(this.scoped(`/model-lab/runs?${runsQueryString(query)}`))
      return parseRunIndex(await response.json())
    } catch (error) {
      throw toModelLabError(error)
    }
  }
  /**
   * A 404 (an older backend without BE-5) is the honest "not open" answer, never a list invented
   * in its place. The body is the one the BFF checked, rebuilt. `draft`
   * (ENG-707) goes as the quote sends it, so the list is resolved for that test's period.
   */
  async resolveUniverse(rule: UniverseRule, tickers: readonly string[] | null = null, draft: Draft | null = null): Promise<UniverseResolution> {
    try {
      const body = {
        account_id: this.session.account.id,
        rule: { kind: rule.kind, ref: rule.ref, cap: rule.cap },
        ...(tickers ? { tickers: [...tickers] } : {}),
        ...(draft ? { draft: platformBody({ ...draft }) } : {}),
      }
      const response = await this.session.request('/model-lab/universes/resolve', { method: 'POST', body })
      return parseUniverseResolution(await response.json(), rule)
    } catch (error) {
      if (error instanceof PlatformError && error.status === 404) return { outcome: 'not_open', rule }
      throw toModelLabError(error)
    }
  }
  /** Read raw and strict (`theses.ts`): returns stay in percent, as served. */
  async listTheses(): Promise<readonly ThesisSummary[]> {
    try {
      const response = await this.session.request(this.scoped('/model-lab/theses'))
      return parseTheses(await response.json())
    } catch (error) {
      throw toModelLabError(error)
    }
  }
  /** The page's `summary` goes through the same strict reader as the list's lines. */
  async getThesis(id: string): Promise<ThesisDetail> {
    try {
      const response = await this.session.request(this.scoped(`/model-lab/theses/${id}`))
      const body: unknown = await response.json()
      if (!isRecord(body)) throw new ModelLabError('upstream')
      const detail = withDetailJobs(camelizeKeys<ThesisDetail>(body))
      // ENG-367: read raw (its `unavailable` keys and `tests[].numbers` as served); fail-open by part.
      return { ...detail, summary: parseThesisSummary(body.summary), context: parseThesisContext(body.context, body.tests) }
    } catch (error) {
      throw toModelLabError(error)
    }
  }
  getEvidence = (id: string) => this.read<ThesisEvidence>(`/model-lab/theses/${id}/evidence`)
  getTestResults = async (id: string): Promise<TestResults> => parseTestResults(await this.read(`/model-lab/tests/${id}/results`, toResultsError))
  getVariantDetail = async (id: string, variant: string): Promise<VariantDetail> =>
    parseVariantDetail(await this.read(`/model-lab/tests/${id}/variants/${encodeURIComponent(variant)}`, toResultsError))
  /** ENG-365. Read raw: the parser reads the served snake_case keys. */
  async predictionSeries(testId: string, variantId: string, symbol: string | null = null): Promise<PredictionSeries> {
    const query = symbol ? `?symbol=${encodeURIComponent(symbol)}` : ''
    try {
      const response = await this.session.request(this.scoped(`/model-lab/tests/${testId}/variants/${encodeURIComponent(variantId)}/predictions${query}`))
      return parsePredictionSeries(await response.json())
    } catch (error) {
      throw toResultsError(error)
    }
  }
  /** ENG-1724. Read raw, as above. */
  async runView(testId: string, variantId: string, choice: RunViewChoice): Promise<RunViewAnswer> {
    const query = choiceParams(choice).toString()
    try {
      const response = await this.session.request(this.scoped(`/model-lab/tests/${testId}/variants/${encodeURIComponent(variantId)}/view${query ? `?${query}` : ''}`))
      return { outcome: 'served', view: parseRunView(await response.json()) }
    } catch (error) {
      const refusal = error instanceof PlatformError ? viewRefusal(error.status, error.detail) : null
      if (refusal) return refusal
      throw toResultsError(error)
    }
  }
  compareRuns = async (a: CompareRef, b: CompareRef): Promise<RunComparison> => {
    const query = new URLSearchParams({ a: a.testId, b: b.testId })
    if (a.variantId) query.set('a_variant', a.variantId)
    if (b.variantId) query.set('b_variant', b.variantId)
    return parseComparison(await this.read(`/model-lab/compare?${query}`, toResultsError))
  }
  async shareThesis(thesisId: string): Promise<ThesisSummary> {
    try {
      const response = await this.session.request(`/model-lab/theses/${thesisId}/share`, { method: 'POST', body: { account_id: this.session.account.id } })
      return parseThesisSummary(await response.json())
    } catch (error) {
      throw toModelLabError(error)
    }
  }
  async keepVariant(testId: string, variantId: string): Promise<KeepOutcome> {
    try {
      const response = await this.session.request(`/model-lab/tests/${testId}/variants/${encodeURIComponent(variantId)}/keep`, { method: 'POST', body: { account_id: this.session.account.id } })
      const body = camelizeKeys<{ created?: unknown; keep?: unknown }>(await response.json())
      if (typeof body.created !== 'boolean' || !isRecord(body.keep) || typeof body.keep.variantId !== 'string') throw new ModelLabError('upstream')
      return { outcome: 'kept', created: body.created, keep: body.keep as unknown as KeepRecord }
    } catch (error) {
      const refusal = error instanceof PlatformError ? keepRefusal(error.detail) : null
      if (refusal) return refusal
      throw toModelLabError(error)
    }
  }

  async openHoldOut(testId: string, variantId: string, cost?: number): Promise<HoldOutOutcome> {
    try {
      // A backend that asks for no price refuses a field it does not know, null included (ENG-504).
      const body = { account_id: this.session.account.id, ...(cost === undefined ? {} : { cost }) }
      const response = await this.session.request(`/model-lab/tests/${testId}/variants/${encodeURIComponent(variantId)}/holdout/open`, { method: 'POST', body })
      const answer = camelizeKeys<{ created?: unknown; holdOut?: unknown }>(await response.json())
      if (typeof answer.created !== 'boolean') throw new ModelLabError('upstream')
      const holdOut = parseHoldOut(answer.holdOut)
      return { outcome: holdOut.status === 'opened' ? 'opened' : 'asked', created: answer.created, holdOut }
    } catch (error) {
      const refusal = error instanceof PlatformError ? holdOutRefusal(error.detail) : null
      if (refusal) return refusal
      throw toModelLabError(error)
    }
  }

  holdOut = async (testId: string): Promise<HoldOut> => parseHoldOut(await this.read(`/model-lab/tests/${testId}/holdout`))

  /** A hold-out is a job of the platform, cancelled as any other: the route is not under `/model-lab`. */
  async cancelHoldOut(jobId: string): Promise<HoldOutCancel> {
    try {
      const response = await this.session.request(this.scoped(`/research/jobs/${jobId}/cancel`), { method: 'POST' })
      const answer = camelizeKeys<{ status?: unknown; cancelRequested?: unknown }>(await response.json())
      const status = readHoldOutJobStatus(answer.status)
      if (!status || typeof answer.cancelRequested !== 'boolean') throw new ModelLabError('upstream')
      return { status, cancelRequested: answer.cancelRequested }
    } catch (error) {
      throw toModelLabError(error)
    }
  }

  /** The whole site's list, so it is not under `/model-lab` and names no account: it is the session's. */
  async removals(): Promise<LabRemovals> {
    let body: unknown
    try {
      body = await readRemovals((path) => this.session.request(path))
    } catch (error) {
      throw toModelLabError(error)
    }
    const read = labRemovals(body)
    if (!read) throw new ModelLabError('upstream')
    return read
  }

  /** BE-41: read raw, so the draft's `hyper` keys keep the catalogue's spelling (`run-settings.ts`). */
  async runSettings(testId: string): Promise<RunSettingsOutcome> {
    try {
      const response = await this.session.request(this.scoped(`/model-lab/tests/${testId}/draft`))
      return parseRunSettings(await response.json())
    } catch (error) {
      const refused = error instanceof PlatformError ? runSettingsRefusal(error.status, error.detail) : null
      if (refused) return refused
      throw toModelLabError(error)
    }
  }

  /** Read raw, as `runSettings`: the draft's `hyper` keys keep the catalogue's spelling (`draft-link.ts`). */
  async openLink(link: string): Promise<LinkOutcome> {
    try {
      const response = await this.session.request('/model-lab/drafts/open', { method: 'POST', body: { account_id: this.session.account.id, link } })
      return parseOpenedLink(await response.json())
    } catch (error) {
      const refused = error instanceof PlatformError ? linkRefusal(error.status, error.detail) : null
      if (refused) return refused
      throw toModelLabError(error)
    }
  }

  quote = (draft: Draft) => this.send<Quote>('/model-lab/quotes', draft)
  submitRun = async (draft: Draft, key: string) => readRun(await this.send<Run>('/model-lab/runs', draft, key))
  getRun = async (id: string) => readRun(await this.read<Run>(`/model-lab/runs/${id}`))
  cancelRun = async (id: string) => readRun(await this.send<Run>(`/model-lab/runs/${id}/cancel`, {}))

  /**
   * BE-42 (`GET /panels/who-can-join`). Read raw and strict (`panel-join.ts`). An older
   * backend without the route answers 404: read as not served yet, like a `not_yet` body. A 403
   * (`internal_plan_required`) and a 404 for a member 1 that is not the viewer's stay errors.
   */
  async panelJoin(modelId: string | null = null): Promise<PanelJoin> {
    const query = modelId ? `?model_id=${encodeURIComponent(modelId)}` : ''
    try {
      const response = await this.session.request(this.scoped(`/model-lab/panels/who-can-join${query}`))
      return parsePanelJoin(await response.json())
    } catch (error) {
      if (!modelId && error instanceof PlatformError && error.status === 404) return JOIN_NOT_SERVED
      throw toModelLabError(error)
    }
  }
  /** No route serves ratings beside models: nothing is requested and nothing is invented (`ratings.ts`). */
  ratings = async (): Promise<RatingsRead> => RATINGS_NOT_SERVED
  ratingsComparison = async (): Promise<RatingsComparison> => COMPARISON_NOT_SERVED
  /** No route serves daily calls, live slots or test calls (`daily_inference_not_available`, `test_calls_not_served`): nothing is requested. */
  modelDaily = async (): Promise<ModelDaily> => DAILY_NOT_SERVED
  panelPreview = async (): Promise<PanelPreview> => PREVIEW_NOT_SERVED

  async listAlerts() { return this.list<AlertItem>(await this.read('/model-lab/alerts'), 'alerts') }
  async markAlertsRead(ids: readonly string[] | 'all') { await this.send('/model-lab/alerts/read', { ids }) }

  listModels = async () => parseModels(await this.read('/model-lab/models'))
  getModel = async (modelId: string) => parseModelCard(await this.read(`/model-lab/models/${modelId}`))
  proposeConsent = async () => parseConsent(await this.read('/model-lab/consents/propose'))
  async proposeModel(modelId: string, consent: ProposeBody): Promise<ProposeOutcome> {
    try {
      const response = await this.session.request(`/model-lab/models/${modelId}/propose`, {
        method: 'POST',
        body: { account_id: this.session.account.id, consent_text_version: consent.consentTextVersion, consent_text_sha256: consent.consentTextSha256 },
      })
      return { outcome: 'proposed', ...parseProposal(camelizeKeys(await response.json())) }
    } catch (error) {
      const reason = error instanceof PlatformError ? proposeRefusal(error.detail) : null
      if (reason) return { outcome: 'refused', reason }
      throw toModelLabError(error)
    }
  }
  async withdrawModel(modelId: string): Promise<WithdrawOutcome> {
    try {
      const response = await this.session.request(`/model-lab/models/${modelId}/withdraw`, { method: 'POST', body: { account_id: this.session.account.id } })
      return { outcome: 'withdrawn', ...parseProposal(camelizeKeys(await response.json())) }
    } catch (error) {
      const reason = error instanceof PlatformError ? withdrawRefusal(error.detail) : null
      if (reason) return { outcome: 'refused', reason }
      throw toModelLabError(error)
    }
  }

  adminShared = async () => parseShared(await this.read('/model-lab/admin/shared'))
  adminCandidates = async () => parseCandidates(await this.read('/model-lab/admin/candidates'))
  adminCandidate = async (id: string) => parseCandidateReview(await this.read(`/model-lab/admin/candidates/${id}`))

  /** BE-40: one read for every feature (or `feature` alone); camelized keys, feature names untouched (values). */
  featureUse = async (feature: string | null): Promise<FeatureUse> =>
    parseFeatureUse(await this.read(`/model-lab/features/used-by${feature ? `?feature=${encodeURIComponent(feature)}` : ''}`))
  /** The round-3 boards' pictures have no route: nothing is requested, nothing is drawn but "Being built". */
  featureBoard = async (): Promise<FeatureBoard | null> => null
  /**
   * B1 (ENG-590): the engine's evidence artifact for one target, wrapped as `{artifact, exposure}`,
   * read raw and strict (`feature-stats.ts`): group ids and family names are keys of the artifact that
   * `camelizeKeys` would change. A 404 (closed for this account, or an older backend) is "not served",
   * never an error; a 403 (`internal_plan_required`) stays `forbidden`, the lock.
   */
  async featureStatistics(target: EvidenceTarget): Promise<FeatureEvidence | null> {
    return this.readEvidenceRoute(featureEvidencePath(target), (body) => parseEvidenceResponse(body, target))
  }
  /**
   * B1 (ENG-590): the same route without `target`, the engine's label-free map (stage A), wrapped as
   * `{artifact, exposure}` and read raw and strict (`feature-stats.ts`, `parseMapResponse`); 404 and 403 as above.
   */
  async featureMap(): Promise<FeatureMap | null> {
    return this.readEvidenceRoute(featureMapPath(), parseMapResponse)
  }
  private async readEvidenceRoute<T>(path: string, parse: (body: unknown) => T | null): Promise<T | null> {
    let body: unknown
    try {
      const response = await this.session.request(this.scoped(path))
      body = await response.json()
    } catch (error) {
      if (error instanceof PlatformError && error.status === 404) return null
      throw toModelLabError(error)
    }
    const read = parse(body)
    if (!read) throw new ModelLabError('upstream')
    return read
  }
}

/** A keep refused with one of its closed reasons (finance-backend `KeepRefusal`); anything else is not a refusal. */
export function keepRefusal(detail: unknown): KeepOutcome | null {
  const d = camelizeKeys<unknown>(detail)
  if (!isRecord(d) || !(KEEP_REFUSALS as readonly unknown[]).includes(d.reason)) return null
  // A role that only reads is refused before any guard is looked at: that answer carries none.
  if (!Array.isArray(d.guards) && d.reason !== 'read_only_role') return null
  const guards = (Array.isArray(d.guards) ? d.guards : []).filter((g): g is Record<string, unknown> => isRecord(g) && typeof g.id === 'string' && (g.state === 'does_not_hold' || g.state === 'not_evaluated'))
  return { outcome: 'refused', reason: d.reason as (typeof KEEP_REFUSALS)[number], guards: guards.map((g) => ({ id: g.id as string, state: g.state as 'does_not_hold' | 'not_evaluated', reason: typeof g.reason === 'string' ? g.reason : null })) }
}

/** A hold-out opening refused with one of its closed reasons (finance-backend `HoldoutRefusal`); anything else, or a `not_scored` that does not fit, is not a refusal. */
export function holdOutRefusal(detail: unknown): HoldOutOutcome | null {
  const d = camelizeKeys<unknown>(detail)
  if (!isRecord(d) || !(HOLDOUT_REFUSALS as readonly unknown[]).includes(d.reason)) return null
  if (d.notScored !== undefined && d.notScored !== null && !isNotScored(d.notScored)) return null
  return {
    outcome: 'refused',
    reason: d.reason as HoldOutRefusalReason,
    opened: isHoldOutOpening(d.opened) ? (d.opened as unknown as HoldOutOpening) : null,
    ...(d.notScored === undefined ? {} : { notScored: d.notScored as NotScored | null }),
    ...(typeof d.cost === 'number' && Number.isFinite(d.cost) && d.cost > 0 ? { cost: d.cost } : {}),
  }
}

function toResultsError(error: unknown): ModelLabError {
  return error instanceof PlatformError ? errorFromResultsStatus(error.status, error.retryAfter) : toModelLabError(error)
}

export function toModelLabError(error: unknown): ModelLabError {
  if (error instanceof ModelLabError) return error
  if (error instanceof PlatformError) return errorFromStatus(error.status, error.retryAfter, refusalReason(error.detail))
  return new ModelLabError('upstream')
}
