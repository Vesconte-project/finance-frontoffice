import assert from 'node:assert/strict'
import test from 'node:test'
import { BackendSource } from '../lib/model-lab/backend-source'
import { ModelLabError } from '../lib/model-lab/contract'
import { parseRunSettings, runSettingsRefusal } from '../lib/model-lab/run-settings'
import { platformBody } from '../lib/model-lab/case'
import { createPlatformClient } from '../lib/platform-client'

/*
 * BE-41 "Test again": `GET /v1/model-lab/tests/{id}/draft` through the real `BackendSource`
 * and platform client, only `fetch` stubbed. Bodies are shaped as finance-backend main serves
 * them (app/model_lab_resubmit.py, docs/model-lab-api.md "As definições de um teste"):
 * snake_case keys, `values` complete, `hyper` keys in the catalogue's spelling, 409
 * `{"detail": {"reason": "draft_not_resubmittable"}}` and 404 for a run that is not the viewer's.
 */

const ACCOUNT = '7c9e6679-7425-40de-944b-e07fc1f90ae7'
const THESIS = '5b7e3c1d-2d1a-461f-82c1-a60642b1a5ed'
const TEST = '9d0c1a2b-0000-4000-8000-000000000001'

/** The backend's own example (a 2-model set with a hold-out), every `PARAMS` key present. */
const served = (over: Record<string, unknown> = {}) => ({
  test_id: TEST,
  thesis_id: THESIS,
  job: 'beat',
  draft: {
    sentence: { who: 'momentum', universe: 'picks', does: 'outperform', benchmark: 'market', condition: 'any', horizons: [10], gains: [5], losses: [3] },
    assets: ['ACME', 'GLOB'],
    rigor: 'standard',
    values: {
      history: [3], horizon: [10], model: ['logit', 'forest'], label: ['outperform'], gain: [5], loss: [3], train: [504], test: [63], embargo: [5], lag: [1],
      alpha: [1], trees: [300], calib: ['none'], regime: ['any'], conf: [55], exitgap: [50], smooth: [5], minhold: [0], cool: [0], decay: ['ignore'],
      sizing: ['constant'], maxexp: [100], cost: [5], slip: [2], exec: ['next_close'], bench: ['market'], pmode: ['target'], cash: ['scale'],
    },
    families: ['Momentum'],
    diagnostics: { scout: false, decay: false, robust: true, lookahead: true },
    reuse_test_id: null,
    thesis_id: THESIS,
    register_candidate: false,
    holdout: { months: 18 },
    hyper: { catalogue: 1, preset: 'prudent', values: { 'gbm.max_depth': [3, 5] } },
    ...over,
  },
})

function source(status: number, body: unknown) {
  const calls: string[] = []
  const fetcher = (async (input: string | URL | Request) => {
    const url = new URL(String(input))
    calls.push(url.pathname + url.search)
    return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
  }) as typeof fetch
  const request = createPlatformClient({ baseUrl: 'http://localhost', getToken: async () => 'token', fetcher })
  const session = { request, account: { id: ACCOUNT }, clerkUserId: 'user_x', userId: ACCOUNT }
  const Ctor = BackendSource as unknown as new (s: typeof session) => BackendSource
  return { src: new Ctor(session), calls }
}

test('200: every setting comes back in the composer keys, hyper keys as served, scoped to the account', async () => {
  const { src, calls } = source(200, served())
  const out = await src.runSettings(TEST)
  assert.equal(calls[0], `/v1/model-lab/tests/${TEST}/draft?account_id=${ACCOUNT}`)
  assert.equal(out.outcome, 'ready')
  if (out.outcome !== 'ready') return
  assert.equal(out.testId, TEST)
  assert.equal(out.thesisId, THESIS)
  assert.equal(out.job, 'beat')
  const d = out.draft
  assert.deepEqual(d.values.model, ['logit', 'forest'])
  assert.deepEqual(d.values.exec, ['next_close'])
  assert.deepEqual(d.values.cost, [5])
  assert.deepEqual(d.families, ['Momentum'])
  assert.deepEqual(d.diagnostics, { scout: false, decay: false, robust: true, lookahead: true })
  assert.deepEqual(d.holdout, { months: 18 })
  assert.equal(d.thesisId, THESIS)
  assert.equal(d.reuseTestId, null)
  assert.equal(d.registerCandidate, false)
  // `gbm.max_depth` keeps its spelling: camelizing it would send a key the catalogue refuses.
  assert.deepEqual(d.hyper, { catalogue: 1, preset: 'prudent', values: { 'gbm.max_depth': [3, 5] } })
})

test('round trip: the draft read back goes out in exactly the served keys (no key added)', async () => {
  const { src } = source(200, served())
  const out = await src.runSettings(TEST)
  assert.equal(out.outcome, 'ready')
  if (out.outcome !== 'ready') return
  const body = platformBody({ ...out.draft })
  assert.deepEqual(Object.keys(body).sort(), Object.keys(served().draft).sort())
  assert.deepEqual(body, served().draft)
})

test('without hold-out and hyper the draft has neither key', async () => {
  const raw = served()
  const { holdout: _h, hyper: _y, ...draft } = raw.draft
  void _h
  void _y
  const out = parseRunSettings({ ...raw, draft })
  assert.equal(out.outcome, 'ready')
  if (out.outcome !== 'ready') return
  assert.equal('holdout' in out.draft, false)
  assert.equal('hyper' in out.draft, false)
})

test('409 draft_not_resubmittable is a refusal, not an error and not a guessed draft', async () => {
  const { src } = source(409, { detail: { reason: 'draft_not_resubmittable' } })
  assert.deepEqual(await src.runSettings(TEST), { outcome: 'refused', reason: 'draft_not_resubmittable' })
})

test('404 (not this viewer\'s run, or unknown) is not-found; another 409 is a conflict', async () => {
  const missing = source(404, { detail: 'Not Found' })
  await assert.rejects(missing.src.runSettings(TEST), (e) => e instanceof ModelLabError && e.code === 'not-found')
  const other = source(409, { detail: { reason: 'something_else' } })
  await assert.rejects(other.src.runSettings(TEST), (e) => e instanceof ModelLabError && e.code === 'conflict')
})

test('a draft this site cannot send back unchanged reads as refused', () => {
  // A signal test's body (served while SIGNAL_TEST_ENABLED is on) has no sentence.
  const signal = { test_id: TEST, thesis_id: THESIS, job: 'signal', draft: { kind: 'signal_test', assets: ['AAPL'], signal: 'rsi_14', horizons: [10], lag: 1, history: 3, thesis_id: THESIS } }
  assert.equal(parseRunSettings(signal).outcome, 'refused')
  // A setting value this site does not know.
  const unknown = served()
  assert.equal(parseRunSettings({ ...unknown, draft: { ...unknown.draft, values: { ...unknown.draft.values, exec: ['same_open'] } } }).outcome, 'refused')
  // A reuse the backend never serves for a test again.
  assert.equal(parseRunSettings(served({ reuse_test_id: TEST })).outcome, 'refused')
})

test('a body without its ids is an upstream failure', () => {
  assert.throws(() => parseRunSettings({ draft: {} }), (e) => e instanceof ModelLabError && e.code === 'upstream')
  assert.equal(runSettingsRefusal(409, { reason: 'draft_not_resubmittable' })?.outcome, 'refused')
  assert.equal(runSettingsRefusal(404, { reason: 'draft_not_resubmittable' }), null)
})
