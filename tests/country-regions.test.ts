import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { GET as getLine } from '../app/api/instruments/[id]/place-line/route'
import { GET as getPlaces } from '../app/api/instruments/[id]/places/route'
import { AnswerError } from '../lib/instruments/contract'
import { NOT_YET } from '../lib/instruments/country-figures'
import { centreOf, nextPlace } from '../lib/instruments/outline-geometry'
import { OUTLINES, outlinesOf } from '../lib/instruments/outlines'
import { lineWords, missingOf, placeIn, ranked, rowsOf, shadesOf, viewWords, type Place, type PlaceLevel, type PlacesView } from '../lib/instruments/regions'
import { readPlaceLine, readPlaces } from '../lib/instruments/regions-reader'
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
    assert.deepEqual(['nuts3', 'nuts2'].filter((level) => level in file), [...levels], country)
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
  assert.deepEqual(OUTLINES.PT.credit.slice(0, 2).map(({ words }) => words), ['Direção-Geral do Território', 'CC BY 4.0'])
})

test('a level without outlines has no map', () => {
  assert.equal(outlinesOf('PL911', 'nuts3'), null)
  assert.equal(outlinesOf('DK011', 'nuts3'), null)
  assert.equal(outlinesOf('DK01', 'nuts2'), OUTLINES.DK)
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
  assert.equal(shadesOf(view.places).size, 0)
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

test('a line keeps its missing years open and says what its source marked', () => {
  const lisbon = line('PT1A0')
  assert.deepEqual(lisbon.gaps, [{ from: '2020', to: '2020', reason: 'No figures' }, { from: '2022', to: '2022', reason: 'No figures' }])
  assert.equal(lineWords(lisbon), 'This region was drawn in 2024, in place of Qa Region 170. Earlier years are worked out by the source.')
  assert.equal(lisbon.whole, null)
  assert.equal(lineWords({ redrawn: null, marks: [{ date: '2023', marks: ['estimate'] }, { date: '2024', marks: ['estimate', 'provisional'] }] }), 'Estimate: 2023 and 2024. Provisional: 2024.')
  assert.equal(lineWords({ redrawn: null, marks: ['2014', '2015', '2016', '2017', '2018'].map((date) => ({ date, marks: ['estimate'] as const })) }), 'Estimate: 5 years from 2014 to 2018.')
  assert.deepEqual([line('PT300').points, line('PT300').name], [[], 'Qa Region 300'])
})

test('the whole country has its line beside the region, once the backend has it', () => {
  const both = line('PT1A0', 'net_arrivals', (body) => { body.series.push({ key: 'country', name: 'x', points: [{ date: '2024-01-01', value: 4 }], holes: [] }) })
  assert.deepEqual([both.whole?.name, both.whole?.points], ['Qa Homes', [{ date: '2024', value: 4 }]])
})

const place = (id: string, value: number | null, parent: string | null = null): Place => ({ id, name: id, parent, value, marks: [] })

test('the highest is first, and those without a figure are last and can be chosen', () => {
  const all = [place('b', null), place('c', -1), place('a', null), place('d', 5)]
  assert.deepEqual(ranked(all).map(({ id }) => id), ['d', 'c', 'a', 'b'])
  assert.deepEqual(ranked([place('a', null), { ...place('b', null), last: '2019' }]).map(({ id }) => id), ['b', 'a'], 'the one with a line before the one without')
  assert.deepEqual(rowsOf(all).at(-1), { key: 'b', name: 'b', value: null, selectable: true, missing: 'No figures' })
})

test('each shade has as many regions as another, equal values have one, and none is given without a figure', () => {
  const ten = Array.from({ length: 10 }, (_, at) => place(`p${at}`, at === 9 ? 1_000 : at)), shades = shadesOf([...ten, place('none', null)])
  assert.deepEqual([...shades.values()], ['s0', 's0', 's1', 's1', 's2', 's2', 's4', 's4', 's6', 's6'])
  assert.equal(shades.has('none'), false)
  assert.equal(new Set(shadesOf([place('a', 2), place('b', 2), place('c', 2)]).values()).size, 1)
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
  for (const country of ['PT', 'DE', 'FR', 'NO']) {
    const spots = new Map(Object.entries(JSON.parse(fileOf(country)).nuts3 as Record<string, string>).map(([id, path]) => [id, centreOf(path)])), [first] = spots.keys(), seen = new Set([first]), left = [first]
    for (let at = left.pop(); at; at = left.pop()) for (const key of ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']) { const next = nextPlace(key, at, spots, [])!; if (!seen.has(next)) { seen.add(next); left.push(next) } }
    assert.equal(seen.size, spots.size, country)
  }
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
    const before = asked.length
    for (const [from, id, query] of [[getPlaces, HOMES, 'figure=other'], [getPlaces, 'fund:x', 'figure=home_income'], [getPlaces, HOMES, 'figure=home_income&known=x'], [getLine, HOMES, 'place=../x&figure=home_income'], [getLine, HOMES, 'place=PT150&figure=x']] as const) assert.equal((await get(from, id, query)).status, 400, query)
    assert.equal(asked.length, before)
    assert.equal((await get(getPlaces, 'country:qa-homes-few', 'figure=home_income')).status, 502)
  })
})
