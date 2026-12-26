import assert from 'node:assert/strict'
import test from 'node:test'
import { BEING_BUILT, type BeingBuiltKind } from '../lib/instruments/being-built'
import { forgetListedFunds } from '../lib/instruments/listed-funds'
import { listedPage } from '../lib/instruments/listed-page'
import { findCountry } from '../lib/instruments/country-source'
import { findCurrency } from '../lib/instruments/currency-source'
import { findIndicator } from '../lib/instruments/indicator-source'
import { findMarket } from '../lib/instruments/market-source'
import { findBank, findCurve } from '../lib/instruments/rates-source'
import { WITHOUT_FIGURES } from '../lib/instruments/without-figures'

/** FV-140: an instrument the search lists has a page, whatever its kind; a slug nobody knows has none. */

type Reply = () => Response | Promise<Response>
async function withList(reply: Reply, run: (reads: () => number) => Promise<void>) {
  const names = ['BACKEND_BASE_URL', 'CLERK_SECRET_KEY', 'NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY'] as const
  const env = names.map((name) => [name, process.env[name]] as const), fetched = globalThis.fetch, now = Date.now
  for (const name of names) delete process.env[name]
  process.env.BACKEND_BASE_URL = 'https://backend.example.test'
  let reads = 0
  globalThis.fetch = async () => { reads += 1; return reply() }
  forgetListedFunds()
  try { await run(() => reads) } finally {
    globalThis.fetch = fetched
    Date.now = now
    for (const [name, value] of env) if (value === undefined) delete process.env[name]; else process.env[name] = value
    forgetListedFunds()
  }
}
const list = (...rows: object[]): Reply => () => Response.json({ items: rows })
const row = (kind: string, slug: string, more: object = {}) => ({ id: `${kind}:${slug}`, kind, slug, name: `Qa ${slug}`, ...more })
const passing = (ms: number) => { const at = Date.now(); Date.now = () => at + ms }

test('every kind opens what the list names, with its own name', () => {
  const kinds = Object.keys(BEING_BUILT) as BeingBuiltKind[]
  return withList(list(...kinds.map((kind) => row(kind, 'one', { code: 'QA' }))), async (reads) => {
    for (const kind of kinds) {
      const page = await listedPage(kind, 'one')
      assert.deepEqual([page?.name, page?.code, typeof page?.line], ['Qa one', 'QA', 'string'], kind)
      assert.equal(await listedPage(kind, 'nobody'), null, kind)
    }
    assert.equal(reads(), 1, 'one read serves them all')
  })
})

test('an address no slug can be has no page, and asks nothing', () => withList(list(), async (reads) => {
  for (const slug of ['One', 'one_two', '../index', 'index:one', '']) assert.equal(await listedPage('index', slug), null, slug)
  assert.equal(reads(), 0)
}))

test('a list that cannot be read says of no page that it does not exist, and the next try asks again', async () => {
  let down = true
  await withList(() => (down ? Response.json({}, { status: 503 }) : list(row('central-bank', 'one'))()), async () => {
    await assert.rejects(listedPage('central-bank', 'one'))
    // One the site knows by itself keeps its page.
    for (const [kind, slug, name] of [['country', 'portugal', 'Portugal'], ['central-bank', 'federal-reserve', 'Federal Reserve'], ['yields', 'united-states', 'US government bonds'], ['macro', 'us-inflation', 'US inflation']] as const)
      assert.equal((await listedPage(kind, slug))?.name, name)
    down = false
    assert.equal((await listedPage('central-bank', 'one'))?.name, 'Qa one')
  })
})

test('the name the backend gives wins over ours', () => withList(list(row('commodity', 'gold', { name: 'Gold bullion' })), async () => {
  assert.equal((await listedPage('commodity', 'gold'))?.name, 'Gold bullion')
}))

test('an instrument that is new in the list has its page a minute later, and a list that then fails does not deny it', async () => {
  let reply = list()
  await withList(() => reply(), async (reads) => {
    assert.equal(await listedPage('currency', 'new'), null)
    reply = list(row('currency', 'new'))
    assert.equal(await listedPage('currency', 'new'), null)
    assert.equal(reads(), 1)
    passing(61_000)
    assert.equal((await listedPage('currency', 'new'))?.name, 'Qa new')
    reply = () => Response.json({}, { status: 500 })
    passing(61_000)
    assert.equal((await listedPage('currency', 'new'))?.name, 'Qa new')
    await assert.rejects(listedPage('currency', 'other'))
  })
})

test('a site that starts while the backend is down says of no page that it is being built, whatever its kind', () => {
  const kinds: Record<BeingBuiltKind, (slug: string) => Promise<unknown>> = {
    country: findCountry, currency: findCurrency, macro: findIndicator, yields: findCurve, 'central-bank': findBank,
    index: (slug) => findMarket('index', slug), commodity: (slug) => findMarket('commodity', slug), crypto: (slug) => findMarket('crypto', slug), credit: (slug) => findMarket('credit', slug),
  }
  assert.deepEqual(Object.keys(kinds).sort(), Object.keys(BEING_BUILT).sort())
  return withList(() => new Response('{}', { status: 502 }), async () => {
    for (const [kind, find] of Object.entries(kinds)) {
      const ours = WITHOUT_FIGURES.filter((one) => one.kind === kind).map(({ slug }) => slug)
      // One of ours, whose page waits for its figures, and one nobody here knows.
      for (const slug of [...ours.slice(0, 1), 'nobody-knows']) await assert.rejects(find(slug), /could not be read/, `${kind} ${slug}`)
    }
  })
})
