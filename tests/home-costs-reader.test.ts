import assert from 'node:assert/strict'
import test from 'node:test'
import { NOT_YET } from '../lib/instruments/country-figures'
import { readHomeCosts } from '../lib/instruments/home-costs-reader'
import { homeCosts } from '../lib/instruments/home-costs-source'

const { instrumentPropertyFixture } = require('../../e2e/fixtures/instrument-property.mjs') as { instrumentPropertyFixture: (path: string, query: URLSearchParams) => { status: number; body: unknown } | null } // eslint-disable-line @typescript-eslint/no-require-imports -- the tests compile to CommonJS
type Json = any // eslint-disable-line @typescript-eslint/no-explicit-any -- answers are changed field by field, to be refused
const body = (slug: string): Json => structuredClone(instrumentPropertyFixture(`/v1/instruments/country:${slug}/home-costs`, new URLSearchParams())!.body)
const read = (slug: string, change: (body: Json) => void = () => {}) => { const sent = body(slug); change(sent); return readHomeCosts(sent, `country:${slug}`) }
const input = (sent: Json, key: string, list = 'buying') => sent[list].find((one: Json) => one.key === key)

test('what a country begins with says of each value whose it is', () => {
  const came = read('qa-homes')!, of = (key: string) => came.buying.find((one) => one.key === key)!
  assert.equal(of('price').published, 'Qa Offices, average price, Q3 2026')
  assert.equal(of('loan_rate').published, 'Qa Bank, new and renegotiated home loans, Oct 2026')
  assert.equal(of('invested').published, 'Qa Bank, ten-year government bonds, Nov 2026')
  assert.deepEqual([of('rent').value, of('rent').published], [null, null])
  assert.equal(came.averageRent, 'Average rent €1,105 a month per home, homes let this year or last, 2025')
  assert.equal(came.currency, 'EUR')
  assert.deepEqual(came.investments.map(({ key, value }) => [key, value]), [['government_bonds', 3.1], ['shares', null], ['savings', null]])
  assert.equal(came.prices!.from, '1978-Q1')
  assert.equal(came.prices!.by, 'Qa Offices')
  assert.equal(came.average, null)
  assert.ok('holds' in came.past && came.past.withLoan)
  // Rates of the past are fractions, as the arithmetic takes them.
  assert.ok('holds' in came.past && came.past.years.every(({ bondYield }) => bondYield !== null && bondYield < 0.2))
  assert.deepEqual(came.sources.today.map(({ figures, ours }) => [figures, ours]), [[['average price', 'average rent', 'changes in home prices'], ['changes in home prices']], [['government bonds', 'loan rate'], []]])
  assert.deepEqual(came.sources.past.map(({ figures }) => figures), [[], [], ['inflation']])
  // Letting rests on fewer: no average rent, no price changes and no inflation.
  assert.deepEqual(came.sources.first.map(({ figures }) => figures), [['average price'], ['government bonds', 'loan rate']])
  assert.deepEqual(came.sources.letPast.map(({ figures, ours }) => [figures, ours.length]), [[[], 1], [[], 1]])
})

test('the inflation of past years is credited beside buying alone, whichever name it comes with', () => {
  const words = (sources: readonly { words: string }[]) => sources.map((source) => source.words.match(/Qa \w+/)![0]), apart = read('qa-homes')!.sources, before = read('qa-homes-few')!.sources
  assert.deepEqual([words(apart.past), words(apart.letPast)], [['Qa Offices', 'Qa Bank', 'Qa Statistics'], ['Qa Offices', 'Qa Bank']])
  assert.deepEqual(words(before.past), ['Qa Offices', 'Qa Bank', 'Qa Statistics'])
  // Of a source that gives rents and inflation, the line does not say inflation alone.
  const both = read('qa-homes', (sent) => { for (const list of ['figures', 'ours']) sent.sources[0][list].push('home_inflation') })!.sources
  assert.deepEqual([both.past[0].figures, words(both.letPast)], [[], ['Qa Offices', 'Qa Bank']])
  // Without the runs, its own name is enough.
  const alone = read('qa-homes', (sent) => { for (const list of ['figures', 'ours']) sent.sources[2][list] = ['home_inflation'] })!.sources
  assert.deepEqual(alone.past[2].figures, ['inflation'])
})

test('a source whose name is long, or that is not said, is left out of the row and not cut', () => {
  const came = read('qa-homes', (sent) => { sent.sources[1].attribution = 'Source: The central bank of the invented country and its islands.'; sent.sources[0].figures = [] })!
  assert.equal(came.buying.find(({ key }) => key === 'loan_rate')!.published, 'New and renegotiated home loans, Oct 2026')
  assert.equal(came.buying.find(({ key }) => key === 'price')!.published, 'Average price, Q3 2026')
  assert.equal(came.prices!.by, null)
})

test('a country without a price of a home, a loan rate or rents keeps the rest', () => {
  const few = read('qa-homes-few')!
  for (const key of ['price', 'loan_rate']) assert.deepEqual([few.buying.find((one) => one.key === key)!.value, few.buying.find((one) => one.key === key)!.published], [null, null])
  assert.equal(few.average, 'Average, €2,140 a square metre, Q3 2026')
  assert.ok('holds' in few.past && !few.past.withLoan)
  assert.deepEqual(read('qa-homes-asked')!.past, { missing: 'no_rents' })
  assert.equal(read('qa-homes-none'), null)
  assert.equal(read('qa-homes', (sent) => { sent.homePrices = { missing: 'no_source', from: null, to: null, every: null, changes: [] } })!.prices, null)
})

test('an answer that is not what the contract says is refused whole', () => {
  const wrong: [string, (sent: Json) => void][] = [
    ['empty', (sent) => { for (const key of Object.keys(sent)) delete sent[key] }], ['of another country', (sent) => { sent.instrument.id = 'country:other' }], ['of another kind', (sent) => { sent.instrument.kind = 'fund' }],
    ['without a value of the arithmetic', (sent) => { sent.buying = sent.buying.filter(({ key }: Json) => key !== 'upkeep') }], ['without letting', (sent) => { delete sent.letting }], ['a value that is words', (sent) => { input(sent, 'upkeep').value = '1' }],
    ['a value that only a price or a loan may lack', (sent) => { Object.assign(input(sent, 'upkeep'), { value: null, origin: 'none' }) }], ['a figure without a date', (sent) => { input(sent, 'loan_rate').date = null }], ['a figure nobody knows', (sent) => { input(sent, 'price').figure = 'wish' }],
    ['none that has a value', (sent) => { input(sent, 'upkeep').origin = 'none' }], ['a price of nothing', (sent) => { input(sent, 'price').value = 0 }], ['a step of nothing', (sent) => { input(sent, 'rent').step = 0 }], ['an unknown unit', (sent) => { input(sent, 'rent').unit = 'wishes' }],
    ['by room left out', (sent) => { delete sent.byRoom }], ['an investment nobody knows', (sent) => { sent.investments[0].key = 'gold' }], ['a kind without a price', (sent) => { sent.kinds[1].price = 0 }],
    ['the worst over the best', (sent) => { const [one] = sent.homePrices.changes; [one.worst, one.best] = [one.best, one.worst] }], ['changes out of order', (sent) => { sent.homePrices.changes.reverse() }], ['a quarter that begins in its middle', (sent) => { sent.homePrices.from = '1978-02-01' }],
    ['an unknown reason', (sent) => { sent.history = { missing: 'tired' } }], ['a year bought that is not whole', (sent) => { sent.history.years = sent.history.years.filter(({ year }: Json) => year !== 1990) }], ['a year bought without a bond', (sent) => { sent.history.years[0].bondYield = null }],
    ['a loan of the past without its rate', (sent) => { sent.history.years[10].loanRate = null }], ['a length nobody bought in', (sent) => { sent.history.holds[0].inFull.bought = [] }], ['no figure of now', (sent) => { delete sent.history.now }], ['a figure of now without its date', (sent) => { sent.history.now.rentDate = null }], ['a figure of now that is nothing', (sent) => { sent.history.now.price = 0 }], ['nothing for who pays in full', (sent) => { delete sent.history.holds[1].inFull }], ['inflation without its year', (sent) => { sent.inflation.latest.year = null }], ['no length at all', (sent) => { sent.history.holds = [] }], ['a price of nothing in a year', (sent) => { sent.history.years[4].price = 0 }], ['rents of nobody known', (sent) => { sent.history.rentsOf = 'landlords' }], ['loans without what they are of', (sent) => { sent.history.loans = [] }], ['loans of a kind nobody knows', (sent) => { sent.history.loans[0].kind = 'cheap' }], ['rents of homes nobody knows', (sent) => { sent.averageRent.homes = 'castles' }], ['no sources', (sent) => { delete sent.sources }],
  ]
  for (const [what, change] of wrong) assert.throws(() => read('qa-homes', change), /not what the contract says/, what)
})

test('a length that only who pays in full has is kept, and every reason for no past is known', () => {
  const { past } = read('qa-homes', (sent) => { Object.assign(sent.history.holds[2], { bought: [], separate: 0 }) })!
  assert.deepEqual('holds' in past && [past.holds[2].bought, past.holds[2].inFull.bought[0]], [[], 1978])
  for (const missing of ['prices_too_old', 'rents_too_old', 'prices_counted_anew', 'rents_counted_anew']) assert.deepEqual(read('qa-homes', (sent) => { sent.history = { missing } })!.past, { missing })
})

test('past loan rates keep which loans they are of, and in which years', () => {
  const { past } = read('qa-homes')!
  assert.deepEqual('loans' in past && past.loans, [{ kind: 'existing', from: 1984, to: 2002 }, { kind: 'new_and_renegotiated', from: 2003, to: 2025 }])
})

test('a value or a figure added later changes nothing', () => {
  assert.deepEqual(read('qa-homes', (sent) => { sent.buying.push({ ...input(sent, 'upkeep'), key: 'garden' }); sent.more = 1; sent.sources[0].figures.push('garden') }), read('qa-homes'))
})

test('a backend without the question, a country without home prices and a failure are three things', async () => {
  const before = globalThis.fetch, { error } = console, url = process.env.BACKEND_BASE_URL, asked: string[] = []
  process.env.BACKEND_BASE_URL = 'https://backend.test'
  console.error = () => {}
  globalThis.fetch = (async (at: Json) => { const { pathname, searchParams, search } = new URL(String(at?.url ?? at)), came = instrumentPropertyFixture(pathname, searchParams)!; asked.push(decodeURIComponent(pathname) + search); return new Response(JSON.stringify(came.body), { status: came.status, headers: { 'content-type': 'application/json' } }) }) as typeof fetch
  try {
    const ready = (data: unknown) => ({ state: 'ready', data })
    assert.equal((await homeCosts('country:qa-homes', null)).state, 'ready')
    assert.deepEqual(asked, ['/v1/instruments/country:qa-homes/home-costs'])
    assert.deepEqual(await homeCosts('country:qa-homes-none', null), ready(NOT_YET))
    assert.deepEqual(await homeCosts('country:qa-homes-old', null), ready(NOT_YET))
    assert.deepEqual(await homeCosts('country:qa-homes-down', null), { state: 'failed' })
    // Of a past day: nothing is kept from before the first figures, and a backend without the question is still that.
    assert.deepEqual(await homeCosts('country:qa-homes', '2020-06-30'), { state: 'unkept', day: '2020-06-30' })
    assert.ok(asked.includes('/v1/instruments/country:qa-homes/home-costs?known_on=2020-06-30'))
    assert.deepEqual(await homeCosts('country:qa-homes-old', '2026-12-28'), ready(NOT_YET))
  } finally { globalThis.fetch = before; console.error = error; if (url === undefined) delete process.env.BACKEND_BASE_URL; else process.env.BACKEND_BASE_URL = url }
})

test('years without a loan rate come with why, and what is counted in another way with since when', () => {
  const past = (slug: string, change?: (body: Json) => void) => { const found = read(slug, change)!.past; assert.ok('years' in found); return found }, why = (found: ReturnType<typeof past>, year: number) => found.years.find((one) => one.year === year)!.noLoanRate
  const anew = past('qa-homes-anew')
  assert.deepEqual([1995, 2005, 2006].map((year) => why(anew, year)), ['not_published', 'counted_anew', null])
  assert.deepEqual(anew.breaks, { loans: ['2005-09', '2007-01', '2007-10', '2017-07', '2019-04'], rents: [], prices: [], bonds: [] })
  // Both lines of loans are one thing to the reader.
  const all = past('qa-homes', (sent) => { sent.history.breaks = [{ figure: 'house_price_index', breaks: ['1977-01-01'] }, { figure: 'rent_index', breaks: ['1977-07-01'] }, { figure: 'ten_year_yield', breaks: ['2009-06-01'] }, { figure: 'new_home_loan_rate', breaks: ['2005-09-01'] }, { figure: 'earlier_home_loan_rate', breaks: ['1999-01-01', '2005-09-01'] }] })
  assert.deepEqual(all.breaks, { loans: ['1999-01', '2005-09'], rents: ['1977-07'], prices: ['1977-01'], bonds: ['2009-06'] })
  // A backend that does not say either.
  const old = past('qa-homes')
  assert.deepEqual([old.breaks, why(old, 2005)], [{ loans: [], rents: [], prices: [], bonds: [] }, null])
  for (const change of [(sent: Json) => { sent.history.years[0].noLoanRate = 'lost' }, (sent: Json) => { sent.history.breaks = [{ figure: 'wages', breaks: ['2005-09-01'] }] }, (sent: Json) => { sent.history.breaks = [{ figure: 'rent_index', breaks: [] }] }]) assert.throws(() => read('qa-homes', change))
})

test('a rate of 0% or below is a rate, and one that there is not stays so', () => {
  const { past } = read('qa-homes', (sent) => {
    const at = (year: number) => sent.history.years.find((one: Json) => one.year === year)
    Object.assign(at(1990), { bondYield: 0, loanRate: 0 }); Object.assign(at(1991), { bondYield: -0.5, loanRate: -0.1 }); Object.assign(at(2024), { bondYield: null, loanRate: null })
  })!
  assert.ok('years' in past)
  assert.deepEqual([1990, 1991, 2024].map((year) => past.years.find((one) => one.year === year)!).map(({ bondYield, loanRate }) => [bondYield, loanRate]), [[0, 0], [-0.005, -0.001], [null, null]])
})
