import assert from 'node:assert/strict'
import test from 'node:test'
import { counted, inSentence, leftOutWords, mayBeOther, whoWords } from '../lib/instruments/commodity-companies'
import { readCompaniesAround, readCompaniesMoved } from '../lib/instruments/commodity-companies-reader'
import { AnswerError } from '../lib/instruments/contract'
import { companiesAround, companiesMoved } from '../lib/instruments/market-source'

/* eslint-disable @typescript-eslint/no-explicit-any */
const ID = 'commodity:qa-metal'
async function sent(end: 'related' | 'exposure', id = ID): Promise<any> {
  const from: string = `${process.cwd()}/e2e/fixtures/instrument-commodity-companies.mjs`
  const { instrumentCommodityCompaniesFixture } = await (new Function('from', 'return import(from)') as (from: string) => Promise<any>)(from)
  return instrumentCommodityCompaniesFixture(`/v1/instruments/${id}/${end}`).body
}
const quiet = async <T>(run: () => T | Promise<T>): Promise<{ came: T; said: string[] }> => { const { error } = console, said: string[] = []; console.error = (...what) => { said.push(what.join(' ')) }; try { return { came: await run(), said } } finally { console.error = error } }

test('the companies around a commodity come by how closely each moved with it, whatever the way, and open their pages', async () => {
  const raw = await sent('related'), came = readCompaniesAround(raw, ID)!
  // Three have no prices to compare, and one too few weeks.
  assert.deepEqual([came.connections.length, came.held, came.line, came.counted], [20, 26, null, 'with dividends, in US dollars'])
  const ties = came.connections.map(({ link }) => Math.abs(link!.value))
  assert.deepEqual(ties, [...ties].sort((a, b) => b - a))
  // One that moves against it is as near as one that moves with it.
  assert.equal(came.connections.find(({ key }) => key === 'QM07')!.link!.value, -0.71)
  const [first] = came.connections
  assert.deepEqual([first.kind, first.href, first.short, first.group, first.change!.basis], ['company', '/stocks/QM01', 'QM01', 'Metal & Ore E&P', 'with dividends, in US dollars'])
  assert.equal(came.note, 'The 20 closest of the 30 largest companies we follow today under “Metal & Ore E&P”. Qa metal may not be most of what each sells.')
  assert.deepEqual(came.sources, [{ words: 'Source: Yahoo Finance.', figures: ['Related companies'], ours: ['Related companies'] }])
  const noPage = readCompaniesAround({ ...raw, peers: raw.peers.map((peer: any) => ({ ...peer, instrument: { ...peer.instrument, hasPage: false } })) }, ID)!
  assert.ok(noPage.connections.every(({ href }) => href === undefined))
})

test('what each did beyond world shares keeps the two sides apart, and says from when and why not', async () => {
  const came = readCompaniesMoved(await sent('exposure'), ID)!, by = (key: string) => came.rows.find((row) => row.key === key)!
  assert.deepEqual([came.move, came.from, came.to, came.rose, came.fell, came.world], [4.6, '2011-12', '2026-11', 45, 41, 'Qa World Shares ETF'])
  assert.deepEqual([by('QM01').rose, by('QM01').fell, by('QM01').since, by('QM01').href], [7.4, -6.1, null, '/stocks/QM01'])
  assert.deepEqual(['QM01', 'QM04'].map((key) => [by(key).roseMonths, by(key).fellMonths]), [[45, 41], [24, 10]], 'each has its own months')
  assert.deepEqual([by('QM04').since, by('QM04').missing], ['2019-04', null], 'one that came later says so')
  assert.deepEqual(['QM06', 'QM08', 'QM09', 'QM10'].map((key) => [by(key).rose, by(key).missing]), [[null, 'Prices stopped'], [null, 'Being checked'], [null, 'Few months'], [null, 'No exchange rate']])
  const unlinked = await sent('exposure')
  unlinked.companies.rows[0].instrument.hasPage = false
  assert.equal(readCompaniesMoved(unlinked, ID)!.rows[0].href, null)
  // Those without figures stand last, and nothing else leaves the order of size.
  assert.deepEqual(came.rows.slice(-4).map(({ key }) => key), ['QM06', 'QM08', 'QM09', 'QM10'])
  assert.deepEqual(came.rows.slice(0, 5).map(({ key }) => key), ['QM01', 'QM02', 'QM03', 'QM04', 'QM05'])
  assert.deepEqual(came.sources, [{ words: 'Source: Yahoo Finance.', figures: ['Share price reaction'], ours: ['Share price reaction'] }])
})

test('a company that was there from the first month that counts does not say since when', async () => {
  const raw = await sent('exposure'), { companies } = raw
  companies.leftOut = [{ month: '2011-12-01', why: 'contract' }, { month: '2012-01-01', why: 'days' }, ...companies.leftOut]
  companies.months -= 2
  for (const row of companies.rows) if (row.since === '2011-12-01') { row.since = '2012-02-01'; row.months -= 2 }
  const { rows } = readCompaniesMoved(raw, ID)!
  assert.deepEqual(rows.filter(({ since }) => since).map(({ key, since }) => [key, since]), [['QM04', '2019-04']])
  companies.rows[1].since = '2012-03-01'
  assert.equal(readCompaniesMoved(raw, ID)!.rows[1].since, '2012-03')
})

test('the months that do not count are named, each with why', async () => {
  const { leftOut } = readCompaniesMoved(await sent('exposure'), ID)!
  assert.equal(leftOutWords(leftOut), 'Not counted: Apr 2013 and Jul 2025 (perhaps a change of contract), Apr 2020 (price of zero or less).')
  assert.equal(leftOutWords([{ month: '2023-05', why: 'days' }]), 'Not counted: May 2023 (days missing).')
  assert.equal(leftOutWords([]), null)
  const raw = await sent('exposure')
  raw.companies.leftOut[0].why = 'something_new'
  const { came, said } = await quiet(() => readCompaniesMoved(raw, ID)!)
  assert.match(leftOutWords(came.leftOut)!, /^Not counted: Apr 2013 \(another reason\), Apr 2020/)
  assert.match(said.join(), /something_new/)
})

test('who they are is said by how many are followed', () => {
  const industry = 'Gold'
  assert.equal(whoWords({ followed: 41, largest: 30, industry }), 'The 30 largest companies we follow today under “Gold”')
  assert.equal(whoWords({ followed: 12, largest: 30, industry }), 'The 12 companies we follow today under “Gold”')
  assert.equal(whoWords({ followed: 12, largest: 30, industry }, 12), 'The 12 companies we follow today under “Gold”')
  assert.equal(whoWords({ followed: 12, largest: 30, industry }, 10), '10 of the 12 companies we follow today under “Gold”')
  assert.equal(mayBeOther('Gold'), 'Gold may not be most of what each sells.')
  assert.deepEqual(['Gold', 'Crude oil', 'US wheat', 'WTI oil'].map(inSentence), ['gold', 'crude oil', 'US wheat', 'WTI oil'])
  assert.deepEqual([counted(1), counted(45)], ['1 month', '45 months'])
})

test('any reason for none leaves the place that waits, and so does a backend from before them', async () => {
  for (const missing of ['no_industry', 'few_companies', 'no_price', 'not_ready', 'fx_rates_unavailable']) {
    const none = (raw: any) => ({ ...raw, peers: [], companies: { ...raw.companies, missing, rows: [], followed: null } })
    assert.equal(readCompaniesAround(none(await sent('related')), ID), null, missing)
    assert.equal(readCompaniesMoved(none(await sent('exposure')), ID), null, missing)
  }
  assert.equal(readCompaniesMoved({ ...await sent('exposure'), companies: { industry: 'Gold', missing: 'few_months', rows: [] } }, ID), null)
  for (const read of [readCompaniesAround, readCompaniesMoved]) {
    const id = 'commodity:qa-metal-long-old', end = read === readCompaniesAround ? 'related' : 'exposure'
    assert.equal(read(await sent(end, id), id), null)
    const odd = await sent(end), { came, said } = await quiet(() => read({ ...odd, companies: { ...odd.companies, missing: 'something_new' } }, ID))
    assert.equal(came, null)
    assert.match(said.join(), /something_new/)
  }
})

test('an answer that is not the contract’s is refused', async () => {
  const raw = await sent('exposure'), with_ = (more: object) => () => readCompaniesMoved({ ...raw, companies: { ...raw.companies, ...more } }, ID), [first, ...rest] = raw.companies.rows
  assert.throws(with_({ rows: [{ ...first, rose: null }, ...rest] }), AnswerError, 'no figure and no reason')
  assert.throws(with_({ rows: [{ ...first, missing: 'stopped' }, ...rest] }), AnswerError, 'a figure and a reason for none')
  assert.throws(with_({ rows: [{ ...first, roseMonths: 46 }, ...rest] }), AnswerError, 'more months than the commodity rose in')
  assert.throws(with_({ rows: [{ ...first, fellMonths: 42 }, ...rest] }), AnswerError, 'more months than it fell in')
  assert.throws(with_({ rows: [{ ...first, fellMonths: 0 }, ...rest] }), AnswerError, 'a figure of no month')
  assert.throws(with_({ rows: [{ ...first, months: 85 }, ...rest] }), AnswerError, 'more large months than months')
  assert.throws(with_({ which: 'all_ever' }), AnswerError)
  assert.throws(with_({ months: 100 }), AnswerError, 'months that do not add up')
  const peers = await sent('related')
  assert.throws(() => readCompaniesAround({ ...peers, peers: peers.peers.map((peer: any) => ({ ...peer, currency: 'EUR' })) }, ID), AnswerError)
})

test('a reason for no figure that has no words here is still no zero', async () => {
  const raw = await sent('exposure')
  raw.companies.rows[5].missing = 'something_new'
  const { came, said } = await quiet(() => readCompaniesMoved(raw, ID)!)
  assert.equal(came.rows.find(({ key }) => key === 'QM06')!.missing, 'Not worked out')
  assert.match(said.join(), /something_new/)
})

test('companies still being worked out are asked for once more, and none after that is no sign that there are none', async () => {
  const { fetch, setTimeout: timer } = globalThis, asked: string[] = [], base = process.env.BACKEND_BASE_URL
  process.env.BACKEND_BASE_URL = 'http://backend.test'
  let status = 200, answers: any[] = []
  globalThis.fetch = (async (input: any) => { asked.push(String(input.url ?? input)); return Response.json(answers.length > 1 ? answers.shift() : answers[0], { status }) }) as typeof fetch
  globalThis.setTimeout = ((run: () => void, ms: number) => timer(run, ms === 3000 ? 0 : ms)) as typeof setTimeout
  try {
    const full = await sent('exposure'), pending = { pending: ['companies'] }, none = { ...full, companies: { ...full.companies, missing: 'not_ready', rows: [] } }, few = { ...full, companies: { ...full.companies, rows: full.companies.rows.slice(0, 6) }, ...pending }
    answers = [few, full]
    assert.equal(((await companiesMoved(ID)) as any).data.rows.length, 30)
    assert.equal(asked.length, 2)
    // What came holds when the second has no more, and one that still has nothing can be asked for again.
    answers = [few]
    assert.equal(((await companiesMoved(ID)) as any).data.rows.length, 6)
    answers = [{ ...none, ...pending }]
    assert.deepEqual(await companiesMoved(ID), { state: 'failed' })
    answers = [none]
    assert.deepEqual(await companiesMoved(ID), { state: 'ready', data: null })
    const around = await sent('related')
    answers = [{ ...around, peers: around.peers.slice(0, 5), ...pending }, around]
    assert.equal(((await companiesAround(ID)) as any).data.held, 26)
    // The sizes of its funds are of another part: the companies do not wait for them, nor fail.
    const without = { ...around, companies: { missing: 'few_companies' }, peers: [], pending: ['net_assets'] }, before = asked.length
    answers = [without]
    assert.deepEqual([await companiesAround(ID), asked.length - before], [{ state: 'ready', data: null }, 1])
    status = 404
    assert.deepEqual([await companiesAround(ID), await companiesMoved(ID)], [{ state: 'ready', data: null }, { state: 'ready', data: null }])
    assert.ok(asked.every((url) => /\/v1\/instruments\/commodity(:|%3A)qa-metal\/(related|exposure)$/.test(url)), asked.join())
  } finally { globalThis.fetch = fetch; globalThis.setTimeout = timer; if (base === undefined) delete process.env.BACKEND_BASE_URL; else process.env.BACKEND_BASE_URL = base }
})
