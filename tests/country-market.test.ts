import assert from 'node:assert/strict'
import test from 'node:test'
import { AnswerError } from '../lib/instruments/contract'
import { changeShade, countriesAsked, countriesHref, decisionMoves, marketDays, type MarketDaysAnswer } from '../lib/instruments/countries'
import { readCountriesMarket, readCountryMarket, readCountryRelated } from '../lib/instruments/country-market-reader'
import { markDate, stepOf } from '../lib/instruments/country'
import { COUNTRY_PLACES } from '../lib/instruments/country-places'
import { readCountryStudy } from '../lib/instruments/country-reader'
import { countriesMarket, countryMarket, countryRelated, findCountry } from '../lib/instruments/country-source'
import { forgetListedFunds } from '../lib/instruments/listed-funds'
import { onDay, type When } from '../lib/when'
// The answers of the stub backend.
const { instrumentCountriesFixture, instrumentCountriesRows, marketPoints } = require('../../e2e/fixtures/instrument-countries.mjs') as { instrumentCountriesFixture: (path: string, search?: URLSearchParams) => { status: number; body: unknown; headers?: Record<string, string> } | null; instrumentCountriesRows: () => Json[]; marketPoints: (slug: string, money?: string) => { date: string; value: number }[] } // eslint-disable-line @typescript-eslint/no-require-imports

/* The stock market of a country: how it is read, in which money, and what a backend without it becomes. */

type Json = any // eslint-disable-line @typescript-eslint/no-explicit-any -- answers with whatever one test changes in them
const sent = (path: string, query = ''): Json => structuredClone(instrumentCountriesFixture(`/v1/instruments/${path}`, new URLSearchParams(query))!.body)
const [NORTH, HUNGARY, EGYPT, NIGERIA, ISLE, VIETNAM] = ['qa-north', 'hungary', 'egypt', 'nigeria', 'qa-isle', 'vietnam'].map((slug) => `country:${slug}`)
const market = (id: string, money?: string) => readCountryMarket(sent(`${id}/study`, `line=market${money ? `&currency=${money}` : ''}`), id, money ?? null)
const WORLD = 'kind=country&figures=change_1d,change_1w,change_1m,change_1y,change_5y,output,population&dates=2026-12-25'
const listed = instrumentCountriesRows().map(({ id, name }) => ({ id, name }))
const world = (money = 'USD', change: (body: Json) => void = () => {}) => { const body = sent('values', `${WORLD}&currency=${money}`); change(body); return readCountriesMarket(body, money, listed) }
/** What goes to the server's log while something is read. */
function logged(read: () => void): string[] {
  const held = console.error, lines: string[] = []
  console.error = (...said: unknown[]) => { lines.push(said.join(' ')) }
  try { read() } finally { console.error = held }
  return lines
}

test('a page that lists a market reads it without a word to the log, and one that opens on it has it in the band', () => {
  assert.deepEqual(logged(() => { const read = readCountryStudy(sent(`${NORTH}/study`), NORTH)!; assert.equal(read.lines.length, 14); assert.equal(read.opens, null) }), [])
  assert.deepEqual(logged(() => {
    const { lines, figure, view, value, change, opens, line } = readCountryStudy(sent(`${NIGERIA}/study`), NIGERIA)!
    assert.deepEqual([lines, figure, view, line], [[], null, null, 'Qa Prices, without dividends'])
    assert.deepEqual([value!.value, value!.date, value!.unit], [marketPoints('nigeria').at(-1)!.value, '2026-12-24', { kind: 'index', decimals: 2 }])
    assert.equal(change!.period, 'since Dec 23, 2026')
    assert.equal(opens!.money, 'EUR')
  }), [])
})

test('a market says its index, what it counts and its own money', () => {
  const read = market(NORTH)!
  assert.deepEqual(read.follows, { name: 'Qa Prices', href: '/indices/qa-prices', fund: false })
  assert.deepEqual([read.missing, read.basis, read.money, read.own, read.context, read.apart], [null, 'without dividends', 'EUR', 'EUR', 'without dividends', null])
  assert.deepEqual(read.view!.ranges.map(({ key }) => key), ['1W', '1M', '6M', '1Y', '5Y', '10Y', 'All'])
  assert.deepEqual(read.view!.measures.map(({ label }) => label), ['Below high', 'Daily move'])
  assert.equal(market(HUNGARY)!.context, 'with dividends')
})

test('in another money the change says whose change it holds, and the level stays the published one', () => {
  const own = market(NORTH)!, read = market(NORTH, 'USD')!
  assert.equal(read.context, 'without dividends, in US dollars')
  assert.equal(read.apart, 'The change includes that of the euro against the US dollar. The latest level is the published one, the ones before it are converted.')
  assert.equal(read.value!.value, own.value!.value)
  assert.notEqual(read.view!.ranges[4].changes[0].value, own.view!.ranges[4].changes[0].value)
  assert.match(read.view!.measures[0].name, /without dividends, in US dollars$/)
  assert.match(read.view!.measures[1].name, /in US dollars$/)
  // The money it is asked in is its own: nothing to say.
  assert.equal(market(NORTH, 'EUR')!.apart, null)
  // Before the backend says whose money the index has, no money is named for it.
  const body = sent(`${NORTH}/study`, 'line=market&currency=USD'); delete body.follows.currency
  assert.match(readCountryMarket(body, NORTH, 'USD')!.apart!, /^The change includes that of its own currency against the US dollar\./)
})

test('a fund is named as a fund, with its own page and its price in the money it is read in', () => {
  const read = market(EGYPT, 'EUR')!
  assert.deepEqual(read.follows, { name: 'Qa Egypt Shares Fund', href: '/funds/QAEF', fund: true })
  assert.deepEqual(read.value!.unit, { kind: 'money', currency: 'EUR' })
  assert.equal(read.apart, 'The price of a fund in US dollars, not the country’s own index. The change includes that of the US dollar against the euro.')
  // In its own dollars no rate was applied.
  assert.equal(market(EGYPT)!.apart, 'The price of a fund in US dollars, not the country’s own index.')
  assert.equal(market(EGYPT, 'USD')!.apart, market(EGYPT)!.apart)
  // Its answer names no source.
  const body = sent(`${EGYPT}/study`, 'line=market'); delete body.sources
  assert.deepEqual(readCountryMarket(body, EGYPT, null)!.sources, [])
})

test('the name of a fund is a link only when its answer says that it has a page', () => {
  const of = (change: (follows: Json) => void) => { const body = sent(`${EGYPT}/study`, 'line=market'); change(body.follows); return readCountryMarket(body, EGYPT, null)!.follows!.href }
  assert.equal(of(() => {}), '/funds/QAEF')
  assert.equal(of((follows) => { follows.hasPage = false }), null)
  assert.equal(of((follows) => { delete follows.hasPage }), null)
})

test('a market whose change starts before the period does says since when, in the table and on the map', () => {
  assert.ok(world()!.map.bubbles.every(({ late }) => late === undefined))
  const read = world('USD', (body) => { body.rows.find((row: Json) => row.instrument === EGYPT && row.figure === 'change_1w').newest.from = '2026-12-04' })!, late = { '1W': 'since Dec 4, 2026' }
  assert.deepEqual(read.groups.flatMap(({ rows }) => rows).filter((row) => row.late).map(({ id, late }) => [id, late]), [[EGYPT, late]])
  assert.deepEqual(read.map.bubbles.filter((bubble) => bubble.late).map(({ name, late }) => [name, late]), [['Qa Egypt', late]])
})

test('a fund whose prices are not right has no figures now, on its page and among the others', async () => {
  const wrong = (url: URL) => (url.searchParams.get('line') === 'market' || url.pathname.endsWith('/related') ? { status: 409, body: { detail: 'unavailable' } } : stub(url))
  await against(wrong, async () => {
    const read = await countryMarket(EGYPT, null)
    assert.deepEqual([read.state, read.state === 'ready' && read.data!.missing], ['ready', 'price_wrong'])
    assert.equal((await countryMarket(EGYPT, 'EUR')).state, 'ready')
    const around = await countryRelated(EGYPT, null)
    assert.deepEqual(around.state === 'ready' && around.data!.connections, [])
    assert.equal((await findCountry('egypt'))!.study!.lines.length > 0, true)
  })
  const row = (missing: string) => world('USD', (body) => { for (const one of body.rows) if (one.instrument === EGYPT && one.line === 'market') { Object.assign(one, { missing, newest: null, values: [null] }); delete one.currency } })!.groups.flatMap(({ rows }) => rows).find(({ id }) => id === EGYPT)!
  assert.deepEqual([row('adjusted_price_input_invalid').why, row('adjusted_price_input_invalid').changes['1Y']], ['Price being corrected', null])
  // An index without a price is not one that does not exist.
  assert.equal(row('no_source').why, 'No market figures')
  assert.equal(readCountryMarket({ ...sent(`${NORTH}/study`, 'line=market'), missing: 'no_source' }, NORTH, null)!.missing, 'no_figures')
  // No row, and no word of why: it is not said to have no index.
  const without = world('USD', (body) => { body.rows = body.rows.filter((row: Json) => !(row.instrument === EGYPT && row.line === 'market')) })!
  assert.ok(without.none.some(({ name }) => name === 'Qa Egypt'))
  assert.equal(without.map.bubbles.find(({ name }) => name === 'Qa Egypt')!.missing!['1Y'], 'No market figures')
  // A reason without words here takes nothing else with it.
  const other = world('USD', (body) => { for (const row of body.rows) if (row.instrument === EGYPT && row.line === 'market') Object.assign(row, { missing: 'something_new', newest: null, values: [null], currency: null }) })!
  assert.equal(other.groups.flatMap(({ rows }) => rows).find(({ id }) => id === EGYPT)!.why, 'No market figures')
  assert.equal(readCountryMarket({ ...sent(`${EGYPT}/study`, 'line=market'), missing: 'something_new' }, EGYPT, null)!.missing, 'no_figures')
})

test('a fund whose currency nobody has said keeps its changes, and its row says so without taking the others with it', () => {
  const nobody = (body: Json) => { body.follows.currency = null; delete body.currency; body.unit = { kind: 'money', currency: null }; body.value.unit = body.unit; return body }
  const own = readCountryMarket(nobody(sent(`${EGYPT}/study`, 'line=market')), EGYPT, null)!
  // Its changes are there, and its price is a number in no money.
  assert.deepEqual([own.missing, own.follows!.name, own.money, own.context, own.value!.unit], [null, 'Qa Egypt Shares Fund', null, 'with dividends', { kind: 'index', decimals: 2 }])
  assert.deepEqual(own.view!.ranges.map(({ changes }) => changes[0].value), market(EGYPT)!.view!.ranges.map(({ changes }) => changes[0].value))
  assert.equal(own.apart, 'The price of a fund, not the country’s own index. Its currency is not known.')
  const converted = { ...sent(`${EGYPT}/study`, 'line=market&currency=EUR'), missing: 'currency_unknown', value: null, change: null, series: [], ranges: [], measures: [] }
  assert.equal(readCountryMarket(converted, EGYPT, 'EUR')!.missing, 'currency_unknown')
  const read = world('USD', (body) => { for (const row of body.rows) if (row.instrument === EGYPT && row.line === 'market') Object.assign(row, { missing: 'currency_unknown', newest: null, values: [null] }) })!
  const row = read.groups.flatMap(({ rows }) => rows).find(({ id }) => id === EGYPT)!
  assert.deepEqual([row.why, row.changes['1Y']], ['Currency unknown', null])
  assert.equal(read.map.bubbles.find(({ name }) => name === 'Qa Egypt')!.missing!['1Y'], 'Currency unknown')
  assert.ok(read.groups[0].rows.some(({ changes }) => changes['1Y'] !== null))
  assert.deepEqual(readCountryRelated({ ...sent(`${EGYPT}/related`, 'currency=EUR'), own: { currency: 'EUR', missing: 'currency_unknown', change: null, line: null }, peers: [] }, EGYPT, 'EUR')!.connections, [])
})

test('no index and no rate are two answers, and an answer in another money than the one asked is refused', () => {
  assert.equal(market(ISLE)!.missing, 'no_index')
  const none = market(VIETNAM, 'USD')!
  assert.deepEqual([none.missing, none.view, none.value, none.own], ['no_rate', null, null, 'KRW'])
  assert.throws(() => readCountryMarket(sent(`${NORTH}/study`, 'line=market'), NORTH, 'USD'), AnswerError)
  for (const [field, value] of [['basis', 'sometimes'], ['value', { ...sent(`${NORTH}/study`, 'line=market').value, says: 'output' }], ['change', { ...sent(`${NORTH}/study`, 'line=market').change, basis: 'payouts' }]] as const) {
    assert.throws(() => readCountryMarket({ ...sent(`${NORTH}/study`, 'line=market'), [field]: value }, NORTH, null), AnswerError, field)
  }
  assert.throws(() => readCountryMarket({ ...sent(`${NORTH}/study`, 'line=market'), missing: 'fx_rates_unavailable' }, NORTH, null), /exchange rates/)
})

test('the markets of the world: with dividends apart, each with what it follows, and three words for three reasons', () => {
  const { groups, none, money, date, periods, missing } = world()!
  assert.deepEqual([money, date, missing, periods], ['USD', '2026-12-24', null, ['1D', '1W', '1M', '1Y', '5Y']])
  assert.deepEqual(groups.map(({ basis, rows }) => [basis, rows.map(({ name }) => name)]), [['without dividends', ['Qa Iceland', 'Qa Nigeria', 'Qa North', 'Qa Romania', 'Qa Vietnam']], ['with dividends', ['Qa Egypt', 'Qa Hungary']]])
  const of = (name: string) => groups.flatMap(({ rows }) => rows).find((row) => row.name === name)!
  assert.deepEqual([of('Qa Hungary').says, of('Qa Egypt').says, of('Qa North').says], ['Qa Paid, with dividends', 'Fund Qa Egypt Shares Fund, with dividends', 'Qa Prices'])
  assert.deepEqual([of('Qa Vietnam').why, of('Qa Vietnam').changes['1Y'], of('Qa Vietnam').date], ['No exchange rate', null, undefined])
  assert.deepEqual([of('Qa Romania').why, of('Qa Romania').changes['5Y']], [undefined, null])
  assert.equal(of('Qa Iceland').date, '2026-12-21')
  const late = world('USD', (body) => { for (const row of body.rows) if (row.missing === 'no_rate') row.missing = 'fx_rates_unavailable' })!
  assert.equal(late.groups[0].rows.find(({ name }) => name === 'Qa Vietnam')!.why, 'Rate not loaded')
  assert.ok(none.some(({ name }) => name === 'Qa South') && none.some(({ name }) => name === 'Qa Isle') && !none.some(({ name }) => name === 'Qa Vietnam'))
  assert.equal(groups.flatMap(({ rows }) => rows).length + none.length, listed.length, 'every country is somewhere, once')
  assert.notEqual(world('EUR')!.groups[1].rows[1].changes['1Y'], of('Qa Hungary').changes['1Y'])
})

test('the map has every country that has a place, coloured by its change, and says the reason of one without', () => {
  const read = world()!, { map } = read, of = (name: string) => map.bubbles.find((bubble) => bubble.name === name)!
  assert.deepEqual(map.bubbles.map(({ name }) => name).sort(), ['Qa Egypt', 'Qa Hungary', 'Qa Iceland', 'Qa Nigeria', 'Qa Romania', 'Qa Vietnam'])
  assert.deepEqual([of('Qa Vietnam').missing, of('Qa Romania').missing, of('Qa Hungary').missing], [Object.fromEntries(['1D', '1W', '1M', '1Y', '5Y'].map((key) => [key, 'No exchange rate'])), { '5Y': 'Not that old' }, {}])
  assert.deepEqual([of('Qa Hungary').marked, of('Qa Iceland').marked, of('Qa Iceland').date], [true, false, '2026-12-21'])
  assert.equal(of('Qa Nigeria').sizes.output[0], null, 'a market without an economy is there')
  // One without a place is told, and named under the map.
  assert.ok(map.unplaced.some(({ name }) => name === 'Qa North'))
  const bare = readCountriesMarket(sent('values', `${WORLD}&currency=USD`), 'USD', [...listed, { id: 'country:peru', name: 'Peru' }])!
  assert.deepEqual(bare.map.bubbles.find(({ key }) => key === 'peru')!.missing, Object.fromEntries(['1D', '1W', '1M', '1Y', '5Y'].map((key) => [key, 'No market figures'])))
})

test('a money without any rate is said once, and a backend that has no market yet is nothing', () => {
  assert.equal(world('USD', (body) => { body.missing = 'no_rate'; body.rows = [] })!.missing, 'no_rate')
  assert.equal(world('USD', (body) => { body.rows = body.rows.filter((row: Json) => row.line === null) }), null)
  assert.throws(() => world('USD', (body) => { body.rows.find((row: Json) => row.line === 'market').currency = 'EUR' }), AnswerError)
})

test('a change right on the edge of a step has the colour above it', () => {
  const { steps } = changeShade('1Y', 'in US dollars')
  assert.deepEqual([-15.01, -15, -0.01, 0, 15, 30].map((value) => stepOf(steps, value)), [0, 1, 1, 2, 3, 4].map((at) => steps[at][1]))
  assert.equal(stepOf(steps, null), 'missing')
})

test('the steps of a colour are the same on both sides of zero, and wider for a longer time', () => {
  for (const period of ['1D', '1W', '1M', '1Y', '5Y']) {
    const { steps } = changeShade(period, 'in US dollars')
    assert.deepEqual([steps.length, steps[1][0], -steps[0][0], steps[4][0]], [5, 0, steps[2][0], Infinity])
  }
  assert.ok(changeShade('1D', 'in US dollars').steps[2][0] < changeShade('1Y', 'in US dollars').steps[2][0])
  assert.deepEqual(changeShade('1Y', 'in US dollars').steps.map(([, , label]) => label), ['Below −15%', '−15% to 0%', '0% to 15%', '15% to 30%', 'Above 30%'])
})

test('related countries say their index, what theirs counts, and their part of the world', () => {
  const read = readCountryRelated(sent(`${NORTH}/related`), NORTH, null)!, of = (name: string) => read.connections.find((one) => one.name === name)!
  assert.equal(read.counted, 'without dividends, each in its own currency')
  assert.deepEqual(read.connections.map(({ name }) => name), ['Qa Iceland', 'Qa Romania', 'Qa Hungary', 'Qa Nigeria', 'Qa Egypt', 'Qa Vietnam'])
  assert.deepEqual([of('Qa Iceland').group, of('Qa Vietnam').group, of('Qa Egypt').group], ['Europe', 'Asia Pacific', 'Middle East, Africa'])
  assert.match(of('Qa Hungary').basis!, /^53 weeks, Qa Paid, with dividends$/)
  assert.match(of('Qa Iceland').basis!, /^53 weeks, Qa Small, to Dec 21, 2026$/)
  assert.match(of('Qa Egypt').basis!, /fund Qa Egypt Shares Fund/)
  const dollars = readCountryRelated(sent(`${NORTH}/related`, 'currency=USD'), NORTH, 'USD')!
  assert.equal(dollars.counted, 'without dividends, in US dollars')
  assert.ok(!dollars.connections.some(({ name }) => name === 'Qa Vietnam'), 'one without a rate has no tie')
  // Without an index there is nothing around it; a backend that says nothing of it yet is another thing.
  assert.deepEqual(readCountryRelated(sent(`${ISLE}/related`), ISLE, null)!.connections, [])
  assert.equal(readCountryRelated({ ...sent(`${NORTH}/related`), own: null, peers: [] }, NORTH, null), null)
})

test('the money of the page of all countries is in its address, and the market is one of its columns', () => {
  assert.deepEqual([countriesAsked({}).money, countriesAsked({ currency: 'EUR' }).money, countriesAsked({ currency: 'moon' }).money], ['USD', 'EUR', 'USD'])
  assert.equal(countriesAsked({ columns: 'market' }).set, 'Market')
  assert.equal(countriesHref({ ...countriesAsked({}), set: 'Market', money: 'EUR' }), '/countries?columns=market&currency=EUR')
  assert.equal(countriesHref(countriesAsked({}), 'currency=EUR'), '/countries')
})

test('each part of the world holds the countries that lie in it', () => {
  // West to east, south to north. Those on a border are named.
  const LANDS: Readonly<Record<string, readonly number[]>> = { Europe: [-25, 45, 34, 72], Americas: [-170, -30, -56, 72], 'Asia Pacific': [60, 180, -50, 55], 'Middle East, Africa': [-20, 60, -36, 33] }
  for (const [slug, { region, longitude, latitude }] of Object.entries(COUNTRY_PLACES)) {
    if (slug === 'russia') continue
    const [west, east, south, north] = LANDS[region]
    assert.ok(longitude >= west && longitude <= east && latitude >= south && latitude <= north, `${slug} in ${region}`)
  }
  assert.equal(COUNTRY_PLACES.russia.region, 'Europe')
})

test('every place is on the map once, in a part of the world', () => {
  const places = Object.entries(COUNTRY_PLACES)
  assert.ok(places.length >= 55)
  assert.equal(new Set(places.map(([, { code }]) => code)).size, places.length)
  assert.equal(new Set(places.map(([, { longitude, latitude }]) => `${longitude} ${latitude}`)).size, places.length)
  for (const [slug, { longitude, latitude, code }] of places) assert.ok(Math.abs(longitude) <= 180 && latitude < 72 && latitude > -56 && /^[A-Z]{3}$/.test(code), slug)
})

/** The site against a backend that answers in this way, and what it was asked. */
async function against(answer: (url: URL) => { status: number; body: unknown } | null, read: () => Promise<void>) {
  const held = globalThis.fetch, base = process.env.BACKEND_BASE_URL, asked: string[] = []
  process.env.BACKEND_BASE_URL = 'https://backend.test'
  globalThis.fetch = (async (input: string | URL | Request) => {
    const url = new URL(input instanceof Request ? input.url : String(input))
    asked.push(decodeURIComponent(url.pathname + url.search))
    if (url.pathname === '/v1/instruments/index') return Response.json({ items: instrumentCountriesRows() })
    const found = answer(url)
    return found ? Response.json(found.body, { status: found.status }) : Response.json({}, { status: 404 })
  }) as typeof fetch
  forgetListedFunds()
  try { await read() } finally { globalThis.fetch = held; process.env.BACKEND_BASE_URL = base }
  return asked
}
const stub = (url: URL) => instrumentCountriesFixture(decodeURIComponent(url.pathname), url.searchParams)

test('the backend of before has no market: its blocks wait, nothing fails, and the rest is as it was', async () => {
  const before = (url: URL) => {
    if (url.searchParams.get('line') === 'market' || url.searchParams.get('figures')?.includes('change_')) return { status: 422, body: { detail: 'No such line here.' } }
    if (url.pathname.endsWith('/related')) return { status: 200, body: { instrument: { id: NORTH, kind: 'country', name: 'Qa North' }, own: null, peers: [], pending: [] } }
    return stub(url)
  }
  await against(before, async () => {
    assert.deepEqual(await countryMarket(NORTH, null), { state: 'ready', data: null })
    assert.deepEqual(await countryMarket(NORTH, 'EUR'), { state: 'ready', data: null })
    assert.deepEqual(await countryRelated(NORTH, null), { state: 'ready', data: null })
    assert.deepEqual(await countriesMarket('USD'), { state: 'ready', data: null })
    assert.equal((await findCountry('qa-north'))!.study!.lines.length, 14)
  })
})

test('a money the backend does not count in is read in the first one, which is said', async () => {
  await against(stub, async () => {
    const own = await countryMarket(NORTH, 'CHF'), all = await countriesMarket('CHF'), around = await countryRelated(NORTH, 'CHF')
    assert.ok(own.state === 'ready' && own.data!.money === 'EUR')
    assert.ok(all.state === 'ready' && all.data!.money === 'USD')
    assert.ok(around.state === 'ready' && around.data!.counted.endsWith('own currency'))
  })
  await against(() => ({ status: 500, body: {} }), async () => { for (const one of [countryMarket(NORTH, null), countryRelated(NORTH, null), countriesMarket('USD')]) assert.equal((await one).state, 'failed') })
})

test('what a daily move leaves in doubt is said of a country as of any market', () => {
  const doubtful = (unknown: number) => { const body = sent(`${NORTH}/study`, 'line=market'); body.measures.find((one: Json) => one.key === 'usual_day').moves = { counted: 60, unknown }; return readCountryMarket(body, NORTH, null)!.view!.measures.find(({ label }) => label === 'Daily move')! }
  assert.match(doubtful(60).doubt!, /not known/)
  assert.equal(doubtful(3).doubt, undefined)
})

/* ---------- The largest days ---------- */

const NO_EVENTS = { rows: [], of: [], meetings: [], changes: [], rate: null, more: false, on: null, sources: [] }
const event = (date: string, name: string, kind: 'release' | 'rate_change' | 'meeting' = 'release', more: Partial<When> = {}): Json => ({ key: `${date} ${name}`, date, name, kind, when: onDay(date, more), figure: null })
const daysIn = (came: MarketDaysAnswer): Json => (came.state === 'ready' ? came.data : assert.fail(came.state))
const daysOf = (events: Json, change: (body: Json) => void = () => {}): Json => { const body = sent(`${NORTH}/study`, 'line=market'); change(body); return daysIn(marketDays(readCountryMarket(body, NORTH, null), events)) }

test('the largest days are drawn as sent, ten of each, with both dates of a step of more than a day', () => {
  const { best, worst } = sent(`${NORTH}/study`, 'line=market').largestDays, days = daysOf(null)
  assert.deepEqual([days.up.map(({ change }: Json) => change), days.down.map(({ change }: Json) => change)], [best, worst].map((side: Json[]) => side.map(({ value }) => value)))
  assert.deepEqual([days.up.length, days.down.length, days.market, days.counts], [10, 10, 'Qa Prices', 'Closes since Jan 2, 1990, without dividends, in euros'])
  assert.deepEqual([days.up.slice(0, 2).map(markDate), days.down.slice(0, 2).map(markDate)], [['Mar 17, 2020', 'Mar 1 – 4, 1996'], ['Mar 13 – 16, 2020', 'Nov 11 – 14, 2022']])
  const one = daysOf(null, ({ largestDays }) => { largestDays.best = [{ from: '2008-10-09', to: '2008-10-10', value: 4.1 }, { from: '1933-03-03', to: '1933-03-15', value: 3 }, { from: '2007-12-31', to: '2008-01-02', value: 2 }]; largestDays.since = '1928-01-03' })
  assert.deepEqual(one.up.map(markDate), ['Oct 10, 2008', 'Mar 3 – 15, 1933', 'Dec 31, 2007 – Jan 2, 2008'])
})

test('beside a day is what came out after the price before it, and a day nobody knows of says nothing', () => {
  const steps = ({ largestDays }: Json) => { largestDays.best = [{ from: '2020-03-13', to: '2020-03-16', value: 4 }, { from: '2019-06-03', to: '2019-06-04', value: 3 }, { from: '2021-06-03', to: '2021-06-04', value: 2 }] }
  const of = [{ kind: 'release', from: '2020-01-10', name: 'Qa', called: null, missing: null }, { kind: 'release', from: '2020-06-10', name: 'Qb', called: null, missing: null }, { kind: 'rate_change', from: '2015-01-02', name: 'Qc', called: null, missing: null }]
  const rows = [event('2020-03-13', 'On the day before'), event('2020-03-14', 'Qa prices'), { ...event('2020-03-16', 'Qa Reserve', 'rate_change'), figure: { text: '1.25%', small: null } }, { ...event('2020-03-16', 'Qa jobs'), figure: { text: '4.1%', small: null } }, { ...event('2020-03-16', 'Qa sales'), figure: { text: '9%', small: 'today', late: true } }, event('2020-03-16', 'Still to come', 'release', { state: 'to_come' }), event('2020-03-16', 'Never came', 'release', { state: 'due' })]
  const days = daysOf({ ...NO_EVENTS, of, rows }, steps)
  assert.deepEqual(days.up.map(({ title, quiet }: Json) => [title, quiet ?? false]), [['Qa prices, Qa Reserve rate to 1.25%, Qa jobs 4.1% and Qa sales', false], ['', false], ['No report recorded', true]])
  assert.deepEqual(days.notes, ['Beside each day, what came out: reports since Jan 10, 2020 and rate changes since Jan 2, 2015.', 'What came out after the close stands on its own day, and can only move the next one.'])
  // Where the older ones were not sent, they are not said to be known.
  assert.match(daysOf({ ...NO_EVENTS, of, rows, more: true }, steps).notes[0], /reports since Mar 13, 2020 and rate changes since Mar 13, 2020/)
  assert.deepEqual([daysOf(null, steps).notes, daysOf(null, steps).up[0].title], [[], ''])
})

test('a rate that is known only by the day it came into force says so, and no day before it is said to have had nothing', () => {
  const steps = ({ largestDays }: Json) => { largestDays.best = [{ from: '2008-10-07', to: '2008-10-08', value: 4 }, { from: '2008-10-14', to: '2008-10-15', value: 3 }, { from: '2009-03-02', to: '2009-03-03', value: 2 }] }
  const release = { kind: 'release', from: '2000-01-10', name: 'Qa', called: null, missing: null }, rate = { kind: 'rate_change', from: '1999-01-04', name: 'Qc', called: null, missing: null }
  const inForce = { ...event('2008-10-15', 'Qc', 'rate_change', { hourIs: 'starts_the_day' }), figure: { text: '3.75%', small: null } }
  const titles = (of: Json[], rows: Json[] = [inForce]) => daysOf({ ...NO_EVENTS, of, rows }, steps).up.map(({ title }: Json) => title)
  assert.deepEqual(titles([release, rate]), ['No report recorded', 'Qc rate to 3.75% in force', 'No report recorded'])
  assert.deepEqual(titles([rate]), ['', 'Qc rate to 3.75% in force', ''])
  assert.deepEqual(daysOf({ ...NO_EVENTS, of: [release, rate], rows: [inForce] }, steps).notes[1], '“In force” is the first day of a rate, which can be days after its decision.')
  // The words are explained only where a listed day has them.
  assert.deepEqual(daysOf({ ...NO_EVENTS, of: [release, rate], rows: [{ ...inForce, date: '2008-11-20' }] }, steps).notes.length, 1)
  // With the meetings of its bank from before it, a day without any had none, unless the next change has no meeting of its own.
  const meetings = { kind: 'meeting', from: '1999-01-07', name: 'Qc', called: null, missing: null }
  assert.deepEqual(titles([release, rate, meetings]), ['No report recorded', 'Qc rate to 3.75% in force', 'None recorded'])
  assert.deepEqual(titles([release, rate, meetings], [{ ...event('2008-10-08', 'Qc meeting', 'meeting'), figure: { text: '3.75%', small: null } }]), ['Qc meeting 3.75%', 'None recorded', 'None recorded'])
  assert.deepEqual(titles([release, rate, { ...meetings, from: '2009-01-01' }], []), ['No report recorded', 'No report recorded', 'None recorded'])
  assert.deepEqual(titles([release, rate, { ...meetings, name: 'Qd' }], []), ['No report recorded', 'No report recorded', 'No report recorded'])
  assert.deepEqual(titles([release], []), ['None recorded', 'None recorded', 'None recorded'])
})

/* ---------- Moves on rate decisions ---------- */

const movesOf = (body: Json, slug = NORTH): Json => { const came = decisionMoves(readCountryMarket(body, slug, null)); return came.state === 'ready' ? came.data : assert.fail(came.state) }

test('the moves on rate decisions are drawn as sent, beside those of the other days, with how many there are of each', () => {
  const body = sent(`${NORTH}/study`, 'line=market')
  body.decisionDays = { since: '2021-01-27', until: '2026-12-24', decisions: { usual: 1.234, days: 48, without: 0 }, others: { usual: 0.71, days: 1494, without: 0 }, largest: [{ from: '2022-06-15', to: '2022-06-16', value: -3.3 }, { from: '2024-05-31', to: '2024-06-03', value: 2.1 }] }
  const moves = movesOf(body)
  assert.deepEqual(moves.rows, [{ key: 'decisions', name: 'Decision days', basis: '48 days', value: 1.234 }, { key: 'others', name: 'Other days', basis: '1,494 days', value: 0.71 }])
  assert.deepEqual(moves.largest, [{ key: '2022-06-16', name: 'Jun 16, 2022', value: -3.3 }, { key: '2024-06-03', name: 'May 31 – Jun 3, 2024', value: 2.1 }])
  assert.deepEqual([moves.market, moves.counts, moves.note], ['Qa Prices', 'Since Jan 27, 2021, without dividends, in euros', 'The usual move is the middle one at the close, up or down, whether or not the rate changed. A small difference can be chance.'])
  assert.deepEqual(moves.sources.map(({ words, figures, ours }: Json) => [words, figures, ours]), [['Source: Yahoo Finance.', ['Moves on rate decisions'], ['Moves on rate decisions']], ['Source: Qa Reserve, calendar of its meetings.', ['Rate decision dates'], []]])
})

test('days left out for want of a price are counted, one in its own words', () => {
  const left = (decisions: number, others: number) => { const body = sent(`${NORTH}/study`, 'line=market'); body.decisionDays.decisions.without = decisions; body.decisionDays.others.without = others; return movesOf(body).note.split('chance.')[1].trim() }
  assert.deepEqual([left(0, 0), left(1, 0), left(0, 1), left(2, 1200)], ['', 'Left out for a missing price or a long closure: 1 decision day.', 'Left out for a missing price or a long closure: 1 other change.', 'Left out for a missing price or a long closure: 2 decision days and 1,200 other changes.'])
})

test('a market without them has no moves, and those that are not what the contract says fail alone', () => {
  assert.equal(movesOf(sent(`${HUNGARY}/study`, 'line=market'), HUNGARY), null)
  assert.deepEqual([decisionMoves(null), decisionMoves(market(ISLE))], [{ state: 'ready', data: null }, { state: 'ready', data: null }])
  for (const spoil of [(days: Json) => { days.decisions.usual = -1 }, (days: Json) => { days.others.days = 0 }, (days: Json) => { delete days.since }, (days: Json) => { days.largest[0].from = days.largest[0].to }, (days: Json) => { days.largest[0].to = '2020-01-02'; days.largest[0].from = '2020-01-01' }, (days: Json) => { days.others.usual = null }]) {
    const body = sent(`${NORTH}/study`, 'line=market')
    spoil(body.decisionDays)
    const said = logged(() => { const read = readCountryMarket(body, NORTH, null)!; assert.deepEqual([read.decisions, decisionMoves(read)], [{ state: 'failed' }, { state: 'failed' }]); assert.ok(read.view && read.days.state === 'ready') })
    assert.ok(said.length === 1 && said[0].startsWith('[country]'), said.join())
  }
})

test('what is left out over a hole is said, and the line is broken there', () => {
  const at = (holes: Json) => daysOf(null, ({ largestDays, series }) => { largestDays.holes = holes; series[0].holes = holes }), one = { from: '2014-12-18', to: '2015-05-13' }, other = { from: '2015-06-26', to: '2015-08-03' }
  assert.deepEqual(at([one]).notes, ['No prices between Dec 18, 2014 and May 13, 2015: the change over them is left out.'])
  assert.deepEqual(at([one, other]).notes, ['No prices between Dec 18, 2014 and May 13, 2015, nor between Jun 26, 2015 and Aug 3, 2015: the changes over them are left out.'])
  assert.deepEqual(at([one, other, { from: '2016-01-04', to: '2016-02-01' }]).notes, ['3 times there were no prices for more than two weeks: the changes over them are left out.'])
  assert.deepEqual(at([one]).gaps.map(({ from, to }: Json) => [from, to]), [['2014-12-19', '2015-05-12']])
  assert.deepEqual([at([]).notes, daysOf(null, ({ largestDays }) => { delete largestDays.holes }).notes], [[], []])
})

test('a long closure of the exchange is said with what is left out, and is no hole of the line', () => {
  const days = daysOf(null, ({ largestDays, series }) => { largestDays.holes = [{ from: '2015-06-26', to: '2015-08-03' }]; series[0].holes = [] })
  assert.deepEqual([days.notes, days.gaps], [['No prices between Jun 26, 2015 and Aug 3, 2015: the change over them is left out.'], []])
})

test('a hole of the line is days without prices, and a reading is broken where it says', () => {
  const body = sent('country:qa-harbor/study', 'line=market'), own = [{ from: '2014-12-18', to: '2015-09-01' }]
  for (const measure of body.measures) measure.holes = own
  const { gaps, measures } = readCountryMarket(body, 'country:qa-harbor', null)!.view!
  assert.deepEqual(gaps!.map(({ from, to, reason }) => [from, to, reason]), [['2014-12-19', '2015-05-12', 'No prices'], ['2015-06-27', '2015-08-02', 'No prices']])
  assert.ok(measures!.length > 1)
  for (const measure of measures!) assert.deepEqual(measure.gaps!.map(({ from, to }) => [from, to]), [['2014-12-19', '2015-08-31']], measure.key)
})

test('a backend without the days, a country without a market, and days that are not what the contract says', () => {
  assert.equal(daysIn(marketDays(market(HUNGARY), NO_EVENTS as Json)), null)
  assert.equal(daysIn(marketDays(null, null)), null)
  assert.deepEqual(daysIn(marketDays(readCountryMarket({ ...sent(`${NORTH}/study`, 'line=market'), missing: 'no_index' }, NORTH, null), null)), { missing: 'no_index', sources: [] })
  for (const spoil of [({ largestDays }: Json) => { largestDays.best[0].value = -1 }, ({ largestDays }: Json) => { largestDays.worst[0].from = largestDays.worst[0].to }, ({ largestDays }: Json) => { delete largestDays.since }, (body: Json) => { body.largestDays = 3 }, ({ largestDays }: Json) => { largestDays.holes = [{ from: '2015-05-13', to: '2014-12-18' }] }]) {
    const body = sent(`${NORTH}/study`, 'line=market')
    spoil(body)
    const said = logged(() => { const read = readCountryMarket(body, NORTH, null)!; assert.deepEqual([read.days, marketDays(read, null)], [{ state: 'failed' }, { state: 'failed' }]); assert.ok(read.view) })
    assert.ok(said.length === 1 && said[0].startsWith('[country]'), said.join())
  }
  assert.deepEqual(logged(() => { assert.ok(daysOf(null, ({ largestDays }) => { largestDays.next = 1 })) }), [])
})
