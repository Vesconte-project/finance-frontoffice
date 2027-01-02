import assert from 'node:assert/strict'
import test from 'node:test'
import { ready, type Answer } from '../lib/instruments/answer'
import { AnswerError } from '../lib/instruments/contract'
import { besideCountry, comparedOf, COST_MEASURES, COUNTRY_FIGURES, hasAny, LINE_FIGURES, lineNote, NOT_YET, onOneScale, PROPERTY_MEASURES, type CountryFigure, type CountryLine, type LineFigure } from '../lib/instruments/country-figures'
import { readByCountry, readCountryLine } from '../lib/instruments/country-figures-reader'
import { comparedCountries, countryLine, electricityOf } from '../lib/instruments/country-figures-source'
import { formatInstrumentValue } from '../lib/instruments/format'
// The answers of the stub backend.
const { instrumentPropertyFixture } = require('../../e2e/fixtures/instrument-property.mjs') as { instrumentPropertyFixture: (path: string, query: URLSearchParams) => { status: number; body: unknown } } // eslint-disable-line @typescript-eslint/no-require-imports -- the tests compile to CommonJS

/* The figures of a country that are read one way: beside the EU over time, and of every country in one period. */

type Json = any // eslint-disable-line @typescript-eslint/no-explicit-any -- answers with whatever one test changes in them
type Change = (body: Json) => void
const HOUSES = 'house_price_index_real_10y'
const line = (figure: LineFigure, slug = 'qa-homes', change: Change = () => {}) => { const id = `country:${slug}`, body = structuredClone(instrumentPropertyFixture(`/v1/instruments/${id}/study`, new URLSearchParams({ line: figure })).body); change(body); return readCountryLine(figure, body, id) }
const list = (figure: CountryFigure, change: Change = () => {}) => { const body = structuredClone(instrumentPropertyFixture('/v1/instruments/values', new URLSearchParams({ kind: 'country', figures: figure, dates: '2026-12-30' })).body); change(body); return readByCountry(figure, body) }
const refused = (read: (change: Change) => unknown, changes: readonly Change[]) => changes.forEach((change, at) => assert.throws(() => read(change), AnswerError, `change ${at}`))

test('a figure stands beside the EU, in its own unit and periods', () => {
  const investment = line('public_investment')!, homes = line('electricity_homes')!
  assert.deepEqual([investment.series.map(({ label }) => label), investment.unit, investment.series[0].points.at(-1)!.date], [['Qa Homes', 'EU average'], { kind: 'percent', decimals: 1 }, '2025'])
  assert.deepEqual([homes.unit, homes.series[0].points[0].date, homes.series[0].points.at(-1)!.date], [{ kind: 'money', currency: 'EUR', decimals: 3 }, '2007-S2', '2026-S1'])
  assert.equal(formatInstrumentValue(0.2367, homes.unit), '€0.237')
})

test('without a figure of the EU the country stands alone, and nothing takes its place', () => {
  const alone = line('public_investment', 'qa-homes-few')!
  assert.deepEqual([alone.series.map(({ label }) => label), alone.sources[0].figures], [['Qa Few Homes'], ['public investment']])
  assert.equal(line('property_taxes', 'qa-homes-few'), null)
})

test('the price level is of all prices, and housing says when it begins', () => {
  const level = line('price_level')!
  assert.deepEqual(level.series.map(({ label, points }) => [label, points[0].date]), [['All prices', '1995'], ['Housing, water and energy', '2022']])
  assert.match(lineNote('price_level', level), /It is not inflation\. Housing, water and energy begin in 2022\.$/)
  assert.doesNotMatch(lineNote('price_level', line('price_level', 'qa-homes', (body) => { body.series.pop() })!), /begin in/)
  // The EU can begin later too, and that is no part of the country.
  assert.doesNotMatch(lineNote('gas_homes', line('gas_homes', 'qa-homes', (body) => { body.series[1].points.shift() })!), /begin in/)
})

test('a half-year without a figure is a gap, and a new way of counting is kept with its line', () => {
  const came = line('gas_homes', 'qa-homes', (body) => { body.series[0].points = body.series[0].points.filter(({ date }: Json) => date !== '2020-07-01'); body.series[0].holes = [{ from: '2020-01-01', to: '2021-01-01' }]; body.series[0].breaks = ['2024-01-01'] })!
  assert.deepEqual([came.gaps, came.series[0].breaks], [[{ from: '2020-S2', to: '2020-S2', reason: 'Not published', series: 'country:qa-homes' }], ['2024-S1']])
})

test('two prices are drawn on one scale, unless one of them is not here', () => {
  const homes = ready<CountryLine>(line('electricity_homes')!), companies = ready<CountryLine>(line('electricity_companies')!), values = [homes, companies].flatMap((one) => (one.state === 'ready' ? one.data.series.flatMap(({ points }) => points.map(({ value }) => value)) : []))
  for (const one of onOneScale([homes, companies])) assert.deepEqual(one.state === 'ready' && one.data !== NOT_YET && one.data?.domain, [Math.min(...values), Math.max(...values)])
  for (const other of [ready(null), ready<typeof NOT_YET>(NOT_YET), { state: 'failed' } as const]) assert.deepEqual(onOneScale([homes, other]), [homes, other])
})

test('an answer of another figure, unit, rhythm or way of counting is refused', () => {
  refused((change) => line('electricity_homes', 'qa-homes', change), [(body) => { body.line = 'gas_homes' }, (body) => { body.basis = 'without_vat' }, (body) => { body.unit.per = 'MWh' }, (body) => { body.unit.kind = 'percent' }, (body) => { body.every = 'year' }, (body) => { body.series.reverse() }, (body) => { body.missing = 'late' }])
  refused((change) => list('electricity_homes', change), [(body) => { body.rows[1].atNewestOfAll.date = '2025-07-01' }, (body) => { body.rows[0].figure = 'gas_homes' }, (body) => { body.rows[2].unit = { ...body.rows[2].unit, currency: 'SEK' } }, (body) => { body.rows[3].basis = 'without_vat' }, (body) => { body.rows[3].every = 'year' }])
})

test('countries are ranked in the period they share, and those without it are named', () => {
  const came = list(HOUSES)!, { own, rows, note } = besideCountry(HOUSES, came, 'country:qa-homes', 'Qa Homes', 'property')
  assert.deepEqual(own && [own.name, own.value], ['Qa Homes', 61.5])
  assert.equal(rows.length, 40)
  assert.ok(rows.every((row, at) => row.key !== 'country:qa-homes' && (at === 0 || rows[at - 1].value! >= row.value!)))
  assert.deepEqual([rows[0].name, rows[0].value, rows[0].href], ['Qa Place 1', 96, '/countries/qa-place-1/property'])
  assert.equal(note, 'Ten years to Q2 2026, of the 41 countries with that quarter. Without it: Qa Place Behind and Qa Place Stopped.')
  const none = besideCountry(HOUSES, came, 'country:qa-homes-none', 'Qa No Homes')
  assert.deepEqual([none.own, none.rows.length, none.rows[0].href, none.note], [null, 41, '/countries/qa-place-1', 'Ten years to Q2 2026, of the 41 countries with that quarter. Qa No Homes is not among them. Without it: Qa Place Behind and Qa Place Stopped.'])
  // One that has only an older quarter is named once.
  assert.equal(besideCountry(HOUSES, came, 'country:qa-place-behind', 'Qa Place Behind').note, 'Ten years to Q2 2026, of the 41 countries with that quarter. Qa Place Behind is not among them. Without it: Qa Place Stopped.')
  assert.match(besideCountry('gas_homes', list('gas_homes')!, 'country:qa-homes', 'Qa Homes').note, /^H1 2026, of the 41 countries with that half-year\. Without it: Qa Place Behind\. Prices in other currencies are converted to euros\.$/)
  assert.match(besideCountry('property_taxes', list('property_taxes')!, 'country:qa-homes', 'Qa Homes').note, /^2025, of the \d+ countries with that year\./)
})

test('without a period that countries share there is nothing to compare, and nothing failed', () => {
  for (const change of [(body: Json) => { body.newestOfAll = null }, (body: Json) => { delete body.newestOfAll }]) assert.equal(list('gas_homes', (body) => { change(body); for (const row of body.rows) delete row.atNewestOfAll }), null)
})

test('a country that no source covers is not placed, once the page has said so', () => {
  assert.equal(besideCountry('price_level', list('price_level')!, 'country:qa-homes-none', null).note, '2025, of the 41 countries with that year. Without it: Qa Place Behind.')
})

test('what each figure is of is what its source publishes', () => {
  // Eurostat: EU27_2020 = 100; bands KWH2500-4999, MWH500-1999 and GJ20-199; X_VAT, "Excluding VAT and other recoverable taxes and levies"; in EUR, also for those with another currency.
  const { price_level, electricity_homes, electricity_companies, gas_homes } = LINE_FIGURES
  assert.deepEqual([price_level.reference, price_level.meta], [{ value: 100, label: 'EU average' }, 'EU average = 100'])
  assert.equal(electricity_homes.note, 'Homes that use 2,500 to 5,000 kWh a year. Prices in other currencies are converted to euros.')
  assert.equal(electricity_companies.note, 'Companies that use 500 to 2,000 MWh a year. Other taxes that companies get back are left out too. Prices in other currencies are converted to euros.')
  assert.equal(gas_homes.note, 'Homes that use 20 to 200 GJ a year, about 5,600 to 55,600 kWh. Prices in other currencies are converted to euros.')
  assert.equal(electricity_companies.counts, 'Per kWh, without VAT and other taxes that companies get back')
})

test('a tab has figures with the first that is not missing, and none only when all are', async () => {
  const none = Promise.resolve(ready(null)), never = new Promise<Answer<unknown>>(() => {})
  assert.equal(await hasAny([none, none]), false)
  for (const came of [ready({}), ready(NOT_YET), { state: 'failed' } as const]) assert.equal(await hasAny([none, never, Promise.resolve(came)]), true, 'without waiting for the others')
  assert.equal(await Promise.race([hasAny([none, never]), new Promise((done) => setTimeout(done, 20, 'waits'))]), 'waits')
})

test('a country whose figure is zero is in its list', () => {
  assert.equal(list('property_taxes')!.rows.at(-1)!.value, 0)
})

test('only what the backend answers is a measure to choose', () => {
  const homes = list(HOUSES)!, taxes = list('property_taxes')!, failed: Answer<never> = { state: 'failed' }, late: Answer<never> = { state: 'limit', wait: 'in about 4 minutes', signedIn: false }
  const of = (first: Answer<typeof homes | null | typeof NOT_YET>, second: Answer<typeof homes | null | typeof NOT_YET>) => { const came = comparedOf([{ figure: HOUSES, answer: first }, { figure: 'property_taxes', answer: second }]); return came.state === 'ready' && Array.isArray(came.data) ? came.data.map(({ figure, answer }) => [figure, answer.state]) : came }
  assert.deepEqual(of(ready(homes), ready(taxes)), [[HOUSES, 'ready'], ['property_taxes', 'ready']])
  for (const gone of [ready(null), ready<typeof NOT_YET>(NOT_YET)]) assert.deepEqual(of(ready(homes), gone), [[HOUSES, 'ready']])
  assert.deepEqual(of(failed, ready(taxes)), [[HOUSES, 'failed'], ['property_taxes', 'ready']], 'one that did not load is offered, and says so')
  assert.deepEqual([of(late, late), of(failed, ready(null))], [late, failed])
  assert.deepEqual([of(ready(NOT_YET), ready(null)), of(ready(null), ready(null))], [ready(NOT_YET), ready(null)])
  assert.equal(list('gas_homes', (body) => { body.rows = [] }), null)
})

test('each figure is asked for alone, and one that the backend does not know is still being built', async () => {
  const before = globalThis.fetch, url = process.env.BACKEND_BASE_URL, error = console.error, asked: string[] = []
  process.env.BACKEND_BASE_URL = 'http://stub.test'
  console.error = () => {}
  const answers = (status?: (figure: string) => number) => (async (input: Json) => {
    const { pathname, searchParams, search } = new URL(String(input?.url ?? input)); asked.push(decodeURIComponent(pathname) + search)
    const own = status?.(searchParams.get('figures') ?? searchParams.get('line')!) ?? 200, came = own === 200 ? instrumentPropertyFixture(pathname, searchParams) : { status: own, body: { detail: 'fixture' } }
    return new Response(JSON.stringify(came.body), { status: came.status, headers: { 'content-type': 'application/json' } })
  }) as typeof fetch
  try {
    globalThis.fetch = answers()
    const { homes, companies } = electricityOf('country:qa-homes', null)
    assert.deepEqual([(await homes).state, (await companies).state], ['ready', 'ready'])
    assert.deepEqual(asked, ['electricity_homes', 'electricity_companies'].map((key) => `/v1/instruments/country:qa-homes/study?line=${key}`))
    assert.deepEqual([await countryLine('gas_homes', 'country:qa-homes-none', null), await countryLine('gas_homes', 'country:qa-homes-old', null), await countryLine('gas_homes', 'country:qa-homes-down', null)], [ready(null), ready(NOT_YET), { state: 'failed' }])
    assert.deepEqual(await countryLine('gas_homes', 'country:qa-homes', '2020-06-30'), { state: 'unkept', day: '2020-06-30' })
    assert.match(asked.at(-1)!, /&known_on=2020-06-30$/)
    asked.length = 0
    const cost = await comparedCountries(COST_MEASURES, null)
    assert.deepEqual(cost.state === 'ready' && Array.isArray(cost.data) && cost.data.map(({ figure }) => figure), [...COST_MEASURES])
    assert.equal(asked.length, COST_MEASURES.length)
    for (const [at, one] of asked.entries()) assert.match(one, new RegExp(`^/v1/instruments/values\\?kind=country&figures=${COST_MEASURES[at]}&dates=\\d{4}-\\d\\d-\\d\\d$`))
    // The backend of today has the house prices alone.
    globalThis.fetch = answers((figure) => (figure === HOUSES ? 200 : 422))
    const today = await comparedCountries(PROPERTY_MEASURES, null)
    assert.deepEqual(today.state === 'ready' && Array.isArray(today.data) && today.data.map(({ figure }) => figure), [HOUSES])
    assert.deepEqual(await comparedCountries(COST_MEASURES, null), ready(NOT_YET))
  } finally { globalThis.fetch = before; console.error = error; if (url === undefined) delete process.env.BACKEND_BASE_URL; else process.env.BACKEND_BASE_URL = url }
})

test('commercial property is never a list of countries, and each name is short enough to choose', () => {
  assert.ok(!Object.keys(COUNTRY_FIGURES).some((figure) => figure.startsWith('commercial')))
  for (const { label } of Object.values(COUNTRY_FIGURES)) assert.ok(label.length <= 22 && label.split(' ').length <= 3, label)
})
