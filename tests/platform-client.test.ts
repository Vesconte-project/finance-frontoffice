import assert from 'node:assert/strict'
import { test } from 'node:test'
import {randomBytes} from 'node:crypto'
import { fileAnswer, fileRefusal } from '../lib/file-answer'
import { questionApi, type Send } from '../lib/model-lab/question/api'
import { createPlatformClient, isAccountClosing, isReverificationHint, PlatformError } from '../lib/platform-client'

test('native requests contain only a fresh session token and omit cookies', async () => {
  let count = 0
  const client = createPlatformClient({ baseUrl: 'http://127.0.0.1:18095', getToken: async () => `fresh-${++count}`,
    fetcher: async (url, options) => {
      assert.equal(url, 'http://127.0.0.1:18095/v1/me')
      assert.equal(options?.credentials, 'omit')
      assert.equal(options?.cache, 'no-store')
      assert.equal(options?.redirect, 'error')
      assert.deepEqual(options?.headers, { Authorization: `Bearer fresh-${count}` })
      return new Response('{}')
    } })
  await client('/me'); await client('/me')
  assert.equal(count, 2)
})

test('401 refreshes once; no BFF or service-token fallback', async () => {
  const refresh: unknown[] = []
  let requests = 0
  const client = createPlatformClient({ baseUrl: 'https://api.example.com', getToken: async options => {
    refresh.push(options); return 'session-fixture'
  }, fetcher: async () => { requests++; return new Response('{}', { status: 401 }) } })
  await assert.rejects(client('/me'), (error: unknown) => error instanceof PlatformError && error.status === 401)
  assert.equal(requests, 2)
  assert.deepEqual(refresh, [undefined, { skipCache: true }])
})

test('idempotency key survives session refresh without automatic network retry', async () => {
  let calls = 0
  const client = createPlatformClient({ baseUrl: 'https://api.example.com', getToken: async () => 'fixture',
    fetcher: async (_url, options) => {
      calls++
      assert.equal((options?.headers as Record<string, string>)['Idempotency-Key'], 'checkout-fixture')
      assert.equal(options?.body, '{"account_id":"fixture"}')
      return new Response('{}', { status: calls === 1 ? 401 : 200 })
    } })
  await client('/billing/checkout', { method: 'POST', body: { account_id: 'fixture' }, idempotencyKey: 'checkout-fixture' })
  assert.equal(calls, 2)
})

test('unsafe bases, unsupported routes and missing idempotency never fetch', async () => {
  for (const baseUrl of ['http://api.example.com', `https://${randomBytes(8).toString('hex')}:${randomBytes(8).toString('hex')}@api.example.com`, 'https://api.example.com/path'])
    assert.throws(() => createPlatformClient({ baseUrl, getToken: async () => 'fixture' }), PlatformError)
  const client = createPlatformClient({ baseUrl: 'https://api.example.com', getToken: async () => 'fixture',
    fetcher: async () => { throw Error('must not fetch') } })
  for (const path of ['//other.example.com/me', '/webhooks/stripe', '/admin/me', '/me#fragment', '/me%2fother'])
    await assert.rejects(client(path), PlatformError)
  await assert.rejects(client('/research/jobs', { method: 'POST', body: {} }), PlatformError)
})

test('quota errors preserve safe Retry-After without provider response details', async () => {
  const client = createPlatformClient({ baseUrl: 'https://api.example.com', getToken: async () => 'fixture',
    fetcher: async () => new Response('private-provider-details', { status: 429, headers: { 'Retry-After': '45' } }) })
  await assert.rejects(client('/me'), (error: unknown) => error instanceof PlatformError &&
    error.retryAfter === 45 && !error.message.includes('private-provider'))
})

test('browser native requests use the same-origin BFF with no origin credentials', async () => {
  const client=createPlatformClient({ baseUrl:'same-origin', getToken:async ()=>'synthetic-session',
    fetcher:async (url, options) => {
      assert.equal(url, '/api/platform/me')
      assert.deepEqual(options?.headers, { Authorization:'Bearer synthetic-session' })
      return new Response('{}')
    } })
  await client('/me')
})

test('server native requests add origin transport separately from the session', async () => {
  const client=createPlatformClient({ baseUrl:'https://backend.example.test', getToken:async ()=>'synthetic-session',
    originHeaders:async (url, method) => {
      assert.equal(url.pathname, '/v1/me'); assert.equal(method, 'GET')
      return { 'CF-Access-Client-Id':'synthetic-access-id', 'CF-Access-Client-Secret':'synthetic-access-secret' }
    }, fetcher:async (_url, options) => {
      assert.equal(new Headers(options?.headers).get('authorization'), 'Bearer synthetic-session')
      assert.equal(new Headers(options?.headers).get('CF-Access-Client-Id'), 'synthetic-access-id')
      return new Response('{}')
    } })
  await client('/me')
})

test('the Model Lab routes are a closed list and runs need an idempotency key', async () => {
  const id = '3f2b8c1e-6d4a-4b7e-9c10-2a5d7e8f9b01'
  const seen: string[] = []
  const client = createPlatformClient({ baseUrl: 'https://api.example.com', getToken: async () => 'fixture',
    fetcher: async (url, options) => { seen.push(`${options?.method} ${url}`); return new Response('{}') } })
  for (const path of ['/model-lab/viewer', '/model-lab/theses', `/model-lab/theses/${id}`, `/model-lab/theses/${id}/evidence`,
    `/model-lab/tests/${id}/results`, `/model-lab/tests/${id}/variants/v001`, `/model-lab/runs/${id}`,
    '/model-lab/panels/who-can-join', '/model-lab/features/used-by', '/model-lab/features/evidence', '/model-lab/alerts',
    '/model-lab/admin/shared', '/model-lab/admin/candidates', '/model-lab/settings',
    // Phase 5 (finance-backend #178, #187): models, cards, the consent text, one candidate.
    '/model-lab/models', `/model-lab/models/${id}-v002`, '/model-lab/consents/propose', `/model-lab/admin/candidates/${id}`])
    await client(`${path}?account_id=${id}`)
  assert.equal(seen.length, 18)
  // Compare two runs (finance-backend #156): its sides travel in the query string.
  await client(`/model-lab/compare?account_id=${id}&a=${id}&b=${id}&a_variant=v001&b_variant=v002`)
  assert.equal(seen.length, 19)
  assert.match(seen[18], /^GET https:\/\/api\.example\.com\/v1\/model-lab\/compare\?account_id=.*&a_variant=v001&b_variant=v002$/)
  await client('/model-lab/quotes', { method: 'POST', body: {} })
  await client('/model-lab/runs', { method: 'POST', body: {}, idempotencyKey: 'run-fixture-1' })
  await client(`/model-lab/runs/${id}/cancel`, { method: 'POST', body: {} })
  await client(`/model-lab/theses/${id}/share`, { method: 'POST', body: {} })
  await client(`/model-lab/models/${id}-v002/propose`, { method: 'POST', body: {} })
  await client(`/model-lab/models/${id}-v002/withdraw`, { method: 'POST', body: {} })
  await assert.rejects(client('/model-lab/runs', { method: 'POST', body: {} }), PlatformError)
})

test('every call about a question is in the closed list, to rename one too', async () => {
  const id = '20e9196c-1533-5d97-9d8b-3acd2044f724', sent: string[] = []
  const client = createPlatformClient({ baseUrl: 'https://api.example.com', getToken: async () => 'fixture',
    fetcher: async (url, options) => { sent.push(`${options?.method} ${new URL(String(url)).pathname}`); return new Response('{}') } })
  const send: Send = async (method, path, { body, key }) => { await client(`/model-lab${path}`, { method, body, idempotencyKey: key }); throw Error('sent') }
  const api = questionApi(send), key = 'a-key-of-this-run'
  const calls: Readonly<Record<keyof typeof api, () => Promise<unknown>>> = {
    start: () => api.start(), explore: () => api.explore('currency:euro'), ask: () => api.ask({ question: null, from: null, dropped: [], typed: null, moves: [] }), count: () => api.count(id), measures: () => api.measures({}),
    askForData: () => api.askForData({ text: 'storms', question_id: null }), submit: () => api.submit({ question: null, from: null, cost: 1 }, key), run: () => api.run(id), questionRun: () => api.questionRun(id), cancel: () => api.cancel(id),
    answer: () => api.answer(id), compare: () => api.compare({ testId: id, version: 2 }, { testId: id, version: null }), drawing: () => api.drawing(id), cases: () => api.cases(id), thingsNotUsed: () => api.thingsNotUsed(id), files: () => api.files(id), finalTest: () => api.finalTest(id), runFinalTest: () => api.runFinalTest(id, { version: 1, cost: 1 }, key),
    questions: () => api.questions(), question: () => api.question(id), rename: () => api.rename(id, 'A name'), share: () => api.share(id, true), keep: () => api.keep(id, 1, true),
  }
  for (const [name, call] of Object.entries(calls)) await assert.rejects(call(), /^Error: sent$/, name)
  assert.equal(sent.length, Object.keys(calls).length)
  assert.ok(sent.includes(`PATCH /v1/model-lab/questions/${id}`))
  for (const path of ['/model-lab/runs', `/model-lab/tests/${id}/answer`, '/me', `/ai-research/runs/${id}`]) await assert.rejects(client(path, { method: 'PATCH', body: {} }), (error: unknown) => error instanceof PlatformError && error.status === 404, path)
})

test('Model Lab paths outside the closed list never fetch', async () => {
  const id = '3f2b8c1e-6d4a-4b7e-9c10-2a5d7e8f9b01'
  const client = createPlatformClient({ baseUrl: 'https://api.example.com', getToken: async () => 'fixture',
    fetcher: async () => { throw Error('must not fetch') } })
  for (const path of ['/model-lab', '/model-lab/theses/not-a-uuid', `/model-lab/theses/${id}/other`, '/model-lab/admin/users', '/model-lab/admin/queue', '/model-lab/admin/trends',
    '/model-lab/admin/pipeline/secret', `/model-lab/models/${id}`, `/model-lab/models/${id}-v2`, `/model-lab/models/${id}-v002/card`,
    '/model-lab/consents', '/model-lab/consents/other', '/model-lab/admin/candidates/not-a-uuid', `/model-lab/runs/${id}/results`, `/model-lab/compare/${id}`, '/model-lab/settings/1', '/model-lab/theses/../me', '/model-lab/panels/%2e%2e', '/model-lab/panels/who-can-join/x', '/model-lab/features/used-by/x', '/model-lab/features', '/model-lab/features/evidence/group:ret_20d', '/model-lab/features/evidences'])
    await assert.rejects(client(path), PlatformError)
  await assert.rejects(client(`/model-lab/theses/${id}`, { method: 'DELETE' }), PlatformError)
  await assert.rejects(client(`/model-lab/theses/${id}`, { method: 'PATCH', body: {} }), PlatformError)
  // Thesis notes and the re-test schedule, the saved panels with their model library, and the admin pipeline: the platform never served them.
  for (const path of ['/model-lab/panels', `/model-lab/panels/${id}`, `/model-lab/panels/${id}/today`, '/model-lab/library', '/model-lab/admin/pipeline/panel'])
    await assert.rejects(client(path), PlatformError)
  await assert.rejects(client('/model-lab/panels', { method: 'POST', body: {} }), PlatformError)
  await assert.rejects(client(`/model-lab/theses/${id}/notes`, { method: 'POST', body: {} }), PlatformError)
  for (const path of [`/model-lab/theses/${id}/watch`, `/model-lab/panels/${id}`]) await assert.rejects(client(path, { method: 'PATCH', body: {} }), PlatformError)
  await assert.rejects(client('/model-lab/settings', { method: 'POST', body: {} }), PlatformError)
  // Retired on 04/12 (410 owner_must_propose): an admin no longer puts a model forward.
  await assert.rejects(client('/model-lab/admin/candidates', { method: 'POST', body: {} }), PlatformError)
  await assert.rejects(client(`/model-lab/models/${id}-v002`, { method: 'POST', body: {} }), PlatformError)
})

test('keeping a variant is one closed write, and a refusal carries its detail', async () => {
  const id = '3f2b8c1e-6d4a-4b7e-9c10-2a5d7e8f9b01'
  const seen: string[] = []
  const client = createPlatformClient({ baseUrl: 'https://api.example.com', getToken: async () => 'fixture',
    fetcher: async (url, options) => {
      seen.push(`${options?.method} ${url}`)
      return String(url).includes('/v002/')
        ? new Response(JSON.stringify({ detail: { reason: 'guard_not_evaluated', guards: [{ id: 'traded_after_signal', state: 'not_evaluated', reason: 'signal_execution_timestamps_not_exported' }] } }), { status: 409 })
        : new Response('{}', { status: 201 })
    } })
  await client(`/model-lab/tests/${id}/variants/v001/keep`, { method: 'POST', body: { account_id: id } })
  assert.deepEqual(seen, [`POST https://api.example.com/v1/model-lab/tests/${id}/variants/v001/keep`])
  await assert.rejects(client(`/model-lab/tests/${id}/variants/v002/keep`, { method: 'POST', body: {} }), (error: unknown) =>
    error instanceof PlatformError && error.status === 409 && (error.detail as { reason?: string }).reason === 'guard_not_evaluated')
  // Reads of keep, other variant names and other verbs stay closed.
  for (const [path, method] of [[`/model-lab/tests/${id}/variants/v001/keep`, 'GET'], [`/model-lab/tests/${id}/variants/best/keep`, 'POST'], [`/model-lab/tests/${id}/variants/v001/keep`, 'PATCH']] as const)
    await assert.rejects(client(path, { method, ...(method === 'GET' ? {} : { body: {} }) }), (error: unknown) => error instanceof PlatformError && error.status === 404)
  assert.equal(seen.length, 2)
})

test('opening a hold-out is one closed write, and a refusal carries its detail', async () => {
  const id = '3f2b8c1e-6d4a-4b7e-9c10-2a5d7e8f9b01'
  const seen: string[] = []
  const client = createPlatformClient({ baseUrl: 'https://api.example.com', getToken: async () => 'fixture',
    fetcher: async (url, options) => {
      seen.push(`${options?.method} ${url}`)
      return String(url).includes('/v002/')
        ? new Response(JSON.stringify({ detail: { reason: 'variant_not_kept' } }), { status: 409 })
        : new Response('{}', { status: 201 })
    } })
  await client(`/model-lab/tests/${id}/variants/v001/holdout/open`, { method: 'POST', body: { account_id: id } })
  assert.deepEqual(seen, [`POST https://api.example.com/v1/model-lab/tests/${id}/variants/v001/holdout/open`])
  await assert.rejects(client(`/model-lab/tests/${id}/variants/v002/holdout/open`, { method: 'POST', body: {} }), (error: unknown) =>
    error instanceof PlatformError && error.status === 409 && (error.detail as { reason?: string }).reason === 'variant_not_kept')
  // Reads of it, other verbs, other names and one variant's hold-out on its own stay closed.
  for (const [path, method] of [[`/model-lab/tests/${id}/variants/v001/holdout/open`, 'GET'], [`/model-lab/tests/${id}/variants/v001/holdout/open`, 'PATCH'], [`/model-lab/tests/${id}/variants/best/holdout/open`, 'POST'], [`/model-lab/tests/${id}/variants/v001/holdout`, 'POST'], [`/model-lab/tests/${id}/variants/v001/holdout/close`, 'POST'], [`/model-lab/tests/${id}/holdout`, 'POST'], [`/model-lab/tests/${id}/holdouts`, 'GET']] as const)
    await assert.rejects(client(path, { method, ...(method === 'GET' ? {} : { body: {} }) }), (error: unknown) => error instanceof PlatformError && error.status === 404)
  assert.equal(seen.length, 2)
  // The run's hold-out alone is a read (ENG-504), followed while it waits or runs.
  await client(`/model-lab/tests/${id}/holdout?account_id=${id}`)
  assert.equal(seen[2], `GET https://api.example.com/v1/model-lab/tests/${id}/holdout?account_id=${id}`)
})

test('no usage event passes to the backend', async () => {
  const client = createPlatformClient({ baseUrl: 'https://api.example.com', getToken: async () => 'fixture',
    fetcher: async () => assert.fail('nothing is sent') })
  await assert.rejects(client('/analytics/events', { method: 'POST', body: {} }), (error: unknown) => error instanceof PlatformError && error.status === 404)
})

test('deleting the account is a closed list of one read and two writes, and Clerk’s hint is kept whole', async () => {
  const id = '3f2b8c1e-6d4a-4b7e-9c10-2a5d7e8f9b01'
  const seen: string[] = []
  let answer = new Response('{}')
  const client = createPlatformClient({ baseUrl: 'https://api.example.com', getToken: async () => 'fixture',
    fetcher: async (url, options) => { seen.push(`${options?.method} ${new URL(String(url)).pathname}`); return answer } })
  await client('/removals')
  await client('/removals', { method: 'POST', body: { kind: 'account' } })
  await client(`/removals/${id}/undo`, { method: 'POST' })
  assert.deepEqual(seen, ['GET /v1/removals', 'POST /v1/removals', `POST /v1/removals/${id}/undo`])
  for (const [path, method] of [[`/removals/${id}`, 'GET'], [`/removals/${id}`, 'DELETE'], ['/removals', 'DELETE'], [`/removals/${id}/undo`, 'GET'], ['/removals/all/undo', 'POST'], [`/removals/${id}/erase`, 'POST']] as const)
    await assert.rejects(client(path, { method }), (error: unknown) => error instanceof PlatformError && error.status === 404, `${method} ${path}`)
  assert.equal(seen.length, 3)

  const hint = { clerk_error: { type: 'forbidden', reason: 'reverification-error', metadata: { reverification: 'strict' } } }
  answer = Response.json(hint, { status: 403 })
  await assert.rejects(client('/removals', { method: 'POST', body: { kind: 'account' } }), (error: unknown) => {
    assert.ok(error instanceof PlatformError && isReverificationHint(error.detail) && !isAccountClosing(error))
    assert.deepEqual(error.detail, hint)
    return true
  })
  answer = Response.json({ detail: 'account_closing' }, { status: 403 })
  await assert.rejects(client('/watchlist'), isAccountClosing)
  for (const body of [null, {}, { clerk_error: null }, { clerk_error: { type: 'forbidden' } }, { clerk_error: { type: 'other', reason: 'reverification-error' } }]) assert.equal(isReverificationHint(body), false)
})

test('a file goes on for as long as it needs, and every other answer has its limit', async (t) => {
  const id = '3f2b8c1e-6d4a-4b7e-9c10-2a5d7e8f9b01'
  const signals: AbortSignal[] = []
  const limits = t.mock.method(AbortSignal, 'timeout', () => new AbortController().signal)
  t.mock.timers.enable({ apis: ['setTimeout'] })
  let answer = async () => new Response('bytes')
  const client = createPlatformClient({ baseUrl: 'https://api.example.com', getToken: async () => 'fixture',
    fetcher: async (_url, options) => { signals.push(options!.signal!); return answer() } })
  for (const name of ['question.json', 'answer.json', 'cases.ndjson', 'series.ndjson', 'things.ndjson']) await client(`/model-lab/tests/${id}/files/${name}?account_id=${id}`)
  await client(`/artifacts/${id}/content?account_id=${id}`)
  t.mock.timers.tick(10 * 60_000)
  assert.deepEqual(signals.map((signal) => signal.aborted), Array(6).fill(false))
  assert.equal(limits.mock.callCount(), 0)
  await client(`/model-lab/tests/${id}/files`)
  assert.equal(limits.mock.callCount(), 1)
  // One that does not begin is given up.
  answer = () => new Promise((_, reject) => signals.at(-1)!.addEventListener('abort', () => reject(Error('late'))))
  const waiting = assert.rejects(client(`/artifacts/${id}/content`), (error: unknown) => error instanceof PlatformError && error.status === 502)
  await new Promise(setImmediate)
  t.mock.timers.tick(35_000)
  await waiting
  const before = signals.length
  for (const path of [`/artifacts/${id}/download`, `/model-lab/tests/${id}/files/other.json`, `/model-lab/tests/${id}/files/cases.json`, `/model-lab/tests/${id}/files/`, `/model-lab/tests/${id}/files/../answer`]) await assert.rejects(client(path), (error: unknown) => error instanceof PlatformError && error.status === 404, path)
  assert.equal(signals.length, before)
})

test('a file goes on with what the backend said of it, and no length that its bytes do not have', async () => {
  const sent = { 'Content-Type': 'application/json', 'Content-Disposition': 'attachment; filename="answer.json"', 'Content-Length': '1083', 'X-Content-SHA256': 'aa' }
  const of = (headers: Record<string, string>) => Object.fromEntries(fileAnswer(new Response('{}', { headers })).headers)
  assert.deepEqual(of({ ...sent, 'Server-Timing': 'private' }), { 'cache-control': 'private, no-store', 'content-disposition': sent['Content-Disposition'], 'content-length': '1083', 'content-type': 'application/json', 'x-content-sha256': 'aa', 'x-content-type-options': 'nosniff' })
  assert.equal(of({ ...sent, 'Content-Encoding': 'gzip' })['content-length'], undefined)
})

test('a file that does not come says why, and when to ask again', async () => {
  const said = async (error: unknown) => { const answer = fileRefusal(error); assert.match(answer.headers.get('Content-Type')!, /^text\/plain/); return [answer.status, await answer.text(), answer.headers.get('Retry-After')] }
  assert.deepEqual(await said(new PlatformError(429, 10)), [429, 'You asked for too many files at once. Try again in 10 seconds.', '10'])
  assert.deepEqual(await said(new PlatformError(503, 10)), [503, 'This file cannot be sent now. Try again in 10 seconds.', '10'])
  assert.deepEqual(await said(new PlatformError(409, null, { reason: 'source_withdrawn' })), [409, 'This file is not available: the source of its figures took back the right to share them.', null])
  assert.deepEqual(await said(new PlatformError(409, null, { reason: 'files_expired' })), [409, 'This file is no longer kept.', null])
  assert.deepEqual(await said(Error('private')), [502, 'This file cannot be sent now. Try again in a minute.', null])
})
