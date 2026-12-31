import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { GET as getLine } from '../app/api/instruments/[id]/place-line/route'
import { GET as getPlaces } from '../app/api/instruments/[id]/places/route'
import { AnswerError } from '../lib/instruments/contract'
import { NOT_YET } from '../lib/instruments/country-figures'
import { PLACES, roomRegions } from '../lib/instruments/country-rooms'
import { centreOf, nextPlace } from '../lib/instruments/outline-geometry'
import { OUTLINES, outlinesOf } from '../lib/instruments/outlines'
import { calledOf, foundIn, lineWords, leftOut, missingOf, placeIn, ranked, rentWords, rowsOf, shadeLimits, shadesOf, viewWords, withoutWords, type Place, type PlaceLevel, type PlacesView } from '../lib/instruments/regions'
import { readOpening, readPlaceLine, readPlaces } from '../lib/instruments/regions-reader'
import { countryRegions } from '../lib/instruments/regions-source'
// The answers of the stub backend.
const { instrumentPropertyFixture } = require('../../e2e/fixtures/instrument-property.mjs') as { instrumentPropertyFixture: (path: string, query: URLSearchParams) => { status: number; body: unknown } } // eslint-disable-line @typescript-eslint/no-require-imports

/* A country by region: what is read, what is written of it, and the outlines of its map. */

type Json = any // eslint-disable-line @typescript-eslint/no-explicit-any -- answers with whatever one test changes in them
const HOMES = 'country:qa-homes', sent = (id: string, end: string, query: Record<string, string> = {}): Json => structuredClone(instrumentPropertyFixture(`/v1/instruments/${id}/${end}`, new URLSearchParams(query)).body)
const places = (figure = 'net_arrivals', change: (body: Json) => void = () => {}, id = HOMES) => { const body = sent(id, 'places', { figure }); change(body); return readPlaces(body, id) as PlacesView }
const line = (place: string, figure: 'net_arrivals' | 'home_income' = 'net_arrivals', change: (body: Json) => void = () => {}) => { const body = sent(HOMES, 'study', { place, line: figure }); change(body); return readPlaceLine(body, HOMES, place, figure) }
const byId = (view: PlacesView, id: string) => view.places.find((place) => place.id === id)!

const codes = JSON.parse(readFileSync('tests/fixtures/region-codes.json', 'utf8')) as Record<string, Record<PlaceLevel, string[]>>
const fileOf = (country: string) => readFileSync(`lib/instruments/outlines/${country.toLowerCase()}.json`, 'utf8')

test('every outline is of a region in force, and every region of a country with a map has one', () => {
  for (const [country, { levels, size }] of Object.entries(OUTLINES)) {
    const file = JSON.parse(fileOf(country))
    assert.deepEqual([file.box[2], file.box[3]], [...size], country)
    assert.deepEqual(['nuts3', 'nuts2', 'municipality'].filter((level) => level in file), [...levels], country)
    for (const level of levels) assert.deepEqual(Object.keys(file[level]).sort(), [...codes[country][level]].sort(), `${country} ${level}`)
    for (const { only } of file.insets) for (const [level, id] of Object.entries(only)) assert.ok(id as string in file[level], `${country} ${id}`)
  }
})

test('an outline file is light, and is asked for by itself', () => {
  const asked = readFileSync('lib/instruments/outline-files.ts', 'utf8')
  for (const country of Object.keys(OUTLINES)) {
    assert.ok(Buffer.byteLength(fileOf(country)) <= 60_000, country)
    assert.match(asked, new RegExp(`${country}: \\(\\) => import\\('\\./outlines/${country.toLowerCase()}\\.json'\\)`))
  }
})

test('every outline names its source with a link, and none is of Eurostat', () => {
  for (const [country, { credit }] of Object.entries(OUTLINES)) {
    assert.ok(credit.length && credit.every(({ words, href }) => words && href.startsWith('https://')), country)
    assert.doesNotMatch(JSON.stringify(credit), /gisco|eurogeographics|eurostat/i, country)
  }
  assert.deepEqual(OUTLINES.DE.credit.slice(0, 2).map(({ words }) => words), ['© BKG (2026)', 'dl-de/by-2-0'])
  assert.deepEqual(OUTLINES.FI.credit.map(({ words }) => words), ['Statistics Finland, regions 2024, downloaded December 30, 2026', 'CC BY 4.0'])
  assert.deepEqual(OUTLINES.GB.credit.map(({ words }) => words), ['Source: Office for National Statistics licensed under the Open Government Licence v.3.0', 'Contains OS data © Crown copyright and database right 2026'])
  assert.deepEqual(OUTLINES.PT.credit.slice(0, 2).map(({ words }) => words), ['Direção-Geral do Território', 'CC BY 4.0'])
})

test('the place of late regions is drawn with as many of them as the country has, and with its map', () => {
  const sizes = Object.entries(codes).map(([country, levels]) => [country, (levels.nuts3 ?? levels.municipality ?? levels.census_region).length])
  assert.deepEqual(Object.values(PLACES).map(([...one]) => one).sort(), sizes.sort())
  for (const [id, [country, many]] of Object.entries(PLACES)) {
    const { view, many: has } = roomRegions(id)!, [level] = Object.keys(codes[country]).slice(-1) as PlaceLevel[]
    assert.deepEqual([has, view.places.length], [many, Math.min(many, 19)])
    assert.equal(outlinesOf(view)?.country ?? null, OUTLINES[country]?.levels.includes(level) ? country : null, id)
  }
  assert.equal(roomRegions('country:japan'), null)
})

test('a level without outlines has no map', () => {
  const of = (id: string, level: PlaceLevel, list = 'NUTS 2024') => outlinesOf({ level, codes: list, places: [{ id }] })
  assert.equal(of('PL911', 'nuts3'), null)
  assert.equal(of('DK011', 'nuts3'), null)
  assert.deepEqual(of('DK01', 'nuts2'), { ...OUTLINES.DK, country: 'DK' })
  assert.equal(of('E06000001', 'municipality', 'Local authorities 2026')?.country, 'GB')
  assert.equal(of('E06000001', 'municipality', 'Local authorities 2028'), null, 'the outlines of one list are not drawn for the places of another')
})

test('the regions of a year are read with what they lack', () => {
  const view = places()
  assert.deepEqual([view.level, view.period, view.unit, view.places.length, view.figures.length], ['nuts3', '2024', { kind: 'index', decimals: 1 }, 26, 5])
  assert.deepEqual([byId(view, 'PT150').value, byId(view, 'PT150').last, byId(view, 'PT150').parent], [null, '2019', 'PT15'])
  assert.deepEqual([byId(view, 'PT300').value, byId(view, 'PT300').last], [null, undefined])
  assert.equal('last' in places('net_arrivals', (body) => { body.places.find(({ value }: Json) => value !== null).lastYear = '2024-01-01' }).places.find(({ value }) => value !== null)!, false, 'one with a figure of the year needs no other year')
  assert.deepEqual([missingOf(byId(view, 'PT150')), missingOf(byId(view, 'PT300'))], ['Last in 2019', 'No figures'])
  assert.equal(viewWords(view), 'People who moved in less those who moved out, per 1,000 residents, 2024 · Smaller regions')
  assert.equal(viewWords(places('home_income')), 'After taxes, per person a year, 2024 · Larger regions')
  assert.deepEqual(places('home_income').unit, { kind: 'money', currency: 'EUR', decimals: 0 })
})

test('without a year that most regions have, none has a figure and each keeps its last year', () => {
  const view = places('unemployment_15_to_74')
  assert.deepEqual([view.period, view.sources, view.places.some(({ value }) => value !== null)], [null, [], false])
  assert.deepEqual(rowsOf(view.places).slice(0, 2).map(({ missing }) => missing), ['Last in 2015', 'Last in 2016'])
  assert.equal(viewWords(view), 'Without a job, of people aged 15 to 74 who work or look for work · Larger regions')
  assert.equal(shadesOf(view).size, 0)
  assert.equal(view.whole, null)
  assert.throws(() => places('unemployment_15_to_74', (body) => { body.places[0].value = 3 }), AnswerError)
})

test('a country without regions is still to come, and one without this measure has none', () => {
  assert.equal(readPlaces({ ...sent(HOMES, 'places'), missing: 'no_places' }, HOMES), NOT_YET)
  assert.equal(readPlaces({ ...sent(HOMES, 'places'), missing: 'no_source' }, HOMES), null)
})

test('an answer of another shape is refused whole', () => {
  const changes: ((body: Json) => void)[] = [
    (body) => { body.every = 'month' }, (body) => { body.unit.kind = 'percent' }, (body) => { body.level = 'nuts1' }, (body) => { body.places[1].id = body.places[0].id }, (body) => { body.figure = 'something' },
    (body) => { body.places[0].value = null }, (body) => { body.places[0].value = '3' }, (body) => { body.places = [] }, (body) => { body.instrument.id = 'country:other' }, (body) => { body.date = '2024-03-01' },
  ]
  changes.forEach((change, at) => assert.throws(() => places('net_arrivals', change), AnswerError, `change ${at}`))
  assert.throws(() => places('home_income', (body) => { body.basis = 'constant_prices' }), AnswerError)
  assert.throws(() => line('PT150', 'net_arrivals', (body) => { body.place.id = 'PT1A0' }), AnswerError)
  assert.throws(() => line('PT150', 'net_arrivals', (body) => { body.series[0].key = 'PT1A0' }), AnswerError)
})

test('a measure and a mark that are not known here do no harm', () => {
  const view = places('net_arrivals', (body) => { body.figures.push({ key: 'something_new', level: 'nuts3', unit: { kind: 'count', currency: null } }); body.places[0].marks = ['something_new'] })
  assert.equal(view.figures.length, 5)
  assert.deepEqual(view.places[0].marks, ['other'])
})

const ADD_UP = 'The regions do not add up to the country'

test('a line keeps its missing years open and says what its source marked', () => {
  const lisbon = line('PT1A0')
  assert.deepEqual(lisbon.gaps, [{ from: '2020', to: '2020', series: 'own', reason: ADD_UP }, { from: '2022', to: '2022', series: 'own', reason: ADD_UP }])
  assert.equal(lineWords(lisbon), 'This region was drawn in 2024, in place of Qa Region 170. Earlier years are worked out by the source.')
  assert.equal(lineWords({ redrawn: null, marks: [{ date: '2023', marks: ['estimate'] }, { date: '2024', marks: ['estimate', 'provisional'] }] }), 'Estimate: 2023 and 2024. Provisional: 2024.')
  assert.equal(lineWords({ redrawn: null, marks: ['2014', '2015', '2016', '2017', '2018'].map((date) => ({ date, marks: ['estimate'] as const })) }), 'Estimate: 5 years from 2014 to 2018.')
  assert.deepEqual([line('PT300').points, line('PT300').name], [[], 'Qa Region 300'])
})

test('the whole country keeps its own missing years, and neither line is stopped by those of the other', () => {
  const both = line('PT1A0', 'net_arrivals', (body) => { body.series[1].points = body.series[1].points.filter(({ date }: Json) => date !== '2018-01-01'); body.series[1].holes = [{ from: '2017-01-01', to: '2019-01-01' }] })
  assert.deepEqual([both.whole?.name, both.whole?.points.find(({ date }) => date === '2022')], ['Qa Homes', { date: '2022', value: 6.4 }])
  assert.deepEqual(both.gaps.map(({ series, from }) => [series, from]), [['own', '2020'], ['own', '2022'], ['whole', '2018']])
  assert.deepEqual([both.whole?.breaks, both.breaks], [['2022'], undefined], 'and its own new way of counting')
  assert.equal(line('PT1A0', 'net_arrivals', (body) => { body.series.length = 1 }).whole, null)
})

test('a hole of several years has the reason of each', () => {
  const gaps = (empty: Json[]) => line('PT1A0', 'net_arrivals', (body) => {
    body.series[0].points = body.series[0].points.filter(({ date }: Json) => date < '2018' || date > '2023'); body.series[0].holes = [{ from: '2017-01-01', to: '2023-01-01' }]; body.place.emptyYears = empty
  }).gaps.map(({ from, to, reason }) => [from, to, reason])
  assert.deepEqual(gaps([{ date: '2019-01-01', reason: null }, { date: '2020-01-01', reason: 'places_do_not_add_up' }, { date: '2021-01-01', reason: 'places_do_not_add_up' }, { date: '2022-01-01', reason: 'not_compared' }]),
    [['2018', '2018', 'No figures'], ['2019', '2019', 'Not published'], ['2020', '2021', ADD_UP], ['2022', '2022', 'Not compared with the country yet']])
  assert.deepEqual(gaps([]), [['2018', '2022', 'No figures']])
  assert.throws(() => gaps([{ date: '2020-01-01', reason: 'another' }]), AnswerError)
})

test('the country has its figure of the same year, and a year after that of the map says why it is not there', () => {
  const view = places('net_arrivals', (body) => { body.emptyYears.push({ date: '2025-01-01', reason: 'places_do_not_add_up' }, { date: '2026-01-01', reason: 'places_do_not_add_up' }) })
  assert.deepEqual(view.whole, { name: 'Qa Homes', value: 6.6, marks: [] })
  assert.equal(leftOut(view), '2025, 2026: the regions do not add up to the country.')
  assert.equal(leftOut(places()), null, 'the earlier ones are said under the line')
  assert.equal(places('net_arrivals', (body) => { body.whole = null }).whole, null)
})

test('a number of nights has the six digits that its line has', () => {
  const view = places('short_let_nights', (body) => { body.places[0].value = 7_056_062; body.places[1].value = 1_458_885; body.places[2].value = 1_458_895; body.whole.value = 52_148_765 })
  assert.deepEqual([...view.places.slice(0, 3).map(({ value }) => value), view.whole?.value], [7_056_060, 1_458_880, 1_458_900, 52_148_800], 'one that is half way goes to the even one, as in the line')
  const body = sent(HOMES, 'study', { place: 'PT111', line: 'short_let_nights' })
  body.series[0].points.at(-1).value = 1_458_885
  assert.equal(readPlaceLine(body, HOMES, 'PT111', 'short_let_nights').points.at(-1)?.value, 1_458_880)
})

test('a first measure without words or without figures here gives its place to the next one', () => {
  const change = (figure: string | null, missing: string | null, keys: string[]) => { const body = sent(HOMES, 'places'); return readOpening({ ...body, figure, missing, figures: keys.map((key) => ({ key })) }, HOMES) }
  assert.deepEqual(change('something_new', null, ['something_new', 'home_income', 'net_arrivals']), { view: null, next: ['home_income', 'net_arrivals'] })
  assert.deepEqual(change('net_arrivals', 'no_source', ['net_arrivals', 'home_income']), { view: null, next: ['home_income'] })
  assert.equal(change(null, 'no_places', []).view, NOT_YET)
  assert.equal(change('something_new', null, ['something_new']).view, NOT_YET, 'its words are still to come')
})

const place = (id: string, value: number | null, parent: string | null = null): Place => ({ id, name: id, parent, value, marks: [] })

test('the highest is first, and those without a figure are last and can be chosen', () => {
  const all = [place('b', null), place('c', -1), place('a', null), place('d', 5)]
  assert.deepEqual(ranked(all).map(({ id }) => id), ['d', 'c', 'a', 'b'])
  assert.deepEqual(ranked([place('a', null), { ...place('b', null), last: '2019' }]).map(({ id }) => id), ['b', 'a'], 'the one with a line before the one without')
  assert.deepEqual(rowsOf(all).at(-1), { key: 'b', name: 'b', value: null, selectable: true, missing: 'No figures' })
})

const by = (figure: 'net_arrivals' | 'short_let_nights', values: readonly (number | null)[]) => ({ figure, unit: figure === 'net_arrivals' ? { kind: 'index', decimals: 1 } as const : { kind: 'count' } as const, places: values.map((value, at) => place(`p${at}`, value)) })
const shaded = (figure: 'net_arrivals' | 'short_let_nights', ...values: (number | null)[]) => [...shadesOf(by(figure, values)).values()]

test('each shade has as many regions as another, equal values have one, and none is given without a figure', () => {
  assert.deepEqual(shaded('short_let_nights', 0, 1, 2, 3, 4, 5, 6, 7, 8, 1_000, null), ['s0', 's0', 's1', 's1', 's2', 's2', 's4', 's4', 's6', 's6'])
  assert.equal(new Set(shaded('short_let_nights', 2, 2, 2)).size, 1)
})

test('a few regions go from the lightest to the darkest too', () => {
  assert.deepEqual(shaded('short_let_nights', 1, 9), ['s0', 's6'])
  assert.deepEqual(shaded('short_let_nights', 1, 5, 9), ['s0', 's2', 's6'])
  assert.deepEqual([shaded('short_let_nights', 1, 3, 5, 9)[0], shaded('short_let_nights', 1, 3, 5, 9)[3]], ['s0', 's6'])
})

test('a change is split at zero: another family under it, as strong at the same distance, and none for zero', () => {
  assert.deepEqual(shaded('net_arrivals', -9, -5, -1, 0, 1, 5, 9), ['n6', 'n2', 'n0', 'zero', 's0', 's2', 's6'])
  assert.deepEqual(shaded('net_arrivals', -0.04, 3, 8), ['zero', 's0', 's6'], 'one that is written as zero is one')
  assert.deepEqual(shaded('net_arrivals', -5, -4, -3, -2, -1), ['n6', 'n4', 'n2', 'n1', 'n0'])
  assert.deepEqual(shaded('net_arrivals', 1, 2, 3, 4, 5), ['s0', 's1', 's2', 's4', 's6'])
})

test('the legend has the two ends of each shade, from the lowest to the highest', () => {
  const words = (view: ReturnType<typeof by>) => shadeLimits(view, shadesOf(view)).map(({ shade, says }) => `${shade} ${says}`)
  assert.deepEqual(words(by('net_arrivals', [-9, -8, -5, -1, 0, 1, 5])), ['n6 −9.0 to −8.0', 'n2 −5.0', 'n0 −1.0', 'zero 0.0', 's0 +1.0', 's2 +5.0'])
  assert.deepEqual(words(by('short_let_nights', [900, 12_345, 677_390, 7_785_542])), ['s0 900', 's1 12.3K', 's4 677.4K', 's6 7.8M'])
})

test('two shades never read alike: the ends have as many digits as tell them apart, and figures written alike have one shade', () => {
  const words = (view: ReturnType<typeof by>) => shadeLimits(view, shadesOf(view)).map(({ says }) => says)
  assert.deepEqual(words(by('short_let_nights', [900, 1_190_000, 1_214_000])), ['900', '1.19M', '1.21M'])
  assert.deepEqual(words(by('short_let_nights', [1_214_010, 1_214_020])), ['1,214,010', '1,214,020'])
  assert.deepEqual(words(by('net_arrivals', [2.01, 2.04, 3])), ['+2.0', '+3.0'])
  assert.deepEqual(shaded('net_arrivals', 2.01, 2.04), ['s2', 's2'])
})

test('a chosen region is found again in a measure of another size', () => {
  const small = [place('PT111', 1, 'PT11'), place('PT112', 9, 'PT11'), place('PT150', 4, 'PT15')], large = [place('PT11', 3), place('PT15', 2)]
  assert.equal(placeIn(small, { id: 'PT150', parent: 'PT15' }).id, 'PT150')
  assert.equal(placeIn(large, { id: 'PT150', parent: 'PT15' }).id, 'PT15')
  assert.equal(placeIn(small, { id: 'PT11', parent: 'PT1' }).id, 'PT112')
  assert.equal(placeIn(small, { id: 'PT99', parent: null }).id, 'PT112')
})

test('an arrow goes to the nearest region on that side', () => {
  const spots = new Map([['here', { x: 0, y: 0 }], ['east', { x: 10, y: 1 }], ['far east', { x: 30, y: 0 }], ['south', { x: 2, y: 12 }]]), order = ['south', 'here', 'east']
  const next = (key: string) => nextPlace(key, 'here', spots, order)
  assert.deepEqual(['ArrowRight', 'ArrowDown', 'ArrowLeft', 'Home', 'End', 'a'].map(next), ['east', 'south', 'here', 'south', 'east', undefined])
  assert.deepEqual(centreOf('M0 0l2 0 0 2-2 0zM10 10l20 0 0 10-20 0z'), { x: 20, y: 15 })
})

test('from each region of a map the arrows reach every other one', () => {
  for (const country of ['PT', 'DE', 'FR', 'NO', 'GB']) {
    const spots = new Map(Object.entries(((file) => file.nuts3 ?? file.municipality)(JSON.parse(fileOf(country))) as Record<string, string>).map(([id, path]) => [id, centreOf(path)])), [first] = spots.keys(), seen = new Set([first]), left = [first]
    for (let at = left.pop(); at; at = left.pop()) for (const key of ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']) { const next = nextPlace(key, at, spots, [])!; if (!seen.has(next)) { seen.add(next); left.push(next) } }
    assert.equal(seen.size, spots.size, country)
  }
})

const RENTED = 'country:qa-homes-rents', FLATS = 'year_of_rent_flats', TERRACED = 'year_of_rent_terraced_houses'
const rents = (change: (body: Json) => void = () => {}) => { const body = sent(RENTED, 'places', { figure: FLATS }); change(body); return readPlaces(body, RENTED) as PlacesView }
const rentLine = (at: string, change: (body: Json) => void = () => {}) => { const body = sent(RENTED, 'study', { place: at, line: FLATS }); change(body); return readPlaceLine(body, RENTED, at, FLATS) }

test('a year of rent is read by month, with the rent and the price of each place', () => {
  const view = rents((body) => { body.places[0].value = 7.1; body.places[0].yearOfRent = { date: '2026-10-01', rent: 1156, price: 194576, late: false, yearBefore: 6.8, fiveYearsBefore: null } })
  assert.deepEqual([view.figures, view.level, view.period, view.whole, view.places.length], [[FLATS, TERRACED], 'municipality', '2026-10', null, 316])
  assert.deepEqual(view.places[0].rent, { month: '2026-10', late: false, rent: 1156, price: 194576, yearBefore: 6.8, fiveYearsBefore: null })
  assert.deepEqual(rentWords(view, view.places[0]).map(({ says }) => says), ['£1,156 a month', '£194,576', 'Oct 2026', '6.8%', null])
  assert.deepEqual([view.places[4].value, view.places[4].rent, missingOf(view.places[4]), rentWords(view, view.places[4])], [null, undefined, 'No figures', []])
  assert.equal(viewWords(view), 'Twelve months of rent as a share of the price of flats, before costs, Oct 2026 · Local authorities of England and Wales')
  assert.deepEqual([calledOf(view).one, calledOf({ level: 'municipality', codes: 'Another list 2026' }).one], ['local authority', 'municipality'])
})

test('a place of another month says it, and one that is late says that too', () => {
  const view = rents(), rows = new Map(rowsOf(view.places, undefined, view.period).map((row) => [row.key, row.basis]))
  assert.deepEqual([2, 3, 0].map((at) => rows.get(view.places[at].id)), ['May 2026, late', 'Sep 2026', undefined])
  assert.equal(rentWords(view, view.places[2])[2].says, 'May 2026, late')
})

test('a place whose figure was read after the past day says so', () => {
  const view = rents((body) => { body.places[4].missing = 'not_known_then' })
  assert.deepEqual([missingOf(view.places[4]), rowsOf(view.places).at(-1)?.missing], ['Not known then', 'Not known then'])
  const all = (missing: string[]) => withoutWords(rents((body) => { body.places = body.places.slice(0, 7); missing.forEach((one, at) => { body.places[at] = { ...body.places[at], value: null, missing: one } }); if (!missing.length) body.places.splice(4, 1); else if (missing.length < 5) body.places[4].missing = missing[0] }))
  assert.deepEqual([all([]), all(['no_source']), all(['not_known_then']), all(['not_known_then', 'no_source'])], [undefined, 'No figures', 'Not known then', 'No figures or not known then'], 'the legend has the words of the rows')
  assert.throws(() => rents((body) => { body.places[4].missing = 'something_new' }), AnswerError)
})

test('a year of rent of another shape is refused whole', () => {
  const changes: ((body: Json) => void)[] = [
    (body) => { body.every = 'year' }, (body) => { body.date = '2026-10-15' }, (body) => { delete body.places[0].yearOfRent }, (body) => { body.places[0].yearOfRent.rent = null }, (body) => { delete body.places[0].yearOfRent.late },
    (body) => { body.rentAndPrice = null }, (body) => { body.rentAndPrice.rent.per = 'week' }, (body) => { body.rentAndPrice.price.kind = 'count' }, (body) => { body.unit.kind = 'per_thousand' }, (body) => { body.classification = null },
  ]
  changes.forEach((change, at) => assert.throws(() => rents(change), AnswerError, `change ${at}`))
})

test('the line of a year of rent goes by month, with its missing months open and no line of the country', () => {
  const [, , , , without, , holed] = rents().places, own = rentLine(holed.id)
  assert.deepEqual([own.points.at(-1)?.date, own.whole, own.gaps], ['2026-10', null, [{ from: '2024-03', to: '2024-03', series: 'own', reason: 'No figures' }]])
  assert.deepEqual(rentLine(without.id).points, [])
  assert.equal(lineWords({ redrawn: null, marks: ['2026-06', '2026-07', '2026-08', '2026-09', '2026-10'].map((date) => ({ date, marks: ['provisional'] as const })) }), 'Provisional: 5 months from Jun 2026 to Oct 2026.')
  assert.throws(() => rentLine(holed.id, (body) => { body.every = 'year' }), AnswerError)
})

const ASKED = 'country:qa-homes-asked'
test('what is asked for vacant homes is read by quarter, and says that it is asked and of vacant homes', () => {
  const price = places('asking_price', () => {}, ASKED), rent = places('asking_rent', () => {}, ASKED)
  assert.deepEqual([price.period, price.level, price.unit, outlinesOf(price)], ['2026-Q3', 'census_region', { kind: 'money', currency: 'USD', decimals: 0 }, null])
  assert.equal(viewWords(price), 'Median price asked for vacant homes for sale, Q3 2026 · Census regions')
  assert.equal(viewWords(rent), 'Median rent asked for vacant homes to let, per month, Q3 2026 · Census regions')
  assert.deepEqual([price.places.map(({ value }) => value === null), missingOf(price.places[0]), withoutWords(price)], [[true, false, false, false], 'Last in Q2 2026', 'No figure for Q3 2026'])
  assert.ok(price.whole!.value > 1e5 && rent.whole!.value < 1e4)
  // Neither is worked out from the other, and no place carries a rent beside a price.
  assert.ok([...price.places, ...rent.places].every((place) => place.rent === undefined) && !price.figures.some((key) => key.startsWith('year_of_rent')))
})
test('without the words that say it is asked, or with another step or unit, it is refused whole', () => {
  for (const change of [(body: Json) => { body.basis = 'current_prices' }, (body: Json) => { body.basis = null }, (body: Json) => { body.every = 'year' }, (body: Json) => { body.unit.per = 'year' }, (body: Json) => { body.date = '2026-08-01' }])
    assert.throws(() => places('asking_rent', change, ASKED), AnswerError)
})
test('the line of what is asked goes by quarter, with its missing quarter, its new counts and the country', () => {
  const of = (place: string) => readPlaceLine(sent(ASKED, 'study', { place, line: 'asking_rent' }), ASKED, place, 'asking_rent'), first = of('US1')
  assert.deepEqual(first.gaps, [{ from: '2020-Q2', to: '2020-Q2', series: 'own', reason: 'Not published' }])
  assert.deepEqual([first.breaks, first.whole!.breaks, first.points[0].date, first.points.at(-1)!.date], [['1989-Q1', '1993-Q1', '2002-Q1'], ['1989-Q1', '1993-Q1', '2002-Q1'], '1988-Q1', '2026-Q2'])
  assert.equal(lineWords(first), 'Counted differently: Q4 2025.')
  const many = { ...first, marks: Array.from({ length: 5 }, (_, at) => ({ date: `202${at}-Q1`, marks: ['estimate' as const] })) }
  assert.equal(lineWords(many), 'Estimate: 5 quarters from Q1 2020 to Q1 2024.')
})
test('a hole over the end of a year has every quarter of it', () => {
  const body = sent(ASKED, 'study', { place: 'US2', line: 'asking_rent' }), gone = ['2020-10-01', '2021-01-01', '2021-04-01']
  body.series[0].points = body.series[0].points.filter(({ date }: Json) => !gone.includes(date))
  body.series[0].holes = [{ from: '2020-07-01', to: '2021-07-01' }]
  body.place.emptyYears = [{ date: gone[1], reason: 'not_compared' }]
  assert.deepEqual(readPlaceLine(body, ASKED, 'US2', 'asking_rent').gaps.map(({ from, to, reason }) => [from, to, reason]), [['2020-Q4', '2020-Q4', 'No figures'], ['2021-Q1', '2021-Q1', 'Not compared with the country yet'], ['2021-Q2', '2021-Q2', 'No figures']])
})

test('a place is found by any part of its name, with or without its accents', () => {
  const all = ['Ynys Môn', 'Bristol, City of', 'City of Qa'].map((name) => ({ name })), names = (term: string) => foundIn(all, term).map(({ name }) => name)
  assert.deepEqual([names('mon'), names(' of CITY'), names('MÔN'), names('leeds')], [['Ynys Môn'], ['Bristol, City of', 'City of Qa'], ['Ynys Môn'], []])
})

/** The backend, answered by the stub. */
async function served<T>(read: (asked: string[]) => Promise<T>, change: (status: number, body: unknown) => [number, unknown] = (status, body) => [status, body]): Promise<T> {
  const before = globalThis.fetch, url = process.env.BACKEND_BASE_URL, asked: string[] = []
  process.env.BACKEND_BASE_URL = 'https://backend.test'
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const { pathname, search, searchParams } = new URL(String(input instanceof Request ? input.url : input))
    asked.push(`${decodeURIComponent(pathname)}${search}`)
    const [status, body] = change(...(({ status: one, body: two }) => [one, two] as const)(instrumentPropertyFixture(decodeURIComponent(pathname), searchParams)))
    return Response.json(body, { status })
  }) as typeof fetch
  try { return await read(asked) } finally { globalThis.fetch = before; if (url === undefined) delete process.env.BACKEND_BASE_URL; else process.env.BACKEND_BASE_URL = url }
}

test('the block opens on the first measure and the line of its highest region', async () => {
  await served(async (asked) => {
    const came = await countryRegions(HOMES, null)
    assert.ok(came.state === 'ready' && came.data && came.data !== NOT_YET && came.data.line.state === 'ready')
    assert.equal(came.data.line.data.id, ranked(came.data.view.places)[0].id)
    assert.equal(asked.length, 2)
  })
})

test('the block opens on the first measure that has figures, and leaves out those that have none', async () => {
  const none = (figure: string) => ({ ...sent(HOMES, 'places', { figure }), missing: 'no_source', places: [], date: null })
  await served(async (asked) => {
    const came = await countryRegions(HOMES, null)
    assert.ok(came.state === 'ready' && came.data && came.data !== NOT_YET)
    assert.deepEqual([came.data.view.figure, came.data.view.figures], ['home_income', ['home_income', 'unemployment_15_to_74', 'short_let_nights']])
    assert.equal(asked.length, 4)
  }, (status, body) => { const { figure } = body as Json; return [status, ['net_arrivals', 'population_change'].includes(figure) ? none(figure) : body] })
})

test('an older backend has the regions still to come, one that fails did not load, and a day before them has none', async () => {
  await served(async () => {
    assert.deepEqual(await countryRegions('country:qa-homes-old', null), { state: 'ready', data: NOT_YET })
    assert.deepEqual(await countryRegions('country:qa-homes-down', null), { state: 'failed' })
    assert.deepEqual(await countryRegions(HOMES, '2026-12-01'), { state: 'unkept', day: '2026-12-01' })
  })
})

test('the site answers on a measure and on a region, and asks the backend nothing for another address', async () => {
  const get = (from: typeof getLine, id: string, query: string) => from(new Request(`https://x.test/api/instruments/${id}/x?${query}`), { params: Promise.resolve({ id }) })
  await served(async (asked) => {
    assert.equal((await (await get(getPlaces, HOMES, 'figure=home_income&known=2026-12-30')).json()).figure, 'home_income')
    assert.match(asked[0], /figure=home_income&known_on=2026-12-30$/)
    assert.equal((await (await get(getLine, HOMES, 'place=PT150&figure=net_arrivals')).json()).id, 'PT150')
    assert.equal((await (await get(getLine, RENTED, `place=E06000001&figure=${FLATS}`)).json()).id, 'E06000001')
    const before = asked.length
    for (const [from, id, query] of [[getPlaces, HOMES, 'figure=other'], [getPlaces, 'fund:x', 'figure=home_income'], [getPlaces, HOMES, 'figure=home_income&known=x'], [getLine, HOMES, 'place=../x&figure=home_income'], [getLine, HOMES, 'place=PT150&figure=x']] as const) assert.equal((await get(from, id, query)).status, 400, query)
    assert.equal(asked.length, before)
    assert.equal((await get(getPlaces, 'country:qa-homes-few', 'figure=home_income')).status, 502)
  })
})

test('a chosen measure that no source has for the country is an answer, not a failure', async () => {
  await served(async () => {
    const came = await getPlaces(new Request('https://x.test/api/instruments/x/places?figure=home_income'), { params: Promise.resolve({ id: HOMES }) })
    assert.deepEqual([came.status, await came.json()], [200, { none: true }])
  }, (status, body) => [status, { ...(body as Json), missing: 'no_source', places: [], date: null }])
})
