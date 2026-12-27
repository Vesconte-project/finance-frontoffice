import assert from 'node:assert/strict'
import test from 'node:test'
import { areaPlace } from '../lib/instruments/area-places'
import { creditOf } from '../lib/instruments/indicator'
import { amountUnit, balanceOf, eachIs, metaOf, placesOf, producerRows, stocksOf, tradeRows, type Supply } from '../lib/instruments/commodity-supply'
import { readSupply } from '../lib/instruments/commodity-supply-reader'
import { supplyOf } from '../lib/instruments/commodity-supply-source'
import { AnswerError } from '../lib/instruments/contract'
import { COUNTRY_PLACES } from '../lib/instruments/country-places'
// The answers of the stub backend.
const { instrumentCommoditySupplyFixture } = require('../../e2e/fixtures/instrument-commodity-supply.mjs') as { instrumentCommoditySupplyFixture: (path: string) => { status: number; body: unknown } | null } // eslint-disable-line @typescript-eslint/no-require-imports -- the tests compile to CommonJS

/* What the world makes, uses, stores and trades of a commodity: how the answer is read, and that no figure is ours. */

type Json = any // eslint-disable-line @typescript-eslint/no-explicit-any -- answers with whatever one test changes in them
const sent = (slug: string): Json => structuredClone(instrumentCommoditySupplyFixture(`/v1/instruments/commodity:${slug}/supply`)!.body)
const read = (slug: string, change: (body: Json) => void = () => {}) => { const body = sent(slug); change(body); return readSupply(body, `commodity:${slug}`) }
const has = (slug: string, change?: (body: Json) => void): Supply => read(slug, change)!
const refused = (change: (body: Json) => void, slug = 'qa-maize') => assert.throws(() => read(slug, change), AnswerError)

test('stocks are a part of a year’s use, for the world and without the area that holds the most, each beside its usual', () => {
  const body = sent('qa-maize'), { stats, columns, note } = stocksOf(has('qa-maize')), last = body.world.at(-1), other = body.withoutLargest.years.at(-1)
  assert.deepEqual(stats, [
    { key: 'world', label: 'World', value: last.stocksOfUse, missing: 'Not known', usual: { stocksOfUse: body.usual.stocksOfUse, years: 10 } },
    { key: 'without', label: 'World without China', value: other.stocksOfUse, missing: 'Not known', usual: { stocksOfUse: body.withoutLargest.usual.stocksOfUse, years: 10 } },
  ])
  assert.deepEqual(columns.map(({ label, values, line }) => [label, values[0], line]), body.world.map((year: Json, at: number) => [year.label, year.stocksOfUse, body.withoutLargest.years[at].stocksOfUse]))
  assert.deepEqual(columns.slice(-3).map(({ open }) => open), [undefined, 'estimate', 'projection'])
  assert.equal(note, `China is projected to hold ${body.largestHolder.share}% of the world’s stocks at the end of 2026/27. Usual is the middle of the 10 years before. Hollow columns and the dashed end of the line are estimates and projections.`)
})

test('what the largest holder has is said of its year, and as a fact only of a year that is over', () => {
  const first = (slug: string, state?: string) => stocksOf(has(slug, (body) => { if (state) body.world.at(-1).state = state })).note.split('. ')[0]
  assert.equal(first('qa-berries'), 'The European Union is projected to hold 36.0% of the world’s stocks at the end of 2026/27')
  assert.equal(first('qa-maize', 'estimate'), 'China is estimated to hold 59.6% of the world’s stocks at the end of 2026/27')
  assert.equal(first('qa-fibre'), 'The US held 37.0% of the world’s stocks at the end of 2026/27')
  for (const slug of ['qa-maize', 'qa-berries', 'qa-fibre', 'qa-canes']) for (const state of ['past', 'estimate', 'projection']) assert.ok(first(slug, state).split(' ').length <= 20, first(slug, state))
})

test('a note speaks of hollow columns and dashed ends only where some are drawn', () => {
  const none = (body: Json) => { for (const year of [...body.world, ...(body.withoutLargest?.years ?? [])]) Object.assign(year, { closingStocks: null, stocksChange: null, stocksOfUse: null }) }
  assert.doesNotMatch(stocksOf(has('qa-maize', none)).note, /[Hh]ollow|dashed/)
  assert.match(balanceOf(has('qa-maize', none)).note, /^The dashed ends of the lines are estimates and projections\. The change/)
  assert.match(balanceOf(has('qa-maize')).note, /^The dashed ends of the lines and hollow columns are estimates and projections\. The change/)
  assert.match(balanceOf(has('qa-fibre')).note, /^The change is/)
  assert.match(stocksOf(has('qa-tubers')).note, /Hollow columns are estimates and projections\.$/)
})

test('the largest holder is whoever the answer names, and a world without one large holder has one line', () => {
  assert.equal(stocksOf(has('qa-berries')).stats[1].label, 'World without the European Union')
  assert.match(stocksOf(has('qa-fibre')).note, /^The US held [^.]+\.0% of the world’s stocks at the end of 2026\/27\. Usual is the middle of the 10 years before\.$/)
  const alone = stocksOf(has('qa-tubers'))
  assert.deepEqual([alone.stats.length, alone.columns.some((column) => 'line' in column), /hold|held/.test(alone.note)], [1, false, false])
})

test('a year without stocks is missing with its reason, never a zero', () => {
  const husks = has('qa-husks'), { columns } = stocksOf(husks), { changes } = balanceOf(husks)
  assert.deepEqual(columns.at(-2), { key: '2025/26', label: '2025/26', values: [null], missing: 'Not known', open: 'estimate' })
  assert.deepEqual([changes.at(-1)!.values, changes.at(-1)!.missing], [[null], 'Not known'])
  assert.equal(husks.countries, null)
  assert.equal(stocksOf(has('qa-maize', (body) => { body.usual = null; body.withoutLargest.usual = null })).note.includes('Usual'), false)
})

test('stocks under zero have no part of use and say why, and their change keeps its size and its sign', () => {
  const body = sent('qa-canes'), supply = has('qa-canes'), { columns } = stocksOf(supply), { changes } = balanceOf(supply), at = body.world.findIndex((year: Json) => year.closingStocks < 0)
  assert.ok(at > 0 && body.countries.members[0].closingStocks.value < 0)
  assert.deepEqual([columns[at].values, columns[at].missing, columns[at].line, columns[at].lineMissing], [[null], 'Under zero', null, 'Under zero'])
  assert.equal(columns[at - 1].lineMissing, undefined)
  assert.equal(stocksOf(has('qa-canes', (one) => { one.withoutLargest.years[at].closingStocks = null })).columns[at].lineMissing, 'Not known')
  assert.deepEqual([changes[at].values[0], changes[at + 1].values[0]], [body.world[at].stocksChange, body.world[at + 1].stocksChange])
  assert.ok(changes[at].values[0]! < 0 && changes[at + 1].values[0]! > 0)
  assert.deepEqual(stocksOf(has('qa-canes', (one) => { const year = one.world.at(-1); year.closingStocks = -1; year.stocksOfUse = null })).stats[0], { key: 'world', label: 'World', value: null, missing: 'Under zero', usual: supply.usual })
})

test('the first producers and the rest of the world come as they were sent, with nothing added up here', () => {
  const body = sent('qa-maize'), supply = has('qa-maize'), order = body.countries.orders.find((one: Json) => one.measure === 'output'), rows = producerRows(supply, supply.countries!.producers)
  const of = (area: string) => body.countries.members.find((member: Json) => member.area === area)
  assert.deepEqual(rows.slice(0, -1).map(({ key, value }) => [key, value]), order.areas.slice(0, 7).map((area: string) => [area, of(area).output.share]))
  assert.deepEqual(rows.at(-1), { key: 'rest', name: 'Rest of the world', rest: true, value: order.rest[6].share, basis: `${order.rest[6].value.toFixed(1)} million tonnes` })
  assert.deepEqual(rows[0], { key: 'US', name: 'US', value: of('US').output.share, basis: '410.0 million tonnes' })
  // A figure changed in the answer is the one drawn: no share is worked out from the amounts.
  assert.equal(producerRows(supply, has('qa-maize', (one) => { one.countries.members[0].output.share = 77.7 }).countries!.producers)[0].value, 77.7)
  assert.equal(producerRows(supply, has('qa-maize', (one) => { one.countries.orders[0].rest[6].share = 66.6 }).countries!.producers).at(-1)!.value, 66.6)
})

test('only a country with a page is a link', () => {
  const all = ['qa-maize', 'qa-berries'].flatMap((slug) => has(slug).countries!.netExports.areas), href = (key: string) => all.find((area) => area.key === key)!.href
  assert.deepEqual([href('CN'), href('US'), href('VN'), href('EU')], ['/countries/china', undefined, undefined, undefined])
})

test('sellers stand before buyers, and the part of world trade is as it was sent', () => {
  const body = sent('qa-maize'), rows = tradeRows(has('qa-maize').countries!.netExports), order = body.countries.orders.find((one: Json) => one.measure === 'netExports')
  assert.deepEqual(rows.slice(0, -1).map(({ key }) => key).sort(), order.areas.slice(0, 8).sort())
  const values = rows.slice(0, -1).map(({ value }) => value!)
  assert.deepEqual(values, [...values].sort((a, b) => b - a))
  assert.ok(values[0] > 0 && values.at(-1)! < 0)
  const mexico = body.countries.members.find((member: Json) => member.area === 'MX').netExports
  assert.ok(mexico.share < 0)
  assert.deepEqual(rows.find(({ key }) => key === 'MX'), { key: 'MX', name: 'Mexico', href: '/countries/mexico', value: mexico.value, basis: `${Math.abs(mexico.share).toFixed(1)}% of world trade` })
  assert.deepEqual([rows.at(-1)!.key, rows.at(-1)!.value], ['rest', order.rest[7].value])
})

test('a measure that adds up to more than the world has amounts, and says that its shares are not worked out', () => {
  const chaff = has('qa-chaff'), rows = producerRows(chaff, chaff.countries!.producers), trade = tradeRows(chaff.countries!.netExports)
  assert.deepEqual([rows[0].value, rows[0].missing, rows[0].basis], [null, 'Not calculated', '410.0 million tonnes'])
  assert.deepEqual(rows.at(-1), { key: 'rest', name: 'Rest of the world', rest: true, value: null, missing: 'Not calculated' })
  assert.deepEqual([trade[0].value, trade[0].basis, trade.at(-1)!.missing], [81, undefined, 'Not calculated'])
})

test('nothing is left over where every area is in the list', () => {
  const all = has('qa-tubers', (body) => { for (const order of body.countries.orders) order.rest[order.rest.length - 1] = { value: 0, share: 0 } })
  assert.deepEqual([producerRows(all, all.countries!.producers).length, tradeRows(all.countries!.netExports).length], [3, 3])
  assert.equal(producerRows(has('qa-tubers'), has('qa-tubers').countries!.producers).at(-1)!.key, 'rest')
})

test('an area without a place on the map is named, and one with a page stands where its page puts it', () => {
  const { places, note } = placesOf(has('qa-tubers').countries!.producers)
  assert.deepEqual([places.map(({ key }) => key), note], [['NG', 'GH'], 'Not on the map: Kosovo.'])
  assert.deepEqual(areaPlace('GR'), { longitude: COUNTRY_PLACES.greece.longitude, latitude: COUNTRY_PLACES.greece.latitude })
  assert.deepEqual(areaPlace('BR'), { longitude: COUNTRY_PLACES.brazil.longitude, latitude: COUNTRY_PLACES.brazil.latitude })
  assert.deepEqual([areaPlace('XK'), areaPlace('constructor')], [null, null])
  assert.equal(placesOf(has('qa-maize').countries!.producers).note, null)
  // Every place is on the map, and none but the union is of a code that is no country's.
  for (let a = 65; a < 91; a++) for (let b = 65; b < 91; b++) { const at = areaPlace(String.fromCharCode(a, b)); if (at) assert.ok(at.longitude > -128 && at.longitude < 180 && at.latitude > -48 && at.latitude < 76, String.fromCharCode(a, b)) }
})

test('produced and used are two lines of crop years, never of dates, and the change in stocks is the one sent', () => {
  const body = sent('qa-maize'), supply = has('qa-maize'), { terms, lines, changes } = balanceOf(supply)
  assert.deepEqual(lines.map(({ label, date }) => [label, date]), [['Produced', undefined], ['Used', undefined]])
  assert.deepEqual(terms.slice(-2), [{ key: '2025/26', label: '2025/26', name: '2025/26, estimate', at: 23, open: true }, { key: '2026/27', label: '2026/27', name: '2026/27, projection', at: 24, open: true }])
  assert.deepEqual([lines[0].values['2026/27'], lines[1].values['2026/27']], [body.world.at(-1).output, body.world.at(-1).use])
  assert.equal(changes.at(-1)!.values[0], body.world.at(-1).stocksChange)
  assert.notEqual(body.world.at(-1).stocksChange, Number((body.world.at(-1).output - body.world.at(-1).use).toFixed(3)))
})

test('the unit, its weight and the year are said in words', () => {
  assert.deepEqual(['qa-maize', 'qa-berries', 'qa-fibre'].map((slug) => eachIs(has(slug))), [null, 'Each is a bag of 60 kg.', 'Each is a bale of 480 lb, 217.7 kg.'])
  assert.deepEqual(['qa-maize', 'qa-fibre', 'qa-tubers'].map((slug) => metaOf(has(slug))), ['Million tonnes, crop year 2026/27, projection', 'Million bales, crop year 2026/27', 'Million tonnes, year 2025, projection'])
  // A small crop has one figure more, and an amount under it is not a zero.
  assert.deepEqual([amountUnit(has('qa-maize')), amountUnit(has('qa-tubers'))], [{ kind: 'index', decimals: 1 }, { kind: 'index', decimals: 2 }])
  const tiny = has('qa-tubers', (body) => { body.countries.members[2].output.value = 0.002 })
  assert.equal(producerRows(tiny, tiny.countries!.producers)[2].basis, 'under 0.01 million tonnes')
})

test('the credit is of the source that has the world, with its addresses', () => {
  assert.deepEqual(has('qa-maize').credit, {
    words: 'Source: Qa Farm Office, Crops of the World, CC BY 4.0. World total: our calculation.', changedOn: '2026-12-27',
    links: [{ label: 'Source of the figures', href: 'https://example.test/crops' }, { label: 'Licence', href: 'https://example.test/licence' }],
  })
  const updated = (updatedOn: unknown) => has('qa-maize', (body) => { for (const source of body.sources) source.updatedOn = updatedOn }).credit
  assert.equal(creditOf(updated('2026-12-09')), 'Source: Qa Farm Office, Crops of the World, CC BY 4.0. World total: our calculation. Updated on Dec 9, 2026.')
  assert.throws(() => updated(null))
  assert.deepEqual(has('qa-maize', (body) => { body.links[0].url = 'javascript:alert(1)'; body.links[1].kind = 'other' }).credit.links, [])
})

test('a commodity without such lines, or not read yet, has nothing', () => {
  assert.deepEqual([read('qa-weeds'), read('qa-seeds')], [null, null])
})

test('an answer of another shape is refused whole', () => {
  refused((body) => { body.world = 'none' })
  refused((body) => { body.world = [] })
  refused((body) => { body.world[3].label = body.world[4].label })
  refused((body) => { body.world[0].state = 'guess' })
  refused((body) => { delete body.world[0].stocksOfUse })
  refused((body) => { body.missing = 'other' })
  refused((body) => { body.countries.label = '2025/26' })
  refused((body) => { body.countries.orders[0].rest.pop() })
  refused((body) => { body.countries.orders[0].areas[0] = 'ZZ' })
  refused((body) => { body.withoutLargest.years[0].label = '1901/02' })
  refused((body) => { body.largestHolder = null })
  refused((body) => { body.sources = [] })
  refused((body) => { body.instrument.id = 'commodity:other' })
})

test('whatever goes wrong is told to the log, and the page has no supply', async () => {
  const fetched = globalThis.fetch, log = console.error, logged: string[] = [], url = process.env.BACKEND_BASE_URL
  process.env.BACKEND_BASE_URL = 'http://backend.test'
  console.error = (...words: unknown[]) => { logged.push(words.join(' ')) }
  const answer = (status: number, body: unknown) => { globalThis.fetch = async () => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } }) }
  try {
    answer(200, sent('qa-maize'))
    assert.equal((await supplyOf('commodity:qa-maize'))?.world.length, 25)
    answer(404, { detail: 'Not Found' })
    assert.equal(await supplyOf('commodity:qa-roots'), null)
    assert.equal(logged.filter((line) => line.startsWith('[supply]')).length, 0)
    answer(200, { ...sent('qa-maize'), world: 'none' })
    assert.equal(await supplyOf('commodity:qa-maize'), null)
    assert.ok(logged.some((line) => line.includes('[supply] commodity:qa-maize did not come: failed')))
  } finally { globalThis.fetch = fetched; console.error = log; if (url === undefined) delete process.env.BACKEND_BASE_URL; else process.env.BACKEND_BASE_URL = url }
})
