import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { BackendSource } from '../lib/model-lab/backend-source'
import { handleModelLabRequest } from '../lib/model-lab/bff'
import { ModelLabError, type ThesisSummary } from '../lib/model-lab/contract'
import type { ModelSummary } from '../lib/model-lab/models'
import { modelRow, pointsText } from '../lib/model-lab/models-view'
import { JOIN_NOT_SERVED, parsePanelJoin, refusalWords, type PanelJoin } from '../lib/model-lab/panel-join'
import { COMPARISON_NOT_SERVED, RATINGS_NOT_SERVED } from '../lib/model-lab/ratings'
import { DAILY_NOT_SERVED, PREVIEW_NOT_SERVED } from '../lib/model-lab/daily'
import { percent } from '../lib/model-lab/runs-view'
import type { ModelLabSource } from '../lib/model-lab/source'
import { createPlatformClient } from '../lib/platform-client'

/*
 * BE-42 `GET /v1/model-lab/panels/who-can-join` read by the site. The three payloads in
 * tests/fixtures/be42/ are the bodies finance-backend served in the BE-42 proofs (`not_yet`, as
 * an older backend answers; served; served with member 1). A reader that accepts
 * a shape the site does not know (a served `today`, an unknown reason, a `joins` that disagrees
 * with the backend rule, an "off" body with lists) fails here.
 */

const payload = (name: string): Record<string, unknown> =>
  JSON.parse(fs.readFileSync(path.join(process.cwd(), 'tests/fixtures/be42', `who-can-join.${name}.json`), 'utf8'))

const upstream = (e: unknown) => e instanceof ModelLabError && e.code === 'upstream'
const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v))

test('an older backend: not_yet with the served reason, never an empty list', () => {
  const read = parsePanelJoin(payload('flag-off'))
  assert.equal(read.state, 'not_yet')
  assert.match((read as Extract<PanelJoin, { state: 'not_yet' }>).reason ?? '', /not served yet/)
})

test('served: every model, group and reason as served; today and history stay null', () => {
  const body = payload('flag-on')
  const read = parsePanelJoin(body)
  assert.equal(read.state, 'available')
  if (read.state !== 'available') return
  assert.equal(read.models.length, (body.models as unknown[]).length)
  assert.equal(read.groups.length, (body.groups as unknown[]).length)
  assert.equal(read.anchor, null)
  for (const m of read.models) {
    assert.equal(m.today, null)
    assert.equal(m.history, null)
    assert.equal(m.unavailable.today, 'daily_inference_not_available')
    assert.equal(m.unavailable.history, 'test_calls_not_served')
    // A model with an unknown fact is in no group (BE-42: an unknown fact never matches).
    if (m.horizonDays === null) assert.equal(m.group, null)
  }
  const purged = read.models.find((m) => m.horizonDays === null)
  assert.equal(purged?.unavailable.horizon, 'job_purged')
  for (const g of read.groups) assert.equal(g.size, g.modelIds.length)
})

test('served with member 1: the anchor rows keep the backend rule and its refusals', () => {
  const read = parsePanelJoin(payload('flag-on.anchor'))
  assert.equal(read.state, 'available')
  if (read.state !== 'available' || !read.anchor) return assert.fail('anchor expected')
  const self = read.anchor.rows.filter((r) => r.anchor)
  assert.equal(self.length, 1)
  assert.equal(self[0].modelId, read.anchor.modelId)
  const models = new Map(read.models.map((m) => [m.id, m]))
  const unknown = read.anchor.rows.find((r) => r.horizon === 'unknown')!
  assert.equal(unknown.joins, false)
  assert.deepEqual(unknown.refusedBy, ['horizon'])
  assert.equal(refusalWords(unknown, models.get(unknown.modelId)), 'Horizon not known (run removed)')
  const longer = read.anchor.rows.find((r) => r.horizon === 'differs')!
  assert.equal(refusalWords(longer, models.get(longer.modelId)), '20 trading days')
  const stocks = read.anchor.rows.find((r) => r.stocks === 'differs')!
  assert.equal(refusalWords(stocks, models.get(stocks.modelId)), 'Other stock')
})

test('served with member 1 whose own horizon is unknown: member 1 does not join itself, and the page still reads', () => {
  // Body produced by finance-backend's own panels code (an unknown fact never matches, not even itself,
  // test_an_unknown_fact_never_matches_not_even_another_unknown). Every row is refused by the horizon.
  const read = parsePanelJoin(payload('flag-on.unknown-anchor'))
  if (read.state !== 'available' || !read.anchor) return assert.fail('anchor expected')
  const self = read.anchor.rows.filter((r) => r.anchor)
  assert.equal(self.length, 1)
  assert.equal(self[0].modelId, read.anchor.modelId)
  assert.equal(self[0].joins, false)
  assert.deepEqual(self[0].refusedBy, ['horizon'])
  assert.equal(read.anchor.rows.filter((r) => r.joins).length, 0)
  // Refused for member 1's unknown horizon: the words blame member 1, never "not known (not known)".
  const models = new Map(read.models.map((m) => [m.id, m]))
  const v005 = read.anchor.rows.find((r) => r.modelId.endsWith('-v005'))!
  assert.deepEqual(v005.refusedBy, ['horizon'])
  assert.equal(refusalWords(v005, models.get(v005.modelId)), "Member 1's horizon not known")
  // A model whose own horizon is also missing still says its own reason.
  const v001 = read.anchor.rows.find((r) => r.modelId.endsWith('-v001'))!
  assert.match(refusalWords(v001, models.get(v001.modelId)), /^Job not known \(.+\), member 1's horizon not known$/)
})

test('a reason this site has no words for yet does not close the page: the fact is not known', () => {
  const body = clone(payload('flag-on.anchor')) as unknown as { models: { id: string; unavailable: Record<string, string> }[]; anchor: { rows: { model_id: string; horizon: string }[] } }
  const row = body.anchor.rows.find((r) => r.horizon === 'unknown')!
  body.models.find((m) => m.id === row.model_id)!.unavailable.horizon = 'a_new_reason'
  const read = parsePanelJoin(body)
  if (read.state !== 'available' || !read.anchor) return assert.fail('anchor expected')
  assert.equal(refusalWords(read.anchor.rows.find((r) => r.modelId === row.model_id)!, read.models.find((m) => m.id === row.model_id)), 'Horizon not known (not known)')
})

test('a shape the site does not know is refused, never read as no model', () => {
  const on = payload('flag-on.anchor')
  type Wire = {
    version: number; rule: string[]
    models: { today: unknown; history: unknown; unavailable: Record<string, string> }[]
    groups: { model_ids: string[] }[]
    anchor: { rows: { anchor: boolean; joins: boolean; refused_by: string[] }[] }
  }
  const mutate = (change: (b: Wire) => void) => {
    const body = clone(on) as unknown as Wire
    change(body)
    return () => parsePanelJoin(body)
  }
  assert.throws(mutate((b) => { b.models[0].today = { calls: [] } }), upstream, 'a served today')
  assert.throws(mutate((b) => { b.models[0].history = [] }), upstream, 'a served history')
  assert.throws(mutate((b) => { b.models[0].unavailable.today = '' }), upstream, 'an empty reason')
  assert.throws(mutate((b) => { b.models[0].unavailable.price = 'soon' }), upstream, 'a fact this page does not have')
  assert.throws(mutate((b) => { delete b.models[0].unavailable.horizon }), upstream, 'a null fact without its reason')
  assert.throws(mutate((b) => { b.anchor.rows[0].refused_by = [] }), upstream, 'refused_by disagreeing with the rule')
  assert.throws(mutate((b) => { b.anchor.rows[0].joins = true }), upstream, 'joins disagreeing with the rule')
  assert.throws(mutate((b) => { b.anchor.rows.forEach((r) => { r.anchor = false }) }), upstream, 'member 1 missing from its rows')
  assert.throws(mutate((b) => { b.rule = ['job', 'horizon', 'stocks'] }), upstream, 'another rule')
  assert.throws(mutate((b) => { b.version = 2 }), upstream, 'another version')
  assert.throws(mutate((b) => { b.groups[0].model_ids.pop() }), upstream, 'a group size that disagrees')
  const off = clone(payload('flag-off'))
  off.models = []
  assert.throws(() => parsePanelJoin(off), upstream, 'an off body with a list')
})

/* ---------- the production path: BackendSource over the platform client ---------- */

const ACCOUNT = '7c9e6679-7425-40de-944b-e07fc1f90ae7'

function backend(answer: (url: string) => Response) {
  const urls: string[] = []
  const fetcher = (async (input: string | URL | Request) => {
    const url = new URL(String(input))
    urls.push(url.pathname + url.search)
    return answer(url.pathname + url.search)
  }) as typeof fetch
  const request = createPlatformClient({ baseUrl: 'http://localhost', getToken: async () => 'token', fetcher })
  const session = { request, account: { id: ACCOUNT }, clerkUserId: 'user_x', userId: ACCOUNT }
  const Ctor = BackendSource as unknown as new (s: typeof session) => BackendSource
  return { src: new Ctor(session), urls }
}
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

test('BackendSource reads who-can-join through the reader, with member 1 as model_id', async () => {
  const anchored = payload('flag-on.anchor')
  const member = (anchored.anchor as { model_id: string }).model_id
  const { src, urls } = backend(() => json(anchored))
  const read = await src.panelJoin(member)
  assert.equal(read.state, 'available')
  assert.match(urls[0], /^\/v1\/model-lab\/panels\/who-can-join\?/)
  assert.match(urls[0], new RegExp(`model_id=${member}`))
})

test('BackendSource: not_yet from an older backend, and one without the route (404), read the same; 403 stays forbidden', async () => {
  assert.equal((await backend(() => json(payload('flag-off'))).src.panelJoin()).state, 'not_yet')
  assert.deepEqual(await backend(() => json({ detail: 'Not Found' }, 404)).src.panelJoin(), JOIN_NOT_SERVED)
  await assert.rejects(backend(() => json({ detail: 'internal_plan_required' }, 403)).src.panelJoin(), (e: unknown) => e instanceof ModelLabError && e.code === 'forbidden')
  // A malformed body is an upstream error, not "no model can join".
  await assert.rejects(backend(() => json({ version: 1 })).src.panelJoin(), upstream)
})

test('BackendSource: ratings beside models and daily calls are not served, so nothing is requested and nothing invented', async () => {
  // Every way out is counted: the platform client's fetcher, each session request (also one the
  // client refuses as not allowed, whose error a caller could swallow), and a direct global fetch.
  const { src: inner, urls } = backend(() => json({}))
  const requested: string[] = []
  const innerSession = (inner as unknown as { session: { request: (path: string, init?: unknown) => Promise<Response> } }).session
  const session = { ...innerSession, request: (path: string, init?: unknown) => { requested.push(path); return innerSession.request(path, init) } }
  const Ctor = BackendSource as unknown as new (s: typeof session) => BackendSource
  const src = new Ctor(session)
  const direct: string[] = []
  const realFetch = globalThis.fetch
  globalThis.fetch = (async (input: string | URL | Request) => { direct.push(String(input)); return json({}) }) as typeof fetch
  try {
    assert.deepEqual(await src.ratings(), RATINGS_NOT_SERVED)
    assert.deepEqual(await (src as ModelLabSource).ratingsComparison('m', 'longTerm', '10d'), COMPARISON_NOT_SERVED)
    // Daily calls, live slots, outcomes and member 1's preview: no route serves them either.
    assert.deepEqual(await src.modelDaily(), DAILY_NOT_SERVED)
    assert.deepEqual(await (src as ModelLabSource).panelPreview('m'), PREVIEW_NOT_SERVED)
  } finally {
    globalThis.fetch = realFetch
  }
  assert.deepEqual({ urls, requested, direct }, { urls: [], requested: [], direct: [] })
})

test('the BFF routes who-can-join before the panel id, passing model_id only when given', async () => {
  const asked: (string | null)[] = []
  const stub = { panelJoin: async (id: string | null = null) => { asked.push(id); return JOIN_NOT_SERVED }, getPanel: async () => assert.fail('panel id route') } as unknown as ModelLabSource
  const base = { method: 'GET' as const, body: undefined, idempotencyKey: null }
  const off = await handleModelLabRequest(stub, { ...base, parts: ['panels', 'who-can-join'] })
  assert.equal(off.status, 200)
  const member = 'eef9e426-3dc7-4ff6-8aeb-c3089affefb5-v002'
  await handleModelLabRequest(stub, { ...base, parts: ['panels', 'who-can-join'], query: new URLSearchParams({ model_id: member }) })
  assert.deepEqual(asked, [null, member])
  const bad = await handleModelLabRequest(stub, { ...base, parts: ['panels', 'who-can-join'], query: new URLSearchParams({ model_id: '../x' }) })
  assert.equal(bad.status, 404)
})

/* ---------- a model's own result, in served percent ---------- */

test('a model shows its thesis line only when that run is its own, in percent as served', () => {
  const model = { id: 'aaaa-v001', testId: 'aaaa', variantId: 'v001' } as unknown as ModelSummary
  const thesis = { testId: 'aaaa', returnAfterCosts: 9.1, benchmarkReturn: 8.2, excessPoints: 0.9, sparkline: null, sentence: { benchmark: 'market' }, assets: ['AAPL'], models: ['xgb'], horizons: [10] } as unknown as ThesisSummary
  const own = modelRow(model, thesis, undefined)
  assert.equal(own.result?.returnAfterCosts, 9.1)
  assert.equal(percent(own.result!.returnAfterCosts), '+9.1%')
  assert.equal(own.horizonDays, 10)
  const other = modelRow({ ...model, testId: 'bbbb' } as ModelSummary, thesis, undefined)
  assert.equal(other.result, null)
  assert.equal(other.kind, null)
  assert.equal(other.assets, null)
})

/* ---------- the headline "points ahead", from the backend's thesis line (BE-38) ---------- */

const THESIS = 'f4d8f08f-2d1a-461f-82c1-a60642b1a5ed'
const OWN_TEST = '0f3c1a2b-0000-4000-8000-000000000001'
/** A `/theses` line as finance-backend serves it (`summary_performance`, BE-38): percent and points, unscaled. */
const be38Line = (over: Record<string, unknown> = {}) => ({
  id: THESIS, statement: 'Recent winners beat SPY',
  sentence: { who: 'momentum', universe: 'picks', does: 'outperform', benchmark: 'market', condition: 'any', horizons: [10], gains: [5], losses: [3] },
  job: 'beat', assets: ['AAPL', 'MSFT'], status: 'tested', checks_holding: 0, checks_total: 0, tested_at: '2026-12-01T10:00:00+00:00',
  return_after_costs: 35.7, benchmark_return: 24.0, excess_points: 11.7, models: ['gbm'], horizons: [10],
  sparkline: { thesis: [1, 1.2, 1.357], benchmark: [1, 1.1, 1.24] },
  test_id: OWN_TEST, unavailable: { checks: 'not_built' }, shared_at: null, ...over,
})
const ownModel = { id: `${OWN_TEST}-v001`, thesisId: THESIS, testId: OWN_TEST, variantId: 'v001', statement: 'Recent winners beat SPY', mine: true, standing: true, job: 'beat', kept: { keepIndex: 1, keptBy: 'u', keptAt: '2026-12-01T10:00:00Z' } } as unknown as ModelSummary

test('the backend thesis line, through the real reader, prints the model’s own "+11.7 pts" and "+35.7% vs SPY +24.0%"', async () => {
  const { src, urls } = backend(() => json({ theses: [be38Line()] }))
  const [line] = await src.listTheses()
  assert.match(urls[0], /^\/v1\/model-lab\/theses\?/)
  const row = modelRow(ownModel, line, undefined)
  assert.ok(row.result)
  assert.equal(row.result.excessPoints, 11.7)
  assert.equal(pointsText(row.result.excessPoints!), '+11.7 pts')
  assert.equal(`${percent(row.result.returnAfterCosts)} vs ${row.result.benchmark} ${percent(row.result.benchmarkReturn!)}`, '+35.7% vs SPY +24.0%')
  assert.equal(row.kind, 'Gradient boosting')
  assert.equal(row.horizonDays, 10)
})

test('an older backend without the BE-38 fields: points not served (null), never 0', async () => {
  const old = be38Line()
  delete (old as Record<string, unknown>).excess_points
  delete (old as Record<string, unknown>).models
  delete (old as Record<string, unknown>).horizons
  const [line] = await backend(() => json({ theses: [old] })).src.listTheses()
  const row = modelRow(ownModel, line, undefined)
  assert.equal(row.result?.excessPoints ?? null, null)
  assert.equal(row.kind, null)
  assert.equal(row.horizonDays, null)
})
