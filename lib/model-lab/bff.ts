import { ModelLabError, statusFromError, type Draft } from './contract'
import { hasServedValues, withoutOffSettings } from './composer-steps'
import type { ModelLabSource } from './source'
import { parseAlertsRead, parseDraft, parseNote, parsePanelDraft, parsePanelPatch, parseWatch, isUuid } from './validate'
import type { PipelineKind } from './contract'
import { isModelId, parseProposeBody } from './models'
import { parseRunsQuery, parseUniverseResolveBody } from './read-models'
import { isFeatureId } from './feature-lab'
import { parseRemovalBody } from './removals'
import { lastRunConfidence } from './confidence'
import { readJob } from './jobs'

export type BffMethod = 'GET' | 'POST' | 'PATCH'
/** `query` is read only by the run index, who-can-join (`model_id`), `features/used-by` and `confidence` (`job`); every other route ignores it. */
export type BffRequest = Readonly<{ method: BffMethod; parts: readonly string[]; body: unknown; idempotencyKey: string | null; query?: URLSearchParams | null }>
/** Every source serves the read models (N-decisions §10.3, FO-1): capabilities, run index, universe resolve. */
export type BffSource = ModelLabSource
export type BffResponse = Readonly<{ status: number; body: unknown; retryAfter: number | null }>

const IDEMPOTENCY_KEY = /^[A-Za-z0-9_.:-]{8,128}$/

function id(part: string | undefined): string {
  if (!part || !isUuid(part)) throw new ModelLabError('not-found')
  return part
}

function modelId(part: string | undefined): string {
  if (!part || !isModelId(part)) throw new ModelLabError('not-found')
  return part
}

function pipelineKind(part: string | undefined): PipelineKind {
  if (part === 'thesis' || part === 'reuse' || part === 'panel') return part
  throw new ModelLabError('not-found')
}

async function get(source: BffSource, p: readonly string[], query: URLSearchParams | null): Promise<unknown> {
  const [a, b, c] = p
  if (p.length === 1) {
    if (a === 'viewer') return source.viewer()
    if (a === 'capabilities') return source.capabilities()
    // The run index needs a job; the query is checked before the source is asked.
    if (a === 'runs') return source.listRuns(parseRunsQuery(query))
    // ENG-365: Composer6 "Rules on confidence", the reader's own last run of one job (`lib/model-lab/confidence.ts`).
    if (a === 'confidence') {
      const job = readJob(query?.get('job'))
      if (!job) throw new ModelLabError('invalid')
      return lastRunConfidence(source, job)
    }
    if (a === 'theses') return { theses: await source.listTheses() }
    if (a === 'panels') return { panels: await source.listPanels() }
    if (a === 'library') return { models: await source.libraryModels() }
    if (a === 'alerts') return { alerts: await source.listAlerts() }
  }
  if (a === 'theses' && p.length === 2) return source.getThesis(id(b))
  if (a === 'theses' && p.length === 3 && c === 'evidence') return source.getEvidence(id(b))
  if (a === 'tests' && p.length === 3 && c === 'results') return source.getTestResults(id(b))
  if (a === 'runs' && p.length === 2) return source.getRun(id(b))
  // BE-42: before the panel id branch, as on the backend (a panel id is a uuid; this is a word).
  if (a === 'panels' && b === 'who-can-join' && p.length === 2) {
    const member = query?.get('model_id')
    return source.panelJoin(member ? modelId(member) : null)
  }
  if (a === 'panels' && p.length === 2) return source.getPanel(id(b))
  if (a === 'panels' && p.length === 3) {
    if (c === 'today') return source.panelToday(id(b))
    if (c === 'evidence') return source.panelEvidence(id(b))
    if (c === 'alerts') return source.panelAlerts(id(b))
  }
  if (p.length === 1 && a === 'models') return { models: await source.listModels() }
  if (a === 'models' && p.length === 2) return source.getModel(modelId(b))
  if (a === 'consents' && b === 'propose' && p.length === 2) return source.proposeConsent()
  if (a === 'admin' && p.length === 2) {
    if (b === 'shared') return { models: await source.adminShared() }
    if (b === 'candidates') return source.adminCandidates()
  }
  if (a === 'admin' && b === 'candidates' && p.length === 3) return source.adminCandidate(id(c))
  if (a === 'admin' && b === 'pipeline' && p.length === 3) return source.adminPipeline(pipelineKind(c))
  // BE-40 "Used by", one read for every feature or one (`?feature=`), as the backend checks it.
  if (a === 'features' && b === 'used-by' && p.length === 2) {
    const feature = query?.get('feature') ?? null
    if (feature !== null && !isFeatureId(feature)) throw new ModelLabError('invalid')
    return source.featureUse(feature)
  }
  throw new ModelLabError('not-found')
}

/**
 * A draft with a served setting `params.ts` does not list goes without the ones that are off for its
 * choices (`composer-steps.ts` `withoutOffSettings`). The served catalogue decides; when it cannot be
 * read the draft goes as checked and the platform answers for it.
 */
async function applied(source: BffSource, draft: Draft): Promise<Draft> {
  if (!hasServedValues(draft)) return draft
  try {
    return withoutOffSettings(draft, await source.capabilities())
  } catch {
    return draft
  }
}

async function post(source: BffSource, p: readonly string[], body: unknown, key: string | null): Promise<unknown> {
  const [a, b, c] = p
  if (a === 'universes' && b === 'resolve' && p.length === 2) {
    const { rule, tickers, draft } = parseUniverseResolveBody(body, parseDraft)
    return source.resolveUniverse(rule, tickers, draft)
  }
  if (p.length === 1 && a === 'quotes') return source.quote(await applied(source, parseDraft(body)))
  if (p.length === 1 && a === 'runs') {
    if (!key || !IDEMPOTENCY_KEY.test(key)) throw new ModelLabError('invalid')
    return source.submitRun(await applied(source, parseDraft(body)), key)
  }
  if (a === 'runs' && p.length === 3 && c === 'cancel') return source.cancelRun(id(b))
  if (p.length === 1 && a === 'panels') return source.createPanel(parsePanelDraft(body))
  if (a === 'alerts' && b === 'read' && p.length === 2) {
    await source.markAlertsRead(parseAlertsRead(body))
    return { ok: true }
  }
  if (a === 'theses' && p.length === 3 && c === 'notes') return source.addNote(id(b), parseNote(body))
  if (a === 'theses' && p.length === 3 && c === 'share') return source.shareThesis(id(b))
  if (a === 'tests' && p.length === 5 && c === 'variants' && p[4] === 'keep') {
    if (!/^v[0-9]{3}$/.test(p[3] ?? '')) throw new ModelLabError('not-found')
    return source.keepVariant(id(b), p[3]!)
  }
  if (a === 'tests' && p.length === 6 && c === 'variants' && p[4] === 'holdout' && p[5] === 'open') {
    if (!/^v[0-9]{3}$/.test(p[3] ?? '')) throw new ModelLabError('not-found')
    return source.openHoldOut(id(b), p[3]!)
  }
  if (p.length === 1 && a === 'removals') return source.remove(parseRemovalBody(body))
  if (a === 'models' && p.length === 3 && c === 'propose') return source.proposeModel(modelId(b), parseProposeBody(body))
  if (a === 'models' && p.length === 3 && c === 'withdraw') return source.withdrawModel(modelId(b))
  throw new ModelLabError('not-found')
}

async function patch(source: ModelLabSource, p: readonly string[], body: unknown): Promise<unknown> {
  const [a, b, c] = p
  if (a === 'panels' && p.length === 2) return source.updatePanel(id(b), parsePanelPatch(body))
  if (a === 'theses' && p.length === 3 && c === 'watch') return source.updateWatch(id(b), parseWatch(body))
  throw new ModelLabError('not-found')
}

/** One entry point for every Model Lab request, whatever source is behind it. */
export async function handleModelLabRequest(source: BffSource, request: BffRequest): Promise<BffResponse> {
  try {
    const body =
      request.method === 'GET'
        ? await get(source, request.parts, request.query ?? null)
        : request.method === 'POST'
          ? await post(source, request.parts, request.body, request.idempotencyKey)
          : await patch(source, request.parts, request.body)
    return { status: request.method === 'POST' && request.parts[0] === 'runs' && request.parts.length === 1 ? 202 : 200, body, retryAfter: null }
  } catch (error) {
    const failure = error instanceof ModelLabError ? error : new ModelLabError('upstream')
    return { status: statusFromError(failure), body: { error: failure.code, message: failure.message }, retryAfter: failure.retryAfter }
  }
}
