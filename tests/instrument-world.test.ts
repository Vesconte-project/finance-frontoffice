import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import ts from 'typescript'
import { expectedPath } from '../lib/qa/instruments/banks'
import * as centralBank from '../lib/qa/instruments/central-bank'
import * as commodity from '../lib/qa/instruments/commodity'
import { COMPANIES, PLACES, SECTORS } from '../lib/qa/instruments/companies'
import * as country from '../lib/qa/instruments/country'
import { countriesView, countryFigures, WORLD_VALUE } from '../lib/qa/instruments/countries'
import * as credit from '../lib/qa/instruments/credit'
import * as crypto from '../lib/qa/instruments/crypto'
import * as currency from '../lib/qa/instruments/currency'
import * as fund from '../lib/qa/instruments/fund'
import * as bondFund from '../lib/qa/instruments/fund-bond'
import * as indexFund from '../lib/qa/instruments/index-fund'
import { besideMarket, FUND_PRICE, marketIn } from '../lib/qa/instruments/markets'
import * as macro from '../lib/qa/instruments/macro'
import { OPEN_BOARDS } from '../lib/qa/instruments/board'
import * as gallery from '../lib/qa/instruments/shell'
import { SEARCH_BOARD_ROWS } from '../lib/qa/instruments/search'
import * as yields from '../lib/qa/instruments/yields'

/** The example pages describe one world: what two of them say about the same thing must agree. */

const inMoney = (money: string) => ({ currency: money, beside: null, known: null })
const countryPages = (slug: 'portugal' | 'japan', money: string) => {
  const choice = inMoney(money)
  return {
    overview: country.countryOverview(slug, choice), companies: country.countryCompanies(slug, choice), calendar: country.countryCalendar(slug, choice),
    market: country.marketFrame(slug, money, '2026-12-18', '1Y'), based: country.companyList(slug, choice, 'based', 'All', 'value'),
    listed: country.companyList(slug, choice, 'listed', 'All', 'value'), earns: country.companyList(slug, choice, 'earns', 'All', 'value'), outside: country.outsideEarners(slug, choice),
  }
}
const euro = currency.euroOverview('USD'), rates = currency.euroRates('USD'), oil = commodity.oilOverview('WTI')
const PAGES: Record<string, object> = {
  fund: { ...fund }, 'bond fund': { ...bondFund }, index: { ...indexFund }, inflation: { ...macro }, 'central bank': { ...centralBank }, bitcoin: { ...crypto }, yields: { ...yields }, credit: { ...credit }, gallery: { ...gallery },
  euro: { ...currency, euro, rates }, commodity: { ...commodity, oil }, portugal: countryPages('portugal', 'EUR'), japan: countryPages('japan', 'JPY'),
  countries: countriesView('USD', country.OWN_MARKETS, country.dollarYears('USD')),
}

type Entry = Record<string, unknown>
/** `past`: under the answers for a past date, whose changes are that day's. */
const NODES: { page: string; node: Entry; past: boolean }[] = []
for (const [page, value] of Object.entries(PAGES)) {
  const seen = new Set<unknown>()
  const walk = (node: unknown, past = false) => {
    if (!node || typeof node !== 'object' || seen.has(node)) return
    seen.add(node)
    if (!Array.isArray(node)) NODES.push({ page, node: node as Entry, past })
    for (const [key, inside] of Object.entries(node)) walk(inside, past || ('today' in node && key !== 'today'))
  }
  walk(value)
}

/** The boards in the files that draw them, by kind and slug, with their tabs. */
function boardsDrawn(): Record<string, Record<string, readonly string[]>> {
  const folder = path.join(process.cwd(), 'app/(app)/qa/instruments/boards')
  const parse = (file: string) => ts.createSourceFile(file, readFileSync(path.join(folder, file), 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
  const nameOf = (node: ts.ObjectLiteralElementLike) => (node.name && (ts.isIdentifier(node.name) || ts.isStringLiteral(node.name)) ? node.name.text : '')
  const objectIn = (source: ts.Node, wanted: (parent: ts.Node) => boolean): ts.ObjectLiteralExpression[] => {
    const found: ts.ObjectLiteralExpression[] = []
    const visit = (node: ts.Node) => { if (ts.isObjectLiteralExpression(node) && wanted(node.parent)) found.push(node); ts.forEachChild(node, visit) }
    visit(source)
    return found
  }
  const isNamed = (name: string) => (parent: ts.Node) => (ts.isVariableDeclaration(parent) || ts.isPropertyAssignment(parent)) && parent.name.getText().replace(/'/g, '') === name
  const index = parse('index.ts'), files = new Map<string, string>()
  index.forEachChild((node) => { if (ts.isImportDeclaration(node) && node.importClause?.name) files.set(node.importClause.name.text, `${(node.moduleSpecifier as ts.StringLiteral).text.slice(2)}.tsx`) })
  return Object.fromEntries(objectIn(index, isNamed('BOARDS'))[0].properties.map((kind) => {
    const source = parse(files.get(ts.isPropertyAssignment(kind) ? kind.initializer.getText() : nameOf(kind))!)
    return [nameOf(kind), Object.fromEntries(objectIn(source, isNamed('boards'))[0].properties.map((board) => {
      const own = objectIn(board, isNamed('tabs')), tabs = own.length ? own : objectIn(source, isNamed('tabs'))
      return [nameOf(board), tabs.flatMap((list) => list.properties.map(nameOf))]
    }))]
  }))
}

test('the list of boards is the boards that exist, and every link between them opens', () => {
  const drawn = boardsDrawn()
  assert.deepEqual(Object.fromEntries(Object.entries(drawn).map(([kind, boards]) => [kind, Object.keys(boards).sort()])), Object.fromEntries(Object.entries(OPEN_BOARDS).map(([kind, slugs]) => [kind, [...slugs].sort()])))
  let links = 0
  for (const { page, node } of NODES) {
    if (typeof node.href !== 'string' || !node.href.startsWith('/qa/')) continue
    links += 1
    const [, , place, kind, slug, tab] = new URL(node.href, 'https://example.com').pathname.split('/')
    assert.equal(place, 'instruments', `${page}: ${node.href}`)
    if (kind === 'countries') continue
    assert.ok(drawn[kind]?.[slug], `${page} links to ${node.href}, which does not exist`)
    if (tab) assert.ok(drawn[kind][slug].includes(tab), `${page} links to ${node.href}, a tab that does not open`)
  }
  assert.ok(links > 100)
})

/* ---------- Companies and funds ---------- */

/** What the pages call a sector, on the shared list's own words. */
const SECTOR_WORDS: Record<string, string> = {
  ...Object.fromEntries(Object.entries(SECTORS).map(([key, name]) => [name, key])),
  Banks: 'finance', Payments: 'finance', Cars: 'shops', Food: 'shops', Shops: 'shops', 'Cars and leisure': 'shops', 'Shops and leisure': 'shops', 'Food and household': 'shops', 'Consumer staples': 'shops', Retail: 'shops',
  Telecom: 'media', Materials: 'industry', Freight: 'industry', Airline: 'industry', Chemicals: 'industry', Producer: 'energy', Refiner: 'energy', 'Producer and refiner': 'energy', Pipelines: 'energy', Property: 'utilities', Utilities: 'utilities',
}
const COUNTRY_WORDS: Record<string, string> = { ...Object.fromEntries(Object.entries(PLACES).map(([key, name]) => [name, key])), Ireland: 'euro', Portugal: 'euro', Spain: 'euro', France: 'euro', Germany: 'euro', Austria: 'euro' }
for (const word of ['Norway', 'Australia', 'Chile']) COUNTRY_WORDS[word] = word

/** The company or fund a node names. A bond, a mine or a payment is named after one, and is not one. */
function companyIn({ node }: { node: Entry }): { code: string; name: string } | null {
  const href = typeof node.href === 'string' ? /^\/stocks\/([A-Z0-9]+)/.exec(node.href)?.[1] : undefined
  const code = href ?? (typeof node.code === 'string' && /^QA[A-Z0-9]*$/.test(node.code) ? node.code : undefined)
  const name = typeof node.name === 'string' ? node.name : typeof node.company === 'string' ? node.company : undefined
  if (!code || !name?.startsWith('Qa ') || / \d[\d.]*%/.test(name)) return null
  if (typeof node.basis === 'string' && /being built|planned/.test(node.basis)) return null
  return { code, name }
}

test('a company has one name and one code on every page', () => {
  const nameOf = new Map<string, { name: string; page: string }>(COMPANIES.map(({ code, name }) => [code, { name, page: 'the list' }]))
  const codeOf = new Map<string, string>(COMPANIES.map(({ code, name }) => [name, code]))
  const wrong = new Set<string>()
  for (const entry of NODES) {
    const found = companyIn(entry)
    if (!found) continue
    const known = nameOf.get(found.code)
    // A page may write the start of a long name.
    if (known && !known.name.startsWith(found.name) && !found.name.startsWith(known.name)) wrong.add(`${found.code} is ${known.name} (${known.page}) and ${found.name} (${entry.page})`)
    if (!known) nameOf.set(found.code, { name: found.name, page: entry.page })
    const code = codeOf.get(found.name)
    if (code && code !== found.code) wrong.add(`${found.name} is ${code} and ${found.code} (${entry.page})`)
    if (!code) codeOf.set(found.name, found.code)
  }
  assert.ok(nameOf.size > 250)
  assert.deepEqual([...wrong], [])
})

test('a company has one sector and one country on every page', () => {
  const home = new Map<string, string>(), sector = new Map<string, string>()
  for (const { code, sector: own, base } of COMPANIES) { sector.set(code, own); home.set(code, base) }
  const wrong = new Set<string>()
  let read = 0
  for (const entry of NODES) {
    const found = companyIn(entry)
    if (!found) continue
    const said = [entry.node.sector, entry.node.basis, entry.node.based, entry.node.home, entry.node.sectorName].filter((words): words is string => typeof words === 'string').flatMap((words) => words.split(' · '))
    for (const [words, known] of [[SECTOR_WORDS, sector], [COUNTRY_WORDS, home]] as const) {
      const value = said.map((word) => words[word]).find(Boolean)
      if (!value) continue
      read += 1
      const before = known.get(found.code)
      if (before && before !== value) wrong.add(`${found.name} (${found.code}) is in ${before} and in ${value} (${entry.page})`)
      if (!before) known.set(found.code, value)
    }
  }
  assert.ok(read > 200)
  assert.deepEqual([...wrong], [])
})

test('the search and the pages call one thing by one name', () => {
  const pageNames = new Map<string, Map<string, string>>()
  const say = (id: string, name: string, page: string) => { pageNames.set(id, (pageNames.get(id) ?? new Map()).set(name, page)) }
  for (const { code, name } of COMPANIES) say(code, name, 'the list')
  for (const entry of NODES) {
    const found = companyIn(entry), { node, page } = entry
    if (found) say(found.code, found.name, page)
    if (typeof node.name !== 'string') continue
    const [, kind, slug] = typeof node.href === 'string' ? /^\/qa\/instruments\/([a-z-]+)\/([a-z0-9-]+)$/.exec(node.href) ?? [] : []
    if (kind && kind === node.kind && kind !== 'fund') say(`${kind}:${slug}`, node.name, page)
  }
  for (const [id, identity] of [['macro:us-inflation', macro.INFLATION_IDENTITY], ['yields:united-states', yields.IDENTITY], ['currency:euro', currency.EURO_IDENTITY], ['commodity:crude-oil', commodity.OIL_IDENTITY], ['fund', fund.QAWLD.identity]] as const) say(id === 'fund' ? 'QAWLD' : id, identity.name, 'its page')
  for (const { kind, id } of SEARCH_BOARD_ROWS) if (kind === 'country') say(id, countryFigures(id.split(':')[1]).name, 'countries')
  let compared = 0
  const wrong: string[] = []
  for (const row of SEARCH_BOARD_ROWS) {
    for (const [name, page] of pageNames.get(row.symbol?.split('.')[0] ?? row.id) ?? []) { compared += 1; if (name !== row.name) wrong.push(`${row.id} is ${row.name} in the search and ${name} (${page})`) }
  }
  assert.ok(compared > 20, String(compared))
  assert.deepEqual(wrong, [])
})

/* ---------- Values ---------- */

test('a link to an instrument shows the same change everywhere', () => {
  const seen = new Map<string, { value: unknown; page: string }>()
  const wrong = new Set<string>()
  for (const { page, node, past } of NODES) {
    if (past) continue
    const change = node.change as Entry | null | undefined
    if (typeof node.kind !== 'string' || typeof node.name !== 'string' || !change || typeof change.period !== 'string') continue
    // A fund's page gives the same link in the reader's money too, and says so.
    const money = typeof change.basis === 'string' ? /, in \w+$/.exec(change.basis)?.[0] ?? '' : ''
    const key = `${node.kind}: ${node.name} ${change.period}${money}`, before = seen.get(key)
    if (before && before.value !== change.value) wrong.add(`${key}: ${before.value} (${before.page}), ${change.value} (${page})`)
    if (!before) seen.set(key, { value: change.value, page })
  }
  assert.deepEqual([...wrong], [])
})

type Point = { date: string; value: number }
type Said = readonly [page: string, date: string, value: number | null | undefined]
const agree = (what: string, said: readonly Said[]) => {
  const byDate = new Map<string, Said>()
  for (const line of said) {
    assert.equal(typeof line[2], 'number', `${line[0]} says nothing about ${what}`)
    const before = byDate.get(line[1])
    if (before) assert.equal(line[2], before[2], `${what} on ${line[1]}: ${before[0]} says ${before[2]}, ${line[0]} says ${line[2]}`)
    byDate.set(line[1], before ?? line)
  }
  assert.ok(byDate.size < said.length, `${what}: no two pages speak of the same date`)
}
const last = (page: string, points: readonly { date: string; value: number }[]): Said => [page, points[points.length - 1].date, points[points.length - 1].value]
const every = (page: string, points: readonly { date: string; value: number }[]): Said[] => points.map((point) => [page, point.date, point.value])
const factOf = (page: { facts?: readonly { key: string; value: unknown }[] }, key: string) => (page.facts?.find((fact) => fact.key === key)?.value as { number?: number } | undefined)?.number
const readingOf = (view: { measures: readonly { key: string; points: readonly Point[] }[] }, key: string) => view.measures.find((measure) => measure.key === key)!.points
const linesIn = (page: string, label: string) => NODES.filter((entry) => entry.page === page && entry.node.label === label && Array.isArray(entry.node.points)).map((entry) => entry.node.points as { date: string; value: number }[])

test('inflation, policy rates and yields agree', () => {
  agree('US inflation', [
    ['inflation', macro.INFLATION_IDENTITY.value!.date, macro.INFLATION_IDENTITY.value!.value], ['gallery', gallery.INFLATION.identity.value.date, gallery.INFLATION.identity.value.value],
    ...every('central bank', centralBank.FED_OVERVIEW.inflation.points), ...every('gallery', gallery.INFLATION.series[0].points), ['countries', '2026-11', countryFigures('united-states').inflation],
  ])
  const day = '2026-12-18', pathOf = (key: string) => rates.banks.find((bank) => bank.key === key)!.path.actual.points
  agree('the US policy rate', [last('euro', pathOf('USD')), last('yields', readingOf(yields.OVERVIEW.studies['10y'], 'policy')), ['central bank', day, centralBank.FED_PATH.actual.points.at(-1)!.value], ['band', day, (centralBank.FED_IDENTITY.value!.value! + centralBank.FED_IDENTITY.value!.to!) / 2], ['countries', day, countryFigures('united-states').policy]])
  agree('what US interest costs', [last('yields', readingOf(yields.OVERVIEW.studies['10y'], 'interest')), ['countries', '2026-09', countriesView('USD', country.OWN_MARKETS, country.dollarYears('USD')).rows.find((row) => row.key === 'united-states')!.values.interest]])
  agree('the euro area policy rate', [last('euro', pathOf('EUR')), ['central bank', day, centralBank.FED_OVERVIEW.others.ecb.points.at(-1)!.value], ['portugal', day, readingOf(country.countryStudy('portugal', inMoney('EUR')), 'policy').at(-1)!.value], ['countries', day, countryFigures('portugal').policy]])
  agree('the US 10-year yield', [
    last('yields', yields.OVERVIEW.studies['10y'].series[0].points), ['countries', day, countryFigures('united-states').tenYear], ['Yields by country', day, yields.OVERVIEW.places['10y'].find((place) => place.key === 'united-states')!.yield],
    ...linesIn('inflation', '10-year yield').flatMap((points) => every('inflation', points)), ...every('yields by month', yields.STOCKS.nominal.points),
  ])
})

const READERS = ['USD', 'GBP', 'JPY', 'CHF'] as const
test('every page prices the same path of a policy rate', () => {
  const market = centralBank.FED_PATH.market.points, priced = [...market, ...centralBank.FED_PATH.meetings.map(({ date, points }) => ({ date, value: points.at(-1)!.value }))]
  const pathOf = (money: string) => rates.banks.find((bank) => bank.key === money)!.path.expected[0].points
  agree('the expected US policy rate', [...every('euro', pathOf('USD') as Point[]), ...every('central bank', priced as Point[])])
  assert.equal(market.filter(({ date }) => pathOf('USD').some((point) => point.date === date)).length, market.length)
  assert.equal(centralBank.PRICED_MEETING, market[0].value, 'the chances of the next meeting come to the first point of the path')
  assert.equal(factOf({ facts: centralBank.FED_FACTS }, 'priced'), pathOf('USD').find(({ date }) => date === '2027-12-15')!.value)
  for (const { key, path } of READERS.flatMap((reader) => currency.euroRates(reader).banks)) assert.deepEqual(path.expected[0].points, expectedPath(key))
})

test('a market has one return on every page, and the world lies between its parts', () => {
  const since = (points: readonly Point[], from: string) => (points.at(-1)!.value / points.find((point) => point.date >= from)!.value - 1) * 100
  const lineOf = (money: string, key: string) => indexFund.SP500.beside.series[money].find((line) => line.key === key)!.byRange
  for (const money of ['USD', 'EUR']) for (const { key: range, from } of indexFund.SP500.beside.ranges) {
    const end = (key: string) => lineOf(money, key)[range].at(-1)!.value, parts = ['us', 'europe', 'japan', 'emerging'].map(end), world = end('world')
    assert.ok(world > Math.min(...parts) && world < Math.max(...parts), `${money} ${range}: the world ${world}, its parts ${parts.join(', ')}`)
    // The index page, and the country and fund pages.
    for (const [key, own] of [['japan', marketIn('japan', money)], ['us', besideMarket('united-states', money)], ['world', besideMarket('world', money)]] as const) assert.ok(Math.abs(end(key) - since(own, from)) < 0.02, `${key} ${money} ${range}: ${end(key)}, ${since(own, from)}`)
  }
  for (const from of ['2007-03-01', '2016-12-19', '2021-12-20', '2025-12-18']) assert.ok(Math.abs(since(FUND_PRICE, from) - since(besideMarket('world', 'USD'), from)) < 0.001)
  // Beside a country, with dividends, the world is what the fund returned.
  const from = '2025-12-18', window = country.returnWindow('japan', { currency: 'USD', beside: 'world', known: null }, from, '2026-12-18')
  const fundYear = fund.QAWLD.growth.USD.nominal.ranges.find((range) => range.key === '1Y')!.changes.find((change) => change.series === 'return')!.value
  assert.ok(Math.abs(window.range.changes.find((change) => change.series === 'beside')!.value - fundYear) < 0.03)
})

test('Europe’s stocks did what its countries did', () => {
  const { rows } = countriesView('USD', country.OWN_MARKETS, country.dollarYears('USD')), europe = rows.filter((row) => row.region === 'Europe')
  const whole = europe.reduce((sum, row) => sum + row.values.value!, 0), together = (key: string) => europe.reduce((sum, row) => sum + row.values[key]! * row.values.value!, 0) / whole
  const line = indexFund.SP500.beside.series.USD.find((item) => item.key === 'europe')!.byRange
  assert.ok(Math.abs(line['1Y'].at(-1)!.value - together('year')) < 3, `${line['1Y'].at(-1)!.value}, ${together('year')}`)
  assert.ok(Math.abs(((1 + line['5Y'].at(-1)!.value / 100) ** 0.2 - 1) * 100 - together('fiveYears')) < 4, `${line['5Y'].at(-1)!.value}, ${together('fiveYears')}`)
})

test('a fund holds of a country what it is of the world', () => {
  let named = 0
  for (const page of ['portugal', 'gallery']) for (const { node } of NODES.filter((entry) => entry.page === page && typeof entry.node.basis === 'string' && /of its weight is (t?here)$/.test(entry.node.basis as string))) {
    assert.equal(Number.parseFloat(node.basis as string), Math.round((countryFigures('portugal').value / WORLD_VALUE) * 10_000) / 100)
    named += 1
  }
  assert.ok(named > 1)
})

test('prices agree', () => {
  const euroDay = currency.EURO_IDENTITY.value!, galleryEuro = gallery.EURO.identity.value
  agree('the euro', [['euro', euroDay.date, euroDay.value], ['gallery', galleryEuro.date, galleryEuro.value], ...every('gallery', gallery.EURO.series[0].points)])
  agree('oil', [['commodity', commodity.OIL_IDENTITY.value!.date, commodity.OIL_IDENTITY.value!.value], ...every('gallery', gallery.OIL.series[0].points), ...every('drivers', oil.drivers.price.series[0].points)])
  agree('the fund', [['fund', fund.QAWLD.identity.value!.date, fund.QAWLD.identity.value!.value], ...every('gallery', gallery.FUND.series.find((line) => line.key === 'price')!.points)])
  agree('its change on the day', [['fund', '2026-12-18', fund.QAWLD.identity.change!.value], ['gallery', '2026-12-18', gallery.FUND.identity.change!.value]])
})

test('the same day has the same date and the same forecast', () => {
  const released = [macro.INFLATION_IDENTITY.value!.releasedOn, gallery.INFLATION.identity.value.releasedOn]
  assert.equal(new Set(released).size, 1)
  const next = new Map<string, Set<string>>(), forecast = new Map<string, Set<string>>()
  for (const { node } of NODES) {
    if (typeof node.date !== 'string' || typeof node.href !== 'string' || node.date <= '2026-12-18' || node.date > '2027-02-10' || node.date.length !== 10) continue
    const what = /macro\/us-inflation|central-bank\/federal-reserve/.exec(node.href)?.[0]
    if (!what) continue
    next.set(what, (next.get(what) ?? new Set()).add(node.date))
    for (const fact of (node.facts ?? []) as { label: string; value: string }[]) forecast.set(`${what} ${fact.label}`, (forecast.get(`${what} ${fact.label}`) ?? new Set()).add(fact.value))
  }
  assert.equal(next.size, 2)
  for (const [what, dates] of [...next, ...forecast]) assert.equal(dates.size, 1, `${what}: ${[...dates].join(', ')}`)
})
