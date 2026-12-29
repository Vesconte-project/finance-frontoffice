import assert from 'node:assert/strict'
import test from 'node:test'
import { AnswerError } from '../lib/instruments/contract'
import { balanceWords, stretchesOf, usualOf, type Lending } from '../lib/instruments/lending'
import { readLending } from '../lib/instruments/lending-reader'
import { lendingStandards } from '../lib/instruments/lending-source'
// The answers of the stub backend.
const { instrumentLendingFixture } = require('../../e2e/fixtures/instrument-lending.mjs') as { instrumentLendingFixture: (path: string, query?: URLSearchParams) => { status: number; body: unknown } | null } // eslint-disable-line @typescript-eslint/no-require-imports

/* What banks said of their loans to companies: how the answer is read, and every word said of it. */

type Json = any // eslint-disable-line @typescript-eslint/no-explicit-any -- answers with whatever one test changes in them
const ID = 'credit:qa-lending'
const sent = (id = ID): Json => structuredClone(instrumentLendingFixture(`/v1/instruments/${id}/study`, new URLSearchParams('line=lending_standards'))!.body)
const read = (id = ID, change: (body: Json) => void = () => {}) => { const body = sent(id); change(body); return readLending(body, id) }
const lending = (id?: string, change?: (body: Json) => void) => read(id, change) as Lending
const refused = (change: (body: Json) => void) => assert.throws(() => read(ID, change), AnswerError)

test('two sizes of borrower, by quarter since 1990, each with its newest figure and its usual range', () => {
  const { sizes, ranges } = lending()
  assert.deepEqual(sizes.map(({ label, newest, usual, years }) => [label, newest, usual, years]), [
    ['Large and mid-size firms', { date: '2026-Q4', value: 1.7 }, sent().standards[0].place.usual, 20],
    ['Small firms', { date: '2026-Q4', value: 5.1 }, sent().standards[1].place.usual, 20],
  ])
  for (const { points } of sizes) assert.deepEqual([points.length, points[0].date, points.at(-1)!.date], [147, '1990-Q2', '2026-Q4'])
  assert.deepEqual(ranges.map(({ key, from }) => [key, from]), [['1Y', '2025-Q4'], ['5Y', '2021-Q4'], ['10Y', '2016-Q4'], ['All', '1990-Q2']])
  assert.equal(usualOf(sizes), 'Usual range, 20 years')
  // Half a year is three quarters, which is no line to choose. All of them stays, however short.
  assert.ok(sent().ranges.some(({ key }: Json) => key === '6M'))
  assert.deepEqual(lending(ID, (body) => { body.ranges = body.ranges.map((range: Json) => ({ ...range, from: '2026-04-01' })) }).ranges.map(({ key }) => key), ['All'])
})

test('more banks tightened, eased, or as many did each: never no change, and never a share of the banks', () => {
  const { sizes: [large, small] } = lending()
  assert.equal(balanceWords(large), 'More banks tightened')
  assert.equal(balanceWords(small), 'More banks tightened, every quarter since Q4 2025')
  const [one] = lending(`${ID}-one`).sizes
  assert.equal(balanceWords(one), 'As many banks tightened as eased')
  assert.equal(balanceWords({ ...large, balance: 'eased', since: null }), 'More banks eased')
})

test('each stretch in which more banks tightened is a band of the first line, and says of whom', () => {
  const { sizes } = lending(), bands = stretchesOf(sizes)
  assert.equal(bands.length, sent().standards[0].tightened.length)
  assert.deepEqual(new Set(bands.map(({ label }) => label)), new Set(['More banks tightened: large and mid-size firms']))
  assert.deepEqual([bands[0].from, bands.at(-1)!.to], ['1990-Q2', '2026-Q4'])
  assert.deepEqual(new Set(stretchesOf(lending(`${ID}-one`).sizes).map(({ label }) => label)), new Set(['More banks tightened: small firms']))
})

test('one size alone is the line; a quarter missing stops it, and too short a history has no usual range', () => {
  const { sizes } = lending(`${ID}-one`)
  assert.deepEqual(sizes.map(({ key, label, usual }) => [key, label, usual]), [['small-firms', 'Small firms', null]])
  assert.deepEqual(sizes[0].gaps, [{ from: '2026-Q1', to: '2026-Q1', reason: 'Not published', series: 'small-firms' }])
  assert.equal(usualOf(sizes), null)
})

test('a size without the newest quarter keeps its own', () => {
  assert.deepEqual(lending(`${ID}-behind`).sizes.map(({ newest }) => newest.date), ['2026-Q4', '2026-Q3'])
})

test('a size the site has no words for is left out, and without any there is nothing', () => {
  const kept: string[] = [], log = console.error
  console.error = (...words) => { kept.push(words.join(' ')) }
  try {
    assert.deepEqual(lending(ID, (body) => { body.standards[1].borrowers = 'qa-farms' }).sizes.map(({ label }) => label), ['Large and mid-size firms'])
    assert.equal(read(ID, (body) => { for (const one of body.standards) one.borrowers = 'qa-farms' }), null)
  } finally { console.error = log }
  assert.match(kept[0], /qa-farms/)
  assert.equal(read(`${ID}-none`), null)
})

test('an answer that is not what the contract says is refused whole', () => {
  assert.throws(() => read(`${ID}-broken`), AnswerError)
  refused((body) => { body.instrument.id = 'credit:qa-other' })
  refused((body) => { body.line = 'spread' })
  refused((body) => { body.every = 'month' })
  refused((body) => { body.missing = 'qa' })
  refused((body) => { body.standards.pop() })
  refused((body) => { body.standards[0].balance = 'eased' })
  refused((body) => { body.standards[0].tightened[0].from = '1990-05-01' })
  refused((body) => { body.series[0].points[3].value = null })
  refused((body) => { body.ranges = [] })
})

/** The site asks as it does live, of a backend that answers by the end of the address. */
async function asking<T>(ask: () => Promise<T>, answer: (url: string) => { status: number; body?: unknown }) {
  const asked: string[] = [], real = { fetch: globalThis.fetch, url: process.env.BACKEND_BASE_URL, log: console.error }
  process.env.BACKEND_BASE_URL = 'http://backend.test'
  console.error = () => {}
  globalThis.fetch = (async (input: RequestInfo | URL) => { const { status, body = {} } = answer(String(input)); asked.push(String(input).split('/').at(-1)!); return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } }) }) as typeof fetch
  try { return { came: await ask(), asked } } finally { globalThis.fetch = real.fetch; console.error = real.log; if (real.url === undefined) delete process.env.BACKEND_BASE_URL; else process.env.BACKEND_BASE_URL = real.url }
}

test('without figures, from a backend that does not know the line, and when it does not load, the place waits', async () => {
  for (const answer of [{ status: 422 }, { status: 404 }, { status: 500 }, { status: 409 }, { status: 200, body: sent(`${ID}-none`) }, { status: 200, body: sent(`${ID}-broken`) }]) assert.deepEqual((await asking(() => lendingStandards(ID), () => answer)).came, { state: 'ready', data: null }, String(answer.status))
  const { came, asked } = await asking(() => lendingStandards(ID), () => ({ status: 200, body: sent() }))
  assert.deepEqual([came.state, asked], ['ready', ['study?line=lending_standards']])
})
