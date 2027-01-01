import assert from 'node:assert/strict'
import test from 'node:test'
import { POST } from '../app/api/tickers/search/route'
import { getCalendarNames } from '../lib/calendar-names'
import { forgetListedFunds, listedFund } from '../lib/instruments/listed-funds'
import { withPagesBeingBuilt } from '../lib/instruments/without-figures'
import { forgetSearchList } from '../lib/search/list'
import { MOST, type ListingsAnswer, type SearchAnswer } from '../lib/search/question'
import { filterTickerIndexItems, getFeaturedIndexItems, listingsOnly, normalizeTickerIndexPayload, searchIndexItems } from '../lib/ticker-search'

/* The search of the site: POST /api/tickers/search over the list the backend sends. */

const ROWS = [
  { id: 'QAA', kind: 'company', name: 'Qa Alpha Energy Inc.', exchange: 'NMS', hasSignals: false, sibling_symbols: ['QAA', 'QAA.DE'], entity_id: 'e1' },
  { id: 'QAB', kind: 'company', name: 'Qa Alphabet Bank plc', exchange: 'LSE', hasSignals: false },
  { id: 'QAF', kind: 'fund', name: 'Qa Alpha Gold ETF', line: 'ETF', exchange: 'NMS', hasSignals: false, currency: 'USD' },
  { id: 'currency:qa-crown', kind: 'currency', slug: 'qa-crown', name: 'Qa crown', aliases: ['QAK'] },
]
const json = (items: unknown[], etag = 'W/"v1"') => new Response(JSON.stringify({ version: 'v', items }), { headers: { etag, 'content-type': 'application/json', 'cache-control': 'public, max-age=3600' } })
/** A backend with one list: it answers 304 to who has it. */
const backend = (items: unknown[] = ROWS, etag = 'W/"v1"') => (headers: Headers) => (headers.get('if-none-match') === etag ? new Response(null, { status: 304, headers: { etag } }) : json(items, etag))

type Asked = { url: string; headers: Headers; body: unknown }
type Site = { asked: Asked[]; logs: unknown[][]; answers: (reply: (headers: Headers) => Response | Promise<Response>) => void }
const NAMES = ['CLERK_SECRET_KEY', 'NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY', 'BACKEND_BASE_URL', 'CF_ACCESS_CLIENT_ID', 'CF_ACCESS_CLIENT_SECRET'] as const
async function site(run: (site: Site) => Promise<void>) {
  const env = NAMES.map((name) => [name, process.env[name]] as const), fetched = globalThis.fetch
  const said = (['log', 'info', 'warn', 'error', 'debug'] as const).map((level) => [level, console[level]] as const)
  for (const name of NAMES) delete process.env[name]
  process.env.BACKEND_BASE_URL = 'https://backend.example.test/'
  let reply: Parameters<Site['answers']>[0] = backend()
  const asked: Asked[] = [], logs: unknown[][] = []
  for (const [level] of said) console[level] = (...args: unknown[]) => { logs.push(args) }
  globalThis.fetch = async (input, init) => { const headers = new Headers(init?.headers); asked.push({ url: String(input), headers, body: init?.body }); return reply(headers) }
  forgetSearchList(); forgetListedFunds()
  try { await run({ asked, logs, answers: (next) => { reply = next } }) } finally {
    globalThis.fetch = fetched
    for (const [level, was] of said) console[level] = was
    for (const [name, value] of env) if (value === undefined) delete process.env[name]; else process.env[name] = value
    forgetSearchList(); forgetListedFunds()
  }
}
const post = (body: unknown) => POST(new Request('https://site.example.test/api/tickers/search', { method: 'POST', body: typeof body === 'string' ? body : JSON.stringify(body) }))
const search = async (words: string, recent: string[] = []) => { const response = await post({ words, recent }); assert.equal(response.status, 200); return await response.json() as SearchAnswer }
const ids = ({ matches }: SearchAnswer) => matches.map(({ item }) => item.id)

test('the answer is what ranking the whole list gives, with its order, its tabs and its pairs', () => site(async () => {
  const items = normalizeTickerIndexPayload({ items: withPagesBeingBuilt(ROWS) }, null)!.items
  for (const words of ['alpha', 'alpha ', 'alphb', 'qaa.de', 'qa crown', 'eurusd', 'alpha energy dividend', 'gold etf', 'alemanha', 'zzzz']) for (const recent of [[], ['QAF', 'QAB']])
    assert.deepEqual((await search(words, recent)).matches, JSON.parse(JSON.stringify(searchIndexItems(items, words, { limit: 8, recent }))), words)
}))

test('the empty field offers the rows last opened that are still listed, then the most wanted of the others', () => site(async () => {
  const items = normalizeTickerIndexPayload({ items: withPagesBeingBuilt(ROWS) }, null)!.items
  const answer = await search('  ', ['QAB', 'GONE', 'currency:qa-crown'])
  assert.deepEqual(answer.recent.map(({ id }) => id), ['QAB', 'currency:qa-crown'])
  assert.deepEqual(answer.featured.map(({ id }) => id), getFeaturedIndexItems(items).map(({ id }) => id).filter((id) => id !== 'QAB' && id !== 'currency:qa-crown'))
  assert.deepEqual([answer.matches, answer.logos], [[], false])
}))

test('who picks a symbol searches the listings alone, and is told how many there are', () => site(async () => {
  const listings = listingsOnly(normalizeTickerIndexPayload({ items: ROWS }, null)!.items)
  const ask = async (words: string) => await (await post({ words, among: 'listings' })).json() as SearchAnswer
  assert.deepEqual(ids(await ask('alpha')), filterTickerIndexItems(listings, 'alpha', 6).map(({ symbol }) => symbol))
  assert.deepEqual([ids(await ask('qa crown')).includes('currency:qa-crown'), (await ask('')).count], [false, 3])
}))

test('a symbol finds its row, by another listing of the company too, and one nobody lists finds nothing', () => site(async () => {
  const { listings } = await (await post({ symbols: ['QAA.DE', 'qab', 'NOPE', 'constructor'] })).json() as ListingsAnswer
  assert.deepEqual(Object.entries(listings).map(([asked, { symbol }]) => [asked, symbol]), [['QAA.DE', 'QAA'], ['qab', 'QAB']])
}))

test('every question asks the backend first, with the tag of the list held, and the list is read once', () => site(async ({ asked, answers }) => {
  await search('alpha'); await search('alphab')
  assert.deepEqual(asked.map(({ url, headers }) => [url, headers.get('if-none-match')]), [['https://backend.example.test/v1/instruments/index', null], ['https://backend.example.test/v1/instruments/index', 'W/"v1"']])
  // The backend has a new list: this question is already answered from it.
  answers(backend([...ROWS, { id: 'QAN', kind: 'company', name: 'Qa Newcomer' }], 'W/"v2"'))
  assert.deepEqual(ids(await search('newcomer')), ['QAN'])
  assert.deepEqual(ids(await search('newcomer')), ['QAN'])
  assert.equal(asked.at(-1)!.headers.get('if-none-match'), 'W/"v2"')
}))

test('those who arrive while the list is being read wait for the same one, each admitted by itself', () => site(async ({ asked, answers }) => {
  let bodies = 0
  answers(() => new Response(new ReadableStream({ async pull(controller) { bodies += 1; await new Promise((done) => setTimeout(done, 5)); controller.enqueue(new TextEncoder().encode(JSON.stringify({ items: ROWS }))); controller.close() } }, { highWaterMark: 0 }), { headers: { etag: '"v1"' } }))
  const all = await Promise.all(['alpha', 'qab', 'gold'].map((words) => search(words)))
  assert.deepEqual([asked.length, bodies, all.every(({ matches }) => matches.length > 0)], [3, 1, true])
}))

test('a reader past the limit is refused before any work, though the list is here, and told when to come back', () => site(async ({ answers, logs }) => {
  await search('alpha')
  logs.length = 0
  for (const status of [401, 403, 429, 503]) {
    answers(() => new Response('private upstream diagnostic', { status, headers: { 'retry-after': '17', 'cache-control': 'public, max-age=3600' } }))
    const response = await post({ words: 'alpha', recent: [] })
    assert.deepEqual([response.status, response.headers.get('retry-after'), response.headers.get('cache-control')], [status, '17', 'private, no-store'])
    assert.deepEqual(await response.json(), { error: 'search_unavailable' })
  }
}))

test('a backend that is down is an error even with a list held; so is one behind a closed Access, or with a broken list', () => site(async ({ answers }) => {
  await search('alpha')
  const status = async (reply: () => Response | Promise<Response>) => { answers(reply); const response = await post({ words: 'alpha', recent: [] }); assert.equal(response.headers.get('cache-control'), 'private, no-store'); return response.status }
  assert.equal(await status(() => { throw new TypeError('fetch failed') }), 502)
  assert.equal(await status(() => new Response('no', { status: 500 })), 502)
  assert.equal(await status(() => new Response('no', { status: 403, headers: { 'cf-access-domain': 'x' } })), 502)
  assert.equal(await status(() => new Response('{"items": [', { headers: { etag: '"v9"' } })), 502)
  assert.equal(await status(() => Response.json({ rows: [] }, { headers: { etag: '"v9"' } })), 502)
  // None of them took the place of the list.
  answers(backend())
  assert.ok((await search('alpha')).matches.length > 0)
}))

test('nothing typed or opened is logged, sent on, repeated in an error or kept', () => site(async ({ asked, answers, logs }) => {
  const SECRET = 'zqsecretwordz', OPENED = 'QZOPENED'
  const seen: string[] = []
  const ask = async (body: unknown) => { const response = await post(body); seen.push(JSON.stringify([...response.headers]), await response.text()) }
  const bodies = [{ words: SECRET, recent: [OPENED] }, { words: SECRET, among: 'listings' }, `{"words": "${SECRET}"`, { words: SECRET, recent: [OPENED, 7] }, { words: SECRET, recent: Array(MOST.recent + 1).fill(OPENED) }, `"${SECRET}${'x'.repeat(MOST.body)}"`]
  for (const body of bodies) await ask(body)
  for (const reply of [() => new Response('no', { status: 500 }), () => new Response('no', { status: 429 }), () => { throw new TypeError('fetch failed') }]) { answers(reply); for (const body of bodies) await ask(body) }
  const everything = JSON.stringify([logs, asked.map(({ url, headers, body }) => [url, [...headers], body ?? null]), seen]).toLowerCase()
  assert.ok(logs.length > 0, 'a failure is logged')
  for (const word of [SECRET, OPENED]) assert.equal(everything.includes(word.toLowerCase()), false, word)
  // The ranking keeps the words it looked up between keys; this server keeps none.
  answers(backend())
  const { readSearchList } = await import('../lib/search/list'), { prepareSearch } = await import('../lib/ticker-search')
  await search(`alpha ${SECRET}`)
  const { items, listings } = await readSearchList()
  assert.deepEqual([prepareSearch(items).lookups.size, prepareSearch(listings).lookups.size], [0, 0])
}))

test('a page of another site cannot spend the searches of its reader', () => site(async ({ asked }) => {
  const from = (origin: string) => POST(new Request('https://site.example.test/api/tickers/search', { method: 'POST', headers: { 'sec-fetch-site': origin }, body: JSON.stringify({ words: 'alpha', recent: [] }) }))
  for (const origin of ['cross-site', 'same-site', 'none']) assert.equal((await from(origin)).status, 403, origin)
  assert.equal(asked.length, 0)
  assert.equal((await from('same-origin')).status, 200)
}))

test('a body that is no question is refused, and one too long to be typed is cut', () => site(async () => {
  for (const body of ['', 'nothing', null, [], {}, { words: 7, recent: [] }, { words: 'a' }, { symbols: 'QAA' }, { symbols: Array(MOST.symbols + 1).fill('A') }]) assert.equal((await post(body)).status, 400, JSON.stringify(body)?.slice(0, 40))
  assert.equal((await post({ words: 'alpha '.repeat(500), recent: [] })).status, 200)
}))

test('the other readers of the list on this server share the copy the search holds', () => site(async ({ asked }) => {
  await search('alpha')
  assert.equal((await listedFund('QAF'))?.currency, 'USD')
  assert.deepEqual(await getCalendarNames(['QAA.DE', 'QAB', 'NOPE']), { 'QAA.DE': 'Qa Alpha Energy Inc.', QAB: 'Qa Alphabet Bank plc' })
  assert.deepEqual(asked.map(({ headers }) => headers.get('if-none-match')), [null, 'W/"v1"', 'W/"v1"'])
}))
