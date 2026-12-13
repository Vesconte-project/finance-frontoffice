import assert from 'node:assert/strict'
import test from 'node:test'
import { BackendSource } from '../lib/model-lab/backend-source'
import { confidenceScale, emaSmooth, heldDays, heldSpans, lastRunConfidence, rulesNotDrawn, MAX_INDEX_PAGES, parsePredictionSeries, type PredictionSeries } from '../lib/model-lab/confidence'
import { handleModelLabRequest } from '../lib/model-lab/bff'
import { FixtureSource } from '../lib/model-lab/fixtures/source'
import { ModelLabError } from '../lib/model-lab/contract'
import { parseRunIndex } from '../lib/model-lab/run-index'
import { createPlatformClient } from '../lib/platform-client'
import type { RunsQuery } from '../lib/model-lab/read-models'
import type { TestResults } from '../lib/model-lab/contract'

/*
 * ENG-365: Composer6 "Rules on confidence" reads the reader's own last run of the job from
 * finance-backend `GET /v1/model-lab/tests/{id}/variants/{variant}/predictions`
 * (app/model_lab_prediction_series.py; docs/model-lab-api.md "Previsões diárias de uma ação").
 * Bodies are shaped as that route serves them. Nothing is made up: each case without a series
 * says which.
 */

const ACCOUNT = '7c9e6679-7425-40de-944b-e07fc1f90ae7'
const TEST = '9d0c1a2b-0000-4000-8000-000000000001'

const body = (over: Record<string, unknown> = {}) => ({
  version: 1, id: TEST, variant_id: 'v001', status: 'completed', symbol: 'ACME', symbols: ['ACME', 'BETA'],
  rows: [{ date: '2026-01-02', probability: 0.58, fold: 0, kind: 'tested' }, { date: '2026-01-05', probability: 0.62, fold: 0, kind: 'tested' }],
  rows_without_probability: 0, unavailable: {}, ...over,
})

test('the served series is read as served, a missing one with its reason', () => {
  const read = parsePredictionSeries(body())
  assert.equal(read.symbol, 'ACME')
  assert.deepEqual(read.rows?.map((r) => r.probability), [0.58, 0.62])
  assert.equal(read.reason, null)
  const none = parsePredictionSeries(body({ rows: null, symbols: null, unavailable: { rows: 'oof_predictions_not_exported' } }))
  assert.equal(none.rows, null)
  assert.equal(none.reason, 'oof_predictions_not_exported')
})

test('a body outside the contract is upstream, never drawn', () => {
  for (const bad of [
    body({ version: 2 }),
    body({ rows: [{ date: '2026-01-02', probability: 1.2, fold: 0, kind: 'tested' }] }),
    body({ rows: [{ date: 'Jan 2', probability: 0.5, fold: 0, kind: 'tested' }] }),
    body({ rows: null, unavailable: {} }),
  ]) {
    assert.throws(() => parsePredictionSeries(bad), (e: unknown) => e instanceof ModelLabError && e.code === 'upstream')
  }
})

test('BackendSource reads the route scoped to the account, the stock asked for encoded', async () => {
  const calls: string[] = []
  const fetcher = (async (input: string | URL | Request) => {
    const url = new URL(String(input))
    calls.push(url.pathname + url.search)
    return new Response(JSON.stringify(body()), { status: 200, headers: { 'Content-Type': 'application/json' } })
  }) as typeof fetch
  const request = createPlatformClient({ baseUrl: 'http://localhost', getToken: async () => 'token', fetcher })
  const session = { request, account: { id: ACCOUNT }, clerkUserId: 'user_x', userId: ACCOUNT }
  const Ctor = BackendSource as unknown as new (s: typeof session) => BackendSource
  const src = new Ctor(session)
  await src.predictionSeries(TEST, 'v001')
  await src.predictionSeries(TEST, 'v001', 'BRK.B')
  assert.deepEqual(calls, [
    `/v1/model-lab/tests/${TEST}/variants/v001/predictions?account_id=${ACCOUNT}`,
    `/v1/model-lab/tests/${TEST}/variants/v001/predictions?symbol=BRK.B&account_id=${ACCOUNT}`,
  ])
})

/* ---------- the reader's last run of a job ---------- */

const item = (testId: string, status: string, at: string) => ({
  test_id: testId, run_id: null, thesis_id: '5b7e3c1d-2d1a-461f-82c1-a60642b1a5ed', thesis_title: 'T', statement: 'S', job: 'beat',
  universe: { kind: 'one', count: 1 }, at, finished_at: at, status, failure_code: null, variants: 1, kept: false, cost: 1,
  numbers: { return_after_costs: null, benchmark_return: null, worst_fall: null, excess_points: null, unavailable: { return_after_costs: 'x', benchmark_return: 'x', worst_fall: 'x', excess_points: 'x' } },
  models: null, horizons: null, unavailable: { models: 'x', horizons: 'x' },
})

function reader(pages: unknown[][], series: (testId: string, variantId: string) => Promise<PredictionSeries>, runsError: ModelLabError | null = null, variants: string[] = ['v001']) {
  const asked: string[] = []
  const cursors: (string | undefined)[] = []
  return {
    asked,
    cursors,
    listRuns: async (query: RunsQuery) => {
      assert.equal(query.job, 'beat')
      if (runsError) throw runsError
      cursors.push(query.cursor)
      const index = query.cursor ? Number(query.cursor) : 0
      const items = pages[index] ?? []
      return parseRunIndex({ job: 'beat', items, next_cursor: index + 1 < pages.length ? String(index + 1) : null, counts: { total: items.length, by_job: { beat: items.length }, job_not_recorded: 0 } })
    },
    getTestResults: async () => ({ variants: variants.map((id) => ({ id })) }) as unknown as TestResults,
    predictionSeries: async (testId: string, variantId: string) => {
      asked.push(`${testId}:${variantId}`)
      return series(testId, variantId)
    },
  }
}

const OLDER = '9d0c1a2b-0000-4000-8000-000000000002'

test('the newest completed run of the job is drawn, in percent', async () => {
  const src = reader([[item(TEST, 'running', '2026-01-09T00:00:00Z'), item(OLDER, 'completed', '2026-01-08T00:00:00Z')]], async (id) => parsePredictionSeries(body({ id })))
  const read = await lastRunConfidence(src, 'beat')
  assert.deepEqual(src.asked, [`${OLDER}:v001`])
  assert.equal(read.state, 'series')
  if (read.state !== 'series') return
  assert.deepEqual(read.daily.map((v) => Math.round(v * 1e9) / 1e9), [58, 62])
  assert.deepEqual(read.dates, ['2026-01-02', '2026-01-05'])
  assert.equal(read.runAt, '2026-01-08T00:00:00Z')
})

test('a completed run past the first page of the index is found; the index is read to a bound', async () => {
  const failed = Array.from({ length: 20 }, (_, i) => item(`9d0c1a2b-0000-4000-8000-0000000001${String(i).padStart(2, '0')}`, 'failed', '2026-01-09T00:00:00Z'))
  const src = reader([failed, [item(OLDER, 'completed', '2026-01-01T00:00:00Z')]], async (id) => parsePredictionSeries(body({ id })))
  assert.equal((await lastRunConfidence(src, 'beat')).state, 'series')
  assert.deepEqual(src.cursors, [undefined, '1'])
  const endless = reader(Array.from({ length: MAX_INDEX_PAGES + 2 }, () => failed), async () => assert.fail())
  assert.deepEqual(await lastRunConfidence(endless, 'beat'), { state: 'no-series', reason: 'no_recent_completed_run', runAt: null })
  assert.equal(endless.cursors.length, MAX_INDEX_PAGES)
})

test('runs whose results expired say so, never "no run"', async () => {
  const read = await lastRunConfidence(reader([[item(TEST, 'failed', '2026-01-09T00:00:00Z'), item(OLDER, 'expired', '2025-11-01T00:00:00Z')]], async () => assert.fail()), 'beat')
  assert.deepEqual(read, { state: 'expired', runAt: '2025-11-01T00:00:00Z' })
  const raced = await lastRunConfidence(reader([[item(TEST, 'completed', '2026-01-09T00:00:00Z')]], async () => parsePredictionSeries(body({ status: 'expired', rows: null, symbol: null, symbols: null, unavailable: { rows: 'results_expired' } }))), 'beat')
  assert.equal(raced.state, 'expired')
})

test('a failed base variant falls back to the first completed variant of the set', async () => {
  const src = reader([[item(TEST, 'completed', '2026-01-09T00:00:00Z')]], async (id, variant) => {
    if (variant === 'v001') throw new ModelLabError('conflict')
    return parsePredictionSeries(body({ id, variant_id: variant }))
  }, null, ['v002', 'v003'])
  assert.equal((await lastRunConfidence(src, 'beat')).state, 'series')
  assert.deepEqual(src.asked, [`${TEST}:v001`, `${TEST}:v002`])
})

test('each case without a series says which, never a made-up line', async () => {
  const one = (series: () => Promise<PredictionSeries>) => reader([[item(TEST, 'completed', '2026-01-09T00:00:00Z')]], series)
  assert.equal((await lastRunConfidence(reader([[item(TEST, 'failed', '2026-01-09T00:00:00Z')]], async () => assert.fail()), 'beat')).state, 'no-run')
  assert.deepEqual(await lastRunConfidence(one(async () => parsePredictionSeries(body({ rows: null, symbols: null, unavailable: { rows: 'predictions_too_large' } }))), 'beat'), { state: 'no-series', reason: 'predictions_too_large', runAt: '2026-01-09T00:00:00Z' })
  assert.equal((await lastRunConfidence(one(async () => { throw new ModelLabError('not-found') }), 'beat')).state, 'not-served')
  for (const code of ['forbidden', 'failed-verification', 'invalid'] as const) {
    assert.deepEqual(await lastRunConfidence(one(async () => { throw new ModelLabError(code) }), 'beat'), { state: 'no-series', reason: code, runAt: '2026-01-09T00:00:00Z' })
  }
  assert.equal((await lastRunConfidence(one(async () => { throw new ModelLabError('unavailable') }), 'beat')).state, 'failed')
  assert.equal((await lastRunConfidence(reader([], async () => assert.fail(), new ModelLabError('upstream')), 'beat')).state, 'failed')
  assert.equal((await lastRunConfidence(reader([], async () => assert.fail(), new ModelLabError('not-found')), 'beat')).state, 'not-served')
})

/* ---------- the engine's rules (finance-strategy-lab signals/gates.py, intent_controls.py) ---------- */

test('smoothing is the engine EMA (span, adjust=False); a span of 1 is none', () => {
  // alpha = 2 / (3 + 1) = 0.5
  assert.deepEqual(emaSmooth([40, 60, 60, 20], 3), [40, 50, 55, 37.5])
  assert.deepEqual(emaSmooth([40, 60], 1), [40, 60])
})

test('held days: in at or above the buy line; with hysteresis out at or below the sell line', () => {
  const s = [50, 55, 54, 50, 49, 56]
  const rules = { enter: 55, exit: 50, minHold: 0, cooldown: 0 }
  assert.deepEqual(heldDays(s, { ...rules, hysteresis: true }), [false, true, true, false, false, true])
  // Without hysteresis the engine holds exactly while the call is at or above the buy line.
  assert.deepEqual(heldDays(s, { ...rules, hysteresis: false }), [false, true, false, false, false, true])
})

test('held days: a short hold is kept for min-hold days, and cooldown blocks re-entry', () => {
  const s = [60, 40, 40, 60, 60, 40, 60, 60]
  const base = { enter: 55, exit: 50, hysteresis: true }
  assert.deepEqual(heldDays(s, { ...base, minHold: 3, cooldown: 0 }), [true, true, true, true, true, false, true, true])
  assert.deepEqual(heldDays(s, { ...base, minHold: 0, cooldown: 2 }), [true, false, false, false, true, false, false, false])
  assert.deepEqual(heldSpans([false, true, true, false, true]), [[1, 3], [4, 4]])
})

test('the scale keeps 5 points around the calls and the rule lines, inside 0–100, and never loops', () => {
  assert.deepEqual(confidenceScale([62, 70, 50, 55]), { lo: 45, hi: 75, ticks: [50, 60, 70] })
  assert.deepEqual(confidenceScale([99, 100]).hi, 100)
  assert.equal(confidenceScale([99, 100]).hi - confidenceScale([99, 100]).lo >= 20, true)
  assert.equal(confidenceScale([0, 1]).lo, 0)
  assert.deepEqual(confidenceScale([]), { lo: 0, hi: 100, ticks: [20, 40, 60, 80] })
  assert.deepEqual(confidenceScale([Number.NaN]), { lo: 0, hi: 100, ticks: [20, 40, 60, 80] })
})

/* ---------- the BFF route and the fixture source ---------- */

test('GET /api/model-lab/confidence?job= answers the read for that job; a bad job is invalid', async () => {
  const source = new FixtureSource()
  const ok = await handleModelLabRequest(source, { method: 'GET', parts: ['confidence'], body: null, idempotencyKey: null, query: new URLSearchParams({ job: 'beat' }) })
  assert.equal(ok.status, 200)
  assert.equal((ok.body as { state: string }).state, 'series')
  const bad = await handleModelLabRequest(source, { method: 'GET', parts: ['confidence'], body: null, idempotencyKey: null, query: new URLSearchParams({ job: 'Not A Job' }) })
  assert.equal(bad.status, 422)
})

test('a failed base variant whose set cannot be read says why; only a read that may answer again offers Try again', async () => {
  const run = (code: 'not-found' | 'unavailable') => {
    const src = reader([[item(TEST, 'completed', '2026-01-09T00:00:00Z')]], async () => { throw new ModelLabError('conflict') })
    src.getTestResults = async () => { throw new ModelLabError(code) }
    return lastRunConfidence(src, 'beat')
  }
  assert.deepEqual(await run('not-found'), { state: 'no-series', reason: 'variant_failed', runAt: '2026-01-09T00:00:00Z' })
  assert.equal((await run('unavailable')).state, 'failed')
})

test('the rules the chart cannot draw are named under it, and ridge draws no buy line', () => {
  const base = { minHold: 0, cooldown: 0, probability: true, ridge: false, barrier: false, decay: 'ignore', regime: 'any' }
  assert.deepEqual(rulesNotDrawn(base), [])
  assert.deepEqual(rulesNotDrawn({ ...base, regime: 'rising' }), [])
  assert.deepEqual(rulesNotDrawn({ ...base, regime: 'calm', decay: 'tighten' }), ['decay rule', 'market condition'])
  assert.deepEqual(rulesNotDrawn({ ...base, ridge: true, probability: false }), ['buy line (ridge uses its own threshold)'])
  assert.deepEqual(rulesNotDrawn({ ...base, barrier: true, probability: false }), ['neutral limit'])
})
