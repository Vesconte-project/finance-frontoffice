import assert from 'node:assert/strict'
import test from 'node:test'
import { AnswerError } from '../lib/instruments/contract'
import { BEING_BUILT } from '../lib/instruments/being-built'
import { amountParts, amountWords, isShown, listNotes, LISTS, measureNotes, WHOLE, rowNote, sectorsOf, type NamingCompanies, type NamingCompany } from '../lib/instruments/dependence'
import { formatInstrumentValue } from '../lib/instruments/format'
import { readDependencies, readCompanies } from '../lib/instruments/dependence-reader'
import { companyDependencies, companiesOf } from '../lib/instruments/dependence-source'
// The answers of the stub backend.
const { instrumentCompaniesFixture } = require('../../e2e/fixtures/instrument-companies.mjs') as { instrumentCompaniesFixture: (path: string, query?: URLSearchParams) => { status: number; body: unknown } | null } // eslint-disable-line @typescript-eslint/no-require-imports

/* What companies say they depend on: each amount in its own unit, and never more than the answer says. */

type Json = any // eslint-disable-line @typescript-eslint/no-explicit-any -- answers with whatever one test changes in them
const NORTH = 'country:qa-north'
const companies = (id: string, change: (body: Json) => void = () => {}, on = '') => { const body: Json = structuredClone(instrumentCompaniesFixture(`/v1/instruments/${id}/companies`, new URLSearchParams(`home=elsewhere${on && `&known_on=${on}`}`))!.body); change(body); return readCompanies(body, id) as NamingCompanies }
/** Those that sell a commodity, or owe in a currency. */
const naming = (id: string, change: (body: Json) => void = () => {}) => { const body: Json = structuredClone(instrumentCompaniesFixture(`/v1/instruments/${id}/companies`)!.body); change(body); return readCompanies(body, id) as NamingCompanies }
const OIL = 'commodity:qa-oil', MARK = 'currency:qa-mark'
const depends = (id: string, change: (body: Json) => void = () => {}) => { const body: Json = structuredClone(instrumentCompaniesFixture(`/v1/instruments/${id}/dependencies`)!.body); change(body); return readDependencies(body, id) }
const first = (body: Json) => body.measures[0].companies[0]
/** What is not known to the page is told to the log, and never thrown. */
function logged<T>(run: () => T): { got: T; said: string[] } {
  const said: string[] = [], error = console.error
  console.error = (...words: unknown[]) => { said.push(words.join(' ')) }
  try { return { got: run(), said } } finally { console.error = error }
}

test('a foreign company has its share, its own amount in its own unit, and its document', () => {
  const { rows, all, more, reports, unusable, on } = companies(NORTH)
  assert.deepEqual([rows.length, all, more, reports, unusable, on], [184, 184, false, 548, 4, null])
  assert.deepEqual({ ...rows[7] }, {
    key: 'QAC008', name: 'Qa Phones Inc.', href: '/stocks/QAC008', sector: 'Technology', based: 'US', share: 15.47,
    amounts: [{ value: 64_377_000_000, unit: 'USD', is: null, of: 1 }], note: 'Includes Qa Harbour and Qa Strait',
    report: { form: '10-K', period: '2025-09', filed: '2025-10-31', href: 'https://www.sec.gov/Archives/edgar/data/qa/QAC008.htm' }, newer: false,
  })
  assert.equal(rows[3].amounts[0].unit, 'EUR')
  const without = rows.slice(-6)
  assert.ok(without.every(({ share }) => share === null) && rows.slice(0, -6).every(({ share }) => share !== null))
})

test('an amount is written in its own unit, never added to another, and says how it is counted', () => {
  assert.equal(amountWords([{ value: 15_470_000_000, unit: 'USD', is: 'carried', of: 1 }]), 'Carried at $15.47B')
  assert.equal(amountWords([{ value: 412_000_000, unit: 'USD', is: null, of: 3 }]), '$412M, one of 3 amounts')
  assert.equal(amountWords([{ value: 1_840_000_000, unit: 'USD', is: null, of: 1 }, { value: 1_610_000_000, unit: 'EUR', is: null, of: 1 }]), '$1.84B, also given as €1.61B')
  assert.equal(depends('QAL')!.measures[2].rows[0].amounts.length, 2)
  assert.equal(amountWords(depends('QAL')!.measures[2].rows[0].amounts), 'Carried at $15.47B, also given as €500M at face value, one of 3 amounts')
})

test('an amount alone has nothing after it, and what is read with one is apart from it', () => {
  assert.deepEqual(amountParts([{ value: 64_377_000_000, unit: 'USD', is: null, of: 1 }]), ['$64.38B', null])
  assert.deepEqual(amountParts([{ value: 1_840_000_000, unit: 'USD', is: null, of: 2 }, { value: 1_610_000_000, unit: 'EUR', is: null, of: 1 }]), ['$1.84B', 'One of 2 amounts, also given as €1.61B'])
})

test('the notes say whose reports they are, once, and only what is so', () => {
  const all = companies(NORTH), notes = listNotes(all)
  assert.deepEqual(notes, [
    'From 548 annual reports of companies on this site that file accounts in the US.', 'In 4 of them, sales by country could not be read.',
    'The last readable report of 12 more companies is too old to use.', 'Each company decides where a sale counts, for example where the customer is or where it produces.', '3 more companies that count sales there have no known home country.',
  ])
  const few = companies('country:qa-south', (body) => { body.reports = { ...body.reports, read: 1, tooOld: 0, refusedFigures: [] } })
  assert.deepEqual(listNotes(few).slice(0, 2), ['From 1 annual report of companies on this site that file accounts in the US.', 'Each company decides where a sale counts, for example where the customer is or where it produces.'])
  const cut = companies(NORTH, (body) => { body.measures[0].more = true; body.measures[0].homes.elsewhere = 230 })
  assert.ok(listNotes(cut).includes('184 of 230 companies are listed.'))
  for (const note of notes) assert.ok(note.split(' ').length <= 20, note)
  assert.ok(listNotes(companies(NORTH, (body) => { body.measures[0].homes.notKnown = 1 })!).includes('1 more company that counts sales there has no known home country.'))
})

test('a report too old, and a newer one that could not be read, are said where they matter', () => {
  const old = (tooOld: number) => listNotes(companies(NORTH, (body) => { body.reports.tooOld = tooOld })).filter((note) => /too old/.test(note))
  assert.deepEqual([0, 1, 1200].map(old), [[], ['The last readable report of 1 more company is too old to use.'], ['The last readable report of 1,200 more companies is too old to use.']])
  const { rows } = companies(NORTH)
  assert.deepEqual([rows[0], rows[4], rows[6], rows[1]].map(rowNote), ['Includes Qa Harbour, a special region', 'A newer report could not be read', 'Includes Qa Harbour and Qa Strait. A newer report could not be read', null])
  const past = depends('QARECOVER')!
  assert.deepEqual([past.report, past.old?.period, past.later?.filed, past.measures], [null, '2014-06', '2026-03-03', []])
  for (const id of ['QAQ', 'QAF', 'QAHIST']) assert.equal(depends(id)!.old, null, id)
})

test('parts of a figure that nothing is named by are said with those that are', () => {
  const words = 'Other places in the report are not listed.', [sales] = depends('QAQ')!.measures
  assert.ok(measureNotes(sales, 'USD').includes(words))
  assert.ok(!measureNotes(depends('QAGX')!.measures[0], 'USD').includes(words))
  const debt = depends('QAL', (body) => { body.measures[2].otherParts = true })!.measures[2]
  assert.ok(measureNotes(debt, 'USD').includes('Other currencies in the report are not listed.'))
  assert.ok(measureNotes({ ...sales, rows: [{ ...sales.rows[0], key: 'NVDA' }] }, 'USD').includes('Other parts in the report are not listed.'))
})

test('a word nobody knows yet leaves the page without an answer, and is never an error', () => {
  const why = logged(() => depends('QAHIST', (body) => { body.missing = 'report_in_the_post' }))
  assert.equal(why.got, null)
  assert.match(why.said.join(), /report_in_the_post/)
  const old = logged(() => companies(NORTH, (body) => { body.missing = 'reports_too_old'; body.reports = { ...body.reports, read: 0, tooOld: 1 }; body.measures = [] }))
  assert.deepEqual([old.got, old.said], [null, []], 'known, and the page of today')
  assert.equal(logged(() => depends('QAS', (body) => { for (const one of body.measures) one.state = 'whispered' })).got, null)
})

test('a share too small to round is still some', () => {
  const [row] = companies(NORTH, (body) => { body.measures[0].companies = [first(body)]; first(body).amounts[0].share = 0.0000003 }).rows
  assert.ok(row.share! > 0)
  assert.equal(formatInstrumentValue(row.share!, { kind: 'percent', part: true }), '<0.1%')
})

test('what is not listed is said, for a measure of one company too', () => {
  const [sales] = depends('QAQ', (body) => { body.measures[0].more = true })!.measures
  assert.equal(sales.more, true)
  assert.ok(measureNotes(sales, 'USD').includes('Only the largest are listed.'))
  assert.ok(!measureNotes(depends('QAQ')!.measures[0], 'USD').includes('Only the largest are listed.'))
})

test('the block needs five foreign companies, and an answer about them', () => {
  for (const [id, shown] of [[NORTH, true], ['country:qa-south', true], ['country:qa-isle', false], ['country:iceland', false], ['country:hungary', false]] as const) assert.equal(isShown(companies(id)), shown, id)
  assert.equal(isShown(null), false)
  const few = (count: number) => isShown(companies('country:qa-south', (body) => { body.measures[0].companies.length = count }))
  assert.deepEqual([4, 5].map(few), [false, true])
  assert.equal(isShown(companies('country:iceland', (body) => { body.measures[0].homes.elsewhere = 5 })), false, 'five rows, not a count of five')
  assert.equal(isShown(companies(NORTH, (body) => { body.missing = 'not_of_this_kind'; body.reports = null; body.measures = [] })), false)
})

test('a company is once in a sector, and the sectors are those there are', () => {
  const rows = companies('country:qa-south').rows
  assert.deepEqual(sectorsOf(rows), ['Basic Materials', 'Consumer Cyclical', 'Financial Services', 'Utilities'])
  assert.deepEqual(sectorsOf([{ sector: null } as NamingCompany]), [])
})

test('what the page has no word for is left out and logged', () => {
  const kind = logged(() => companies(NORTH, (body) => { first(body).amounts[0].amountIs = 'imagined' }))
  assert.equal(kind.got.rows[0].amounts[0].is, null)
  assert.match(kind.said.join(), /imagined/)
  const unit = logged(() => companies(NORTH, (body) => { first(body).amounts[0].unit = 'shares' }))
  assert.equal(unit.got.rows.length, 183)
  assert.match(unit.said.join(), /shares/)
  const missing = logged(() => companies(NORTH, (body) => { body.missing = 'eclipse'; body.measures = [] }))
  assert.equal(isShown(missing.got), false)
  assert.match(missing.said.join(), /eclipse/)
  const measure = logged(() => companies(NORTH, (body) => { body.measures.push({ ...body.measures[0], measure: 'staff' }) }))
  assert.equal(measure.got.rows.length, 184)
  assert.match(measure.said.join(), /staff/)
  assert.equal(companies(NORTH, (body) => { first(body).amounts[0].axis = 'galaxy' }).rows.length, 184)
  const own = logged(() => depends('QAQ', (body) => { body.measures[1].state = 'whispered'; body.measures.push({ measure: 'staff', state: 'stated', refused: [], more: false, instruments: [] }) }))
  assert.deepEqual(own.got!.measures.map(({ key }) => key), ['sales', 'debt'])
  assert.match(own.said.join(), /whispered.*staff/)
  const kinds = logged(() => depends('QAQ', (body) => { body.measures[0].instruments[0].instrument = { id: 'planet:mars', kind: 'planet', name: 'Mars', hasPage: true } }))
  assert.deepEqual([kinds.got!.measures[0].rows[0].name, kinds.got!.measures[0].rows[0].href], ['Mars', null])
  assert.equal(logged(() => depends('QAF', (body) => { body.refusedReport.reason = 'eaten' })).got!.later!.filed, '2026-03-03')
})

test('a link is opened only on the web', () => {
  assert.equal(logged(() => companies(NORTH, (body) => { first(body).report.documentUrl = 'javascript:alert(1)' })).got.rows[0].report.href, null)
  assert.equal(companies(NORTH, (body) => { first(body).homeCountry = null }).rows[0].based, null)
  assert.equal(companies(NORTH, (body) => { first(body).homeCountry = 'QQ' }).rows[0].based, null)
})

test('an answer of another shape is refused whole', () => {
  const broken: ((body: Json) => void)[] = [
    (body) => { body.instrument.id = 'country:other' }, (body) => { body.measures = null }, (body) => { first(body).amounts = [] }, (body) => { first(body).amounts[0].value = '64' }, (body) => { first(body).amounts[0].share = 1.2 },
    (body) => { first(body).amounts[0].share = -0.1 }, (body) => { first(body).report.periodEnd = '2025' }, (body) => { delete first(body).amounts[0].note }, (body) => { first(body).home = 'here' }, (body) => { body.measures[0].companies.reverse() },
    (body) => { body.reports = null }, (body) => { body.measures[0].companies[1].company.id = first(body).company.id }, (body) => { delete body.missing }, (body) => { delete body.reports.tooOld }, (body) => { delete first(body).refusedReport },
  ]
  for (const change of broken) assert.throws(() => companies(NORTH, change), (error) => error instanceof AnswerError, String(change))
  for (const change of [(body: Json) => { body.report = null }, (body: Json) => { body.measures[0].instruments = [] }, (body: Json) => { body.measures[2].instruments = body.measures[0].instruments }, (body: Json) => { body.measures = body.measures.slice(1) }, (body: Json) => { delete body.measures[0].otherParts }]) assert.throws(() => depends('QAQ', change), (error) => error instanceof AnswerError, String(change))
})

test('each way of having nothing is its own', () => {
  const states = (id: string) => depends(id)!.measures.map(({ key, state }) => [key, state])
  assert.deepEqual(states('QAQ'), [['sales', 'stated'], ['operating_profit', 'stated_otherwise'], ['debt', 'no_other_currency']])
  assert.throws(() => depends('QARECOVER', (body) => { body.lastReport = null }), AnswerError)
  assert.deepEqual(states('QAL'), [['sales', 'not_usable'], ['operating_profit', 'not_disclosed'], ['debt', 'stated']])
  const refused = depends('QAF')!, never = depends('QAHIST')!
  assert.deepEqual([refused.report, refused.later, refused.measures], [null, { filed: '2026-03-03', form: '20-F', href: 'https://www.sec.gov/Archives/edgar/data/qa/refused.htm' }, []])
  assert.deepEqual([never.report, never.later], [null, null])
  assert.deepEqual([depends('QAQ')!.currency, never.currency], ['USD', null])
  // It comes with the kind that it is.
  for (const kind of ['fund', 'country']) assert.equal(depends('QAHIST', (body) => { body.missing = 'not_of_this_kind'; body.instrument.kind = kind }), null)
  assert.equal(readCompanies({ instrument: { id: NORTH, kind: 'index', name: 'Qa' }, missing: 'not_of_this_kind', reports: null, measures: [] }, NORTH), null)
  assert.throws(() => depends('QAQ', (body) => { body.instrument.kind = 'fund' }), AnswerError)
  assert.equal(depends('QAQ')!.measures[0].unusable, true)
  assert.equal(depends('QAL')!.measures[2].unusable, false)
})

test('what a company depends on leads to its page when it has one', () => {
  const [sales] = depends('QAQ')!.measures
  assert.deepEqual(sales.rows.map(({ name, href, share }) => [name, href, share]), [['Qa South', '/countries/qa-south', 42.86], ['Qa North', '/countries/qa-north', 15.47], ['Qa Far Land', null, 6.9], ['Qa Isle', '/countries/qa-isle', null]])
  assert.deepEqual(depends('QAL')!.measures[2].rows.map(({ href }) => href), ['/currencies/euro', '/currencies/qa-crown', null])
  assert.equal(depends('QAQ', (body) => { body.measures[0].instruments[0].instrument = { id: 'NVDA', kind: 'company', name: 'NVIDIA', hasPage: true } })!.measures[0].rows[0].href, '/stocks/NVDA')
})

/* ---- What is asked ---- */

async function asking<T>(run: () => Promise<T>): Promise<{ got: T; asked: string[] }> {
  const asked: string[] = [], before = globalThis.fetch, base = process.env.BACKEND_BASE_URL, error = console.error
  process.env.BACKEND_BASE_URL = 'http://backend.test'
  console.error = () => {}
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const url = new URL(String(input instanceof Request ? input.url : input))
    asked.push(`${decodeURIComponent(url.pathname)}${url.search}`)
    const sent = instrumentCompaniesFixture(url.pathname, url.searchParams)!
    return new Response(JSON.stringify(sent.body), { status: sent.status, headers: { 'content-type': 'application/json' } })
  }) as typeof fetch
  try { return { got: await run(), asked } } finally { globalThis.fetch = before; console.error = error; if (base === undefined) delete process.env.BACKEND_BASE_URL; else process.env.BACKEND_BASE_URL = base }
}

test('a country asks for the companies based elsewhere, and nothing where there are too few or no answer', async () => {
  const many = await asking(() => companiesOf(NORTH, null))
  assert.deepEqual(many.asked, ['/v1/instruments/country:qa-north/companies?home=elsewhere'])
  assert.ok(many.got.state === 'ready' && many.got.data?.rows.length === 184)
  for (const id of ['country:iceland', 'country:hungary', 'country:qa-isle', 'country:qa-far']) assert.deepEqual((await asking(() => companiesOf(id, null))).got, { state: 'ready', data: null }, id)
  assert.equal((await asking(() => companiesOf('country:egypt', null))).got.state, 'failed')
})

test('a past day has what was known then, and only where the block is open today', async () => {
  const past = await asking(() => companiesOf(NORTH, '2015-06-30'))
  assert.ok(past.got.state === 'ready' && past.got.data?.rows.length === 4 && past.got.data.on === '2015-06-30', 'four then are said, though four today would not open it')
  const none = await asking(() => companiesOf(NORTH, '2010-06-30'))
  assert.ok(none.got.state === 'ready' && none.got.data?.rows.length === 0)
  assert.deepEqual((await asking(() => companiesOf(NORTH, '2005-01-03'))).got, { state: 'unkept', day: '2005-01-03' })
  for (const id of ['country:iceland', 'country:qa-far']) assert.deepEqual((await asking(() => companiesOf(id, '2005-01-03'))).got, { state: 'ready', data: null }, id)
})

test('a company sells a commodity, and is never said to earn from its price or to make it', () => {
  const all = naming(OIL), notes = listNotes(all)
  assert.deepEqual([all.by, all.rows.length, all.all, all.homeless, all.inOwnCurrency, all.unusable], ['commodity', 60, 60, 0, 0, 7])
  assert.deepEqual(notes, [
    'From 548 annual reports of companies on this site that file accounts in the US.', 'In 7 of them, sales by product could not be read.', 'The last readable report of 12 more companies is too old to use.', 'A company can sell what it bought from others.',
  ])
  const words = JSON.stringify([LISTS.commodity, notes, BEING_BUILT.commodity.companies.lead])
  assert.doesNotMatch(words, /\b(earn|produc(e|er|ed|es)|price|countr)/i)
  for (const note of [...notes, ...listNotes(naming(MARK), 'euros')]) assert.ok(note.split(' ').length <= 20, note)
  assert.ok(listNotes(naming(OIL, (body) => { body.measures[0].more = true; body.measures[0].count = 1230 })).includes('60 of 1,230 companies are listed.'))
})

test('a debt in a currency is in the unit it is stated in, and how many report in the currency is said once', () => {
  const all = naming(MARK), [drinks] = all.rows
  assert.deepEqual([all.by, all.rows.length, all.inOwnCurrency, all.unusable], ['currency', 14, 112, 9])
  assert.deepEqual(amountParts(drinks.amounts), ['Carried at $15.47B', 'Also given as €500M at face value, one of 3 amounts'])
  assert.equal(listNotes(all, 'euros').filter((note) => note === '112 companies report in euros, and debt in euros is not listed for them.').length, 1)
  assert.doesNotMatch(listNotes(all, 'euros').join(' '), /sale|sell|country/)
  const own = (count: number) => listNotes(naming(MARK, (body) => { body.reports.inOwnCurrency = count }), 'euros').filter((note) => /report(s)? in/.test(note))
  assert.deepEqual([own(1), own(0)], [['1 company reports in euros, and debt in euros is not listed for it.'], []])
  // The total can be that of a part of the company, so it is never all of its debt.
  assert.doesNotMatch(JSON.stringify([LISTS.currency, WHOLE.debt]), /\ball\b|total|whole/i)
})

test('each kind is ranked by its own measure, and an answer of another shape is refused', () => {
  assert.equal(naming(MARK, (body) => { body.measures.unshift({ ...body.measures[0], measure: 'sales' }) }).rows.length, 14)
  assert.equal(naming(OIL, (body) => { body.measures[0].measure = 'debt' }).rows.length, 0)
  for (const change of [(body: Json) => { delete body.reports.inOwnCurrency }, (body: Json) => { body.reports.inOwnCurrency = null }, (body: Json) => { delete body.measures[0].count }, (body: Json) => { body.instrument.kind = 'commodity' }]) assert.throws(() => naming(MARK, change), AnswerError, String(change))
  assert.equal(readCompanies({}, 'index:qa-prices'), null)
})

test('a commodity and a currency ask once, without a home, and have nothing under five companies', async () => {
  for (const [id, rows] of [[OIL, 60], [MARK, 14], ['commodity:qa-gold', 6]] as const) {
    const { got, asked } = await asking(() => companiesOf(id))
    assert.deepEqual(asked, [`/v1/instruments/${id}/companies`])
    assert.ok(got.state === 'ready' && got.data?.rows.length === rows, id)
  }
  for (const id of ['commodity:qa-corn', 'commodity:qa-coal', 'commodity:qa-ore', 'currency:qa-sen', 'currency:qa-broken', 'currency:qa-plain', 'currency:qa-refused', 'currency:qa-partial']) assert.deepEqual((await asking(() => companiesOf(id))).got, { state: 'ready', data: null }, id)
  assert.equal((await asking(() => companiesOf('commodity:qa-down'))).got.state, 'failed')
  assert.deepEqual((await asking(() => companiesOf('index:qa-prices'))).asked, [])
})

test('a company asks for its own, under any of its listings', async () => {
  const { got, asked } = await asking(() => companyDependencies('QAQ'))
  assert.deepEqual(asked, ['/v1/instruments/QAQ/dependencies'])
  assert.ok(got.state === 'ready' && got.data?.measures.length === 3)
  assert.deepEqual((await asking(() => companyDependencies('0005.HK'))).got, { state: 'ready', data: null })
  assert.deepEqual((await asking(() => companyDependencies('../x'))).asked, [])
})
