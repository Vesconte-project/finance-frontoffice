import { ModelLabError } from './contract'
import { readJob, type Job } from './jobs'
import { MODEL_ID, type ModelKept } from './models'
import { reasonWord } from './results'

/*
 * Who can join a panel (BE-42, finance-backend `app/model_lab_panels.py`, `GET
 * /v1/model-lab/panels/who-can-join`, docs/model-lab-api.md «Painéis: quem pode entrar»).
 *
 * The viewer's own kept models, each with the three facts a panel needs to share (same job,
 * same stocks, same horizon), the groups of models that share all three, and, with a member 1
 * (`model_id`), one row per model saying which facts match it. An older backend answers
 * `availability.state = "not_yet"` with every list null, never an empty list; one without the
 * route answers 404, which reads the same way here. The backend owns the rule ("an unknown fact never matches"): this
 * reader never re-derives a match.
 *
 * `today` and `history` are typed null on the backend with a closed reason
 * (`daily_inference_not_available`, `test_calls_not_served`): the pages draw those places as
 * "Being built". A non-null value is a shape this reader does not know, so the read fails
 * (readers first: the reader ships before the backend widens the type).
 *
 * The response has no percent fields and no performance numbers. Read raw (snake_case) and
 * strict, like `theses.ts`: a shape that does not fit is `upstream`.
 */

type Json = Record<string, unknown>

function fail(): never {
  throw new ModelLabError('upstream')
}

const isRecord = (value: unknown): value is Json => !!value && typeof value === 'object' && !Array.isArray(value)
const isText = (value: unknown): value is string => typeof value === 'string' && value.length > 0
const isCount = (value: unknown): value is number => typeof value === 'number' && Number.isInteger(value) && value >= 0
const isMoment = (value: unknown): value is string => isText(value) && !Number.isNaN(Date.parse(value))
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/
const GROUP_ID = /^g-[0-9a-f]{16}$/

/** What a model's row can leave out, each with a reason (finance-backend `PanelJoinResponse`). The words are `reasonWord`'s. */
const JOIN_MISSING = ['job', 'stocks', 'horizon', 'today', 'history'] as const
type JoinMissing = (typeof JOIN_MISSING)[number]

export type JoinFact = 'job' | 'stocks' | 'horizon'
export const JOIN_RULE: readonly JoinFact[] = ['job', 'stocks', 'horizon']
export type FactMatch = 'same' | 'differs' | 'unknown'

export type JoinStocks = Readonly<{
  /** The sentence's universe kind (always `picks` today). Never labelled "My list" from this word (BE-42 N5). */
  universe: string | null
  /** The kept run's assets, as a sorted set. */
  assets: readonly string[]
}>

export type JoinModel = Readonly<{
  id: string
  thesisId: string
  testId: string
  variantId: string
  statement: string
  job: Job | null
  mine: boolean
  kept: ModelKept
  standing: boolean
  stocks: JoinStocks | null
  /** Trading days; null with its reason in `unavailable.horizon`. */
  horizonDays: number | null
  /** The group it shares all three facts with, or null when one fact is not known. */
  group: string | null
  /** Always null today (`daily_inference_not_available`). */
  today: null
  /** Always null today (`test_calls_not_served`). */
  history: null
  unavailable: Readonly<Partial<Record<JoinMissing, string>>>
}>

export type JoinGroup = Readonly<{ id: string; job: Job; stocks: JoinStocks; horizonDays: number; modelIds: readonly string[]; size: number }>

export type JoinRow = Readonly<{
  modelId: string
  anchor: boolean
  job: FactMatch
  stocks: FactMatch
  horizon: FactMatch
  joins: boolean
  refusedBy: readonly JoinFact[]
}>

export type JoinAnchor = Readonly<{ modelId: string; rows: readonly JoinRow[] }>

/** The read: served, or not served (an older backend: `not_yet`, or no route) with its reason. */
export type PanelJoin =
  | Readonly<{
      state: 'available'
      models: readonly JoinModel[]
      groups: readonly JoinGroup[]
      anchor: JoinAnchor | null
      /** False when the viewer has more than 200 models: the groups count only those listed. */
      complete: boolean
    }>
  | Readonly<{ state: 'not_yet'; reason: string | null }>

/** What the reader shows when the route is not there at all (an older backend answers 404). */
export const JOIN_NOT_SERVED: PanelJoin = { state: 'not_yet', reason: null }

function stocks(value: unknown): JoinStocks | null {
  if (value === null) return null
  if (!isRecord(value)) fail()
  if (!(value.universe === null || isText(value.universe))) fail()
  if (!Array.isArray(value.assets) || value.assets.length === 0 || !value.assets.every(isText)) fail()
  return { universe: value.universe as string | null, assets: value.assets as string[] }
}

function horizon(value: unknown): number | null {
  if (value === null) return null
  if (!isCount(value) || value < 1) fail()
  return value
}

function kept(value: unknown): ModelKept {
  if (!isRecord(value) || !isCount(value.keep_index) || !isText(value.kept_by) || !isMoment(value.kept_at)) fail()
  return { keepIndex: value.keep_index, keptBy: value.kept_by, keptAt: value.kept_at }
}

function model(value: unknown): JoinModel {
  if (!isRecord(value)) fail()
  const id = isText(value.id) ? MODEL_ID.exec(value.id) : null
  if (!id || value.test_id !== id[1] || value.variant_id !== id[2]) fail()
  if (!isText(value.thesis_id) || !UUID.test(value.thesis_id) || typeof value.statement !== 'string') fail()
  if (typeof value.mine !== 'boolean' || typeof value.standing !== 'boolean') fail()
  if (!(value.group === null || (isText(value.group) && GROUP_ID.test(value.group)))) fail()
  // Readers first: a value here is a shape this site does not know yet.
  if (value.today !== null || value.history !== null) fail()
  if (!isRecord(value.unavailable)) fail()
  const unavailable: Partial<Record<JoinMissing, string>> = {}
  for (const [key, why] of Object.entries(value.unavailable)) {
    if (!(JOIN_MISSING as readonly string[]).includes(key) || !isText(why)) fail()
    unavailable[key as JoinMissing] = why
  }
  const job = value.job === null ? null : readJob(value.job) ?? fail()
  const facts = { job, stocks: stocks(value.stocks), horizonDays: horizon(value.horizon_days) }
  // A missing fact always says why, and a model with one is in no group.
  if (facts.job === null && !unavailable.job) fail()
  if (facts.stocks === null && !unavailable.stocks) fail()
  if (facts.horizonDays === null && !unavailable.horizon) fail()
  if (value.group !== null && (facts.job === null || facts.stocks === null || facts.horizonDays === null)) fail()
  if (!unavailable.today || !unavailable.history) fail()
  return {
    id: value.id as string, thesisId: value.thesis_id, testId: id[1], variantId: id[2], statement: value.statement,
    mine: value.mine, kept: kept(value.kept), standing: value.standing, ...facts,
    group: value.group as string | null, today: null, history: null, unavailable,
  }
}

function group(value: unknown): JoinGroup {
  if (!isRecord(value) || !isText(value.id) || !GROUP_ID.test(value.id)) fail()
  const job = readJob(value.job) ?? fail()
  const s = stocks(value.stocks) ?? fail()
  const h = horizon(value.horizon_days) ?? fail()
  if (!Array.isArray(value.model_ids) || !value.model_ids.every((m) => isText(m) && MODEL_ID.test(m))) fail()
  if (!isCount(value.size) || value.size !== value.model_ids.length || value.size < 1) fail()
  return { id: value.id, job, stocks: s, horizonDays: h, modelIds: value.model_ids as string[], size: value.size }
}

const MATCHES: readonly FactMatch[] = ['same', 'differs', 'unknown']

function row(value: unknown): JoinRow {
  if (!isRecord(value) || !isText(value.model_id) || !MODEL_ID.test(value.model_id) || typeof value.anchor !== 'boolean' || typeof value.joins !== 'boolean') fail()
  const match = (v: unknown): FactMatch => ((MATCHES as readonly unknown[]).includes(v) ? (v as FactMatch) : fail())
  const facts = { job: match(value.job), stocks: match(value.stocks), horizon: match(value.horizon) }
  if (!Array.isArray(value.refused_by) || !value.refused_by.every((f) => (JOIN_RULE as readonly unknown[]).includes(f))) fail()
  const refusedBy = value.refused_by as JoinFact[]
  // The backend's own rule, checked, never re-derived: joins is all three same, refused_by the rest in rule order.
  const expected = JOIN_RULE.filter((f) => facts[f] !== 'same')
  if (value.joins !== (expected.length === 0) || refusedBy.join() !== expected.join()) fail()
  return { modelId: value.model_id, anchor: value.anchor, ...facts, joins: value.joins, refusedBy }
}

function anchor(value: unknown): JoinAnchor | null {
  if (value === null) return null
  if (!isRecord(value) || !isText(value.model_id) || !MODEL_ID.test(value.model_id) || !Array.isArray(value.rows)) fail()
  const rows = value.rows.map(row)
  // Member 1 is in its own rows exactly once. It does not always join itself: the backend counts an
  // unknown fact as never matching, not even its own, so member 1 with an unknown job, stocks or
  // horizon has `joins: false` on its own row (`row` already checks that against the rule).
  const self = rows.filter((r) => r.anchor)
  if (self.length !== 1 || self[0].modelId !== value.model_id) fail()
  return { modelId: value.model_id, rows }
}

/** `GET /panels/who-can-join` as the platform sends it. */
export function parsePanelJoin(body: unknown): PanelJoin {
  if (!isRecord(body) || body.version !== 1 || !isRecord(body.availability)) fail()
  if (!Array.isArray(body.rule) || body.rule.join() !== JOIN_RULE.join()) fail()
  const state = body.availability.state
  if (state === 'not_yet') {
    // Off: every list null, never an empty list read as "no model can join".
    if (body.models !== null || body.groups !== null || body.anchor !== null || body.complete !== null || body.counts !== null) fail()
    const why = body.availability.reason
    if (!(why === null || isText(why))) fail()
    return { state: 'not_yet', reason: why as string | null }
  }
  if (state !== 'available' || body.availability.reason !== null) fail()
  if (!Array.isArray(body.models) || !Array.isArray(body.groups) || typeof body.complete !== 'boolean') fail()
  const models = body.models.map(model)
  const groups = body.groups.map(group)
  const ids = new Set(models.map((m) => m.id))
  if (ids.size !== models.length) fail()
  for (const g of groups) if (!g.modelIds.every((id) => ids.has(id) && models.find((m) => m.id === id)?.group === g.id)) fail()
  const a = anchor(body.anchor)
  if (a && !a.rows.every((r) => ids.has(r.modelId))) fail()
  return { state: 'available', models, groups, anchor: a, complete: body.complete }
}

/* ---------- words ---------- */

/** "10 trading days", "1 trading day". */
export const horizonWords = (days: number): string => `${days} trading ${days === 1 ? 'day' : 'days'}`

/**
 * What makes a model refused, in the board's words: "Other stocks, 20 trading days", "Other
 * job, other stock", "Horizon not known (run removed)". From the row's served matches and the model's
 * own served facts only.
 */
export function refusalWords(row: JoinRow, model: JoinModel | undefined): string {
  const parts = row.refusedBy.map((fact) => {
    if (row[fact] === 'unknown') {
      // An unknown match is this model's fact or member 1's: say whose, never "not known (not known)".
      const own = fact === 'job' ? model?.job : fact === 'stocks' ? model?.stocks : model?.horizonDays
      if (model && own != null) return `member 1's ${fact} not known`
      return `${fact} not known (${reasonWord(model?.unavailable[fact]).toLowerCase()})`
    }
    if (fact === 'job') return 'other job'
    if (fact === 'stocks') return model?.stocks?.assets.length === 1 ? 'other stock' : 'other stocks'
    return model?.horizonDays ? horizonWords(model.horizonDays) : 'other horizon'
  })
  const text = parts.join(', ')
  return text.charAt(0).toUpperCase() + text.slice(1)
}
