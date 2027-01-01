import assert from 'node:assert/strict'
import test, { type TestContext } from 'node:test'
import { readCoinFunds } from '../lib/instruments/coin-funds-reader'
import { AnswerError } from '../lib/instruments/contract'
import { readCountriesMarket, readCountryMarket, readCountryRelated } from '../lib/instruments/country-market-reader'
import { readMoves, readRelated, readStudy } from '../lib/instruments/fund-reader'
import { acrossWords } from '../lib/instruments/held-funds'
import { readMarketRelated, readMarketStudy } from '../lib/instruments/market-reader'
import { acrossPeriods, periodsOf, type MarketKind } from '../lib/instruments/markets'
import { acrossNote, acrossRows, otherRateNote } from '../lib/instruments/rate-sources'
import { MULTIPLIED, partNotes, partsOfCountry } from '../lib/instruments/return-parts'
import { rateBreaksIn, runsOf, timed, timeOf } from '../lib/instruments/series'
/* eslint-disable @typescript-eslint/no-require-imports, @typescript-eslint/no-explicit-any -- the tests compile to CommonJS, and change whatever they like in an answer */
type Json = any
type Fixture = (path: string, query?: URLSearchParams) => { body: unknown } | null
const { instrumentRateBreaksFixture, TURNED } = require('../../e2e/fixtures/instrument-rate-breaks.mjs') as { instrumentRateBreaksFixture: Fixture; TURNED: string }
/* eslint-enable @typescript-eslint/no-require-imports, @typescript-eslint/no-explicit-any */

/* A line read in another money whose exchange rates come from another source since a day: the line goes on, every change is measured, and both say so. */

const COUNTRY = 'country:qa-two-rates', COIN = 'crypto:qa-two-rates', OIL = 'commodity:qa-two-rates', FUND = 'QAFTR'
const ACROSS = 'with exchange rates from two sources'
const sent = (path: string, query = ''): Json => structuredClone(instrumentRateBreaksFixture(`/v1/instruments/${path}`, new URLSearchParams(query))!.body)
/** The same answer as a backend sends it that has no such field. */
const without = (body: Json): Json => JSON.parse(JSON.stringify(body, (key, value) => (key === 'rateBreaks' || key === 'acrossRateSources' ? undefined : value)))
const inDollars = () => sent(`${COUNTRY}/study`, 'line=market&currency=USD')
const country = (body: Json) => readCountryMarket(body, COUNTRY, 'USD')!
const market = (id: string, body: Json, money = 'EUR') => readMarketStudy(body, id, { kind: id.split(':')[0] as MarketKind, money })!
/** Whether each period goes over the day. */
const crossed = (body: Json): boolean[] => body.ranges.map((range: Json) => range.from < TURNED)
const periods = (ranges: readonly { changes: readonly { period?: string }[] }[]) => ranges.map(({ changes }) => changes[0].period!)

test('the note says since when, and nothing else', () => {
  assert.equal(otherRateNote(['2026-12-11']), 'Exchange rate from another source since Dec 11, 2026.')
  assert.equal(otherRateNote(['2024-05-02', '2026-12-11']), 'Exchange rate from another source since May 2, 2024 and Dec 11, 2026.')
})

test('the days are those that something is drawn before, and the line goes on over them', () => {
  const points = ['2026-09-14', '2026-09-15', '2026-09-16', '2026-09-17'].map((date, value) => ({ date, value })), drawn = timed(points, -Infinity)
  const at = (rateBreaks?: string[], from = -Infinity) => rateBreaksIn({ points, rateBreaks }, timed(points, from)).map(({ date }) => date)
  assert.deepEqual([at(['2026-09-16']), at(['2026-09-14']), at(), at(['2026-09-16'], timeOf('2026-09-16'))], [['2026-09-16'], [], [], []])
  assert.equal(runsOf(drawn, []).length, 1)
})

test('the line of a market, a coin, a commodity and a fund has the day, and not as a new way of counting', () => {
  const lines = [
    country(inDollars()).view!.series[0], market(COIN, sent(`${COIN}/study`, 'currency=EUR')).chapter!.view.series[0],
    market(OIL, sent(`${OIL}/study`, 'currency=EUR')).chapter!.view.series[0], readStudy(sent(`${FUND}/study`, 'currency=EUR'), FUND, true).study!.series[0],
  ]
  for (const line of lines) assert.deepEqual([line.rateBreaks, line.breaks, line.points.some(({ date }) => date === TURNED)], [[TURNED], undefined, true], line.key)
})

test('a change over the day says so after its period, and one that is not keeps its words', () => {
  const answers = [inDollars(), sent(`${COIN}/study`, 'currency=EUR'), sent(`${OIL}/study`, 'currency=EUR'), sent(`${FUND}/study`, 'currency=EUR')]
  const read = [(body: Json) => country(body).view!.ranges, (body: Json) => market(COIN, body).chapter!.view.ranges, (body: Json) => market(OIL, body).chapter!.view.ranges, (body: Json) => readStudy(body, FUND, true).study!.ranges]
  answers.forEach((body, at) => {
    const plain = periods(read[at](without(body))), over = crossed(body)
    assert.ok(over.includes(true) && over.includes(false))
    assert.deepEqual(periods(read[at](body)), plain.map((words, place) => (over[place] ? `${words}, ${ACROSS}` : words)))
  })
  // The one beside the value too.
  const body = sent(`${FUND}/study`, 'currency=EUR')
  body.change.acrossRateSources = true
  assert.equal(readStudy(body, FUND, true).band.change!.period, `in 1 day, ${ACROSS}`)
  const coin = sent(`${COIN}/study`, 'currency=EUR')
  coin.change.acrossRateSources = true
  assert.ok(market(COIN, coin).change!.period!.endsWith(`, ${ACROSS}`))
})

test('the periods of a commodity say it once for all of them', () => {
  const body = sent(`${OIL}/study`, 'currency=EUR'), changes = (answer: Json) => periodsOf(market(OIL, answer)).traded!.changes
  assert.equal(acrossPeriods(changes(body)), 'Exchange rates from two sources.')
  assert.equal(acrossPeriods(changes(without(body))), null)
  // The day that a change starts on stays what it was, and one without a figure has nothing to say it of.
  assert.deepEqual(changes(body).map(({ late }) => late), changes(without(body)).map(({ late }) => late))
  assert.equal(acrossPeriods(changes(body).map((one) => (one.acrossRates && one.key !== 'All' ? { ...one, value: null } : one))), null)
})

test('a table of rows names the periods in the order of its columns, and a change that is missing is none of them', () => {
  const row = (changes: Record<string, number | null>, acrossRates?: string[]) => ({ changes, acrossRates }), PERIODS = ['1M', '1Y', '5Y']
  // The first row is too young for a month's neighbour: the order is still the one of the table.
  assert.equal(acrossRows(PERIODS, [row({ '1M': null, '1Y': 2, '5Y': 3 }, ['1Y', '5Y']), row({ '1M': 1, '1Y': 2, '5Y': 3 }, ['1M', '1Y', '5Y'])]), 'Changes over 1M, 1Y and 5Y have exchange rates from two sources.')
  assert.equal(acrossRows(PERIODS, [row({ '1M': 1, '1Y': 2, '5Y': 3 }), row({ '1M': 1, '1Y': 2, '5Y': 3 }, ['1Y'])]), 'Some changes over 1Y have exchange rates from two sources.')
  assert.equal(acrossRows(PERIODS, [row({ '1M': 1, '1Y': 2, '5Y': null })]), null)
})

test('where a return came from says it under the parts of each period that goes over the day', () => {
  const notes = (body: Json) => (partsOfCountry({ state: 'ready', data: country(body) }) as { data: Json }).data.parts.periods.map(partNotes)
  const body = inDollars()
  body.parts[0].acrossRateSources = undefined
  assert.deepEqual(notes(body), body.parts.map((_: Json, at: number) => (at ? [MULTIPLIED, 'Exchange rates from two sources.'] : [MULTIPLIED])))
  assert.ok(notes(without(body)).every((said: string[]) => said.join() === MULTIPLIED))
  // Without the part of the exchange rate there is nothing to say it of.
  const [, longer] = (partsOfCountry({ state: 'ready', data: country(body) }) as { data: Json }).data.parts.periods
  assert.deepEqual([partNotes(longer).length, partNotes({ ...longer, currency: null })], [2, [MULTIPLIED]])
})

test('the others beside a coin, a country and a fund say it with what else they say', () => {
  const coin = sent(`${COIN}/related`, 'currency=EUR'), bases = (body: Json) => readMarketRelated(body, COIN, { kind: 'crypto', money: 'EUR' })!.connections.map(({ basis }) => basis)
  assert.deepEqual(bases(coin), bases(without(coin)).map((words) => `${words}, ${ACROSS}`))
  const land = sent(`${COUNTRY}/related`, 'currency=USD'), lands = (body: Json) => readCountryRelated(body, COUNTRY, 'USD')!.connections.map(({ basis }) => basis)
  assert.ok(lands(land).length)
  assert.deepEqual(lands(land), lands(without(land)).map((words) => `${words}, ${ACROSS}`))
  const fund = sent(`${FUND}/related`, 'currency=EUR'), funds = (body: Json) => readRelated(body, FUND, true, '2026-12-26').connections
  assert.deepEqual(funds(fund).map(({ basis }) => basis), funds(without(fund)).map(({ basis, change }) => (change ? `${basis}, ${ACROSS}` : basis)))
})

/** The stock markets of the countries in kronor, whose rates have another source since a day of the last month. */
const inKronor = () => sent('values', 'kind=country&figures=change_1d,change_1w,change_1m,change_1y,change_5y,output,population&dates=2026-12-25&currency=SEK')
const countries = (it: TestContext, body: Json) => {
  // An invented country has no place on the map, which the reader logs.
  it.mock.method(console, 'error', () => {})
  return readCountriesMarket(body, 'SEK', body.instruments)!
}

test('a country keeps the periods that go over the day apart from the day a change starts on', (it) => {
  const body = inKronor(), { groups, map } = countries(it, body), rows = new Map(groups.flatMap((group) => group.rows).map((row) => [row.key, row]))
  assert.deepEqual(rows.get('hungary')!.acrossRates, ['1M', '1Y', '5Y'])
  assert.equal(rows.get('iceland')!.acrossRates, undefined)
  assert.deepEqual(map.bubbles.find(({ key }) => key === 'hungary')!.acrossRates, ['1M', '1Y', '5Y'])
  // Whatever else the answer says, nothing else of it changes.
  assert.deepEqual(JSON.parse(JSON.stringify(countries(it, body), (key, value) => (key === 'acrossRates' ? undefined : value))), JSON.parse(JSON.stringify(countries(it, without(body)))))
  assert.doesNotMatch(JSON.stringify([...rows.values()].map(({ late }) => late ?? null)), /sources/)
})

test('a table says once over which periods, and whether it is of every change', () => {
  const of = (...changes: [string, boolean][]) => acrossNote(changes.map(([period, across]) => ({ period, across })))
  assert.equal(of(['1M', true], ['1M', false], ['1Y', true]), 'Some changes over 1M and 1Y have exchange rates from two sources.')
  assert.equal(of(['1D', false], ['1M', true], ['1M', true]), 'Changes over 1M have exchange rates from two sources.')
  assert.deepEqual([of(['1D', false]), of()], [null, null])
})

test('the funds that hold a coin say it once for all of them', () => {
  const body = sent('crypto:qa-two-rates-funds/related', 'currency=EUR'), funds = (answer: Json) => readCoinFunds(answer, 'crypto:qa-two-rates-funds', 'EUR')!.funds
  assert.equal(acrossWords(funds(body)), 'Changes over 1 year have exchange rates from two sources.')
  assert.equal(acrossWords(funds(without(body))), null)
  assert.ok(funds(body).every(({ change }) => change?.late === undefined), 'and not beside each')
})

test('a year of what the exchange rate did says it in its reading', () => {
  const body = sent(`${FUND}/exposure`, 'currency=EUR'), said = (answer: Json) => readMoves(answer, FUND).currency!.views[0].columns.map((column) => column.said)
  assert.deepEqual(said(body), body.effects[0].years.map(({ year }: Json) => (year === 2026 ? ACROSS : undefined)))
  assert.ok(readMoves(without(body), FUND).currency!.views.every(({ columns }) => columns.every((column) => !('said' in column))))
})

test('an answer without them leaves no trace of them', () => {
  for (const [id, query] of [[COIN, ''], [OIL, '']]) assert.doesNotMatch(JSON.stringify(market(id, sent(`${id}/study`, query), 'USD')), /rateBreaks|acrossRates|exchange rate/i, id)
  const own = readCountryMarket(sent(`${COUNTRY}/study`, 'line=market'), COUNTRY, null)
  assert.doesNotMatch(JSON.stringify(own), /rateBreaks|acrossRates|two sources/)
  assert.doesNotMatch(JSON.stringify([readStudy(sent(`${FUND}/study`), FUND, false), readRelated(sent(`${FUND}/related`), FUND, false, '2026-12-26')]), /rateBreaks|two sources/)
})

test('days that are not in order, and a word where yes or no belongs, are refused', () => {
  const spoiled = (change: (body: Json) => void) => () => { const body = sent(`${COIN}/study`, 'currency=EUR'); change(body); return market(COIN, body) }
  assert.throws(spoiled((body) => { body.rateBreaks = ['2026-09-16', '2025-01-02'] }), AnswerError)
  assert.throws(spoiled((body) => { body.rateBreaks = '2026-09-16' }), AnswerError)
  assert.throws(spoiled((body) => { body.ranges.at(-1).changes[0].acrossRateSources = 'yes' }), AnswerError)
})
