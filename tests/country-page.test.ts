import assert from 'node:assert/strict'
import test from 'node:test'
import { GET } from '../app/api/instruments/[id]/yield-gap/route'
import { AnswerError } from '../lib/instruments/contract'
import { countriesAsked, countriesHref, FIGURES, figureChoice, REAL_SETS, type FigureKey } from '../lib/instruments/countries'
import { readCountriesPair, readCountriesTable, readCountryLatest, readCountryLinks, readCountrySectors, readCountryStudy, readYieldsByCountry } from '../lib/instruments/country-reader'
import { countriesPair, countriesTable, countryLatest, countryLinks, countrySectors, countryStudy, findCountry, hasCountries, yieldsByCountry } from '../lib/instruments/country-source'
import { formatInstrumentDate, formatInstrumentValue } from '../lib/instruments/format'
import { readBondsRelated, readCountryGap } from '../lib/instruments/yield-gap-reader'
import { bondsRelated, countryGap } from '../lib/instruments/yield-gap-source'
import { forgetListedFunds } from '../lib/instruments/listed-funds'
import { gapAt, runsOf, timed } from '../lib/instruments/series'
// The answers of the stub backend.
const { countryPoints, instrumentCountriesFixture, instrumentCountriesRows } = require('../../e2e/fixtures/instrument-countries.mjs') as { countryPoints: (slug: string, line: string) => { date: string; value: number }[]; instrumentCountriesFixture: (path: string, search?: URLSearchParams) => Sent | null; instrumentCountriesRows: () => Json[] } // eslint-disable-line @typescript-eslint/no-require-imports

const { instrumentRatesFixture } = require('../../e2e/fixtures/instrument-rates.mjs') as { instrumentRatesFixture: (path: string, search?: URLSearchParams) => Sent | null } // eslint-disable-line @typescript-eslint/no-require-imports
const { gapPoints, instrumentYieldGapsFixture } = require('../../e2e/fixtures/instrument-yield-gaps.mjs') as { gapPoints: (id: string, against: string) => { date: string; value: number }[]; instrumentYieldGapsFixture: (path: string, search?: URLSearchParams) => Sent | null } // eslint-disable-line @typescript-eslint/no-require-imports

/* Countries on a backend's answers: how they are read, which address has a page, what each failure becomes. */

type Json = any // eslint-disable-line @typescript-eslint/no-explicit-any -- answers with whatever one test changes in them
type Sent = { status: number; body: unknown; headers?: Record<string, string> }
const NORTH = 'country:qa-north', SOUTH = 'country:qa-south', ISLE = 'country:qa-isle'
const sent = (path: string, query = ''): Json => structuredClone(instrumentCountriesFixture(`/v1/instruments/${path}`, new URLSearchParams(query))!.body)
const study = (id: string, line?: string) => readCountryStudy(sent(`${id}/study`, line ? `line=${line}` : ''), id)
const LATEST = `figures=${Object.keys(FIGURES).join(',')}&dates=2026-12-25`
const latest = (id: string) => readCountryLatest(sent('values', `instrument=${id}&${LATEST}`))
const sectors = (id: string) => readCountrySectors(sent('values', `instrument=${id}&figures=manufacturing,services&every=year`))
const table = (set: (typeof REAL_SETS)[number]) => readCountriesTable(sent('values', `kind=country&figures=${FIGURES_OF(set)}&every=year&from=2000-01-01`), set)!
const FIGURES_OF = (set: string) => Object.keys(FIGURES).filter((key) => FIGURES[key as FigureKey].set === set).join(',')
const last = <T,>(list: readonly T[]) => list[list.length - 1]

test('a date is said as its period is: a year, a quarter, a month or a day', () => {
  assert.deepEqual(['2025', '2026-Q2', '2026-11', '2026-12-21'].map(formatInstrumentDate), ['2025', 'Q2 2026', 'Nov 2026', 'Dec 21, 2026'])
  assert.deepEqual(timed([{ date: '2026-Q2', value: 1 }, { date: '2025', value: 1 }], -Infinity).map(({ time }) => new Date(time).toISOString().slice(0, 10)), ['2026-04-01', '2025-01-01'])
  // What is missing is missing to the last day of its period.
  for (const [to, inside, after] of [['2025', '2025-12-31', '2026-01-01'], ['2026-Q2', '2026-06-30', '2026-07-01'], ['2026-02', '2026-02-28', '2026-03-01'], ['2026-02-10', '2026-02-10', '2026-02-11']]) {
    const gap = [{ from: to, to, reason: 'x' }]
    assert.ok(gapAt(gap, Date.parse(inside)), to)
    assert.equal(gapAt(gap, Date.parse(after)), null, to)
  }
})

test('a country opens on its output, in US dollars of its own year, with its period and change', () => {
  const { name, figure, title, value, change, line, lines, counts, view } = study(NORTH)!, points = countryPoints('qa-north', 'output')
  assert.deepEqual([name, figure, title, line, counts], ['Qa North', 'output', 'Economic output', 'US dollars of each year', 'US dollars of each year'])
  assert.deepEqual(value, { value: last(points).value, unit: { kind: 'money-compact', currency: 'USD' }, lead: 'Output', dateLabel: 'Latest', date: '2025' })
  assert.deepEqual([change!.unit, change!.tone, change!.period], ['percent', 'neutral', 'since 2024'])
  assert.equal(lines.length, 14)
  assert.deepEqual(view!.ranges.map(({ key, from, changes }) => [key, from, changes[0].period]), [['5Y', '2020', 'in 5 years'], ['10Y', '2015', 'in 10 years'], ['All', '1960', 'since 1960']])
  // A line that rose many times over keeps its first years in sight.
  assert.deepEqual(view!.ranges.map(({ log }) => log ?? false), [false, false, true])
  assert.deepEqual(view!.series[0].points.map(({ value: read }) => read), points.map(({ value: read }) => read))
})

test('each figure says its own period and how it is counted, when the answer does', () => {
  const said = (line: string) => { const { value, line: words, title } = study(NORTH, line)!; return [title, value!.lead, formatInstrumentDate(value!.date), words] }
  assert.deepEqual(said('growth'), ['Economic growth', 'Growth', '2025', 'Change in a year, after inflation'])
  assert.deepEqual(said('inflation'), ['Inflation', 'Inflation', 'Nov 2026', 'Change of consumer prices in 12 months'])
  assert.deepEqual(said('unemployment'), ['Unemployment', 'Unemployment', '2025', 'Share of the labour force, ILO estimate'])
  assert.deepEqual(said('government_debt'), ['Government debt', 'Government debt', 'Q2 2026', 'Share of output, at face value'])
  assert.deepEqual(said('household_debt'), ['Household debt', 'Household debt', 'Q2 2026', 'Share of output, at market value'])
  assert.deepEqual(said('house_prices'), ['House prices', 'House prices', 'Q3 2026', 'Change in 12 months, after inflation'])
  assert.deepEqual(said('population'), ['Population', 'Population', '2025', 'People, in the middle of the year'])
  // What the answer does not say is not said for it.
  const silent = sent(`${NORTH}/study`, 'line=government_debt'); delete silent.basis
  assert.equal(readCountryStudy(silent, NORTH)!.line, 'Share of output')
})

test('the lines of a chapter that the page does not have are passed over in silence, and a name that nobody knows is logged', () => {
  const HOMES = ['house_price_index', 'house_price_index_real', 'new_home_loan_rate', 'home_loan_rate', 'new_home_loans', 'price_to_income'], keep = console.error, said: string[] = []
  const readWith = (...more: string[]) => { const body = sent(`${NORTH}/study`); body.lines.push(...more.map((key) => ({ ...body.lines[0], key }))); return readCountryStudy(body, NORTH) }
  console.error = (...words: unknown[]) => { said.push(words.join(' ')) }
  try {
    const plain = readWith()
    assert.deepEqual(readWith(...HOMES), plain)
    assert.deepEqual(said, [])
    assert.deepEqual(readWith('qa_made_up'), plain)
    assert.deepEqual(said, ['[country] A figure without words here is left out: qa_made_up'])
  } finally { console.error = keep }
})

test('a way of counting that the page has no words for is never left unsaid: alone it is refused, in a list it is left out', () => {
  const body = sent(`${NORTH}/study`); body.basis = 'constant_prices'
  assert.throws(() => readCountryStudy(body, NORTH), AnswerError)
  const values = sent('values', `instrument=${NORTH}&${LATEST}`), all = readCountryLatest(values).rows.map(({ key }) => key)
  assert.equal(values.rows[0].figure, all[0])
  values.rows[0].basis = 'constant_prices'
  assert.deepEqual(readCountryLatest(values).rows.map(({ key }) => key), all.slice(1))
})

test('the policy rate moved on a day, in steps, by the name of its bank', () => {
  const { value, change, view, line } = study(NORTH, 'policy_rate')!
  assert.deepEqual([value!.date, value!.dateLabel, value!.lead, line], ['2026-12-21', 'As of', 'Policy rate', 'Set by the central bank'])
  const moves = countryPoints('qa-north', 'policy_rate'), moved = moves.filter((point, at) => at > 0 && point.value !== moves[at - 1].value)
  assert.equal(change!.period, `on ${formatInstrumentDate(last(moved).date)}`)
  assert.equal(view!.series[0].draw, 'steps')
  const federal = sent(`${NORTH}/study`, 'line=policy_rate'); federal.rate.name = 'Policy rate of the central bank: Federal Reserve'
  // The band has the name alone, and the chapter the whole of it.
  const { line: short, counts } = readCountryStudy(federal, NORTH)!
  assert.deepEqual([short, counts], ['Set by the central bank', 'Federal Reserve policy rate, middle of its target range'])
})

test('a year without a figure stops the line and says so', () => {
  const { view } = study(NORTH, 'growth')!
  assert.deepEqual(view!.gaps, [{ from: '1990', to: '1990', reason: 'Not published' }])
  assert.equal(runsOf(timed(view!.series[0].points, -Infinity), view!.gaps!).length, 2)
  const quarters = sent(`${NORTH}/study`, 'line=government_debt'); quarters.series[0].holes = [{ from: '2001-10-01', to: '2002-07-01' }]
  assert.deepEqual(readCountryStudy(quarters, NORTH)!.view!.gaps, [{ from: '2002-Q1', to: '2002-Q2', reason: 'Not published' }])
  const months = sent(`${NORTH}/study`, 'line=inflation'); months.series[0].holes = [{ from: '1999-11-01', to: '2000-02-01' }]
  assert.deepEqual(readCountryStudy(months, NORTH)!.view!.gaps, [{ from: '1999-12', to: '2000-01', reason: 'Not published' }])
})

test('a date that is not the first day of its period is refused', () => {
  for (const [line, date] of [['output', '2025-02-01'], ['government_debt', '2026-05-01'], ['inflation', '2026-11-02']]) {
    const body = sent(`${NORTH}/study`, `line=${line}`); body.value.date = date
    assert.throws(() => readCountryStudy(body, NORTH), AnswerError, line)
  }
  const other = sent(`${NORTH}/study`); other.value.says = 'inflation'
  assert.throws(() => readCountryStudy(other, NORTH), AnswerError)
  assert.throws(() => readCountryStudy(sent(`${NORTH}/study`), SOUTH), AnswerError)
})

test('a country without a figure is known, and has no value: never a zero', () => {
  const isle = study(ISLE)!
  assert.deepEqual([isle.name, isle.value, isle.change, isle.view, isle.figure, isle.lines], ['Qa Isle', null, null, null, null, []])
  // One it does not have, of a country that has others.
  const south = study(SOUTH, 'government_debt')!
  assert.deepEqual([south.value, south.view, south.figure, south.lines.includes('output')], [null, null, 'government_debt', true])
})

test('the figures to choose from are the ones this country has', () => {
  const values = (lines?: readonly FigureKey[]) => figureChoice(lines).options.map(({ value }) => value)
  assert.deepEqual(values(study(SOUTH)!.lines), ['output', 'growth', 'inflation', 'population', 'manufacturing', 'services'])
  assert.equal(values().length, 14)
  assert.equal(figureChoice().options[0].value, 'output')
  const body = sent(`${NORTH}/study`); body.lines.push({ key: 'moon_landings' })
  assert.equal(readCountryStudy(body, NORTH)!.lines.length, 14)
})

test('the latest figures each have their period, and a late one keeps its own', () => {
  const { rows, sources } = latest(NORTH), south = latest(SOUTH).rows
  assert.equal(rows.length, 12, 'the two sectors have a chart')
  assert.deepEqual(rows.map(({ key, of }) => `${key} ${formatInstrumentDate(of)}`), ['output 2025', 'growth 2025', 'inflation Nov 2026', 'unemployment 2025', 'policy_rate Dec 21, 2026', 'ten_year_yield Nov 2026', 'house_prices Q3 2026', 'government_debt Q2 2026', 'household_debt Q2 2026', 'debt_service Q2 2026', 'current_account 2025', 'population 2025'])
  assert.deepEqual(south.find(({ key }) => key === 'inflation'), { key: 'inflation', label: 'Inflation', value: last(countryPoints('qa-south', 'inflation')).value, unit: { kind: 'percent' }, of: '2025-Q3', counts: 'Change of consumer prices in 12 months' })
  assert.equal(south.length, 4)
  assert.ok(sources.length >= 2)
  assert.deepEqual(latest(ISLE).rows, [])
})

test('the sectors have a line each, as published, and nothing is added for the rest', () => {
  const both = sectors(NORTH)!, made = countryPoints('qa-north', 'manufacturing')
  assert.deepEqual(both.series.map(({ label }) => label), ['Services', 'Manufacturing'])
  assert.deepEqual(both.series[1].points.map(({ date, value }) => [date, value]), made.map(({ date, value }) => [date.slice(0, 4), value]))
  assert.equal(sectors(ISLE), null)
  // The one that stopped years ago ends on its own year.
  assert.deepEqual(sectors(SOUTH)!.series.map(({ points }) => last(points).date), ['2024', '2021'])
  const holed = sent('values', `instrument=${NORTH}&figures=manufacturing,services&every=year`), row = holed.rows.find((item: Json) => item.figure === 'services')
  row.values[row.values.length - 5] = null
  assert.deepEqual(readCountrySectors(holed)!.gaps, [{ from: '2022', to: '2022', reason: 'Not published', series: 'services' }])
})

test('what a country is tied to says why, and one without a page is a name', () => {
  assert.deepEqual(readCountryLinks(sent(`${NORTH}/links`), NORTH).links, [
    { key: 'central-bank:qa-reserve', kind: 'Central bank', name: 'Qa Reserve', href: '/central-banks/qa-reserve', reason: 'Sets the policy rate, since Jan 12, 2005' },
    { key: 'currency:qa-crown', kind: 'Currency', name: 'Qa crown', href: '/currencies/qa-crown', reason: 'Money of the country, QQN' },
    // Its unemployment is a figure of the country too, of each year: the words tell the two apart.
    { key: 'macro:qa-jobs', kind: 'Indicator', name: 'Qa Land jobs', href: '/economy/qa-jobs', reason: 'Has its monthly unemployment rate' },
    { key: 'yields:qa-land', kind: 'Government bonds', name: 'Qa Land government bond yields', href: '/yields/qa-land', reason: 'Bonds of the country' },
  ])
  assert.deepEqual(readCountryLinks(sent(`${ISLE}/links`), ISLE).links, [{ key: 'QQI', kind: 'Currency', name: 'QQI', href: null, reason: 'Money of the country' }])
  const dinar = sent(`${ISLE}/links`); dinar.links[0].currency = 'JPY'
  assert.equal(readCountryLinks(dinar, ISLE).links[0].name, 'Japanese yen')
  // A tie of another kind says what it rests on; one that rests on nothing known is refused.
  const other = sent(`${NORTH}/links`); other.links = [{ ...other.links[3], instrument: { id: 'macro:qa-prices', kind: 'macro', name: 'Qa prices' }, relation: 'consumer_prices' }]
  assert.deepEqual(readCountryLinks(other, NORTH).links.map(({ name, reason, href }) => [name, reason, href]), [['Qa prices', 'Figures of the country', '/economy/qa-prices']])
  other.links[0].basis = 'moves_alike'
  assert.throws(() => readCountryLinks(other, NORTH), AnswerError)
})

test('the table has every country, each figure with its period, and what is missing is missing', () => {
  const economy = table('Economy')
  assert.deepEqual(economy.measures.map(({ head }) => head), ['Output, 2025', 'Growth, 2025', 'Inflation, Nov 2026', 'Unemployment, 2025', 'Population, 2025'])
  assert.equal(economy.rows.length, 27)
  const [north, south] = ['qa-north', 'qa-south'].map((slug) => economy.rows.find(({ key }) => key === slug)!)
  assert.deepEqual([north.href, north.values.growth, north.dates!.growth], ['/countries/qa-north', last(countryPoints('qa-north', 'growth')).value, undefined])
  assert.deepEqual([south.values.unemployment, south.dates!.inflation], [null, '2025-Q3'])
  assert.equal(south.missing, 'No source')
  // A year nobody has a figure of yet is not drawn as a hole at the end of every line.
  assert.deepEqual([north.history.growth.length, north.history.inflation.length], [26, 27])
  assert.equal(last(north.history.growth), north.values.growth)
  assert.deepEqual(economy.counts, ['Output: US dollars of each year', 'Growth: change in a year, after inflation', 'Inflation: change of consumer prices in 12 months', 'Unemployment: share of the labour force, ILO estimate', 'Population: people, in the middle of the year'])
})

test('a rate is of its month in the table, and one that stopped before says its day', () => {
  const body = sent('values', `kind=country&figures=${FIGURES_OF('Rates')}&every=year&from=2000-01-01`)
  body.rows.find((row: Json) => row.figure === 'policy_rate' && row.instrument === NORTH).newest.date = '2026-10-19'
  const { measures, rows, counts } = readCountriesTable(body, 'Rates')!
  assert.deepEqual(counts, ['Policy rate: as each central bank sets it', '10-year yield: counted once a year, average of the month', 'House prices: change in 12 months, after inflation', 'Debt payments: share of the income of households and companies'])
  assert.equal(measures.find(({ key }) => key === 'policy_rate')!.head, 'Policy rate, Dec 2026')
  assert.equal(rows.find(({ key }) => key === 'qa-north')!.dates!.policy_rate, '2026-10-19')
  assert.equal(rows.find(({ key }) => key === 'qa-place-1')!.dates!.policy_rate, undefined)
})

test('two measures are of one year, the last that has both, with the five before it', () => {
  const pair = (x: FigureKey, y: FigureKey) => readCountriesPair(sent('values', `kind=country&figures=${x},${y}&every=year&from=2015-01-01`), x, y)!
  const { items, x } = pair('growth', 'inflation'), north = items.find(({ key }) => key === 'qa-north')!
  assert.equal(x.label, 'Growth')
  assert.deepEqual([north.date, north.x, north.trail!.map(({ date }) => date)], ['2025', last(countryPoints('qa-north', 'growth')).value, ['2020', '2021', '2022', '2023', '2024']])
  assert.equal(items.find(({ key }) => key === 'qa-place-1')!.date, '2025')
  // One that lacks a measure has no place, and says which: the source of the other is there.
  const south = pair('unemployment', 'inflation').items.find(({ key }) => key === 'qa-south')!
  assert.deepEqual([south.x, south.y, south.missing], [null, null, 'No unemployment figure'])
  assert.equal(pair('inflation', 'unemployment').items.find(({ key }) => key === 'qa-south')!.missing, 'No unemployment figure')
  assert.equal(pair('government_debt', 'policy_rate').items.find(({ key }) => key === 'qa-south')!.missing, 'No source', 'neither has one')
  const apart = sent('values', 'kind=country&figures=growth,inflation&every=year&from=2015-01-01')
  for (const row of apart.rows.filter((row: Json) => row.instrument === NORTH)) row.values = row.values.map((value: number, at: number) => (at % 2 === (row.figure === 'growth' ? 0 : 1) ? value : null))
  assert.equal(readCountriesPair(apart, 'growth', 'inflation')!.items.find(({ key }) => key === 'qa-north')!.missing, 'No year with both')
  assert.ok(items.filter(({ standsOut }) => standsOut).length >= 2)
})

test('two measures say how each is counted, and of which day of its year a figure is', () => {
  const notes = (x: FigureKey, y: FigureKey) => readCountriesPair(sent('values', `kind=country&figures=${x},${y}&every=year&from=2015-01-01`), x, y)!.notes
  assert.deepEqual(notes('government_debt', 'household_debt'), ['Household debt: share of output, at market value.', 'Government debt: share of output, at face value.', 'Each dot is the last year with both figures.', 'A monthly or quarterly figure is the last one of that year.'])
  assert.deepEqual(notes('growth', 'unemployment').slice(2), ['Each dot is the last year with both figures.'])
  assert.deepEqual(notes('growth', 'policy_rate'), ['Policy rate: as each central bank sets it.', 'Growth: change in a year, after inflation.', 'Each dot is the last year with both figures.', 'A policy rate is the last one of that year.'])
})

test('a column is headed by the period most countries have, and by the newer of two as common', () => {
  const headed = (older: number) => {
    const body = sent('values', `kind=country&figures=${FIGURES_OF('Debt')}&every=year&from=2000-01-01`), rows = body.rows.filter((row: Json) => row.figure === 'government_debt')
    rows.forEach((row: Json, at: number) => { row.newest.date = at < older ? '2026-01-01' : '2026-04-01' })
    const { measures, rows: drawn } = readCountriesTable(body, 'Debt')!, dates = drawn.flatMap(({ dates }) => dates?.government_debt ?? [])
    return [measures.find(({ key }) => key === 'government_debt')!.head, dates.length, [...new Set(dates)].join(), rows.length]
  }
  const all = headed(0)[3] as number
  assert.deepEqual(headed(1).slice(0, 3), ['Government debt, Q2 2026', 1, '2026-Q1'])
  // The newest is not what most have: it is the one that says its own.
  assert.deepEqual(headed(all - 1).slice(0, 3), ['Government debt, Q1 2026', 1, '2026-Q2'])
  assert.equal(headed(Math.floor(all / 2))[0], 'Government debt, Q2 2026')
})

test('a row counted in a way without words here is left out and logged, and the others stay', () => {
  const said: string[] = [], log = console.error
  console.error = (...words: unknown[]) => { said.push(words.join(' ')) }
  try {
    const body = sent('values', `kind=country&figures=${FIGURES_OF('Debt')}&every=year&from=2000-01-01`)
    body.rows.find((row: Json) => row.instrument === NORTH && row.figure === 'government_debt').basis = 'nominal_value'
    const { rows, counts } = readCountriesTable(body, 'Debt')!, north = rows.find(({ key }) => key === 'qa-north')!
    assert.equal(north.values.government_debt, null)
    assert.notEqual(north.values.household_debt, null)
    assert.notEqual(rows.find(({ key }) => key === 'qa-place-1')!.values.government_debt, null)
    assert.equal(counts[0], 'Government debt: share of output, at face value')
    assert.equal(said.length, 1)
    assert.match(said[0], /country:qa-north government_debt nominal_value/)
  } finally { console.error = log }
})

test('the address says which columns and measures, and anything else opens as the page does', () => {
  assert.deepEqual(countriesAsked({}), { set: 'Economy', x: 'government_debt', y: 'household_debt', money: 'USD' })
  assert.deepEqual(countriesAsked({ columns: 'debt', x: 'growth', y: 'output' }), { set: 'Debt', x: 'growth', y: 'output', money: 'USD' })
  assert.deepEqual(countriesAsked({ columns: 'market', x: 'nope', y: ['growth', 'output'] }), { set: 'Market', x: 'government_debt', y: 'growth', money: 'USD' })
  // One measure against itself says nothing.
  assert.deepEqual(countriesAsked({ x: 'household_debt' }), { set: 'Economy', x: 'household_debt', y: 'government_debt', money: 'USD' })
  assert.deepEqual(countriesAsked({ x: 'growth', y: 'growth' }), { set: 'Economy', x: 'growth', y: 'household_debt', money: 'USD' })
  // Written, it keeps the countries compared, and leaves out what the page opens on.
  assert.equal(countriesHref(countriesAsked({})), '/countries')
  assert.equal(countriesHref({ set: 'Debt', x: 'growth', y: 'household_debt', money: 'USD' }, 'with=qa-north.qa-south&columns=rates&x=services'), '/countries?with=qa-north.qa-south&columns=debt&x=growth')
})

/* ---------- Asked ---------- */

const env = { ...process.env }, fetched = globalThis.fetch
let asked: string[] = []
/** The stub backend as the site asks it. */
function backend(also: (path: string, query: URLSearchParams) => Response | null = () => null) {
  asked = []
  process.env.BACKEND_BASE_URL = 'http://backend.test'
  globalThis.fetch = (async (input: string | URL | Request) => {
    const url = new URL(typeof input === 'string' ? input : input instanceof URL ? input.href : input.url)
    asked.push(`${url.pathname}${url.search}`)
    const own = also(url.pathname, url.searchParams)
    if (own) return own
    if (url.pathname === '/v1/instruments/index') return Response.json({ items: instrumentCountriesRows() })
    const found = instrumentCountriesFixture(decodeURIComponent(url.pathname), url.searchParams)
    return found ? new Response(JSON.stringify(found.body), { status: found.status, headers: { 'content-type': 'application/json', ...found.headers } }) : new Response('{"detail":"unknown"}', { status: 404 })
  }) as typeof fetch
  forgetListedFunds()
}
test.afterEach(() => { globalThis.fetch = fetched; process.env = { ...env }; forgetListedFunds() })

test('an address has the page when the backend knows it, with or without a figure', async () => {
  backend()
  assert.equal((await findCountry('qa-north'))!.study!.figure, 'output')
  assert.deepEqual((await findCountry('qa-isle'))!.study!.lines, [])
  for (const slug of ['qa-nowhere', 'Qa-North', '../x']) assert.equal(await findCountry(slug), null, slug)
  assert.equal((await findCountry('qa-down'))!.study, null)
})

test('each block has its answer, and each way of failing is its own', async () => {
  backend()
  assert.equal((await countryStudy(NORTH, 'inflation')).state, 'ready')
  for (const [slug, state] of [['qa-limit', 'limit'], ['qa-down', 'failed'], ['qa-refused', 'refused'], ['qa-broken', 'failed'], ['qa-nowhere', 'failed']]) assert.equal((await countryStudy(`country:${slug}`, null)).state, state, slug)
  for (const read of [countryLatest, countrySectors, countryLinks]) {
    assert.equal((await read(NORTH)).state, 'ready')
    assert.equal((await read('country:qa-partial')).state, 'failed')
    assert.equal((await read('country:qa-limit')).state, 'limit')
  }
  // A backend that has no ties to give: the block waits, as with none, and nothing failed.
  assert.deepEqual(await countryLinks('country:qa-nowhere'), { state: 'ready', data: { links: [] } })
})

const ALL = 'kind=country&figures=ten_year_yield&every=month&from=2026-07-01'
test('what a government pays for ten years is an average of a month, counted once a year, with two decimals', () => {
  const { value, change, line, counts, note, title } = study(NORTH, 'ten_year_yield')!
  assert.deepEqual([title, value!.lead, value!.date, value!.unit, line, counts], ['10-year yield', '10-year yield', '2026-11', { kind: 'percent', decimals: 2 }, 'What the government pays to borrow for ten years', 'Counted once a year, our average of the month'])
  assert.deepEqual([change!.unit, change!.decimals, change!.period], ['points', 2, 'since Oct 2026'])
  // Only bonds with a curve of their own, which counts twice a year, are read lower on their page.
  assert.match(note!, /counts interest twice a year/)
  const other = study('country:hungary', 'ten_year_yield')!
  assert.deepEqual([other.counts, other.note, study(NORTH, 'inflation')!.note], ['Counted once a year, average of the month', null, null])
  // The title of the daily line says how that one is counted: it is not said of this figure.
  const daily = sent(`${NORTH}/study`, 'line=ten_year_yield'); daily.title = 'Qa Land par yield, 10y, compounded twice a year'
  assert.ok(!JSON.stringify(readCountryStudy(daily, NORTH)).includes('compounded'))
})

test('the countries stand from the highest to the lowest in the month most of them have, and one without it after them, with its own', () => {
  const { date, rows, own, sources } = readYieldsByCountry(sent('values', ALL), NORTH)!, named = rows.filter(({ rest }) => !rest)
  assert.deepEqual([date, rows.length, named.length, own], ['2026-10', 19, 18, 'qa-north'])
  assert.deepEqual(rows.at(-1), { key: 'qa-place-7', name: 'Qa Place 7', href: '/countries/qa-place-7', value: 3.7688, rest: true, basis: 'Aug 2026' })
  assert.deepEqual(named.map(({ value }) => value), named.map(({ value }) => value!).sort((a, b) => b - a))
  // One that is a month ahead stands with its figure of the month of the others, not its newest.
  assert.equal(named.find(({ key }) => key === 'qa-north')!.value, countryPoints('qa-north', 'ten_year_yield').at(-2)!.value)
  assert.deepEqual(sources.flatMap(({ figures }) => figures), ['Yields by country'])
  // The page of a curve that several countries share marks none.
  assert.equal(readYieldsByCountry(sent('values', ALL), null)!.own, null)
  assert.deepEqual(readYieldsByCountry(sent('values', ALL), 'country:hungary')!.own, 'hungary')
})

test('two countries written with the same yield stand by their names', () => {
  const body = sent('values', ALL), of = (id: string) => body.rows.find((row: Json) => row.instrument === id)
  of('country:qa-place-2').newest.value = 4.1549; of('country:iceland').newest.value = 4.1501
  const names = readYieldsByCountry(body, null)!.rows.map(({ name }) => name), at = names.indexOf('Qa Iceland')
  assert.equal(names[at + 1], 'Qa Place 2')
})

test('one country is no ranking, and a row that is counted in an unknown way is left out alone', () => {
  const body = sent('values', ALL), all = structuredClone(body), keep = console.error, said: string[] = []
  body.rows = body.rows.slice(0, 1)
  assert.equal(readYieldsByCountry(body, NORTH), null)
  assert.equal(readYieldsByCountry({ ...body, rows: [] }, NORTH), null)
  all.rows[1].basis = 'end_of_month'
  console.error = (...text) => { said.push(text.join(' ')) }
  try { assert.equal(readYieldsByCountry(all, NORTH)!.rows.length, 18) } finally { console.error = keep }
  assert.match(said.join(), /left out: country:qa-place-1 ten_year_yield end_of_month/)
  // A month that is no first day of one is not what was agreed.
  all.rows[2].newest.date = '2026-10-15'
  assert.throws(() => readYieldsByCountry(all, NORTH), AnswerError)
})

test('a backend that does not know the yield has all the rest, and the ranking waits', async () => {
  const older = (_: string, query: URLSearchParams) => (`${query}`.includes('ten_year_yield') ? new Response(JSON.stringify({ detail: "No figure 'ten_year_yield' here." }), { status: 422 }) : null)
  backend(older)
  const [latest, rates, ranking, asked] = [await countryLatest(NORTH), await countriesTable('Rates'), await yieldsByCountry('yields:qa-land'), await countryStudy(NORTH, 'ten_year_yield')]
  assert.ok(latest.state === 'ready' && rates.state === 'ready')
  assert.deepEqual([latest.data.rows.length, rates.data!.measures.map(({ key }) => key)], [11, ['policy_rate', 'house_prices', 'debt_service']])
  assert.deepEqual(ranking, { state: 'ready', data: null })
  // A choice made before the country has said which figures it has: it has none of this one.
  assert.ok(asked.state === 'ready' && asked.data.figure === 'ten_year_yield' && asked.data.value === null && asked.data.lines.length > 0)
  backend((path) => (path.includes('/values') ? new Response('{}', { status: 500 }) : null))
  assert.equal((await yieldsByCountry('yields:qa-coast')).state, 'failed')
})

test('the ranking marks the one country whose bonds they are, and none where nobody can say', async () => {
  const answered = (path: string, query: URLSearchParams) => { const found = instrumentRatesFixture(decodeURIComponent(path), query); return found ? Response.json(found.body, { status: found.status }) : null }
  const own = async (id: string, more: (path: string) => Response | null = () => null) => { backend((path, query) => more(path) ?? answered(path, query)); const came = await yieldsByCountry(id); return came.state === 'ready' ? came.data!.own : came.state }
  assert.equal(await own('yields:qa-land'), 'qa-north')
  // Far enough back for a country whose figure comes months after the others', and no further: the answer has a limit.
  const now = new Date(), from = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 5, 1)).toISOString().slice(0, 10)
  assert.deepEqual(asked.filter((path) => path.includes('every=month')), [`/v1/instruments/values?kind=country&figures=ten_year_yield&every=month&from=${from}`])
  assert.equal(await own('yields:qa-coast'), null, 'two share the curve')
  assert.equal(await own('yields:qa-land', (path) => (path.endsWith('/links') ? new Response('{}', { status: 500 }) : null)), null)
})

test('the page of all countries asks for one set of columns at a time', async () => {
  backend()
  const [rates, pair] = [await countriesTable('Rates'), await countriesPair('growth', 'inflation')]
  assert.ok(rates.state === 'ready' && pair.state === 'ready')
  // Every country of the list has its row, one without any of these figures too.
  assert.equal(rates.data!.rows.length, instrumentCountriesRows().length)
  const isle = rates.data!.rows.find(({ key }) => key === 'qa-isle')!
  assert.deepEqual([isle.name, isle.values.policy_rate, isle.missing, isle.history.policy_rate.some((value) => value !== null)], ['Qa Isle', null, 'No source', false])
  assert.deepEqual(asked.filter((path) => path !== '/v1/instruments/index').map((path) => decodeURIComponent(path)), ['/v1/instruments/values?kind=country&figures=policy_rate,ten_year_yield,house_prices,debt_service&every=year&from=2000-01-01', `/v1/instruments/values?kind=country&figures=growth,inflation&every=year&from=${new Date().getUTCFullYear() - 11}-01-01`])
})

test('until the backend lists countries, the page of all of them waits, and one that failed says so', async () => {
  const none = (path: string) => (path === '/v1/instruments/index' ? Response.json({ items: [] }) : new Response('{"detail":"no such kind"}', { status: path.endsWith('/values') ? 422 : 404 }))
  backend(none)
  assert.equal(await hasCountries(), false)
  assert.deepEqual(asked, ['/v1/instruments/index'], 'nothing else is asked')
  assert.equal(await findCountry('portugal'), null)
  // The list did not come, and the question is one it does not know.
  backend((path) => new Response('{}', { status: path === '/v1/instruments/index' ? 500 : 422 }))
  assert.equal(await hasCountries(), false)
  // Nothing answers at all: nobody can say that there is nothing, so each block says that it did not load, and so does a page of ours.
  backend(() => new Response('{}', { status: 500 }))
  assert.equal(await hasCountries(), true)
  assert.equal((await countriesTable('Economy')).state, 'failed')
  assert.equal((await countriesPair('growth', 'inflation')).state, 'failed')
  await assert.rejects(findCountry('japan'))
  await assert.rejects(findCountry('qa-north'), 'one that is not ours cannot be denied')
  backend()
  assert.equal(await hasCountries(), true)
  // The list alone did not come: the figures are there all the same.
  backend((path) => (path === '/v1/instruments/index' ? new Response('{}', { status: 500 }) : null))
  assert.equal(await hasCountries(), true)
})

test('a set or a pair that no country has is none, never an empty table', () => {
  const body = sent('values', `kind=country&figures=${FIGURES_OF('Debt')}&every=year&from=2000-01-01`)
  assert.equal(readCountriesTable({ ...body, rows: [] }, 'Debt'), null)
  assert.equal(readCountriesPair({ ...body, rows: [] }, 'growth', 'inflation'), null)
})

test('an amount of people is written whole', () => {
  assert.equal(formatInstrumentValue(study(NORTH, 'population')!.value!.value!, { kind: 'count' }), last(countryPoints('qa-north', 'population')).value.toLocaleString('en-US'))
})

/* ---------- Two governments' yields ---------- */

const COMPARED = 'line=ten_year_yield'
const gapsSent = (path: string, query: string): Json => structuredClone(instrumentYieldGapsFixture(`/v1/instruments/${path}`, new URLSearchParams(query))!.body)
const gapSent = (against: string, own = NORTH) => gapsSent(`${own}/study`, `${COMPARED}&against=${against}`), relatedSent = (id = NORTH) => gapsSent(`${id}/related`, COMPARED)

test('a gap is the first country less the other, month by month, and a month that one lacks breaks it', () => {
  const HOLED = 'country:qa-place-3', { own, against, missing, gap } = readCountryGap(gapSent(HOLED), NORTH, HOLED)!, points = gapPoints(NORTH, HOLED)
  assert.deepEqual([own, against, missing], ['Qa North', 'Qa Place 3', null])
  assert.deepEqual(gap!.series.points, points.map(({ date, value }) => ({ date: date.slice(0, 7), value })))
  const [month] = points.slice(-1), of = (id: string) => countryPoints(id, 'ten_year_yield').find(({ date }) => date === month.date)!.value
  assert.ok(Math.abs(month.value - (of('qa-north') - of('qa-place-3'))) < 1e-4, 'this one less the other')
  assert.deepEqual(gap!.gaps, [{ from: '2015-01', to: '2015-03', reason: 'Not published' }])
  assert.equal(runsOf(timed(gap!.series.points, -Infinity), gap!.gaps).length, 2, 'the line stops there')
  assert.deepEqual(gap!.ranges.map(({ key, changes }) => [key, changes.length]), [['1Y', 0], ['5Y', 0], ['10Y', 0], ['All', 0]])
})

test('a range starts where the gap does, and one from before it is left out', () => {
  const body = gapSent('country:iceland')
  body.measures[0].points = body.measures[0].points.filter(({ date }: { date: string }) => date >= '2018-03-01')
  const { gap } = readCountryGap(body, NORTH, 'country:iceland')!
  assert.deepEqual(gap!.ranges.map(({ key, from }) => [key, from]), [['1Y', '2025-10'], ['5Y', '2021-10'], ['All', '2018-03']], 'counted back from the last month both have, October, and not from this country’s November')
})

test('without a gap the answer says why, and one that is not of these two is refused', () => {
  const FEW = 'country:qa-place-7', few = readCountryGap(gapSent(FEW), NORTH, FEW)!
  assert.deepEqual([few.missing, few.gap], ['few_in_common', null])
  const none = gapSent(FEW); none.against.missing = null
  assert.throws(() => readCountryGap(none, NORTH, FEW), AnswerError, 'neither a gap nor a reason')
  assert.throws(() => readCountryGap(gapSent(FEW), NORTH, 'country:iceland'), AnswerError)
  for (const change of [(body: Json) => { body.measures[0].against = 'country:hungary' }, (body: Json) => { body.measures[0].unit.kind = 'percent' }, (body: Json) => { body.line = 'inflation' }, (body: Json) => { body.every = 'quarter' }]) {
    const body = gapSent('country:iceland'); change(body)
    assert.throws(() => readCountryGap(body, NORTH, 'country:iceland'), AnswerError)
  }
  // A backend from before the question answers with the country alone.
  assert.equal(readCountryGap(sent(`${NORTH}/study`, COMPARED), NORTH, FEW), null)
})

test('the related bonds are countries by part of the world, each with its change in points and its broken line', () => {
  const body = relatedSent(), { own, missing, connections, line, from, to } = readBondsRelated(body, NORTH)!
  assert.deepEqual([own, missing, from, to, connections.length], ['Qa North', null, '2021-10', '2026-10', body.peers.length])
  assert.deepEqual(line, body.own.line.values)
  const [first] = connections, [raw] = body.peers
  assert.deepEqual(first, { key: raw.instrument.id, kind: 'country', name: raw.instrument.name, short: raw.instrument.name, href: `/countries/${raw.instrument.id.split(':')[1]}`, group: 'Other countries', link: raw.link, basis: '60 months', mini: raw.line.values, change: { value: raw.change.value, unit: 'points', decimals: 2, period: 'in 12 months', tone: 'neutral' } })
  assert.equal(connections.find(({ key }) => key === 'country:iceland')!.group, 'Europe')
  const late = connections.find(({ key }) => key === 'country:qa-place-7')!
  assert.deepEqual([late.change, late.mini, late.basis], [undefined, undefined, '58 months'])
  body.peers[1].line.values[4] = null
  assert.equal(readBondsRelated(body, NORTH)!.connections[1].mini![4], null)
  const few = readBondsRelated(relatedSent('country:qa-place-8'), 'country:qa-place-8')!
  assert.deepEqual([few.missing, few.connections], ['few_countries', []])
  // The answer about its stock market, from a backend that knows no other.
  assert.equal(readBondsRelated(sent(`${NORTH}/related`), NORTH), null)
})

test('bonds are compared through the one country they are of, and a backend without the question is no failure', async () => {
  const answered = (path: string, query: URLSearchParams) => { const at = decodeURIComponent(path), found = instrumentYieldGapsFixture(at, query) ?? instrumentRatesFixture(at, query); return found ? Response.json(found.body, { status: found.status, headers: found.headers }) : null }
  backend(answered)
  const land = await bondsRelated('yields:qa-land'), shared = await bondsRelated('yields:qa-coast')
  assert.ok(land.state === 'ready' && land.data!.connections.length > 5)
  assert.deepEqual(shared, { state: 'ready', data: null })
  assert.equal(asked.filter((path) => path.includes('/related')).length, 1, 'nothing is asked for a curve that several share')
  assert.equal((await countryGap(NORTH, 'country:iceland'))!.gap!.series.points.length, gapPoints(NORTH, 'country:iceland').length)
  assert.ok(decodeURIComponent(asked.at(-1)!).endsWith(`/v1/instruments/${NORTH}/study?line=ten_year_yield&against=country:iceland`))
  backend((path, query) => (path.includes('/related') ? new Response('{}', { status: 422 }) : answered(path, query)))
  assert.deepEqual(await bondsRelated('yields:qa-land'), { state: 'ready', data: null })
  backend((path, query) => (path.includes('/related') ? new Response('{}', { status: 500 }) : answered(path, query)))
  assert.equal((await bondsRelated('yields:qa-land')).state, 'failed')
})

test('the site’s own address for a gap takes two countries, and says what went wrong', async () => {
  const get = (id: string, against: string) => GET(new Request(`https://x.test/api/instruments/${id}/yield-gap?against=${against}`), { params: Promise.resolve({ id }) })
  backend((path, query) => { const found = instrumentYieldGapsFixture(decodeURIComponent(path), query); return found ? Response.json(found.body, { status: found.status, headers: found.headers }) : null })
  const keep = console.error; console.error = () => {}
  try {
    const came = await get(NORTH, 'country:iceland')
    assert.deepEqual([came.status, came.headers.get('cache-control'), (await came.json()).against], [200, 'private, no-store', 'Qa Iceland'])
    const before = asked.length
    for (const [id, against] of [[NORTH, NORTH], ['yields:qa-land', 'country:iceland'], [NORTH, 'country:../x'], [NORTH, '']]) assert.equal((await get(id, against)).status, 400, `${id} ${against}`)
    assert.equal(asked.length, before, 'nothing is asked')
    const limit = await get(NORTH, 'country:romania')
    assert.deepEqual([limit.status, limit.headers.get('retry-after')], [429, '240'])
    assert.deepEqual([(await get(NORTH, 'country:qa-place-4')).status, (await get(NORTH, 'country:nowhere')).status], [503, 404])
    backend()
    assert.equal((await get(NORTH, 'country:iceland')).status, 502, 'a backend without the question')
  } finally { console.error = keep }
})
