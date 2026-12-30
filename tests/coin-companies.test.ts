import assert from 'node:assert/strict'
import test from 'node:test'
import { coinsWritten, leftOutWords, noCoinsWords, unreadWords, type CoinCompanies } from '../lib/instruments/coin-companies'
import { readCoinCompanies } from '../lib/instruments/coin-companies-reader'
import { readCoinFunds } from '../lib/instruments/coin-funds-reader'
import { AnswerError } from '../lib/instruments/contract'
import { readMarketRelated } from '../lib/instruments/market-reader'
import { coinCompanies, coinFunds } from '../lib/instruments/market-source'
import { bestOf } from '../lib/instruments/pending'
// The answers of the stub backend.
const { instrumentMarketsFixture } = require('../../e2e/fixtures/instrument-markets.mjs') as { instrumentMarketsFixture: (path: string, query?: URLSearchParams) => { status: number; body: unknown } } // eslint-disable-line @typescript-eslint/no-require-imports

/* The companies that hold a coin: how the answer is read, what each row lacks, and what an answer without them becomes. */

type Json = any // eslint-disable-line @typescript-eslint/no-explicit-any -- answers with whatever one test changes in them
const HELD = 'crypto:qa-held'
const sent = (id = HELD, money = 'USD'): Json => structuredClone(instrumentMarketsFixture(`/v1/instruments/${id}/related`, new URLSearchParams({ currency: money })).body)
const read = (change: (body: Json) => void = () => {}, id = HELD) => { const body = sent(id); change(body); return readCoinCompanies(body, id) }
const rowsOf = (...asked: Parameters<typeof read>) => (read(...asked) as CoinCompanies).companies
const refused = (change: (holders: Json) => void) => assert.throws(() => read((body) => change(body.holders)), AnswerError)
function logged<T>(run: () => T): { came: T; lines: string[] } {
  const lines: string[] = [], log = console.error
  console.error = (...words) => { lines.push(words.join(' ')) }
  try { return { came: run(), lines } } finally { console.error = log }
}

test('a company has its coins and their value with the day and the money of its report, in the order it came in', () => {
  const rows = rowsOf()
  assert.deepEqual(rows.map(({ key }) => key), sent().holders.companies.map((one: Json) => one.company.id))
  assert.deepEqual(rows[0], {
    key: 'QHMIN', name: 'Qa Harbour Digital Mining Holdings International, Inc.', href: '/stocks/QHMIN', without: null, unread: null,
    held: { coins: 41_250, worth: { value: 3_402_118_000, currency: 'USD' }, date: '2026-09-30', note: 'Includes coins loaned or pledged as collateral' },
    report: { form: '10-Q', periodEnd: '2026-09-30', filedOn: '2026-11-05', href: 'https://example.org/filings/qhmin/10q' },
  })
  assert.deepEqual([rows[2].held!.worth.currency, rows[3].held!.coins], ['CAD', 0])
  // The money of the reader changes nothing of them.
  assert.deepEqual(readCoinCompanies(sent(HELD, 'EUR'), HELD), read())
})

test('one without a number has none of it, says why with the period of its report, and a later filing is told apart', () => {
  const rows = rowsOf()
  assert.deepEqual(rows.slice(4).map(({ held, without }) => [held, without]), [[null, 'not_stated'], [null, 'report_too_old'], [null, 'not_confirmed']])
  assert.equal(noCoinsWords('not_stated', '2026-09-30'), 'Its report for the period to Sep 30, 2026 gives no number for this coin.')
  assert.equal(noCoinsWords('not_confirmed', '2026-09-30'), 'The figures of its report for the period to Sep 30, 2026 could not be confirmed.')
  assert.match(noCoinsWords('report_too_old', '2025-03-31'), /^No recent report\./)
  assert.deepEqual(rows.map(({ unread }) => unread?.filedOn ?? null), [null, '2026-11-12', null, null, '2026-12-02', null, null])
  assert.equal(unreadWords(rows[1].unread!), 'A later report, filed on Nov 12, 2026, could not be read')
  const { came, lines } = logged(() => rowsOf((body) => { body.holders.companies[4].missing = 'unheard_of' }))
  assert.deepEqual([came[4].without, came[4].held], ['unknown', null])
  assert.match(lines[0], /unheard_of/)
})

test('coins are written whole or with two decimals, less than one is never none, and none is said', () => {
  assert.deepEqual([41_250, 12_034.5678, 1, 0.04217, 0.0000123, 0].map(coinsWritten), ['41,250', '12,034.57', '1', '0.0422', '0.0000123', 'None'])
})

test('the list says what it leaves out and why, and never adds the two counts', () => {
  const said = (change: Partial<CoinCompanies>) => leftOutWords({ ...read()!, notChecked: 0, notNamed: 0, ...change })
  assert.equal(said({}), 'Not every company that holds it is listed.')
  assert.equal(said({ notChecked: 3, notNamed: 2 }), 'Not every company that holds it is listed. 3 more say that they hold it and are not counted: their reports are still to be checked. 2 others hold coins and are not counted: their reports do not say which, or give unusable figures.')
  assert.match(said({ notChecked: 1, notNamed: 1 }), /1 more says that it holds it .* its report is .* 1 other holds coins .* its report does not say which, or gives unusable figures\.$/)
  assert.match(leftOutWords(read(undefined, 'crypto:qa-held-many')!), /These are the first 60 of 70\./)
  for (const sentence of `${said({ notChecked: 3, notNamed: 2 })} ${said({ notChecked: 1, notNamed: 1 })}`.split('. ')) assert.ok(sentence.split(' ').length <= 20, sentence)
})

test('a coin without a reviewed company and a backend from before them are a place that waits', () => {
  assert.equal(read(undefined, 'crypto:qa-held-none'), null)
  assert.ok(!('holders' in sent('crypto:qa-funds')))
  assert.equal(read(undefined, 'crypto:qa-funds'), null)
  assert.equal(read((body) => { Object.assign(body.holders, { missing: 'not_collected', companies: [], count: 0, notChecked: null, coinNotNamed: null }) }), null)
  const { came, lines } = logged(() => read((body) => { Object.assign(body.holders, { missing: 'unheard_of', companies: [], count: 0 }) }))
  assert.equal(came, null)
  assert.match(lines[0], /unheard_of/)
})

test('an answer that is not what the contract says is refused', () => {
  const first = (change: (row: Json) => void) => refused(({ companies }) => change(companies[0]))
  for (const field of ['units', 'value', 'date', 'note', 'missing', 'report', 'refusedReport', 'company']) first((row) => { delete row[field] })
  first((row) => { row.date = null })
  first((row) => { row.value.currency = null })
  first((row) => { row.units = -1 })
  first((row) => { row.company.kind = 'fund' })
  first((row) => { delete row.report.filedOn })
  // An older number beside a reason for none.
  first((row) => { row.missing = 'not_stated' })
  refused((holders) => { holders.companies = [] })
  refused((holders) => { holders.missing = 'none_reviewed' })
  refused((holders) => { holders.count = 3 })
  refused((holders) => { holders.more = true })
  refused((holders) => { delete holders.notChecked })
})

test('a page that is not there is no link, and neither is an address that is not one of a page', () => {
  const [first] = rowsOf((body) => { body.holders.companies[0].company.hasPage = false; body.holders.companies[0].company.name = null; body.holders.companies[0].report.documentUrl = 'javascript:alert(1)' })
  assert.deepEqual([first.href, first.name, first.report.href], [null, 'QHMIN', null])
})

test('the coins and the funds around it are read as before beside them', () => {
  const { holders, ...before } = sent()
  assert.ok(holders)
  assert.deepEqual(readCoinFunds(sent(), HELD, 'USD'), readCoinFunds(before, HELD, 'USD'))
  assert.deepEqual(readMarketRelated(sent(), HELD, { kind: 'crypto', money: 'USD' }), readMarketRelated(before, HELD, { kind: 'crypto', money: 'USD' }))
})

/** The site asks as it does live, of a backend that answers so. */
async function asking<T>(run: () => Promise<T>, answer: (url: URL) => { status: number; body: unknown }) {
  const asked: string[] = [], real = globalThis.fetch, timer = globalThis.setTimeout, base = process.env.BACKEND_BASE_URL, log = console.error
  process.env.BACKEND_BASE_URL = 'http://backend.test'
  console.error = () => {}
  globalThis.fetch = (async (input: RequestInfo | URL) => { const url = new URL(String(input)), { status, body } = answer(url); asked.push(url.search); return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } }) }) as typeof fetch
  globalThis.setTimeout = ((then: () => void, ms: number) => timer(then, ms === 3000 ? 0 : ms)) as typeof setTimeout
  try { return { came: await run() as Json, asked } } finally { globalThis.fetch = real; globalThis.setTimeout = timer; console.error = log; if (base === undefined) delete process.env.BACKEND_BASE_URL; else process.env.BACKEND_BASE_URL = base }
}
const stub = ({ pathname, searchParams }: URL) => instrumentMarketsFixture(decodeURIComponent(pathname), searchParams)

test('companies that could not be read are asked for once more, and are then not loaded, never none; the funds stay', async () => {
  const id = 'crypto:qa-held-unread', never = await asking(() => coinCompanies(id, 'USD'), stub)
  assert.deepEqual([never.came, never.asked.length], [{ state: 'failed' }, 2])
  let times = 0
  const second = await asking(() => coinCompanies(id, 'USD'), (url) => (times++ ? { status: 200, body: { ...sent(), instrument: sent(id).instrument } } : stub(url)))
  assert.equal(second.came.data.companies.length, 7)
  assert.equal((await asking(() => coinFunds(id, 'USD'), stub)).came.data.funds.length, 7)
})

test('a bad row fails the companies alone, a money the backend does not count in is read in dollars, and one that does not know the question has none', async () => {
  const broken = 'crypto:qa-held-broken'
  assert.deepEqual((await asking(() => coinCompanies(broken, 'USD'), stub)).came, { state: 'failed' })
  assert.equal((await asking(() => coinFunds(broken, 'USD'), stub)).came.data.funds.length, 7)
  const odd = await asking(() => coinCompanies(HELD, 'CZK'), stub)
  assert.deepEqual([odd.asked, odd.came.data.companies.length], [['?currency=CZK', '?currency=USD'], 7])
  assert.deepEqual((await asking(() => coinCompanies(HELD, 'USD'), () => ({ status: 404, body: {} }))).came, { state: 'ready', data: null })
  assert.deepEqual((await asking(() => coinCompanies(HELD, 'USD'), () => ({ status: 500, body: {} }))).came, { state: 'failed' })
})

test('of two answers each part is the good one: what the first had is not lost when the second could not read it', async () => {
  const id = 'crypto:qa-held', good = sent(), noSizes = sent('crypto:qa-funds-unread').funds, none = sent('crypto:qa-held-unread').holders
  const first = { ...good, funds: noSizes, pending: ['net_assets'] }, second = { ...good, holders: none, pending: ['holders'] }
  for (const pair of [[first, second], [second, first]]) {
    const answers = () => { let times = 0; return () => ({ status: 200, body: structuredClone(pair[times++]) }) }
    const companies = await asking(() => coinCompanies(id, 'USD'), answers()), funds = await asking(() => coinFunds(id, 'USD'), answers())
    assert.deepEqual([companies.asked.length, companies.came], [2, { state: 'ready', data: read() }])
    assert.deepEqual(funds.came, { state: 'ready', data: readCoinFunds(sent(), id, 'USD') })
  }
})

test('the good parts of other answers that are asked for twice are kept too', () => {
  const row = (id: string, more: object) => ({ instrument: { id }, ...more }), size = { value: 5 }
  // The bonds of funds, and their sizes: each answer has one of the two.
  const bonds = { pending: ['net_assets'], peers: [row('A', { years: 3 }), row('B', { years: 7, netAssets: { value: 1 } })] }, sizes = { pending: ['bonds'], peers: [row('B', { netAssets: size }), row('A', { netAssets: size })] }
  const both = { pending: [], peers: [row('A', { years: 3, netAssets: size }), row('B', { years: 7, netAssets: size })] }
  assert.deepEqual([bestOf(bonds, sizes), bestOf(sizes, bonds)], [both, both])
  // A fund beside others: one that is compared by its size alone comes with it.
  const shared = { pending: ['net_assets'], alike: ['A'], compared: [row('A', { cost: 1 })] }, sized = { pending: ['shared_weight'], alike: [], netAssets: size, compared: [row('A', { cost: 1, netAssets: size }), row('B', { netAssets: size })] }
  assert.deepEqual(bestOf(shared, sized), { pending: [], alike: ['A'], netAssets: size, compared: sized.compared })
  // A second one that lost nothing stands as it is, and what neither has is still pending.
  const later = { pending: ['bonds'], peers: [] }
  assert.equal(bestOf({ pending: ['bonds', 'net_assets'], peers: [] }, later), later)
  assert.deepEqual((bestOf({ pending: ['bonds', 'net_assets'], holders: 1 }, { pending: ['bonds', 'holders'], holders: 0 }) as Json), { pending: ['bonds'], holders: 1 })
})
