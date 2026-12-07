import assert from 'node:assert/strict'
import test, { beforeEach } from 'node:test'
import { BackendSource } from '../lib/model-lab/backend-source'
import { handleModelLabRequest } from '../lib/model-lab/bff'
import { ModelLabError } from '../lib/model-lab/contract'
import { DEFAULT_FIXTURE_STATE, FixtureSource, resetFixtureWorld, type FixtureState } from '../lib/model-lab/fixtures/source'
import { defaultValues } from '../lib/model-lab/params'
import { specId, testId } from '../lib/model-lab/fixtures/theses'
import { REMOVALS_SERVED, REMOVAL_REFUSED, REMOVAL_REFUSED_OTHER, parseRemovalBody, readRemovalOutcome, removalRefusal, removalRefusedText, removalSettledBy, removalsShown } from '../lib/model-lab/removals'
import { fixtureModelId } from '../lib/model-lab/fixtures/models'
import { resultsId } from '../lib/model-lab/fixtures/sets'
import { PlatformError, createPlatformClient } from '../lib/platform-client'
import { STATE_COPY } from '../lib/state-copy'

/*
 * Delete a run or a thesis (founder, 2026-12-07; `POST /v1/model-lab/removals`, `{kind, id}`):
 * the one mapping of refusal reasons, the local route, the fixture world it changes, and the
 * platform write as `BackendSource` sends and reads it.
 */

const ACCOUNT = '7c9e6679-7425-40de-944b-e07fc1f90ae7'
const RUN = testId('one-5')
const WINNERS = specId('winners')
const CHEAP = specId('cheap')

const fixture = (patch: Partial<FixtureState> = {}) => new FixtureSource({ ...DEFAULT_FIXTURE_STATE, ...patch })
const post = (body: unknown, patch: Partial<FixtureState> = {}) => handleModelLabRequest(fixture(patch), { method: 'POST', parts: ['removals'], body, idempotencyKey: null })

beforeEach(() => resetFixtureWorld())

test('refusal reasons live in one mapping, and an unknown reason reads the generic sentence', () => {
  assert.deepEqual(Object.keys(REMOVAL_REFUSED).sort(), ['run_active', 'run_model_proposed', 'thesis_model_proposed', 'thesis_run_active'])
  // A run whose model is proposed reads as the thesis does.
  assert.equal(removalRefusedText('run_model_proposed'), removalRefusedText('thesis_model_proposed'))
  for (const [reason, text] of Object.entries(REMOVAL_REFUSED)) assert.equal(removalRefusedText(reason), text)
  for (const reason of ['something_new', 'toString', 'constructor', '']) assert.equal(removalRefusedText(reason), REMOVAL_REFUSED_OTHER)
})

test('the delete actions show on fixtures only, until the platform serves the route', () => {
  assert.equal(REMOVALS_SERVED, false)
  assert.equal(removalsShown('fixtures'), true)
  assert.equal(removalsShown('backend'), false)
})

test('not found settles a removal (already gone); every other failure does not', () => {
  assert.equal(removalSettledBy(new ModelLabError('not-found')), true)
  for (const code of ['upstream', 'unavailable', 'unauthenticated', 'forbidden', 'conflict', 'invalid'] as const) assert.equal(removalSettledBy(new ModelLabError(code)), false, code)
  assert.equal(removalSettledBy(new Error('x')), false)
})

test('the body is one kind and one uuid; anything else is refused before the source is asked', () => {
  assert.deepEqual(parseRemovalBody({ kind: 'run', id: RUN }), { kind: 'run', id: RUN })
  assert.deepEqual(parseRemovalBody({ kind: 'thesis', id: WINNERS, extra: 1 }), { kind: 'thesis', id: WINNERS })
  for (const body of [null, [], 'run', {}, { kind: 'variant', id: RUN }, { kind: 'run', id: 'not-a-uuid' }, { kind: 'run' }, { id: RUN }])
    assert.throws(() => parseRemovalBody(body), (e: unknown) => e instanceof ModelLabError && e.code === 'invalid', JSON.stringify(body))
})

test('a 409 with a reason is a refusal; any other answer is not', () => {
  assert.deepEqual(removalRefusal(409, { reason: 'run_active' }), { outcome: 'refused', reason: 'run_active' })
  assert.deepEqual(removalRefusal(409, { reason: 'brand_new_reason' }), { outcome: 'refused', reason: 'brand_new_reason' })
  assert.deepEqual(removalRefusal(409, { reason: '<b>odd</b>' }), { outcome: 'refused', reason: 'unknown' })
  for (const [status, detail] of [[409, null], [409, {}], [409, { reason: 3 }], [403, { reason: 'run_active' }], [422, { reason: 'run_active' }]] as const)
    assert.equal(removalRefusal(status, detail), null)
  assert.deepEqual(readRemovalOutcome({ outcome: 'removed' }), { outcome: 'removed' })
  assert.deepEqual(readRemovalOutcome({ outcome: 'refused', reason: 'x' }), { outcome: 'refused', reason: 'x' })
  for (const body of [null, {}, { outcome: 'refused' }, { ok: true }]) assert.throws(() => readRemovalOutcome(body), ModelLabError)
})

test('the agreed words are the dialogs’ words', () => {
  const run = STATE_COPY['lab.run.delete-confirm']
  assert.deepEqual([run.title, run.description, run.primary, run.secondary, run.note], ['Delete this run', 'Results are removed for good; its trial still counts for these stocks and rule.', 'Delete run', 'Cancel', 'Coins are not refunded'])
  const thesis = STATE_COPY['lab.thesis.delete-confirm']
  assert.deepEqual([thesis.title, thesis.description, thesis.primary, thesis.secondary, thesis.note], ['Delete this thesis and its runs', 'Results are removed for good; its trials still count for these stocks and rule.', 'Delete thesis', 'Cancel', 'Coins are not refunded'])
})

test('fixtures: a deleted run is gone from its thesis, its results and the run index', async () => {
  const before = await fixture().getThesis(WINNERS)
  assert.ok(before.tests.some((t) => t.id === RUN))
  const res = await post({ kind: 'run', id: RUN })
  assert.equal(res.status, 200)
  assert.deepEqual(res.body, { outcome: 'removed' })
  const after = await fixture().getThesis(WINNERS)
  assert.equal(after.tests.length, before.tests.length - 1)
  assert.ok(!after.tests.some((t) => t.id === RUN))
  await assert.rejects(fixture().getTestResults(RUN), (e: unknown) => e instanceof ModelLabError && e.code === 'not-found')
  const index = await fixture().listRuns({ job: 'beat', thesisId: WINNERS })
  assert.ok(!index.items.some((row) => row.testId === RUN))
  // Asked again, it is not found: nothing is left to delete.
  assert.equal((await post({ kind: 'run', id: RUN })).status, 404)
})

test('fixtures: a deleted thesis leaves every list with all its runs', async () => {
  const runs = (await fixture().getThesis(CHEAP)).tests.map((t) => t.id)
  assert.ok(runs.length > 0)
  assert.deepEqual((await post({ kind: 'thesis', id: CHEAP })).body, { outcome: 'removed' })
  assert.ok(!(await fixture().listTheses()).some((t) => t.id === CHEAP))
  await assert.rejects(fixture().getThesis(CHEAP), (e: unknown) => e instanceof ModelLabError && e.code === 'not-found')
  for (const id of runs) await assert.rejects(fixture().getTestResults(id), (e: unknown) => e instanceof ModelLabError && e.code === 'not-found')
  // The other theses stay.
  assert.ok((await fixture().listTheses()).some((t) => t.id === WINNERS))
  // Its kept model goes with it: off the list, its card not found.
  const cheapModel = fixtureModelId('cheap-one')
  assert.ok(!(await fixture().listModels()).some((m) => m.id === cheapModel))
  await assert.rejects(fixture().getModel(cheapModel), (e: unknown) => e instanceof ModelLabError && e.code === 'not-found')
  assert.ok((await fixture().listModels()).some((m) => m.id === fixtureModelId('winners-one')))
})

test('fixtures: a deleted run takes the model kept from it, and a run whose model is proposed refuses', async () => {
  const one = fixtureModelId('winners-set')
  const runOfModel = resultsId('set-1')
  // Proposed: refused, nothing changes.
  const source = fixture()
  const consent = await source.proposeConsent()
  const proposedOutcome = await source.proposeModel(one, { consentTextVersion: consent.version, consentTextSha256: consent.sha256 } as never)
  assert.equal(proposedOutcome.outcome, 'proposed')
  assert.deepEqual((await post({ kind: 'run', id: runOfModel })).body, { outcome: 'refused', reason: 'run_model_proposed' })
  assert.ok((await fixture().listModels()).some((m) => m.id === one))
  // Withdrawn: the run can go, and its model goes with it.
  await source.withdrawModel(one)
  assert.deepEqual((await post({ kind: 'run', id: runOfModel })).body, { outcome: 'removed' })
  assert.ok(!(await fixture().listModels()).some((m) => m.id === one))
  await assert.rejects(fixture().getModel(one), (e: unknown) => e instanceof ModelLabError && e.code === 'not-found')
})

test('fixtures: refusals answer with their reason and change nothing; failures keep their status', async () => {
  assert.deepEqual((await post({ kind: 'run', id: RUN }, { remove: 'busy' })).body, { outcome: 'refused', reason: 'run_active' })
  assert.deepEqual((await post({ kind: 'thesis', id: WINNERS }, { remove: 'busy' })).body, { outcome: 'refused', reason: 'thesis_run_active' })
  assert.deepEqual((await post({ kind: 'thesis', id: WINNERS }, { remove: 'proposed' })).body, { outcome: 'refused', reason: 'thesis_model_proposed' })
  assert.deepEqual((await post({ kind: 'run', id: RUN }, { remove: 'proposed' })).body, { outcome: 'refused', reason: 'run_model_proposed' })
  assert.ok((await fixture().getThesis(WINNERS)).tests.some((t) => t.id === RUN))
  assert.equal((await post({ kind: 'run', id: RUN }, { remove: 'fail' })).status, 502)
  assert.equal((await post({ kind: 'run', id: RUN }, { remove: 'signed-out' })).status, 401)
  assert.equal((await post({ kind: 'run', id: 'nope' })).status, 422)
  // A thesis with a run still running refuses, as the platform will.
  const source = fixture()
  const draft = { sentence: (await source.getThesis(WINNERS)).summary.sentence, assets: ['AAPL', 'MSFT'], rigor: 'standard', values: defaultValues(), families: ['Momentum'], diagnostics: { scout: false, decay: false, robust: false, lookahead: false }, reuseTestId: null, thesisId: WINNERS, registerCandidate: false }
  const running = await source.submitRun(draft as never, 'run-removal-0001')
  assert.deepEqual((await post({ kind: 'thesis', id: WINNERS })).body, { outcome: 'refused', reason: 'thesis_run_active' })
  assert.deepEqual((await post({ kind: 'run', id: running.id })).body, { outcome: 'refused', reason: 'run_active' })
})

/** A `BackendSource` over the real platform client whose fetch answers `status` with `body`. */
function backend(status: number, body: unknown) {
  const calls: { path: string; method: string; body: unknown }[] = []
  const fetcher = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = new URL(String(input))
    calls.push({ path: url.pathname, method: init?.method ?? 'GET', body: init?.body === undefined ? undefined : JSON.parse(String(init.body)) })
    return new Response(status === 204 ? null : JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
  }) as typeof fetch
  const request = createPlatformClient({ baseUrl: 'http://localhost', getToken: async () => 'token', fetcher })
  const Ctor = BackendSource as unknown as new (s: unknown) => BackendSource
  return { src: new Ctor({ request, account: { id: ACCOUNT }, clerkUserId: 'user_x', userId: ACCOUNT }), calls }
}

test('backend: one POST to removals with kind and id; any success removes, a 409 with a reason refuses', async () => {
  const ok = backend(200, {})
  assert.deepEqual(await ok.src.remove({ kind: 'run', id: RUN }), { outcome: 'removed' })
  assert.deepEqual(ok.calls, [{ path: '/v1/model-lab/removals', method: 'POST', body: { account_id: ACCOUNT, kind: 'run', id: RUN } }])
  assert.deepEqual(await backend(204, null).src.remove({ kind: 'thesis', id: WINNERS }), { outcome: 'removed' })
  assert.deepEqual(await backend(409, { detail: { reason: 'thesis_model_proposed' } }).src.remove({ kind: 'thesis', id: WINNERS }), { outcome: 'refused', reason: 'thesis_model_proposed' })
  assert.deepEqual(await backend(409, { detail: { reason: 'later_reason' } }).src.remove({ kind: 'thesis', id: WINNERS }), { outcome: 'refused', reason: 'later_reason' })
  for (const [status, code] of [[409, 'conflict'], [401, 'unauthenticated'], [403, 'forbidden'], [404, 'not-found'], [500, 'upstream'], [503, 'unavailable']] as const)
    await assert.rejects(backend(status, { detail: null }).src.remove({ kind: 'run', id: RUN }), (e: unknown) => e instanceof ModelLabError && e.code === code, String(status))
})

test('the platform client lets removals through as a POST only', async () => {
  const client = createPlatformClient({ baseUrl: 'https://api.example.com', getToken: async () => 'fixture', fetcher: async () => new Response('{}', { status: 200 }) })
  await client('/model-lab/removals', { method: 'POST', body: { kind: 'run', id: RUN } })
  for (const [path, method] of [['/model-lab/removals', 'GET'], ['/model-lab/removals', 'PATCH'], [`/model-lab/removals/${RUN}`, 'POST']] as const)
    await assert.rejects(client(path, { method, ...(method === 'GET' ? {} : { body: {} }) }), (e: unknown) => e instanceof PlatformError && e.status === 404)
})
