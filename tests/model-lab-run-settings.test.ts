import assert from 'node:assert/strict'
import test from 'node:test'
import { BackendSource } from '../lib/model-lab/backend-source'
import { composerStart, type ComposerStart, type StartQuery } from '../lib/model-lab/composer-start'
import { ModelLabError, type ModelLabErrorCode } from '../lib/model-lab/contract'
import { signalTestId } from '../lib/model-lab/fixtures/signal'
import { DEFAULT_FIXTURE_STATE, FixtureSource, resetFixtureWorld } from '../lib/model-lab/fixtures/source'
import { specId } from '../lib/model-lab/fixtures/theses'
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
  // A signal test's body has no sentence.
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

/*
 * `/lab/new/money` for a thesis that exists (`composerStart`): one reader for every way in. The settings
 * are the named run's, or the newest run's; the defaults show only with their reason.
 */
const NEWEST = '9d0c1a2b-0000-4000-8000-000000000002'
const OLDER = '9d0c1a2b-0000-4000-8000-000000000003'
const OTHER_SENTENCE = { who: 'momentum', universe: 'picks', does: 'rise', benchmark: 'cash', condition: 'any', horizons: [21], gains: [5], losses: [3] }

/** The sentence of a thesis that a signal test started (finance-backend `signal_sentence`). */
const SIGNAL_SENTENCE = { kind: 'signal_test', signal: 'ret_20d', horizons: [5], lag: 1 }

type Draws = Parameters<typeof composerStart>[0]
/** A platform with these runs' drafts: `null` answers 409, an error code fails the read. */
function platform(drafts: Record<string, 'ready' | 'refused' | ModelLabErrorCode>, over: { tests?: string[]; thesis?: ModelLabErrorCode; results?: ModelLabErrorCode; signal?: { tests: string[]; thesis?: boolean } } = {}) {
  const asked: string[] = []
  const jobOf = (id: string) => (over.signal?.tests.includes(id) ? 'signal' : 'rise')
  const source = {
    getThesis: async (id: string) => {
      asked.push(`thesis ${id}`)
      if (over.thesis) throw new ModelLabError(over.thesis)
      const summary = over.signal?.thesis ? { sentence: SIGNAL_SENTENCE, job: 'signal' } : { sentence: OTHER_SENTENCE, job: 'rise' }
      return { summary: { ...summary, assets: ['ZETA'], statement: 'The thesis' }, tests: (over.tests ?? [NEWEST, OLDER]).map((testId) => ({ id: testId, job: jobOf(testId) })), context: null }
    },
    getTestResults: async (id: string) => {
      asked.push(`results ${id}`)
      if (over.results) throw new ModelLabError(over.results)
      return { thesisId: THESIS }
    },
    runSettings: async (id: string) => {
      asked.push(`settings ${id}`)
      const state = drafts[id] ?? 'not-found'
      if (state === 'refused') return { outcome: 'refused', reason: 'draft_not_resubmittable' }
      if (state !== 'ready') throw new ModelLabError(state)
      return parseRunSettings({ ...served({ rigor: id === NEWEST ? 'thorough' : 'quick' }), test_id: id })
    },
  }
  return { asked, start: (query: StartQuery) => composerStart(source as unknown as Draws, query) }
}

/** The start of a form; a signal test has none. */
function formOf(start: ComposerStart | null) {
  assert.ok(start?.kind === 'form')
  return start
}

test('a new thesis starts from no run and reads nothing', async () => {
  const { asked, start } = platform({})
  assert.equal(await start({}), null)
  assert.deepEqual(asked, [])
})

test('a thesis opens with every setting of its newest run, and a named run with its own', async () => {
  const { asked, ...lab } = platform({ [NEWEST]: 'ready', [OLDER]: 'ready' })
  const start = async (query: StartQuery) => formOf(await lab.start(query))
  const newest = await start({ thesis: THESIS })
  assert.deepEqual([newest?.testId, newest?.settings?.rigor, newest?.defaults, newest?.title], [NEWEST, 'thorough', null, 'The thesis'])
  assert.deepEqual(newest?.settings?.values.train, [504])
  assert.deepEqual(newest?.settings?.holdout, { months: 18 })
  // The run's own sentence and stocks, not the thesis's beside another run's settings.
  assert.deepEqual([newest?.sentence.does, newest?.assets], ['outperform', ['ACME', 'GLOB']])
  assert.deepEqual(asked, [`thesis ${THESIS}`, `settings ${NEWEST}`])
  for (const query of [{ thesis: THESIS, again: OLDER }, { again: OLDER }, { thesis: THESIS, reuse: OLDER }]) {
    const named = await start(query)
    assert.deepEqual([named?.thesisId, named?.testId, named?.settings?.rigor, named?.defaults], [THESIS, OLDER, 'quick', null])
  }
})

test('without a run, or with settings that cannot be read, the defaults show and say why', async () => {
  const none = formOf(await platform({}, { tests: [] }).start({ thesis: THESIS }))
  assert.deepEqual([none?.defaults, none?.settings, none?.testId], ['no-run', null, null])
  for (const state of ['refused', 'upstream', 'not-found'] as const) {
    for (const query of [{ thesis: THESIS }, { thesis: THESIS, again: NEWEST }, { again: NEWEST }]) {
      const start = formOf(await platform({ [NEWEST]: state, [OLDER]: 'ready' }).start(query))
      // The older run's settings are never shown in its place.
      assert.deepEqual([start?.defaults, start?.settings, start?.testId, start?.thesisId], ['unread', null, NEWEST, THESIS], `${state} ${JSON.stringify(query)}`)
      assert.deepEqual([start?.sentence.does, start?.assets], ['rise', ['ZETA']])
    }
  }
})

test('an address whose thesis cannot be read is an error, unless its run could be', async () => {
  const code = (expected: ModelLabErrorCode) => (e: unknown) => e instanceof ModelLabError && e.code === expected
  await assert.rejects(platform({}, { thesis: 'upstream' }).start({ thesis: THESIS }), code('upstream'))
  await assert.rejects(platform({}, { results: 'not-found' }).start({ again: NEWEST }), code('not-found'))
  for (const query of [{ thesis: 'none' }, { again: 'none' }, { thesis: THESIS, again: 'none' }]) await assert.rejects(platform({}).start(query), code('not-found'))
  // A run read whole needs its thesis only for its name and its count of runs.
  const run = formOf(await platform({ [NEWEST]: 'ready' }, { thesis: 'upstream' }).start({ thesis: THESIS, again: NEWEST }))
  assert.deepEqual([run?.settings?.rigor, run?.title, run?.defaults], ['thorough', null, null])
})

test('a signal test opens no strategy form, and never its thesis\'s sentence as one', async () => {
  const none = { kind: 'signal-test', thesisId: THESIS }
  // The thesis it started: from the run (Test again, Change run) and from the thesis (Edit thesis).
  const own = { tests: [NEWEST], signal: { tests: [NEWEST], thesis: true } }
  for (const query of [{ thesis: THESIS, again: NEWEST }, { again: NEWEST }, { thesis: THESIS, reuse: NEWEST }, { thesis: THESIS }]) {
    // The settings of a signal test read as refused here; a read that fails changes nothing.
    for (const state of ['refused', 'upstream'] as const) assert.deepEqual(await platform({ [NEWEST]: state }, own).start(query), none, `${state} ${JSON.stringify(query)}`)
  }
  // With every run deleted, its sentence is still no strategy's.
  assert.deepEqual(await platform({}, { ...own, tests: [] }).start({ thesis: THESIS }), none)

  // One that joined a strategy's thesis: it opens no form, and the thesis opens on its newest strategy run.
  const joined = platform({ [NEWEST]: 'refused', [OLDER]: 'ready' }, { signal: { tests: [NEWEST] } })
  assert.deepEqual(await joined.start({ thesis: THESIS, again: NEWEST }), none)
  const thesis = formOf(await joined.start({ thesis: THESIS }))
  assert.deepEqual([thesis.testId, thesis.settings?.rigor, thesis.defaults], [OLDER, 'quick', null])
  // With no strategy run left there is none to take settings from.
  const only = formOf(await platform({ [NEWEST]: 'refused' }, { tests: [NEWEST], signal: { tests: [NEWEST] } }).start({ thesis: THESIS }))
  assert.deepEqual([only.testId, only.defaults, only.sentence.does], [null, 'no-run', 'rise'])
})

test('the made-up signal test and its thesis read as the platform serves them, and open no form', async () => {
  resetFixtureWorld()
  const source = new FixtureSource(DEFAULT_FIXTURE_STATE)
  const { summary, tests } = await source.getThesis(specId('signal'))
  assert.deepEqual(summary.sentence, { ...SIGNAL_SENTENCE, horizons: [5, 20, 60] })
  assert.deepEqual([summary.job, tests.map((t) => [t.id, t.job])], ['signal', [[signalTestId(), 'signal']]])
  for (const query of [{ thesis: specId('signal') }, { again: signalTestId() }]) assert.deepEqual(await composerStart(source, query), { kind: 'signal-test', thesisId: specId('signal') })
})
