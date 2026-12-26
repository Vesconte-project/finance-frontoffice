import assert from 'node:assert/strict'
import test from 'node:test'
import { ready } from '../lib/instruments/answer'
import { readCountryMarket } from '../lib/instruments/country-market-reader'
import { readMarketStudy } from '../lib/instruments/market-reader'
import { isPartless, partRows, partScale, partsOfCountry, partsOfIndex, type ReturnParts } from '../lib/instruments/return-parts'
import type { Answer } from '../lib/instruments/answer'
// The answers of the stub backend.
const { instrumentCountriesFixture } = require('../../e2e/fixtures/instrument-countries.mjs') as { instrumentCountriesFixture: (path: string, search?: URLSearchParams) => { body: unknown } } // eslint-disable-line @typescript-eslint/no-require-imports
const { instrumentMarketsFixture } = require('../../e2e/fixtures/instrument-markets.mjs') as { instrumentMarketsFixture: (path: string, search?: URLSearchParams) => { body: unknown } } // eslint-disable-line @typescript-eslint/no-require-imports

/* Where a return came from, of an index and of a country: how it is read, and what is said where it is not known. */

type Json = any // eslint-disable-line @typescript-eslint/no-explicit-any -- answers with whatever one test changes in them
const country = (slug: string, money: string | null = null, change: (body: Json) => void = () => {}) => { const body = structuredClone(instrumentCountriesFixture(`/v1/instruments/country:${slug}/study`, new URLSearchParams(`line=market${money ? `&currency=${money}` : ''}`)).body) as Json; change(body); return readCountryMarket(body, `country:${slug}`, money) }
const index = (slug: string, change: (body: Json) => void = () => {}, query = '') => { const body = structuredClone(instrumentMarketsFixture(`/v1/instruments/index:${slug}/study`, new URLSearchParams(query)).body) as Json; change(body); return readMarketStudy(body, `index:${slug}`, { kind: 'index', money: 'USD' }) }
const partsOf = (came: { parts: Answer<ReturnParts | null> } | null) => { assert.ok(came && came.parts.state === 'ready'); return came.parts.data }
const quiet = <T,>(ask: () => T): T => { const held = console.error; console.error = () => {}; try { return ask() } finally { console.error = held } }

test('the parts of an index multiply to its return, of the same days', () => {
  const { periods, none } = partsOf(index('qa-prices'))!
  assert.deepEqual([none, periods.map(({ key, yearly }) => [key, yearly])], [null, [['1Y', false], ['5Y', true], ['10Y', true], ['All', true]]])
  for (const { total, price, dividends, currency, basis, inPrice } of periods) {
    assert.ok(Math.abs(((1 + price / 100) * (1 + dividends! / 100) - 1) * 100 - total) < 0.001)
    assert.deepEqual([currency, basis, inPrice], [null, 'with dividends', false])
  }
  assert.deepEqual(partsOf(index('qa-prices', undefined, 'line=total_return')), { periods, none }, 'the same on each of its lines')
})

test('a country has the exchange rate too in another money than its own', () => {
  const own = partsOf(country('qa-north'))!.periods, other = partsOf(country('qa-north', 'USD'))!.periods
  assert.ok(own.every(({ currency }) => currency === null) && other.every(({ currency }) => currency !== null))
  assert.deepEqual(other.map(({ price, dividends }) => [price, dividends]), own.map(({ price, dividends }) => [price, dividends]))
  const { data } = partsOfCountry(ready(country('qa-north', 'USD'))) as { data: Json }
  assert.deepEqual([data.own, data.money, data.fund], ['EUR', 'USD', null])
  assert.deepEqual(partRows(other[0], data).map(({ key, name, basis }) => [key, name, basis]), [['price', 'Price', undefined], ['dividends', 'Dividends', undefined], ['currency', 'Exchange rate', 'Euro against the US dollar']])
})

test('dividends that nobody counts are said, never a zero, and those inside the price are named with it', () => {
  const apart = partsOf(country('iceland', 'EUR'))!.periods[0], inside = partsOfCountry(ready(country('egypt', 'EUR'))) as { data: Json }
  assert.deepEqual([apart.basis, partRows(apart, { own: 'USD', money: 'EUR' })[1]], ['without dividends', { key: 'dividends', name: 'Dividends', value: null, missing: 'Not counted' }])
  assert.deepEqual(partRows(inside.data.parts.periods[0], inside.data).map(({ name }) => name), ['Price and dividends', 'Exchange rate'])
  assert.ok(inside.data.fund.name)
})

test('where there are no parts the block is not there, and a backend that does not say leaves the place', () => {
  for (const [came, none] of [[index('qa-small'), 'one_part'], [index('qa-swings'), 'no_return'], [country('qa-bent'), 'short'], [country('iceland'), 'one_part'], [country('vietnam', 'USD'), 'no_value'], [country('romania', null, (body) => { for (const key of Object.keys(body)) if (key !== 'instrument') delete body[key]; Object.assign(body, { missing: 'no_index', noParts: 'no_value' }) }), 'no_value']] as const) assert.deepEqual(partsOf(came), { periods: [], none })
  assert.ok(isPartless(partsOfIndex(ready(index('qa-small')))))
  for (const came of [partsOfIndex(ready(index('qa-partial'))), partsOfCountry(ready(country('hungary'))), partsOfCountry(ready(country('qa-south'))), partsOfCountry(ready(null))]) assert.deepEqual([came, isPartless(came)], [{ state: 'ready', data: null }, false])
  assert.equal(isPartless(null), false)
  assert.deepEqual(partsOfCountry({ state: 'failed' }), { state: 'failed' })
})

test('a part without a figure for a reason that is not known is not worked out, and never no part at all', () => {
  const lose = (which: 'dividends' | 'currency', reason: string) => (body: Json) => { for (const one of body.parts) { one[which] = null; one.without[which] = reason; one.total = ((1 + one.price / 100) * (1 + (one.dividends ?? 0) / 100) * (1 + (one.currency ?? 0) / 100) - 1) * 100 } }
  const rowsOf = (which: 'dividends' | 'currency', reason: string) => partRows(partsOf(country('qa-north', 'USD', lose(which, reason)))!.periods[0], { own: 'EUR', money: 'USD' })
  assert.deepEqual(rowsOf('currency', 'tired')[2], { key: 'currency', name: 'Exchange rate', value: null, missing: 'Not worked out' })
  assert.equal(rowsOf('currency', 'fund_money')[2].missing, 'Inside the price')
  assert.equal(rowsOf('currency', 'same_money').length, 2)
  assert.equal(rowsOf('dividends', 'tired')[1].missing, 'Not worked out')
})

test('each period has its own days, and the longest can begin after the chart', () => {
  const { periods } = partsOf(index('qa-prices', (body) => { body.parts[0].to = '2026-12-14'; body.parts.at(-1).from = '2003-05-06' }))!
  assert.deepEqual([periods[0].to, periods[1].to, periods.at(-1)!.from], ['2026-12-14', '2026-12-24', '2003-05-06'])
})

test('only the periods that came are there, and the longest begins where both lines do', () => {
  const { periods } = partsOf(index('qa-paid'))!, chart = instrumentMarketsFixture('/v1/instruments/index:qa-paid/study', new URLSearchParams()).body as Json
  assert.deepEqual(periods.map(({ key }) => key), ['1Y', '10Y', 'All'])
  assert.equal(periods.at(-1)!.from, '2012-03-01')
  assert.ok(chart.series[0].points[0].date < '2012-03-01')
})

test('in the money of its fund, what the local money did is said to be inside the price', () => {
  const { data } = partsOfCountry(ready(country('qa-tardy-fund'))) as { data: Json }
  assert.ok(data.fund.name)
  assert.deepEqual(partRows(data.parts.periods[0], data).map(({ name, missing }) => [name, missing]), [['Price', undefined], ['Dividends', undefined], ['Exchange rate', 'Inside the price']])
})

test('who published the parts is said, with that they are worked out', () => {
  for (const [came, name] of [[index('qa-prices'), 'Return breakdown'], [country('qa-north'), 'Return by source']] as const) assert.ok(came!.sources.some(({ figures, ours }) => figures.includes(name) && ours.includes(name)), name)
})

test('one scale holds every period and its zero', () => {
  const { periods } = partsOf(country('qa-north', 'USD'))!, { min, max } = partScale(periods)
  // The rate alone can be the longest bar, on either side.
  for (const currency of [-90, 900]) { const ends = partScale([{ ...periods[0], currency }]); assert.equal(currency < 0 ? ends.min : ends.max, currency) }
  assert.ok(min <= 0 && periods.every(({ price, dividends, currency }) => [price, dividends!, currency!].every((one) => one >= min && one <= max)))
})

test('parts that do not hold fail their block, and the figures of the market stay', () => {
  const bad: ((body: Json) => void)[] = [
    (body) => { const last = body.parts.at(-1); Object.assign(last, { dividends: null, total: last.price, basis: 'without_dividends', without: { ...last.without, dividends: 'short' } }) },
    (body) => { body.parts[0].total += 1 }, (body) => { body.parts[0].to = body.parts[0].from }, (body) => { body.parts[0].yearly = true }, (body) => { body.parts[1].range = '1Y' }, (body) => { body.parts[0].without = {} },
    (body) => { body.parts[0].without.dividends = 'short' }, (body) => { body.parts[0].basis = 'without_dividends' }, (body) => { body.parts = [] }, (body) => { body.noParts = 'short' }, (body) => { delete body.parts; body.noParts = 'tired' }, (body) => { body.parts = null },
  ]
  bad.forEach((change, at) => { const came = quiet(() => index('qa-prices', change)); assert.deepEqual([came.parts.state, came.value !== null], ['failed', true], `${at}`) })
})
