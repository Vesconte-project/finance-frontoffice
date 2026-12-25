import assert from 'node:assert/strict'
import test from 'node:test'
import vm from 'node:vm'
import { normalizePayload } from '../lib/analytics-events'
import { BackendSource } from '../lib/model-lab/backend-source'
import { handleModelLabRequest } from '../lib/model-lab/bff'
import { platformBody } from '../lib/model-lab/case'
import { ModelLabError, type Draft } from '../lib/model-lab/contract'
import { ARRIVAL_KEY, ARRIVAL_PATH, LINK_SCRIPT, WAITING_KEY, keepArrival, linkRefusal, parseOpenedLink, readArrivals, type LinkOutcome } from '../lib/model-lab/draft-link'
import { PREPARED_LINK } from '../lib/model-lab/fixtures/prepared'
import { DEFAULT_FIXTURE_STATE, FixtureSource } from '../lib/model-lab/fixtures/source'
import { createPlatformClient } from '../lib/platform-client'

/* Prepared tests in the composer (docs/features/model-lab-composer.md). Whether they are open to a reader is the backend's answer: tests/personal-routes.test.mjs. */

/* ---------- the platform's answer: finance-backend docs/model-lab-api.md, its written examples ---------- */

const EXAMPLE_LINK = 'https://vesconte.com/lab/new#v=1&r=067c9373&outcome=outperform&stocks=AAPL,MSFT,NVDA&days=20&measures=Momentum&set.confidence_percent=55,60&c=a49b7a'
const EXAMPLE = {
  job: 'outperform',
  draft: {
    sentence: { who: 'momentum', universe: 'picks', does: 'outperform', benchmark: 'market', condition: 'any', horizons: [20], gains: [5], losses: [3] },
    assets: ['AAPL', 'MSFT', 'NVDA'],
    rigor: 'standard',
    values: {
      history: [3], horizon: [20], model: ['gbm'], label: ['outperform'], gain: [5], loss: [3], train: [504], test: [63], embargo: [5], lag: [1], alpha: [1],
      trees: [300], calib: ['none'], regime: ['any'], conf: [55, 60], exitgap: [50], smooth: [5], minhold: [0], cool: [0], decay: ['ignore'], sizing: ['constant'],
      maxexp: [100], cost: [5], slip: [2], exec: ['next_close'], bench: ['market'], pmode: ['target'], cash: ['scale'],
    },
    families: ['Momentum'],
    diagnostics: { scout: false, decay: true, robust: true, lookahead: true },
    reuse_test_id: null,
    thesis_id: null,
    register_candidate: false,
    hyper: { catalogue: 1, preset: 'prudent', values: {} },
  },
}
const ACCOUNT = '00000000-0000-0000-0000-000000000001'

function platform(status: number, body: unknown, headers: Record<string, string> = {}) {
  const calls: { path: string; body: unknown }[] = []
  const fetcher = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = new URL(String(input))
    calls.push({ path: url.pathname + url.search, body: JSON.parse(String(init?.body)) })
    return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', ...headers } })
  }) as typeof fetch
  const session = { request: createPlatformClient({ baseUrl: 'http://localhost', getToken: async () => 'token', fetcher }), account: { id: ACCOUNT }, clerkUserId: 'user_x', userId: ACCOUNT }
  const Ctor = BackendSource as unknown as new (s: typeof session) => BackendSource
  return { src: new Ctor(session), calls }
}

test('the written example opens whole, and goes back out in the same keys', async () => {
  const { src, calls } = platform(200, EXAMPLE)
  const out = await src.openLink(EXAMPLE_LINK)
  // The link goes in the body, never in the address.
  assert.deepEqual(calls, [{ path: '/v1/model-lab/drafts/open', body: { account_id: ACCOUNT, link: EXAMPLE_LINK } }])
  assert.ok(out.outcome === 'ready')
  assert.deepEqual(platformBody({ ...out.draft }), EXAMPLE.draft)
})

test('each written refusal is read with its reason; any other answer is an error', async () => {
  for (const detail of [{ reason: 'link_damaged' }, { reason: 'link_out_of_date' }, { reason: 'too_many_tests' }]) {
    assert.deepEqual(await platform(409, { detail }).src.openLink('v=1'), { outcome: 'refused', reason: detail.reason, count: null, positions: [] })
  }
  assert.deepEqual(await platform(409, { detail: { reason: 'unknown_symbol', count: 2, positions: [1, 3] } }).src.openLink('v=1'), { outcome: 'refused', reason: 'unknown_symbol', count: 2, positions: [1, 3] })
  assert.equal(linkRefusal(409, { reason: 'something_else' }), null)
  for (const [status, code] of [[409, 'conflict'], [401, 'unauthenticated'], [404, 'not-found'], [422, 'invalid'], [503, 'unavailable']] as const) {
    await assert.rejects(platform(status, { detail: 'x' }).src.openLink('v=1'), (e) => e instanceof ModelLabError && e.code === code)
  }
  await assert.rejects(platform(429, {}, { 'Retry-After': '60' }).src.openLink('v=1'), (e) => e instanceof ModelLabError && e.code === 'rate-limited' && e.retryAfter === 60)
})

test('a draft bound to a thesis, a run or a candidate is not a link\'s; one this site cannot send is out of date', () => {
  const id = '3f2b8c1e-6d4a-4b7e-9c10-2a5d7e8f9b01'
  for (const over of [{ thesis_id: id }, { reuse_test_id: id }, { register_candidate: true }]) assert.throws(() => parseOpenedLink({ ...EXAMPLE, draft: { ...EXAMPLE.draft, ...over } }))
  assert.throws(() => parseOpenedLink({ ...EXAMPLE, job: 'rise' }))
  assert.throws(() => parseOpenedLink({}))
  assert.equal((parseOpenedLink({ ...EXAMPLE, draft: { ...EXAMPLE.draft, rigor: 'extreme' } }) as { reason?: string }).reason, 'link_out_of_date')
})

test('the browser route sends the link on, and a feature closed to the reader is the platform\'s 404', async () => {
  const open = (qa: 'open' | 'closed', body: unknown) => handleModelLabRequest(new FixtureSource({ ...DEFAULT_FIXTURE_STATE, qa }), { method: 'POST', parts: ['drafts', 'open'], body, idempotencyKey: null })
  assert.equal((await open('closed', { link: PREPARED_LINK })).status, 404)
  const opened = await open('open', { link: PREPARED_LINK })
  assert.equal(opened.status, 200)
  assert.equal((opened.body as LinkOutcome).outcome, 'ready')
  for (const body of [{}, { link: '' }, { link: 7 }, { link: 'v'.repeat(8_001) }]) assert.equal((await open('open', body)).status, 422)
  // The real source asks the platform whatever the site believes, and passes its 404 on.
  const { src, calls } = platform(404, { detail: 'Not Found' })
  assert.equal((await handleModelLabRequest(src, { method: 'POST', parts: ['drafts', 'open'], body: { link: PREPARED_LINK }, idempotencyKey: null })).status, 404)
  assert.equal(calls.length, 1)
})

/* ---------- in the tab ---------- */

function storage(entries: Record<string, unknown> = {}) {
  const held = new Map(Object.entries(entries).map(([key, value]) => [key, JSON.stringify(value)]))
  return { held, getItem: (key: string) => held.get(key) ?? null, setItem: (key: string, value: string) => void held.set(key, value), removeItem: (key: string) => void held.delete(key) }
}

/** Runs the inline script on an address: what it stored, the address it left, and where it went. */
function arrive(address: string, blocked = false) {
  const { origin, pathname, search, hash } = new URL(address, 'https://vesconte.com')
  const store = storage()
  const steps: string[] = []
  const window = {
    location: { origin, pathname, search, hash, replace: (to: string) => steps.push(`go ${to}`) },
    get sessionStorage() {
      if (blocked) throw new Error('blocked')
      return store
    },
    history: { replaceState: (_: unknown, __: string, to: string) => steps.push(`clean ${to}`) },
  }
  // Nothing of the module is there: the text stands alone.
  vm.runInNewContext(LINK_SCRIPT, { window, URL, URLSearchParams })
  const waiting = store.held.get(WAITING_KEY)
  return { steps, link: waiting ? (JSON.parse(waiting) as { link: string }).link : null }
}

test('the script stores the test, cleans the address, and only then moves on', () => {
  assert.deepEqual(arrive(`/lab/new#${PREPARED_LINK}`), { steps: ['clean /lab/new', `go ${ARRIVAL_PATH}`], link: PREPARED_LINK })
  assert.deepEqual(arrive(`${ARRIVAL_PATH}#${PREPARED_LINK}`), { steps: [`clean ${ARRIVAL_PATH}`, `go ${ARRIVAL_PATH}`], link: PREPARED_LINK })
  // An address with a start of its own keeps it, and the link is dropped.
  for (const own of ['idea=x', 'job=rise', 'thesis=x', 'reuse=x', 'edit=1', 'again=x']) assert.deepEqual(arrive(`/lab/new?${own}#${PREPARED_LINK}`), { steps: [`clean /lab/new?${own}`], link: null })
  // The address is cleaned even where the browser keeps nothing.
  assert.deepEqual(arrive(`/lab/new#${PREPARED_LINK}`, true).steps[0], 'clean /lab/new')
  // A link rewritten on its way is still taken out of the address, as it came: the platform judges it.
  const pairs = PREPARED_LINK.split('&')
  for (const link of [encodeURIComponent(PREPARED_LINK), `%20${PREPARED_LINK}`, [...pairs.slice(1), pairs[0]].join('&'), pairs.slice(1).join('&'), PREPARED_LINK.replace('v=1', 'V=1'), 'stocks%3dFXA1']) {
    assert.deepEqual(arrive(`/lab/new#${link}`), { steps: ['clean /lab/new', `go ${ARRIVAL_PATH}`], link }, link)
  }
  // A mail program may encode it twice.
  assert.equal(arrive(`/lab/new#${encodeURIComponent(encodeURIComponent(PREPARED_LINK))}`).steps.at(-1), `go ${ARRIVAL_PATH}`)
  // What another service put after # is no test: the address is cleaned, and the page asked for opens.
  for (const other of ['utm_source=x', '/?redirect_url=x', '__clerk_status=ok', 'a%3Db', 'holidays=3']) {
    assert.deepEqual(arrive(`/lab/new?step=stocks#${other}`), { steps: ['clean /lab/new?step=stocks'], link: null }, other)
  }
  for (const other of ['/lab/new', '/lab/new#costs', '/lab#v=1', '/stocks/FXA1#v=1&r=x']) assert.deepEqual(arrive(other), { steps: [], link: null })
})

test('at the sign-in the script keeps the test for the way back to the composer, and leaves everything else alone', () => {
  const signIn = (back: string, hash = PREPARED_LINK, path = '/sign-in') => arrive(`${path}?redirect_url=${encodeURIComponent(back)}#${hash}`)
  const forward = `go /sign-in?redirect_url=${encodeURIComponent(ARRIVAL_PATH)}`
  for (const back of ['/lab/new', ARRIVAL_PATH, '/lab/new?step=stocks', 'https://vesconte.com/lab/new']) {
    assert.deepEqual(signIn(back), { steps: [`clean /sign-in?redirect_url=${encodeURIComponent(back)}`, forward], link: PREPARED_LINK }, back)
  }
  assert.equal(signIn('/lab/new', PREPARED_LINK, '/sign-in/factor-one').steps[1], forward)
  // A start of its own wins there too: it is what the sign-in comes back to.
  assert.deepEqual(signIn('/lab/new?job=rise'), { steps: ['clean /sign-in?redirect_url=%2Flab%2Fnew%3Fjob%3Drise'], link: null })
  // Where the browser keeps nothing, the address is clean and the way back is the same.
  const blocked = arrive(`/sign-in?redirect_url=%2Flab%2Fnew#${PREPARED_LINK}`, true)
  assert.deepEqual(blocked, { steps: ['clean /sign-in?redirect_url=%2Flab%2Fnew', forward], link: null })
  // What the sign-in itself puts after #, another way back, another site's address, or none.
  assert.deepEqual(signIn('/lab/new', '/factor-one?__clerk_status=ok'), { steps: [], link: null })
  for (const back of ['/lab', '/stocks/FXA1', 'https://other.example/lab/new', '//other.example/lab/new', 'https://', '']) assert.deepEqual(signIn(back), { steps: [], link: null }, back)
  assert.deepEqual(arrive(`/sign-in#${PREPARED_LINK}`), { steps: [], link: null })
  assert.deepEqual(arrive(`/sign-up?redirect_url=%2Flab%2Fnew#${PREPARED_LINK}`), { steps: [], link: null })
})

const NOW = 1_800_000_000_000
const HOUR = 3_600_000
const draft = (parseOpenedLink(EXAMPLE) as { draft: Draft }).draft

test('the open test and its changes are read back by the same person, for twelve hours', () => {
  const kept = { link: 'v=1&a', at: NOW, userId: 'one', edited: { ...draft, assets: ['AAPL'] } }
  const store = storage()
  keepArrival(store, kept)
  assert.deepEqual(readArrivals(store, 'one', NOW + 11 * HOUR), { current: kept, waiting: null })
  assert.equal(readArrivals(store, 'one', NOW + 12 * HOUR).current, null)
  assert.equal(store.held.size, 0)
  keepArrival(store, kept)
  assert.equal(readArrivals(store, 'two', NOW).current, null)
  assert.equal(store.held.size, 0)
})

test('the changes keep the name of the list their stocks came from, and nothing else does', () => {
  const kept = { link: 'v=1&a', at: NOW, userId: 'one', edited: draft, list: 'my watchlist' }
  const store = storage()
  keepArrival(store, kept)
  assert.deepEqual(readArrivals(store, 'one', NOW).current, kept)
  for (const other of [{ ...kept, edited: null }, { ...kept, list: 'x'.repeat(81) }, { ...kept, list: 7 }]) {
    const { list, ...rest } = other
    assert.ok(list)
    assert.deepEqual(readArrivals(storage({ [ARRIVAL_KEY]: other }), 'one', NOW).current, rest)
  }
})

test('a second link waits; the same link again is the test already open', () => {
  const current = { link: 'v=1&a', at: NOW, userId: 'one', edited: null }
  const store = storage({ [ARRIVAL_KEY]: current, [WAITING_KEY]: { link: 'v=1&b', at: NOW } })
  assert.deepEqual(readArrivals(store, 'one', NOW), { current, waiting: { link: 'v=1&b', at: NOW } })
  // Another person's test is gone, and the link opened since is theirs to open.
  store.setItem(WAITING_KEY, JSON.stringify({ link: 'v=1&b', at: NOW }))
  assert.deepEqual(readArrivals(store, 'two', NOW), { current: null, waiting: { link: 'v=1&b', at: NOW } })
  const same = storage({ [ARRIVAL_KEY]: current, [WAITING_KEY]: { link: 'v=1&a', at: NOW } })
  assert.deepEqual(readArrivals(same, 'one', NOW), { current, waiting: null })
  assert.equal(same.held.has(WAITING_KEY), false)
})

test('a waiting link is of the first signed-in reader who sees it', () => {
  const waiting = { link: 'v=1&b', at: NOW }
  const store = storage({ [WAITING_KEY]: waiting })
  // Opened with no session: whoever signs in finds it, and again after a reload.
  for (let visit = 0; visit < 2; visit++) assert.deepEqual(readArrivals(store, 'one', NOW), { current: null, waiting })
  assert.deepEqual(readArrivals(store, 'two', NOW), { current: null, waiting: null })
  assert.equal(store.held.size, 0)
  assert.deepEqual(readArrivals(store, 'one', NOW), { current: null, waiting: null })
  // It cannot be marked as theirs: they have it now, and nobody after them.
  const full = { ...storage({ [WAITING_KEY]: waiting }), setItem: () => { throw new Error('full') } }
  assert.deepEqual(readArrivals(full, 'one', NOW).waiting, waiting)
  assert.equal(full.held.size, 0)
})

test('an unfinished choice comes back unfinished, never as an older version, and unreadable storage opens nothing', () => {
  const store = storage()
  const arrival = { link: 'v=1&a', at: NOW, userId: 'one', edited: draft }
  keepArrival(store, arrival)
  const unpicked = { ...draft, assets: ['AAPL'], sentence: { ...draft.sentence, benchmark: 'ticker' as const }, values: { ...draft.values, bench: ['ticker'] } }
  keepArrival(store, { ...arrival, edited: unpicked })
  const back = readArrivals(store, 'one', NOW).current!
  assert.deepEqual(JSON.parse(JSON.stringify(back.edited)), unpicked)
  assert.equal(back.lost, undefined)
  // The changes no longer fit in the browser: the last ones that did are not brought back in their place.
  const full = { ...store, setItem: (key: string, value: string) => { if (value.includes('MSFT')) throw new Error('full'); store.setItem(key, value) } }
  keepArrival(full, { ...arrival, edited: { ...draft, assets: ['MSFT'] } })
  assert.deepEqual(readArrivals(store, 'one', NOW).current, { ...arrival, edited: null, lost: true })
  store.setItem(ARRIVAL_KEY, '{')
  assert.deepEqual(readArrivals(store, 'one', NOW), { current: null, waiting: null })
  const old = storage({ [ARRIVAL_KEY]: { ...arrival, edited: { from: 'an older page' } } })
  assert.deepEqual(readArrivals(old, 'one', NOW).current, { ...arrival, edited: null, lost: true })
})

/* ---------- usage statistics ---------- */

test('an address with a test reaches the usage events without it; other addresses are unchanged', () => {
  const href = (value: string) => normalizePayload({ href: value }).href
  assert.equal(href(`/lab/new#${PREPARED_LINK}`), '/lab/new')
  assert.equal(href(`https://vesconte.com/lab/new?from=link#${PREPARED_LINK}`), 'https://vesconte.com/lab/new?from=link')
  assert.equal(href(`/sign-in?redirect_url=${encodeURIComponent(`/lab/new#${PREPARED_LINK}`)}`), '/sign-in?redirect_url=%2Flab%2Fnew')
  assert.equal(href(`https://vesconte.com/sign-in?redirect_url=%2Flab%2Fnew#${PREPARED_LINK}`), 'https://vesconte.com/sign-in?redirect_url=%2Flab%2Fnew')
  assert.equal(href('/pricing#plans'), '/pricing#plans')
})
