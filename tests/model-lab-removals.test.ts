import assert from 'node:assert/strict'
import test, { beforeEach } from 'node:test'
import { BackendSource } from '../lib/model-lab/backend-source'
import { handleModelLabRequest } from '../lib/model-lab/bff'
import { ModelLabError } from '../lib/model-lab/contract'
import { DEFAULT_FIXTURE_STATE, FixtureSource, resetFixtureWorld, type FixtureState } from '../lib/model-lab/fixtures/source'
import { fixtureModelId } from '../lib/model-lab/fixtures/models'
import { resultsId } from '../lib/model-lab/fixtures/sets'
import { specId, testId } from '../lib/model-lab/fixtures/theses'
import { defaultValues } from '../lib/model-lab/params'
import { bringBack, deletedRow, deleteThing, LAB_THINGS, labRemovals, REMOVAL_REFUSED, REMOVAL_SAID, whatGoes, type LabKind, type LabRemoval } from '../lib/model-lab/removals'
import { createPlatformClient, PlatformError } from '../lib/platform-client'
import { parseRemoval, type Fetcher } from '../lib/removals'
import { stateCopy } from '../lib/state-copy'
import { readRepoFile } from './copy-scan'

/*
 * Deleting something of the Lab, and bringing it back, on the site's one client for it
 * (`lib/removals.ts`): what the list says, the sentence for each answer, and the made-up world the
 * browser specs run on. The backend's answers come from the stand-in that the account's tests use
 * (`e2e/fixtures/removals.mjs`); what the site's own route passes on is held in personal-routes.
 */

type StubAnswer = { status: number; body: unknown; headers: Record<string, string> }
type Thing = { id: string; kind: string; title: string; number?: number; thesis?: string; refuses?: string }
type Backend = {
  set(state: string): void
  erase(request: string): void
  answer(request: { method: string; path: string; authorization?: string; body?: unknown }): StubAnswer | null
}
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { createRemovals } = require('../../e2e/fixtures/removals.mjs') as { createRemovals(state: string, lab?: { kinds?: string[] | null; things?: Thing[] }): Backend }

const ALL = ['account', 'thesis', 'run', 'definition']
const THESIS = '11111111-1111-4111-8111-111111111111'
const RUN = '22222222-2222-4222-8222-222222222222'
const SET = '33333333-3333-4333-8333-333333333333'
const THINGS: Thing[] = [
  { id: THESIS, kind: 'thesis', title: 'Winners keep winning' },
  { id: RUN, kind: 'run', title: 'Winners keep winning', number: 3, thesis: THESIS },
  { id: SET, kind: 'definition', title: 'My usual settings' },
]
const bearer = `Bearer x.${Buffer.from('{}').toString('base64url')}.y`

/** A reader's browser over the backend's own answers. */
function lab(state = 'open', { kinds = ALL as string[] | null, things = THINGS } = {}) {
  const backend = createRemovals(state, { kinds, things })
  const sent: string[] = []
  const fetcher: Fetcher = async (path, init = {}) => {
    const body = init.body ? JSON.parse(String(init.body)) : undefined
    sent.push([init.method ?? 'GET', path, body ? JSON.stringify(body) : ''].join(' ').trim())
    const answer = backend.answer({ method: init.method ?? 'GET', path: path.replace('/api/platform', '/v1'), authorization: bearer, body })
    if (!answer) throw new TypeError('fetch failed')
    return Response.json(answer.body, { status: answer.status, headers: answer.headers })
  }
  const list = () => labRemovals(backend.answer({ method: 'GET', path: '/v1/removals', authorization: bearer })?.body)
  return { backend, fetcher, sent, list }
}

/** What brings it back. */
type Way = { request: string; kind: LabKind }
async function deleted(kind: LabKind, id: string, fetcher: Fetcher): Promise<Way> {
  const answer = await deleteThing(kind, id, fetcher)
  assert.ok(answer.state === 'done' && answer.request, JSON.stringify(answer))
  return { request: answer.request, kind }
}

/* ---------- The list ---------- */

test('each kind is deleted, listed by what it was, and brought back to its own page', async () => {
  const { fetcher, list, sent } = lab()
  assert.deepEqual(Object.values(LAB_THINGS).map(({ href }) => href(RUN)), [`/lab/theses/${RUN}`, `/lab/runs/${RUN}`, '/lab/features/sets'])
  for (const [kind, id, name] of [['definition', SET, 'Set'], ['run', RUN, 'Run'], ['thesis', THESIS, 'Thesis']] as const) {
    sent.length = 0
    const answer = await deleteThing(kind, id, fetcher)
    assert.ok(answer.state === 'done' && answer.request)
    const way = { request: answer.request, kind }
    assert.equal(answer.text, `${name} deleted.`)
    // The account is the session's: naming one is refused by the backend.
    assert.deepEqual(sent, [`POST /api/platform/removals ${JSON.stringify({ kind, id })}`])
    assert.deepEqual(list()?.deleted.map((each) => [each.id, each.kind, each.targetId]), [[way.request, kind, id]])
    assert.deepEqual(await bringBack(way, fetcher), { state: 'done', text: `${name} brought back.`, request: null })
    assert.equal(sent.at(-1), `POST /api/platform/removals/${way.request}/undo`)
    // Pressed again, in another tab.
    assert.equal((await bringBack(way, fetcher)).state, 'done')
    assert.deepEqual(list()?.deleted, [])
  }
})

test('deleting twice is one request, and its way back is the same', async () => {
  const { fetcher, list } = lab()
  const first = await deleted('thesis', THESIS, fetcher)
  assert.deepEqual(await deleted('thesis', THESIS, fetcher), first)
  assert.equal(list()?.deleted.length, 1)
})

test('a way back stands for one request: taken back and deleted again, the older one brings nothing back', async () => {
  const world = lab()
  for (const [fetcher, id, waiting] of [[world.fetcher, THESIS, () => world.list()?.deleted], [over(), WINNERS, async () => (await fixture().removals()).deleted]] as const) {
    const first = await deleted('thesis', id, fetcher)
    await bringBack(first, fetcher)
    const second = await deleted('thesis', id, fetcher)
    assert.notDeepEqual(second, first)
    assert.deepEqual(await bringBack(first, fetcher), { state: 'refused', reason: 'gone', text: REMOVAL_SAID.gone })
    assert.deepEqual((await waiting())?.map((each) => each.id), [second.request])
  }
})

test('a delete action is drawn for what the backend says it deletes, and for nothing else', () => {
  assert.deepEqual(lab().list()?.deletable, ['thesis', 'run', 'definition'])
  assert.deepEqual(lab('open', { kinds: ['account'] }).list()?.deletable, [])
  // The backend that does not say deletes the account alone.
  assert.deepEqual(lab('open', { kinds: null }).list()?.deletable, [])
  assert.deepEqual(labRemovals({ removals: [], kinds: ['account', 'run', 'portfolio', 7, 'toString'] })?.deletable, ['run'])
  assert.deepEqual(labRemovals({ removals: [], kinds: 'thesis' })?.deletable, [])
})

const row = { id: '44444444-4444-4444-8444-444444444444', kind: 'thesis', target_id: THESIS, title: 'Winners keep winning', number: null, asked_at: '2026-12-24T08:00:00Z', erase_after: '2027-01-23T08:00:00Z', state: 'waiting', parent_deleted: false }

test('the Lab lists its own things alone, newest first, and never the account’s request', () => {
  const account = { id: 'a', kind: 'account', target_id: null, title: null, number: null, asked_at: '2026-12-25T08:00:00Z', erase_after: '2027-01-24T08:00:00Z', state: 'waiting', parent_deleted: false }
  const other = { ...row, id: 'p', kind: 'portfolio' }
  const list = labRemovals({ removals: [account, other, row, { ...row, id: 'r', kind: 'run', number: 2, parent_deleted: true }, { ...row, id: 'e', state: 'erasing' }, { ...row, id: 'u', state: 'undone' }], kinds: ALL })
  assert.deepEqual(list?.deleted.map(({ id }) => id), [row.id, 'r'])
  // While the account itself waits to be deleted the Lab has nothing to say about it.
  assert.deepEqual(lab('waiting').list()?.deleted, [])
})

test('a list nobody can read is never an empty one', () => {
  for (const body of [null, {}, [], { removals: null, kinds: ALL }, ...[{ target_id: null }, { state: 'paused' }, { erase_after: 'soon' }, { asked_at: null }, { id: 7 }].map((odd) => ({ removals: [{ ...row, ...odd }], kinds: ALL }))])
    assert.equal(labRemovals(body), undefined, JSON.stringify(body))
  // A row of another part of the site is that part's to read.
  assert.deepEqual(labRemovals({ removals: [{ kind: 'account' }, null], kinds: ALL })?.deleted, [])
})

/* ---------- Words ---------- */

const now = new Date('2026-12-25T12:00:00Z')
const removal = (patch: object = {}) => labRemovals({ removals: [{ ...row, ...patch }], kinds: ALL })!.deleted[0] as LabRemoval

test('a row says what it was, the day it was deleted and the day it goes, from the backend’s own dates', () => {
  assert.deepEqual(deletedRow(removal(), now), { request: row.id, kind: 'thesis', href: `/lab/theses/${THESIS}`, name: 'Winners keep winning', of: null, deleted: 'Thesis · Deleted Dec 24.', gone: 'Gone for good on Jan 23, 2027.', waitsFor: null })
  // The date moves: it is not thirty days after the ask.
  assert.equal(deletedRow(removal({ erase_after: '2027-02-02T08:00:00Z' }), now).gone, 'Gone for good on Feb 2, 2027.')
  // Its thesis's sentence is the same for each of its runs, so a run is named by its number.
  const run = deletedRow(removal({ kind: 'run', number: 3 }), now)
  assert.deepEqual([run.name, run.of, run.deleted, run.href], ['Run 3', 'Winners keep winning', 'Deleted Dec 24.', `/lab/runs/${THESIS}`])
  const set = deletedRow(removal({ kind: 'definition', title: 'My usual settings' }), now)
  assert.deepEqual([set.name, set.of, set.deleted, set.href], ['My usual settings', null, 'Set · Deleted Dec 24.', '/lab/features/sets'])
  assert.equal(deletedRow(removal({ title: null }), now).name, 'Thesis')
})

test('past its day and still there, a row promises no date', () => {
  assert.equal(deletedRow(removal({ erase_after: '2026-12-25T11:59:59Z' }), now).gone, 'It can be erased at any moment.')
})

test('a run whose thesis is deleted too waits for it', async () => {
  const { fetcher, list } = lab()
  const run = await deleted('run', RUN, fetcher)
  assert.equal(deletedRow(list()!.deleted[0]).waitsFor, null)
  const thesis = await deleted('thesis', THESIS, fetcher)
  assert.deepEqual(list()?.deleted.map((each) => [each.kind, deletedRow(each).waitsFor]), [['thesis', null], ['run', 'Bring back its thesis first.']])
  assert.deepEqual(await bringBack(run, fetcher), { state: 'refused', reason: 'parent_deleted', text: 'Bring back its thesis first.' })
  await bringBack(thesis, fetcher)
  assert.equal((await bringBack(run, fetcher)).state, 'done')
})

test('the dialog says all that goes, for how long it can come back, and what does not', () => {
  const titles = ([['run', 0, 0], ['run', 0, 1], ['thesis', 0, 0], ['thesis', 1, 0], ['thesis', 3, 0], ['thesis', 1, 1], ['thesis', 3, 1], ['thesis', 3, 2]] as const)
    .map(([kind, runs, models]) => stateCopy('lab.delete-confirm', { list: whatGoes(kind, runs, models) }).title)
  assert.deepEqual(titles, ['Delete this run', 'Delete this run and its model', 'Delete this thesis', 'Delete this thesis and its run', 'Delete this thesis and its runs', 'Delete this thesis, run and model', 'Delete this thesis, runs and model', 'Delete this thesis, runs and models'])
  for (const title of titles) assert.ok(title.split(' ').length <= 6, title)
  // In the sentence a screen reader is given, not in the small note a narrow dialog leaves out.
  const copy = stateCopy('lab.delete-confirm', { list: 'run' })
  assert.deepEqual([copy.description, copy.note, copy.primary, copy.secondary], ['Kept in Recently deleted for 30 days; tries still count and coins stay spent.', undefined, 'Delete', 'Cancel'])
  // Before the backend answers there is no date to say.
  assert.doesNotMatch(readRepoFile('components/model-lab/DeleteAction.tsx'), /new Date|Date\.|format-date/)
})

test('every sentence is short and plain', () => {
  for (const line of [...Object.values(REMOVAL_REFUSED), ...Object.values(REMOVAL_SAID)]) {
    for (const sentence of line.split(/[.!?](?:\s|$)/)) assert.ok(sentence.split(/\s+/).filter(Boolean).length <= 12, sentence)
    assert.match(line, /\.$/)
    assert.doesNotMatch(line, /[—–';]|\b(?:we|sorry|please|error|server|request id)\b/i, line)
  }
})

/* ---------- Every answer ---------- */

test('each refusal says its own reason, and pressing again is not offered', async () => {
  for (const [kind, id, reason] of [['run', RUN, 'run_active'], ['run', RUN, 'run_model_proposed'], ['thesis', THESIS, 'thesis_run_active'], ['thesis', THESIS, 'thesis_model_proposed']] as const) {
    const { fetcher, list } = lab('open', { things: [{ id, kind, title: 'x', refuses: reason }] })
    assert.deepEqual(await deleteThing(kind, id, fetcher), { state: 'refused', reason, text: REMOVAL_REFUSED[reason] })
    assert.deepEqual(list()?.deleted, [])
  }
  assert.deepEqual(await deleteThing('run', RUN, lab('read_only').fetcher), { state: 'refused', reason: 'read_only_role', text: 'Your role can only read.' })
  assert.deepEqual(await deleteThing('run', RUN, lab('often').fetcher), { state: 'refused', reason: 'too_many_today', text: 'Too many deletions today. Try again tomorrow.' })
})

test('a run that is refused can be waiting for its hold-out, which is a job of its own', () => {
  assert.equal(REMOVAL_REFUSED.run_active, 'The run, or its hold-out, is still queued or running. Cancel it or wait, then delete.')
  assert.equal(REMOVAL_REFUSED.thesis_run_active, 'One of its runs or hold-outs is still queued or running. Cancel it or wait, then delete.')
})

test('what is already gone reads as deleted, with nothing to press', async () => {
  const { fetcher } = lab()
  assert.deepEqual(await deleteThing('run', SET, fetcher), { state: 'done', text: 'Already deleted.', request: null })
  // Hidden with its thesis.
  await deleted('thesis', THESIS, fetcher)
  assert.deepEqual(await deleteThing('run', RUN, fetcher), { state: 'done', text: 'Already deleted.', request: null })
})

test('once the erase begins nothing can be brought back, and the page says so', async () => {
  const { backend, fetcher, list } = lab()
  const way = await deleted('thesis', THESIS, fetcher)
  backend.erase(way.request)
  assert.deepEqual(list()?.deleted, [])
  assert.deepEqual(await bringBack(way, fetcher), { state: 'refused', reason: 'erasing', text: 'It is being erased and can’t come back.' })
  assert.deepEqual(await bringBack({ ...way, request: SET }, fetcher), { state: 'refused', reason: 'gone', text: 'It was already brought back or erased.' })
})

test('an answer that settles nothing is never said to have worked, and can be asked again', async () => {
  const way: Way = { request: row.id, kind: 'thesis' }
  const answers: Array<[() => Response, 'refused' | 'failed', string]> = [
    [() => { throw new TypeError('fetch failed') }, 'failed', REMOVAL_SAID.unknown],
    [() => new Response('<html>', { status: 502 }), 'failed', REMOVAL_SAID.unknown],
    [() => new Response(null, { status: 503 }), 'failed', REMOVAL_SAID.unavailable],
    [() => new Response(null, { status: 401 }), 'failed', REMOVAL_SAID.signedOut],
    [() => new Response(null, { status: 429, headers: { 'Retry-After': '17' } }), 'failed', REMOVAL_SAID.tooFast],
    [() => new Response(null, { status: 429, headers: { 'Retry-After': '86400' } }), 'refused', REMOVAL_SAID.tooManyToday],
    // A reason nobody named here is never another reason's sentence, nor the backend's own text.
    ...[{ detail: { reason: 'something_new' } }, { detail: { reason: 'toString' } }, { detail: 'private text' }, { error: 'x' }, null].map((body): [() => Response, 'refused', string] => [() => Response.json(body, { status: 409 }), 'refused', REMOVAL_SAID.other]),
    // A known reason under a status that never carries it is not that refusal.
    [() => Response.json({ detail: { reason: 'run_active' } }, { status: 500 }), 'failed', REMOVAL_SAID.unknown],
    [() => Response.json({ detail: { reason: 'run_active' } }, { status: 400 }), 'refused', REMOVAL_SAID.other],
  ]
  for (const [answer, state, text] of answers) {
    for (const outcome of [await deleteThing('thesis', THESIS, async () => answer()), await bringBack(way, async () => answer())]) {
      assert.ok('reason' in outcome, text)
      assert.deepEqual([outcome.state, outcome.text], [state, text])
    }
  }
  // Said to be fine, but not to be back.
  assert.equal((await bringBack(way, async () => Response.json({ ...row, state: 'waiting' }))).state, 'failed')
  // Deleted, by an answer with no request to take back: said, without a button that could not work.
  assert.deepEqual(await deleteThing('thesis', THESIS, async () => new Response(null, { status: 201 })), { state: 'done', text: 'Thesis deleted.', request: null })
})

test('an ask that hangs is given up, and an account closed meanwhile leaves for its own page', async (t) => {
  const limit = t.mock.method(AbortSignal, 'timeout')
  const signals: unknown[] = []
  const ask = (answer: () => Response): Fetcher => async (path, init) => { signals.push(init?.signal); return answer() }
  await deleteThing('run', RUN, ask(() => new Response(null, { status: 503 })))
  await bringBack({ request: row.id, kind: 'run' }, ask(() => new Response(null, { status: 503 })))
  assert.deepEqual(limit.mock.calls.map((call) => call.arguments[0]), [40_000, 40_000])
  assert.deepEqual(signals, limit.mock.calls.map((call) => call.result))

  const visited: string[] = []
  Object.assign(globalThis, { window: { location: { assign: (to: string) => visited.push(to), replace: (to: string) => visited.push(to) } } })
  t.after(() => { delete (globalThis as { window?: unknown }).window })
  const closing = ask(() => Response.json({ detail: 'account_closing' }, { status: 403 }))
  for (const act of [deleteThing('run', RUN, closing), bringBack({ request: row.id, kind: 'run' }, closing)]) {
    // It never answers, so nothing is said on the page that is being left.
    assert.equal(await Promise.race([act, new Promise((wait) => setTimeout(wait, 20, 'no answer'))]), 'no answer')
  }
  assert.deepEqual(visited, ['/account/closing', '/account/closing'])
})

test('the account’s row, older and shorter, is still read', () => {
  assert.deepEqual(parseRemoval({ id: 'r', kind: 'account', asked_at: row.asked_at, erase_after: row.erase_after, state: 'waiting' }), {
    id: 'r', kind: 'account', targetId: null, title: null, number: null, askedAt: row.asked_at, eraseAfter: row.erase_after, state: 'waiting', parentDeleted: false,
  })
})

/* ---------- The Lab's own source ---------- */

/** A `BackendSource` over the real platform client whose fetch answers `status` with `body`. */
function source(status: number, body: unknown) {
  const calls: string[] = []
  const fetcher = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = new URL(String(input))
    calls.push(`${init?.method ?? 'GET'} ${url.pathname}${url.search}`)
    return Response.json(body, { status })
  }) as typeof fetch
  const request = createPlatformClient({ baseUrl: 'http://localhost', getToken: async () => 'token', fetcher })
  const Ctor = BackendSource as unknown as new (s: unknown) => BackendSource
  return { src: new Ctor({ request, account: { id: SET }, clerkUserId: 'user_x', userId: SET }), calls }
}
const isLabError = (code: string) => (error: unknown) => error instanceof ModelLabError && error.code === code

test('the page reads the whole site’s list, which names no account', async () => {
  const { src, calls } = source(200, { removals: [row], kinds: ALL })
  assert.deepEqual((await src.removals()).deleted.map(({ id }) => id), [row.id])
  assert.deepEqual(calls, ['GET /v1/removals'])
  for (const [status, code] of [[404, 'not-found'], [503, 'unavailable'], [500, 'upstream'], [403, 'forbidden']] as const) await assert.rejects(source(status, { detail: null }).src.removals(), isLabError(code), code)
  await assert.rejects(source(200, { removals: [{ ...row, state: 'paused' }] }).src.removals(), isLabError('upstream'))
})

test('the Lab’s older way to delete is gone, from the site’s route and from its client', async () => {
  const answer = await handleModelLabRequest(new FixtureSource(), { method: 'POST', parts: ['removals'], body: { kind: 'run', id: RUN }, idempotencyKey: null })
  assert.equal(answer.status, 404)
  const client = createPlatformClient({ baseUrl: 'https://api.example.com', getToken: async () => 'fixture', fetcher: async () => new Response('{}') })
  await assert.rejects(client('/model-lab/removals', { method: 'POST', body: { kind: 'run', id: RUN } }), (e: unknown) => e instanceof PlatformError && e.status === 404)
})

/* ---------- The made-up world of the browser specs ---------- */

const ONE = testId('one-5')
const WINNERS = specId('winners')
const CHEAP = specId('cheap')
const fixture = (patch: Partial<FixtureState> = {}) => new FixtureSource({ ...DEFAULT_FIXTURE_STATE, ...patch })
/** The browser over that world: the platform route hands it the request (`app/api/platform`). */
const over = (patch: Partial<FixtureState> = {}): Fetcher => async (path, init = {}) => {
  const answer = await fixture(patch).answerRemoval(path.split('/').slice(4), init.body ? JSON.parse(String(init.body)) : undefined)
  assert.ok(answer, path)
  return answer
}

beforeEach(() => resetFixtureWorld())

/** Everything the Lab's pages read of these theses, so that back means exactly as it was. */
async function everything() {
  const src = fixture()
  const theses = await src.listTheses()
  return JSON.stringify({
    theses, details: await Promise.all(theses.map(({ id }) => src.getThesis(id))), models: await src.listModels(), runs: await src.listRuns({ job: 'beat', limit: 100 }),
    results: await Promise.all([ONE, testId('one-3'), resultsId('set-1')].map((id) => src.getTestResults(id).catch((error: ModelLabError) => error.code))),
  })
}

test('fixtures: a deleted run is gone from its thesis, its results and the run index, and comes back as it was', async () => {
  const before = await everything()
  const { tests } = await fixture().getThesis(WINNERS)
  const way = await deleted('run', ONE, over())
  const after = await fixture().getThesis(WINNERS)
  assert.deepEqual(after.tests.map(({ id }) => id), tests.map(({ id }) => id).filter((id) => id !== ONE))
  await assert.rejects(fixture().getTestResults(ONE), isLabError('not-found'))
  assert.ok(!(await fixture().listRuns({ job: 'beat', thesisId: WINNERS })).items.some((item) => item.testId === ONE))
  const [listed] = (await fixture().removals()).deleted
  assert.deepEqual([listed.kind, listed.number, listed.title], ['run', tests.length - tests.findIndex(({ id }) => id === ONE), after.summary.statement])
  assert.equal((await bringBack(way, over())).state, 'done')
  assert.equal(await everything(), before)
  assert.deepEqual((await fixture().removals()).deleted, [])
})

test('fixtures: a deleted thesis leaves every list with its runs and its model, and comes back with them', async () => {
  const before = await everything()
  const runs = (await fixture().getThesis(CHEAP)).tests.map(({ id }) => id)
  const model = fixtureModelId('cheap-one')
  assert.ok(runs.length > 0)
  const way = await deleted('thesis', CHEAP, over())
  assert.ok(!(await fixture().listTheses()).some(({ id }) => id === CHEAP))
  for (const gone of [fixture().getThesis(CHEAP), fixture().getModel(model), ...runs.map((id) => fixture().getTestResults(id))]) await assert.rejects(gone, isLabError('not-found'))
  assert.ok(!(await fixture().listModels()).some(({ id }) => id === model))
  assert.ok((await fixture().listTheses()).some(({ id }) => id === WINNERS))
  assert.ok((await fixture().listModels()).some(({ id }) => id === fixtureModelId('winners-one')))
  await bringBack(way, over())
  assert.equal(await everything(), before)
})

test('fixtures: a run deleted before its thesis waits for it, and both come back', async () => {
  const before = await everything()
  const run = await deleted('run', ONE, over())
  const thesis = await deleted('thesis', WINNERS, over())
  assert.deepEqual((await fixture().removals()).deleted.map((each) => [each.kind, each.parentDeleted]), [['thesis', false], ['run', true]])
  assert.equal((await bringBack(run, over()) as { reason?: string }).reason, 'parent_deleted')
  await bringBack(thesis, over())
  await bringBack(run, over())
  assert.equal(await everything(), before)
})

test('fixtures: no two deleted runs of a thesis share a number, whatever the order', async () => {
  const { tests } = await fixture().getThesis(WINNERS)
  const number = (id: string) => tests.length - tests.findIndex((run) => run.id === id)
  const order = [tests[2], tests[0], tests[3], tests[1]].map(({ id }) => id)
  for (const id of order) await deleted('run', id, over())
  assert.deepEqual((await fixture().removals()).deleted.map((each) => each.number).reverse(), order.map(number))
})

test('fixtures: a run whose model is proposed refuses until the proposal is withdrawn', async () => {
  const model = fixtureModelId('winners-set')
  const src = fixture()
  const consent = await src.proposeConsent()
  assert.equal((await src.proposeModel(model, { consentTextVersion: consent.version, consentTextSha256: consent.sha256 } as never)).outcome, 'proposed')
  assert.equal((await deleteThing('run', resultsId('set-1'), over()) as { reason?: string }).reason, 'run_model_proposed')
  assert.ok((await fixture().listModels()).some(({ id }) => id === model))
  await src.withdrawModel(model)
  await deleted('run', resultsId('set-1'), over())
  await assert.rejects(fixture().getModel(model), isLabError('not-found'))
})

test('fixtures: a run is deleted by its test id in every state that has ended', async () => {
  const src = fixture({ run: 'queued' })
  const draft = { sentence: (await src.getThesis(WINNERS)).summary.sentence, assets: ['AAPL', 'MSFT'], rigor: 'standard', values: defaultValues(), families: ['Momentum'], diagnostics: { scout: false, decay: false, robust: false, lookahead: false }, reuseTestId: null, thesisId: WINNERS, registerCandidate: false }
  const run = await src.submitRun(draft as never, 'run-removal-0001')
  assert.ok(run.testId && run.testId !== run.id && run.resultTestId === null)
  assert.equal((await deleteThing('run', run.testId, over({ run: 'queued' })) as { reason?: string }).reason, 'run_active')
  assert.equal((await deleteThing('thesis', WINNERS, over({ run: 'queued' })) as { reason?: string }).reason, 'thesis_run_active')
  // Its job's id names nothing here.
  assert.deepEqual(await deleteThing('run', run.id, over({ run: 'queued' })), { state: 'done', text: 'Already deleted.', request: null })
  assert.equal((await src.getRun(run.id)).state, 'queued')
  await src.cancelRun(run.id)
  const way = await deleted('run', run.testId, over())
  await assert.rejects(src.getRun(run.id), isLabError('not-found'))
  await bringBack(way, over())
  assert.equal((await src.getRun(run.id)).state, 'cancelled')
})

test('fixtures: a deleted thesis takes no run until it is brought back', async () => {
  const src = fixture()
  const draft = { sentence: (await src.getThesis(WINNERS)).summary.sentence, assets: ['AAPL', 'MSFT'], rigor: 'standard', values: defaultValues(), families: ['Momentum'], diagnostics: { scout: false, decay: false, robust: false, lookahead: false }, reuseTestId: null, thesisId: WINNERS, registerCandidate: false }
  const way = await deleted('thesis', WINNERS, over())
  await assert.rejects(src.submitRun(draft as never, 'run-removal-0002'), isLabError('not-found'))
  await bringBack(way, over())
  assert.equal((await src.submitRun(draft as never, 'run-removal-0002')).thesisId, WINNERS)
})

test('fixtures: the period a deleted run opened stays opened, and no longer says by which run', async () => {
  const kept = fixture({ holdout: 'kept', plan: 'internal' })
  const variant = (await kept.getTestResults(ONE)).kept!.variantId
  assert.equal((await kept.openHoldOut(ONE, variant)).outcome, 'opened')
  const way = await deleted('run', ONE, over())
  const other = (await kept.getTestResults(testId('one-1'))).holdOut
  assert.equal(other.status, 'opened')
  assert.deepEqual([other.opened?.testId, other.opened?.variantId, other.opened?.keepIndex], [null, null, null])
  await bringBack(way, over())
  assert.equal((await kept.getTestResults(ONE)).holdOut.opened?.testId, ONE)
})

test('fixtures: every preview answer is one the page knows, and none changes the world', async () => {
  const before = await everything()
  for (const [remove, reason] of [['busy', 'run_active'], ['proposed', 'run_model_proposed'], ['read-only', 'read_only_role'], ['often', 'too_many_today'], ['fail', 'unavailable'], ['off', 'unavailable'], ['signed-out', 'signed_out']] as const)
    assert.equal((await deleteThing('run', ONE, over({ remove })) as { reason?: string }).reason, reason, remove)
  assert.deepEqual((await fixture({ remove: 'off' }).removals()).deletable, [])
  await assert.rejects(fixture({ remove: 'unread' }).removals(), isLabError('upstream'))
  // What is being erased is in the list no more, as on the platform.
  const way = await deleted('run', ONE, over())
  assert.deepEqual((await fixture({ remove: 'erasing' }).removals()).deleted, [])
  assert.equal((await bringBack(way, over({ remove: 'erasing' })) as { reason?: string }).reason, 'erasing')
  await bringBack(way, over())
  assert.equal(await everything(), before)
  // The account's own request is not this world's to answer.
  assert.equal(await fixture().answerRemoval([], { kind: 'account' }), null)
  assert.equal(await fixture().answerRemoval([SET, 'undo'], undefined), null)
})
