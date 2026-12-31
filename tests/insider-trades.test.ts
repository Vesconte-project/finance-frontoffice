import assert from 'node:assert/strict'
import test from 'node:test'
import { insiderRole, parseInsiderTrades, tradeWords, type Insider, type InsiderTrade, type InsiderTrades } from '../lib/insider-trades'

const voss: Insider = { name: 'Voss Anneliese', roles: ['director'], title: null }
const side = (filers = 0, byFiler: unknown[] = [], more = false) => ({ filers, trades: filers * 2, more, byFiler })
const person = (value: number | null = 371_000) => ({ insiders: [voss], trades: 2, shares: 2_000, value })
const row = { id: 'a:1', insiders: [voss], tradedOn: '2026-12-10', code: 'P', kind: 'purchase', direction: 'acquired', derivative: false, security: 'Common Stock', shares: 2_000, price: 185.5,
  value: 371_000, sharesAfter: 10_000, ownership: 'direct', form: '4', filedOn: '2026-12-12', amended: false, doubted: false, documentUrl: 'https://www.sec.gov/a.htm', kindName: 'SEC filing', when: null }
const answer = {
  available: true, reason: null, symbol: 'QAS', count: 1, readUntil: '2026-12-30', since: '2024-10-01', source: 'sec_ownership_forms', sourceName: 'US Securities and Exchange Commission (SEC)', historyWindow: null,
  totals: [{ months: 3, from: '2026-09-30', until: '2026-12-30', whole: true, unread: false, doubted: false, purchases: side(1, [person()]), sales: side() }, { months: 12, from: '2025-12-31', until: '2026-12-30', whole: true, unread: false, doubted: false, purchases: side(1, [person()]), sales: side(2, [person(null)]) }],
  rows: [row],
}
const read = (over: Record<string, unknown> = {}) => parseInsiderTrades({ ...answer, ...over }, 'QAS')
const trades = (over: Record<string, unknown> = {}) => { const came = read(over); assert.equal(came?.state, 'read'); return came as Extract<InsiderTrades, { state: 'read' }> }

test('an answer gives its two periods and its newest trades', () => {
  const came = trades()
  assert.deepEqual(came.periods.map(({ key, label, from }) => [key, label, from]), [['3', '3 months', '2026-09-30'], ['12', '12 months', '2025-12-31']])
  assert.deepEqual([came.periods[1].bought.filers, came.periods[1].sold.filers], [1, 2])
  assert.equal(came.latest[0].insiders[0].name, 'Voss Anneliese')
  assert.deepEqual([came.periods[0].until, came.sourceName], ['2026-12-30', 'US Securities and Exchange Commission (SEC)'])
})

test('a period that is not whole is named by its first day, and two that begin on one day are one', () => {
  const [three, twelve] = answer.totals
  assert.deepEqual(trades({ totals: [three, { ...twelve, from: '2026-03-04', whole: false }] }).periods.map(({ label }) => label), ['3 months', 'Since Mar 2026'])
  const loading = trades({ totals: [{ ...three, from: '2026-11-20', whole: false }, { ...twelve, from: '2026-11-20', whole: false }] })
  assert.deepEqual(loading.periods.map(({ label }) => label), ['Since Nov 2026'])
})

test('what is not there yet, a failed read, a company without a number at the SEC and one without trades are four answers', () => {
  const nothing = { count: 0, rows: [], totals: [] }
  assert.deepEqual(read({ ...nothing, available: false, reason: 'insider_trades_unavailable' }), { state: 'failed' })
  assert.deepEqual(read({ ...nothing, reason: 'no_insider_trades_collected_yet', since: null, readUntil: null }), { state: 'being_built' })
  assert.deepEqual(read({ ...nothing, reason: 'company_not_with_the_sec', since: null, readUntil: null }), { state: 'not_there' })
  const none = trades({ count: 0, rows: [], reason: 'no_insider_trades', totals: answer.totals.map((total) => ({ ...total, purchases: side(), sales: side() })) })
  assert.deepEqual([none.periods[0].bought.filers, none.latest.length], [0, 0])
  // A form that could not be read is said of the periods that lack it, with trades and without.
  const [three, twelve] = answer.totals, lacking = [three, { ...twelve, whole: false, unread: true }]
  for (const over of [{}, { count: 0, rows: [], reason: 'some_forms_not_read' }]) assert.deepEqual(trades({ ...over, totals: lacking }).periods.map(({ unread }) => unread), [false, true])
  // The days that were read ended before both periods begin.
  assert.deepEqual(read({ totals: [], readUntil: '2025-06-01' }), { state: 'being_built' })
  // Forms are here, and no day is complete yet: nobody can count them.
  assert.deepEqual(read({ totals: [], since: null, readUntil: null }), { state: 'being_built' })
})

test('an answer of another company or of another shape is no answer', () => {
  for (const bad of [null, [], 'x', { ...answer, symbol: 'QAM' }, { ...answer, available: 'yes' }, { ...answer, totals: null }, { ...answer, rows: {} }, { ...answer, source: '' }, { ...answer, totals: [{ ...answer.totals[0], until: 'soon' }] }, { ...answer, totals: [{ ...answer.totals[0], doubted: undefined }] }, { ...answer, totals: [{ ...answer.totals[0], unread: undefined }] }, { ...answer, rows: [{ ...row, doubted: null }] },
    { ...answer, totals: [{ ...answer.totals[0], purchases: { ...side(), filers: -1 } }] }, { ...answer, totals: [{ ...answer.totals[0], sales: null }] }, { ...answer, totals: [{ ...answer.totals[0], from: '3 months ago' }] },
    { ...answer, rows: [{ ...row, tradedOn: null }] }, { ...answer, rows: [{ ...row, insiders: [] }] }, { ...answer, rows: [{ ...row, shares: '2000' }] },
    { ...answer, rows: [{ ...row, documentUrl: 'javascript:alert(1)' }] }, { ...answer, reason: 'a_new_reason', totals: [] }]) {
    assert.equal(parseInsiderTrades(bad, 'QAS'), null, JSON.stringify(bad)?.slice(0, 80))
  }
})

test('a person is named by the title of the form, and without one by the role', () => {
  assert.equal(insiderRole({ ...voss, title: 'Chief Financial Officer' }), 'Chief Financial Officer')
  assert.equal(insiderRole(voss), 'Director')
  assert.equal(insiderRole({ ...voss, roles: ['director', 'ten_percent_owner'] }), 'Director, owner of over 10%')
  assert.equal(insiderRole({ ...voss, roles: ['ten_percent_owner'] }), 'Owner of over 10%')
  assert.equal(insiderRole({ ...voss, roles: [] }), null)
  // A word that the site does not have yet says nothing and takes nothing away.
  assert.equal(trades({ rows: [{ ...row, insiders: [{ ...voss, roles: ['director', 'founder'] }] }] }).latest[0].insiders[0].roles.length, 1)
})

test('each kind of trade is said in plain words, and what the form leaves out is never zero', () => {
  const [trade] = trades().latest
  const words = (over: Partial<InsiderTrade>) => tradeWords({ ...trade, ...over })
  assert.equal(words({}), 'Bought 2,000 shares at $185.50')
  assert.equal(words({ kind: 'sale', direction: 'disposed' }), 'Sold 2,000 shares at $185.50')
  assert.equal(words({ kind: 'sale', direction: 'disposed', price: null }), 'Sold 2,000 shares, price not reported')
  assert.equal(words({ shares: null }), 'Bought shares at $185.50, number not reported')
  assert.equal(words({ shares: 1 }), 'Bought 1 share at $185.50')
  // A part of a share is never zero shares.
  assert.deepEqual([.4, .0004, .999, 1.4, 2_000.6].map((shares) => words({ shares, price: 0 })), ['0.4 shares', '0.0004 shares', '1 share', '1.4 shares', '2,001 shares'].map((shares) => `Bought ${shares} at $0.00`))
  assert.equal(words({ kind: 'grant', price: 0 }), 'Granted 2,000 shares')
  assert.equal(words({ kind: 'exercise', derivative: true, security: 'Stock Option (Right to Buy)', price: 61.25 }), 'Exercised 2,000 · Stock Option (Right to Buy)')
  assert.equal(words({ kind: 'tax', direction: 'disposed' }), 'Gave up 2,000 shares for tax or costs')
  assert.equal(words({ kind: 'gift', direction: 'disposed', price: 0 }), 'Gave away 2,000 shares')
  assert.equal(words({ kind: 'gift', price: 0 }), 'Received 2,000 shares as a gift')
  assert.equal(words({ kind: 'conversion' }), 'Converted 2,000 shares')
  assert.equal(words({ kind: 'other' }), 'Acquired 2,000 shares')
  assert.equal(words({ kind: 'other', direction: 'disposed' }), 'Disposed of 2,000 shares')
  // An option bought is no share bought.
  assert.equal(words({ derivative: true, security: 'Call option' }), 'Bought 2,000 · Call option')
})
