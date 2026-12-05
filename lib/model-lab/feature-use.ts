import { ModelLabError } from './contract'
import { parseModels, type ModelSummary } from './models'

/*
 * "Used by" (finance-backend BE-40, ENG-353): `GET /v1/model-lab/features/used-by`, behind
 * `FEATURE_USE_ENABLED` (docs/model-lab-api.md, «Feature Lab: usado por»). One read over the
 * viewer's own kept models, never one request per model: per model, what its run's bundle
 * reported; per feature, which models use it, with their rank and share.
 *
 * Units, from the backend code (`app/model_lab_feature_use.py`): `share_percent` is a percent,
 * 0 to 100, of what that model reported (a model's shares add up to 100); `median` is the
 * engine's raw magnitude with no unit; `rank` is 1 for the largest, out of `of`.
 *
 * Read from the camelized body (`camelizeKeys`: keys only; feature names are values and keep
 * their spelling). Strict on what it reads, new fields ignored, a broken shape is `upstream`.
 * Off, the backend sends `availability: not_yet` and nulls, never empty lists: that is "not
 * served", never "no model uses it".
 *
 * Reusable: the Feature Lab reads it for the catalogue's Models column and the dossier's
 * "Used by"; the composer may read the same call through `source.featureUse(null)`.
 */

/** The closed reasons a model was not read (`ImportanceReason`), and why its shares are null (`ShareReason`). */
export const IMPORTANCE_REASONS = [
  'results_expired', 'bundle_v1', 'not_exported', 'export_invalid', 'no_importance', 'importance_sources_differ',
  'bundle_not_published', 'variant_failed', 'stored_results_invalid', 'storage_unavailable', 'not_read_in_list',
  'run_not_completed', 'results_temporarily_unavailable',
] as const
export const SHARE_REASONS = ['importance_all_zero', 'importance_negative'] as const

/** Each closed reason in the reader's words (1–3 words; `lib/missing-value.ts` style). An unknown word reads "Not read". */
const REASON_WORDS: Readonly<Record<string, string>> = {
  results_expired: 'Results expired',
  bundle_v1: 'Older run',
  not_exported: 'Not recorded',
  export_invalid: 'Not recorded',
  no_importance: 'Not recorded',
  importance_sources_differ: 'Not comparable',
  bundle_not_published: 'Not published',
  variant_failed: 'Run failed',
  stored_results_invalid: 'Failed checks',
  storage_unavailable: 'Not loaded',
  not_read_in_list: 'Not read',
  run_not_completed: 'Still running',
  results_temporarily_unavailable: 'Not loaded',
  importance_all_zero: 'No weights',
  importance_negative: 'Not comparable',
}
export const reasonWord = (reason: string | null | undefined): string => (reason ? REASON_WORDS[reason] ?? 'Not read' : 'Not read')

/** `PARAMS['model']` ids to their names, as the composer names them (`lib/model-lab/params.ts`). */
const MODEL_NAMES: Readonly<Record<string, string>> = {
  logit: 'Logistic regression',
  ridge: 'Ridge regression',
  knn: 'Nearest neighbours',
  svm: 'Support vector machine',
  forest: 'Random forest',
  gbm: 'Gradient boosting',
}
export const modelName = (id: string | null): string | null => (id === null ? null : MODEL_NAMES[id] ?? id)

export type UsingModel = ModelSummary & Readonly<{
  /** The model it trained (`gbm`, `logit`…); null when not recorded. */
  model: string | null
  /** What its bundle reported; null when it was not read (the reason is in `unavailable.importance`). */
  importance: Readonly<{ source: string; features: number; folds: number | null }> | null
  unavailable: Readonly<{ importance?: string; share?: string; model?: string }>
}>

export type FeatureUser = Readonly<{
  modelId: string
  rank: number
  of: number
  /** Percent, 0–100; null when the model's shares cannot be taken (`unavailable.share`). */
  sharePercent: number | null
  median: number
  foldsReported: number
}>

export type FeatureUseRow = Readonly<{ feature: string; usedBy: readonly FeatureUser[] }>

export type FeatureUse = Readonly<{
  /** `available` when served; otherwise the backend's state and its one line. */
  availability: Readonly<{ state: string; reason: string | null }>
  feature: string | null
  models: readonly UsingModel[] | null
  features: readonly FeatureUseRow[] | null
  counts: Readonly<{ models: number; read: number; unread: number }> | null
}>

type Json = Record<string, unknown>
const fail = (): never => {
  throw new ModelLabError('upstream')
}
const isRecord = (v: unknown): v is Json => !!v && typeof v === 'object' && !Array.isArray(v)
const isText = (v: unknown): v is string => typeof v === 'string' && v.length > 0
const isCount = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0
const textOrNull = (v: unknown): string | null => (v === null || v === undefined ? null : isText(v) ? v : fail())

function readUnavailable(v: unknown): UsingModel['unavailable'] {
  if (v === undefined || v === null) return {}
  if (!isRecord(v)) fail()
  const out: Record<string, string> = {}
  for (const [k, reason] of Object.entries(v as Json)) {
    if (k !== 'importance' && k !== 'share' && k !== 'model') continue
    if (!isText(reason)) fail()
    out[k] = reason as string
  }
  return out
}

function readModel(raw: unknown, summary: ModelSummary): UsingModel {
  if (!isRecord(raw)) fail()
  const r = raw as Json
  let importance: UsingModel['importance'] = null
  if (r.importance !== null && r.importance !== undefined) {
    const i = r.importance
    if (!isRecord(i) || !isText(i.source) || !isCount(i.features) || !(i.folds === null || i.folds === undefined || isCount(i.folds))) fail()
    const read = i as Json
    importance = { source: read.source as string, features: read.features as number, folds: (read.folds as number | null | undefined) ?? null }
  }
  return { ...summary, model: textOrNull(r.model), importance, unavailable: readUnavailable(r.unavailable) }
}

function readUser(raw: unknown): FeatureUser {
  if (!isRecord(raw)) fail()
  const u = raw as Json
  if (!isText(u.modelId) || !isCount(u.rank) || !isCount(u.of) || (u.rank as number) < 1 || (u.rank as number) > (u.of as number)) fail()
  const share = u.sharePercent
  if (!(share === null || (typeof share === 'number' && share >= 0 && share <= 100))) fail()
  if (typeof u.median !== 'number' || !Number.isFinite(u.median) || !isCount(u.foldsReported)) fail()
  return { modelId: u.modelId as string, rank: u.rank as number, of: u.of as number, sharePercent: share as number | null, median: u.median as number, foldsReported: u.foldsReported as number }
}

/** The camelized body of `GET /features/used-by`. */
export function parseFeatureUse(body: unknown): FeatureUse {
  if (!isRecord(body) || body.version !== 1 || !isRecord(body.availability) || !isText(body.availability.state)) fail()
  const b = body as Json
  const availability = { state: (b.availability as Json).state as string, reason: textOrNull((b.availability as Json).reason) }
  const feature = textOrNull(b.feature)
  if (availability.state !== 'available') {
    // Not served: nothing is listed, whatever else came.
    return { availability, feature, models: null, features: null, counts: null }
  }
  if (!Array.isArray(b.models) || !Array.isArray(b.features) || !isRecord(b.counts)) fail()
  const summaries = parseModels({ models: b.models })
  const models = (b.models as unknown[]).map((raw, i) => readModel(raw, summaries[i]))
  const ids = new Set(models.map((m) => m.id))
  const features = (b.features as unknown[]).map((raw): FeatureUseRow => {
    if (!isRecord(raw) || !isText(raw.feature) || !Array.isArray(raw.usedBy)) fail()
    const row = raw as Json
    const usedBy = (row.usedBy as unknown[]).map(readUser)
    // Every user is one of the listed models: a row naming another model is a broken payload.
    if (usedBy.some((u) => !ids.has(u.modelId))) fail()
    return { feature: row.feature as string, usedBy }
  })
  const c = b.counts as Json
  if (!isCount(c.models) || !isCount(c.read) || !isCount(c.unread) || (c.read as number) + (c.unread as number) !== c.models || c.models !== models.length) fail()
  return { availability, feature, models, features, counts: { models: c.models as number, read: c.read as number, unread: c.unread as number } }
}

/* ---------- what a page draws from it ---------- */

/** What a page reads: served, not served (flag off or an older platform's 404), locked to a plan (403), or failed. */
export type FeatureUseRead =
  | Readonly<{ kind: 'served'; use: FeatureUse }>
  | Readonly<{ kind: 'not-served' }>
  | Readonly<{ kind: 'locked'; reason: string }>
  | Readonly<{ kind: 'failed'; error: ModelLabError }>

/** finance-backend `LOCKED_PLAN_REASONS['internal']`: the route answers 403 `internal_plan_required` below it. */
export const USE_LOCKED_REASON = 'Shown on the internal research plan only.'

/** A read's outcome as a page state: never throws. */
export async function readFeatureUse(read: () => Promise<FeatureUse>): Promise<FeatureUseRead> {
  try {
    const use = await read()
    return use.availability.state === 'available' && use.models !== null ? { kind: 'served', use } : { kind: 'not-served' }
  } catch (error) {
    const e = error instanceof ModelLabError ? error : new ModelLabError('upstream')
    if (e.code === 'not-found') return { kind: 'not-served' }
    if (e.code === 'forbidden') return { kind: 'locked', reason: USE_LOCKED_REASON }
    return { kind: 'failed', error: e }
  }
}

/** How many of the viewer's models use a feature; `atLeast` when some models were not read (a lower bound). */
export function modelCount(use: FeatureUse, feature: string): Readonly<{ count: number; atLeast: boolean }> {
  const row = use.features?.find((f) => f.feature === feature)
  return { count: row?.usedBy.length ?? 0, atLeast: (use.counts?.unread ?? 0) > 0 }
}

export type UsedByLine = Readonly<{ user: FeatureUser; model: UsingModel }>

/** One feature's users, in served order (largest share first), each with its model. */
export function usedBy(use: FeatureUse, feature: string): readonly UsedByLine[] {
  const models = new Map((use.models ?? []).map((m) => [m.id, m]))
  return (use.features?.find((f) => f.feature === feature)?.usedBy ?? []).flatMap((user) => {
    const model = models.get(user.modelId)
    return model ? [{ user, model }] : []
  })
}

/** An ordinal for a rank ("1st", "4th"). */
export function ordinal(n: number): string {
  const tens = n % 100
  if (tens >= 11 && tens <= 13) return `${n}th`
  return `${n}${['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'}`
}
