import { ModelLabError, statusFromError } from './contract'
import type { ModelLabSource } from './source'
import { parseAlertsRead, parseDraft, parseLink, isUuid } from './validate'
import { isModelId, parseProposeBody } from './models'
import { parseRunsQuery, parseUniverseResolveBody } from './read-models'
import { isFeatureId } from './feature-lab'
import { lastRunConfidence } from './confidence'
import { readJob } from './jobs'

export type BffMethod = 'GET' | 'POST'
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

/** The price the person saw, or none: only a hold-out that is paid for has one. */
function askedCost(body: unknown): number | undefined {
  const cost = body && typeof body === 'object' ? (body as { cost?: unknown }).cost : undefined
  if (cost === undefined) return undefined
  if (typeof cost !== 'number' || !Number.isFinite(cost) || cost <= 0) throw new ModelLabError('invalid')
  return cost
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
    if (a === 'alerts') return { alerts: await source.listAlerts() }
  }
  if (a === 'theses' && p.length === 2) return source.getThesis(id(b))
  if (a === 'theses' && p.length === 3 && c === 'evidence') return source.getEvidence(id(b))
  if (a === 'tests' && p.length === 3 && c === 'results') return source.getTestResults(id(b))
  // ENG-504: the hold-out alone, read while it waits or runs.
  if (a === 'tests' && p.length === 3 && c === 'holdout') return source.holdOut(id(b))
  if (a === 'runs' && p.length === 2) return source.getRun(id(b))
  // BE-42: which kept models can join a panel together.
  if (a === 'panels' && b === 'who-can-join' && p.length === 2) {
    const member = query?.get('model_id')
    return source.panelJoin(member ? modelId(member) : null)
  }
  if (p.length === 1 && a === 'models') return { models: await source.listModels() }
  if (a === 'models' && p.length === 2) return source.getModel(modelId(b))
  if (a === 'consents' && b === 'propose' && p.length === 2) return source.proposeConsent()
  if (a === 'admin' && p.length === 2) {
    if (b === 'shared') return { models: await source.adminShared() }
    if (b === 'candidates') return source.adminCandidates()
  }
  if (a === 'admin' && b === 'candidates' && p.length === 3) return source.adminCandidate(id(c))
  // BE-40 "Used by", one read for every feature or one (`?feature=`), as the backend checks it.
  if (a === 'features' && b === 'used-by' && p.length === 2) {
    const feature = query?.get('feature') ?? null
    if (feature !== null && !isFeatureId(feature)) throw new ModelLabError('invalid')
    return source.featureUse(feature)
  }
  throw new ModelLabError('not-found')
}

async function post(source: BffSource, p: readonly string[], body: unknown, key: string | null): Promise<unknown> {
  const [a, b, c] = p
  if (a === 'universes' && b === 'resolve' && p.length === 2) {
    const { rule, tickers, draft } = parseUniverseResolveBody(body, parseDraft)
    return source.resolveUniverse(rule, tickers, draft)
  }
  if (a === 'drafts' && b === 'open' && p.length === 2) return source.openLink(parseLink(body))
  if (p.length === 1 && a === 'quotes') return source.quote(parseDraft(body))
  if (p.length === 1 && a === 'runs') {
    if (!key || !IDEMPOTENCY_KEY.test(key)) throw new ModelLabError('invalid')
    return source.submitRun(parseDraft(body), key)
  }
  if (a === 'runs' && p.length === 3 && c === 'cancel') return source.cancelRun(id(b))
  if (a === 'alerts' && b === 'read' && p.length === 2) {
    await source.markAlertsRead(parseAlertsRead(body))
    return { ok: true }
  }
  if (a === 'theses' && p.length === 3 && c === 'share') return source.shareThesis(id(b))
  if (a === 'tests' && p.length === 5 && c === 'variants' && p[4] === 'keep') {
    if (!/^v[0-9]{3}$/.test(p[3] ?? '')) throw new ModelLabError('not-found')
    return source.keepVariant(id(b), p[3]!)
  }
  if (a === 'tests' && p.length === 6 && c === 'variants' && p[4] === 'holdout' && p[5] === 'open') {
    if (!/^v[0-9]{3}$/.test(p[3] ?? '')) throw new ModelLabError('not-found')
    return source.openHoldOut(id(b), p[3]!, askedCost(body))
  }
  if (a === 'holdouts' && p.length === 3 && c === 'cancel') return source.cancelHoldOut(id(b))
  if (a === 'models' && p.length === 3 && c === 'propose') return source.proposeModel(modelId(b), parseProposeBody(body))
  if (a === 'models' && p.length === 3 && c === 'withdraw') return source.withdrawModel(modelId(b))
  throw new ModelLabError('not-found')
}

/** One entry point for every Model Lab request, whatever source is behind it. */
export async function handleModelLabRequest(source: BffSource, request: BffRequest): Promise<BffResponse> {
  try {
    const body =
      request.method === 'GET'
        ? await get(source, request.parts, request.query ?? null)
        : await post(source, request.parts, request.body, request.idempotencyKey)
    return { status: request.method === 'POST' && request.parts[0] === 'runs' && request.parts.length === 1 ? 202 : 200, body, retryAfter: null }
  } catch (error) {
    const failure = error instanceof ModelLabError ? error : new ModelLabError('upstream')
    return { status: statusFromError(failure), body: { error: failure.code, message: failure.message, ...(failure.reason ? { reason: failure.reason } : {}) }, retryAfter: failure.retryAfter }
  }
}
