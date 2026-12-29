import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { readCoinBeside, readCommodityBeside } from '../lib/instruments/beside-reader'
import { AnswerError, lateStart } from '../lib/instruments/contract'
import { formatInstrumentValue } from '../lib/instruments/format'
import { forgetListedFunds } from '../lib/instruments/listed-funds'
import { readCoinYears, readDailyMoves, readMarketRelated, readMarketStudy, readWorldMarkets } from '../lib/instruments/market-reader'
import { coinLinks, coinPortfolio, coinYears, dailyMoves, findMarket, marketRelated, marketStudy, worldMarkets } from '../lib/instruments/market-source'
import { dividendsChoice, type MarketKind } from '../lib/instruments/markets'
import { withPagesBeingBuilt } from '../lib/instruments/without-figures'
import { viewDefault, viewValue } from '../lib/view-params'
// The answers of the stub backend.
const { instrumentMarketsFixture, instrumentMarketsRows, levelOn } = require('../../e2e/fixtures/instrument-markets.mjs') as { instrumentMarketsFixture: (path: string, search?: URLSearchParams) => Sent | null; instrumentMarketsRows: () => Json[]; levelOn: (id: string, line: string, date: string, money?: string) => number } // eslint-disable-line @typescript-eslint/no-require-imports

const { instrumentCommoditiesFixture } = require('../../e2e/fixtures/instrument-commodities.mjs') as { instrumentCommoditiesFixture: (path: string) => Sent | null } // eslint-disable-line @typescript-eslint/no-require-imports -- a plain module of the stub

/* Indexes, coins and company credit on a backend's answers: how they are read, which address has a page, what each failure becomes. */

type Json = any // eslint-disable-line @typescript-eslint/no-explicit-any -- answers with whatever one test changes in them
type Sent = { status: number; body: unknown; headers?: Record<string, string> }
const PRICES = 'index:qa-prices', PAID = 'index:qa-paid', SMALL = 'index:qa-small', SWINGS = 'index:qa-swings', BIT = 'crypto:qa-bit', BONDS = 'credit:qa-bonds'
const FIGURES = 'change_1d,change_1w,change_1m,change_1y,change_5y'
const kindOf = (id: string) => id.split(':')[0] as MarketKind
const sent = (path: string, search = ''): Json => structuredClone(instrumentMarketsFixture(`/v1/instruments/${path}`, new URLSearchParams(search))!.body)
const read = (id: string, answer: Json, money = 'USD') => readMarketStudy(answer, id, { kind: kindOf(id), money })!
const study = (id: string, search = '', money = 'USD') => read(id, sent(`${id}/study`, search), money)
const related = (id: string, answer = sent(`${id}/related`), money = 'USD') => readMarketRelated(answer, id, { kind: kindOf(id), money })
const world = (answer: Json = sent('values', `kind=index&figures=${FIGURES}&dates=2026-12-25`)) => readWorldMarkets(answer)
const near = (one: number | null, other: number) => assert.ok(one !== null && Math.abs(one - other) < 1e-9, `${one} is not ${other}`)
const change = (id: string, line: string, from: string, to: string, money?: string) => Number(((levelOn(id, line, to, money) / levelOn(id, line, from, money) - 1) * 100).toFixed(2))

/* ---------- Indexes of shares ---------- */

test('an index is its level in points, with the day it is of and whether dividends count', () => {
  const { name, line, value, change: moved, chapter, shares, basis } = study(PRICES)
  assert.deepEqual([name, line, shares, basis], ['Qa Prices', 'Index', true, 'without dividends'])
  assert.deepEqual(value, { value: levelOn(PRICES, 'level', '2026-12-24'), unit: { kind: 'index', decimals: 2 }, dateLabel: 'Close', date: '2026-12-24' })
  assert.deepEqual([moved!.unit, moved!.tone, moved!.period, moved!.basis], ['percent', 'price', 'since Dec 23, 2026', 'without dividends'])
  near(moved!.value, change(PRICES, 'level', '2026-12-23', '2026-12-24'))
  assert.deepEqual([chapter!.context, chapter!.over], ['without dividends', undefined])
  assert.ok(chapter!.view.ranges.every(({ changes }) => changes[0].basis === 'without dividends'))
})

test('an index of prices is nowhere said to count dividends, and one with them says it in every reading', () => {
  const named = (id: string, search = '') => JSON.stringify([study(id, search).chapter!.context, study(id, search).chapter!.view.measures.map(({ name }) => name), study(id, search).change])
  for (const [id, search] of [[PRICES, ''], [PAID, 'line=price_only'], [SMALL, '']]) { assert.doesNotMatch(named(id, search), /with dividends/); assert.match(named(id, search), /without dividends/) }
  for (const [id, search] of [[PRICES, 'line=total_return'], [PAID, '']]) { assert.doesNotMatch(named(id, search), /without/); assert.match(named(id, search), /Return over 12 months, with dividends/) }
})

test('the word of an index and the word of its changes have to agree', () => {
  const answer = sent(`${PRICES}/study`)
  answer.change.basis = 'payouts'
  assert.throws(() => read(PRICES, answer), AnswerError)
  const silent = sent(`${PAID}/study`)
  silent.ranges[2].changes[0].basis = null
  assert.throws(() => read(PAID, silent), AnswerError)
})

test('where an index has both, the reader chooses, and it opens on the one people quote', () => {
  const of = (id: string) => dividendsChoice(study(id).lines)
  assert.deepEqual(of(PRICES)!.options, [{ value: 'level', label: 'Without dividends' }, { value: 'total_return', label: 'With dividends' }])
  assert.deepEqual(of(PAID)!.options, [{ value: 'level', label: 'With dividends' }, { value: 'price_only', label: 'Without dividends' }])
  assert.deepEqual([viewDefault(of(PAID)!), viewValue(of(PAID)!, 'price_only'), viewValue(of(PAID)!, 'total_return')], ['level', 'price_only', 'level'])
  assert.deepEqual([of(SMALL), of(SWINGS)], [null, null])
  assert.equal(study(PAID, 'line=price_only').value!.value, levelOn(PAID, 'price_only', '2026-12-24'))
})

test('the readings of an index have their words, and one without words here is left out', () => {
  assert.deepEqual(study(PRICES).chapter!.view.measures.map(({ label, name }) => [label, name]), [
    ['Below high', 'Below the last high, without dividends'], ['Daily move', 'Middle daily move over 3 months, up or down'], ['Past year', 'Change over 12 months, without dividends'],
  ])
  const answer = sent(`${PRICES}/study`), keep = console.error, said: string[] = []
  answer.measures.push({ ...answer.measures[0], key: 'next_thing' })
  console.error = (...text) => { said.push(text.join(' ')) }
  try { assert.equal(read(PRICES, answer).chapter!.view.measures.length, 3) } finally { console.error = keep }
  assert.match(said.join(), /\[index\].*next_thing/)
})

test('a point of the chart has no more digits than were sent, and the band has them all', () => {
  const answer = sent(`${PRICES}/study`), end = answer.series[0].points.at(-1)
  answer.value.value = 26305.62
  end.value = 26305.6
  const { value, chapter } = read(PRICES, answer), { unit, series } = chapter!.view
  assert.equal(formatInstrumentValue(value!.value!, value!.unit), '26,305.62')
  assert.equal(formatInstrumentValue(series[0].points.at(-1)!.value, unit), '26,305.6')
  assert.deepEqual([1005.19, 340.5, 16.2, 123456, 1234567].map((one) => formatInstrumentValue(one, unit)), ['1,005.19', '340.50', '16.20', '123,456', '1,234,567'])
  // A price has its cents, or none: 82,341.2 is no amount.
  const coin = study(BIT).chapter!.view.unit
  assert.deepEqual([82341.2, 9341.25, 0.41, 0].map((one) => formatInstrumentValue(one, coin)), ['$82,341', '$9,341.25', '$0.41', '$0.00'])
})

test('days without a figure are asked of every answer, and one that does not say is refused', () => {
  const answer = sent(`${PRICES}/study`)
  answer.series[0].holes = [{ from: '2020-03-02', to: '2020-03-31' }]
  assert.equal(read(PRICES, answer).chapter!.view.gaps!.length, 1)
  delete answer.series[0].holes
  assert.throws(() => read(PRICES, answer), AnswerError)
})

/* ---------- An index in points ---------- */

test('an index in points has a level and points, never a return, a colour or a word on dividends', () => {
  const { shares, basis, value, change: moved, chapter, levels } = study(SWINGS)
  assert.deepEqual([shares, basis, value!.value, value!.unit], [false, null, levelOn(SWINGS, 'level', '2026-12-24'), { kind: 'index', decimals: 2 }])
  assert.deepEqual([moved!.unit, moved!.tone, moved!.basis], ['points', 'neutral', undefined])
  assert.deepEqual([chapter!.context, chapter!.over, chapter!.view.measures], [undefined, 'expected swings in share prices', []])
  assert.ok(chapter!.view.ranges.every(({ changes }) => changes[0].unit === 'points'))
  assert.deepEqual(levels!.rows.map(({ label, below, common }) => [label, typeof below, common]), [['1 year', 'number', undefined], ['5 years', 'number', undefined], ['10 years', 'number', undefined], ['Since 1995', 'number', undefined]])
  assert.equal(levels!.rows[0].below, sent(`${SWINGS}/study`).levels[0].below)
  assert.equal(related(SWINGS), null)
})

/* ---------- World markets ---------- */

test('the markets of the world stand apart by whether they count dividends, one row a line', () => {
  const { date, groups, sources } = world()
  assert.equal(date, '2026-12-24')
  assert.deepEqual(groups.map(({ basis }) => basis), ['without dividends', 'with dividends'])
  const names = groups.map(({ rows }) => rows.map(({ name }) => name))
  assert.deepEqual(names, [['Qa Paid', 'Qa Partial', 'Qa Prices', 'Qa Small'], ['Qa Paid', 'Qa Prices', 'Qa Reward']])
  assert.ok(!JSON.stringify(groups).includes('Qa Swings'), 'one in points has no return')
  const own = groups[1].rows.find(({ name }) => name === 'Qa Prices')!
  assert.deepEqual([own.href, own.date], ['/indices/qa-prices?figure=total_return', undefined])
  near(own.changes['1Y'], change(PRICES, 'total_return', '2025-12-24', '2026-12-24'))
  assert.deepEqual([groups[0].rows.find(({ name }) => name === 'Qa Prices')!.href, groups[1].rows.find(({ name }) => name === 'Qa Reward')!.href], ['/indices/qa-prices', '/indices/qa-reward'])
  // One whose source is behind says its own day.
  assert.equal(groups[0].rows.find(({ name }) => name === 'Qa Small')!.date, '2026-12-21')
  assert.deepEqual(sources.map(({ figures, ours }) => [figures, ours]), [[['World markets'], ['World markets']]])
})

test('the day of the table is the one most markets have, not the first or the last', () => {
  const answer = sent('values', `kind=index&figures=${FIGURES}&dates=2026-12-25`)
  for (const row of answer.rows) row.newest.date = row.instrument === PAID ? '2026-12-25' : row.instrument === SMALL ? '2026-12-21' : '2026-12-24'
  answer.rows.sort((a: Json, b: Json) => Number(b.instrument === SMALL) - Number(a.instrument === SMALL))
  const { date, groups } = world(answer), dates = Object.fromEntries(groups[0].rows.map(({ name, date: own }) => [name, own]))
  assert.equal(date, '2026-12-24')
  assert.deepEqual([dates['Qa Paid'], dates['Qa Small'], dates['Qa Prices']], ['2026-12-25', '2026-12-21', undefined])
})

test('a change is called by its period up to a weekend with its holidays, and by its first day beyond', () => {
  const cases: [string, string, string, string | null][] = [
    ['1D', '2026-12-23', '2026-12-24', null],
    // From Friday to Monday, and from Maundy Thursday to the Tuesday after.
    ['1D', '2026-12-18', '2026-12-21', null], ['1D', '2026-04-02', '2026-04-07', null],
    ['1D', '2001-04-12', '2001-04-18', 'since Apr 12, 2001'], ['1W', '2026-12-13', '2026-12-24', null], ['1W', '2026-12-12', '2026-12-24', 'since Dec 12, 2026'],
    // A month before the last day of March is the last of February.
    ['1M', '2026-02-24', '2026-03-31', null], ['1M', '2026-02-23', '2026-03-31', 'since Feb 23, 2026'], ['1Y', '2025-02-28', '2026-02-28', null], ['5Y', '2021-12-11', '2026-12-24', 'since Dec 11, 2021'],
    // Whole months, and the whole record.
    ['1Y', '2025-10', '2026-10', null], ['1Y', '2025-09', '2026-10', 'since Sep 2025'], ['All', '1973-01', '2026-10', null],
  ]
  for (const [period, from, to, says] of cases) assert.equal(lateStart(period, from, to), says, `${period} ${from} ${to}`)
})

test('a market whose change starts before its period does says since when, in that period alone', () => {
  const answer = sent('values', `kind=index&figures=${FIGURES}&dates=2026-12-25`), rows = (sent: Json) => world(sent).groups.flatMap(({ rows }) => rows)
  assert.ok(rows(answer).every((row) => row.late === undefined))
  answer.rows.find((row: Json) => row.figure === 'change_1d' && row.instrument === SMALL).newest.from = '2026-12-10'
  assert.deepEqual(rows(answer).filter(({ late }) => late).map(({ id, late }) => [id, late]), [[SMALL, { '1D': 'since Dec 10, 2026' }]])
  // A backend that does not say when a change starts.
  for (const row of answer.rows) delete row.newest.from
  assert.ok(rows(answer).every((row) => row.late === undefined))
})

test('a market without a word on dividends is refused, and a change nobody has is missing', () => {
  const quiet = sent('values', `kind=index&figures=${FIGURES}&dates=2026-12-25`)
  quiet.rows[0].basis = null
  assert.throws(() => world(quiet), AnswerError)
  const young = sent('values', `kind=index&figures=${FIGURES}&dates=2026-12-25`), five = young.rows.find((row: Json) => row.figure === 'change_5y' && row.instrument === SMALL)
  five.newest = null
  assert.equal(world(young).groups[0].rows.find(({ name }) => name === 'Qa Small')!.changes['5Y'], null)
})

/* ---------- Related ---------- */

test('the indexes around one are indexes of shares, and one that counts dividends when it does not says so', () => {
  const { connections, line, counted } = related(PRICES)!, reward = connections.find(({ name }) => name === 'Qa Reward')!, paid = connections.find(({ name }) => name === 'Qa Paid')!
  assert.equal(counted, 'without dividends')
  assert.ok(connections.every(({ kind, group, link }) => kind === 'index' && group === 'Share indexes' && typeof link!.value === 'number'))
  assert.deepEqual([reward.change!.basis, reward.basis], ['with dividends', '53 weeks, with dividends'])
  assert.deepEqual([paid.change!.basis, paid.basis], ['without dividends', '53 weeks'])
  assert.equal(line!.length, 40)
  assert.equal(related(PAID)!.counted, 'with dividends')
  const mixed = sent(`${PRICES}/related`)
  mixed.peers[0].instrument.kind = 'crypto'
  assert.throws(() => related(PRICES, mixed), AnswerError)
})

test('the wheel holds the twenty that move most with it, for or against, and says how many there were', () => {
  const answer = sent(`${PRICES}/related`), [one] = answer.peers
  // Sent weakest first, and every third one moves against it.
  answer.peers = Array.from({ length: 23 }, (_, place) => ({ ...one, instrument: { id: `index:qa-${place}`, kind: 'index', name: `Qa ${place}` }, link: { ...one.link, low: -1, high: 1, value: (place % 3 ? 1 : -1) * (0.2 + place * 0.03) } }))
  const { connections, held } = related(PRICES, answer)!
  assert.equal(held, 23)
  assert.deepEqual(connections.map(({ name }) => name), Array.from({ length: 20 }, (_, place) => `Qa ${22 - place}`))
})

test('the coins around one are counted in the reader’s money, and one too young has none', () => {
  const { connections, counted } = related(BIT, sent(`${BIT}/related`, 'currency=EUR'), 'EUR')!
  assert.deepEqual([connections.map(({ name }) => name), counted], [['Qa Ether', 'Qa Young'], 'in euros'])
  assert.equal(connections[0].change!.basis, 'price, in euros')
  assert.throws(() => related(BIT, sent(`${BIT}/related`, 'currency=EUR'), 'USD'), AnswerError)
  assert.deepEqual(related('crypto:qa-fresh')!.connections, [])
  assert.equal(related(BIT, sent(`${BIT}/related`, 'currency=KRW'), 'KRW'), null)
  assert.equal(related(BONDS), null)
})

/* ---------- Coins ---------- */

test('a coin is its price in the reader’s money, on every day of the week', () => {
  const { line, value, change: moved, chapter, shares, basis, levels, money } = study(BIT, 'currency=EUR', 'EUR')
  assert.deepEqual([line, shares, basis, levels, money], ['Crypto', false, null, null, 'EUR'])
  assert.deepEqual([value!.value, value!.unit, value!.date], [levelOn(BIT, 'price', '2026-12-23', 'EUR'), { kind: 'money', currency: 'EUR' }, '2026-12-23'])
  assert.deepEqual([moved!.tone, moved!.basis, chapter!.context], ['price', undefined, 'in euros'])
  near(moved!.value, change(BIT, 'price', '2026-12-22', '2026-12-23', 'EUR'))
  assert.ok(chapter!.view.series[0].points.some(({ date }) => new Date(date).getUTCDay() === 0), 'a Sunday is a day like any other')
  assert.equal(chapter!.view.measures.at(-1)!.name, 'Change over 12 months, in euros')
  assert.throws(() => study(BIT, 'currency=EUR', 'USD'), AnswerError)
  const none = study(BIT, 'currency=KRW', 'KRW')
  assert.deepEqual([none.missing, none.value, none.chapter, none.name], ['no_rate', null, null, 'Qa Bit'])
})

test('what a coin made between the start of a year and the end of another is worked out from the last price of each', () => {
  const { grid, money } = readCoinYears(sent('values', `instrument=${BIT}&figures=price&every=year&currency=EUR`), BIT, 'EUR'), at = (day: string) => levelOn(BIT, 'price', day, 'EUR')
  assert.deepEqual([grid!.from, grid!.to, grid!.lastDate, grid!.cells.length, money], [2015, 2026, '2026-12-23', 78, 'EUR'])
  const cell = (bought: number, sold: number) => grid!.cells.find((one) => one.bought === bought && one.sold === sold)!, one = (value: number) => Number(value.toFixed(1))
  // The start of a year is the last price of the one before.
  assert.equal(cell(2020, 2020).value, one((at('2020-12-31') / at('2019-12-31') - 1) * 100))
  assert.equal(cell(2020, 2022).total, one((at('2022-12-31') / at('2019-12-31') - 1) * 100))
  assert.equal(cell(2020, 2022).value, one(((at('2022-12-31') / at('2019-12-31')) ** (1 / 3) - 1) * 100))
  // A year that still runs is not a whole one: what it made so far, and no yearly return made of it.
  assert.equal(cell(2026, 2026).value, one((at('2026-12-23') / at('2025-12-31') - 1) * 100))
  assert.equal(cell(2025, 2026).value, one(((at('2026-12-23') / at('2024-12-31')) ** (1 / (1 + 357 / 365)) - 1) * 100))
})

test('a year without a price leaves its cells empty, and a coin of this year has no grid', () => {
  const answer = sent('values', `instrument=${BIT}&figures=price&every=year&currency=USD`)
  answer.rows[0].values[3] = null
  answer.rows[0].days[3] = null
  const { grid } = readCoinYears(answer, BIT, 'USD')
  assert.deepEqual(grid!.cells.filter(({ value }) => value === null).every(({ bought, sold, missing }) => (bought === 2018 || sold === 2017) && missing === 'No price'), true)
  assert.ok(grid!.cells.some(({ value }) => value === null))
  assert.equal(readCoinYears(sent('values', 'instrument=crypto:qa-fresh&figures=price&every=year&currency=USD'), 'crypto:qa-fresh', 'USD').grid, null)
  assert.deepEqual(readCoinYears(sent('values', `instrument=${BIT}&figures=price&every=year&currency=KRW`), BIT, 'KRW'), { grid: null, money: 'KRW', missing: 'no_rate', sources: [] })
  assert.throws(() => readCoinYears(answer, 'crypto:qa-ether', 'USD'), AnswerError)
})

const usual = (ids: string[]): Json => sent('values', `instrument=${ids.join(',')}&figures=usual_day&dates=2026-12-25,2021-12-25`)
test('the usual move of each asset is that of the two days asked for, and of an index that of its own line', () => {
  const answer = usual([BIT, PRICES, 'crypto:qa-young', SWINGS]), of = (id: string) => answer.rows.find((row: Json) => row.instrument === id && row.line !== 'total_return').values
  assert.deepEqual(readDailyMoves(answer, BIT).rows.map(({ key, name, now, before }) => [key, name, now, before]), [
    [BIT, 'Qa Bit', ...of(BIT)], [PRICES, 'Qa Prices', ...of(PRICES)], ['crypto:qa-young', 'Qa Young', of('crypto:qa-young')[0], null],
  ])
  assert.notEqual(of(PRICES)[0], answer.rows.find((row: Json) => row.line === 'total_return').values[0])
  // Without the coin itself there is nothing to compare.
  answer.rows[0].values = [null, null]
  assert.deepEqual(readDailyMoves(answer, BIT), { rows: [], sources: [] })
  assert.throws(() => readDailyMoves(answer, 'crypto:qa-ether'), AnswerError)
})

/* ---------- What a coin moved with, and a fund with a part of it ---------- */

const besides = (id: string, money = 'USD', change: (answer: Json) => void = () => {}) => { const answer = sent(`${id}/exposure`, `currency=${money}`); change(answer); return readCoinBeside(answer, id, money) }

test('what a coin moved with has its window, its range and its page, in the money asked for', () => {
  const { found, money, sources } = besides(BIT, 'EUR')!.links, raw = sent(`${BIT}/exposure`, 'currency=EUR').others
  assert.deepEqual([money, found!.windows.map(({ key }) => key), found!.ownAxis.label], ['EUR', ['1Y', '3Y', '10Y'], 'Qa Bit'])
  assert.deepEqual(found!.factors.map(({ name, code, href }) => [name, code, href]), [
    ['Large US companies', 'SPY', '/stocks/SPY'], ['US bonds', 'AGG', '/stocks/AGG'], ['Gold', 'GLD', '/stocks/GLD'], ['Qa Dollar', 'against other currencies', '/currencies/qa-dollar'],
  ])
  // The range and the luck come as they were sent, with how many were compared.
  const { key, link } = raw[0].windows[0], sentThrough = raw[0].through.at(-1), { through } = found!.factors[0]
  assert.deepEqual([key, found!.factors[0].link['1Y'], link.compared], ['1Y', link, 4])
  assert.deepEqual([through.series.points.at(-1), through.range.at(-1), through.right], [{ date: sentThrough.date, value: sentThrough.link.value }, { date: sentThrough.date, low: sentThrough.link.low, high: sentThrough.link.high }, 95])
  assert.deepEqual(sources.map(({ figures, ours }) => [figures, ours]), [[['Correlation'], ['Correlation']]])
  // One of this year has moved with nothing for long enough.
  assert.deepEqual([besides('crypto:qa-fresh')!.links.found, besides('crypto:qa-fresh')!.links.missing], [null, null])
})

test('a fund with each part of the coin is read by the year it starts, with its falls, its waits and its return', () => {
  const { mixes, money } = besides(BIT, 'EUR')!.portfolio, raw = sent(`${BIT}/exposure`, 'currency=EUR').portfolio, { starts, fund, to } = mixes!, last = starts.at(-1)!, sentLast = raw.starts.at(-1)
  assert.deepEqual([money, fund, to, starts.length, last.year, last.from], ['EUR', 'Qa World Shares ETF', '2026-12-18', raw.starts.length, 2023, '2022-12-30'])
  assert.deepEqual(last.mixes.map(({ share }) => share), [0, 1, 2, 5, 10])
  assert.deepEqual({ ...last.mixes[2], below: { ...last.mixes[2].below } }, { share: 2, yearly: sentLast.mixes[2].yearly, worst: sentLast.mixes[2].worst.value, swings: sentLast.mixes[2].swings, below: { weeks: 102, over: true } })
  assert.deepEqual(last.mixes.map(({ below }) => below!.over), [true, true, true, true, false])
  const never = besides(BIT, 'USD', (answer) => { Object.assign(answer.portfolio.starts[0].mixes[0], { worst: null, longest: null, swings: null }) })!.portfolio.mixes!.starts[0].mixes[0]
  assert.deepEqual([never.worst, never.below, never.swings], [0, null, null])
})

test('a reason without words here closes the portfolio alone, and is logged', (t) => {
  const logged = t.mock.method(console, 'error', () => undefined), { links, portfolio } = besides('crypto:qa-young', 'USD', (answer) => { answer.noPortfolio = 'unheard_of' })!
  assert.deepEqual([portfolio.mixes, portfolio.why, links.found!.factors.length], [null, 'other', 4])
  assert.match(String(logged.mock.calls[0].arguments), /unheard_of/)
  assert.throws(() => besides(BIT, 'USD', (answer) => { answer.noPortfolio = 'unheard_of' }), AnswerError, 'a portfolio and a reason for none')
})

test('a coin without a portfolio says why, and only its own youth is said of the coin', () => {
  const why = (id: string, reason?: string) => besides(id, 'USD', (answer) => { if (reason) answer.noPortfolio = reason })!.portfolio.why
  assert.deepEqual([why('crypto:qa-young'), why('crypto:qa-ether')], ['few_years', 'price_gap'])
  for (const reason of ['fund_not_listed', 'fund_no_price', 'fund_stopped', 'fund_few_years']) assert.equal(why('crypto:qa-young', reason), 'fund', reason)
  const { links, portfolio } = besides(BIT, 'KRW')!
  assert.deepEqual([links.found, links.missing, portfolio.mixes, portfolio.why], [null, 'no_rate', null, 'no_rate'])
  assert.equal(besides(BIT, 'USD', (answer) => { answer.missing = 'no_source' }), null)
})

/**
 * Real answers of the backend, each under what was asked, with most of their points left out. The `link` of a coin is worked out by the backend's own `app/trust.py` from the
 * weeks recorded here. The months behind the currencies of a commodity are not in the file, so those currencies are not either.
 */
const RECORDED = JSON.parse(readFileSync('e2e/fixtures/calculated-answers.json', 'utf8')) as Record<string, Json>
const recorded = (path: string): Json => structuredClone(RECORDED[path])
test('real answers of the backend are read', () => {
  const coin = readCoinBeside(recorded('crypto:bitcoin/exposure?currency=EUR'), 'crypto:bitcoin', 'EUR')!, young = readCoinBeside(recorded('crypto:sui/exposure?currency=USD'), 'crypto:sui', 'USD')!
  assert.deepEqual([coin.links.found!.factors.length, coin.portfolio.mixes!.starts.map(({ year }) => year)], [5, [2022, 2023]])
  assert.deepEqual([young.links.found!.factors.length, young.portfolio.why], [5, 'few_years'])
  const { quarters } = readCommodityBeside({ ...recorded('commodity:crude-oil/exposure'), currencies: null }, 'commodity:crude-oil')
  assert.ok(quarters && 'beside' in quarters && quarters.beside.length === 2)
  assert.deepEqual(readDailyMoves(recorded(Object.keys(RECORDED).find((path) => path.startsWith('values'))!), 'crypto:bitcoin').rows.map(({ key }) => key), ['crypto:bitcoin', 'index:sp-500', 'crypto:sui'])
})

/** What an answer is made of: its fields, the kind of each, and every code that is no name of its own. */
const CODES = new Set(['kind', 'missing', 'noPortfolio', 'reset', 'without', 'key', 'provider', 'figure', 'figures', 'ours', 'basis', 'every'])
const madeOf = (value: Json, at = '', code = false): string[] => (Array.isArray(value) ? value.flatMap((one) => madeOf(one, `${at}[]`, code)) : value && typeof value === 'object' ? Object.entries(value).flatMap(([key, one]) => madeOf(one, `${at}.${key}`, CODES.has(key))) : [code ? `${at}=${value}` : `${at}: ${value === null ? 'null' : typeof value}`])
test('the invented answers are made of what the real ones are', () => {
  const real = (start: string) => new Set(Object.keys(RECORDED).filter((path) => path.startsWith(start)).flatMap((path) => madeOf(RECORDED[path])))
  const coins = [...[BIT, 'crypto:qa-young'].map((id) => sent(`${id}/exposure`)), sent(`${BIT}/exposure`, 'currency=EUR')], goods = ['commodity:qa-oil', 'commodity:qa-coal'].map((id) => structuredClone(instrumentCommoditiesFixture(`/v1/instruments/${id}/exposure`)!.body))
  for (const [start, invented] of [['crypto', coins], ['commodity', goods], ['values', [usual([BIT, PRICES, 'crypto:qa-young'])]]] as const) {
    const known = real(start)
    assert.ok(known.size > 10, start)
    // The contract lets a price have no inflation beside it, and none of the real ones is so.
    assert.deepEqual([...new Set(invented.flatMap((answer) => madeOf(answer)))].filter((part) => !known.has(part) && part !== '.quarters.inflation: null' && !part.startsWith('.currencies')), [], start)
  }
})

test('ties and portfolios that are not what the page says of them are refused', () => {
  const changes: ((answer: Json) => void)[] = [
    (a) => { a.portfolio.reset = 'month' }, (a) => { a.portfolio.without = ['costs'] }, (a) => { a.portfolio.currency = 'EUR' }, (a) => { a.currency = 'EUR' }, (a) => { a.portfolio.shares = [1, 2, 5, 10, 20] },
    (a) => { a.portfolio.starts[0].mixes.pop() }, (a) => { a.portfolio.starts[0].mixes.reverse() }, (a) => { a.portfolio.starts = [] }, (a) => { a.portfolio.starts[0].mixes[1].longest.to = '2020-01-03' },
    (a) => { a.noPortfolio = 'few_years' }, (a) => { delete a.portfolio }, (a) => { delete a.portfolio; a.noPortfolio = 7 },
    (a) => { a.others[0].windows[0].link.low = 0.99 }, (a) => { delete a.others[0].windows[0].link.high }, (a) => { a.others[0].windows[0].link.luck = 0 }, (a) => { a.others[0].windows[0].link.compared = null }, (a) => { delete a.others[0].windows[0].link }, (a) => { delete a.others[0].through[0].link }, (a) => { a.others[0].windows[0].link.rows = 999 }, (a) => { a.others[0].weeks.own.pop() }, (a) => { a.others[0].instrument.kind = 'crypto' },
  ]
  for (const change of changes) assert.throws(() => besides(BIT, 'USD', change), AnswerError, String(change))
})

/* ---------- Company credit ---------- */

test('company credit is read by month, in points, and its months say how many were lower', () => {
  const { line, value, change: moved, chapter, levels, shares } = study(BONDS), all = sent(`${BONDS}/study`)
  assert.deepEqual([line, value!.date, value!.dateLabel, value!.unit, shares], ['Corporate bonds', '2026-11', 'Month', { kind: 'points' }, false])
  assert.deepEqual([moved!.period, moved!.unit, moved!.tone], ['since Oct 2026', 'points', 'neutral'])
  assert.deepEqual([chapter!.over, chapter!.context], ['over US government bonds', undefined])
  assert.deepEqual([chapter!.view.series[0].points[0].date, chapter!.view.ranges.at(-1)!.from, chapter!.view.ranges.at(-1)!.changes[0].period], ['1973-01', '1973-01', 'since Jan 1973'])
  assert.deepEqual(chapter!.view.measures.map(({ label, of }) => [label, of]), [['Not explained by defaults', undefined]])
  const last = levels!.bins.at(-1)!
  assert.deepEqual([last.key, last.label, last.below], ['All', 'Since 1973', all.levels.at(-1).below])
  assert.equal(last.bins.reduce((sum, { count }) => sum + count, 0), 647)
  assert.ok(last.bins.every(({ from }, index) => index === 0 || from === last.bins[index - 1].to) && last.bins.every(({ from, to }) => to > from))
  const day = sent(`${BONDS}/study`)
  day.value.date = '2026-11-02'
  assert.throws(() => read(BONDS, day), AnswerError)
})

/* ---------- Refusals ---------- */

test('an answer that breaks the contract is refused whole', () => {
  const broken: [string, string, (answer: Json) => void][] = [
    ['another line', PRICES, (answer) => { answer.value.says = 'price' }], ['another instrument', PRICES, (answer) => { answer.instrument.id = PAID }], ['another kind', BIT, (answer) => { answer.instrument.kind = 'index' }],
    ['an index in money', PRICES, (answer) => { answer.unit = { kind: 'money', currency: 'USD' } }], ['a return of one in points', SWINGS, (answer) => { answer.ranges[0].changes[0].unit = 'percent' }], ['a coin in points', BIT, (answer) => { answer.change.unit = 'points' }],
    ['a word on dividends nobody knows', PRICES, (answer) => { answer.basis = 'net' }], ['the day', PRICES, (answer) => { answer.value.date = '2026-12-23' }], ['a share of over a hundred', SWINGS, (answer) => { answer.levels[0].below = 101 }], ['dividends of a coin', BIT, (answer) => { answer.basis = 'without_dividends' }], ['a reason nobody knows', BIT, (answer) => { answer.missing = 'later' }],
  ]
  for (const [name, id, spoil] of broken) {
    const answer = sent(`${id}/study`)
    read(id, structuredClone(answer))
    spoil(answer)
    assert.throws(() => read(id, answer), AnswerError, name)
  }
})

test('rates that cannot be read now are a block that did not load, not a money without a rate', () => {
  const answer = sent(`${BIT}/study`, 'currency=KRW')
  answer.missing = 'fx_rates_unavailable'
  assert.throws(() => read(BIT, answer, 'KRW'), /exchange rates/)
})

test('a price of a fraction of a cent keeps digits that count', () => {
  const written = (id: string, money: string) => { const { value } = study(id, `currency=${money}`, money); return formatInstrumentValue(value!.value!, value!.unit) }
  assert.deepEqual([written('crypto:qa-young', 'EUR'), written(BIT, 'EUR')], ['€0.0001302', `€${levelOn(BIT, 'price', '2026-12-23', 'EUR').toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`])
})

test('a wheel holds the twenty that move most with it, for or against, and says of how many', () => {
  const answer = sent(`${PRICES}/related`), [model] = answer.peers, few = related(PRICES)!
  answer.peers = Array.from({ length: 23 }, (_, place) => ({ ...structuredClone(model), instrument: { ...model.instrument, id: `index:qa-many-${place}`, name: `Qa Many ${place}` } }))
  const many = related(PRICES, answer)!
  assert.deepEqual([many.connections.length, many.held, few.held], [20, 23, few.connections.length])
})

/* ---------- Which addresses get the page, and what each block asks ---------- */

const INDEX = '/v1/instruments/index'
const whole = (path: string, search: URLSearchParams): Sent => (path === INDEX ? { status: 200, body: { items: instrumentMarketsRows() } } : instrumentMarketsFixture(path, search) ?? { status: 404, body: {} })
async function withBackend(reply: (path: string, search: URLSearchParams) => Sent | Promise<Sent>, run: (asked: string[], said: string[]) => Promise<void>) {
  const names = ['BACKEND_BASE_URL', 'CLERK_SECRET_KEY', 'NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY'] as const, env = names.map((name) => [name, process.env[name]] as const)
  const keep = { fetch: globalThis.fetch, error: console.error }, asked: string[] = [], said: string[] = []
  for (const name of names) delete process.env[name]
  process.env.BACKEND_BASE_URL = 'https://backend.example.test'
  console.error = (...text) => { said.push(text.join(' ')) }
  globalThis.fetch = async (input) => {
    const url = new URL(String(input instanceof Request ? input.url : input)), path = decodeURIComponent(url.pathname)
    asked.push(path + decodeURIComponent(url.search))
    const answer = await reply(path, url.searchParams)
    return Response.json(answer.body, { status: answer.status, headers: answer.headers })
  }
  forgetListedFunds()
  try { await run(asked, said) } finally {
    globalThis.fetch = keep.fetch
    console.error = keep.error
    for (const [name, value] of env) if (value === undefined) delete process.env[name]; else process.env[name] = value
    forgetListedFunds()
  }
}

test('every kind has its page where the backend has figures, and no other address has one', () => withBackend(whole, async (asked, said) => {
  for (const [kind, slug, name] of [['index', 'qa-prices', 'Qa Prices'], ['crypto', 'qa-bit', 'Qa Bit'], ['credit', 'qa-bonds', 'Qa company bonds']] as const) {
    const found = (await findMarket(kind, slug))!
    assert.deepEqual([found.id, found.name, found.study!.name], [`${kind}:${slug}`, name, name])
  }
  for (const slug of ['qa-new', 'qa-nobody']) assert.equal(await findMarket('index', slug), null, slug)
  asked.length = 0
  for (const slug of ['QA-PRICES', '../index', 'index:qa-prices']) assert.equal(await findMarket('index', slug), null, slug)
  assert.deepEqual([asked, said], [[], []])
}))

test('one the backend lists and has no source of waits', () => withBackend((path, search) => {
  const answer = whole(path, search)
  return path.endsWith('/study') ? { ...answer, body: { ...(answer.body as Json), value: null, missing: 'no_source', series: [], ranges: [], measures: [], lines: [] } } : answer
}, async () => { assert.equal(await findMarket('index', 'qa-prices'), null) }))

test('each block asks once, for the line and the money the reader chose', () => withBackend(whole, async (asked) => {
  for (const answer of [await marketStudy({ id: PRICES, kind: 'index', money: 'USD', line: 'total_return' }), await marketRelated({ id: PRICES, kind: 'index', money: 'USD' }), await worldMarkets(), await marketStudy({ id: BIT, kind: 'crypto', money: 'EUR' }), await marketRelated({ id: BIT, kind: 'crypto', money: 'EUR' }), await coinYears(BIT, 'EUR'), await marketStudy({ id: BONDS, kind: 'credit', money: 'USD' })]) assert.equal(answer.state, 'ready')
  assert.deepEqual(asked.filter((path) => path !== INDEX).map((path) => path.replace(/\d{4}-\d{2}-\d{2}/, 'TODAY')), [
    `/v1/instruments/${PRICES}/study?line=total_return`, `/v1/instruments/${PRICES}/related`, `/v1/instruments/values?kind=index&figures=${FIGURES}&dates=TODAY`,
    `/v1/instruments/${BIT}/study?currency=EUR`, `/v1/instruments/${BIT}/related?currency=EUR`, `/v1/instruments/values?instrument=${BIT}&figures=price&every=year&currency=EUR`, `/v1/instruments/${BONDS}/study`,
  ])
}))

test('a money the backend does not count in leaves the coin in dollars, and says dollars', () => withBackend(whole, async () => {
  const at = { id: BIT, kind: 'crypto', money: 'CZK' } as const, [price, around, years] = [await marketStudy(at), await marketRelated(at), await coinYears(BIT, 'CZK')]
  assert.deepEqual([price.state === 'ready' && price.data.chapter!.context, around.state === 'ready' && around.data!.counted, years.state === 'ready' && years.data.money], ['in US dollars', 'in US dollars', 'USD'])
}))

test('a coin stands beside a few other assets by its usual move, asked for at once, and never one the list has not', () => withBackend((path, search) => {
  if (path === INDEX) return { status: 200, body: { items: [...instrumentMarketsRows(), ...['crypto:bitcoin', 'index:sp-500'].map((id) => ({ id, kind: kindOf(id), slug: id.split(':')[1], name: `Qa ${id}`, aliases: [] }))] } }
  // The stub's own figures, under the ids that stand beside a coin.
  const real: Record<string, string> = { 'crypto:bitcoin': 'crypto:qa-ether', 'index:sp-500': PRICES }, called = new URLSearchParams(search), ids = search.get('instrument')!.split(',')
  called.set('instrument', ids.map((id) => real[id] ?? id).join(','))
  const { status, body } = whole(path, called) as { status: number; body: Json }, back = (id: string) => ids.find((one) => (real[one] ?? one) === id)
  return { status, body: { ...body, instruments: body.instruments.map((one: Json) => ({ ...one, id: back(one.id) })), rows: body.rows.map((row: Json) => ({ ...row, instrument: back(row.instrument) })) } }
}, async (asked) => {
  const answer = await dailyMoves(BIT)
  assert.ok(answer.state === 'ready')
  assert.deepEqual(answer.data.rows.map(({ key }) => key), [BIT, 'crypto:bitcoin', 'index:sp-500'])
  const figures = asked.filter((path) => path !== INDEX), today = new Date().toISOString().slice(0, 10)
  assert.equal(figures.length, 1)
  assert.ok(figures[0].startsWith(`/v1/instruments/values?instrument=${BIT},crypto:bitcoin,index:sp-500&figures=usual_day&dates=${today},${Number(today.slice(0, 4)) - 5}-`), figures[0])
}))

test('what a coin moved with and its portfolio are one answer, in the money of the reader or in dollars', () => withBackend(whole, async (asked) => {
  const [links, portfolio] = [await coinLinks(BIT, 'CZK'), await coinPortfolio(BIT, 'CZK')]
  assert.deepEqual([links.state === 'ready' && links.data!.money, portfolio.state === 'ready' && portfolio.data!.money], ['USD', 'USD'])
  // Outside a request nothing is kept, so each part asks: the money it may not have, and then dollars.
  assert.deepEqual([...new Set(asked)], [`/v1/instruments/${BIT}/exposure?currency=CZK`, `/v1/instruments/${BIT}/exposure?currency=USD`])
  assert.deepEqual([(await coinLinks('crypto:qa-no-ties', 'USD')).state, (await coinPortfolio('crypto:qa-no-ties', 'USD')).state], ['failed', 'failed'])
  assert.deepEqual(await coinPortfolio('crypto:qa-nobody', 'USD'), { state: 'ready', data: null })
}))

test('each way an answer can fail is its own state, and the page is there all the same', () => withBackend(whole, async (_, said) => {
  const of = async (slug: string) => [(await findMarket('index', slug))!.study, (await marketStudy({ id: `index:${slug}`, kind: 'index', money: 'USD' })).state]
  assert.deepEqual(await of('qa-down'), [null, 'failed'])
  assert.deepEqual(await of('qa-refused'), [null, 'refused'])
  assert.deepEqual(await of('qa-limit'), [null, 'limit'])
  assert.deepEqual(await of('qa-broken'), [null, 'failed'])
  assert.ok(said.some((text) => text.includes('[index] An answer is not what the contract says')))
  assert.equal((await marketRelated({ id: 'index:qa-partial', kind: 'index', money: 'USD' })).state, 'failed')
}))

test('the search says none of the three kinds is being built once the backend lists one, and keeps our own rows until it does', async () => {
  const rows = async (items: unknown[]) => ((await (await withPagesBeingBuilt(new Request('https://x.test/index'), async () => Response.json({ items }))).json()) as { items: { id: string; code?: string; beingBuilt?: boolean }[] }).items
  assert.deepEqual((await rows(instrumentMarketsRows())).filter(({ id, beingBuilt }) => id.includes(':qa-') && beingBuilt), [])
  assert.deepEqual((await rows([])).filter(({ id }) => ['index:sp-500', 'crypto:bitcoin', 'credit:united-states'].includes(id)).map(({ id, beingBuilt }) => [id, beingBuilt]), [['index:sp-500', true], ['crypto:bitcoin', true], ['credit:united-states', true]])
})
