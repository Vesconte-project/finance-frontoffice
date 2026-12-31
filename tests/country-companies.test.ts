import assert from 'node:assert/strict'
import test from 'node:test'
import { GET } from '../app/api/instruments/[id]/market-companies/route'
import { AnswerError } from '../lib/instruments/contract'
import { countedWords, countryMap, daysWords, leftWords, listWords, NO_SECTOR, sectorKey, sectorOf, whyFew, whyNone, withPage, type CompanyAsk, type CompanyPage } from '../lib/instruments/country-companies'
import { readCompaniesIn, readCompanyPage, readCountryCompanies } from '../lib/instruments/country-companies-reader'
import { countryCompanies, countryCompaniesIn } from '../lib/instruments/country-source'
import { hueOf } from '../lib/instruments/hues'
import { forgetListedFunds } from '../lib/instruments/listed-funds'
import { propertyNote, propertyOf, PROPERTY_SECTOR, whyNoProperty } from '../lib/instruments/property-companies'
// The answers of the stub backend.
const { instrumentMarketCompaniesFixture } = require('../../e2e/fixtures/instrument-market-companies.mjs') as { instrumentMarketCompaniesFixture: (path: string, search: URLSearchParams) => { status: number; body: unknown; headers?: Record<string, string> } | null } // eslint-disable-line @typescript-eslint/no-require-imports

/* The companies of a country: how the answer is read, what the map is made of, and what a backend without it becomes. */

type Json = any // eslint-disable-line @typescript-eslint/no-explicit-any -- answers with whatever one test changes in them
const sent = (slug: string, query = ''): Json => structuredClone(instrumentMarketCompaniesFixture(`/v1/instruments/country:${slug}/market-companies`, new URLSearchParams(query))!.body)
const SECTORS = ['Technology', 'Financial Services', 'Industrials', 'Healthcare', 'Consumer Cyclical', 'Energy', 'Consumer Defensive', 'Basic Materials', 'Communication Services', 'Utilities', 'Real Estate']
const FIRST: CompanyAsk = { set: 'based', sector: null, sort: 'value', page: 0, currency: null }
const close = (one: number, other: number, by: number, says?: string) => assert.ok(Math.abs(one - other) <= by, `${says ?? ''} ${one} ${other}`)

/** The answers of the backend's contract, on its own invented listings. */
const home = (country: string) => ({ country, basis: 'head_office', date: '2026-12-01' })
const US = {
  instrument: { id: 'country:united-states', kind: 'country', name: 'United States' }, set: 'based', missing: null, asOf: '2026-12-23', currency: 'USD', companies: 5697, countryUnknown: 1500,
  value: { value: 11087100000000, of: 4898, missing: null, without: { 'out-of-date': 400, unavailable: 399 } },
  largest: [{ companies: 1, value: 557571000000, share: 0.0502901 }, { companies: 5, value: 2451380000000, share: 0.221103 }, { companies: 10, value: 3952850000000, share: 0.356528 }],
  priceToProfit: { value: 21.822, of: 3798, missing: null, without: { currency: 550, checking: 550, 'out-of-date': 400, unavailable: 399 }, losses: 950 },
  dividendYield: { value: 0.0184985, of: 3948, missing: null, without: { checking: 550, 'out-of-date': 400, unavailable: 799 } },
  sectors: [['Technology', 549, 0.298469], ['Healthcare', 549, 0.200949], ['Financial Services', 400, 0.171479], ['Utilities', 550, 0.160973], ['Basic Materials', 550, 0.0747069], ['Energy', 550, 0.0521515], ['Consumer Defensive', 400, 0.0184323], ['Industrials', 550, 0.0131059], ['Real Estate', 400, 0.00548207], ['Consumer Cyclical', 400, 0.00425167]].map(([name, of, share]) => ({ name, companies: of, of, value: 1e12, share }))
    .concat([{ name: 'Communication Services', companies: 400, of: 0, value: null, share: null }, { name: null, companies: 399, of: 0, value: null, share: null }] as never),
  sources: ['yahoo'],
  list: { sector: null, sort: 'value', page: 0, limit: 3, count: 5697, rows: [
    { symbol: 'INV05316', name: 'Invented company 05316', sector: 'Technology', value: 557571000000, dividendYield: 0.01875, priceToEarnings: 21.3333, without: {}, home: home('US'), listedIn: ['US'] },
    { symbol: 'INV03936', name: 'Invented company 03936', sector: 'Technology', value: 526164000000, dividendYield: 0.01875, priceToEarnings: 21.3333, without: {}, home: home('US'), listedIn: ['US'] },
    { symbol: 'INV11437', name: 'Invented company 11437', sector: 'Healthcare', value: 492680000000, dividendYield: 0, priceToEarnings: 33.3333, without: {}, home: home('US'), listedIn: ['US'] }] },
}
const NONE_OF = [1, 5, 10].map((companies) => ({ companies, value: null, share: null }))
const GONE = { value: 'unavailable', dividendYield: 'unavailable', priceToEarnings: 'unavailable' }
const PORTUGAL = {
  instrument: { id: 'country:portugal', kind: 'country', name: 'Portugal' }, set: 'based', missing: null, asOf: '2026-12-23', currency: 'USD', companies: 3, countryUnknown: 1500,
  value: { value: null, of: 2, missing: 'few_companies', without: { unavailable: 1 } }, largest: NONE_OF,
  priceToProfit: { value: null, of: 2, missing: 'few_companies', without: { unavailable: 1 }, losses: 0 }, dividendYield: { value: null, of: 2, missing: 'few_companies', without: { unavailable: 1 } },
  sectors: [{ name: 'Technology', companies: 1, of: 1, value: null, share: null }, { name: 'Healthcare', companies: 1, of: 1, value: null, share: null }, { name: null, companies: 1, of: 0, value: null, share: null }],
  sources: ['yahoo'],
  list: { sector: null, sort: 'value', page: 0, limit: 100, count: 3, rows: [
    { symbol: 'INV00012', name: 'Invented company 00012', sector: 'Technology', value: 191669000, dividendYield: 0.01875, priceToEarnings: 21.3333, without: {}, home: home('PT'), listedIn: ['US'] },
    { symbol: 'INV00013', name: 'Invented company 00013', sector: 'Healthcare', value: 29071400, dividendYield: 0, priceToEarnings: 33.3333, without: {}, home: home('PT'), listedIn: ['US'] },
    { symbol: 'INV00011', name: 'Invented company 00011', sector: null, value: null, dividendYield: null, priceToEarnings: null, without: GONE, home: home('PT'), listedIn: ['US'] }] },
}
const ICELAND = {
  instrument: { id: 'country:iceland', kind: 'country', name: 'Iceland' }, set: 'based', missing: 'no_companies', asOf: null, currency: 'USD', companies: 0, countryUnknown: 1500,
  value: { value: null, of: 0, missing: 'few_companies', without: {} }, largest: NONE_OF, priceToProfit: { value: null, of: 0, missing: 'few_companies', without: {}, losses: 0 }, dividendYield: { value: null, of: 0, missing: 'few_companies', without: {} },
  sectors: [], sources: [], list: { sector: null, sort: 'value', page: 0, limit: 100, count: 0, rows: [] },
}
const ENERGY = { ...US, list: { sector: 'Energy', sort: 'dividendYield', page: 1, limit: 2, count: 550, rows: [
  { symbol: 'INV00041', name: 'Invented company 00041', sector: 'Energy', value: 1797800000, dividendYield: 0.00714286, priceToEarnings: 42, without: {}, home: home('US'), listedIn: ['US'] },
  { symbol: 'INV00053', name: 'Invented company 00053', sector: 'Energy', value: 3485860, dividendYield: 0.00714286, priceToEarnings: 42, without: {}, home: home('US'), listedIn: ['US'] }] } }
const usa = (change: (body: Json) => void = () => {}) => { const body: Json = structuredClone(US); change(body); return readCountryCompanies(body, 'country:united-states') }

test('many companies: what they are worth, how concentrated, and of how many each figure is', () => {
  const { on, companies, value, largest, priceToProfit, dividendYield, sectors, list, sources } = usa()!
  assert.deepEqual([on, companies, value], ['2026-12-23', 5697, { value: 11087100000000, of: 4898, without: { 'out-of-date': 400, unavailable: 399 }, missing: null }])
  assert.deepEqual(largest, [{ companies: 1, share: 5.02901 }, { companies: 5, share: 22.1103 }, { companies: 10, share: 35.6528 }])
  assert.deepEqual([priceToProfit.value, priceToProfit.of, priceToProfit.without], [21.822, 3798, { currency: 550, checking: 550, 'out-of-date': 400, unavailable: 399 }])
  assert.deepEqual([dividendYield.value, dividendYield.of, dividendYield.without], [1.84985, 3948, { checking: 550, 'out-of-date': 400, unavailable: 799 }])
  assert.deepEqual(sectors.at(-1), { name: null, companies: 399, of: 0, share: null })
  assert.deepEqual([list.count, list.all, list.without.unavailable, list.unknown, list.sectors.length], [5697, 5697, 399, 1500, 12])
  assert.deepEqual(list.rows[2], { key: 'INV11437', name: 'Invented company 11437', href: '/stocks/INV11437', sector: 'Healthcare', value: 492680000000, dividendYield: 0, priceToEarnings: 33.3333, change: null, nextResults: null, without: { change: 'unavailable' }, based: 'US' })
  assert.deepEqual(sources, [{ words: 'Source: Yahoo Finance.', figures: ['Companies'], ours: ['Companies'] }])
  const other = usa((body) => { body.sources = ['Another source', 'filings'] })!
  assert.deepEqual(other.sources.map(({ words }) => words), ['Source: Another source.', 'Source: company filings.'])
})

test('three companies have no figure of the country, and their list stays', () => {
  const came = readCountryCompanies(structuredClone(PORTUGAL), 'country:portugal')!
  assert.deepEqual([came.value.missing, came.value.value, came.largest.map(({ share }) => share)], ['few_companies', null, [null, null, null]])
  assert.equal(whyNone(came.priceToProfit, came.companies), 'Fewer than 5 companies')
  assert.equal(countryMap(came), null)
  assert.deepEqual(came.list.rows.map(({ key }) => key), ['INV00012', 'INV00013', 'INV00011'])
  assert.deepEqual(came.list.rows[2].without, { ...GONE, change: 'unavailable' })
})

test('a country without companies, and one that is several countries, have nothing to draw', () => {
  assert.equal(readCountryCompanies(structuredClone(ICELAND), 'country:iceland'), null)
  assert.equal(readCountryCompanies(sent('qa-harbor'), 'country:qa-harbor'), null)
})

test('companies that lost money together have no price against profit, and it says that', () => {
  const came = readCountryCompanies(sent('qa-century'), 'country:qa-century')!
  assert.deepEqual([came.priceToProfit.value, whyNone(came.priceToProfit, came.companies)], [null, 'Loss'])
  assert.equal(came.dividendYield.value, 0)
  assert.deepEqual(came.largest.map(({ share }) => share === null), [false, false, true])
})

test('an answer that is not what the contract says is refused whole', () => {
  const wrong: ((body: Json) => void)[] = [
    (body) => { body.currency = 'EUR' }, (body) => { body.set = 'listed' }, (body) => { body.missing = 'something' }, (body) => { body.instrument.id = 'country:spain' },
    (body) => { body.value.of = 4897 }, (body) => { body.value.value = null }, (body) => { body.dividendYield.missing = 'few_companies' }, (body) => { body.dividendYield.missing = 'loss'; body.dividendYield.value = null },
    (body) => { body.largest[0].share = 1.2 }, (body) => { body.largest.pop() }, (body) => { body.largest[2].share = 0.1 }, (body) => { body.sectors[0].share = null }, (body) => { body.sectors[0].companies = 3 }, (body) => { body.sectors[1].name = 'Technology' },
    (body) => { body.list.sort = 'name' }, (body) => { body.list.page = 1 }, (body) => { body.list.sector = 'Energy' }, (body) => { body.list = null }, (body) => { body.list.rows[1].symbol = 'INV05316' }, (body) => { body.list.rows.reverse() },
    (body) => { body.list.rows[0].value = null }, (body) => { body.list.rows[0].without = { value: 'loss' } }, (body) => { body.sources = [' '] },
  ]
  wrong.forEach((change, index) => assert.throws(() => usa(change), AnswerError, `${index}: ${change}`))
})

test('a reason that has no words here is said as not available, and logged', () => {
  const held = console.error, lines: string[] = []
  console.error = (...said: unknown[]) => { lines.push(said.join(' ')) }
  try {
    const came = usa((body) => { body.list.rows[0].priceToEarnings = null; body.list.rows[0].without = { priceToEarnings: 'moon' } })!
    assert.equal(came.list.rows[0].without.priceToEarnings, 'unavailable')
    // Counted, it is one with those it is said as.
    assert.deepEqual(usa((body) => { body.value.without = { 'out-of-date': 400, unavailable: 390, moon: 9 } })!.value.without, { 'out-of-date': 400, unavailable: 399 })
  } finally { console.error = held }
  assert.match(lines.join(), /moon/)
})

test('a company opens its page, and one whose symbol is no address is not a link', () => {
  const came = usa((body) => { body.list.rows[0].symbol = 'BRK.B'; body.list.rows[1].symbol = 'NOT AN/ADDRESS' })!
  assert.deepEqual(came.list.rows.slice(0, 2).map(({ href }) => href), ['/stocks/BRK.B', null])
})

test('the map holds the whole of each sector: its largest companies, and the others as one', () => {
  const came = readCountryCompanies(sent('qa-north'), 'country:qa-north')!, { industries, groups, smaller } = countryMap(came)!
  assert.deepEqual(industries.map(({ name }) => name).slice(-1), [NO_SECTOR])
  close(industries.reduce((sum, { weight }) => sum + weight, 0), 100, 0.01)
  for (const [at, industry] of industries.entries()) {
    const sector = came.sectors[at], own = came.list.rows.filter((row) => row.sector === sector.name && row.value !== null)
    assert.deepEqual(industry.companies.map(({ key }) => key), own.map(({ key }) => key), industry.name)
    assert.equal(industry.companies.length + (industry.others?.count ?? 0), sector.of, industry.name)
    close(industry.companies.reduce((sum, { weight }) => sum + weight, industry.others?.weight ?? 0), industry.weight, 0.001, industry.name)
    assert.ok(!industry.others || industry.others.weight > 0)
    assert.deepEqual([groups[at].name, groups[at].members.length, groups[at].members.at(-1)!.count], [industry.name, industry.companies.length + (industry.others ? 1 : 0), industry.others?.count])
  }
  assert.ok(industries.some(({ others }) => others))
  close(industries[0].companies[0].weight, came.largest[0].share!, 0.001, 'the largest company has its own part')
  // The two smallest, the three smallest and so on, for a drawing without room for their names.
  assert.deepEqual(smaller.map(({ members }) => members.length), [2, 3, 4, 5].map((many) => groups.slice(-many).reduce((sum, group) => sum + group.members.length, 0)))
  // Nobody gives the return of an industry or of its others, and it is not made up.
  assert.ok(industries.every(({ change, others }) => change === undefined && others?.change === undefined))
  assert.deepEqual(industries.flatMap(({ companies }) => companies).filter(({ change }) => !change).map(({ key }) => key).sort(), came.list.rows.filter((row) => row.change === null && row.value !== null).map(({ key }) => key).sort())
})

test('a sector whose companies have no value is not on the map', () => {
  const { industries } = countryMap(usa()!)!
  assert.equal(industries.length, 10)
  assert.deepEqual(industries[1].others, { count: 548, weight: industries[1].weight - industries[1].companies[0].weight })
})

test('pages of two copies are never joined: the list starts again', async () => {
  const page = (version: string | null, ...keys: string[]) => ({ ...usa()!.list, version, rows: keys.map((key) => ({ ...usa()!.list.rows[0], key })) }), next = { ...FIRST, page: 1 }
  const drawn = { ask: FIRST, list: page('a', 'A', 'B') }, asked: CompanyAsk[] = [], keysOf = (list: { rows: readonly { key: string }[] }) => list.rows.map(({ key }) => key).join('')
  const after = async (came: ReturnType<typeof page>, first = page('b', 'X', 'Y')) => { const { ask, list, again } = await withPage(drawn, next, came, async (one) => { asked.push(one); return first }); return [ask.page, keysOf(list), again] }
  assert.deepEqual(await after(page('a', 'B', 'C')), [1, 'ABC', false], 'one copy, and a company once')
  assert.deepEqual(asked, [])
  assert.deepEqual(await after(page('b', 'C')), [0, 'XY', true])
  assert.deepEqual(asked, [FIRST])
  // A first page that was kept from before is not joined either.
  assert.deepEqual(await after(page('b', 'C'), page('a', 'A', 'B')), [1, 'C', true])
  assert.equal(readCountryCompanies(sent('qa-north'), 'country:qa-north')!.list.version, 'copy-1')
  assert.equal(usa()!.list.version, null, 'a backend that does not say it yet')
})

test('a return, the day of the next results and the money are read, and none of them has to be there', () => {
  const came = readCountryCompanies(sent('qa-north', 'currency=EUR'), 'country:qa-north', 'EUR')!, [first] = came.list.rows, without = came.list.rows.filter(({ change }) => change === null)
  assert.deepEqual([came.list.currency, first.change, first.nextResults, first.value], ['EUR', -32.5, '2027-01-02', 370_800_000_000])
  assert.ok(without.length && without.every((row) => row.without.change))
  assert.equal(countryMap(came)!.industries[0].companies[0].change!.value, -32.5)
  // Asked for euros, a backend that counts in dollars alone is read in dollars; no other money is.
  assert.equal(readCountryCompanies(sent('qa-north'), 'country:qa-north', 'EUR')!.list.currency, 'USD')
  for (const asked of [null, 'GBP']) assert.throws(() => readCountryCompanies(sent('qa-north', 'currency=EUR'), 'country:qa-north', asked), AnswerError)
  const before = readCountryCompanies(sent('qa-century'), 'country:qa-century')!
  assert.deepEqual(before.list.rows.map(({ change, nextResults }) => [change, nextResults]), Array(7).fill([null, null]))
  // The largest fall is last, and those without a return after it.
  const ask: CompanyAsk = { ...FIRST, sort: 'change' }, order = readCompanyPage(sent('qa-north', 'sort=change'), 'country:qa-north', ask).rows.map(({ change }) => change!)
  assert.deepEqual(order, [...order].sort((a, b) => b - a))
  const bad = sent('qa-north', 'sort=change'); bad.list.rows.reverse()
  assert.throws(() => readCompanyPage(bad, 'country:qa-north', ask), AnswerError)
  for (const wrong of [{ value: 3, unit: 'points', basis: 'payouts' }, { value: 3, unit: 'percent', basis: null }]) assert.throws(() => usa((body) => { body.list.rows[0].change = wrong }), AnswerError)
  assert.equal(usa((body) => { Object.assign(body.list.rows[0], { value: null, without: { value: 'no_rate' } }); body.list.rows.push(body.list.rows.shift()) })!.list.rows.at(-1)!.without.value, 'no_rate')
})

/** What is said of the columns that no row has. */
const unreadWords = (list: CompanyPage, only?: 'change') => leftWords(list, only ? [only] : ['change', 'nextResults'])

test('what was not read is never said to be missing of the company, and of all of them it is said once', () => {
  const unread = (body: Json, ...keys: string[]) => { for (const row of body.list.rows) for (const key of keys) { row[key] = null; row.without[key] = 'not_read' } return body }
  const readAs = (body: Json) => readCountryCompanies(body, 'country:qa-north')!, one = sent('qa-north')
  Object.assign(one.list.rows[0], { change: null, nextResults: null, without: { change: 'not_read', nextResults: 'not_read' } })
  const came = readAs(one), none = came.list.rows.find((row) => row.nextResults === null && row.key !== 'QN001')!
  assert.deepEqual(came.list.rows[0].without, { change: 'not_read', nextResults: 'not_read' })
  assert.equal(none.without.nextResults, undefined, 'a calendar without a day of it has no reason')
  assert.equal(countryMap(came)!.groups[0].members[0].why, 'Could not be read')
  assert.equal(unreadWords(came.list), null)
  assert.equal(unreadWords(readAs(unread(sent('qa-north'), 'change', 'nextResults')).list), 'Returns and next results could not be read this time.')
  assert.equal(unreadWords(readAs(unread(sent('qa-north'), 'nextResults')).list), 'Next results could not be read this time.')
  assert.equal(unreadWords(readAs(unread(sent('qa-north'), 'nextResults')).list, 'change'), null)
  // A column can leave for want of a rate, or because nobody knows it of any of these rows.
  const gone = (body: Json, reason: string) => { for (const row of body.list.rows) { row.change = null; row.nextResults = null; row.without.change = reason } return body }
  assert.equal(unreadWords(readAs(gone(sent('qa-north'), 'no_rate')).list), 'Returns need an exchange rate that is missing. The calendar has no next results.')
  assert.equal(unreadWords(readAs(gone(sent('qa-north'), 'unavailable')).list, 'change'), 'No returns are known.')
  // One reason is said only where it is that of every row; where they differ, what is true of them all.
  const mixed = (key: string, ...reasons: (string | undefined)[]) => { const body = sent('qa-north'); body.list.rows.forEach((row: Json, at: number) => { row[key] = null; delete row.without[key]; const why = reasons[at % reasons.length]; if (why) row.without[key] = why }); return unreadWords(readAs(body).list) }
  assert.equal(mixed('change', 'no_rate', 'unavailable'), 'None of these companies has a return to show.')
  assert.equal(mixed('change', 'not_read', 'no_rate'), 'None of these companies has a return to show.')
  assert.equal(mixed('change', 'unavailable', 'checking'), 'No returns are known.')
  assert.equal(mixed('nextResults', 'not_read', undefined), 'None of these companies has next results to show.')
  assert.equal(unreadWords(readCountryCompanies(sent('qa-century'), 'country:qa-century')!.list), null, 'an answer that never had them')
})

test('the country of a company has its name, and the end of the scale of its multiple comes with the answer', () => {
  assert.equal(usa()!.list.rows[0].based, 'US')
  const abroad = usa((body) => { body.list.rows[0].home.country = 'IE'; Object.assign(body.priceToProfit, { low: 12, high: 50 }) })!
  assert.deepEqual([abroad.list.rows[0].based, abroad.priceToProfit.high, abroad.priceToProfit.losses], ['Ireland', 50, 950])
  assert.equal(usa()!.priceToProfit.high, null)
})

test('why there are too few is the true reason: few companies, no rate, or few with the figure', () => {
  assert.equal(whyFew({ of: 2, without: { no_rate: 1 } }, 3), 'Fewer than 5 companies')
  assert.equal(whyFew({ of: 0, without: { no_rate: 5300, unavailable: 400 } }, 5700), 'No exchange rate')
  assert.equal(whyFew({ of: 3, without: { unavailable: 5697 } }, 5700), 'Too few with the figure')
  assert.equal(whyFew({ of: 1, without: { no_rate: 1, unavailable: 98 } }, 100), 'Too few with the figure')
  assert.equal(whyFew({ of: 7, without: {} }, 7, 10), 'Fewer than 10 companies')
  assert.equal(whyFew({ of: 7, without: { no_rate: 20 } }, 27, 10), 'No exchange rate')
  assert.equal(whyFew({ of: 7, without: { checking: 20 } }, 27, 10), 'Too few with the figure')
  const came = readCountryCompanies(sent('qa-north', 'currency=CHF'), 'country:qa-north', 'CHF')!
  assert.deepEqual([came.value.of, came.value.without.no_rate, countryMap(came)], [0, 240, null])
  // Profits and dividends need no rate.
  assert.equal(came.dividendYield.missing, null)
})

test('the eleven sectors of the companies stand apart in hue, and each has that of its other name', () => {
  const hues = SECTORS.map(hueOf).sort((a, b) => a - b), apart = hues.map((hue, at) => (hues[(at + 1) % hues.length] - hue + 360) % 360)
  assert.ok(Math.min(...apart) >= 23, `${Math.min(...apart)}`)
  for (const [one, other] of [['Healthcare', 'Health care'], ['Real Estate', 'Property'], ['Financial Services', 'Banks and insurance'], ['Basic Materials', 'Materials'], ['Industrials', 'Industry'], ['Communication Services', 'Media and telecom'], ['Consumer Defensive', 'Food and household'], ['Consumer Cyclical', 'Cars and leisure']]) assert.equal(hueOf(one), hueOf(other), one)
})

test('how many a figure is of is one short sentence', () => {
  assert.equal(countedWords(usa()!.value), '4,898 companies are counted, and 799 have no market value.')
  assert.equal(countedWords({ of: 57, without: {} }), 'All 57 companies are counted.')
  assert.equal(countedWords({ of: 57, without: { checking: 1 } }), '57 companies are counted, and 1 has no market value.')
  assert.equal(listWords(usa()!.list, 'based'), 'Of all 5,697, 799 have no market value. We do not know where 1,500 other companies on this site are from.')
  assert.equal(listWords({ all: 5697, without: {}, unknown: 0 }, 'based'), '')
  assert.equal(listWords({ all: 5697, without: { loss: 1 }, unknown: 1 }, 'listed'), 'Of all 5,697, 1 has no market value. We do not know in which country 1 other company on this site is listed.')
  assert.equal(countedWords({ of: 57, without: { checking: 1, no_rate: 3 } }), '57 companies are counted, and 1 has no market value and 3 no exchange rate.')
  assert.equal(countedWords({ of: 57, without: { no_rate: 1 } }), '57 companies are counted, and 1 has no exchange rate.')
  assert.equal(daysWords('2026-12-23'), '9 in 10 values from Dec 23, 2026 or later')
})

test('a page of the list is the one that was asked for', () => {
  const ask: CompanyAsk = { set: 'based', sector: 'Energy', sort: 'dividendYield', page: 1, currency: null }, page = readCompanyPage(structuredClone(ENERGY), 'country:united-states', ask)
  assert.deepEqual([page.count, page.rows.map(({ key }) => key), page.all], [550, ['INV00041', 'INV00053'], 5697])
  for (const other of [{ ...ask, page: 0 }, { ...ask, sort: 'name' }, { ...ask, sector: 'Utilities' }, { ...ask, set: 'listed' }] as CompanyAsk[]) assert.throws(() => readCompanyPage(structuredClone(ENERGY), 'country:united-states', other), AnswerError)
  const listed = readCompanyPage(sent('qa-north', 'set=listed&sort=name'), 'country:qa-north', { set: 'listed', sector: null, sort: 'name', page: 0, currency: null })
  assert.deepEqual([listed.count, listed.rows.length], [330, 100])
  assert.deepEqual(readCompanyPage(sent('iceland', 'set=listed&sort=value'), 'country:iceland', { ...FIRST, set: 'listed' }).rows, [])
  // Those without a sector are asked for by an empty word.
  assert.equal(readCompanyPage(sent('qa-north', 'sector=&sort=value'), 'country:qa-north', { ...FIRST, sector: '' }).count, 9)
})

/** The site against the stub's backend, and what it was asked. */
async function against(read: () => Promise<void>, answer: (url: URL) => { status: number; body: unknown; headers?: Record<string, string> } | null = (url) => instrumentMarketCompaniesFixture(decodeURIComponent(url.pathname), url.searchParams)) {
  const held = globalThis.fetch, base = process.env.BACKEND_BASE_URL, asked: string[] = []
  process.env.BACKEND_BASE_URL = 'https://backend.test'
  globalThis.fetch = (async (input: string | URL | Request) => {
    const url = new URL(input instanceof Request ? input.url : String(input)), found = answer(url)
    asked.push(decodeURIComponent(url.pathname + url.search))
    return found ? Response.json(found.body, { status: found.status, headers: found.headers }) : Response.json({}, { status: 404 })
  }) as typeof fetch
  forgetListedFunds()
  try { await read() } finally { globalThis.fetch = held; process.env.BACKEND_BASE_URL = base }
  return asked
}

test('each way a backend can answer', async () => {
  const states: Record<string, unknown> = {}
  const asked = await against(async () => { for (const slug of ['qa-north', 'iceland', 'spain', 'egypt', 'romania', 'qa-bent']) { const came = await countryCompanies(`country:${slug}`, null, null); states[slug] = came.state === 'ready' ? came.data && 'companies' : came.state } })
  assert.deepEqual(states, { 'qa-north': 'companies', iceland: null, spain: null, egypt: 'failed', romania: 'limit', 'qa-bent': 'failed' })
  assert.equal(asked[0], '/v1/instruments/country:qa-north/market-companies')
  // In the money of the page, and in dollars where the backend does not count in it.
  const moneys: (string | null)[] = []
  assert.deepEqual(await against(async () => { for (const money of ['EUR', 'KRW']) { const came = await countryCompanies('country:qa-north', null, money); moneys.push(came.state === 'ready' ? came.data!.list.currency : null) } }), ['?currency=EUR', '?currency=KRW', ''].map((query) => `/v1/instruments/country:qa-north/market-companies${query}`))
  assert.deepEqual(moneys, ['EUR', 'USD'])
  // There is no past of it yet: today is never said for another day.
  assert.deepEqual(await against(async () => { assert.deepEqual(await countryCompanies('country:qa-north', '2025-01-02', null), { state: 'unkept', day: '2025-01-02' }) }), [])
})

test('the list of one sector is one request, which counts the country too, and is empty where the country has none', async () => {
  const PATH = '/v1/instruments/country:', seen: unknown[] = []
  const read = async (slug: string, sector: string, money: string | null = null, on: string | null = null) => { const came = await countryCompaniesIn(`country:${slug}`, on, money, sector); seen.push(came.state !== 'ready' ? came.state : came.data && [came.data.opens, came.data.list.count, came.data.companies]); return came }
  const asked = await against(async () => {
    const came = await read('qa-homes', PROPERTY_SECTOR, 'EUR')
    assert.ok(came.state === 'ready' && came.data!.list.rows.every(({ sector }) => sector === PROPERTY_SECTOR))
    for (const [slug, sector] of [['qa-north', ''], ['qa-north', 'Moon'], ['iceland', PROPERTY_SECTOR], ['romania', PROPERTY_SECTOR], ['qa-nobody', PROPERTY_SECTOR]]) await read(slug, sector)
    await read('qa-homes', PROPERTY_SECTOR, null, '2025-01-02')
    const listed = await countryCompaniesIn('country:qa-north', null, null, 'Energy', 'listed'), every = await countryCompaniesIn('country:qa-north', null, null, null, 'listed')
    assert.deepEqual([listed, every].map((came) => came.state === 'ready' && [came.data!.opens.set, came.data!.opens.sector, came.data!.companies]), [['listed', 'Energy', 330], ['listed', null, 330]])
  })
  const opens = { set: 'based', sector: PROPERTY_SECTOR, sort: 'value', page: 0, currency: 'EUR' }, first = 'market-companies?set=based&sort=value&page=0&sector='
  assert.deepEqual(seen, [[opens, 23, 260], [{ ...opens, sector: '', currency: null }, 9, 260], [{ ...opens, sector: 'Moon', currency: null }, 0, 260], [{ ...opens, currency: null }, 0, 0], 'limit', null, 'unkept'])
  assert.deepEqual(asked.map(decodeURIComponent), [`qa-homes/${first}Real Estate&currency=EUR`, `qa-north/${first}`, `qa-north/${first}Moon`, `iceland/${first}Real Estate`, `romania/${first}Real Estate`, `qa-nobody/${first}Real Estate`, `qa-north/${first.replace('based', 'listed')}Energy`, 'qa-north/market-companies?set=listed&sort=value&page=0'].map((path) => PATH + path))
})

test('property companies are those of the real estate sector, and a country without one says what is known', () => {
  const read = (slug: string) => propertyOf(readCompaniesIn(sent(slug, 'set=based&sort=value&page=0&sector=Real Estate'), `country:${slug}`, { ...FIRST, sector: PROPERTY_SECTOR })), some = read('qa-homes')!
  assert.deepEqual([some.opened!.list.count, some.opened!.ask, some.companies, some.unplaced], [23, { ...FIRST, sector: PROPERTY_SECTOR }, 260, 9])
  assert.equal(propertyNote(some, true), 'Owners, developers, agents and property funds, some of which lend. Home builders and banks are in other sectors. Returns include dividends. 9 other companies based here have no known sector.')
  // The note speaks of no column that is not there, and of no day that is of the whole country.
  assert.doesNotMatch(propertyNote({ unplaced: 0 }, false), /[Rr]eturns|no known sector|9 in 10/)
  assert.match(propertyNote({ unplaced: 1 }, true), /1 other company based here has no known sector\./)
  assert.deepEqual([read('qa-south')!.opened, read('qa-south')!.companies, read('iceland')!.opened, read('iceland')!.companies], [null, 3, null, 0])
  // Of a backend without the answer it is not known whether there are any.
  assert.equal(propertyOf(null), null)
  assert.equal(whyNoProperty({ companies: 260, unplaced: 9 }), 'None of the 260 listed companies based here is known to be in real estate. 9 have no known sector.')
  assert.equal(whyNoProperty({ companies: 1, unplaced: 0 }), 'The one listed company based here is in another sector.')
  assert.equal(whyNoProperty({ companies: 1, unplaced: 1 }), 'The one listed company based here has no known sector.')
  assert.equal(whyNoProperty({ companies: 3, unplaced: 0 }), 'All 3 listed companies based here are in other sectors.')
  assert.equal(whyNoProperty({ companies: 0, unplaced: 0 }), 'No listed company based here is known.')
})

test('a sector is the same word in the address and in the choice', () => {
  for (const sector of [null, '', 'Real Estate']) assert.equal(sectorOf(sectorKey(sector)), sector)
  assert.deepEqual([sectorOf(undefined), sectorOf('')], [null, null])
})

test('the site reads the next rows by its own address, and refuses what is no question', async () => {
  const get = (id: string, query: string) => GET(new Request(`https://site.test/api/instruments/${encodeURIComponent(id)}/market-companies?${query}`), { params: Promise.resolve({ id }) })
  const asked = await against(async () => {
    const page = await get('country:qa-north', 'set=listed&sector=Healthcare&sort=name&page=0')
    assert.deepEqual([page.status, page.headers.get('cache-control')], [200, 'private, no-store'])
    assert.ok((await page.json()).rows.every((row: Json) => row.sector === 'Healthcare'))
    assert.equal((await get('country:qa-north', 'set=based&sort=value&page=1')).status, 200)
    assert.equal((await get('country:qa-north', 'set=based&sector=&sort=value&page=0')).status, 200)
    assert.equal((await (await get('country:qa-north', 'set=based&sort=change&page=0&currency=EUR')).json()).currency, 'EUR')
    const limit = await get('country:romania', 'set=based&sort=value&page=0')
    assert.deepEqual([limit.status, limit.headers.get('retry-after'), (await limit.json()).error], [429, '240', 'limit_reached'])
    assert.equal((await get('country:egypt', 'set=based&sort=value&page=0')).status, 503)
    assert.equal((await get('country:qa-bent', 'set=based&sort=value&page=0')).status, 502)
  })
  assert.deepEqual(asked.slice(0, 3), ['set=listed&sort=name&page=0&sector=Healthcare', 'set=based&sort=value&page=1', 'set=based&sort=value&page=0&sector='].map((query) => `/v1/instruments/country:qa-north/market-companies?${query}`))
  assert.deepEqual(await against(async () => {
    for (const [id, query] of [['country:qa-north', 'set=based&sort=value&page=0&currency=euro'], ['country:qa-north', 'set=all&sort=value&page=0'], ['country:qa-north', 'set=based&sort=moon&page=0'], ['country:qa-north', 'set=based&sort=value&page=x'], ['country:qa-north', 'set=based&sort=value&page=1000'], ['country:qa-north', `set=based&sort=value&page=0&sector=${'x'.repeat(90)}`], ['QAQ', 'set=based&sort=value&page=0'], ['country:../x', 'set=based&sort=value&page=0']]) assert.equal((await get(id, query)).status, 400, `${id} ${query}`)
  }), [])
})
