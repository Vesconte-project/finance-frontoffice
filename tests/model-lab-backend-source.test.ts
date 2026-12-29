import assert from 'node:assert/strict'
import test from 'node:test'
import { BackendSource } from '../lib/model-lab/backend-source'
import { ModelLabError, type Draft } from '../lib/model-lab/contract'
import { defaultValues } from '../lib/model-lab/params'
import { DEFAULT_SENTENCE } from '../lib/model-lab/thesis-sentence'
import { percent } from '../lib/model-lab/runs-view'
import { allowanceMeter, allowanceWords, runsOpenWithPro } from '../lib/model-lab/composer-view'
import { createPlatformClient } from '../lib/platform-client'

/*
 * The production path a thesis line takes into the site: `BackendSource` over the real
 * platform client, with only `fetch` stubbed. The payloads are shaped as finance-backend
 * serves them (`app/model_lab_api.py` `_summary`, `summary_performance`): snake_case keys,
 * returns in PERCENT (51.125 is +51.1%). A reader that rescales, skips validation or is not
 * called at all fails here (review PR #213, B1).
 */

const ACCOUNT = '7c9e6679-7425-40de-944b-e07fc1f90ae7'
const THESIS = 'f4d8f08f-2d1a-461f-82c1-a60642b1a5ed'
const TEST = '0f3c1a2b-0000-4000-8000-000000000001'

const line = (over: Record<string, unknown> = {}) => ({
  id: THESIS, statement: 'Recent winners outperform the market over two weeks',
  sentence: { who: 'momentum', universe: 'picks', does: 'outperform', benchmark: 'market', condition: 'any', horizons: [10], gains: [5], losses: [3] },
  job: 'beat', assets: ['AAPL', 'MSFT'], status: 'tested', checks_holding: 0, checks_total: 0, tested_at: '2026-12-01T10:00:00+00:00',
  return_after_costs: 51.125, benchmark_return: 39.367, sparkline: { thesis: [1, 1.2, 1.51125], benchmark: [1, 1.1, 1.39367] },
  // BE-38 (finance-backend 419741c, docs/model-lab-api.md "Linha de uma tese"): points ahead after
  // costs, the 90% range (Pro and up; Free gets null with the plan's reason), the model and horizon.
  excess_points: 11.758, excess_points_interval_90: null, models: ['logit'], horizons: [10],
  test_id: TEST, unavailable: { checks: 'not_built', excess_points_interval_90: 'internal_plan_required' }, shared_at: null, ...over,
})

type Call = { url: string; method: string; body: unknown }

/** A `BackendSource` whose platform client answers `routes[path]` (path without the query). */
function source(routes: Record<string, unknown>) {
  const calls: Call[] = []
  const fetcher = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = new URL(String(input))
    calls.push({ url: url.pathname + url.search, method: init?.method ?? 'GET', body: init?.body === undefined ? undefined : JSON.parse(String(init.body)) })
    const key = `${init?.method ?? 'GET'} ${url.pathname}`
    if (!(key in routes)) return new Response('{}', { status: 404 })
    return new Response(JSON.stringify(routes[key]), { status: 200, headers: { 'Content-Type': 'application/json' } })
  }) as typeof fetch
  const request = createPlatformClient({ baseUrl: 'http://localhost', getToken: async () => 'token', fetcher })
  const session = { request, account: { id: ACCOUNT }, clerkUserId: 'user_x', userId: ACCOUNT }
  // The constructor is private: `open()` builds the session from Clerk, which a unit test has no part of.
  const Ctor = BackendSource as unknown as new (s: typeof session) => BackendSource
  return { src: new Ctor(session), calls }
}

const upstream = (e: unknown) => e instanceof ModelLabError && e.code === 'upstream'

test('GET /theses: the line keeps the served percent, 51.125 is 51.125 and prints +51.1%', async () => {
  const { src, calls } = source({ 'GET /v1/model-lab/theses': { theses: [line()] } })
  const [t] = await src.listTheses()
  assert.equal(t.returnAfterCosts, 51.125)
  assert.equal(t.benchmarkReturn, 39.367)
  assert.equal(percent(t.returnAfterCosts!), '+51.1%')
  assert.equal(t.testId, TEST)
  assert.equal(t.checksHolding, 0)
  assert.deepEqual(t.unavailable, { checks: 'not_built', excessPointsInterval90: 'internal_plan_required', benchmark: 'not_served', benchmarksMixed: 'not_served' })
  // BE-38 points ahead after costs are points, never scaled; the Free range stays null with its reason.
  assert.equal(t.excessPoints, 11.758)
  assert.equal(t.excessPointsInterval90, null)
  assert.deepEqual(t.models, ['logit'])
  assert.deepEqual(t.horizons, [10])
  assert.equal(calls[0].url, `/v1/model-lab/theses?account_id=${ACCOUNT}`)
})

test('GET /theses: a malformed line fails the read as upstream, never drawn', async () => {
  for (const bad of [line({ return_after_costs: '51.125' }), line({ return_after_costs: null }), line({ status: 'live' }), line({ checks_holding: undefined })]) {
    const { src } = source({ 'GET /v1/model-lab/theses': { theses: [bad] } })
    await assert.rejects(src.listTheses(), upstream)
  }
  const { src } = source({ 'GET /v1/model-lab/theses': { items: [] } })
  await assert.rejects(src.listTheses(), upstream)
})

test('GET /theses/{id}: the page summary goes through the same reader', async () => {
  const detail = { summary: line(), notes: [], versions: [], tests: [{ id: TEST, kind: 'single', job: 'beat', at: '2026-12-01T10:00:00+00:00', variants: 1, failure_code: null, cost: 1, status: 'completed', numbers: { return_after_costs: 51.125, benchmark_return: 39.367, worst_fall: -12.5, unavailable: {} } }], lineage: null, standing: null }
  const { src, calls } = source({ [`GET /v1/model-lab/theses/${THESIS}`]: detail })
  const page = await src.getThesis(THESIS)
  assert.equal(page.summary.returnAfterCosts, 51.125)
  assert.equal(page.summary.testId, TEST)
  assert.equal(page.tests[0].id, TEST)
  assert.equal(calls[0].url, `/v1/model-lab/theses/${THESIS}?account_id=${ACCOUNT}`)
  const broken = source({ [`GET /v1/model-lab/theses/${THESIS}`]: { ...detail, summary: line({ benchmark_return: 'x' }) } })
  await assert.rejects(broken.src.getThesis(THESIS), upstream)
})

test('POST /theses/{id}/share: the body carries account_id and the answer is read as a line', async () => {
  const { src, calls } = source({ [`POST /v1/model-lab/theses/${THESIS}/share`]: line({ shared_at: '2026-12-05T09:00:00+00:00' }) })
  const t = await src.shareThesis(THESIS)
  assert.equal(t.returnAfterCosts, 51.125)
  assert.equal(t.sharedAt, '2026-12-05T09:00:00+00:00')
  assert.deepEqual(calls, [{ url: `/v1/model-lab/theses/${THESIS}/share`, method: 'POST', body: { account_id: ACCOUNT } }])
  const broken = source({ [`POST /v1/model-lab/theses/${THESIS}/share`]: line({ sparkline: null }) })
  await assert.rejects(broken.src.shareThesis(THESIS), upstream)
})

/* GET /viewer: the balance's state is the backend's word (`app/model_lab_api.py` `_quota`), in snake_case as served. */
const UNIT = { one: 'coin', many: 'coins' }
const viewerBody = (quota: Record<string, unknown>) => ({ role: 'investor', plan: 'pro', quota: { kind: 'credits', unit: UNIT, ...quota }, unread_alerts: 0 })
const readQuota = async (quota: Record<string, unknown>) => (await source({ 'GET /v1/model-lab/viewer': viewerBody(quota) }).src.viewer()).quota

test('GET /viewer: an available balance keeps its numbers, status and null reason', async () => {
  const quota = await readQuota({ remaining: 74.9, limit: 100, period_ends_at: '2026-12-31T00:00:00+00:00', status: 'available', reason: null })
  assert.deepEqual(quota, { kind: 'credits', unit: UNIT, remaining: 74.9, limit: 100, periodEndsAt: '2026-12-31T00:00:00+00:00', status: 'available', reason: null })
  assert.equal(allowanceWords(quota), null)
})

test('GET /viewer: an exhausted balance is read as exhausted, with the served numbers', async () => {
  const quota = await readQuota({ remaining: 0, limit: 100, period_ends_at: '2026-12-31T00:00:00+00:00', status: 'exhausted', reason: null })
  assert.equal(quota.status, 'exhausted')
  assert.equal(quota.remaining, 0)
  assert.equal(quota.reason, null)
  assert.deepEqual(allowanceWords(quota), { state: 'exhausted', text: 'Used up' })
})

test('GET /viewer: an unavailable balance keeps null numbers and its reason, and is never worded as used up', async () => {
  const none = { remaining: null, limit: null, period_ends_at: null, status: 'unavailable' }
  const policy = await readQuota({ ...none, reason: 'usage_policy_unavailable' })
  assert.deepEqual(policy, { kind: 'credits', unit: UNIT, remaining: null, limit: null, periodEndsAt: null, status: 'unavailable', reason: 'usage_policy_unavailable' })
  assert.deepEqual(allowanceWords(policy), { state: 'missing', text: 'Not available now' })
  assert.equal(allowanceMeter(policy, 3), null)
  const budget = await readQuota({ ...none, kind: 'budget', reason: 'internal_budget_not_configured' })
  assert.equal(budget.kind, 'budget')
  assert.deepEqual(allowanceWords(budget), { state: 'missing', text: 'Not set up yet' })
  assert.notDeepEqual(allowanceWords(budget), allowanceWords(await readQuota({ remaining: 0, limit: 100, status: 'exhausted', reason: null })))
})

test('Pro opens the run only for the one reason that says a plan is all that is missing', async () => {
  const none = { remaining: null, limit: null, period_ends_at: null, status: 'unavailable' }
  assert.equal(runsOpenWithPro(await readQuota({ ...none, reason: 'research_plan_required' })), true)
  for (const reason of ['feature_internal', 'internal_research_permission_required', 'entitlement_required', 'entitlement_expired', 'subscription_ineligible', 'confirmed_period_expired',
    'billing_stale', 'billing_unavailable', 'policy_unconfigured', 'usage_policy_unavailable', 'internal_budget_not_configured', 'a_reason_added_later', null]) {
    assert.equal(runsOpenWithPro(await readQuota({ ...none, reason })), false, String(reason))
  }
  assert.equal(runsOpenWithPro(await readQuota({ remaining: 0, limit: 100, status: 'exhausted', reason: null })), false)
})

test('GET /viewer: an unknown or absent status reads as unavailable, and a quota without its unit fails the read', async () => {
  for (const status of ['paused', undefined, null, 3]) {
    const quota = await readQuota({ remaining: 12, limit: 100, period_ends_at: null, status, reason: null })
    assert.equal(quota.status, 'unavailable')
    // Whatever numbers came with it, no bar is drawn from a state the site cannot name.
    assert.equal(allowanceMeter(quota, 3), null)
    assert.deepEqual(allowanceWords(quota), { state: 'missing', text: 'Not available now' })
  }
  // Null is not zero: a non-number balance stays null.
  assert.equal((await readQuota({ remaining: '0', limit: 100, status: 'available', reason: null })).remaining, null)
  await assert.rejects(source({ 'GET /v1/model-lab/viewer': { role: 'investor', plan: 'pro', quota: { kind: 'credits', status: 'available' } } }).src.viewer(), upstream)
  await assert.rejects(source({ 'GET /v1/model-lab/viewer': { role: 'investor', plan: 'pro' } }).src.viewer(), upstream)
})


test('ENG-707: the resolve request carries the draft as the quote sends it, and leaves it out when there is none', async () => {
  const rule = { kind: 'sector', ref: 'Technology', cap: null } as const
  const answer = {
    rule, resolved: { tickers: ['AAPL'], count: 1, as_of: '2026-12-05', dataset_sha256: 'a', universe_sha256: 'b', membership: 'current', cap_basis: 'today' },
    dropped: [{ ticker: 'NEWBIG', reason: 'thin_history' }], size: null, availability: { state: 'available', reason: null },
    limit: { id: 'current_members', text: "Today's members only. Stocks that left or were delisted are missing." }, unavailable: { size: 'needs_history' },
  }
  const { src, calls } = source({ 'POST /v1/model-lab/universes/resolve': answer })
  const draft: Draft = {
    sentence: { ...DEFAULT_SENTENCE }, assets: [], rigor: 'standard', values: defaultValues(), families: ['Momentum'],
    diagnostics: { scout: true, decay: true, robust: true, lookahead: true }, reuseTestId: null, thesisId: null, registerCandidate: false,
    holdout: { months: 12 },
  }
  const read = await src.resolveUniverse(rule, null, draft)
  assert.equal(read.outcome === 'resolved' && read.capBasis, 'today')
  const sent = calls[0].body as { account_id: string; rule: unknown; draft: Record<string, unknown> }
  assert.deepEqual(Object.keys(sent).sort(), ['account_id', 'draft', 'rule'])
  // The platform's spelling, as `POST /quotes` sends the same draft; no account id inside it.
  assert.deepEqual(Object.keys(sent.draft).sort(), ['assets', 'diagnostics', 'families', 'holdout', 'register_candidate', 'reuse_test_id', 'rigor', 'sentence', 'thesis_id', 'values'])
  assert.deepEqual([sent.draft.assets, sent.draft.holdout, sent.draft.register_candidate], [[], { months: 12 }, false])
  await src.quote(draft).catch(() => undefined)
  const quoted = calls.find((c) => c.url.startsWith('/v1/model-lab/quotes'))?.body as Record<string, unknown>
  assert.deepEqual(sent.draft, Object.fromEntries(Object.entries(quoted).filter(([key]) => key !== 'account_id')))
  await src.resolveUniverse(rule)
  assert.deepEqual(Object.keys(calls.at(-1)?.body as object).sort(), ['account_id', 'rule'])
})

test('ENG-707: a platform that refuses the body answers invalid, which the composer asks again without the draft', async () => {
  const fetcher = (async () => new Response('{"detail":"x"}', { status: 422 })) as typeof fetch
  const request = createPlatformClient({ baseUrl: 'http://localhost', getToken: async () => 'token', fetcher })
  const Ctor = BackendSource as unknown as new (s: unknown) => BackendSource
  const src = new Ctor({ request, account: { id: ACCOUNT }, clerkUserId: 'user_x', userId: ACCOUNT })
  await assert.rejects(src.resolveUniverse({ kind: 'etf', ref: null, cap: null }), (e: unknown) => e instanceof ModelLabError && e.code === 'invalid')
})

test('a run that failed names what stopped it one way, asked, read or cancelled (ENG-1579)', async () => {
  const run = { id: TEST, state: 'failed', failure: { stage: 'Model', message: 'No complete result was stored.', refunded: true, code: 'training_failed', reason: 'outcome_seen_once', unavailable: {} } }
  const { src } = source({ 'POST /v1/model-lab/runs': run, [`GET /v1/model-lab/runs/${TEST}`]: run, [`POST /v1/model-lab/runs/${TEST}/cancel`]: run })
  const read = { stage: 'Model', message: 'No complete result was stored.', refunded: true, failureCode: 'training_failed', failureReason: 'outcome_seen_once', unavailable: {} }
  for (const served of [await src.submitRun({} as Draft, 'one-press-of-run'), await src.getRun(TEST), await src.cancelRun(TEST)]) assert.deepEqual(served.failure, read)
})
