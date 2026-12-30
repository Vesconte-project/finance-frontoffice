import assert from 'node:assert/strict'
import test from 'node:test'
import { ready } from '../lib/instruments/answer'
import { AnswerError } from '../lib/instruments/contract'
import { anewWords, averageWords, besideCountry, fallWords, loanColumns, NO_FIGURES_HERE, ratesNote } from '../lib/instruments/property'
import { readHomePrices, readHomesAndIncomes, readLoanRates, readLoansAgreed, readPricesByCountry } from '../lib/instruments/property-reader'
import { homePrices, homesAndIncomes, loanRates, loansAgreed, pricesByCountry } from '../lib/instruments/property-source'
// The answers of the stub backend.
const { instrumentPropertyFixture } = require('../../e2e/fixtures/instrument-property.mjs') as { instrumentPropertyFixture: (path: string, query: URLSearchParams) => { status: number; body: unknown } } // eslint-disable-line @typescript-eslint/no-require-imports -- the tests compile to CommonJS

/* Homes in a country: how each answer is read, what is said of it, and that no figure is ours. */

type Json = any // eslint-disable-line @typescript-eslint/no-explicit-any -- answers with whatever one test changes in them
type Change = (body: Json) => void
const reads = <T,>(line: string, read: (payload: unknown, id: string) => T | null) => (slug: string, change: Change = () => {}): T | null => {
  const id = `country:${slug}`, body = structuredClone(instrumentPropertyFixture(`/v1/instruments/${id}/study`, new URLSearchParams({ line })).body)
  change(body)
  return read(body, id)
}
const prices = reads('house_price_index_real', readHomePrices), rates = reads('new_home_loan_rate', readLoanRates), incomes = reads('price_to_income', readHomesAndIncomes), loans = reads('new_home_loans', readLoansAgreed)
const others = (change: Change = () => {}) => { const body = structuredClone(instrumentPropertyFixture('/v1/instruments/values', new URLSearchParams('kind=country&figures=house_price_index_real_10y&dates=2026-12-30')).body); change(body); return readPricesByCountry(body) }
const refused = (read: (change: Change) => unknown, changes: readonly Change[]) => changes.forEach((change, at) => assert.throws(() => read(change), AnswerError, `change ${at}`))

test('house prices are drawn as the change since each range began, with the change that was sent', () => {
  const { view, counts, sources } = prices('qa-homes', (body) => { body.ranges.at(-2).changes[0].value = 77.7 })!
  assert.deepEqual(view.ranges.map(({ key }) => key), ['5Y', '10Y', '20Y', 'All'])
  assert.deepEqual(view.series.map(({ label }) => label), ['After inflation', 'Before inflation'])
  const twenty = view.ranges[2]
  assert.deepEqual([twenty.from, twenty.changes[0].value, twenty.changes[0].period, twenty.changes[0].tone], ['2006-Q2', 77.7, 'in 20 years', 'neutral'])
  assert.deepEqual(twenty.series!.map(({ points }) => [points[0].date, points[0].value]), [['2006-Q2', 0], ['2006-Q2', 0]])
  assert.equal(view.ranges[3].changes[0].period, 'since Q1 1988')
  assert.equal(counts, null)
  assert.deepEqual(sources[0].ours, ['changes', 'largest fall'])
  assert.deepEqual(prices('qa-homes-few')!.view.ranges.map(({ key }) => key), ['5Y', '10Y', 'All'], 'a shorter line has no range of 20 years')
})

test('a line that the backend measures no change of over a range is not drawn in it, and an index without any is drawn as it is', () => {
  const nominal = prices('qa-homes', (body) => { body.ranges.at(-1).changes.pop() })!
  assert.deepEqual(nominal.view.ranges[3].series![1].points, [])
  assert.ok(nominal.view.ranges[2].series![1].points.length > 0)
  const anew = prices('qa-homes', (body) => { body.series[0].breaks = ['2026-01-01']; body.falls = null; for (const range of body.ranges) range.changes = [] })!
  assert.deepEqual([anew.view.unit.kind, anew.counts, anew.falls, anew.view.series[0].breaks], ['index', 'Index, 2010 = 100', null, ['2026-Q1']])
  const hole = prices('qa-homes', (body) => { body.series[0].holes = [{ from: '2010-01-01', to: '2010-07-01' }] })!
  assert.deepEqual(hole.view.gaps!.map(({ from, to, series }) => [from, to, series]), [['2010-Q2', '2010-Q2', 'country:qa-homes']])
})

test('the largest fall says its quarters, and one that is not made up never says today', () => {
  const said = (falls: NonNullable<ReturnType<typeof prices>>['falls']) => { const { before, size = '', after = '' } = fallWords(falls!); return before + size + after }
  assert.equal(said(prices('qa-homes')!.falls), 'Largest fall after inflation since 1988: 34%, Q1 2000 to Q2 2012. Back at its earlier level in Q3 2018.')
  assert.equal(said(prices('qa-homes-few')!.falls), 'Largest fall after inflation since 2009: 37%, Q1 2009 to Q3 2016. Not back at its earlier level by Q2 2026. The figures begin at that high.')
  assert.equal(said(prices('qa-homes', (body) => { body.falls = [] })!.falls), 'No fall after inflation since 1988.')
})

test('loan rates change by points, and each line stops where it has no month', () => {
  const { series, ranges, gaps } = rates('qa-homes')!
  assert.deepEqual(series.map(({ label }) => label), ['New loans', 'All loans', 'New loans, euro area'])
  assert.ok(ranges.every(({ changes }) => changes.length === 3 && changes.every(({ unit, decimals }) => unit === 'points' && decimals === 2)))
  assert.deepEqual(gaps.map(({ from, to, series: of }) => [from, to, of]), [['2020-05', '2020-05', 'home_loan_rate']])
  const more = rates('qa-homes', (body) => { body.series.push({ ...body.series[1], key: 'another' }); for (const range of body.ranges) range.changes.push({ ...range.changes[1], series: 'another' }) })!
  assert.deepEqual([more.series.length, ...more.ranges.map(({ changes }) => changes.length)], [3, 3, 3, 3], 'a line without words here is left out, with its changes')
})

test('prices over incomes are said against their own average, on the side they stand', () => {
  const said = (value: number) => { const { size = '', rest } = averageWords(incomes('qa-homes', (body) => { body.measures[0].points.at(-1).value = value })!); return size + rest }
  assert.equal(said(36.97), '37% above its average since 2000, in 2025')
  assert.equal(said(-4.56), '5% below its average since 2000, in 2025')
  assert.equal(said(0.3), 'At its average since 2000, in 2025')
})

test('loans agreed are the sums that were sent, and a quarter without its months is empty and never zero', () => {
  const came = loans('qa-homes')!, columns = loanColumns(came)
  assert.deepEqual(came.unit, { kind: 'money-compact', currency: 'EUR' })
  assert.equal(columns[0].label, 'Q1 2003')
  assert.deepEqual(columns.filter(({ values }) => values[0] === null).map(({ label, missing }) => [label, missing]), [['Q1 2015', 'Not all months published']])
  assert.equal(columns.at(-1)!.label, 'Q3 2026')
})

test('countries are ranked on the quarter they share, and those without it are named', () => {
  const came = others()!, { own, rows, note } = besideCountry(came, 'country:qa-homes', 'Qa Homes')
  assert.deepEqual(own && [own.name, own.value], ['Qa Homes', 61.5])
  assert.equal(rows.length, 40)
  assert.ok(rows.every((row, at) => row.key !== 'country:qa-homes' && (at === 0 || rows[at - 1].value! >= row.value!)))
  assert.deepEqual([rows[0].name, rows[0].value, rows[0].href], ['Qa Place 1', 96, '/countries/qa-place-1/property'])
  assert.equal(note, 'Ten years to Q2 2026, of the 41 countries with that quarter. Without it: Qa Place Behind and Qa Place Stopped.')
  const none = besideCountry(came, 'country:qa-homes-none', 'Qa No Homes')
  assert.deepEqual([none.own, none.rows.length, none.note], [null, 41, 'Ten years to Q2 2026, of the 41 countries with that quarter. Qa No Homes is not among them. Without it: Qa Place Behind and Qa Place Stopped.'])
  // One that has only an older quarter is named once.
  assert.equal(besideCountry(came, 'country:qa-place-behind', 'Qa Place Behind').note, 'Ten years to Q2 2026, of the 41 countries with that quarter. Qa Place Behind is not among them. Without it: Qa Place Stopped.')
})

test('a new way of counting inside the house prices is said, with the ranges that it takes away', () => {
  // As sent: a range over it has no change of that line, and the falls are not given.
  const over = (at: number, date: string): Change => (body) => { body.series[at].breaks = [date]; if (at === 0) body.falls = null; for (const range of body.ranges) if (range.from < date) range.changes = range.changes.filter(({ series }: Json) => at === 1 ? series !== 'house_price_index' : false) }
  const own = prices('qa-homes', over(0, '2015-01-01'))!
  assert.deepEqual([own.view.ranges.map(({ key }) => key), own.falls], [['5Y', '10Y'], null])
  assert.equal(anewWords(own), 'After inflation: counted in another way since Q1 2015, so longer ranges are left out.')
  assert.deepEqual(own.sources[0].ours, ['changes'], 'a fall that is not given is not credited')
  // One after the last figure took nothing away.
  assert.equal(anewWords(prices('qa-homes', (body) => { over(0, '2015-01-01')(body); body.series[0].breaks.push('2026-07-01') })!), anewWords(own))
  const nominal = prices('qa-homes', over(1, '2015-01-01'))!
  assert.deepEqual(nominal.view.ranges.map(({ key, series }) => [key, series![1].points.length > 0]), [['5Y', true], ['10Y', true], ['20Y', false], ['All', false]])
  assert.equal(anewWords(nominal), 'Before inflation: counted in another way since Q1 2015, so longer ranges leave it out.')
  // The chart itself says it where the index is drawn over it, and there is nothing to say where nothing is lost.
  assert.equal(anewWords(prices('qa-homes', (body) => { over(0, '2026-04-01')(body); for (const range of body.ranges) range.changes = [] })!), null)
  assert.equal(anewWords(prices('qa-homes', (body) => { body.series[0].breaks = ['2026-07-01'] })!), null)
  assert.equal(anewWords(prices('qa-homes')!), null)
})

test('a fall below one percent keeps its decimal', () => {
  const size = (change: number) => fallWords(prices('qa-homes', (body) => { body.falls[0].change = change })!.falls!).size
  assert.deepEqual([-34.4, -1.2, -0.62, -0.02].map(size), ['34%', '1%', '0.6%', 'less than 0.1%'])
})

test('the euro area is spoken of only where its line is', () => {
  assert.equal(ratesNote(rates('qa-homes')!), 'New loans include renegotiated ones. The euro area is of the countries that were in it each month.')
  assert.equal(ratesNote(rates('qa-homes', (body) => { body.series.pop() })!), 'New loans include renegotiated ones.')
})

test('prices over incomes counted in two ways are drawn without the average that they do not have', () => {
  const recounted: Change = (body) => { body.series[0].breaks = ['2015-01-01']; body.measures = []; body.sources[0].figures = ['price_to_income']; body.sources[0].ours = [] }
  const came = incomes('qa-homes', recounted)!
  assert.deepEqual([came.compared, came.breaks, came.points.length, came.points[25]], [false, ['2015'], 26, { date: '2025', value: 136.97 }])
  assert.deepEqual(came.sources.map(({ figures, ours }) => [figures, ours]), [[['prices over incomes'], []]])
  assert.equal(incomes('qa-homes')!.compared, true)
  // Without a new way of counting the comparison is there, or the answer is of another shape; so is one whose break is not inside.
  refused((change) => incomes('qa-homes', change), [(body) => { body.measures = [] }, (body) => { recounted(body); body.series[0].breaks = ['2026-01-01'] }])
})

test('each quarter without a sum says why, and no recent quarter is a state and not a failure', () => {
  const missing = (change: Change) => { const came = loans('qa-homes', change)!; return loanColumns(came).filter(({ values }) => values[0] === null).map(({ label, missing: why }) => [label, why]) }
  const without = (body: Json, ...dates: string[]) => { body.measures[0].points = body.measures[0].points.filter(({ date }: Json) => !dates.includes(date)) }
  assert.deepEqual(missing((body) => { body.series[0].breaks = ['2020-05-01']; body.measures[0].breaks = ['2020-04-01']; without(body, '2020-04-01') }), [['Q1 2015', 'Not all months published'], ['Q2 2020', 'Counted in another way']])
  // The newest one that is over is there too, and one without any month was not published.
  assert.deepEqual(missing((body) => { body.series[0].breaks = ['2026-08-01']; without(body, '2026-07-01') }).at(-1), ['Q3 2026', 'Counted in another way'])
  assert.deepEqual(missing((body) => { body.series[0].points = body.series[0].points.filter(({ date }: Json) => !['2018-01-01', '2018-02-01', '2018-03-01'].includes(date)); without(body, '2018-01-01') }).at(-1), ['Q1 2018', 'Not published'])
  // The line stands apart from the first quarter that is all of the new way.
  const apart = loanColumns(loans('qa-homes', (body) => { body.series[0].breaks = ['2020-05-01']; body.measures[0].breaks = ['2020-04-01']; without(body, '2020-04-01') })!).filter((one) => one.apart)
  assert.deepEqual(apart.map(({ label }) => label), ['Q3 2020'])
  assert.deepEqual(loans('qa-homes', (body) => { body.measures = [] })!.quarters, [])
})

test('a country that none of the sources has a line for has none, and an answer of another shape is refused', () => {
  for (const read of [rates, incomes, loans]) assert.equal(read('qa-homes-few'), null)
  assert.equal(prices('qa-homes-none'), null)
  assert.equal(NO_FIGURES_HERE, 'None of the sources used here has this for the country.')
  refused((change) => prices('qa-homes', change), [(body) => { body.line = 'house_price_index' }, (body) => { body.basis = 'current_prices' }, (body) => { body.unit.kind = 'percent' }, (body) => { body.series.reverse() }, (body) => { body.falls[0].change = 4 }, (body) => { body.missing = 'late' }, (body) => { body.every = 'month' }, (body) => { body.ranges = [] }])
  refused((change) => rates('qa-homes', change), [(body) => { body.ranges[2].changes[0].unit = 'percent' }, (body) => { body.unit.kind = 'index' }])
  refused((change) => incomes('qa-homes', change), [(body) => { body.basis = 'after_inflation' }])
  refused((change) => loans('qa-homes', change), [(body) => { body.measures[0].unit = { kind: 'percent', currency: null } }, (body) => { body.measures[0].every = 'month' }])
  refused(others, [(body) => { body.newestOfAll = null }, (body) => { body.rows[1].atNewestOfAll.date = '2026-07-01' }, (body) => { body.rows[0].figure = 'house_price_index_10y' }])
})

test('each block asks its own question on the reader’s day, and only a country without a line has nothing', async () => {
  const before = globalThis.fetch, url = process.env.BACKEND_BASE_URL, error = console.error, asked: string[] = []
  process.env.BACKEND_BASE_URL = 'http://stub.test'
  console.error = () => {}
  globalThis.fetch = (async (input: Json) => { const { pathname, searchParams, search } = new URL(String(input?.url ?? input)); asked.push(decodeURIComponent(pathname) + search); const came = instrumentPropertyFixture(pathname, searchParams); return new Response(JSON.stringify(came.body), { status: came.status, headers: { 'content-type': 'application/json' } }) }) as typeof fetch
  try {
    const all = (slug: string, known: string | null = null) => Promise.all([homePrices, loanRates, homesAndIncomes, loansAgreed].map((read) => read(`country:${slug}`, known)))
    assert.deepEqual((await all('qa-homes')).map(({ state }) => state), Array(4).fill('ready'))
    assert.deepEqual(asked, ['house_price_index_real', 'new_home_loan_rate', 'price_to_income', 'new_home_loans'].map((line) => `/v1/instruments/country:qa-homes/study?line=${line}`))
    assert.equal((await pricesByCountry(null)).state, 'ready')
    assert.match(asked.at(-1)!, /^\/v1\/instruments\/values\?kind=country&figures=house_price_index_real_10y&dates=\d{4}-\d\d-\d\d$/)
    assert.deepEqual(await all('qa-homes-none'), Array(4).fill(ready(null)))
    // A line that the backend does not know is not one that the country is without.
    for (const slug of ['qa-homes-old', 'qa-homes-down']) assert.deepEqual(await all(slug), Array(4).fill({ state: 'failed' }), slug)
    assert.deepEqual(await all('qa-homes', '2020-06-30'), Array(4).fill({ state: 'unkept', day: '2020-06-30' }))
    assert.match(asked.at(-1)!, /&known_on=2020-06-30$/)
    // Without a past day, an address that is not there is a failure.
    globalThis.fetch = (async () => new Response('{}', { status: 404, headers: { 'content-type': 'application/json' } })) as typeof fetch
    assert.deepEqual(await all('qa-homes-few'), Array(4).fill({ state: 'failed' }))
  } finally { globalThis.fetch = before; console.error = error; if (url === undefined) delete process.env.BACKEND_BASE_URL; else process.env.BACKEND_BASE_URL = url }
})
