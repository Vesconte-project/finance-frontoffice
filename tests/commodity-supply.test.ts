import assert from 'node:assert/strict'
import test from 'node:test'
import { areaPlace } from '../lib/instruments/area-places'
import { creditOf } from '../lib/instruments/indicator'
import { amountUnit, balanceOf, countryViews, eachIs, hasStocks, hasTrade, hasUse, metaOf, placesOf, producerRows, stocksOf, tradeRows, workedOut, type Supply } from '../lib/instruments/commodity-supply'
import { readSupply } from '../lib/instruments/commodity-supply-reader'
import { nationalOf, supplyOf } from '../lib/instruments/commodity-supply-source'
import { GET } from '../app/api/instruments/[id]/national/route'
import { flowsOf, linesOf, openingOf, storageOf, withLines, type National } from '../lib/instruments/commodity-national'
import { readNational } from '../lib/instruments/commodity-national-reader'
import { bandRuns, timeOf } from '../lib/instruments/series'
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

/* ---------- A metal: what is mined or smelted, and what is left in the ground ---------- */

const views = (slug: string, change?: (body: Json) => void) => { const supply = has(slug, change); return countryViews(supply.output?.of ?? 'Qa maize', supply) }

test('a crop is drawn alike by a backend that says what is measured and by one that does not', () => {
  const said = (body: Json) => { body.measured = { output: { title: 'Qa maize: output of a crop year', concept: 'commodity_output' } }; body.reserves = null }
  for (const slug of ['qa-maize', 'qa-berries', 'qa-tubers', 'qa-chaff']) {
    assert.deepEqual(has(slug, said), has(slug), slug)
    assert.deepEqual(has(slug, (body) => { body.measured = {}; body.reserves = null }), has(slug), slug)
  }
  const [only, ...more] = views('qa-maize')
  assert.deepEqual([more.length, only.meta, only.note, only.list.name, only.map!.name, only.map!.value], [0, 'Share of world output, crop year 2026/27, projection', '', 'Countries that produce the most Qa maize', 'Qa maize output by country, on a map', 'Output'])
  assert.deepEqual(only.map!.unit, { kind: 'index', decimals: 1, after: ' million tonnes' })
})

test('a block has figures where the answer has some, whatever the commodity', () => {
  const blocks = (slug: string, change?: (body: Json) => void) => { const supply = has(slug, change); return [hasStocks(supply), hasUse(supply), hasTrade(supply)] }
  for (const slug of ['qa-maize', 'qa-berries', 'qa-fibre', 'qa-tubers', 'qa-chaff', 'qa-canes']) assert.deepEqual(blocks(slug), [true, true, true], slug)
  assert.deepEqual(blocks('qa-husks'), [true, true, false])
  for (const slug of ['qa-nuggets', 'qa-flakes', 'qa-ingots']) assert.deepEqual(blocks(slug), [false, false, false], slug)
  assert.deepEqual(blocks('qa-nuggets', (body) => { body.world[0].use = 4000 }), [false, true, false])
  assert.deepEqual(blocks('qa-nuggets', (body) => { body.world[1].stocksOfUse = 12 }), [true, false, false])
})

test('what is mined is said in the words of the answer, with its year, the rounding of the world and no decimal that says nothing', () => {
  const [made, kept] = views('qa-nuggets')
  assert.deepEqual([made.label, made.meta, made.note], ['Production', 'Share of world mine production, 2025, estimate', 'Nugget content. World total: 4,200 tonnes, rounded by the source. The rest includes countries without a figure.'])
  assert.deepEqual([made.map!.name, made.map!.value, made.list.name], ['Qa nuggets mine production by country, on a map', 'Mine production', 'Countries that produce the most Qa nuggets'])
  assert.deepEqual(made.list.rows[0], { key: 'AU', name: 'Australia', value: 21.4, basis: '900 tonnes' })
  assert.deepEqual([kept.label, kept.meta, kept.note], ['Reserves', 'Share of world reserves, latest', 'Nugget content. Latest edition, with data to 2025. World total: 71,000 tonnes, rounded by the source. The rest includes countries without a figure.'])
  assert.deepEqual([kept.list.rows[0].basis, kept.list.name, kept.map!.name], ['21,000 tonnes', 'Countries with the largest Qa nuggets reserves', 'Qa nuggets reserves by country, on a map'])
  // What the source did to its world is said once, in the block, and only of a world that it rounds.
  assert.equal(has('qa-nuggets').credit.words, 'Source: Qa Mine Office, Metals of the World.')
  assert.doesNotMatch(views('qa-nuggets', (body) => { delete body.reserves.world.roundedTo })[1].note, /rounded|World total/)
  const smelted = views('qa-ingots')
  assert.deepEqual(smelted.map(({ key, meta, note }) => [key, meta, note]), [['output', 'Share of world smelter production, 2025, estimate', 'World total: 73 million tonnes, rounded by the source.']])
  assert.deepEqual(smelted[0].list.rows.slice(0, 3).map(({ basis }) => basis), ['44 million tonnes', '4.2 million tonnes', '3.95 million tonnes'])
  // A world that is not rounded is not said to be, and a title of another form is said whole.
  assert.equal(views('qa-ingots', (body) => { delete body.countries.worldRoundedTo })[0].note, '')
  assert.equal(views('qa-ingots', (body) => { body.measured.output.title = 'Bars' })[0].meta, 'Share of world Bars, 2025, estimate')
})

test('a country without a figure stays in the list with its reason, before the rest, and is no zero', () => {
  const [made, kept] = views('qa-nuggets')
  assert.deepEqual(made.list.rows.slice(7), [{ key: 'US', name: 'US', value: null, missing: 'Withheld' }, { key: 'rest', name: 'Rest of the world', rest: true, value: 24, written: 'about 24%', basis: 'about 1,010 tonnes' }])
  assert.deepEqual(kept.list.rows.slice(7).map(({ key, value, missing }) => [key, value, missing]), [['US', null, 'Withheld'], ['KZ', null, 'Not available'], ['rest', 18.3, undefined]])
  assert.ok(!made.map!.places.some(({ key }) => key === 'US'))
  const why = (reason: string) => views('qa-nuggets', (body) => { body.countries.members.at(-1).output.why = reason })[0].list.rows[7].missing
  assert.deepEqual(['too_small', 'only_a_lower_limit', 'only_an_upper_limit'].map(why), ['Too small to show', 'Only a lower limit', 'Only an upper limit'])
  // One that has nothing left is not among those with the largest reserves, as one that makes nothing is not among producers.
  assert.ok(!views('qa-nuggets', (body) => { Object.assign(body.reserves.members.at(-1), { value: 0, share: 0, why: undefined }) })[1].list.rows.some(({ key }) => key === 'KZ'))
})

test('a figure that is not what its year is says so, and a rest lost in the rounding is too small to tell', () => {
  assert.equal(views('qa-nuggets')[0].list.rows.find(({ key }) => key === 'CA')!.basis, '520 tonnes, not marked as an estimate')
  const [made, kept] = views('qa-flakes')
  assert.deepEqual(made.list.rows.at(-1), { key: 'rest', name: 'Rest of the world', rest: true, value: null, missing: 'Too small to tell' })
  assert.deepEqual(kept.list.rows.slice(0, 2), [{ key: 'ZA', name: 'South Africa', value: 63000000 }, { key: 'RU', name: 'Russia', value: 12000000, basis: 'Estimate' }])
})

test('the rest is the figure of the source where it has one, and about as much as is left where it is worked out', () => {
  const last = (slug: string, change?: (body: Json) => void) => views(slug, change)[0].list.rows.at(-1)!
  assert.deepEqual([last('qa-ingots').basis, last('qa-ingots').value], ['13.4 million tonnes, not marked as an estimate, as published', 18.4])
  // With countries that come later in the list it is a sum of figures: neither published nor about.
  const rest = (change: Json) => last('qa-nuggets', (body) => { body.countries.orders[0].rest[6] = change }).basis
  assert.deepEqual([rest({ value: 1000, share: 23.8 }), rest({ value: 1000, share: 23.8, within: 50 })], ['1,000 tonnes', 'about 1,000 tonnes'])
  assert.deepEqual(['qa-maize', 'qa-nuggets', 'qa-flakes', 'qa-ingots'].map((slug) => workedOut(has(slug))), ['Shares, the rest of the world and stocks as % of use', 'Shares and the rest of the world', 'Shares', 'Shares'])
  const withheld = last('qa-ingots', (body) => { body.countries.orders[0].rest[5] = { value: null, share: null, why: 'withheld' } })
  assert.deepEqual([withheld.value, withheld.missing, withheld.basis], [null, 'Withheld', undefined])
  // Neither has a rest that is exact, or a list where every country has its figure, anything to say of those without one.
  const noted = (change: (body: Json) => void) => views('qa-nuggets', change)[0].note.includes('The rest includes')
  assert.deepEqual([noted(() => {}), noted((body) => { body.countries.orders[0].rest[6] = { value: 1000, share: 23.8 } }), noted((body) => { body.countries.members.pop() })], [true, false, false])
  assert.deepEqual([0.3, 1.6].map((share) => last('qa-nuggets', (body) => { body.countries.orders[0].rest[6] = { value: 60, share, within: 50 } }).written), ['<1%', 'about 2%'])
  // Where no country has a figure, the rest is still the one that the source gives.
  const bare = views('qa-nuggets', (body) => {
    Object.assign(body.countries, { members: body.countries.members.slice(-1), orders: [], rest: { output: { value: 1000, share: 23.8, published: true } } })
    Object.assign(body.reserves, { members: body.reserves.members.slice(-1), restAfter: [], rest: { value: 9000, share: 12.7, published: true } })
  })
  assert.deepEqual(bare.map(({ map, list }) => [map, list.rows.map(({ key, basis, missing }) => [key, basis ?? missing])]), [[null, [['US', 'Withheld'], ['rest', '1,000 tonnes, as published']]], [null, [['KZ', 'Not available'], ['rest', '9,000 tonnes, as published']]]])
  // One country over a world that is rounded has its amount, and no share.
  assert.deepEqual(views('qa-nuggets', (body) => { body.countries.members[0].output = { value: 4240, share: null } })[0].list.rows[0], { key: 'AU', name: 'Australia', value: null, missing: 'Not calculated', basis: '4,240 tonnes' })
})

test('reserves of a group of metals say so by name, and are amounts where the world has no total', () => {
  const [, kept] = views('qa-flakes')
  assert.deepEqual([kept.label, kept.meta, kept.note], ['Group reserves', 'Qa-group metals together, kilograms, latest', 'Metal content. Latest edition, with data to 2025. World total: only a lower limit.'])
  assert.deepEqual([kept.map!.name, kept.map!.value, kept.list.name], ['Qa-group metals together, reserves by country, on a map', 'Group reserves', 'Countries with the largest reserves, qa-group metals together'])
  assert.ok(!JSON.stringify(kept).includes('Qa flakes'))
  assert.deepEqual(kept.list.unit, { kind: 'index', decimals: 0, most: 1 })
  assert.deepEqual(kept.list.rows.slice(-2).map(({ key, value, missing }) => [key, value, missing]), [['US', null, 'Only a lower limit'], ['rest', null, 'Not available']])
  // With a total, they are parts of it.
  assert.equal(views('qa-flakes', (body) => { body.reserves.world = { value: 80000000 }; body.reserves.members[0].share = 78.8 })[1].meta, 'Qa-group metals together, share of world reserves, latest')
  // So is what is mined, in the same case.
  const [made] = views('qa-flakes', (body) => { Object.assign(body.world[1], { output: null, why: { output: 'withheld' } }); body.countries.world.output = null; delete body.countries.worldRoundedTo; for (const { output } of body.countries.members) output.share = null })
  assert.deepEqual([made.meta, made.note, made.list.rows[0].value], ['Mine production, kilograms, 2025, estimate', 'Flake content. World total: withheld.', 85000])
})

test('reserves of another shape are refused with the rest', () => {
  const wrong = (change: (reserves: Json) => void) => refused((body) => change(body.reserves), 'qa-nuggets')
  wrong((reserves) => { reserves.of = 'some' })
  wrong((reserves) => { reserves.restAfter.push({ value: 1, share: 1 }) })
  wrong((reserves) => { reserves.restAfter = Array(20).fill({ value: 1, share: 1 }) })
  wrong((reserves) => { reserves.members[8].why = 'other' })
  wrong((reserves) => { reserves.measured.concept = 'commodity_output' })
  wrong((reserves) => { delete reserves.unit.name })
  refused((body) => { body.measured.output = 'mined' }, 'qa-nuggets')
  refused((body) => { body.world[1].why = 'withheld' }, 'qa-nuggets')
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
    // What is wrong with the world leaves the weeks of the country.
    answer(200, { ...sent('qa-crude'), missing: null, world: 'none' })
    assert.equal((await nationalOf('commodity:qa-crude'))?.stocks.length, 2)
    answer(200, sent('qa-maize'))
    assert.equal(await nationalOf('commodity:qa-maize'), null)
  } finally { globalThis.fetch = fetched; console.error = log; if (url === undefined) delete process.env.BACKEND_BASE_URL; else process.env.BACKEND_BASE_URL = url }
})

/* ---------- The weeks and months of one country ---------- */

const weeksOf = (slug: string, change: (national: Json) => void = () => {}): National => { const body = sent(slug); change(body.national); return readNational(body)! }

test('a backend that does not know the weeks of a country has none, and neither has one that says so', () => {
  const older = sent('qa-crude')
  delete older.national
  assert.equal(readNational(older), null)
  assert.equal(readNational({ ...older, national: null }), null)
  assert.equal(readSupply(sent('qa-crude'), 'commodity:qa-crude'), null)
})

test('every week is drawn as sent, a missing one is a gap with no change, and zero is a figure', () => {
  const { stocks: [crude] } = weeksOf('qa-crude', ({ stocks: [one] }) => { one.points.at(-1).value = 0; one.weeks.at(-1).change = 0 }), view = storageOf(crude)
  assert.equal(view.series[0].points.at(-1)!.value, 0)
  assert.deepEqual(view.weeks.at(-1)!.values, [0])
  assert.deepEqual(crude.gaps, [{ from: '2026-11-07', to: '2026-11-19', reason: 'Not published', series: 'stocks' }])
  const gone = view.weeks.find(({ key }) => key === '2026-11-13')!
  assert.deepEqual([gone.values, gone.missing, gone.label, gone.name], [[null], 'Not known', 'Nov 13', 'Week to Nov 13, 2026'])
  assert.deepEqual(view.weeks.find(({ key }) => key === '2026-11-20')!.values, [null])
})

test('the usual range says how many years it holds, and nothing where there are too few', () => {
  const said = (change: (one: Json) => void) => storageOf(weeksOf('qa-crude', ({ stocks: [one] }) => change(one)).stocks[0]).note
  assert.match(said((one) => { one.usual = one.usual.filter(({ years }: Json) => years === 5) }), /same week in the 5 years before\.$/)
  assert.match(said((one) => { one.usual = [{ ...one.usual.at(-1), years: 4 }] }), /same week in 4 of the 5 years before\.$/)
  assert.match(said((one) => { one.usual.pop() }), /Not known for Dec 25, 2026\.$/)
  assert.doesNotMatch(said((one) => { one.usual = [] }), /[Uu]sual/)
})

test('nothing is shaded or read between two weeks with a range of their own', () => {
  const week = (date: string) => ({ date, low: 1, high: 2 }), days = ['2026-12-04', '2026-12-11', '2026-12-18', '2026-12-25', '2027-01-01'], points = days.map((date) => ({ time: timeOf(date), value: 1, date }))
  const runs = (own: readonly string[], gaps: Parameters<typeof bandRuns>[2] = []) => bandRuns(own.map(week), points, gaps).map((run) => run.length)
  assert.deepEqual(runs(days), [5])
  assert.deepEqual(runs([...days.slice(0, 2), ...days.slice(3)]), [2, 2])
  assert.deepEqual(runs(days.slice(3).concat()), [2])
  assert.deepEqual(runs(days, [{ from: '2026-12-12', to: '2026-12-17', reason: 'Not published' }]), [2, 3])
  assert.deepEqual(runs([days[0], days[2]]), [])
})

test('lines of one unit and one rhythm share a chart, and none is left out', () => {
  const [week, refineries] = flowsOf(weeksOf('qa-crude')), gas = flowsOf(weeksOf('qa-methane'))
  assert.deepEqual([week.meta, week.charts.map(({ series }) => series.length)], ['US, million barrels a day, average of each week', [4]])
  assert.deepEqual(gas.map(({ meta }) => meta), ['US, billion cubic feet, total of each month'])
  // Products of all kinds stand beside crude alone, and the page says so; by themselves there is nothing to say.
  assert.match(week.note, /Products supplied are of all oil products, not of crude alone\.$/)
  assert.doesNotMatch(flowsOf(weeksOf('qa-crude', (own) => { own.flows = own.flows.filter(({ key }: Json) => key === 'supplied') }))[0].note, /crude alone/)
  // A part of a capacity is on a scale of its own, and changes by points.
  assert.deepEqual([refineries.label, refineries.meta, refineries.charts[0].ranges[0].changes[0].unit], ['Refineries', 'US, share of refinery capacity, average of each week', 'points'])
  assert.equal(refineries.note, 'Part of the capacity of refineries in use in the United States, week.')
  const six = flowsOf(weeksOf('qa-crude', (own) => { own.flows.push({ ...own.flows[0], key: 'use', every: 'month', holes: undefined, breaks: undefined, points: own.flows[0].points.slice(0, 1).map((one: Json) => ({ ...one, date: '2026-10-01' })), ranges: [{ key: 'All', from: '2026-10-01', change: null }] }) }))
  assert.deepEqual(six.map(({ label, charts }) => [label, charts.map(({ series }) => series.length)]), [['By week', [4]], ['Refineries', [1]], ['By month', [1]]])
  assert.deepEqual(week.charts[0].ranges.at(-1)!.changes.map(({ series }) => series), ['production', 'imports', 'exports', 'supplied'])
})

test('an answer that is not the contract’s is refused, and never half drawn', () => {
  for (const change of [(own: Json) => { own.stocks[0].key = 'gold' }, (own: Json) => { own.stocks[0].points[3].value = null }, (own: Json) => { own.stocks[0].usual[0].low = 1e9 }, (own: Json) => { own.flows[0].every = 'day' }]) assert.throws(() => weeksOf('qa-crude', change), AnswerError)
})

test('a page carries the two ends of each line and says the same as with all of it, and the rest puts every point back', () => {
  const whole = weeksOf('qa-crude', ({ stocks: [one] }) => { one.usual.at(-1).years = 4 }), opening = openingOf(whole)
  assert.ok(opening.stocks.every(({ series, usual }) => series.points.length === 6 && usual.length <= 3) && opening.flows.every(({ series }) => series.points.length === 6))
  opening.stocks.forEach((one, at) => assert.equal(storageOf(one).note, storageOf(whole.stocks[at]).note))
  assert.deepEqual(flowsOf(opening).map(({ note, meta }) => [note, meta]), flowsOf(whole).map(({ note, meta }) => [note, meta]))
  assert.ok(JSON.stringify(opening).length < JSON.stringify(whole).length / 20)
  assert.deepEqual(withLines(opening.stocks, linesOf(whole, 'stocks')), whole.stocks)
  assert.deepEqual(withLines(opening.flows, linesOf(whole, 'flows')), whole.flows)
  assert.deepEqual(withLines(opening.flows, null), opening.flows)
})

test('the site’s own address sends the lines of one part, and says what went wrong', async (t) => {
  const url = process.env.BACKEND_BASE_URL, get = (id: string, search: string) => GET(new Request(`https://x.test/api/instruments/${encodeURIComponent(id)}/national${search}`), { params: Promise.resolve({ id }) })
  process.env.BACKEND_BASE_URL = 'https://backend.test'
  let status = 200, asked = 0, body = sent('qa-crude')
  t.mock.method(console, 'error', () => {})
  t.mock.method(globalThis, 'fetch', async () => { asked += 1; return Response.json(status === 200 ? body : {}, { status, headers: status === 429 ? { 'retry-after': '240' } : {} }) })
  try {
    for (const [part, keys] of [['stocks', ['stocks', 'strategicReserve']], ['flows', ['production', 'refineryUse', 'imports', 'exports', 'supplied']]] as const) {
      const came = await get('commodity:qa-crude', `?part=${part}`)
      assert.deepEqual([came.status, Object.keys(await came.json())], [200, [...keys]])
    }
    const count = asked
    for (const [id, search] of [['country:qa-north', '?part=stocks'], ['commodity:../x', '?part=stocks'], ['commodity:qa-crude', ''], ['commodity:qa-crude', '?part=all']]) assert.equal((await get(id, search)).status, 400, `${id} ${search}`)
    assert.equal(asked, count, 'nothing is asked')
    status = 429
    assert.equal((await get('commodity:qa-crude', '?part=stocks')).status, 429)
    status = 200
    body = sent('qa-maize')
    assert.equal((await get('commodity:qa-crude', '?part=stocks')).status, 502)
  } finally { if (url === undefined) delete process.env.BACKEND_BASE_URL; else process.env.BACKEND_BASE_URL = url }
})
