import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { createServer } from 'node:net'
import { after, before, test } from 'node:test'
import { runInNewContext } from 'node:vm'
import ts from 'typescript'

/*
 * What the site reads of the reader's AI connections and the local platform route, from the real sources, against the
 * fixture backend (scripts/e2e-backend-stub.mjs). An import that is not listed fails the test.
 */
function load(file, imports = {}, env = {}) {
  const code = ts.transpileModule(readFileSync(file, 'utf8'), { fileName: file,
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true, target: ts.ScriptTarget.ES2022 },
  }).outputText
  const exports = {}
  runInNewContext(code, { exports, process: { env }, fetch, AbortSignal, URL, Response, Buffer,
    require(name) { assert.ok(Object.hasOwn(imports, name), `Unexpected import: ${name}`); return imports[name] } }, { filename: file })
  return exports
}

let stub, base
before(async () => {
  const probe = createServer().listen(0, '127.0.0.1')
  await new Promise((resolve) => probe.once('listening', resolve))
  const { port } = probe.address()
  await new Promise((resolve) => probe.close(resolve))
  base = `http://127.0.0.1:${port}`
  stub = spawn(process.execPath, ['scripts/e2e-backend-stub.mjs'], { env: { ...process.env, E2E_BACKEND_STUB_PORT: String(port) }, stdio: ['ignore', 'pipe', 'inherit'] })
  await new Promise((resolve, reject) => { stub.stdout.once('data', resolve); stub.once('exit', reject) })
})
after(() => stub?.kill())

const scenario = async (name) => assert.equal((await fetch(`${base}/__qa/ai?scenario=${name}`, { method: 'POST' })).status, 200)

const toolNames = load('lib/assistant/tool-names.ts')
const closing = load('lib/account/closing.ts')
const platform = load('lib/platform-client.ts', { './retry-policy': load('lib/retry-policy.ts'), './account/closing': closing, './assistant/tool-names': toolNames })
const tools = load('lib/assistant/tools-client.ts', { './tool-names': toolNames, '../platform-client': platform, './unseen': load('lib/assistant/unseen.ts'),
  // Compiled by `npm test` before this file runs.
  '../instruments/kinds': createRequire(import.meta.url)('../.test-build/lib/instruments/kinds.js') })
const request = () => platform.createPlatformClient({ baseUrl: base, getToken: async () => 'fixture' })
const plain = (value) => JSON.parse(JSON.stringify(value))

const aiApps = load('lib/account/ai-apps.ts', { '../assistant/tools-client': tools, './copy': load('lib/account/copy.ts') })
const FRAME = 'https://ai.site.example'
const ALL = ['ai.connector', 'assistant.jumps', 'assistant.chat', 'model_lab.prepared_tests']

/**
 * The AI room as the account page reads it: `open` is what the active account's access answer says,
 * `known` whether that came, `organization` whether that account is one. `reads` counts reads of the list.
 */
async function room({ open = ALL, known = true, organization = false, ask = request(), frame = FRAME } = {}) {
  let reads = 0
  const { loadAccountAi } = load('lib/ai-connections.ts', { 'server-only': {}, './assistant/tools-client': tools, './account/ai-apps': aiApps, './assistant/addresses': { chatFrameOrigin: () => frame },
    './auth': { getViewerUserId: async () => 'user_1' },
    './platform-server': { platformSession: async () => { reads++; return { request: ask } },
      platformAccess: async () => ({ account: { type: organization ? 'organization' : 'personal' } }) },
    './surface-access': { readOpenFeatures: async (keys) => { assert.deepEqual(plain(keys), ALL); return { open: new Set(open), read: known } } } })
  const { open: sides, apps } = loadAccountAi()
  const [answer, served] = await Promise.all([sides, apps])
  return { open: plain(answer), served: plain(served), reads }
}
const sides = (value) => ({ status: 'ready', value: { reader: 'user_1', apps: false, chat: null, preparedTests: false, ...value } })
const apps = ({ served }) => served.apps.map(({ host, status }) => [host, status])

test('closed: no side is open, and the apps are not read', async () => {
  await scenario('on')
  assert.deepEqual(await room({ open: [] }), { open: sides({}), served: null, reads: 0 })
})

test('each side opens on its own, and the chat never without the assistant it is part of', async () => {
  await scenario('on')
  assert.deepEqual((await room()).open, sides({ apps: true, chat: FRAME, preparedTests: true }))
  assert.deepEqual((await room({ open: ['ai.connector'] })).open, sides({ apps: true }))
  assert.deepEqual((await room({ open: ['assistant.chat'] })).open, sides({}))
  assert.deepEqual(await room({ open: ['assistant.jumps', 'assistant.chat'] }), { open: sides({ chat: FRAME }), served: null, reads: 0 })
  // A deployment without an address for the frame has no chat.
  assert.deepEqual((await room({ frame: null })).open, sides({ apps: true, preparedTests: true }))
})

test('open: the apps come with whose they are and when they were read', async () => {
  await scenario('on')
  const before = Date.now()
  const read = await room()
  assert.equal(read.reads, 1)
  assert.deepEqual([read.served.ok, read.served.reader, read.served.readAt >= before && read.served.readAt <= Date.now()], [true, 'user_1', true])
  assert.deepEqual(apps(read), [['assistant.example.com', 'active'], ['research-desk.example.com', 'blocked'], ['notebook.example.com', 'expired']])
})

test('an answer that did not come is a failure, never a closed room', async () => {
  assert.deepEqual((await room({ open: [], known: false })).open, { status: 'failed' })
})

test('in an organization the list itself says whether the personal account has them, not the organization’s access', async () => {
  await scenario('on')
  for (const open of [ALL, ALL.slice(1)]) {
    const read = await room({ open, organization: true })
    assert.deepEqual([read.open.value.apps, read.reads, apps(read)[0][0]], [true, 1, 'assistant.example.com'])
  }
  const refusing = (status) => async () => { throw new platform.PlatformError(status) }
  // Closed to the personal account: the other side is as it was.
  assert.deepEqual(await room({ organization: true, ask: refusing(404) }), { open: sides({ chat: FRAME, preparedTests: true }), served: null, reads: 1 })
  // Nobody could say.
  assert.deepEqual(await room({ organization: true, ask: refusing(503) }), { open: { status: 'failed' }, served: null, reads: 1 })
})

test('no connection is an empty list, and a failed read is a failure, never an empty list', async () => {
  await scenario('empty')
  assert.deepEqual(apps(await room()), [])
  await scenario('down')
  assert.deepEqual((await room()).served, { reader: 'user_1', ok: false })
  await scenario('on')
})

test('the fixture backend answers every tool in the shape the site accepts', async () => {
  const client = tools.createToolsClient(request())
  const code = (tool, input) => client.run(tool, input).then(() => null, (error) => [error.code, error.retryAfter])
  const names = async () => plain((await client.list()).tools.map(({ name }) => name))
  await scenario('all')
  assert.deepEqual(await names(), plain(tools.TOOL_NAMES))
  for (const window of ['1m', '3m', '1y', '5y']) {
    const { figures, line: [{ days, closes }] } = (await client.run('company_prices', { ticker: 'QAS', window })).data
    assert.deepEqual([figures[0].value, figures[0].period], [closes.at(-1), days.at(-1)], window)
  }
  const { next, past } = (await client.run('company_estimates', { ticker: 'QAS' })).data
  assert.deepEqual([next.length, past.map(({ item, value }) => [item, value])[0]], [0, ['expected_eps', 1.8]])
  // Until someone turns them on, prices and estimates are not in the list, and asking for one is refused.
  await scenario('on')
  assert.deepEqual(await names(), plain(tools.TOOL_NAMES.filter((name) => !['company_prices', 'company_estimates'].includes(name))))
  assert.deepEqual(plain(await code('company_prices', { ticker: 'QAS' })), ['unknown_tool', null])
  assert.equal((await client.run('search_companies', { query: 'qa short' })).data.companies[0].ticker, 'QAS')
  for (const statement of ['income_statement', 'balance_sheet', 'cash_flow']) for (const period of ['annual', 'quarterly'])
    assert.ok((await client.run('company_financials', { ticker: 'QAS', statement, period, periods: 4 })).data.columns.length === 4, `${statement} ${period}`)
  // A year without a figure is a missing value, never 0.
  const { rows } = (await client.run('company_financials', { ticker: 'QAM', statement: 'income_statement', period: 'annual' })).data
  assert.deepEqual(plain(rows.find(({ item }) => item === 'operating_income').values), [5.3e9, -2.4e9, 3.2e9, null])
  assert.deepEqual(plain((await client.run('company_brief', { ticker: 'QAL' })).data.latestAnnual), [])
  assert.equal((await client.run('company_filings', { ticker: 'QAS', form: '10-Q' })).data.filings.length, 3)
  assert.deepEqual(plain(await code('company_brief', { ticker: 'AILIMIT' })), ['budget_exceeded', 10_800])
  assert.deepEqual(plain(await code('company_brief', { ticker: 'NOPE' })), ['company_not_found', null])
  assert.deepEqual(plain(await code('company_brief', { ticker: 'QAS', account: 'x' })), ['invalid_arguments', null])
  const list = () => client.list().then(() => null, (error) => [error.code, error.retryAfter])
  await scenario('off')
  assert.deepEqual(plain([await list(), await code('company_brief', { ticker: 'QAS' })]), [['ai_access_unavailable', 300], ['ai_access_unavailable', 300]])
  // Closed to the account: the same words, and nothing to wait for.
  await scenario('closed')
  assert.deepEqual(plain([await list(), await code('company_brief', { ticker: 'QAS' })]), [['ai_access_unavailable', null], ['ai_access_unavailable', null]])
  await scenario('on')
})

test('the figures of the tools are the ones the company page shows', async () => {
  await scenario('on')
  const client = tools.createToolsClient(request())
  const page = async (statement, period) => (await (await fetch(`${base}/v1/tickers/QAS/financial-statements?statementType=${statement}&periodType=${period}`)).json()).rows
  const brief = (await client.run('company_brief', { ticker: 'QAS' })).data
  assert.equal(brief.latestAnnual[0].value, Math.round((await page('income_statement', 'annual')).find(({ lineItemId }) => lineItemId === 'revenue').value))
  assert.equal(brief.latestQuarter[0].value, Math.round((await page('income_statement', 'quarterly')).find(({ lineItemId }) => lineItemId === 'revenue').value))
  const debt = (await client.run('company_financials', { ticker: 'QAS', statement: 'balance_sheet', period: 'annual' })).data.rows.find(({ item }) => item === 'total_debt')
  assert.equal(debt.values[0], (await page('balance_sheet', 'annual')).find(({ lineItemId }) => lineItemId === 'total_debt').value)
})

test('every place the tools name is on the page map', async () => {
  const { default: map } = await import('../lib/page-map.json', { with: { type: 'json' } })
  const { onPage, latestAnnual } = (await tools.createToolsClient(request()).run('company_brief', { ticker: 'QAS' })).data
  const { withheld } = await tools.createToolsClient(request()).run('company_filings', { ticker: 'QAS' })
  const known = new Set(map.destinations.map(({ id }) => id))
  for (const { destination } of [...onPage, ...latestAnnual, ...withheld]) assert.ok(known.has(destination), destination)
})

test('a connection that is not there is refused with its own code', async () => {
  await scenario('on')
  await assert.rejects(tools.createToolsClient(request()).block('00000000-0000-4000-8000-000000000009'), ({ code }) => code === 'connection_not_found')
})

test('the local route passes on a closed refusal and changes a connection for the signed-in reader', async () => {
  await scenario('on')
  const NextResponse = class extends Response { static json(body, init) { return Response.json(body, init) } }
  const route = (session) => load('app/api/platform/[...parts]/route.ts', {
    '@clerk/nextjs/server': { auth: async () => session }, 'next/server': { NextResponse }, '@/lib/platform-client': platform, '@/lib/account/closing': closing, '@/lib/model-lab/mode': { modelLabMode: () => 'backend' },
    '@/lib/file-answer': load('lib/file-answer.ts', { './platform-client': platform }), '@/lib/own-page': load('lib/own-page.ts'), '@/lib/backend-origin': { backendOriginHeaders: async () => ({}) }, '@/lib/assistant/tools-client': tools,
  }, { BACKEND_BASE_URL: base })
  const call = (handler, method, path, body) => {
    const url = `http://localhost/api/platform/${path}`
    const incoming = new Request(url, { method, body: body && JSON.stringify(body) })
    Object.defineProperty(incoming, 'nextUrl', { value: new URL(url) })
    return handler[method](incoming, { params: Promise.resolve({ parts: path.split('/') }) })
  }
  const signedIn = route({ userId: 'user_1', getToken: async () => 'fixture' })
  const refusal = await call(signedIn, 'POST', 'ai/tools/company_brief', { ticker: 'AILIMIT' })
  assert.equal(refusal.status, 429)
  assert.equal(refusal.headers.get('retry-after'), '10800')
  assert.deepEqual(await refusal.json(), { detail: { code: 'budget_exceeded', retryAfter: 10_800, reference: 'ai_0000000000000001' } })

  const [first] = (await (await call(signedIn, 'GET', 'ai/connections')).json()).connections
  // Every answer says what time it is true of, by the server's clock: a change when it was answered, a list when its reading began.
  const asked = Date.now()
  const blocked = await call(signedIn, 'POST', `ai/connections/${first.id}/block`)
  assert.equal(blocked.status, 200)
  const gone = await call(signedIn, 'POST', 'ai/connections/00000000-0000-4000-8000-0000000000ff/block')
  assert.equal(gone.status, 404)
  const times = [asked, Number(blocked.headers.get('x-as-of')), Number(gone.headers.get('x-as-of')), Date.now()]
  assert.deepEqual(times, times.toSorted((a, b) => a - b))
  let release
  const token = new Promise((resolve) => { release = resolve })
  const slow = call(route({ userId: 'user_1', getToken: () => token }), 'GET', 'ai/connections')
  await new Promise((resolve) => setTimeout(resolve, 20))
  const later = Date.now()
  release('fixture')
  assert.ok(Number((await slow).headers.get('x-as-of')) < later)
  assert.equal((await (await call(signedIn, 'GET', 'ai/connections')).json()).connections[0].status, 'blocked')
  assert.equal((await call(route({ userId: null }), 'GET', 'ai/connections')).status, 401)
})
