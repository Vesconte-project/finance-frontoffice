import assert from 'node:assert/strict'
import test from 'node:test'
import { balanceOf, stocksOf } from '../lib/instruments/commodity-supply'
import { readSupply } from '../lib/instruments/commodity-supply-reader'
import type { ConsumerPrices } from '../lib/instruments/consumer-prices'
import { readConsumerPrices, readInflationPart } from '../lib/instruments/consumer-prices-reader'
import { AnswerError, breaksOf } from '../lib/instruments/contract'
import type { FigureKey } from '../lib/instruments/countries'
import { readCountriesPair, readCountriesTable, readCountrySectors, readCountryStudy } from '../lib/instruments/country-reader'
import { readCurrencyStudy } from '../lib/instruments/currency-reader'
import { notesOf } from '../lib/instruments/events'
import { readInstrumentEvents } from '../lib/instruments/events-reader'
import { lacksOf } from '../lib/instruments/indicator'
import { readIndicatorCountries, readIndicatorStudy } from '../lib/instruments/indicator-reader'
import { usualOf } from '../lib/instruments/lending'
import { readLending } from '../lib/instruments/lending-reader'
import { headlineOf } from '../lib/instruments/headline'
import { readBankStudy, readYieldStudy } from '../lib/instruments/rates-reader'
import { recountedNote } from '../lib/instruments/recounted'
import { evened, gapsOf, heldFrom, heldStops, heldTo, lastTime, readAt, recountedAt, recountsOf, runsOf, stopsOf, timed, timeOf } from '../lib/instruments/series'
import { twoPlaces } from '../lib/instruments/two-places'
import type { SeriesGap, SeriesPoint } from '../lib/instruments/view'
import { readBondsRelated, readCountryGap } from '../lib/instruments/yield-gap-reader'
/* eslint-disable @typescript-eslint/no-require-imports, @typescript-eslint/no-explicit-any -- the tests compile to CommonJS, and change whatever they like in an answer */
type Json = any
type Fixture = (path: string, query?: URLSearchParams) => { status: number; body: unknown } | null
const { instrumentBreaksFixture, anew } = require('../../e2e/fixtures/instrument-breaks.mjs') as { instrumentBreaksFixture: Fixture; anew: (one: Json, breaks: string[], how?: Json) => Json }
const { instrumentCountriesFixture } = require('../../e2e/fixtures/instrument-countries.mjs') as { instrumentCountriesFixture: Fixture }
const { instrumentEventsFixture } = require('../../e2e/fixtures/instrument-events.mjs') as { instrumentEventsFixture: Fixture }
const { instrumentLendingFixture } = require('../../e2e/fixtures/instrument-lending.mjs') as { instrumentLendingFixture: Fixture }
const { instrumentYieldGapsFixture } = require('../../e2e/fixtures/instrument-yield-gaps.mjs') as { instrumentYieldGapsFixture: Fixture }
/* eslint-enable @typescript-eslint/no-require-imports, @typescript-eslint/no-explicit-any */

/* Figures that a source began to count in another way: no line joins the two sides, nothing is measured across them, and the page says since when. */

const bodyOf = (fixture: Fixture, path: string, query = ''): Json => structuredClone(fixture(`/v1/instruments/${path}`, new URLSearchParams(query))!.body)
const sent = (path: string, query = '') => bodyOf(instrumentBreaksFixture, path, query)
const day = (date: string) => new Date(timeOf(date)).toISOString().slice(0, 10)
const months = (from: string, count: number): SeriesPoint[] => Array.from({ length: count }, (_, at) => { const month = Number(from.slice(5, 7)) - 1 + at; return { date: `${Number(from.slice(0, 4)) + Math.floor(month / 12)}-${String(month % 12 + 1).padStart(2, '0')}`, value: at } })
const line = (points: readonly SeriesPoint[], breaks?: string[]) => { const own = { points, breaks }, drawn = timed(points, -Infinity); return { drawn, recounts: recountsOf(own, drawn), own } }
const spans = (runs: { date: string }[][]) => runs.map((run) => [run[0].date, run.at(-1)!.date])

test('a line stops before the period and starts again on it, and nothing else of it changes', () => {
  const points = months('2025-01', 12), { drawn, recounts } = line(points, ['2025-05', '2025-09'])
  assert.deepEqual(spans(runsOf(drawn, [], recounts)), [['2025-01', '2025-04'], ['2025-05', '2025-08'], ['2025-09', '2025-12']])
  assert.deepEqual(runsOf(drawn, [], recounts).flat(), drawn)
  // It takes no room and no point: every date is still one to read, and none is a gap.
  assert.deepEqual(stopsOf([drawn], [], drawn[0].time, recounts).map(({ date, gap }) => [date, gap]), points.map(({ date }) => [date, null]))
  assert.deepEqual(spans(runsOf(drawn, [], line(points).recounts)), [['2025-01', '2025-12']])
})

test('a break on the first point, or before it, parts nothing', () => {
  const points = months('2025-01', 6)
  for (const date of ['2024-07', '2025-01']) assert.deepEqual(line(points, [date]).recounts, [])
  // The same in a range that opens later than the line: what is before it is not drawn.
  const late = timed(points, timeOf('2025-04'))
  assert.deepEqual(recountsOf({ points, breaks: ['2025-03'] }, late), [])
  assert.deepEqual(recountsOf({ points, breaks: ['2025-05'] }, late).map(({ date }) => date), ['2025-05'])
  assert.deepEqual(recountsOf({ points: [], breaks: ['2025-05'] }), [])
})

test('a break on the last point leaves it alone, and one after the last point is where the chart ends', () => {
  const points = months('2025-01', 6), on = line(points, ['2025-06']), after = line(points, ['2025-07'])
  assert.deepEqual(spans(runsOf(on.drawn, [], on.recounts)), [['2025-01', '2025-05'], ['2025-06', '2025-06']])
  assert.deepEqual(spans(runsOf(after.drawn, [], after.recounts)), [['2025-01', '2025-06']])
  const series = (one: typeof on) => [{ key: 'one', label: 'One', ...one.own }]
  assert.deepEqual([on, after].map((one) => day(new Date(lastTime(series(one))).toISOString().slice(0, 10))), ['2025-06-01', '2025-07-01'])
  const last = stopsOf([after.drawn], [], after.drawn[0].time, after.recounts).at(-1)!
  assert.deepEqual([last.date, last.gap?.reason], ['2025-07', 'Counted in another way'])
})

test('a rate over 12 months has no figure for a year, which is said and is no gap', () => {
  const all = months('2024-01', 36), { drawn, recounts } = line(all.filter(({ date }) => date < '2025-03' || date >= '2026-03'), ['2025-03'])
  assert.deepEqual(spans(runsOf(drawn, [], recounts)), [['2024-01', '2025-02'], ['2026-03', '2026-12']])
  assert.equal(recountedAt(drawn, recounts, timeOf('2025-08'))?.date, '2025-03')
  assert.equal(recountedAt(drawn, recounts, timeOf('2025-02')), null)
  assert.equal(recountedAt(drawn, recounts, timeOf('2026-03')), null)
  // Not even the last figure before it is still said: valueAt would hold one for a hundred days.
  assert.equal(readAt(drawn, timeOf('2025-04'), false, [], recounts), null)
  assert.equal(readAt(drawn, timeOf('2025-04'), false)?.date, '2025-02')
})

test('a figure in force holds up to the new way, and no further', () => {
  const points = [{ date: '2020-01-02', value: 1 }, { date: '2023-01-02', value: 2 }], { drawn, recounts } = line(points, ['2021-06-01']), at = (date: string) => readAt(drawn, timeOf(date), true, [], recounts)?.value ?? null
  assert.deepEqual([at('2021-05-31'), at('2021-06-01'), at('2022-12-31'), at('2023-01-02')], [1, null, null, 2])
  // A range that opens after it does not open on the figure before it.
  assert.deepEqual(heldFrom(drawn, '2021-07-01', [], recounts).map(({ value }) => value), [2])
  assert.deepEqual(heldFrom(drawn, '2021-05-01', [], recounts).map(({ value }) => value), [1, 2])
  const after = line(points, ['2024-06-03'])
  assert.equal(day(new Date(heldTo(after.drawn, timeOf('2026-01-01'), [], after.recounts).at(-1)!.time).toISOString().slice(0, 10)), '2024-06-02')
  const stops = heldStops(drawn, [], recounts), silent = stops.filter(({ time }) => time > timeOf('2021-06-01') && time < timeOf('2023-01-02'))
  assert.deepEqual(silent, [])
})

test('a figure in force is drawn to the eve of the new way, and no further than a gap before it', () => {
  const { drawn, recounts } = line([{ date: '2020-01-02', value: 1 }, { date: '2021-06-01', value: 2 }, { date: '2023-01-02', value: 3 }], ['2021-06-01']), ends = (runs: { time: number; value: number }[][]) => runs.map((run) => [new Date(run.at(-1)!.time).toISOString().slice(0, 10), run.at(-1)!.value])
  assert.deepEqual(ends(runsOf(drawn, [], recounts, true)), [['2021-05-31', 1], ['2023-01-02', 3]])
  assert.deepEqual(ends(runsOf(drawn, [], recounts)), [['2020-01-02', 1], ['2023-01-02', 3]])
  assert.deepEqual(ends(runsOf(drawn, [{ from: '2020-09-01', to: '2021-05-31', reason: 'Not published' }], recounts, true)), [['2020-01-02', 1], ['2023-01-02', 3]])
})

test('each of two lines has its own, and a gap beside one is still a gap', () => {
  const [one, other] = [line(months('2025-01', 12), ['2025-04']), line(months('2025-01', 12), ['2025-09'])], gaps: SeriesGap[] = [{ from: '2025-06', to: '2025-06', reason: 'Not published', series: 'one' }]
  assert.deepEqual(spans(runsOf(one.drawn.filter(({ date }) => date !== '2025-06'), gapsOf(gaps, 'one'), one.recounts)), [['2025-01', '2025-03'], ['2025-04', '2025-05'], ['2025-07', '2025-12']])
  assert.deepEqual(spans(runsOf(other.drawn, gapsOf(gaps, 'other'), other.recounts)), [['2025-01', '2025-08'], ['2025-09', '2025-12']])
})

test('a marked day stays in a line that is evened, with its own value', () => {
  const day = (index: number) => index * 7 * 86_400_000, weeks = Array.from({ length: 40 }, (_, index) => ({ time: day(index), date: '2026-01-01', value: index % 2 })), late = [1, 2, 3].map((after) => ({ time: day(30) + after * 86_400_000, date: '2026-01-01', value: 0.5 }))
  const points = [...weeks, ...late].sort((a, b) => a.time - b.time), daily = evened(points), marked = evened(points, [], [late[1].time])
  assert.deepEqual([daily.includes(late[1]), marked.includes(late[1]), marked.includes(late[0]), daily.length], [false, true, false, 40])
  // Of a line that is counted in another way since a day, each part keeps its own.
  assert.ok(evened(points, [{ time: day(20), date: '2026-01-01' }], [late[1].time]).includes(late[1]))
})

test('days as close as a line can show are evened within one way of counting, never over two', () => {
  const start = Date.UTC(2000, 0, 3), points = Array.from({ length: 9000 }, (_, at) => ({ date: new Date(start + at * 86_400_000).toISOString().slice(0, 10), value: at < 4500 ? 1 : 9 })), { drawn, recounts } = line(points, [points[4500].date])
  assert.deepEqual([...new Set(evened(drawn, recounts).map(({ value }) => value))], [1, 9])
})

test('the sentence names each period, the line where it is not alone, and never runs over 20 words', () => {
  assert.equal(recountedNote(['2020-01']), 'Counted in another way since Jan 2020.')
  assert.equal(recountedNote(['2020-01', '2024-03'], 'Shops'), 'Shops: counted in another way since Jan 2020 and Mar 2024.')
  assert.equal(recountedNote(['2019', '2020', '2021', '2022']), 'Counted in another way since 2022, and 3 times before.')
  for (const from of [['2020-01-02'], ['2018-01-02', '2020-01-02', '2024-06-03'], ['2015', '2016', '2017', '2018', '2019']]) assert.ok(recountedNote(from, 'Less inflation').split(' ').length <= 20)
})

test('a line without a change because of the new way stays beside the one that has its change', () => {
  const points = months('2025-01', 12), change = { value: 1, unit: 'points' as const, decimals: 1, tone: 'neutral' as const, period: 'in 6 months', series: 'one' }
  const keys = (breaks?: string[]) => headlineOf({ headline: 'level', unit: { kind: 'percent' }, range: { key: '6M', from: '2025-06', changes: [change] }, series: [{ key: 'one', label: 'One', points }, { key: 'other', label: 'Other', points, ...(breaks ? { breaks } : {}) }] })!.rows.map(({ key }) => key)
  assert.deepEqual([keys(), keys(['2025-09'])], [['one'], ['one', 'other']])
})

test('breaks are read as periods, absent is none, and out of order is refused', () => {
  assert.deepEqual([breaksOf({}, 'one'), breaksOf({ breaks: null }, 'one'), breaksOf({ breaks: [] }, 'one')], [{}, {}, {}])
  assert.deepEqual(breaksOf({ breaks: ['2020-01-01', '2024-04-01'] }, 'one', 'quarter'), { breaks: ['2020-Q1', '2024-Q2'] })
  for (const breaks of [['2024-01-01', '2020-01-01'], ['2020-01-01', '2020-01-01'], 'none', ['soon']]) assert.throws(() => breaksOf({ breaks }, 'one'), AnswerError)
})

const YIELD = 'yields:qa-anew', BANK = 'central-bank:qa-anew'

test('a yield and its readings each carry their own, and a reading that stands nowhere stays without a usual range', () => {
  const { view, change, gap } = readYieldStudy(sent(`${YIELD}/study`), YIELD)!, real = view.measures.find(({ key }) => key === 'real_yield')!, slope = view.measures.find(({ key }) => key === 'slope')!
  assert.deepEqual([view.series[0].breaks, real.breaks, slope.breaks, view.gaps], [['2021-06-02'], ['2024-03-04'], undefined, []])
  assert.deepEqual([real.place, real.usual, real.points.length > 100], [undefined, undefined, true])
  assert.ok(slope.place && change)
  // A range over it stays, and has no change.
  assert.deepEqual(view.ranges.map(({ key, changes }) => [key, changes.length]).slice(-4), [['1Y', 1], ['5Y', 1], ['10Y', 0], ['All', 0]])
  assert.equal(gap!.series.breaks, undefined)
  const body = sent(`${YIELD}/study`)
  body.measures = body.measures.map((one: Json) => (one.key === 'over_euro_area' ? anew(one, ['2022-02-01']) : one))
  assert.deepEqual(readYieldStudy(body, YIELD)!.gap!.series.breaks, ['2022-02-01'])
})

test('no month of daily changes goes over a new way of counting', () => {
  const months = (breaks?: string[]) => { const body = sent(`${YIELD}/study`); body.series[0].breaks = breaks; return readYieldStudy(body, YIELD)!.months.map(({ key }) => key) }
  const all = months(), [middle, last] = [all.at(-3)!, all.at(-1)!]
  assert.deepEqual(months([`${middle}-10`]), all.filter((key) => key !== middle))
  // On the first day of a month its change is from the last day of the one before.
  assert.deepEqual(months([`${last}-01`]), all.filter((key) => key !== last))
})

test('a bank’s rate and its readings, and the difference to another bank that reads neither side across', () => {
  const bank = readBankStudy(sent(`${BANK}/study`), BANK)!, less = bank.view.measures.find(({ key }) => key === 'less_inflation')!
  assert.deepEqual([bank.view.series[0].breaks, bank.change, less.breaks, less.place], [['2019-03-01'], null, ['2023-02'], undefined])
  const pair = twoPlaces({ code: 'EUR', bank }, { code: 'USD', bank }, null)
  assert.deepEqual([pair.policy!.series.map(({ breaks }) => breaks), pair.afterInflation!.series.map(({ breaks }) => breaks)], [[['2019-03-01'], ['2019-03-01']], [['2023-02'], ['2023-02']]])
})

test('an indicator ends where it began to be counted in another way, or says that it has no figure for it', () => {
  const { view, value } = readIndicatorStudy(sent('macro:qa-anew/study'), 'macro:qa-anew')!
  assert.deepEqual([value!.date, view!.series[0].points.at(-1)!.date, view!.series[0].breaks, view!.gaps], ['2026-02', '2026-02', ['2026-03'], []])
  const only = readIndicatorStudy(sent('macro:qa-anew-only/study'), 'macro:qa-anew-only')!
  assert.deepEqual([only.view, only.value, only.recounted, only.label], [null, null, ['2026-03'], 'Inflation rate'])
  // With no figure and no reason there is nothing of it, as before.
  const none = sent('macro:qa-anew-only/study')
  delete none.breaks
  assert.equal(readIndicatorStudy(none, 'macro:qa-anew-only'), null)
})

const LANDS = 'macro:qa-anew-lands', ROWS = `instrument=${LANDS}&every=month&from=2000-01-01`
const lands = (change: (body: Json) => void = () => {}) => { const body = structuredClone(instrumentBreaksFixture('/v1/instruments/values', new URLSearchParams(ROWS))!.body) as Json; change(body); return readIndicatorCountries(body, LANDS)! }

test('one country without a figure takes no other down, and says why it has none', () => {
  const { rows, month, label } = lands(), none = rows.filter(({ newest }) => newest === null)
  assert.deepEqual([rows.length, none.length, none[0].value, none[0].points, none[0].gaps], [6, 1, null, [], []])
  // A rate that is worked out is not named by its row: the whole is named by the indicator.
  assert.deepEqual([label, rows[0].name], ['Inflation rate', 'Qa Anew costs'])
  assert.equal(lacksOf(none[0], month!), 'Counted in another way')
  const ended = rows.find(({ stopped, newest }) => stopped && newest)!
  assert.equal(lacksOf(ended, month!), 'Ended')
  // A year without figures after a new way is no hole that somebody did not publish.
  const again = rows[2]
  assert.deepEqual([again.breaks!.length, again.gaps.filter(({ from }) => from >= again.breaks![0])], [1, []])
  assert.ok(rows.filter(({ breaks }) => !breaks).every((row) => !('breaks' in row)))
  assert.throws(() => lands((body) => { delete body.rows[1].breaks }), AnswerError)
})

test('a change that is not there says the new way of counting only when that is why', () => {
  const { rows, month } = lands((body) => { body.rows[2].breaks = ['2026-09-01'] })
  assert.equal(lacksOf({ ...rows[2], change: null }, month!), 'Counted in another way')
  assert.equal(lacksOf({ ...rows[3], change: null }, month!), 'Not published')
  assert.equal(lacksOf({ ...rows[2], breaks: ['2015-01'] }, month!), 'Not published')
})

test('a country’s own line, its sectors, and the tables of all countries', () => {
  const study = readCountryStudy(sent('country:qa-anew/study'), 'country:qa-anew')!
  assert.deepEqual([study.view!.series[0].breaks, study.view!.ranges.map(({ key, changes }) => [key, changes.length])], [['2019'], [['5Y', 1], ['10Y', 0], ['All', 0]]])
  const values = (figures: string, breaks: string[]) => { const body = bodyOf(instrumentCountriesFixture, 'values', `kind=country&figures=${figures}&every=year&from=2000-01-01`); body.rows.filter((row: Json) => row.instrument === 'country:qa-north').forEach((row: Json) => { row.breaks = breaks }); return body }
  const table = readCountriesTable(values('growth,inflation', ['2018-01-01']), 'Economy')!, north = table.rows.find(({ key }) => key === 'qa-north')!
  assert.deepEqual([north.recounted, table.rows.filter(({ recounted }) => recounted).length], [{ growth: ['2018'], inflation: ['2018-01'] }, 1])
  const trail = (breaks: string[]) => readCountriesPair(values('growth,inflation', breaks), 'growth' as FigureKey, 'inflation' as FigureKey)!.items.find(({ key }) => key === 'qa-north')!.trail!.map(({ date }) => date)
  const whole = trail([]), since = whole[2]
  assert.deepEqual(trail([`${since}-01-01`]), whole.slice(2))
  const sectors = bodyOf(instrumentCountriesFixture, 'values', 'instrument=country:qa-north&figures=manufacturing,services&every=year')
  sectors.rows[0].breaks = ['2010-01-01']
  assert.deepEqual(readCountrySectors(sectors)!.series.map(({ breaks }) => breaks), [undefined, ['2010']])
})

test('a currency keeps its line, and what crosses is left out', () => {
  const read = (change: (body: Json) => void = () => {}) => { const body = sent('currency:qa-anew/study', 'currency=USD'); change(body); return readCurrencyStudy(body, 'currency:qa-anew', { code: 'QAA', money: 'USD' })! }
  assert.deepEqual(read().chapter!.view.series[0].breaks, ['2024-05-02'])
  assert.deepEqual(read((body) => { body.levels = [] }).levels!.rows, [])
  assert.deepEqual(read((body) => { body.measures[1] = { ...anew(body.measures[1], ['2022-01-01']), place: null } }).chapter!.view.measures[1].breaks, ['2022-01'])
})

test('shops and the market each stop at their own, the part of inflation too, and shops with no figure say since when', () => {
  const prices = readConsumerPrices(sent('commodity:qa-anew/study', 'line=consumer_prices_euro_area'), 'commodity:qa-anew') as ConsumerPrices
  assert.deepEqual(prices.series.map(({ breaks }) => breaks), [['2024-01'], ['2020-05']])
  const part = readInflationPart(sent('commodity:qa-anew/study', 'line=inflation_part_euro_area'), 'commodity:qa-anew')!
  assert.deepEqual([part.part.breaks, part.inflation!.series.breaks], [['2025-12'], undefined])
  const none = readConsumerPrices(sent('commodity:qa-anew-only/study', 'line=consumer_prices_euro_area'), 'commodity:qa-anew-only')!
  assert.ok('recounted' in none)
  assert.deepEqual([none.recounted, none.sources], [['2026-03'], []])
})

test('the years of a crop stand apart in the bars and in the lines, by the label of the year', () => {
  const read = (change: (body: Json) => void = () => {}) => { const body = sent('commodity:qa-anew/supply'); change(body); return readSupply(body, 'commodity:qa-anew')! }
  const supply = read(), at = supply.world.length - 5, { columns, note, stats } = stocksOf(supply), balance = balanceOf(supply)
  for (const list of [columns, balance.terms, balance.changes] as readonly (readonly { apart?: string }[])[]) assert.deepEqual(list.flatMap(({ apart }, place) => (apart ? [[place, apart]] : [])), [[at, 'counted in another way']])
  for (const text of [note, balance.note]) assert.match(text, /Counted in another way since 2022\/23\./)
  assert.equal(stats[0].usual, null)
  // Where the first year of the new way has no figures of the world, the next one that has them is the first that stands apart.
  const without = (...places: number[]) => read((body) => { body.breaks = places.map((place) => body.world[place].period); for (const list of [body, body.withoutLargest]) for (const key of ['world', 'years']) list[key] &&= list[key].filter((_: Json, place: number) => !places.includes(place)) })
  assert.deepEqual([without(at).recounted, without(at - 1, at).recounted], [[supply.world[at + 1].label], [supply.world[at + 1].label]])
  // Nothing stands before the first year of all, and no figure of the new way after the last.
  assert.throws(() => read((body) => { body.breaks = ['1901-01-01'] }), AnswerError)
})

test('the world without its largest holder stops at a new way of counting of its own, and says those of the world once', () => {
  const read = (change: (body: Json) => void = () => {}) => { const body = sent('commodity:qa-anew/supply'); change(body); return readSupply(body, 'commodity:qa-anew')! }
  const supply = read(), at = supply.world.length - 9, { columns, note } = stocksOf(supply), other = supply.world[at].label
  assert.deepEqual(supply.without!.recounted, [other])
  assert.deepEqual(columns.flatMap(({ lineApart, apart }, place) => (lineApart ? [[place, lineApart, apart]] : [])), [[at, 'counted in another way', undefined]])
  assert.match(note, new RegExp(`Counted in another way since 2022/23\\. World without .+: counted in another way since ${other}\\.`))
  // What is only of that line parts nothing else.
  assert.equal(balanceOf(supply).terms.filter(({ apart }) => apart).length, 1)
  const same = read((body) => { body.withoutLargest.breaks = body.breaks }), none = read((body) => { delete body.withoutLargest.breaks })
  for (const one of [same, none]) assert.deepEqual([one.without!.recounted, stocksOf(one).columns.some(({ lineApart }) => lineApart)], [undefined, false])
  // A year without a figure of that line, and one that the world has not.
  const missing = stocksOf(read((body) => { body.withoutLargest.years = body.withoutLargest.years.filter(({ period }: Json) => period !== body.withoutLargest.breaks[0]) })).columns[at]
  assert.deepEqual([missing.line, missing.lineMissing, missing.lineApart], [null, 'Not known', 'counted in another way'])
  assert.deepEqual(read((body) => { const period = body.withoutLargest.breaks[0]; for (const list of [body, body.withoutLargest]) for (const key of ['world', 'years']) list[key] &&= list[key].filter((one: Json) => one.period !== period) }).without!.recounted, [supply.world[at + 1].label])
  // A break can leave the usual figure where it was.
  const kept = read((body) => { body.withoutLargest.usual = { stocksOfUse: 20, years: 10 } })
  assert.deepEqual([kept.without!.usual!.stocksOfUse, kept.without!.recounted], [20, [other]])
  assert.throws(() => read((body) => { body.withoutLargest.breaks = ['1901-01-01'] }), AnswerError)
})

test('lending standards without a place have no usual range, and keep their line', () => {
  const body = bodyOf(instrumentLendingFixture, 'credit:qa-lending/study', 'line=lending_standards')
  Object.assign(body.standards[1], { place: null, highest: null, lowest: null })
  body.series[1].breaks = ['2010-01-01']
  const { sizes } = readLending(body, 'credit:qa-lending')!
  assert.deepEqual([sizes.map(({ breaks }) => breaks), sizes[1].usual, usualOf(sizes)], [[undefined, ['2010-Q1']], null, 'Usual range, 20 years'])
})

test('the gap between two countries has the breaks of both, and a related one says why its year has no line', () => {
  const gap = bodyOf(instrumentYieldGapsFixture, 'country:qa-north/study', 'line=ten_year_yield&against=country:qa-place-1'), one = gap.measures.find(({ key }: Json) => key === 'gap')
  Object.assign(one, anew(one, ['2020-01-01', '2022-01-01']))
  assert.deepEqual(readCountryGap(gap, 'country:qa-north', 'country:qa-place-1')!.gap!.series.breaks, ['2020-01', '2022-01'])
  const body = bodyOf(instrumentYieldGapsFixture, 'country:qa-north/related', 'line=ten_year_yield')
  Object.assign(body.own, { change: null, line: null, breaks: ['2026-03-01'] })
  Object.assign(body.peers[0], { change: null, line: null, breaks: ['2026-05-01'] })
  const related = readBondsRelated(body, 'country:qa-north')!
  assert.deepEqual([related.line, related.recounted], [null, ['2026-03']])
  assert.match(related.connections[0].basis!, /^\d+ months, counted in another way since May 2026$/)
  assert.doesNotMatch(related.connections[1].basis!, /another way/)
})

test('a change that is left out is said in the line of the silences', () => {
  const notes = (left: string[]) => { const body = bodyOf(instrumentEventsFixture, 'country:qa-north/events'); for (const one of body.of) if (one.kind === 'rate_change') one.leavesOut = left; return notesOf(readInstrumentEvents(body, 'country:qa-north')!, []) }
  const only = notes(['changes_over_a_break']).filter((note) => /another way/.test(note)), both = notes(['changes_in_a_silence', 'changes_over_a_break']).filter((note) => /another way/.test(note))
  assert.equal(only.length, 1)
  assert.match(only[0], /^A change of .+ is left out where it began to be counted in another way\.$/)
  assert.match(both[0], /^The whole history of .+ may be missing\. A change of .+ is left out /)
  assert.ok(only[0].split(' ').length <= 20)
  assert.ok(!notes(['unchanged_decisions']).some((note) => /another way/.test(note)))
})
