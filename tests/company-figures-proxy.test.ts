import assert from 'node:assert/strict'
import test from 'node:test'
import { proxyCompanyFigures } from '../lib/company-figures-proxy'
import { placeOfListing } from '../lib/exchange-names'

type Asked = { url: string; init: RequestInit | undefined }

/** Asks the proxy with a backend that answers `respond`; an anonymous reader, as in the ticker index test. */
async function ask(respond: () => Promise<Response>) {
  const kept = { fetch: globalThis.fetch, error: console.error, env: { ...process.env } }
  delete process.env.CLERK_SECRET_KEY
  delete process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY
  process.env.BACKEND_BASE_URL = 'https://backend.example.test/'
  const asked: Asked[] = []
  console.error = () => undefined
  globalThis.fetch = async (input, init) => {
    asked.push({ url: String(input), init })
    return respond()
  }
  try {
    return { response: await proxyCompanyFigures(50), asked }
  } finally {
    globalThis.fetch = kept.fetch
    console.error = kept.error
    process.env = kept.env
  }
}

test('the figures come as the backend answers them, asked once and with nothing the reader chose', async () => {
  const body = '{"version":"0123456789abcdef","figures":[],"companies":[]}'
  const { response, asked } = await ask(async () => new Response(body, { headers: { 'content-type': 'application/json', 'cache-control': 'public, max-age=300' } }))
  assert.deepEqual(asked.map(({ url }) => url), ['https://backend.example.test/v1/screener/figures'])
  assert.equal(response.status, 200)
  assert.equal(await response.text(), body)
  assert.equal(response.headers.get('cache-control'), 'private, max-age=600', 'the reader’s browser keeps it for ten minutes, whatever the backend says')
})

test('a refusal the page can act on keeps its status and its wait', async () => {
  for (const status of [401, 403, 404, 429, 503]) {
    const { response } = await ask(async () => new Response('{"detail":"private upstream text"}', { status, headers: { 'retry-after': '30' } }))
    assert.equal(response.status, status)
    assert.equal(response.headers.get('retry-after'), '30')
    assert.equal(response.headers.get('cache-control'), 'private, no-store')
    assert.deepEqual(await response.json(), { error: 'backend_unavailable' })
  }
})

test('any other failure is a 502 with no wait to keep', async () => {
  for (const respond of [async () => new Response('', { status: 500 }), async () => new Response('', { status: 422 }), async () => { throw new Error('connection refused') }]) {
    const { response } = await ask(respond)
    assert.equal(response.status, 502)
    assert.equal(response.headers.get('retry-after'), null)
    assert.equal(response.headers.get('cache-control'), 'private, no-store')
  }
})

test('a listing is said by its place, and a code without a known place stays as it came', () => {
  assert.equal(placeOfListing({ exchange: 'NYSE', exchangeMic: 'XNYS' }), 'New York')
  assert.equal(placeOfListing({ exchange: null, exchangeMic: 'xhkg' }), 'Hong Kong')
  assert.equal(placeOfListing({ exchange: 'NMS', exchangeMic: null }), 'Nasdaq')
  assert.equal(placeOfListing({ exchange: 'LSE', exchangeMic: 'ZZZZ' }), 'London')
  assert.equal(placeOfListing({ exchange: 'QQX', exchangeMic: 'ZZZZ' }), 'QQX')
  assert.equal(placeOfListing({ exchange: null, exchangeMic: null }), null)
})
