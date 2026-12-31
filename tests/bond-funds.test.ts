import assert from 'node:assert/strict'
import test from 'node:test'
import { whyNoYears, yearsScale, yearsWords, type BondFund, type BondFundGroups } from '../lib/instruments/bond-funds'
import { readBondFunds } from '../lib/instruments/bond-funds-reader'
import { bondFunds } from '../lib/instruments/bond-funds-source'
import { AnswerError } from '../lib/instruments/contract'
import { lineScale, listedWords, sizeProvider, sizeWords, whyNoMoney } from '../lib/instruments/held-funds'
// The answers of the stub backend.
const { instrumentBondFundsFixture } = require('../../e2e/fixtures/instrument-bond-funds.mjs') as { instrumentBondFundsFixture: (path: string) => { status: number; body: unknown } | null } // eslint-disable-line @typescript-eslint/no-require-imports

/* The funds that hold the bonds of a page: how the answer is read, which of them are groups, what each lacks, and what an answer without them becomes. */

type Json = any // eslint-disable-line @typescript-eslint/no-explicit-any -- answers with whatever one test changes in them
const sent = (id: string): Json => instrumentBondFundsFixture(`/v1/instruments/${id}/related`)!.body
const read = (id: string, change: (body: Json) => void = () => {}) => { const body = sent(id); change(body); return readBondFunds(body, id, id.startsWith('credit') ? 'credit' : 'yields') }
const HELD = 'yields:qa-held', LOANS = 'credit:qa-loans'
const groupsOf = (id: string, change?: (body: Json) => void) => (read(id, change) as { groups: BondFundGroups }).groups
const fundOf = (code: string, id = HELD, change?: (body: Json) => void): BondFund => groupsOf(id, change).flatMap(({ funds }) => funds).find(({ key }) => key === code)!
const refused = (change: (body: Json) => void, id = HELD) => assert.throws(() => read(id, change), AnswerError)

test('a fund has its years with the day of its list, its cost, its size and its year', () => {
  const fund = fundOf('QHXLG'), { change, line, ...rest } = fund
  assert.deepEqual(rest, {
    key: 'QHXLG', name: 'Qa Longest Government Bond Exchange-Traded Fund of the Whole Market', href: '/stocks/QHXLG', says: null, date: '2026-08-31', years: { average: 26, from: 22, to: 29.2 }, why: null,
    cost: { value: 0.15, waived: false }, size: { value: 48_200_000_000 / 4 ** 1.6, currency: 'USD', date: '2026-08-31', source: 'filings' }, without: {},
  })
  const own = sent(HELD).peers.find((row: Json) => row.instrument.id === 'QHXLG')
  assert.deepEqual([change!.value, change!.unit, change!.tone, change!.basis], [own.change.value, 'percent', 'price', 'with payouts'])
  assert.deepEqual(line, own.line.values)
  assert.equal(fundOf('QHSHT').cost!.waived, true)
})

test('those linked to inflation are a group apart, and each group keeps the order it came in', () => {
  const groups = groupsOf(HELD), rows: Json[] = sent(HELD).peers
  assert.deepEqual(groups.map(({ key, title }) => [key, title]), [['plain', 'Not linked to inflation'], ['linked', 'Linked to inflation']])
  for (const [index, linked] of [false, true].entries()) assert.deepEqual(groups[index].funds.map(({ key }) => key), rows.filter((row) => row.linked === linked).map((row) => row.instrument.id))
  // One group alone says only what a reader would not take for granted.
  const only = (linked: boolean) => groupsOf(HELD, (body) => { body.peers = body.peers.filter((row: Json) => row.linked === linked) }).map(({ title }) => title)
  assert.deepEqual([only(false), only(true)], [[null], ['Linked to inflation']])
})

test('what a fund lacks is missing, never a zero', () => {
  const young = fundOf('QHNEW'), odd = fundOf('QHODD')
  assert.deepEqual([young.cost, young.change, young.line], [null, null, null])
  assert.deepEqual([odd.years, odd.why, odd.size, odd.date], [null, 'few_dated', null, '2026-09-30'])
  // A cost of zero is a cost.
  assert.deepEqual(fundOf('QHBIL', HELD, (body) => { body.peers[0].cost.value = 0 }).cost, { value: 0, waived: false })
  assert.equal(fundOf('QHBIL', HELD, (body) => { delete body.peers[0].netAssets }).size, null)
  // A figure without its money says that, and one that is not there says nothing more.
  assert.deepEqual([odd.without, young.without], [{ size: 'currency_unknown' }, {}])
  assert.equal(whyNoMoney('currency_unknown'), 'Its currency is not known.')
  // An amount in no known money is no amount.
  assert.equal(fundOf('QHBIL', HELD, (body) => { body.peers[0].netAssets.currency = null }).size, null)
})

test('each reason for no years has its words, and one without words here is said to be not known, and logged', () => {
  const why = (code: string) => whyNoYears(fundOf('QHODD', HELD, (body) => { body.peers.find((row: Json) => row.instrument.id === 'QHODD').noYears = code }).why!)
  const said = ['no_list', 'old_list', 'no_maturities', 'few_dated'].map(why)
  assert.equal(new Set(said.map(({ reason }) => reason)).size, 4)
  for (const { reason, detail } of said) { assert.ok(reason.split(' ').length <= 3, reason); assert.ok(detail!.split(' ').length <= 20, detail) }
  const logged: unknown[][] = [], log = console.error
  console.error = (...words) => { logged.push(words) }
  try { assert.deepEqual(why('unheard_of'), { reason: 'Not known' }) } finally { console.error = log }
  assert.match(String(logged[0]), /unheard_of/)
})

test('those of company credit say which companies they lend to, and only one with a page is a link', () => {
  const [{ title, funds }, ...more] = groupsOf(LOANS)
  assert.deepEqual([title, more.length], [null, 0])
  assert.deepEqual(funds.map(({ says, href }) => [says, href]), [['Safer companies', '/stocks/QLSAF'], ['Riskier companies', null]])
  // Of a government's bonds every page opens, and the answer does not say it.
  assert.equal(fundOf('QHBIL').href, '/stocks/QHBIL')
  const [, none] = groupsOf('credit:qa-loans-new')[0].funds
  assert.deepEqual([none.why, none.date, none.cost, none.size], ['no_list', null, null, null])
})

test('no funds is one of three things: a place that waits, bonds that no list tells, and one still being worked out', () => {
  assert.equal(read('yields:qa-held-few'), null)
  assert.deepEqual(read('yields:qa-held-away'), { none: 'not_here' })
  assert.deepEqual(read('yields:qa-held-stuck'), { none: 'pending' })
  // A backend from before these funds.
  assert.equal(read('yields:qa-held-old'), null)
  assert.equal(read('credit:qa-bonds'), null)
  assert.equal(read(LOANS, (body) => { body.peers = [] }), null)
  // The funds of credit are there while their years are worked out.
  assert.deepEqual(groupsOf('credit:qa-loans-stuck')[0].funds.map(({ years, why }) => [years, why]), [[null, 'pending'], [null, 'pending']])
})

test('an answer that is not what the contract says is refused', () => {
  refused((body) => { body.instrument.id = 'yields:qa-land' })
  refused((body) => { body.peers[0].instrument.kind = 'company' })
  refused((body) => { delete body.peers[0].linked })
  refused((body) => { body.peers[0].yearsFrom = 9 })
  refused((body) => { body.peers[0].years = -1 })
  refused((body) => { delete body.peers[0].yearsTo })
  refused((body) => { delete body.peers[0].date })
  // Years beside a reason for none, and neither of them.
  refused((body) => { body.peers[0].noYears = 'few_dated' })
  refused((body) => { for (const key of ['years', 'yearsFrom', 'yearsTo']) delete body.peers[0][key] })
  refused((body) => { body.peers[0].cost.value = '0.03%' })
})

test('every bar is on one scale, from zero, with a few whole years written on it', () => {
  const scale = (...most: number[]) => yearsScale(most.map((to) => ({ years: { average: to, from: 0, to } })))
  assert.deepEqual(scale(29.2, 0.5), [0, 10, 20, 30])
  assert.deepEqual(scale(0.4), [0, 1])
  assert.deepEqual(scale(3), [0, 1, 2, 3])
  assert.deepEqual(scale(30), [0, 10, 20, 30])
  assert.deepEqual(scale(6.6), [0, 2, 4, 6, 8])
  assert.deepEqual(scale(61), [0, 20, 40, 60, 80])
  // Nobody has years: there is nothing to put on it.
  assert.equal(yearsScale([{ years: null }]), null)
  // An average can be past the middle 80%, where a few bonds are far longer than the others.
  assert.deepEqual(yearsScale([{ years: { average: 12, from: 0.1, to: 0.9 } }]), [0, 5, 10, 15])
  assert.equal(yearsWords({ average: 26, from: 22, to: 29.2 }), '26.0 years on average, the middle 80% from 22.0 to 29.2')
  // The lines of the year are on one scale too, so that the calm ones look calm.
  assert.deepEqual(lineScale([{ line: [100, 104, 98] }, { line: null }, { line: [100, 91, 101] }]), [91, 104])
})

/** The site asks as it does live, of a backend that answers each time with the next of these. */
async function asking(id: string, answers: readonly { status: number; body: unknown }[]) {
  const asked: string[] = [], real = { fetch: globalThis.fetch, timer: globalThis.setTimeout, url: process.env.BACKEND_BASE_URL }, waits: number[] = []
  process.env.BACKEND_BASE_URL = 'http://backend.test'
  globalThis.fetch = (async (input: RequestInfo | URL) => { const { status, body } = answers[Math.min(asked.length, answers.length - 1)]; asked.push(String(input)); return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } }) }) as typeof fetch
  // The wait before it asks again is noted, not waited for.
  globalThis.setTimeout = ((run: () => void, ms: number, ...more: []) => { if (ms === 3000) waits.push(ms); return real.timer(run, ms === 3000 ? 0 : ms, ...more) }) as typeof setTimeout
  try { return { came: await bondFunds(id.split(':')[0] as 'yields' | 'credit', id), asked, waits } } finally { globalThis.fetch = real.fetch; globalThis.setTimeout = real.timer; if (real.url === undefined) delete process.env.BACKEND_BASE_URL; else process.env.BACKEND_BASE_URL = real.url }
}
const ok = (id: string, as = id) => { const body = sent(id); body.instrument.id = as; return { status: 200, body } }

test('what is still being worked out is asked for once more, and then the page stops asking', async () => {
  const later = await asking(HELD, [ok('yields:qa-held-stuck', HELD), ok(HELD)])
  assert.deepEqual([later.asked.length, later.waits.length, later.came.state], [2, 1, 'ready'])
  assert.ok('groups' in (later.came as Json).data)
  assert.ok(later.asked.every((url) => url === `http://backend.test/v1/instruments/${encodeURIComponent(HELD)}/related`), later.asked[0])
  // Still nothing: the block did not load, which the reader can try again.
  const never = await asking(HELD, [ok('yields:qa-held-stuck', HELD)])
  assert.deepEqual([never.asked.length, never.came], [2, { state: 'failed' }])
  // The funds of credit are drawn without their years.
  const without = await asking(LOANS, [ok('credit:qa-loans-stuck', LOANS)])
  assert.deepEqual([without.asked.length, without.came.state], [2, 'ready'])
  // What came first stays when the second does not come.
  const once = await asking(LOANS, [ok('credit:qa-loans-stuck', LOANS), { status: 500, body: {} }])
  assert.equal(once.came.state, 'ready')
  const whole = await asking(HELD, [ok(HELD)])
  assert.deepEqual([whole.asked.length, whole.waits.length], [1, 0])
})

test('a backend that does not know the question has no funds, and one that fails is a block that did not load', async () => {
  for (const status of [404, 422]) assert.deepEqual((await asking(HELD, [{ status, body: {} }])).came, { state: 'ready', data: null })
  assert.deepEqual((await asking(HELD, [{ status: 500, body: {} }])).came, { state: 'failed' })
})

test('the scale of the years ends past the longest bar, not past the longest average', () => {
  assert.deepEqual(yearsScale([{ years: { average: 8, from: 2, to: 12 } }]), [0, 5, 10, 15])
})

test('a list that reaches the most that are sent says that they are the largest', () => {
  assert.deepEqual([listedWords(59), listedWords(60)], [null, 'At most the 60 largest are listed.'])
})

test('a size says whose figure it is, and one of a backend that does not say it is of a filed list', () => {
  assert.deepEqual([fundOf('QHNEW').size!.source, fundOf('QHXLG').size!.source], ['yahoo', 'filings'])
  assert.equal(fundOf('QHNEW', HELD, (body) => { for (const row of body.peers) delete row.netAssets.source }).size!.source, 'filings')
  const from = (source: unknown) => fundOf('QHNEW', HELD, (body) => { for (const row of body.peers) if (row.netAssets) row.netAssets.source = source }).size!.source
  assert.deepEqual([from('Another source'), from(null)], ['Another source', null])
  assert.deepEqual(['filings', 'yahoo', 'Another source', null].map(sizeProvider), [null, 'Yahoo', 'Another source', 'Source not known'])
  refused((body) => { body.peers[0].netAssets.source = ' ' })
  const filed = { date: '2026-09-30', source: 'filings' } as const, older = { ...filed, date: '2026-08-31' }, yahoo = { date: '2026-12-23', source: 'yahoo' } as const
  assert.equal(sizeWords([]), null)
  assert.equal(sizeWords([filed]), 'Size is the net assets of every share class, as of Sep 30, 2026.')
  assert.equal(sizeWords([filed, older]), 'Size is the net assets of every share class, on each fund’s date: Aug 31, 2026 to Sep 30, 2026.')
  assert.equal(sizeWords([yahoo]), 'Size is Yahoo’s figure, as of Dec 23, 2026.')
  assert.equal(sizeWords([filed, yahoo]), 'Size is the net assets of every share class, as of Sep 30, 2026. Where it says Yahoo, size is Yahoo’s figure, as of Dec 23, 2026.')
  assert.equal(sizeWords([{ ...filed, of: 'QA' }, { ...yahoo, of: 'QB' }, { ...yahoo, of: 'QC' }]), 'Size is the net assets of every share class, as of Sep 30, 2026. The size of QB and QC is Yahoo’s figure, as of Dec 23, 2026.')
  const other = { ...yahoo, source: 'Another source' }
  assert.equal(sizeWords([other]), 'Size is the figure of Another source, as of Dec 23, 2026.')
  assert.equal(sizeWords([yahoo, other, { ...yahoo, source: null }]), 'Where it says Yahoo, size is Yahoo’s figure, as of Dec 23, 2026. Where it says Another source, size is the figure of Another source, as of Dec 23, 2026. Where it says Source not known, size is the figure of a source whose name is not available now, as of Dec 23, 2026.')
})

test('sizes that could not be read leave the years as they are, and a missing size may exist', () => {
  for (const id of [HELD, LOANS]) {
    const change = (body: Json) => { body.pending = ['net_assets']; for (const row of body.peers) delete row.netAssets }, all = groupsOf(id, change).flatMap(({ funds }) => funds)
    assert.ok(all.every(({ size, without }) => size === null && without.size === 'unread'))
    assert.deepEqual(all.map(({ years, why }) => [years, why]), groupsOf(id).flatMap(({ funds }) => funds).map(({ years, why }) => [years, why]))
  }
  // Too few funds are too few, not a list that is still being added up.
  assert.equal(read(HELD, (body) => { Object.assign(body, { peers: [], noFunds: 'few_funds', pending: ['net_assets'] }) }), null)
  // Which bonds follow inflation is not read yet: the place waits, and that is no news for the log.
  const warned: unknown[] = [], keep = [console.warn, console.error] as const
  console.warn = console.error = (...words: unknown[]) => { warned.push(words) }
  try {
    assert.equal(read(HELD, (body) => { Object.assign(body, { peers: [], noFunds: 'not_told' }) }), null)
    assert.deepEqual(warned, [])
    read(HELD, (body) => { Object.assign(body, { peers: [], noFunds: 'a_new_word' }) })
    assert.equal(warned.length, 1)
  } finally { [console.warn, console.error] = keep }
  assert.throws(() => read(HELD, (body) => { body.pending = ['net_assets']; delete body.peers[0].years; delete body.peers[0].noYears }), AnswerError)
})
