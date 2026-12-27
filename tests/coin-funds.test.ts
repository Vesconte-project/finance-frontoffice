import assert from 'node:assert/strict'
import test from 'node:test'
import { sizeBars, type CoinFunds } from '../lib/instruments/coin-funds'
import { readCoinFunds } from '../lib/instruments/coin-funds-reader'
import { readCompaniesAround } from '../lib/instruments/commodity-companies-reader'
import { AnswerError } from '../lib/instruments/contract'
import { whyNoMoney } from '../lib/instruments/held-funds'
import { readMarketRelated } from '../lib/instruments/market-reader'
import { coinFunds } from '../lib/instruments/market-source'
// The answers of the stub backend.
const { instrumentMarketsFixture } = require('../../e2e/fixtures/instrument-markets.mjs') as { instrumentMarketsFixture: (path: string, query?: URLSearchParams) => { status: number; body: unknown } } // eslint-disable-line @typescript-eslint/no-require-imports
const { instrumentCommodityCompaniesFixture } = require('../../e2e/fixtures/instrument-commodity-companies.mjs') as { instrumentCommodityCompaniesFixture: (path: string) => { body: unknown } } // eslint-disable-line @typescript-eslint/no-require-imports

/* The funds that hold a coin: how the answer is read, what each fund lacks, and what an answer without them becomes. */

type Json = any // eslint-disable-line @typescript-eslint/no-explicit-any -- answers with whatever one test changes in them
const HELD = 'crypto:qa-funds', path = (id: string) => `/v1/instruments/${id}/related`
const sent = (id = HELD, money = 'USD'): Json => structuredClone(instrumentMarketsFixture(path(id), new URLSearchParams({ currency: money })).body)
const read = (change: (body: Json) => void = () => {}, id = HELD, money = 'USD') => { const body = sent(id, money); change(body); return readCoinFunds(body, id, money) }
const fundsOf = (...asked: Parameters<typeof read>) => (read(...asked) as CoinFunds).funds
const refused = (change: (body: Json) => void) => assert.throws(() => read(change), AnswerError)
function logged<T>(run: () => T): { came: T; lines: string[] } {
  const lines: string[] = [], log = console.error
  console.error = (...words) => { lines.push(words.join(' ')) }
  try { return { came: run(), lines } } finally { console.error = log }
}

test('a fund has its size with its day, its cost and its year, in the order it came in', () => {
  const funds = fundsOf(), { line, ...first } = funds[0], [row] = sent().funds
  assert.deepEqual(funds.map(({ key }) => key), sent().funds.map((one: Json) => one.instrument.id))
  assert.deepEqual(first, {
    key: 'QCLNG', name: 'Qa Bit Genuine Exchange-Traded Trust of the Whole Market Two', href: '/stocks/QCLNG', cost: null, size: { value: 33_800_000_000, currency: 'USD', date: '2026-12-23', source: 'yahoo' },
    change: { value: -12.3456, unit: 'percent', tone: 'price', period: 'in 12 months', basis: 'with payouts' }, without: {},
  })
  assert.equal(first.name.length, 60)
  assert.deepEqual(line, row.line.values)
  assert.deepEqual([funds[2].size!.source, funds[2].size!.date], ['filings', '2026-09-30'])
  assert.deepEqual(funds[1].cost, { value: 0.25, waived: true })
})

test('only a fund with a page is a link, and one without a name has its code, whatever the registry says it is', () => {
  assert.deepEqual(fundsOf().map(({ href }) => href !== null), [true, true, false, true, false, true, false])
  assert.deepEqual(fundsOf().at(-1), { key: 'QCUNK', name: 'QCUNK', href: null, cost: null, size: null, change: null, line: null, without: {} })
})

test('a size, a cost and a year that are not there are missing, never a zero', () => {
  const of = (key: string) => fundsOf().find((fund) => fund.key === key)!
  assert.deepEqual([of('QCNOS').size, of('QCNOS').cost, of('QCNEW').change, of('QCNEW').line], [null, null, null, null])
  assert.ok(of('QCNOS').change)
})

test('in the reader’s money, and without a rate for it each figure says so', () => {
  const euros = read(undefined, HELD, 'EUR')!
  assert.equal(euros.money, 'EUR')
  assert.ok(euros.funds.every(({ size }) => !size || size.currency === 'EUR'))
  assert.ok(euros.funds[0].size!.value < 33_800_000_000)
  const [first, , , young] = fundsOf(undefined, HELD, 'KRW')
  assert.deepEqual([first.size, first.change, first.without], [null, null, { size: 'no_rate', change: 'no_rate' }])
  // The one without a year of prices lacks more than a rate.
  assert.deepEqual(young.without, { size: 'no_rate' })
  assert.equal(whyNoMoney('no_rate'), 'There is no exchange rate for it.')
  const { came, lines } = logged(() => fundsOf((body) => { Object.assign(body.funds[0], { change: null, line: null, missing: 'unheard_of' }) }))
  assert.deepEqual([came[0].without, whyNoMoney('unknown')], [{ change: 'unknown' }, undefined])
  assert.match(lines[0], /unheard_of/)
})

test('a coin without reviewed funds and a backend from before them are a place that waits', () => {
  assert.equal(read(undefined, 'crypto:qa-bit'), null)
  assert.equal(read(undefined, 'crypto:qa-ether'), null)
  assert.ok(!('funds' in sent('crypto:qa-ether')))
  const { came, lines } = logged(() => read((body) => { Object.assign(body, { funds: [], noFunds: 'unheard_of' }) }))
  assert.equal(came, null)
  assert.match(lines[0], /unheard_of/)
})

test('an answer that is not what the contract says is refused', () => {
  refused((body) => { body.instrument.id = 'crypto:qa-bit' })
  refused((body) => { body.funds = {} })
  refused((body) => { delete body.funds[0].instrument.hasPage })
  refused((body) => { delete body.funds[0].instrument.name })
  refused((body) => { delete body.funds[0].instrument.kind })
  refused((body) => { body.funds[0].netAssets.currency = 'EUR' })
  refused((body) => { body.funds[0].netAssets.value = -1 })
  refused((body) => { delete body.funds[0].netAssets.date })
  refused((body) => { body.funds[0].currency = 'EUR' })
  refused((body) => { body.funds[0].change.basis = null })
  refused((body) => { delete body.funds[0].change })
})

test('the bars are of the largest size, and one size alone has nothing beside it', () => {
  const bars = sizeBars(fundsOf())!
  assert.deepEqual([bars.get('QCLNG'), bars.has('QCNOS'), bars.size], [100, false, 5])
  assert.ok(Math.abs(bars.get('QCWAI')! - (12.64 / 33.8) * 100) < 1e-9)
  assert.equal(sizeBars(fundsOf(undefined, 'crypto:qa-funds-one')), null)
  assert.equal(sizeBars(fundsOf(undefined, HELD, 'KRW')), null)
})

test('the coins around it and the companies of a commodity are read as before beside them', () => {
  const { funds, noFunds, ...before } = sent()
  assert.ok(funds.length && noFunds === undefined)
  assert.deepEqual(readMarketRelated(sent(), HELD, { kind: 'crypto', money: 'USD' }), readMarketRelated(before, HELD, { kind: 'crypto', money: 'USD' }))
  const id = 'commodity:qa-metal', around = structuredClone(instrumentCommodityCompaniesFixture(path(id)).body) as Json
  for (const more of [{ funds: [], noFunds: 'few_funds' }, { funds }]) assert.deepEqual(readCompaniesAround({ ...around, ...more }, id), readCompaniesAround(around, id))
})

/** The site asks as it does live, of a backend that answers so. */
async function asking(money: string, answer: (url: URL) => { status: number; body: unknown }, id = HELD) {
  const asked: string[] = [], real = globalThis.fetch, timer = globalThis.setTimeout, base = process.env.BACKEND_BASE_URL
  process.env.BACKEND_BASE_URL = 'http://backend.test'
  globalThis.fetch = (async (input: RequestInfo | URL) => { const url = new URL(String(input)), { status, body } = answer(url); asked.push(url.search); return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } }) }) as typeof fetch
  globalThis.setTimeout = ((run: () => void, ms: number) => timer(run, ms === 3000 ? 0 : ms)) as typeof setTimeout
  try { return { came: await coinFunds(id, money), asked } } finally { globalThis.fetch = real; globalThis.setTimeout = timer; if (base === undefined) delete process.env.BACKEND_BASE_URL; else process.env.BACKEND_BASE_URL = base }
}
const stub = ({ pathname, searchParams }: URL) => instrumentMarketsFixture(decodeURIComponent(pathname), searchParams)

test('they are asked for in the reader’s money, and in dollars where the backend does not count in it', async () => {
  const euros = await asking('EUR', stub), odd = await asking('CZK', stub)
  assert.deepEqual([euros.asked, (euros.came as Json).data.money], [['?currency=EUR'], 'EUR'])
  assert.deepEqual([odd.asked, (odd.came as Json).data.money], [['?currency=CZK', '?currency=USD'], 'USD'])
})

test('a backend that does not know the question has no funds, and one that fails or sends a bad row did not load', async () => {
  assert.deepEqual((await asking('USD', () => ({ status: 404, body: {} }))).came, { state: 'ready', data: null })
  assert.deepEqual((await asking('USD', () => ({ status: 500, body: {} }))).came, { state: 'failed' })
  const body = sent()
  delete body.funds[3].instrument.hasPage
  const log = console.error
  console.error = () => {}
  try { assert.deepEqual((await asking('USD', () => ({ status: 200, body }))).came, { state: 'failed' }) } finally { console.error = log }
})

test('sizes that could not be read are asked for once more, and one still missing may exist', async () => {
  const UNREAD = 'crypto:qa-funds-unread', of = (came: Json, key: string) => came.data.funds.find((fund: Json) => fund.key === key)
  let times = 0
  const second = await asking('USD', (url) => (times++ ? { status: 200, body: { ...sent(), instrument: sent(UNREAD).instrument } } : stub(url)), UNREAD), never = await asking('USD', stub, UNREAD)
  assert.deepEqual([second.asked.length, never.asked.length], [2, 2])
  assert.deepEqual([of(second.came, 'QCLNG').size.value, of(second.came, 'QCNOS').without], [33_800_000_000, {}])
  assert.deepEqual([of(never.came, 'QCLNG').size, of(never.came, 'QCLNG').without, of(never.came, 'QCOLD').size.source, of(never.came, 'QCOLD').without], [null, { size: 'unread' }, 'filings', {}])
  // One that the answer has and no rate brings to the reader's money says that, and not that it was not read.
  assert.equal(fundsOf((body) => { body.pending = ['net_assets'] }, HELD, 'KRW')[0].without.size, 'no_rate')
  // Another part that is not there says nothing of the sizes.
  assert.deepEqual(fundsOf((body) => { body.pending = ['companies'] })[5].without, {})
})
