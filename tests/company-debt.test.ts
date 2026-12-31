import assert from 'node:assert/strict'
import test from 'node:test'
import { besideDue, DEBT_SORTS, knownWords, leasesWords, leftOutWords, outsideWords, paleWords, stepWords, whoseWords, whyFewDebts, type CompanyDebt, type DebtAsk } from '../lib/instruments/company-debt'
import { readCompanyDebt, readDebtPage } from '../lib/instruments/company-debt-reader'
import { AnswerError } from '../lib/instruments/contract'
// The answers of the stub backend.
const { instrumentCompanyDebtFixture } = require('../../e2e/fixtures/instrument-company-debt.mjs') as { instrumentCompanyDebtFixture: (path: string, query?: URLSearchParams) => { status: number; body: unknown } | null } // eslint-disable-line @typescript-eslint/no-require-imports

/* What the companies of a credit market owe: how the answer is read, and the words said of it. */

type Json = any // eslint-disable-line @typescript-eslint/no-explicit-any -- answers with whatever one test changes in them
const ID = 'credit:qa-debt'
const sent = (id = ID, { sort, page }: DebtAsk = { sort: 'debt', page: 0 }): Json => structuredClone(instrumentCompanyDebtFixture(`/v1/instruments/${id}/debt`, new URLSearchParams({ sort, page: String(page) }))!.body)
const read = (id = ID, change: (body: Json) => void = () => {}) => { const body = sent(id); change(body); return readCompanyDebt(body, id, 2026) as CompanyDebt }
const refused = (change: (body: Json) => void) => assert.throws(() => read(ID, change), AnswerError)

test('the years come as they were sent, with how much of the known debt they are and the days of the accounts', () => {
  const { due, scope } = read(), body = sent()
  assert.deepEqual(due.years.map(({ year, value }) => [year, value]), body.maturities.years.map(({ year, value }: Json) => [year, value]))
  assert.deepEqual([due.known, due.share, due.from, due.to, due.now], [body.debt.value, 86.8721, '2025-01-31', '2026-06-30', 2026])
  assert.deepEqual(scope, { country: 'US', currency: 'USD', companies: 140, financial: 27, sectorUnknown: 4, countryUnknown: 12, others: ['Yahoo'] })
  assert.equal(whoseWords(scope), 'companies on this site based in the US')
})

test('those left out are said with the reason of each, the most common first, and nothing is said where none is', () => {
  const { due, cover, scope } = read()
  assert.equal(leftOutWords(due, 'with no repayment table', scope), 'Left out: 21 with no repayment table, 10 with a part missing, 10 being checked, 1 with accounts out of date.')
  assert.match(leftOutWords(cover, 'with a figure not found', scope)!, /10 with debt from Yahoo alone, which includes leases, .*10 that paid no interest/)
  assert.equal(leftOutWords({ of: 9, without: {} }, '', scope), null)
  assert.equal(outsideWords(read().scope), 'Not counted: 27 banks, insurers and mortgage owners, and 4 with no known sector. 12 others on this site have no known country.')
})

test('what stands in no column is said with its amount, and what the known debt has and leaves out', () => {
  const { due, scope } = read(), KNOWN = knownWords(scope), unit = { kind: 'money-compact', currency: 'USD' } as const
  assert.equal(besideDue(due, unit, scope), `Not in a column: $45.02B due after 2029 with no year given, and $8.4B due by the end of 2025. ${KNOWN} The fiscal year of 20 companies is in the calendar year with most of its months.`)
  assert.match(KNOWN, /commercial paper, due in weeks and in no column, but not debt that only Yahoo gives/)
  // Without the known debt nothing is said of it.
  assert.ok(!besideDue({ ...due, share: null }, unit, scope).includes(KNOWN))
  assert.equal(paleWords(due), '2026 is pale: some may be repaid by now.')
  assert.equal(paleWords({ ...due, now: 2025 }), null)
})

test('a number that is not there has a reason and is never zero, and a debt with leases is marked', () => {
  const rows = [...read().list.rows, ...readDebtPage(sent(ID, { sort: 'debt', page: 1 }), ID, { sort: 'debt', page: 1 }).rows]
  assert.equal(rows.length, 140)
  for (const row of rows) for (const key of ['debt', 'profit', 'interest', 'debtToProfit', 'interestCover'] as const) assert.equal(row[key] === null, row.without[key] !== undefined, `${row.key} ${key}`)
  assert.equal(rows.filter(({ leases }) => leases).length, 10)
  // They come after every debt of the filings.
  const first = rows.findIndex(({ leases }) => leases)
  assert.ok(rows.slice(first).every(({ leases, debt }) => leases || debt === null || debt === 0))
  assert.ok(rows.some(({ without }) => without.interestCover === 'no-profit'))
})

test('the steps begin with those that had no profit, and their names say where each ends', () => {
  const { cover } = read()
  assert.deepEqual(cover.steps.map(stepWords), ['No profit', 'Less than once', '1 to 2 times', '2 to 4 times', '4 to 8 times', '8 times or more'])
  assert.equal(cover.steps.reduce((sum, { companies }) => sum + companies, 0), cover.of)
})

test('too few companies, and debts that were not read, have no figure and keep the list', () => {
  const few = read(`${ID}-few`), unread = read(`${ID}-unread`)
  assert.deepEqual([few.due.few, few.cover.few, few.due.years.length, few.list.rows.length], [true, true, 0, 4])
  assert.equal(whyFewDebts(few.due, few.scope.companies), 'Fewer than 5 companies')
  assert.equal(whyFewDebts(unread.due, unread.scope.companies), 'Could not be read')
  assert.equal(whyFewDebts({ of: 2, without: { unavailable: 90 } }, 92), 'Too few with the figure')
})

test('a market whose companies nobody names has nothing to draw', () => {
  assert.equal(readCompanyDebt(sent(`${ID}-none`), `${ID}-none`), null)
  assert.throws(() => readDebtPage(sent(`${ID}-none`), `${ID}-none`, { sort: 'debt', page: 0 }), AnswerError)
})

test('every order and page is the one asked for', () => {
  for (const sort of DEBT_SORTS) for (const page of [0, 1]) assert.equal(readDebtPage(sent(ID, { sort, page }), ID, { sort, page }).rows.length, page ? 40 : 100)
  assert.throws(() => readDebtPage(sent(), ID, { sort: 'name', page: 0 }), AnswerError)
  assert.throws(() => readDebtPage(sent(), ID, { sort: 'debt', page: 1 }), AnswerError)
})

test('an answer whose counts do not add up, or with a number and a reason for its absence, is refused', () => {
  refused((body) => { body.companies = 141 })
  refused((body) => { body.maturities.of += 1 })
  refused((body) => { body.cover.steps[2].companies += 1 })
  refused((body) => { body.cover.steps[2].from = 1.5 })
  refused((body) => { body.maturities.years.reverse() })
  refused((body) => { body.maturities.years[1].value = null })
  refused((body) => { body.list.rows[0].without.debt = 'unavailable' })
  refused((body) => { body.list.rows[0].debt = null })
  refused((body) => { body.list.rows[1] = body.list.rows[0] })
  refused((body) => { body.instrument.id = 'credit:another' })
  assert.equal(read(ID, (body) => { body.maturities.without = { ...body.maturities.without, checking: 9, 'a-new-one': 1 } }).due.without.unavailable, 22)
})

test('a source is credited where a figure is from it, and not otherwise', () => {
  assert.deepEqual(read().sources.map(({ words }) => words), ['Source: company filings.', 'Source: Yahoo Finance.'])
  assert.deepEqual(read(`${ID}-unread`).sources.map(({ words }) => words), ['Source: company filings.'])
  const other = read(ID, (body) => { body.sources = ['Another source', 'filings']; body.list.rows[0].sources.debt = 'Another source'; body.list.rows[1].sources.debt = null })
  assert.deepEqual(other.sources.map(({ words }) => words), ['Source: company filings.', 'Source: Another source.'])
  // Only the filings are known to leave the leases out.
  assert.deepEqual(other.list.rows.slice(0, 2).map(({ leases }) => leases), [true, true])
})

test('the sentences on debt that is not of the filings name whoever the answer names, and say of Yahoo alone that it includes leases', () => {
  const said = (...sources: string[]) => { const { scope, cover } = read(ID, (body) => { body.sources = sources }); return [leasesWords(scope), knownWords(scope), leftOutWords({ of: cover.of, without: { 'with-leases': 10 } }, '', scope)] }
  const words = (who: string, leases: string) => [
    `Debt from ${who} ${leases} leases: it is in no sum, and by debt it is listed after that of the filings.`,
    `Known debt has commercial paper, due in weeks and in no column, but not debt that only ${who} gives.`,
    `Left out: 10 with debt from ${who} alone, which ${leases} leases.`]
  assert.deepEqual(said('filings', 'yahoo'), words('Yahoo', 'includes'))
  assert.deepEqual(said('Another source', 'filings'), words('Another source', 'can include'))
  assert.deepEqual(said('Another source', 'filings', 'yahoo'), words('Another source or Yahoo', 'can include'))
  // A source without a name is in no list.
  assert.deepEqual(said('filings'), words('another source', 'can include'))
})
