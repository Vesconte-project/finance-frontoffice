import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import test from 'node:test'
import { runInNewContext } from 'node:vm'
import ts from 'typescript'
import * as React from 'react'
import { renderToStaticMarkup, renderToString } from 'react-dom/server'
import { instrumentEventsFixture } from '../e2e/fixtures/instrument-events.mjs'
import { instrumentCompaniesFixture } from '../e2e/fixtures/instrument-companies.mjs'
import { instrumentCountriesFixture, instrumentCountriesRows } from '../e2e/fixtures/instrument-countries.mjs'
import { instrumentMarketCompaniesFixture } from '../e2e/fixtures/instrument-market-companies.mjs'
import { instrumentPropertyFixture } from '../e2e/fixtures/instrument-property.mjs'
import { instrumentStudyLinesFixture } from '../e2e/fixtures/instrument-study-lines.mjs'
import { instrumentTimesFixture } from '../e2e/fixtures/instrument-times.mjs'

/* The pages of countries, drawn as the site draws them: which blocks are real, which wait, and what the address changes. */

const packages = createRequire(import.meta.url)
const loaded = new Map()
/** One that is already here, and that a page can go on from. */
const settled = (value) => Object.assign(Promise.resolve(value), { settled: value, then: (next) => { const came = next(value); return came && 'settled' in Object(came) ? settled(came.settled) : settled(came) } })
const chart = ({ children }) => children({ width: 900, height: 320 })
/** The address the reader is at, and what the backend has. */
let address = '', found = null
/** The range a reader chose on the figure they were at before. */
let kept = null
const answers = {}
/** How many times, one after another, a page waited for what is late before it was laid out. */
let rounds = 0, held = false
const inHand = async (came) => {
  if (!held) { held = true; rounds += 1; setImmediate(() => { held = false }) }
  if (!came.late) return came.settled
  await new Promise(setImmediate)
  return null
}
const answer = (name) => (...asked) => (typeof answers[name] === 'function' ? answers[name](...asked) : answers[name])
const STANDINS = {
  react: { ...React, useState: (first) => React.useState(kept && first === '10Y' ? kept : first), use: (promise) => (promise && 'settled' in promise ? promise.settled : React.use(promise)) },
  'server-only': {},
  '@/lib/instruments/times-source': { timesOf: (...asked) => times(...asked) },
  '@/lib/instruments/events-source': { instrumentEvents: answer('events'), inHand },
  '@/lib/instruments/dependence-source': { companiesOf: answer('foreign') },
  '@/lib/instruments/country-source': { findCountry: async () => found, countryStudy: answer('study'), countryLatest: answer('latest'), countrySectors: answer('sectors'), countryLinks: answer('links'), countriesTable: answer('table'), countriesPair: answer('pair'), comparedFigures: answer('figures'), countryMarket: answer('market'), countryCompanies: answer('firms'), countryCompaniesIn: (...asked) => answer('firmsIn')(...asked), companiesInBrief: (...asked) => { const came = answer('firms')(...asked), { settled: said, late } = came; return said?.data ? Object.assign(settled({ ...said, data: wordsOf.overviewOf(said.data) }), { late }) : came }, countryRelated: answer('related'), countriesMarket: answer('world'), hasCountries: async () => answers.has },
  '@/lib/instruments/study-lines-source': { ownersOf: answer('owners') },
  '@/lib/instruments/property-source': { homePrices: answer('prices'), loanRates: answer('rates'), homesAndIncomes: answer('incomes'), loansAgreed: answer('loans'), loanTypes: answer('types'), commercialPrices: answer('commercial'), averagePrice: answer('average') },
  '@/lib/instruments/home-costs-source': { homeCosts: answer('homes') },
  '@/lib/instruments/country-figures-source': { countryLine: (figure, ...asked) => answer(figure)(...asked), comparedCountries: answer('compared'), electricityOf: () => ({ homes: answers.electricity_homes, companies: answers.electricity_companies }) },
  '@/lib/instruments/regions-source': { countryRegions: answer('regions') },
  '@/lib/instruments/ask': { inTime: (promise) => promise },
  '@/lib/instruments/market-source': { coinMoney: () => settled(['USD', 'EUR', 'KRW']) },
  '@/lib/instruments/listed-page': { listedPage: async (kind, slug) => (slug === 'qa-land' ? { name: 'Qa Land', code: 'QL', line: 'Country' } : null) },
  '@/components/stocks/TickerMobileControls': { default: () => null },
  '@/components/charts/ChartContainer': { default: chart },
  '@/components/motion/ScrollRuntime': { useScrollRuntime: () => ({ runtime: {}, reducedMotion: true }) },
  'next/link': { default: ({ href, className, children, ...rest }) => React.createElement('a', { href, className, 'aria-current': rest['aria-current'] }, children) },
  // A block comes with the code of its tab: here it is in hand by the time a page is drawn.
  'next/dynamic': { default: (fetch) => { const box = {}; void fetch().then((Block) => { box.Block = Block }); return (props) => React.createElement(box.Block, props) } },
  'next/navigation': { usePathname: () => '/countries', useRouter: () => ({ refresh() {}, replace() {} }), useSearchParams: () => new URLSearchParams(address) },
}
function load(file) {
  if (loaded.has(file)) return loaded.get(file)
  const exports = {}
  loaded.set(file, exports)
  const code = ts.transpileModule(readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true, target: ts.ScriptTarget.ES2022 } }).outputText
  const require = (name) => {
    const base = name.startsWith('@/') ? name.slice(2) : name.startsWith('.') ? path.join(path.dirname(file), name) : null
    const standin = STANDINS[name] ?? (base && STANDINS[`@/${base}`])
    if (standin) return { __esModule: true, ...standin }
    if (!base) return packages(name)
    if (base.endsWith('.module.css')) return new Proxy({}, { get: (_, key) => (key === '__esModule' ? undefined : `${path.basename(base, '.module.css')}.${String(key)}`) })
    return load([`${base}.tsx`, `${base}.ts`].find((candidate) => existsSync(candidate)) ?? assert.fail(`${file} imports ${name}`))
  }
  runInNewContext(code, { exports, require, process: { env: { NODE_ENV: 'production' } }, console, Intl, URL, URLSearchParams, structuredClone, setTimeout, clearTimeout, Promise }, { filename: file })
  return exports
}

const { formatInstrumentChange, formatInstrumentValue } = load('lib/instruments/format.ts')
const read = load('lib/instruments/country-reader.ts'), { FIGURE_KEYS, FIGURES } = load('lib/instruments/countries.ts')
const markets = load('lib/instruments/country-market-reader.ts'), countriesLib = load('lib/instruments/countries.ts')
const countries = load('components/instruments/pages/country.tsx').default, All = load('app/(app)/countries/page.tsx').default
const sent = (at) => { const url = new URL(`/v1/instruments/${at}`, 'https://x.test'); return structuredClone(instrumentCountriesFixture(url.pathname, url.searchParams).body) }
const ready = (data) => settled({ state: 'ready', data }), FAILED = settled({ state: 'failed' }), LIMIT = settled({ state: 'limit', wait: 'in about 4 minutes', signedIn: false })
/** The falls and the periods: what the stub has of one page of the kind stands for every other, and `untimed` is a backend that does not know the question. */
let untimed = false
const times = (kind, id) => {
  if (untimed) return ready(null)
  const { body } = instrumentTimesFixture(`/v1/instruments/${instrumentTimesFixture(`/v1/instruments/${id}/times`).status === 200 ? id : 'country:qa-north'}/times`)
  return ready(load('lib/instruments/times-reader.ts').readTimes({ ...body, instrument: { ...body.instrument, id } }, id, kind))
}
const { readInstrumentEvents } = load('lib/instruments/events-reader.ts')
/** What the stub has of an instrument's events; a backend that does not know the question has none. */
const events = (id, on, which) => { const { status, body } = instrumentEventsFixture(`/v1/instruments/${id}/events`, new URLSearchParams(`${which === 'due' ? 'from=2026-12-25&to=2027-01-22' : which === 'meetings' ? `kind=meeting&from=${on ?? '2026-12-25'}` : ''}${on ? `&known_on=${on}` : ''}`)); return status === 500 ? FAILED : ready(status === 200 ? readInstrumentEvents(body, id) : null) }
/** The foreign companies the stub has: one with too few, or a backend that does not know the question, has none. */
const { readCompanies } = load('lib/instruments/dependence-reader.ts'), { isShown } = load('lib/instruments/dependence.ts')
const foreign = (id, on) => { const { status, body } = instrumentCompaniesFixture(`/v1/instruments/${id}/companies`, new URLSearchParams(`home=elsewhere${on ? `&known_on=${on}` : ''}`)), came = status === 200 ? readCompanies(body, id) : null; return ready(on || isShown(came) ? came : null) }
/** The companies of a country as the stub has them; a backend that does not know the question has none. */
const wordsOf = load('lib/instruments/country-companies.ts')
const firmsOf = load('lib/instruments/country-companies-reader.ts')
const firms = (id, on, money = null) => { const { status, body } = instrumentMarketCompaniesFixture(`/v1/instruments/${id}/market-companies`, new URLSearchParams(money ? { currency: money } : {})); return ready(status === 200 && ['USD', money].includes(body.currency) ? firmsOf.readCountryCompanies(body, id, money) : null) }
/** The list of one sector, in an answer of its own. */
const firmsIn = (id, on, money, sector, set = 'based') => { const opens = { set, sector, sort: 'value', page: 0, currency: money }, { status, body } = instrumentMarketCompaniesFixture(`/v1/instruments/${id}/market-companies`, new URLSearchParams(wordsOf.askWords(opens))); return ready(status === 200 ? firmsOf.readCompaniesIn(body, id, opens) : null) }
/** Who holds the shares, of one the stub has it of. */
const ownersOf = (slug) => ready(load('lib/instruments/owners-reader.ts').readOwners(instrumentStudyLinesFixture(`/v1/instruments/country:${slug}/study`, new URLSearchParams('line=listed_shares')).body, `country:${slug}`))
/** The regions of one of the stub's countries, as its page opens on them: `change` is of either answer. */
function regionsOf(slug, change = (body) => body) {
  const { readPlaces, readPlaceLine } = load('lib/instruments/regions-reader.ts'), { ranked } = load('lib/instruments/regions.ts'), id = `country:${slug}`
  const ask = (end, query) => change(structuredClone(instrumentPropertyFixture(`/v1/instruments/${id}/${end}`, new URLSearchParams(query)).body), end)
  const view = readPlaces(ask('places', {}), id)
  if (view === null || view === 'not-yet') return ready(view)
  const { figure } = view, place = ranked(view.places)[0].id
  return ready({ view, line: { state: 'ready', data: readPlaceLine(ask('study', { place, line: figure }), id, place, figure) } })
}
/** What a home costs in one of the stub's countries. */
const homesOf = (slug, change = (body) => body) => ready(load('lib/instruments/home-costs-reader.ts').readHomeCosts(change(structuredClone(instrumentPropertyFixture(`/v1/instruments/country:${slug}/home-costs`, new URLSearchParams()).body)), `country:${slug}`) ?? 'not-yet')
/** The property and the costs of one of the stub's countries. */
function property(slug = 'qa-homes', change = (body) => body) {
  const reader = load('lib/instruments/property-reader.ts'), figures = load('lib/instruments/country-figures-reader.ts'), id = `country:${slug}`
  // The page is of Qa North, which stands in the place of the country that is asked for.
  const sent = (path, query, asked) => { const body = JSON.parse(JSON.stringify(instrumentPropertyFixture(path, new URLSearchParams(query)).body).replaceAll(`"${id}"`, `"${asked}"`)); if (query.line) change(body, query.line); return body }
  const of = (line, read) => (asked) => ready(read(sent(`/v1/instruments/${id}/study`, { line }, asked), asked))
  const north = 'country:qa-north', lineOf = (figure) => of(figure, (body, asked) => figures.readCountryLine(figure, body, asked))(north)
  const { comparedOf, PROPERTY_MEASURES, LINE_FIGURES } = load('lib/instruments/country-figures.ts')
  const compared = (measures) => settled(comparedOf(measures.map((figure) => ({ figure, answer: ready(figures.readByCountry(figure, sent('/v1/instruments/values', { figures: figure, dates: '2026-12-30' }, north))).settled }))))
  return {
    regions: () => regionsOf(slug), homes: () => homesOf(slug),
    prices: of('house_price_index_real', reader.readHomePrices), rates: of('new_home_loan_rate', reader.readLoanRates), incomes: of('price_to_income', reader.readHomesAndIncomes), loans: of('new_home_loans', reader.readLoansAgreed), types: of('new_home_loans_variable', reader.readLoanTypes),
    commercial: of('commercial_property_prices', reader.readCommercialPrices), average: of('average_home_price', reader.readAveragePrice), ...Object.fromEntries(Object.keys(LINE_FIGURES).map((figure) => [figure, lineOf(figure)])), compared: (measures = PROPERTY_MEASURES) => compared(measures),
  }
}
const textOf = (html) => html.replace(/<style[^]*?<\/style>/g, '').replace(/<[^>]+>/g, ' ').replace(/&#x27;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ')
/** Each block that waits, by its title: its own, or its chapter's. */
const waiting = (html) => [...html.matchAll(/data-being-built="true"[^>]*><div[^>]*>(?:<h[23][^>]*>(.*?)<\/h[23]>)?/g)].map((match) => (match[1] ? textOf(match[1]).trim() : '-'))
const readMarket = (slug) => markets.readCountryMarket(sent(`country:${slug}/study?line=market`), `country:${slug}`, null)
const headings = (html) => [...html.matchAll(/<h2[^>]*>(.*?)<\/h2>/g)].map((match) => textOf(match[1]).trim())
async function country(slug, at = '', more = {}, tab = 'overview') {
  const id = `country:${slug}`, study = (figure) => read.readCountryStudy(sent(`${id}/study${figure ? `?line=${figure}` : ''}`), id)
  Object.assign(answers, {
    ...property(), events, foreign, firms, firmsIn, owners: ready(null), study: (_, figure) => ready(study(figure)), market: (_, money) => ready(markets.readCountryMarket(sent(`${id}/study?line=market${money ? `&currency=${money}` : ''}`), id, money)), related: (_, money) => ready(markets.readCountryRelated(sent(`${id}/related${money ? `?currency=${money}` : ''}`), id, money)), links: ready(read.readCountryLinks(sent(`${id}/links`), id)),
    latest: ready(read.readCountryLatest(sent(`values?instrument=${id}&figures=${FIGURE_KEYS.join(',')}&dates=2026-12-25`))),
    sectors: ready(read.readCountrySectors(sent(`values?instrument=${id}&figures=services,manufacturing&every=year`))), ...more,
  })
  found = { id, name: study().name, study: study() }
  const content = await countries.find(slug)
  return drawn(at, async () => ({ content, html: renderToStaticMarkup(await content.tabs[tab](Object.fromEntries(new URLSearchParams(at)))) }))
}
async function drawn(at, draw) { address = at; try { return await draw() } finally { address = '' } }
const WORLD = 'values?kind=country&figures=change_1d,change_1w,change_1m,change_1y,change_5y,output,population&dates=2026-12-25'
const keysOf = (set) => FIGURE_KEYS.filter((key) => FIGURES[key].set === set).join(',')
async function all(at = '', more = {}, write = renderToStaticMarkup) {
  Object.assign(answers, {
    has: true, figures: settled(FIGURE_KEYS), table: (set) => ready(read.readCountriesTable(sent(`values?kind=country&figures=${keysOf(set)}&every=year&from=2000-01-01`), set)),
    world: (money) => ready(markets.readCountriesMarket(sent(`${WORLD}&currency=${money}`), money, instrumentCountriesRows())),
    pair: (x, y) => ready(read.readCountriesPair(sent(`values?kind=country&figures=${x},${y}&every=year&from=2015-01-01`), x, y)), ...more,
  })
  return drawn(at, async () => write(await All({ searchParams: Promise.resolve(Object.fromEntries(new URLSearchParams(at))) })))
}

test('a country has its economy first, and what nobody answers waits in its place', async () => {
  const { html, content } = await country('qa-north'), text = textOf(html)
  assert.deepEqual(headings(html).slice(0, 6), ['Economic output', 'Falls of 20% or more', 'Returns by period', 'Output by sector', 'Connected to', 'Stock market'])
  const waits = waiting(html)
  assert.equal(waits.length, 3, waits.join())
  for (const real of ['Key readings', 'Return by source', 'Stock market', 'Related countries', 'Output by sector', 'Connected to', 'Latest figures', 'Market map', 'Industries']) assert.ok(!waits.includes(real), real)
  assert.equal(content.mark, undefined)
  assert.equal(content.identity.follows.param, 'figure', 'the band says the figure that is drawn')
  assert.match(text, /\$3\.37T? ?.*2025/)
  assert.match(text, /Inflation [-\d.]+% Nov 2026 · Change of consumer prices in 12 months/)
  assert.match(text, /Government debt [\d.]+% Q2 2026 · Share of output, at face value/)
  assert.match(text, /Unemployment [\d.]+% 2025 · Share of the labour force, ILO estimate/)
  assert.match(text, /Source: Qa World Fund, table OUTPUT\..*Source: Qa Bank of Records/)
})

test('the figure of the address is the chapter, marked in the list, and another is the first', async () => {
  const { html } = await country('qa-north', 'figure=inflation')
  assert.equal(headings(html)[0], 'Inflation')
  assert.deepEqual([...html.matchAll(/<a href="([^"]*)"[^>]*aria-current="true"/g)].map((match) => match[1]), ['/countries/qa-north?figure=inflation'])
  assert.ok(html.includes('href="/countries/qa-north"'), 'output is the page itself')
  assert.equal(headings((await country('qa-north', 'figure=moon')).html)[0], 'Economic output')
})

test('the ten-year yield of a country says how it is counted, and why the page of its bonds is lower', async () => {
  const text = textOf((await country('qa-north', 'figure=ten_year_yield')).html)
  assert.match(text, /^ ?10-year yield 3\.78% Nov 2026.*Counted once a year, our average of the month The page of its bonds counts interest twice a year, which gives a slightly lower figure for the same bond\./)
  assert.match(text, /10-year yield 3\.78% Nov 2026 · Counted once a year, our average of the month/)
  assert.ok(!textOf((await country('hungary', 'figure=ten_year_yield')).html).includes('The page of its bonds'))
})

test('what a country is tied to is a link with its reason, and one without a page is a name', async () => {
  const { html } = await country('qa-north')
  for (const href of ['/central-banks/qa-reserve', '/currencies/qa-crown', '/yields/qa-land']) assert.ok(html.includes(`href="${href}"`), href)
  assert.match(textOf(html), /Central bank Qa Reserve Sets the policy rate, since Jan 12, 2005/)
  const south = (await country('qa-south')).html
  assert.match(textOf(south), /Currency QQS Money of the country/)
  assert.ok(!south.includes('href="/currencies'))
  assert.ok(waiting((await country('qa-north', '', { links: ready({ links: [] }) })).html).includes('-'), 'no tie: the place waits')
})

test('a country without a figure says so, without a zero, and keeps its ties', async () => {
  const { html, content } = await country('qa-isle'), text = textOf(html)
  assert.match(text, /No figures for Qa Isle/)
  assert.ok(content.mark, 'and is not for the search engines')
  assert.deepEqual([content.identity.value, content.identity.change], [null, null])
  const [first] = text.split('Falls of 20% or more')
  assert.ok(!/[$%]|\b0\b/.test(first), first)
  assert.match(text, /Currency QQI Money of the country/)
  // Its output by sector is not on its way: nobody publishes it.
  assert.doesNotMatch(text, /Output by sector|Market and economy/)
  // One that lacks only the figure asked for keeps the others beside it.
  const south = textOf((await country('qa-south', 'figure=government_debt')).html)
  assert.match(south, /Inflation [-\d.]+% Q3 2025/)
})

test('a block that fails says so where it is, and the others stay', async () => {
  const { html } = await country('qa-north', '', { latest: FAILED, sectors: FAILED }), text = textOf(html)
  assert.match(text, /Latest figures didn’t load/)
  assert.match(text, /Output by sector didn’t load/)
  assert.match(text, /Qa Reserve/)
  const limit = textOf((await country('qa-north', '', { study: LIMIT, latest: LIMIT, sectors: LIMIT, links: LIMIT, market: LIMIT, related: LIMIT, events: LIMIT })).html)
  assert.equal(limit.split('in about 4 minutes').length, 2, 'the limit is said once')
})

test('the other tabs of a country wait whole', async () => {
  for (const tab of Object.keys((await countries.find('qa-north')).tabs).filter((key) => key !== 'overview')) assert.ok(!(await country('qa-north', '', {}, tab)).html.includes('Economic output'), tab)
  // One the backend does not have yet has its places.
  found = null
  assert.ok((await countries.find('qa-land')).mark)
  assert.equal(await countries.find('qa-nowhere'), null)
})

test('two countries are compared on the ten-year yield once the backend has it, or where the address asks for it', async () => {
  const offered = async (at, figures) => (await all(at, { figures: settled(figures) })).includes('10-year yield')
  const older = FIGURE_KEYS.filter((key) => key !== 'ten_year_yield')
  assert.deepEqual([await offered('', FIGURE_KEYS), await offered('', older), await offered('x=ten_year_yield', older)], [true, false, true])
})

test('until it is known which figures can be compared, the two lists keep their place and cannot be opened, and nothing else waits', async () => {
  const lists = (html) => [...chapter(html, 'two-measures').matchAll(/<select([^>]*)>(.*?)<\/select>/g)].map(([, given, options]) => ({ closed: / disabled=""/.test(given), options: textOf(options).trim(), chosen: /selected=""[^>]*>([^<]*)/.exec(options)[1] }))
  const came = await all('y=growth'), late = await all('y=growth', { figures: new Promise(() => {}) }), [open, closed] = [came, late].map(lists)
  assert.equal(open.length, 2)
  assert.deepEqual(open.map((one) => one.closed), [false, false])
  assert.deepEqual(closed, open.map((one) => ({ ...one, closed: true })))
  // But for the lists the two pages are the same.
  const rest = (html) => textOf(html.replace(/<select.*?<\/select>/g, ''))
  assert.equal(rest(late), rest(came))
})

test('all countries: the map, two measures and the table are real', async () => {
  const html = await all(), text = textOf(html)
  assert.deepEqual(waiting(html), [])
  assert.ok(html.includes('aria-label="Household debt and Government debt by country"'))
  assert.match(text, /Inflation, Nov 2026/)
  assert.match(text, /Qa South .*No source/)
  assert.match(text, /Q3 2025/)
  assert.match(text, /Unemployment: share of the labour force, ILO estimate/)
  const debt = textOf(await all('columns=debt'))
  assert.match(debt, /Government debt, Q2 2026/)
  assert.ok(!debt.includes('Unemployment, 2025'))
})

test('all countries say «Being built», each block in its place, while the backend has none', async () => {
  const { generateMetadata } = load('app/(app)/countries/page.tsx'), props = { searchParams: Promise.resolve({}) }
  const html = await all('', { has: false, table: FAILED, pair: FAILED, world: FAILED })
  assert.deepEqual([waiting(html), /didn’t load|<table/.test(html)], [['Countries by market', '-', '-'], false])
  assert.equal((await generateMetadata(props)).robots.index, false)
  answers.has = true
  assert.equal((await generateMetadata(props)).robots, undefined)
  // It has them, and none of this.
  assert.deepEqual(waiting(await all('', { table: ready(null), pair: ready(null), world: ready(null) })), ['Countries by market', '-', '-'])
  assert.match(textOf(await all('', { table: FAILED })), /All countries didn’t load/)
})

test('two to four countries of the address stand side by side', async () => {
  const compared = (html) => /aria-label="Compared, 27 years"/.test(html)
  assert.ok(!compared(await all('with=qa-north')))
  const html = await all('with=qa-north.nowhere.qa-south')
  assert.ok(compared(html))
  assert.equal([...html.matchAll(/type="checkbox"[^>]*checked/g)].length, 2)
  assert.equal([...(await all('with=qa-place-1.qa-place-2.qa-place-3.qa-place-4.qa-place-5')).matchAll(/type="checkbox"[^>]*checked/g)].length, 4)
})

test('each compared country has a way out of the comparison, once, wherever its row is', async () => {
  const html = await all('with=qa-north.qa-south.qa-place-1')
  assert.deepEqual([...html.matchAll(/data-remove="([^"]*)" aria-label="([^"]*)"/g)].map(([, key, label]) => [key, label]), [['qa-north', 'Remove Qa North'], ['qa-south', 'Remove Qa South'], ['qa-place-1', 'Remove Qa Place 1']])
  assert.ok(!(await all('with=qa-north')).includes('data-remove'))
})

test('the headings of all countries are in ink, and two measures say how they are counted', async () => {
  const html = await all()
  assert.ok(!/data-measure="true"|--chapter-measure/.test(html))
  assert.match(textOf(html), /Household debt: share of output, at market value\. Government debt: share of output, at face value\. Each dot is the last year with both figures\. A monthly or quarterly figure is the last one of that year\./)
})

test('a sector that is alone has its name', async () => {
  const one = read.readCountrySectors(sent('values?instrument=country:qa-north&figures=services,manufacturing&every=year'))
  const text = textOf((await country('qa-north', '', { sectors: ready({ ...one, series: one.series.slice(0, 1), gaps: [] }) })).html)
  assert.match(text, /Output by sector ?Services [\d.]+% 20\d\d/)
})

test('the page of all countries over the limit says it once', async () => {
  assert.equal(textOf(await all('', { table: LIMIT, pair: LIMIT, world: LIMIT })).split('in about 4 minutes').length, 2)
})

test('until the figure in the address is known, the band keeps its place and says none', async () => {
  const { BandQuote, BandDates } = load('components/instruments/BandReading.tsx')
  const { content } = await country('qa-north'), { identity } = content
  const at = (address) => drawn(address, () => renderToStaticMarkup(React.createElement(React.Fragment, null, React.createElement(BandQuote, { identity, mark: null }), React.createElement(BandDates, { identity }))))
  const own = await at(''), other = await at('figure=inflation')
  assert.match(own, /data-instrument-value/)
  assert.doesNotMatch(own, /InstrumentBand\.room/)
  // The value, its change and its day have their room, and nothing in it.
  assert.doesNotMatch(other, /data-instrument-value/)
  assert.equal(other.match(/InstrumentBand\.room/g)?.length, 3)
  assert.doesNotMatch(textOf(other), /\d/)
})

test('a figure on its way has its room in the band, and nothing of another figure is in the page', async () => {
  const Band = load('components/instruments/InstrumentBand.tsx').default
  const band = ({ content: { identity, mark } }, at = '') => drawn(at, () => renderToStaticMarkup(React.createElement(Band, { identity, mark, basePath: '/countries/qa-north' })))
  const page = await country('qa-north'), own = await band(page), { identity } = page.content
  const said = [formatInstrumentValue(identity.value.value, identity.value.unit), formatInstrumentChange(identity.change), identity.change.period, identity.value.date.slice(0, 4), identity.value.lead, identity.line]
  for (const words of said) assert.ok(own.includes(words), words)
  assert.doesNotMatch(own, /InstrumentBand\.room/)
  for (const figure of FIGURE_KEYS.filter((key) => key !== 'output')) {
    const other = await band(page, `figure=${figure}`)
    for (const words of said) assert.ok(!other.includes(words), `${figure}: ${words}`)
    assert.doesNotMatch(other, /data-instrument-value|\d%/)
    // Its value, its change, its day and the line each have an empty room.
    assert.equal(other.match(/<span class="[^"]*InstrumentBand\.room"[^>]*><\/span>/g)?.length, 4)
    assert.equal(textOf(other).replace(/\s+/g, ' ').trim(), textOf(await band({ content: { identity: { ...identity, value: null, change: null, follows: undefined, line: '' } } })).replace(/\s+/g, ' ').trim(), figure)
  }
  // A country without any figure waits for none.
  const isle = await country('qa-isle')
  for (const at of ['', 'figure=inflation']) assert.doesNotMatch(await band(isle, at), /InstrumentBand\.room/)
  // One whose figures are late has a room for them, under its own line.
  const late = await band({ content: { identity: { ...identity, value: null, change: null, line: 'Country', late: true } } })
  assert.equal(late.match(/InstrumentBand\.room"/g)?.length, 3)
  assert.match(textOf(late), /Country/)
})

/** What the route draws in a tab beside it for the band: the option and the answer of `Said`. */
const saidIn = (node) => (Array.isArray(node) ? node.flatMap(saidIn) : !node?.props ? [] : node.type === load('components/instruments/OfferedChoices.tsx').Said ? [node.props] : saidIn(node.props.children))

test('every tab tells the band the figure of the address', async () => {
  const { InstrumentTab } = load('components/instruments/InstrumentRoute.tsx'), { content } = await country('qa-north'), tabs = Object.keys(content.tabs)
  assert.deepEqual(tabs, ['overview', 'companies', 'property', 'cost-of-living', 'calendar'])
  for (const tab of tabs) {
    const said = saidIn(await InstrumentTab({ basePath: '/countries/qa-north', content, tab, searchParams: Promise.resolve({ figure: 'policy_rate' }) }))
    assert.deepEqual([...said].map(({ option, study }) => [option, study.settled.data.figure]), [['policy_rate', 'policy_rate']], tab)
  }
})

test('a country keeps a place in the band only for a figure on its way', async () => {
  await country('qa-north')
  const known = found
  for (const late of [true, false]) {
    found = { ...known, study: null, late }
    assert.equal((await countries.find('qa-north')).identity.late, late)
  }
})

test('a figure that did not come has no room in the band, and the default is never said for it', async () => {
  const offered = load('components/instruments/OfferedChoices.tsx'), Band = load('components/instruments/InstrumentBand.tsx').default, { useTabSaid } = offered
  const { content: { identity } } = await country('qa-north'), late = { ...identity, value: null, change: null, line: 'Country', late: true }
  const band = async (who, option, study, at) => {
    const { props } = offered.Said({ option, study })
    offered.useTabSaid = () => props
    try { return await drawn(at, () => renderToStaticMarkup(React.createElement(Band, { identity: who, mark: null, basePath: '/countries/qa-north' }))) } finally { offered.useTabSaid = useTabSaid }
  }
  for (const study of [FAILED, LIMIT]) {
    for (const html of [await band(identity, 'policy_rate', study, 'figure=policy_rate'), await band(late, 'output', study, '')]) {
      assert.doesNotMatch(html, /InstrumentBand\.room|data-instrument-value|\d%/)
      assert.match(textOf(html), /Qa North Country/)
      assert.ok(!html.includes('US dollars'))
    }
    // The default's figures stay once the band has them.
    assert.match(await band(identity, 'output', study, ''), /data-instrument-value/)
  }
})

test('a figure without the range the reader was at opens on the one of the page', async () => {
  kept = '1M'
  try { assert.match((await country('qa-north')).html, /aria-checked="true"[^>]*>(?:<[^>]+>)*All/) } finally { kept = null }
})

/* ---------- The stock market ---------- */

const chapter = (html, id) => html.slice(html.indexOf(`id="${id}"`)).split(/<section[^>]* id=/)[0]

test('the market of a country has its chart in its place, the index as a link, and what it counts in sight', async () => {
  const { html, content } = await country('qa-north'), market = chapter(html, 'stock-market'), text = textOf(market)
  assert.ok(headings(html).indexOf('Stock market') > headings(html).indexOf('Economic output'))
  assert.match(market, /href="\/indices\/qa-prices"[^>]*>Qa Prices<\/a>/)
  assert.match(text, /without dividends Qa Prices 10,408\.70, Dec 24, 2026/)
  assert.doesNotMatch(text, /The change includes/)
  assert.match(text, /Below high/)
  const [figure, money] = content.choices.overview
  assert.deepEqual([figure.param, money.param, money.own, [...money.codes]], ['figure', 'currency', 'EUR', ['USD', 'EUR', 'KRW']])
  assert.deepEqual([content.later, content.awaited], [undefined, undefined], 'its answer was here: the band has the money from the start')
  // The band stays the economy's.
  assert.equal(content.identity.follows.param, 'figure')
})

test('in the reader\'s money the chart says that the change holds the change of the other, and the figure is kept', async () => {
  const { html } = await country('qa-north', 'currency=USD&figure=inflation'), text = textOf(chapter(html, 'stock-market'))
  assert.match(text, /without dividends, in US dollars Qa Prices 10,408\.70, Dec 24, 2026 The change includes that of the euro against the US dollar\. The latest level is the published one, the ones before it are converted\./)
  assert.equal(headings(html)[0], 'Inflation')
  assert.match(textOf(chapter((await country('hungary')).html, 'stock-market')), /with dividends Qa Paid/)
  const fund = chapter((await country('egypt')).html, 'stock-market')
  assert.match(fund, /href="\/stocks\/QAEF"/)
  assert.match(textOf(fund), /with dividends Fund Qa Egypt Shares Fund \$[\d.,]+, Dec 24, 2026 The price of a fund in US dollars, not the country’s own index\./)
  // One that has no page of its own is said, and is no link.
  const plain = readMarket('egypt'), unlisted = chapter((await country('egypt', '', { market: ready({ ...plain, follows: { ...plain.follows, href: null } }) })).html, 'stock-market')
  assert.match(textOf(unlisted), /Fund Qa Egypt Shares Fund \$/)
  assert.doesNotMatch(unlisted, /href="\/stocks/)
  const unknown = await country('egypt', '', { market: ready({ ...plain, missing: 'currency_unknown', value: null, change: null, view: null }) })
  assert.match(chapter(unknown.html, 'stock-market'), /data-reason="Currency unknown"/)
  const wrong = await country('egypt', '', { market: ready({ ...plain, missing: 'price_wrong', follows: null, value: null, change: null, view: null }) })
  assert.match(chapter(wrong.html, 'stock-market'), /data-reason="Price being corrected"/)
  assert.match(chapter((await country('egypt', '', { market: ready({ ...plain, missing: 'no_figures', value: null, change: null, view: null }) })).html, 'stock-market'), /data-reason="No market figures"/)
})

test('a market that comes after the page keeps the place of its money in the band, and one that failed leaves the address as it is', async () => {
  const slow = (slug) => country(slug, '', { market: Object.assign(Promise.resolve(ready(readMarket(slug)).settled), { settled: ready(readMarket(slug)).settled, late: true }) })
  const { content } = await slow('qa-north'), names = (choices) => [...choices.overview].map(({ param }) => param)
  assert.deepEqual([names(content.choices), names(content.awaited), names(await content.later)], [['figure'], ['currency'], ['figure', 'currency']])
  const Frame = load('components/instruments/OfferedChoices.tsx'), band = (given) => renderToString(React.createElement(Frame.default, { ...given, tabs: [{ key: 'overview', path: '' }], basePath: '/countries' }, React.createElement(Frame.BandChoices)))
  assert.match(band(content), /data-view-place="currency" aria-hidden="true"/)
  const whole = band((await country('qa-north')).content)
  assert.ok(!whole.includes('data-view-place') && /Currency: EUR/.test(whole))
  // React may send what is inside a boundary after the page: its capsules would then move it.
  for (const one of [whole, band(content)]) assert.ok(!one.includes('<!--$'), one.slice(0, 200))
  assert.ok(!band((await country('qa-isle')).content).includes('data-view-place'))
  assert.deepEqual(names((await country('qa-north', '', { market: FAILED })).content.awaited), ['currency'])
  assert.ok(!band({ choices: { companies: [] }, awaited: content.awaited }).includes('data-view-place="figure"'))
  // With nothing to choose there is no box either: at some widths it would take a line of its own.
  const one = (options, more = {}) => ({ choices: { overview: [{ param: 'figure', label: 'Figure', options, ...more }] } }), alone = [{ value: '', label: 'Inflation' }]
  for (const given of [{ choices: {} }, one([]), one(alone), one(alone, { days: true })]) assert.equal(band(given), '')
  assert.match(band(one([...alone, { value: 'jobs', label: 'Unemployment' }])), /^<div class="[^"]*InstrumentBand\.control[^"]*" data-view-controls="1"/)
})

test('without an index, without a rate and failed are said apart, and a backend without markets has its places', async () => {
  const isle = await country('qa-isle')
  assert.match(isle.html, /data-reason="No index"/)
  assert.ok(!headings(isle.html).includes('Related countries'))
  assert.deepEqual([...isle.content.choices.overview].map(({ param }) => param), ['figure'], 'no market, no money to choose')
  const none = chapter((await country('vietnam', 'currency=USD&figure=growth')).html, 'stock-market')
  assert.match(textOf(none), /No rate in US dollars .*See own currency/)
  assert.ok(none.includes('href="/countries/vietnam?figure=growth"'))
  assert.match(textOf((await country('qa-north', '', { market: FAILED, related: FAILED })).html), /Stock market didn’t load.*Related countries didn’t load/)
  const before = await country('qa-north', '', { market: ready(null), related: ready(null) })
  assert.ok(waiting(before.html).includes('Key readings') && headings(before.html).includes('Related countries'))
  assert.match(textOf(chapter(before.html, 'stock-market')), /Stock market .*Being built/)
  assert.deepEqual([...before.content.choices.overview].map(({ param }) => param), ['figure'])
})

test('a country that only its market has figures of opens on it, and says after it that its economy has none', async () => {
  const { html, content } = await country('nigeria')
  assert.deepEqual(headings(html).slice(0, 2), ['Stock market', 'Economy'])
  assert.match(textOf(html), /No figures for Qa Nigeria/)
  // Its output by sector is not on its way.
  assert.ok(!headings(html).includes('Output by sector') && !headings(html).includes('Market and economy') && headings(html).includes('Connected to'))
  assert.deepEqual([content.mark, content.identity.line], [undefined, 'Qa Prices, without dividends'])
  assert.equal(content.identity.value.value, 10408.7)
  // Its band is in the money of the address, as the chart is.
  assert.equal(content.identity.follows.own, 'EUR')
  const inDollars = content.says({ currency: 'USD' }), { data } = await inDollars.study
  assert.equal(inDollars.option, 'USD')
  assert.equal(data.change.basis, 'without dividends, in US dollars')
  assert.notEqual(data.change.value, content.identity.change.value)
})

test('the map says which markets count dividends, and why one has no colour', async () => {
  const html = await all(), text = textOf(html)
  assert.match(html, /aria-label="Qa Hungary: Output [^"]*, Change in 1 year [+−-]?[\d.]+%, Qa Paid, with dividends/)
  assert.match(html, /aria-label="Qa Vietnam: [^"]*Change in 1 year no exchange rate/)
  assert.match(html, /aria-label="Qa Iceland: [^"]*to Dec 21, 2026"/)
  assert.equal(html.match(/<g [^>]*data-marked="true"/g).length, 2)
  assert.match(text, /Above 30% No exchange rate With dividends/)
  assert.match(text, /Change in 1 year, in US dollars\./)
  assert.match(text, /Not on the map: Qa North/)
  assert.ok(!html.includes('aria-label="Year"'), 'one day has no slider')
})

test('the page is drawn when it is known whether there are markets at all', async () => {
  let settle, done = false
  const page = all('', { world: () => new Promise((resolve) => { settle = resolve }) }).then(() => { done = true }, () => { done = true })
  await new Promise((resolve) => { setTimeout(resolve, 50) })
  assert.equal(done, false)
  settle({ state: 'ready', data: null })
  await page
})

test('without markets the map is announced at once, with nothing to swap, and no money to choose', async () => {
  const html = await all('', { world: () => ready(null) }, renderToString)
  // A block that waits leaves React's mark of a boundary around it: the map's place has none.
  const lead = html.slice(html.indexOf('</header>'), html.indexOf('id="two-measures"'))
  assert.match(textOf(lead), /Being built/)
  assert.ok(!lead.includes('<!--$'), lead.slice(0, 300))
  assert.ok(!html.includes('aria-label="Currency"'))
})

test('the money a market cannot be read in is said in the band, in the place of its value', async () => {
  const { content } = await country('nigeria')
  answers.market = () => ready(markets.readCountryMarket({ ...sent('country:nigeria/study', 'line=market'), missing: 'no_rate', value: null, change: null, series: [], ranges: [], measures: [], currency: 'USD' }, 'country:nigeria', 'USD'))
  const { data } = await content.says({ currency: 'USD' }).study
  assert.deepEqual([data.value.value, data.value.missing, data.value.dateLabel, data.value.date, data.change], [null, 'No exchange rate', 'Close', '2026-12-24', null])
})

test('the market is a set of columns, those with dividends apart, and those without an index by name', async () => {
  const html = await all('columns=market&currency=EUR'), text = textOf(chapter(html, 'table'))
  assert.deepEqual([...html.matchAll(/<table[^>]*aria-label="(Stock markets[^"]*)"/g)].map((match) => match[1]), ['Stock markets, without dividends', 'Stock markets, with dividends'])
  assert.match(text, /Without dividends .*Qa Vietnam Qa Prices No exchange rate .* With dividends .*No market figures .*Qa Isle/)
  assert.match(text, /Qa Iceland Qa Small to Dec 21, 2026/)
  assert.match(text, /Qa Egypt Fund Qa Egypt Shares Fund, with dividends/)
  assert.match(text, /Changes in euros, to Dec 24, 2026\./)
  assert.doesNotMatch(html, /since \w{3} \d/)
  const since = sent(`${WORLD}&currency=USD`)
  since.rows.find((row) => row.instrument === 'country:egypt' && row.figure === 'change_1y').newest.from = '2025-12-11'
  const said = await all('columns=market', { world: (money) => ready(markets.readCountriesMarket(since, money, instrumentCountriesRows())) })
  assert.equal(textOf(chapter(said, 'table')).match(/since Dec 11, 2025/g).length, 1)
  assert.match(said, /aria-label="Qa Egypt: [^"]*, Change since Dec 11, 2025 [^"]*"/)
  // The backend of today: the columns are still a press away from the others.
  const before = await all('columns=market', { world: ready(null) })
  assert.match(before, /role="radio"[^>]*>(?:<[^>]+>)*Economy/)
  assert.deepEqual(waiting(before), ['Countries by market', '-'])
  const none = markets.readCountriesMarket({ ...sent(`${WORLD}&currency=USD`), missing: 'no_rate', rows: [] }, 'KRW', instrumentCountriesRows())
  assert.match(textOf(await all('columns=market&currency=KRW', { world: ready(none) })), /No rate in .*won.* See in dollars/)
})

test('related countries stand on the same wheel as currencies, and no heading is long or a question', async () => {
  const { html } = await country('qa-north'), text = textOf(chapter(html, 'related'))
  assert.match(text, /Related countries .*Qa Iceland/)
  assert.match(text, /without dividends, each in its own currency/)
  assert.ok(headings(html).every((title) => !title.includes('?') && (title.split(' ').length <= 4 || title === 'Falls of 20% or more')))
})

/* ---------- Events ---------- */

const between = (text, from, to) => text.slice(text.indexOf(from), text.indexOf(to, text.indexOf(from) + from.length))
test('a country has its newest events on its first tab and all of them on its calendar', async () => {
  const { html } = await country('qa-north'), recent = textOf(between(html, 'Recent changes</caption>', '</table>'))
  assert.match(recent, /Dec 18, 2026 .*Not published .*Dec 17, 2026 .*Dec 10, 2026 .*Dec 4, 2026/)
  assert.doesNotMatch(recent, /2027/)
  const calendar = (await country('qa-north', '', {}, 'calendar')).html, coming = textOf(between(calendar, 'aria-label="Coming events"', '</section>')), past = textOf(between(calendar, 'aria-label="Past events"', '</section>'))
  assert.match(coming, /Jan 8, 2027 08:30, New York time Qa Land unemployment/)
  assert.doesNotMatch(coming, /2026 08:30|Raised|Cut/)
  assert.match(past, /Dec 18, 2026 .*Dec 17, 2026/)
  assert.equal(textOf(calendar).split('not when it was decided').length, 2)
  assert.ok(calendar.includes('href="/economy/qa-year"') && calendar.includes('href="/central-banks/qa-reserve/rate-changes"'))
})

test('the calendar has the largest days of the market, asks nothing more for them, and keeps them without events', async () => {
  const asked = [], { html } = await country('qa-north', '', { market: (_, money) => { asked.push(money); return ready(readMarket('qa-north')) } }, 'calendar'), days = textOf(html.slice(html.indexOf('data-research-chapter="days"')))
  assert.deepEqual([...new Set(asked)], [null], 'the market in its own money is asked for on every tab')
  assert.match(days, /Largest daily moves .*Qa Prices Closes since Jan 2, 1990, without dividends, in euros/)
  assert.match(days, /Largest falls Mar 13 – 16, 2020 Qa Reserve rate to 0\.125% in force −8\.9% Nov 11 – 14, 2022 −2\.3% .*Largest rises Mar 17, 2020 \+\d/)
  assert.match(days, /“In force” is the first day of a rate, which can be days after its decision\./)
  assert.match(days, /what came out: reports since Oct 14, 2026 and rate changes since Jan 2, 1990\./)
  assert.ok(!waiting(html).includes('Largest daily moves'))
  const failed = textOf((await country('qa-north', '', { events: FAILED }, 'calendar')).html)
  assert.match(failed, /Largest falls Mar 13 – 16, 2020 −8\.9%/)
  assert.doesNotMatch(failed, /what came out/)
  assert.match(textOf((await country('hungary', '', {}, 'calendar')).html), /Largest daily moves .*best and worst days/, 'an older backend')
  assert.match(textOf((await country('qa-isle', '', {}, 'calendar')).html), /Largest daily moves .*No index/)
})

test('the calendar says how far the market moves on rate decisions, or keeps their place', async () => {
  const moves = (html) => textOf(/data-research-chapter="moves"[^]*?(?=data-research-chapter=|$)/.exec(html)[0]), { html } = await country('qa-north', '', {}, 'calendar')
  assert.match(moves(html), /Moves on rate decisions .*Qa Prices Since Jan 27, 2021, without dividends, in euros Usual move in a day .*Decision days 48 days .*0\.94% .*Other days 1,494 days .*1\.01% .*Largest on decision days May 29, 2024 .*\+1\.42% Dec 29, 2021 .*−1\.38%/)
  assert.match(textOf(html), /Moves on rate decisions and Largest daily moves · Source: Yahoo Finance · our calculation Rate decision dates · Source: Qa Reserve, calendar of its meetings\./)
  assert.ok(!waiting(html).includes('Moves on rate decisions'))
  assert.match(moves((await country('iceland', '', {}, 'calendar')).html), /Left out for a missing price or a long closure: 1 decision day and 12 other changes\./)
  for (const slug of ['hungary', 'qa-isle', 'qa-harbor']) assert.match(moves((await country(slug, '', {}, 'calendar')).html), /Being built/, slug)
  assert.match(moves((await country('qa-north', '', { market: FAILED }, 'calendar')).html), /didn’t load/)
  // The events of the calendar are another answer.
  assert.match(moves((await country('qa-north', '', { events: FAILED }, 'calendar')).html), /Decision days 48 days/)
})

/** Where each mark of the line stands, from the top, by the day in its title; and the pieces of the line. */
const lineOfDays = (slug, change = () => {}) => {
  const body = sent(`country:${slug}/study?line=market`)
  change(body)
  const { data: days } = countriesLib.marketDays(markets.readCountryMarket(body, `country:${slug}`, null), null), html = renderToStaticMarkup(React.createElement(load('components/instruments/country/BiggestDaysChart.tsx').default, { days, unit: days.unit }))
  const line = [...html.matchAll(/<path d="([^"]*)" class="MarkedLine\.line"/g)].map((match) => [...match[1].matchAll(/[ML](-?[\d.]+)[ ,](-?[\d.]+)/g)].map(([, x, y]) => [Number(x), Number(y)]))
  const marks = [...html.matchAll(/<g class="MarkedLine\.mark" data-tone="(\w+)"[^>]*><path d="([^"]*)" transform="translate\(([\d.-]+) ([\d.-]+)\)"/g)].map(([, tone, shape, x, y]) => ({ tone, shape, x: Number(x), y: Number(y) }))
  return { days, html, line, marks }
}
/** How high and how low the line is at a place, where several of its days can stand in one column. */
const reachAt = (line, x) => { const from = line.findLastIndex((point) => point[0] < x - 1), to = line.findIndex((point) => point[0] > x + 1), near = line.slice(Math.max(0, from), to < 0 ? undefined : to + 1).map(([, y]) => y); return [Math.min(...near) - 1, Math.max(...near) + 1] }

test('since 1928 each of the largest days stands on the line, also on a backend that does not keep the day in it', () => {
  const whole = lineOfDays('qa-century')
  assert.deepEqual([whole.marks.length, whole.line.length, whole.days.points.length < 700], [20, 1, true])
  const named = ({ largestDays }) => new Set([...largestDays.best, ...largestDays.worst].flatMap(({ from, to }) => [from, to]))
  // One point in eight months, as of a line that is thinned further: more than 100 days between two.
  const thin = lineOfDays('qa-century', (body) => { const gone = named(body), points = body.series[0].points; body.series[0].points = points.filter(({ date }, index) => index === points.length - 1 || (index % 4 === 0 && !gone.has(date))) })
  const steps = thin.days.points.map(({ date }, index, all) => (index ? (Date.parse(date) - Date.parse(all[index - 1].date)) / 86_400_000 : 0))
  assert.ok(Math.max(...steps) > 200)
  for (const { marks, line } of [whole, thin]) {
    assert.equal(marks.length, 20)
    for (const { x, y } of marks) { const [top, foot] = reachAt(line[0], x); assert.ok(y >= top && y <= foot, `${x} ${y} is not in ${top} to ${foot}`) }
  }
  // 19 October 1987 is no bottom of the page: decades of growth are under it.
  const index = [...whole.days.up, ...whole.days.down].findIndex(({ date }) => date === '1987-10-19')
  assert.ok(whole.marks[index].y < 200, String(whole.marks[index].y))
})

test('a day that the line does not reach has no mark, and stays in the list', () => {
  const { marks, html, days } = lineOfDays('qa-century', (body) => { body.series[0].points = body.series[0].points.filter(({ date }) => date >= '1950') }), all = [...days.up, ...days.down]
  assert.deepEqual([all.length, marks.length], [20, all.filter(({ date }) => date >= '1950').length])
  assert.ok(marks.length < 20)
  assert.match(textOf(html), /Oct 29, 1929 −/)
})

test('a rise and a fall differ by their shape, on the line and over the lists', () => {
  const { marks, html } = lineOfDays('qa-century'), shapes = (tone) => new Set(marks.filter((mark) => mark.tone === tone).map(({ shape }) => shape))
  assert.deepEqual([shapes('up').size, shapes('down').size, [...shapes('up')][0] === [...shapes('down')][0]], [1, 1, false])
  for (const [title, tone] of [['Largest falls', 'down'], ['Largest rises', 'up']]) assert.match(html, new RegExp(`<h3><svg[^>]*data-tone="${tone}"[^>]*><path d="${[...shapes(tone)][0]}"></path></svg>${title}</h3>`))
})

test('the line of a market is broken over its holes, and what is left out is said', async () => {
  assert.equal(lineOfDays('qa-harbor').line.length, 3)
  const days = textOf((await country('qa-harbor', '', {}, 'calendar')).html)
  assert.match(days, /No prices between Dec 18, 2014 and May 13, 2015, nor between Jun 26, 2015 and Aug 3, 2015: the changes over them are left out\./)
  assert.doesNotMatch(days, /Dec 18, 2014 – May 13, 2015 [^aA]/)
})

test('a line of more than five years is drawn by equal percent changes, and a shorter one by equal amounts', () => {
  const doubling = (years) => {
    const points = Array.from({ length: years * 12 + 1 }, (_, index) => ({ date: new Date(Date.UTC(2026 - years, index, 15)).toISOString().slice(0, 10), value: 100 * 2 ** (index / (years * 6)) }))
    const { line: [line] } = lineOfDays('qa-century', (body) => { body.series[0].points = points; body.value = { ...body.value, date: points.at(-1).date, value: points.at(-1).value }; body.largestDays = { since: points[0].date, holes: [], best: [{ from: points[1].date, to: points[2].date, value: 1 }], worst: [] } })
    const at = (share) => line[Math.round((line.length - 1) * share)][1]
    return (at(0) - at(0.5)) / (at(0.5) - at(1))
  }
  assert.ok(Math.abs(doubling(6) - 1) < 0.05, String(doubling(6)))
  assert.ok(Math.abs(doubling(4) - 0.5) < 0.05, String(doubling(4)))
})

test('days that are not what the contract says did not load', async () => {
  const keep = console.error
  console.error = () => {}
  try { assert.match(textOf((await country('qa-bent', '', {}, 'calendar')).html), /Largest daily moves didn.t load/) } finally { console.error = keep }
})

test('a report of the money union is never said as the country’s own', async () => {
  const text = textOf((await country('qa-south', '', {}, 'calendar')).html)
  assert.match(text, /Jan 8, 2027 11:00, Luxembourg time Qa Union unemployment/)
  assert.doesNotMatch(text, /Qa South unemployment/)
})

test('a country that nothing is tied to has no place for changes, and its calendar says so in one line', async () => {
  const isle = await country('qa-isle')
  assert.ok(!headings(isle.html).includes('Recent changes') && headings((await country('qa-north')).html).includes('Recent changes'))
  assert.match(textOf((await country('qa-isle', '', {}, 'calendar')).html), /No scheduled reports or rate changes for Qa Isle\./)
})

test('a tab that lists no events does not ask for them, and a past day is asked for as it is', async () => {
  const seenOn = async (tab, at = '') => { const asked = [], { html } = await country('qa-north', at, { events: (...one) => { asked.push(one[1]); return events(...one) } }, tab); return { asked, html } }
  assert.deepEqual((await seenOn('companies')).asked, [])
  for (const tab of ['overview', 'calendar']) {
    assert.ok((await seenOn(tab)).asked.every((on) => on === null))
    const { asked, html } = await seenOn(tab, 'known=2026-12-20')
    assert.ok(asked.includes('2026-12-20'), tab)
    assert.match(textOf(html), /As of Dec 20, 2026/)
  }
})

test('a list that fails, or that nobody has yet, leaves the rest of the page as it is', async () => {
  const failed = await country('qa-north', '', { events: FAILED }), before = await country('qa-north', '', { events: ready(null) })
  assert.match(textOf(failed.html), /Recent changes didn’t load/)
  assert.deepEqual(headings(failed.html), headings(before.html))
  assert.equal(waiting(before.html).length, waiting(failed.html).length + 1)
  assert.deepEqual(waiting((await country('hungary', '', {}, 'calendar')).html)[0], 'Events', 'a bank nobody has read yet')
  assert.deepEqual(waiting((await country('qa-north', '', { events: ready(null) }, 'calendar')).html)[0], 'Events')
})

test('a list that is in hand is in the page from the start, and only one on its way has a room kept for it', async () => {
  const drawnBy = async (late) => {
    const own = (...one) => Object.assign(events(...one), late ? { late: true } : {})
    return (await country('qa-north', '', { events: own }, 'calendar')).html
  }
  assert.deepEqual([(await drawnBy(false)).includes('data-kept'), (await drawnBy(true)).includes('data-kept')], [false, true])
  // React sends a large part that may wait after the page, behind its loading state: one in hand is no such part.
  for (const late of [false, true]) {
    const { content } = await country('qa-north', '', { events: (...one) => Object.assign(events(...one), late ? { late: true } : {}) })
    assert.equal(/<!--\$--><div class="EventList\.room"/.test(renderToString(await content.tabs.calendar({}))), late)
  }
})

test('an answer in hand is in the page as it is, and a limit in hand still waits for what the first block says', () => {
  const Answered = load('components/instruments/Answered.tsx').default, first = new Promise(() => {})
  const drawn = (answer) => renderToString(React.createElement(Answered, { answer, first, name: 'Qa', ticker: 'QA', page: '/qa', around: (inside) => React.createElement('section', null, inside) }, () => React.createElement('b', null, 'whole')))
  assert.equal(drawn({ state: 'ready', data: 1 }), '<b>whole</b>')
  // Its loading state stands meanwhile, in what stands around the block, and the rest of the page is not held back.
  const limit = drawn({ state: 'limit', wait: 'in about 4 minutes', signedIn: false })
  assert.match(limit, /^<!--\$[?!]-->[^]*<section>[^]*aria-busy="true"/)
  assert.doesNotMatch(limit, /4 minutes/)
})

test('a list with nothing but what is to come has no column for figures', async () => {
  const { html } = await country('qa-north', '', {}, 'calendar')
  assert.doesNotMatch(between(html, 'Coming events</caption>', '</table>'), /Figure/)
  assert.match(between(html, 'Past events</caption>', '</table>'), /Figure/)
})

test('foreign companies have their place on the tab, by their share, and wait where there are too few', async () => {
  const { html } = await country('qa-north', '', {}, 'companies'), text = textOf(html), waits = waiting(html)
  assert.deepEqual(headings(html), ['Market by company', 'Sales by region', 'Concentration', 'Ownership', 'All companies', 'Foreign companies'])
  assert.match(text, /Share of sales each company counts in the country/)
  assert.match(text, /Qa Phones Inc\. ?Includes Qa Harbour and Qa Strait.*15\.5%.*\$64\.38B/)
  const few = await country('qa-isle', '', { foreign: ready(null), firms: () => firms('country:qa-north') }, 'companies')
  assert.equal(waiting(few.html).length, waits.length + 1)
  assert.match(textOf(few.html), /Companies based elsewhere, by the share of their sales that each counts in this country\./)
  // Late or not, only figures take more than the place of today.
  const late = (answer) => country('qa-north', '', { foreign: (...one) => Object.assign(typeof answer === 'function' ? answer(...one) : Promise.resolve(answer), { settled: (typeof answer === 'function' ? answer(...one) : answer).settled, late: true }) }, 'companies')
  assert.equal(waiting((await late(foreign)).html).length, waits.length)
  assert.equal(waiting((await late(ready(null))).html).length, waits.length + 1)
  assert.match(textOf((await country('qa-north', '', { foreign: FAILED }, 'companies')).html), /Foreign companies didn’t load/)
})

test('a past day has the foreign companies of then, and says the day', async () => {
  const { html } = await country('qa-north', 'known=2015-06-30', {}, 'companies'), text = textOf(html)
  assert.match(text, /as of Jun 30, 2015/)
  assert.match(text, /Year to Dec 2014/)
  assert.match(textOf((await country('qa-north', 'known=2010-06-30', {}, 'companies')).html), /No foreign company had named the country in its sales by then\./)
})

/* ---------- Who holds the shares ---------- */

const chapterOf = (html, id) => { const at = html.indexOf(`data-research-chapter="${id}"`), next = html.indexOf('data-research-chapter="', at + 30); return html.slice(at, next < 0 ? undefined : next).replace(/<p class="SourceLines[^]*/, '') }
const ofOwners = async (slug, more = {}) => { const { html } = await country('qa-north', '', { owners: ownersOf(slug), ...more }, 'companies'); return { html, block: chapterOf(html, 'owners') } }

test('ownership has the newest year as a list and every year as one column, and the year counted in another way stands apart', async () => {
  const { block, html } = await ofOwners('qa-holders'), text = textOf(block)
  assert.match(text, /€2\.88T of listed shares at the end of 2025, provisional/)
  assert.match(text, /Holders abroad €1\.53T · \+\d+\.\d pts, 1995 to 2024 53\.2%/)
  assert.doesNotMatch(text, /No change|Changes are/)
  assert.match(text, /2025 is provisional and counted in another way\. Only listed companies count, and each share is with its direct holder\./)
  assert.doesNotMatch(text, /recounted|in millions|Not disclosed|\?/)
  assert.equal([...block.matchAll(/data-apart=""/g)].length, 1)
  assert.equal([...block.matchAll(/<li /g)].length, 5)
  assert.match(block, /aria-valuetext="2025, provisional, counted in another way: Holders abroad 53\.2%, Other companies 22\.4%, Banks, insurers and funds 13\.2%, Families and non-profits 6\.5%, The state 4\.8%"/)
  // The list names the parts, so the chart has no second key of them.
  assert.equal(text.split('Banks, insurers and funds').length, 2)
  assert.match(textOf(html), /Source: Qa Statistics, balance sheets · our calculation: Shares of each holder/)
})

test('the list of the holders is the key of the chart: each has one shade in both', async () => {
  for (const slug of ['qa-holders', 'qa-recount', 'qa-shares']) {
    const { block } = await ofOwners(slug), [list, chart] = [block.slice(block.indexOf('<ol'), block.indexOf('</ol>')), block.slice(block.indexOf('role="slider"'))]
    const rows = list.split('<li ').slice(1).map((row) => [textOf(`<li ${row}`).trim().split(' €')[0], row.match(/data-shade="(\w+)"/)[1]])
    // The parts of the newest year, in the order that the chart draws and names them.
    const names = block.match(/aria-valuetext="[^":]*: ([^"]*)"/)[1].split(/ [\d.]+%(?:, )?/).slice(0, -1), marks = [...chart.matchAll(/data-shade="(\w+)"/g)].map(([, shade]) => shade).slice(-names.length)
    assert.deepEqual(names.map((name, at) => [name, marks[at]]), rows, slug)
    assert.equal(new Set(marks).size, names.length)
  }
})

test('a country with one year has its holders and says why there is no change yet', async () => {
  const text = textOf((await ofOwners('qa-sole')).block)
  assert.match(text, /€8\.01B of listed shares at the end of 2025/)
  assert.match(text, /Holders abroad €4\.71B 58\.8%/)
  assert.match(text, /No change yet: 2025 is the only year with figures\./)
  assert.doesNotMatch(text, /Not reported|pts/)
})

test('a year without figures has no column, and nothing is said of one that is not there', async () => {
  const { block } = await ofOwners('qa-shares'), text = textOf(block)
  assert.equal([...block.matchAll(/<rect[^>]*data-shade|<path[^>]*data-shade/g)].length, 40)
  assert.match(text, /Pension funds/)
  assert.match(text, /The figures of 2026 are not complete yet\./)
  assert.doesNotMatch(text, /, provisional/)
  assert.doesNotMatch(block, /data-apart/)
})

test('without owners the block says what it will show, in time or late, and the other blocks are as they were', async () => {
  const says = /Who holds the shares of the listed companies/, waits = async (owners) => { const { html } = await country('qa-north', '', { owners }, 'companies'); return { html, block: chapterOf(html, 'owners') } }
  const none = await waits(ready(null)), late = await waits(Object.assign(Promise.resolve(), { settled: { state: 'ready', data: null }, late: true })), has = await ofOwners('qa-holders')
  assert.match(textOf(none.block), says)
  assert.match(textOf(late.block), says)
  assert.equal(waiting(none.html).length, waiting(has.html).length + 1)
  assert.doesNotMatch(textOf(none.html), /Qa Statistics/)
  for (const id of ['concentration', 'list', 'outside']) assert.equal(chapterOf(none.html, id).replace(/_R_\w+/g, ''), chapterOf(has.html, id).replace(/_R_\w+/g, ''), id)
})

test('late, ownership keeps its room, unseen and unread, and has its figures', async () => {
  const { block } = await ofOwners('qa-holders', { owners: Object.assign(Promise.resolve(), { settled: ownersOf('qa-holders').settled, late: true }) })
  assert.match(block, /InPlaceOf\.place" aria-hidden="true"/)
  assert.match(textOf(block), /Holders abroad €1\.53T/)
})

test('a past day asks for the owners of that day', async () => {
  const asked = []
  await country('qa-north', 'known=2015-06-30', { owners: (...one) => { asked.push(one); return ready(null) } }, 'companies')
  assert.deepEqual(asked, [['country:qa-north', '2015-06-30']])
})

/* ---------- The companies ---------- */

const FIRMS = ['Market map', 'Market by company', 'Concentration', 'All companies']
const firmsLate = (id) => { const came = firms(id); return Object.assign(Promise.resolve(came.settled), { settled: came.settled, late: true }) }

test('the market of a country is a land by industry and says of how many companies it is', async () => {
  const { html } = await country('qa-north'), map = chapter(html, 'market-map'), text = textOf(map)
  assert.match(text, /Market map \$1\.84T 240 companies, 11 industries In US dollars, 9 in 10 values from Dec 23, 2026 or later\. 20 more have no market value\./)
  assert.match(map, /href="\/stocks\/QN001"/)
  assert.match(text, /Industries Market value Technology 26\.1%/)
  // What is left of each industry is one more plot, and nothing has a hue without a return.
  assert.match(map, /data-others=""/)
  assert.match(text, /22\.4% of the market, \$412B −32\.5% in 12 months/)
  const plain = chapter((await country('qa-century')).html, 'market-map')
  assert.ok(map.includes('--h:'))
  // Those of no industry have none.
  assert.match(map, /style="--h:58"[^>]*><\/i><span>Technology/)
  assert.match(map, /style="--zone:var\(--text-small\)"[^>]*><\/i><span>No sector/)
  assert.ok(!plain.includes('--h:') && plain.includes('--zone:var(--text-small)') && !plain.includes('in 12 months'))
  // In the money of the page, which it names.
  assert.match(textOf(chapter((await country('qa-north', 'currency=EUR')).html, 'market-map')), /€1\.66T 240 companies, 11 industries In euros, 9 in 10 values from Dec 23, 2026 or later\./)
  assert.ok(!waiting(html).includes('Industries'))
})

test('the readings of the market stand under those of its chart, or are the card where there is no chart', async () => {
  const market = chapter((await country('qa-north')).html, 'stock-market'), text = textOf(market)
  assert.equal(market.match(/Key readings<\/h3>/g).length, 1)
  assert.match(text, /Below high.*P\/E 17\.6 230 companies, 30 without the figure Dividend yield 2\.4% 230 companies, 30 without the figure Policy rate [\d.]+% .*Inflation [\d.]+% Nov 2026|Below high.*P\/E 17\.6 230 companies, 30 without the figure Dividend yield 2\.4% 230 companies, 30 without the figure Inflation [\d.]+% Nov 2026 Policy rate/)
  assert.doesNotMatch(text.slice(text.indexOf('P/E')), /usual/i)
  const alone = textOf(chapter((await country('qa-isle', '', { firms: () => firms('country:qa-north') })).html, 'stock-market'))
  assert.match(alone, /No index.*Key readings P\/E 17\.6/)
  assert.match(textOf(chapter((await country('qa-century')).html, 'stock-market')), /P\/E P\/E: Loss 7 companies Dividend yield 0\.0%/)
  // The rest of a row is the list's, and is not sent for the overview.
  assert.deepEqual(Object.keys(wordsOf.overviewOf(firms('country:qa-north').settled.data).list.rows[0]).sort(), ['change', 'href', 'key', 'name', 'sector', 'value', 'without'])
  // Profits that nearly cancel the losses give a very large one, written as in the lists of companies.
  const { settled } = firms('country:qa-north'), large = ready({ ...settled.data, priceToProfit: { ...settled.data.priceToProfit, value: 977.4312, losses: 98 } })
  assert.match(textOf(chapter((await country('qa-north', '', { firms: large })).html, 'stock-market')), /P\/E 977 230 companies, 30 without the figure\. 98 lost money, which makes it this high\./)
  // Without a loss there is another cause, which nobody says.
  const unlost = ready({ ...settled.data, priceToProfit: { ...settled.data.priceToProfit, value: 977.4312, losses: 0 } })
  assert.match(textOf(chapter((await country('qa-north', '', { firms: unlost })).html, 'stock-market')), /P\/E 977 230 companies, 30 without the figure Dividend yield/)
})

test('the companies of a country: tiles, how concentrated it is, and the list, each from the one answer', async () => {
  const { html } = await country('qa-north', '', {}, 'companies'), text = textOf(html)
  for (const title of FIRMS) assert.ok(!waiting(html).includes(title), title)
  assert.match(text, /Market by company 9 in 10 values from Dec 23, 2026 or later/)
  assert.match(text, /Area: share of market value\. 240 companies are counted, and 20 have no market value\./)
  assert.match(text, /Concentration Share of market value, 9 in 10 values from Dec 23, 2026 or later Largest company 22\.4% Largest 5 47\.6% Largest 10 59\.0% (?!240)/)
  assert.match(text, /260 companies, in US dollars/)
  assert.match(text, /Of all 260, 20 have no market value\. We do not know where 1,500 other companies on this site are from\./)
  const heads = [...chapter(html, 'list').matchAll(/role="columnheader"[^>]*>(?:<button[^>]*>)?([^<]+)/g)].map((match) => match[1])
  assert.deepEqual(heads, ['Company', 'Sector', 'Market value', '1-year return', 'Dividend yield', 'P/E', 'Results expected'])
  assert.match(html, /data-treemap="return"/)
  // A year that starts early says so under its change, in the row of that company alone.
  const { settled } = firms('country:qa-north'), [first, ...others] = settled.data.list.rows, sooner = ready({ ...settled.data, list: { ...settled.data.list, rows: [{ ...first, late: 'since Nov 3, 2025' }, ...others] } })
  assert.doesNotMatch(textOf(chapter(html, 'list')), /since/)
  assert.deepEqual(textOf(chapter((await country('qa-north', '', { firms: sooner }, 'companies')).html, 'list')).match(/\S+ since [^%]*2025/g), ['−32.5% since Nov 3, 2025'])
  assert.match(text, /in 1 year, with dividends/)
  assert.match(text, /−30% or lower .*\+30% or higher/)
  const rest = [...html.matchAll(/data-step="([^"]*)"[^>]*data-kind="rest"/g)].map((match) => match[1])
  assert.ok(rest.length > 5 && rest.every((step) => step === 'plain'))
  // A rise and a fall have their colours in the list too.
  const list = chapter(html, 'list')
  assert.match(list, /data-tone="down"[^>]*>−32\.5%/)
  assert.match(list, /data-tone="up"[^>]*>\+20\.5%/)
  // An answer without returns and days has neither column, and tiles by their weight alone.
  const before = (await country('qa-century', '', {}, 'companies')).html
  assert.deepEqual([...chapter(before, 'list').matchAll(/role="columnheader"[^>]*>(?:<button[^>]*>)?([^<]+)/g)].map((match) => match[1]), ['Company', 'Sector', 'Market value', 'Dividend yield', 'P/E'])
  assert.match(before, /data-treemap="weight"/)
  assert.match(textOf((await country('qa-north', 'currency=EUR', {}, 'companies')).html), /260 companies, in euros .*€370\.8B/)
  assert.match(html, /<a href="\/stocks\/QN002"[^>]*>Qa Meridian Minerals<\/a>/)
  assert.match(chapter(html, 'list'), /data-reason="Loss"/)
  assert.match(text, /No dividend in the last year/)
  assert.doesNotMatch(chapter(html, 'list'), /href="\/pricing"/)
  assert.match(text, /Source: company filings.*Source: Yahoo Finance/)
})

test('returns and days that were not read are said once for a block, or in the place of the one company', async () => {
  const { settled } = firms('country:qa-north'), { list } = settled.data, blind = (row) => ({ ...row, change: null, nextResults: null, without: { ...row.without, change: 'not_read', nextResults: 'not_read' } })
  const given = (rows) => ({ firms: ready({ ...settled.data, list: { ...list, rows } }) })
  const all = (await country('qa-north', '', given(list.rows.map(blind)), 'companies')).html, text = textOf(all)
  assert.match(text, /no market value\. Returns could not be read this time\./)
  assert.match(text, /are from\. Returns and next results could not be read this time\./)
  assert.ok(!all.includes('Could not be read') && !all.includes('1-year return'))
  assert.match(textOf(chapter((await country('qa-north', '', given(list.rows.map(blind)))).html, 'market-map')), /Returns could not be read this time\./)
  const some = [blind(list.rows[0]), ...list.rows.slice(1)], one = chapter((await country('qa-north', '', given(some), 'companies')).html, 'list')
  assert.equal(one.match(/data-reason="Could not be read"/g).length, 2)
  assert.match(one, /data-reason="No day in the calendar"/)
  assert.match(chapter((await country('qa-north', '', given(some))).html, 'market-map'), /12-month return[^]*Could not be read/)
})

test('without an exchange rate the figures say that, never that there are too few companies or no market value', async () => {
  const firmsIn = () => { const { body } = instrumentMarketCompaniesFixture('/v1/instruments/country:qa-north/market-companies', new URLSearchParams({ currency: 'CHF' })); return ready(firmsOf.readCountryCompanies(body, 'country:qa-north', 'CHF')) }
  const tab = (await country('qa-north', '', { firms: firmsIn }, 'companies')).html, overview = (await country('qa-north', '', { firms: firmsIn })).html
  assert.equal(chapter(overview, 'market-map').match(/data-reason="No exchange rate"/g).length, 1)
  for (const html of [tab, overview]) assert.doesNotMatch(html, /Fewer than|Too few/)
  assert.equal(chapter(tab, 'concentration').match(/data-reason="No exchange rate"/g).length, 1)
  const list = textOf(chapter(tab, 'list'))
  assert.match(list, /260 companies, in Swiss francs/)
  assert.match(list, /Of all 260, 20 have no market value and 240 no exchange rate\. We do not know where 1,500 other companies on this site are from\. None of these companies has a return to show\./)
  assert.doesNotMatch(list, /1-year return/)
})

test('a country with three companies has no figure, says why, and keeps its list', async () => {
  const { html } = await country('qa-south', '', {}, 'companies'), text = textOf(html)
  assert.equal(html.match(/data-reason="Fewer than 5 companies"/g).length, 2)
  assert.match(text, /3 companies, in US dollars/)
  assert.match(chapter(html, 'list'), /Qa Southern Ports/)
  const overview = (await country('qa-south')).html
  assert.match(chapter(overview, 'market-map'), /data-reason="Fewer than 5 companies"/)
  assert.equal(chapter(overview, 'stock-market').match(/data-reason="Fewer than 5 companies"/g).length, 2)
})

test('without companies, or a backend that has them, each block waits in its place, and one that did not load says so', async () => {
  for (const slug of ['iceland', 'hungary']) {
    const tab = (await country(slug, '', {}, 'companies')).html, overview = (await country(slug)).html
    assert.ok(waiting(tab).includes('Market by company'), slug)
    for (const id of ['concentration', 'list']) assert.match(chapter(tab, id), /data-being-built="true"/, id)
    assert.match(chapter(overview, 'market-map'), /data-being-built="true"[^]*Industries/)
    assert.match(textOf(chapter(overview, 'stock-market')), /Price against profit, dividends, inflation and the policy rate, each at its latest\./)
  }
  const failed = textOf((await country('qa-north', '', { firms: FAILED }, 'companies')).html)
  for (const title of FIRMS.slice(1)) assert.match(failed, new RegExp(`${title} didn’t load`))
  const limit = textOf((await country('qa-north', '', { firms: LIMIT, foreign: LIMIT }, 'companies')).html)
  assert.equal(limit.split('in about 4 minutes').length, 2, 'the limit is said once')
})

test('a bar is on the largest of the rows, and is there in the order of its figure alone', async () => {
  const bars = (html) => [...chapter(html, 'list').matchAll(/data-bar=""[^>]*><i style="width:([\d.]+)%/g)].map((match) => Number(match[1]))
  const turned = (...asked) => { const came = structuredClone(firms(...asked).settled); came.data.list.rows.reverse(); return settled(came) }
  for (const more of [{}, { firms: turned }]) {
    const drawn = bars((await country('qa-north', '', more, 'companies')).html)
    assert.ok(drawn.length > 50)
    assert.equal(Math.max(...drawn), 100)
  }
})

test('only an answer that comes late is given a room, and keeps it', async () => {
  const kept = (html) => html.match(/CountryCompanies\.room [^"]*" data-kept="true"/g)?.length ?? 0
  for (const [tab, blocks] of [['overview', 2], ['companies', 3]]) {
    assert.equal(kept((await country('qa-north', '', {}, tab)).html), 0, tab)
    for (const slug of ['qa-north', 'iceland']) assert.equal(kept((await country(slug, '', { firms: firmsLate }, tab)).html), blocks, `${slug} ${tab}`)
  }
})

test('no title of the companies is long or a question', async () => {
  for (const tab of ['overview', 'companies']) assert.ok(headings((await country('qa-north', '', {}, tab)).html).every((title) => !title.includes('?') && (title.split(' ').length <= 4 || title === 'Falls of 20% or more')))
})

/** The chapter of where a return came from, or null when the page has none. */
const partsAt = (html) => { const text = textOf(html), at = text.indexOf('Return by source'); return at < 0 ? null : text.slice(at, at + 900) }
test('a country says where a year of its return came from, in the money the reader chose', async () => {
  const own = partsAt((await country('qa-north')).html), other = partsAt((await country('qa-north', 'currency=USD')).html)
  // It opens on the whole history, with the days it counts.
  assert.match(own, /Return a year, with dividends .*\+[\d.]+% Jan 2, 1990 to Dec 24, 2026/)
  assert.doesNotMatch(own, /Exchange rate/)
  assert.match(other, /Return a year, with dividends, in US dollars/)
  assert.match(other, /Exchange rate Euro against the US dollar/)
  for (const text of [own, other]) assert.match(text, /The parts multiply, so they do not add up to the total\./)
  assert.match(partsAt((await country('iceland', 'currency=EUR')).html), /Return a year, without dividends.*Dividends Not counted/)
  const fund = (await country('egypt', 'currency=EUR')).html
  assert.match(partsAt((await country('qa-tardy-fund')).html), /^Return by source Return a year, with dividends, in US dollars .*Exchange rate Inside the price .*, after its cost\. The local currency’s change is included in the price\./)
  assert.match(partsAt(fund), /Price and dividends .*These are the figures of the fund .*, after its cost\. The local currency’s change is included in the price\./)
})

test('a country without parts has no such chapter, and a backend that does not say them leaves its place', async () => {
  for (const [slug, at] of [['iceland', ''], ['egypt', ''], ['vietnam', 'currency=USD'], ['qa-bent', '']]) { const { html } = await country(slug, at); assert.equal(partsAt(html), null, slug); assert.ok(!waiting(html).includes('Return by source')) }
  for (const slug of ['hungary', 'qa-south']) assert.match(partsAt((await country(slug)).html), /How much of the return came from the price, from dividends and from the exchange rate\./, slug)
})

test('parts that come late keep their place, and say why there are none', async () => {
  const late = (slug, at) => country(slug, at, { market: (id, money) => { const came = ready(markets.readCountryMarket(sent(`${id}/study?line=market${money ? `&currency=${money}` : ''}`), id, money)); return Object.assign(Promise.resolve(came.settled), { settled: came.settled, then: came.then, late: true }) } })
  assert.match(partsAt((await late('iceland')).html), /Only one part is known/)
  assert.match(partsAt((await late('qa-north')).html), /The parts multiply/)
})

const TO_COME = ['Monthly payment', 'Share paid with loans', 'Homes sold', 'Homes licensed']
/** The chapters whose block says that it is being built. */
const announced = (html) => html.split('data-research-chapter="').slice(1).filter((part) => part.includes('data-being-built="true"')).map((part) => textOf(/<h2[^>]*>(.*?)<\/h2>/.exec(part)[1]).trim())

test('homes: what the backend answers is drawn with its source under it, and the rest is announced in its place', async () => {
  const { html } = await country('qa-north', '', {}, 'property'), text = textOf(html)
  assert.deepEqual(headings(html), ['House prices', 'Regions', 'Qa Region 1D2', 'Prices and incomes', 'Loan rates', 'Average price', 'Monthly payment', 'Loan types', 'Share paid with loans', 'New home loans', 'Homes sold', 'Homes licensed', 'Offices, shops and industry', 'Public investment', 'Property taxes', 'Other countries', 'Property companies', 'Buying and renting', 'Bought today', 'Bought in each year, sold ten years later', 'Effect of each figure', 'Money not recovered', 'House, flat and room', 'Letting a home', 'Bought to let in each year, sold ten years later', 'First year', 'Return by price change', 'Effect on the return'])
  assert.deepEqual(announced(html), TO_COME)
  assert.match(text, /After inflation \+[\d.]+% +Before inflation \+[\d.]+% +since Q1 1988/)
  assert.match(text, /Largest fall after inflation since 1988: +34% +, Q1 2000 to Q2 2012\. Back at its earlier level in Q3 2018\./)
  assert.match(text, /Source: Qa Settlements, home prices, from national sources · our calculation: changes and largest fall/)
  assert.match(text, /New loans +[\d.]+% .*All loans +[\d.]+% .*New loans, euro area +[\d.]+% .*Oct 2026, change since [A-Z][a-z]{2} \d{4}/)
  assert.match(text, /Variable or fixed up to 1 year +Qa Homes +12\.3% .*Euro area +17\.2% .*Oct 2026, change since [A-Z][a-z]{2} \d{4}/)
  assert.match(text, /Fixed for more than 1 year at first *, *Qa Homes *: +87\.7% +in +Oct 2026 +Share of the amount of new home loans in euros, renegotiated ones included\./)
  assert.match(text, /37% +above its average since 2000, in 2025/)
  assert.match(text, /New and renegotiated loans to buy homes\. +Source: Qa Bank, bank interest rates · our calculation/)
  assert.match(text, /of the 41 countries with that quarter\. Without it: Qa Place Behind and Qa Place Stopped\./)
  assert.match(html, /href="\/countries\/qa-place-1\/property"/)
  assert.match(text, /Prices before inflation, to 2024 +Commercial property +\+34\.1% +Homes +\+89\.0% +since 2009/)
  assert.match(text, /Prices paid per home, average of each month +Existing homes +€508,000 .*Oct 2026 change +[−+][\d,.]+% +since [A-Z][a-z]{2} \d{4}.*Existing homes, no new ones, in the whole country, at the prices paid\./)
  assert.match(text, /Of the country’s output +Qa Homes +[\d.]+% +EU average +[\d.]+% +2025 .*What the state spent on roads/)
  assert.match(chapter(html, 'others'), /role="radiogroup"[^]*House prices[^]*Public investment[^]*Property taxes/)
})

test('homes: a country whose loans come months later says the month of each figure, and the line stops where there is none', async () => {
  const part = chapter((await country('qa-north', '', { types: property('denmark').types }, 'property')).html, 'types'), text = textOf(part)
  assert.match(text, /Qa Behind Homes +[\d.]+% .*Euro area +[\d.]+% .*Jul 2026, change since Jan 2003/)
  // So many stretches are counted in one line, without a box or a name for each, and each figure stands: a month alone is a point.
  assert.match(text, /Qa Behind Homes: 102 of 283 months not published/)
  assert.doesNotMatch(text, /Feb 2024/)
  assert.doesNotMatch(part, /data-series-gap/)
  assert.ok(part.split('data-alone=""').length > 13)
  assert.doesNotMatch(text, /provisional/)
  assert.match(text, /Fixed for more than 1 year at first *, *Qa Behind Homes *: +[\d.]+% +in +Jul 2026/)
  assert.doesNotMatch(text, /Oct 2026/)
})

test('homes: one month alone of the types of loans is said with its month, and the block did load', async () => {
  const part = chapter((await country('qa-north', '', { types: property('qa-homes-one').types }, 'property')).html, 'types'), text = textOf(part)
  assert.match(text, /Variable or fixed up to 1 year *, *Qa One Month Homes *: +12\.3% +in +Oct 2026 +Fixed for more than 1 year at first *, *Qa One Month Homes *: +87\.7% +in +Oct 2026/)
  assert.doesNotMatch(part, /data-series-chart/)
  assert.doesNotMatch(text, /didn’t load|euro area/i)
})

test('homes: what no source here has for the country says so, and is neither announced nor a zero', async () => {
  const { html } = await country('qa-north', '', property('qa-homes-none'), 'property'), text = textOf(html)
  assert.equal(text.split('None of the sources used here has this for the country.').length, 10)
  assert.equal(html.split('data-reason="No figures"').length, 10)
  assert.deepEqual(announced(html), [...TO_COME, 'Buying and renting', 'Letting a home'])
  // It is not among the others, and they are still there.
  assert.match(text, /Qa Place 1 +\+96%/)
  assert.match(text, /with that quarter\. +Qa North is not among them\./)
})

test('homes: a block that did not load says so where it is, and the others stand', async () => {
  const { html } = await country('qa-north', '', { prices: FAILED, compared: FAILED, commercial: FAILED }, 'property'), text = textOf(html)
  assert.match(text, /House prices didn’t load/)
  assert.match(text, /Other countries didn’t load/)
  assert.match(text, /Offices, shops and industry didn’t load/)
  assert.match(text, /37% +above its average/)
  const limit = textOf((await country('qa-north', '', { prices: LIMIT, rates: LIMIT, incomes: LIMIT, loans: LIMIT, types: LIMIT, average: LIMIT, commercial: LIMIT, public_investment: LIMIT, property_taxes: LIMIT, compared: LIMIT, firmsIn: () => LIMIT }, 'property')).html)
  assert.equal(limit.split('in about 4 minutes').length, 2, 'the limit is said once')
})

test('homes: figures counted in another way stay, with since when, and without what cannot be said over it', async () => {
  const anew = property('qa-homes', (body, line) => {
    if (line === 'new_home_loans') { body.measures = []; return }
    body.series[0].breaks = ['2015-01-01']
    if (line === 'price_to_income') { body.measures = []; body.sources[0].figures = ['price_to_income'] }
    if (line === 'house_price_index_real') { body.falls = null; for (const range of body.ranges) if (range.from < '2015') range.changes = [] }
  })
  const { html } = await country('qa-north', '', anew, 'property'), text = textOf(html)
  assert.match(text, /After inflation: counted in another way since Q1 2015, so longer ranges are left out\./)
  assert.match(text, /House prices over income per person, as an index\./)
  assert.match(text, /Counted in another way since 2015\./)
  assert.doesNotMatch(text, /its average since|Average since/)
  assert.match(text, /No recent quarter +The newest quarters are not whole, or are counted in two ways\./)
  assert.doesNotMatch(text, /didn’t load|Try again/)
})

test('no two parts of a page have one id, the unseen place of a late block among them', async () => {
  const late = (came) => Object.assign(Promise.resolve(came.settled), { settled: came.settled, late: true }), all = (given) => Object.fromEntries(Object.entries(given).map(([key, came]) => [key, typeof came === 'function' ? (...asked) => late(came(...asked)) : late(came)]))
  for (const [tab, more] of [['property', {}], ['property', { regions: ready('not-yet'), compared: ready('not-yet'), homes: ready('not-yet') }], ['property', { prices: ready(null) }], ['cost-of-living', {}]]) {
    const { html } = await country('qa-north', '', all({ ...property(), firmsIn, ...more }), tab), ids = [...html.matchAll(/ id="([^"]+)"/g)].map(([, id]) => id)
    assert.match(html, /InPlaceOf\.place" aria-hidden="true"/)
    assert.deepEqual(ids.filter((id, at) => ids.indexOf(id) !== at), [], tab)
  }
})

test('property: what the backend does not know yet is announced in its place, and only the measures it has are offered', async () => {
  const waits = ready('not-yet'), homes = property().compared().settled.data.slice(0, 1)
  const { html } = await country('qa-north', '', { regions: waits, types: waits, average: waits, commercial: waits, public_investment: waits, property_taxes: waits, homes: waits, compared: ready(homes) }, 'property')
  assert.deepEqual(announced(html), ['Regions', 'Average price', 'Monthly payment', 'Loan types', 'Share paid with loans', 'Homes sold', 'Homes licensed', 'Offices, shops and industry', 'Public investment', 'Property taxes', 'Buying and renting', 'Letting a home'])
  assert.match(textOf(chapter(html, 'others')), /Change in 10 years, after inflation/)
  assert.doesNotMatch(chapter(html, 'others'), /radiogroup|Public investment/)
  assert.doesNotMatch(textOf(html), /didn’t load|None of the sources/)
  const none = (await country('qa-north', '', { compared: waits }, 'property')).html
  assert.deepEqual(announced(none), [...TO_COME, 'Other countries'])
})

/* ---------- Buying, renting and letting ---------- */

const homesPage = async (slug, change) => { const { html } = await country('qa-north', '', { homes: homesOf(slug, change) }, 'property'); return { html, buying: textOf(chapter(html, 'buying')), letting: textOf(chapter(html, 'letting')) } }

/** As if the reader had written a rent of 4% of the price a year, which only a browser can. */
const withRent = (body) => { Object.assign(body.buying.find(({ key }) => key === 'rent'), { value: 4, origin: 'assumption', low: 3, high: 5 }); return body }

test('buying and letting: before the reader writes a rent, all is at the one at which both have the same, and the past asks for it', async () => {
  const { html, buying, letting } = await homesPage('qa-homes')
  assert.match(buying, /Both have the same in year 10, at a rent of €788 a month/)
  assert.match(buying, /Rent for the same home Your rent, a month\. Both have the same at €788 a month\. Average rent €1,105 a month per home, homes let this year or last, 2025/)
  assert.match(letting, /First year Bought to let today, at the rent at which both have the same/)
  for (const text of [buying, letting]) assert.match(text, /in each year, sold ten years later Rent for the same home Past rents are worked out from yours\. In money a month\./)
  assert.doesNotMatch(html, /data-chart="past"/)
  assert.match(html, /data-chart="today"/)
})

test('buying and letting: every block is there, with whose figure each value is', async () => {
  const { html, buying, letting } = await homesPage('qa-homes', withRent)
  for (const title of ['Bought today', 'Bought in each year, sold ten years later', 'Effect of each figure', 'Money not recovered', 'House, flat and room']) assert.ok(headings(chapter(html, 'buying')).includes(title), title)
  for (const title of ['Bought to let in each year, sold ten years later', 'First year', 'Return by price change', 'Effect on the return']) assert.ok(headings(chapter(html, 'letting')).includes(title), title)
  assert.match(buying, /The owner has more from year 8/)
  assert.match(buying, /Worst 10 years, 1985–95, prices −1\.6% a year: the renter has €[\d,]+ more\./)
  assert.match(buying, /The ten years overlap: only 4 separate stretches since 1978\./)
  assert.match(buying, /by the rents of people who already rent/)
  const values = [...html.matchAll(/<input[^>]*role="spinbutton"[^>]*>/g)].map(([field]) => ({ label: field.match(/aria-label="([^"]+)"/)[1], published: field.includes('data-published="true"') }))
  assert.deepEqual(values.filter(({ published }) => published).map(({ label }) => label).sort(), ['Home price', 'Loan rate', 'Return on money invested'])
  assert.match(buying, /Home price Qa Offices, average price, Q3 2026/)
  assert.match(buying, /Upkeep Assumption, % of the price a year/)
  assert.match(letting, /Left after the loan −€[\d,]+/)
  assert.doesNotMatch(buying + letting, /NaN|undefined|Infinity|null/)
})

test('buying and letting: years without a loan rate have an empty place, and why is said once', async () => {
  const { html, buying, letting } = await homesPage('qa-homes-anew', withRent), { html: whole } = await homesPage('qa-homes', withRent)
  const chart = (page) => between(page, 'data-chart="past"', 'aria-hidden="true"><span'), places = (page) => [...chart(page).matchAll(/left:([\d.]+)%;width:([\d.]+)%/g)].map(([, left, width]) => [left, width])
  // Every place is where it was and as wide.
  assert.deepEqual(places(html), places(whole))
  assert.ok(places(html).length > 32)
  for (const text of [buying, letting]) assert.equal(text.match(/No loan rate for 2005 and 2007: counted in another way from a month in each\./g)?.length, 1)
  assert.doesNotMatch(whole, /No loan rate for/)
  assert.doesNotMatch(buying + letting, /NaN|undefined|Infinity|null/)
})

test('buying and letting: without rents the past has its place and says why, and the rest is whole', async () => {
  const { html, buying, letting } = await homesPage('qa-homes-asked', withRent)
  for (const text of [buying, letting]) assert.match(text, /in each year, sold ten years later .*No rents for Qa Asked Homes Home prices from 1992/)
  assert.doesNotMatch(html, /data-chart="past"/)
  assert.match(html, /data-chart="today"/)
})

test('buying and letting: without a price or a loan rate all is in percent, bought without a loan, and both can be added', async () => {
  const { html, buying, letting } = await homesPage('qa-homes-few', withRent), added = [...html.matchAll(/aria-label="Add ([^"]+)"/g)].map(([, what]) => what)
  assert.deepEqual(added, ['home price', 'loan rate'])
  assert.match(buying, /bought without a loan, in % of the price paid/)
  assert.match(buying, /Average, €2,140 a square metre, Q3 2026/)
  assert.doesNotMatch(buying.replace('€2,140 a square metre', '') + letting, /€/)
  assert.doesNotMatch(buying + letting, /With the loan|Own money Assumption|Length of the loan|Loan payment|NaN/)
})

const headsOf = (html) => [...html.matchAll(/role="columnheader"[^>]*>(?:<button[^>]*>)?([^<]+)/g)].map((match) => match[1])

test('property companies: how many, their size, return and dividend, a link to each, and one to the full list with the sector chosen', async () => {
  const part = chapter((await country('qa-north', 'currency=EUR&figure=inflation', {}, 'property')).html, 'companies'), text = textOf(part)
  assert.match(text, /Property companies 23 companies, in euros Full company list/)
  assert.deepEqual(headsOf(part), ['Company', 'Market value', '1-year return', 'Dividend yield'])
  assert.match(part, /<a href="\/stocks\/QN004"/)
  assert.match(part, /href="\/countries\/qa-north\/companies\?currency=EUR&amp;figure=inflation&amp;sector=Real\+Estate#list"/)
  assert.match(text, /Owners, developers, agents and property funds, some of which lend\. Home builders and banks are in other sectors\. Returns include dividends\./)
  assert.match(text, /Source: company filings.*Source: Yahoo Finance/)
  // One sector has no choice of it, and nothing is said of what is not a column here.
  assert.doesNotMatch(part, /aria-label="Sector"|Based in the country|calendar|9 in 10/)
  // Without returns there is no column of them, and no word on what they count.
  const sector = (...asked) => { const { settled: came } = firmsIn(...asked); return ready({ ...came.data, list: { ...came.data.list, rows: came.data.list.rows.map((row) => ({ ...row, change: null, without: { ...row.without, change: 'unavailable' } })) } }) }
  const without = chapter((await country('qa-north', '', { firmsIn: sector }, 'property')).html, 'companies')
  assert.deepEqual(headsOf(without), ['Company', 'Market value', 'Dividend yield'])
  assert.doesNotMatch(textOf(without), /Returns include/)
})

test('property companies: a country with none says so, a failure and a past day are said in their place', async () => {
  const of = async (firms, at = '') => textOf(chapter((await country('qa-north', at, { firmsIn: () => firms }, 'property')).html, 'companies'))
  assert.match(await of(ready(null)), /Property companies: Not available Which listed companies are based here is not known\./)
  const none = firmsIn('country:iceland', null, null, 'Real Estate')
  assert.match(await of(none), /Property companies: None listed No listed company based here is known\./)
  assert.match(await of(firmsIn('country:qa-south', null, null, 'Real Estate')), /None listed None of the 3 listed companies based here is known to be in real estate\. 1 has no known sector\./)
  assert.match(await of(FAILED), /Property companies didn’t load/)
  assert.match(await of(settled({ state: 'unkept', day: '2025-01-02' }), 'known=2025-01-02'), /Jan 2, 2025/)
})

test('the Companies tab waits for its answers side by side, whether or not the address has a sector', async () => {
  for (const [at, sectors] of [['', 0], ['sector=Real Estate', 1]]) {
    const asked = [], late = (read) => (...one) => { const came = read(...one); asked.push(one); return Object.assign(settled(came.settled), { late: true }) }
    await new Promise(setImmediate)
    rounds = 0
    await country('qa-north', at, { firms: late(firms), firmsIn: late(firmsIn) }, 'companies')
    assert.equal(asked.length, 1 + sectors)
    assert.equal(rounds, 1, 'one wait before the page is laid out')
  }
})

test('the list of all companies opens on the sector of the address, with the choice on it', async () => {
  const at = async (sector, more, set) => { const { InstrumentTab } = load('components/instruments/InstrumentRoute.tsx'), { content } = await country('qa-north', '', more); return chapter(renderToStaticMarkup(await InstrumentTab({ basePath: '/countries/qa-north', content, tab: 'companies', searchParams: Promise.resolve({ sector, set }) })), 'list') }
  const property = await at('Real Estate')
  assert.match(textOf(property), /23 companies, in US dollars/)
  assert.match(property, /<option value="Real Estate" selected="">/)
  assert.match(textOf(await at('Moon')), /260 companies, in US dollars/)
  assert.match(textOf(await at('none')), /9 companies, in US dollars/)
  assert.match(textOf(await at('')), /260 companies, in US dollars/)
  // Those listed there, with a sector or without.
  const listed = await at('Energy', {}, 'listed'), every = await at(undefined, {}, 'listed')
  for (const html of [listed, every]) assert.match(html, /aria-checked="true"[^>]*>(?:<[^>]*>)*Listed in the country/)
  assert.match(listed, /<option value="Energy" selected="">/)
  assert.match(textOf(every), /330 companies, in US dollars/)
  // The whole list stands when only that of the sector does not come, and says that it is not the one asked for.
  const missed = /The list in the address could not be shown\. These are all the companies based here\./
  for (const answer of [FAILED, LIMIT, ready(null)]) { const text = textOf(await at('Real Estate', { firmsIn: () => answer })); assert.match(text, /260 companies, in US dollars/); assert.match(text, missed) }
  assert.match(textOf(await at('Moon')), missed)
  for (const sector of [undefined, '', 'Real Estate']) assert.doesNotMatch(textOf(await at(sector)), missed)
})

/** The Cost of living tab of Qa North, on the figures of one of the stub's countries. */
async function costs(more = {}, slug = 'qa-homes') {
  const own = property(slug), { COST_MEASURES } = load('lib/instruments/country-figures.ts')
  return (await country('qa-north', '', { ...own, compared: own.compared(COST_MEASURES), ...more }, 'cost-of-living')).html
}

test('cost of living: the price level against the EU, energy beside it, and the other countries', async () => {
  const html = await costs(), text = textOf(html)
  assert.deepEqual(headings(html), ['Price level', 'Electricity', 'Homes', 'Companies', 'Gas for homes', 'Other countries'])
  assert.deepEqual(announced(html), [])
  assert.match(text, /EU average = 100 +All prices +[\d.]+ +Housing, water and energy +[\d.]+ +2025/)
  assert.match(text, /Per kWh, taxes included +Qa Homes +€0\.\d{3} +EU average +€0\.\d{3} +H1 2026/)
  assert.match(text, /Per kWh, without VAT/)
  assert.match(chapter(html, 'others'), /<option value="price_level"[^]*Gas, homes/)
  assert.match(html, /href="\/countries\/qa-place-1\/cost-of-living"/)
})

test('cost of living: each state is said where it is', async () => {
  const waits = ready('not-yet'), missing = ready(null)
  // One block that is missing says so in its place, beside those that are there.
  const some = textOf(await costs({ gas_homes: missing }))
  assert.equal(some.split('None of the sources used here has this for the country.').length, 2)
  assert.deepEqual(announced(await costs({ price_level: waits, electricity_homes: waits, electricity_companies: waits, gas_homes: waits, compared: waits })), ['Price level', 'Electricity', 'Gas for homes', 'Other countries'])
  assert.match(textOf(await costs({ gas_homes: FAILED })), /Gas prices for homes didn’t load/)
  assert.equal(textOf(await costs({ price_level: LIMIT, electricity_homes: LIMIT, electricity_companies: LIMIT, gas_homes: LIMIT, compared: LIMIT })).split('in about 4 minutes').length, 2, 'the limit is said once')
})

test('cost of living: a country that no source covers says it once, and lists the others without a place for it', async () => {
  const none = await costs({}, 'qa-homes-none'), text = textOf(none)
  assert.deepEqual(headings(none), ['Cost of living', 'Other countries'])
  assert.deepEqual(announced(none), ['Cost of living'])
  assert.match(text, /Being built Today the figures cover European countries only\./)
  assert.match(chapter(none, 'others'), /href="\/countries\/qa-place-1\/cost-of-living"/)
  assert.doesNotMatch(text, /None of the sources|is not among them/)
})

/** The chapter of the regions alone, with its rows and the words of the list. */
const regions = async (answer, known = '') => {
  const { html } = await country('qa-north', known, { regions: answer }, 'property'), from = html.indexOf('data-research-chapter="regions"'), part = html.slice(from, html.indexOf('data-research-chapter=', from + 30))
  return { html: part, text: textOf(part), rows: [...part.matchAll(/<button[^>]*class="RankedBars\.row"[^>]*aria-pressed="(\w+)"[^>]*>(.*?)<\/button>/g)].map((match) => ({ chosen: match[1] === 'true', text: textOf(match[2]).trim() })) }
}

test('regions: a choice of measure, the year and the size of region said once, and a list beside the map that marks the first one', async () => {
  const { html, text, rows } = await regions(regionsOf('qa-homes'))
  assert.deepEqual([...html.matchAll(/<option[^>]*>(.*?)<\/option>/g)].map((match) => match[1]), ['Net arrivals', 'Population change', 'Income', 'Unemployment', 'Short lets'])
  assert.equal(text.split('Smaller regions').length - 1, 1)
  assert.equal(text.split('per 1,000 residents').length - 1, 2, 'over the map, and in the head of the line')
  assert.equal(rows.length, 26, 'each region can be chosen, with a figure or without')
  assert.deepEqual(rows.map(({ chosen }) => chosen), rows.map((_, at) => at === 0))
  assert.ok(html.includes(`<h2 class="InstrumentPanel.title">${rows[0].text.match(/^Qa Region \w+/)[0]}</h2>`), 'the line is of the one that is marked')
  assert.match(text, /Outlines, simplified: Direção-Geral do Território , CC BY 4\.0 , Natural Earth/)
})

test('regions: one without a figure of the year is named with its own last year, and never as zero', async () => {
  const { text, rows } = await regions(regionsOf('qa-homes'))
  assert.deepEqual(rows.slice(-3).map((row) => row.text), ['Qa Region 150 Last in 2019', 'Qa Region 200 Last in 2019', 'Qa Region 300 No figures'])
  assert.match(text, /No figure for 2024/)
  const whole = await regions(regionsOf('qa-homes', (body, end) => { if (end === 'places') body.places = body.places.filter(({ value }) => value !== null); return body }))
  assert.doesNotMatch(whole.text, /No figure for 2024/)
})

test('regions: 400 open on ten, and a country whose outlines may not be used has its list and its line', async () => {
  const germany = await regions(regionsOf('qa-homes-few'))
  assert.match(germany.text, /Show all 400/)
  assert.equal([...germany.html.matchAll(/data-late="always"/g)].length, 390)
  assert.match(germany.text, /© BKG \(2026\) , dl-de\/by-2-0 , data sources/)
  const plain = await regions(regionsOf('qa-homes-plain'))
  assert.match(plain.text, /Show all 73/)
  assert.doesNotMatch(plain.html, /RegionMap|Outlines/)
  assert.match(plain.html, /SeriesChart/)
})

test('regions: a country of one region has its line alone, with its measure and its source', async () => {
  const { html, text, rows } = await regions(regionsOf('qa-homes-none'))
  assert.equal(rows.length, 0)
  assert.doesNotMatch(html, /RegionMap|<option/)
  assert.match(text, /Qa Region 000 +People who moved in less those who moved out, per 1,000 residents/)
  assert.match(text, /Source: Qa Union Statistics/)
  assert.doesNotMatch(text, /Smaller regions/)
})

test('regions: a year between two without figures is a mark of its own, and nobody is said to have left them out', async () => {
  const { html, text } = await regions(regionsOf('qa-homes'))
  assert.equal([...html.matchAll(/<circle[^>]*data-alone/g)].length, 1, '2021 stands between 2020 and 2022')
  assert.match(text, /Qa Region 1D2, 2020, 2022: the regions do not add up to the country/, 'one reason, said once')
  assert.match(text, /Qa Homes: counted in another way since 2022\./)
  assert.doesNotMatch(text, /not published/i)
})

test('regions: without a year that most have, none is coloured, and each is named with its last year', async () => {
  const few = structuredClone(instrumentPropertyFixture('/v1/instruments/country:qa-homes/places', new URLSearchParams({ figure: 'unemployment_15_to_74' })).body)
  const line = structuredClone(instrumentPropertyFixture('/v1/instruments/country:qa-homes/study', new URLSearchParams({ place: few.places[0].id, line: 'unemployment_15_to_74' })).body)
  const { html, text, rows } = await regions(ready({ view: load('lib/instruments/regions-reader.ts').readPlaces(few, 'country:qa-homes'), line: { state: 'ready', data: load('lib/instruments/regions-reader.ts').readPlaceLine(line, 'country:qa-homes', few.places[0].id, 'unemployment_15_to_74') } }))
  assert.equal(rows.length, 9)
  assert.ok(rows.every((row) => /Last in 20\d\d$/.test(row.text)))
  assert.match(text, /No single year has figures for most of these regions/)
  assert.doesNotMatch(html, /data-shade="[sn]/)
  assert.match(text, /Source: Qa Union Statistics/, 'the line names the source that the map has not')
})

test('regions: the head of the line has its sign, what it counts and its year', async () => {
  const head = (markup) => textOf(markup.match(/<p[^>]*data-chart-headline.*?<\/p>/)[0]).replace(/ +/g, ' ').trim()
  const alone = regionsOf('qa-homes', (body) => { if (body.series) body.series.length = 1; return body })
  assert.match(head((await regions(alone)).html), /^\+\d+\.\d per 1,000 residents, 2024$/)
  assert.match(head((await regions(regionsOf('qa-homes'))).html), /^Qa Region 1D2 \+\d+\.\d Qa Homes \+\d+\.\d per 1,000 residents, 2024$/)
  const fallen = regionsOf('qa-homes', (body) => { if (body.series) { body.series.length = 1; body.series[0].points.at(-1).value = -3 } return body })
  assert.match(head((await regions(fallen)).html), /^−3\.0 per 1,000 residents, 2024$/)
})

test('regions: the shades under zero are of another family, with stripes, in the map\'s legend and in the bars', async () => {
  const { html, text } = await regions(regionsOf('qa-homes')), legend = html.match(/<ul[^>]*aria-label="Shades".*?<\/ul>/)[0], words = [...legend.matchAll(/<li>(.*?)<\/li>/g)].map((one) => textOf(one[1]).trim())
  assert.ok(words.length > 4 && words.at(-1) === 'No figure for 2024', words.join())
  assert.deepEqual(words.slice(0, -1).map((one) => one.startsWith('−')), [...words.slice(0, -1).map((one) => one.startsWith('−'))].sort((a, b) => Number(b) - Number(a)), 'the lowest first')
  const bars = [...html.matchAll(/<i class="[^"]*RankedBars\.bar[^"]*" data-shade="(\w+)" data-side="(\w+)"/g)]
  assert.equal(bars.length, 23)
  assert.ok(bars.every(([, shade, side]) => (side === 'below') === shade.startsWith('n')))
  assert.ok(bars.some(([, , side]) => side === 'below'))
  assert.match(text, /Qa Homes \+6\.6/, 'the country, of the same year')
})

test('regions: a number of nights is never on one scale with that of the country', async () => {
  const reader = load('lib/instruments/regions-reader.ts'), id = 'country:qa-homes', body = (end, query) => instrumentPropertyFixture(`/v1/instruments/${id}/${end}`, new URLSearchParams(query)).body
  const view = reader.readPlaces(body('places', { figure: 'short_let_nights' }), id), place = view.places[0].id, line = reader.readPlaceLine(body('study', { place, line: 'short_let_nights' }), id, place, 'short_let_nights')
  const { html, text } = await regions(ready({ view, line: { state: 'ready', data: line } }))
  assert.match(text, /Qa Homes 45,400,000/)
  assert.doesNotMatch(html, /RankedBars\.reference|data-line="ink"/)
  assert.match(text, /[\d,]+ nights, 2024/)
})

test('regions: a year after that of the map says under it why the map is not newer', async () => {
  const { text } = await regions(regionsOf('qa-homes', (body, end) => { if (end === 'places') body.emptyYears.push({ date: '2025-01-01', reason: 'places_do_not_add_up' }); return body }))
  assert.equal(text.split('2025: the regions do not add up to the country.').length - 1, 1)
})

test('regions: a year of rent has the rent, the price and the month of the chosen place, a box to find one, and what it is not', async () => {
  const { html, text, rows } = await regions(regionsOf('qa-homes-rents')), values = rows.map((row) => Number(row.text.match(/([\d.]+)%$/)?.[1] ?? -1))
  assert.deepEqual([...html.matchAll(/<option[^>]*>(.*?)<\/option>/g)].map((match) => match[1]), ['Year of rent, flats', 'Year of rent, terraced houses'])
  assert.equal(rows.length, 316)
  assert.deepEqual(values, [...values].sort((a, b) => b - a), 'the highest first')
  assert.match(text, /Show all 316/)
  assert.match(html, /<input[^>]*type="search"[^>]*aria-label="Find a local authority"/)
  assert.match(text, /Average rent £[\d,]+ a month +Average price £[\d,]+ +Month Oct 2026 +One year before [\d.]+% +Five years before [\d.]+%/)
  assert.match(text, /before costs, Oct 2026 · Local authorities of England and Wales/)
  for (const said of ['Average rent under new and old contracts, not what a new letting would bring.', 'The homes let are not the homes sold.', 'The two averages are made differently, so the share runs a little high.', 'Each month is an average of three months.', 'Estimates, revised later; places with few sales move more.', 'our calculation', 'Contains OS data © Crown copyright and database right 2026']) assert.ok(text.includes(said), said)
  assert.match(text, /Outlines, simplified\. Source: Office for National Statistics licensed under the Open Government Licence v\.3\.0 ?\. Contains OS data © Crown copyright and database right 2026 ?\./)
  assert.match(text, /Qa Town 003 +May 2026, late/)
  assert.doesNotMatch(text, /\bbest\b|Smaller regions|No figure for/i)
})

test('regions: another list of local authorities than that of the outlines has its list alone, with all the figures', async () => {
  const { html, text, rows } = await regions(regionsOf('qa-homes-rents', (body, end) => { if (end === 'places') body.classification = 'Local authorities 2028'; return body }))
  assert.equal(rows.length, 316)
  assert.doesNotMatch(html, /RegionMap/)
  assert.doesNotMatch(text, /Contains OS data/)
  assert.match(text, /Average rent £/)
})

test('regions: they wait, are missing or did not load, each in its own words', async () => {
  assert.ok((await regions(ready('not-yet'))).html.includes('data-being-built="true"'))
  assert.match((await regions(ready(null))).text, /None of the sources used here has this for the country/)
  assert.match((await regions(FAILED)).text, /Regions didn[’']t load/)
  assert.ok((await regions(new Promise(() => {}))).html.includes('data-research-chapter="regions"'), 'its name is there while they are on their way')
  const { settled: { data } } = regionsOf('qa-homes'), half = await regions(ready({ ...data, line: { state: 'failed' } }))
  assert.equal(half.rows.length, 26, 'the map and the list stand without the line')
  assert.match(half.text, /Qa Region \w+ didn[’']t load/)
})

test('regions: the line of one drawn anew says so, and a figure keeps the mark of its source', async () => {
  const { text } = await regions(regionsOf('qa-homes', (body, end) => { if (end === 'places') body.places.forEach((place) => { if (place.id === 'PT1A0') { place.value = 900; place.marks = ['provisional'] } }); return body }))
  assert.match(text, /This region was drawn in 2024, in place of Qa Region 170\./)
  assert.match(text, /Qa Region 1A0 +Provisional/)
})
