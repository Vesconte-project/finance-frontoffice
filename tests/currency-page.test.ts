import assert from 'node:assert/strict'
import test from 'node:test'
import { foundBy } from '../lib/instruments/ask'
import { AnswerError } from '../lib/instruments/contract'
import { currencyCode } from '../lib/instruments/currency-code'
import { readCurrencyChanges, readCurrencyRelated, readCurrencyShares, readCurrencyStudy, readCurrencyUsers } from '../lib/instruments/currency-reader'
import { currencyChanges, currencyRelated, currencyShares, currencyStudy, currencyUsers, findCurrency } from '../lib/instruments/currency-source'
import { fundInMoneys } from '../lib/instruments/fund-in-moneys'
import { fundInTwo } from '../lib/instruments/fund-in-moneys-source'
import { readMoves } from '../lib/instruments/fund-reader'
import { formatAxisValue, formatInstrumentChange, formatInstrumentValue } from '../lib/instruments/format'
import { timed, timeOf } from '../lib/instruments/series'
import { forgetListedFunds, listedOfKind } from '../lib/instruments/listed-funds'
import { moneyWords, oneOfMoney } from '../lib/instruments/money-words'
import { readBankStudy, readYieldStudy } from '../lib/instruments/rates-reader'
import { twoPlaces } from '../lib/instruments/two-places'
import { ratesOfTwo } from '../lib/instruments/two-places-source'
import { withPagesBeingBuilt } from '../lib/instruments/without-figures'
import { viewDefault, viewValue, type CurrencyView } from '../lib/view-params'
import { SERVED_CURRENCIES } from './fixtures/currency-rows'
// The answers of the stub backend.
const { instrumentCurrenciesFixture, instrumentCurrenciesRows, rateOn } = require('../../e2e/fixtures/instrument-currencies.mjs') as { instrumentCurrenciesFixture: (path: string, search?: URLSearchParams) => Sent | null; instrumentCurrenciesRows: () => Json[]; rateOn: (id: string, money: string, date: string) => number | null } // eslint-disable-line @typescript-eslint/no-require-imports

/* Currencies on a backend's answers: how they are read, which address has a page, what each failure becomes. */

type Json = any // eslint-disable-line @typescript-eslint/no-explicit-any -- answers with whatever one test changes in them
type Sent = { status: number; body: unknown; headers?: Record<string, string> }
const MARK = 'currency:qa-mark', DOLLAR = 'currency:qa-dollar', SEN = 'currency:qa-sen', PEG = 'currency:qa-peg', LATE = 'currency:qa-late', PLAIN = 'currency:qa-plain'
const sent = (id: string, end: 'study' | 'related' | 'links' | 'exposure' = 'study', money?: string): Json => structuredClone(instrumentCurrenciesFixture(`/v1/instruments/${id}/${end}`, new URLSearchParams(money ? { currency: money } : {}))!.body)
const valuesSent = (money: string): Json => structuredClone(instrumentCurrenciesFixture('/v1/instruments/values', new URLSearchParams({ kind: 'currency', currency: money, figures: 'change_1d,change_1w,change_1m,change_1y,change_5y', dates: '2026-12-25' }))!.body)
const study = (id: string, code: string, money = 'USD') => readCurrencyStudy(sent(id, 'study', money), id, { code, money })!
const related = (id: string, money = 'USD') => readCurrencyRelated(sent(id, 'related', money), id, { money, codes: new Map(instrumentCurrenciesRows().map((row) => [row.id, currencyCode(row)!])) })
const near = (one: number | null, other: number) => assert.ok(one !== null && Math.abs(one - other) < 1e-9, `${one} is not ${other}`)

test('a rate is one unit in the reader’s money, with the day it is of', () => {
  const { name, line, value, change, chapter } = study(MARK, 'EUR')
  assert.deepEqual([name, line, value!.lead, value!.dateLabel, value!.date, value!.value, value!.unit], ['Qa mark', 'Currency', '1 EUR =', 'Daily rate', '2026-12-24', rateOn(MARK, 'USD', '2026-12-24'), { kind: 'rate', currency: 'USD' }])
  assert.deepEqual([change!.unit, change!.tone, change!.period], ['percent', 'price', 'since Dec 23, 2026'])
  near(change!.value, Number(((rateOn(MARK, 'USD', '2026-12-24')! / rateOn(MARK, 'USD', '2026-12-23')! - 1) * 100).toFixed(2)))
  assert.equal(chapter!.context, 'US dollars for 1 Qa mark')
  assert.equal(study(SEN, 'JPY', 'EUR').chapter!.context, 'euros for 1 Qa sen')
  // One word is a common noun within a sentence; a name with an adjective of place keeps its capital.
  const euro = sent(MARK)
  euro.instrument.name = 'Euro'
  assert.deepEqual([readCurrencyStudy(euro, MARK, { code: 'EUR', money: 'USD' })!.chapter!.context, readCurrencyStudy(euro, MARK, { code: null, money: 'USD' })!.value!.lead], ['US dollars for 1 euro', '1 euro ='])
})

test('a currency read in itself is its trade basket, and says so', () => {
  const { line, value, chapter, levels } = study(DOLLAR, 'USD')
  assert.deepEqual([line, value!.lead, value!.dateLabel, value!.date, value!.unit], ['Trade basket, 2020 = 100', undefined, 'Daily index', '2026-12-21', { kind: 'index', decimals: 1 }])
  assert.equal(chapter!.context, 'against its trade basket')
  assert.deepEqual([levels!.unit.kind, levels!.of, study(MARK, 'EUR').levels!.of, study(SEN, 'JPY', 'EUR').levels!.of], ['index', 'Trade basket', 'US dollars for 1 Qa mark', 'Euros for 1 Qa sen'])
})

test('a currency without a basket says so to a reader who has it, and a money without a rate too', () => {
  const plain = study(PLAIN, 'ISK', 'ISK'), other = study(MARK, 'EUR', 'EGP')
  assert.deepEqual([plain.missing, plain.value, plain.change, plain.chapter, plain.levels], ['no_basket', null, null, null, null])
  assert.deepEqual([other.missing, other.value, other.chapter], ['no_rate', null, null])
  const silent = sent(MARK)
  silent.value = null
  silent.series = []
  assert.throws(() => readCurrencyStudy(silent, MARK, { code: 'EUR', money: 'USD' }), AnswerError)
})

test('each reading says what it is, and a monthly one its month', () => {
  const { measures, usualLabel, ranges } = study(MARK, 'EUR').chapter!.view
  assert.deepEqual(measures.map(({ label, name, of }) => [label, name, of]), [
    ['Daily move', 'The middle daily move of the last 3 months, up or down', undefined],
    ['After inflation', 'Trade basket after inflation, 2020 = 100', '2026-11'],
    ['Policy rate gap', 'Policy rate less that of the US dollar', undefined],
  ])
  assert.equal(usualLabel, 'Usual range, 20 years; Policy rate gap, 18 years')
  assert.deepEqual(ranges.map(({ key }) => key), ['1W', '1M', '6M', '1Y', '5Y', '10Y', 'All'])
  assert.deepEqual(study(PLAIN, 'ISK').chapter!.view.measures.map(({ label }) => label), ['Daily move'])
})

test('a reading of a currency by the quarter is dated by it, and one with a rhythm without words is left out and logged', () => {
  const answer = sent(MARK, 'study', 'USD'), keep = console.error, said: string[] = [], real = answer.measures.find(({ key }: Json) => key === 'real_basket')
  const quarters = structuredClone(answer), one = quarters.measures.find(({ key }: Json) => key === 'real_basket')
  Object.assign(one, { every: 'quarter', points: one.points.filter(({ date }: Json) => /-(01|04|07|10)-01$/.test(date)), holes: [{ from: '2020-01-01', to: '2020-10-01' }], place: { ...one.place, date: '2026-10-01' } })
  const read = readCurrencyStudy(quarters, MARK, { code: 'EUR', money: 'USD' })!.chapter!.view.measures.find(({ key }) => key === 'real_basket')!
  assert.deepEqual([read.of, read.points.every(({ date }) => /^\d{4}-Q[1-4]$/.test(date)), read.gaps], ['2026-Q4', true, [{ from: '2020-Q2', to: '2020-Q3', reason: 'Not published' }]])
  real.every = 'week'
  console.error = (...text) => { said.push(text.join(' ')) }
  try { assert.deepEqual(readCurrencyStudy(answer, MARK, { code: 'EUR', money: 'USD' })!.chapter!.view.measures.map(({ label }) => label), ['Daily move', 'Policy rate gap']) } finally { console.error = keep }
  assert.deepEqual(said, ['[currency] A reading with a rhythm without words here is left out: real_basket week'])
})

test('a change measured between two publishers names both', () => {
  const periods = (id: string, code: string) => study(id, code).chapter!.view.ranges.map(({ changes }) => changes[0].period)
  assert.equal(periods(MARK, 'EUR').at(-1), 'since Jan 4, 1999, from Qa Board and Qa Union Bank figures')
  assert.equal(periods(MARK, 'EUR').at(-2), 'in 10 years')
  assert.equal(periods(SEN, 'JPY').at(-1), 'since Jan 4, 1999')
  const known = sent(MARK)
  known.ranges.at(-1).changes[0].sources = ['federal_reserve', 'yahoo']
  assert.equal(readCurrencyStudy(known, MARK, { code: 'EUR', money: 'USD' })!.chapter!.view.ranges.at(-1)!.changes[0].period, 'since Jan 4, 1999, from Federal Reserve and Yahoo figures')
})

test('the days at each rate keep their steps, and say the most common one', () => {
  const answer = sent(MARK)
  answer.levels = [{ key: '1Y', step: 0.01, from: 1.06, days: [3, 6, 40, 12] }, { key: '5Y', step: 0.02, from: 0.94, days: [5] }, { key: '10Y', step: 0.02, from: 0.94, days: [1, 2] }, { key: 'All', step: 0.05, from: 0.8, days: [7, 1] }]
  const { rows, value, date } = readCurrencyStudy(answer, MARK, { code: 'EUR', money: 'USD' })!.levels!
  assert.deepEqual([value, date], [rateOn(MARK, 'USD', '2026-12-24'), '2026-12-24'])
  assert.deepEqual(rows.map(({ label, common }) => [label, common]), [['1 year', '1.08 to 1.09'], ['5 years', '0.94 to 0.96'], ['10 years', '0.96 to 0.98'], ['Since 1999', '0.80 to 0.85']])
  // From the edge of the first step to the edge of the last, so that no day falls outside.
  near(rows[0].low, 1.06)
  near(rows[0].high, 1.1)
  assert.deepEqual(rows[0].density, [3 / 40, 6 / 40, 1, 12 / 40])
  assert.deepEqual([rows[1].density, rows[1].low, rows[1].high], [[1], 0.94, 0.96])
  assert.deepEqual(rows.map(({ ends }) => ends), [['1.06', '1.10'], ['0.94', '0.96'], ['0.94', '0.98'], ['0.80', '0.90']])
  // As many decimals as the step has: the krone in euros, the rupiah in dollars. A step larger than the rate itself is left out: the old leu in dollars.
  answer.levels = [{ key: '1Y', step: 0.00001, from: 0.13376, days: [31, 40, 43] }, { key: '5Y', step: 5e-7, from: 5.4e-5, days: [21, 10, 33, 43] }, { key: 'All', step: 50, from: 0, days: [7176, 113] }]
  assert.deepEqual(readCurrencyStudy(answer, MARK, { code: 'EUR', money: 'USD' })!.levels!.rows.map(({ common, ends }) => [common, ...ends]),
    [['0.13378 to 0.13379', '0.13376', '0.13379'], ['0.0000555 to 0.0000560', '0.0000540', '0.0000560']])
  answer.levels[0].days = [0, 0]
  assert.throws(() => readCurrencyStudy(answer, MARK, { code: 'EUR', money: 'USD' }), AnswerError)
})

test('a rate is written with four digits that count, however small', () => {
  const of = (value: number) => formatInstrumentValue(value, { kind: 'rate', currency: 'EUR' })
  assert.deepEqual([1.0695, 0.0281904, 0.00634512, 0.0000613, 0.13051, 157.4, 0].map(of), ['1.0695 EUR', '0.02819 EUR', '0.006345 EUR', '0.00006130 EUR', '0.1305 EUR', '157.40 EUR', '0.0000 EUR'])
  assert.deepEqual([0.0265, 0.0002, 1.08, 150].map((value) => formatAxisValue(value, { kind: 'rate' })), ['0.0265', '0.0002', '1.08', '150'])
  assert.equal(formatAxisValue(0.00625, { kind: 'rate' }), '0.00625')
})

test('every other currency is counted in this one, the largest rise first, and one of another day says its own', () => {
  const { periods, date, sources, missing } = readCurrencyChanges(valuesSent('EUR')), year = periods['1Y']
  assert.deepEqual([Object.keys(periods), date, missing], [['1D', '1W', '1M', '1Y', '5Y'], '2026-12-24', null])
  assert.ok(year.every(({ key }) => key !== MARK) && year.some(({ key }) => key === DOLLAR))
  assert.deepEqual(year.map(({ value }) => value), year.map(({ value }) => value!).sort((a, b) => b - a))
  const late = year.find(({ key }) => key === LATE)!, sen = year.find(({ key }) => key === SEN)!
  assert.deepEqual([late.basis, sen.basis, sen.href, sen.name], ['to Dec 18, 2026', undefined, '/currencies/qa-sen', 'Qa sen'])
  near(sen.value, Number(((rateOn(SEN, 'EUR', '2026-12-24')! / rateOn(SEN, 'EUR', '2025-12-24')! - 1) * 100).toFixed(2)))
  assert.deepEqual(sources.map(({ figures, ours }) => [figures, ours]), [[['Change by currency'], ['Change by currency']], [['Change by currency'], ['Change by currency']]])
})

test('a currency whose change starts before the period does says since when', () => {
  const answer = valuesSent('EUR'), day = answer.rows.filter((row: Json) => row.figure === 'change_1d'), sen = day.find((row: Json) => row.instrument === SEN), late = day.find((row: Json) => row.instrument === LATE)
  sen.newest.from = '2026-12-14'
  Object.assign(late.newest, { from: '2026-12-01' })
  const { periods } = readCurrencyChanges(answer), of = (id: string, period = '1D') => periods[period].find(({ key }) => key === id)!.basis
  assert.deepEqual([of(SEN), of(LATE), of(DOLLAR), of(SEN, '1W')], ['since Dec 14, 2026', 'since Dec 1, 2026, to Dec 18, 2026', undefined, undefined])
})

test('a change without a figure is last and says so, and one of two publishers names them', () => {
  const answer = valuesSent('EUR'), five = answer.rows.filter((row: Json) => row.figure === 'change_5y')
  answer.rows = answer.rows.filter((row: Json) => row !== five[0])
  five[1].newest.sources = ['ecb', 'federal_reserve']
  const rows = readCurrencyChanges(answer).periods['5Y']
  assert.deepEqual([rows.at(-1)!.value, rows.at(-1)!.missing], [null, 'Not published'])
  assert.equal(rows.find(({ key }) => key === five[1].instrument)!.basis, 'from ECB and Federal Reserve figures')
  const none = structuredClone(instrumentCurrenciesFixture('/v1/instruments/values', new URLSearchParams({ kind: 'currency', currency: 'EGP', figures: 'change_1d', dates: '2026-12-25' }))!.body)
  assert.equal(readCurrencyChanges(none).missing, 'no_rate')
})

test('the currencies around it are of one kind, by how closely each moved, counted in the reader’s money', () => {
  const { connections, still, own, line } = related(MARK), first = connections[0]
  assert.deepEqual([own, still], [true, ['Qa peg']])
  assert.deepEqual([first.kind, first.name, first.short, first.href, first.group, first.tie, first.change!.basis], ['currency', 'Qa plain', 'ISK', '/currencies/qa-plain', 'Currencies', 0.71, 'price, in US dollars'])
  assert.ok(connections.every(({ tie, group, key }) => typeof tie === 'number' && group === 'Currencies' && key !== PEG))
  assert.deepEqual([line!.length, first.mini!.length], [40, 40])
  assert.equal(connections.find(({ key }) => key === LATE)!.basis, '53 weeks, to Dec 18, 2026')
  assert.equal(first.basis, '53 weeks')
  // In itself, it and the others are counted in its trade basket.
  assert.equal(related(MARK, 'EUR').connections[0].change!.basis, 'price, in its trade basket')
})

test('one that is not drawn for another reason is not said to stand still', () => {
  const answer = sent(MARK, 'related', 'USD'), young = answer.peers.find((peer: Json) => peer.instrument.id === SEN)
  Object.assign(young, { tie: null, noTie: 'few_weeks', weeks: 12 })
  const { connections, still } = readCurrencyRelated(answer, MARK, { money: 'USD', codes: new Map() })
  assert.deepEqual([still, connections.some(({ key }) => key === SEN)], [['Qa peg'], false])
})

test('money has one name in a sentence and on its own page', () => {
  for (const { name, aliases } of SERVED_CURRENCIES) {
    const code = currencyCode({ kind: 'currency', aliases })!
    assert.equal(oneOfMoney(code).toLowerCase(), name.toLowerCase(), code)
  }
  assert.deepEqual(['TWD', 'ILS', 'ISK', 'EUR'].map(moneyWords), ['Taiwan dollars', 'Israeli shekels', 'Icelandic kronur', 'euros'])
})

test('a currency tied to the reader’s money has nothing to compare, and says it', () => {
  const { connections, own } = related(PEG)
  assert.deepEqual([connections, own], [[], false])
  assert.ok(related(PEG, 'EUR').connections.length > 3)
  assert.deepEqual(related(PLAIN, 'ISK'), { connections: [], still: [], own: true, line: null, sources: [] })
})

test('an answer that breaks the contract is refused whole', () => {
  const studies: [string, (answer: Json) => void][] = [
    ['value.says', (answer) => { answer.value.says = 'close' }], ['instrument.id', (answer) => { answer.instrument.id = SEN }], ['unit', (answer) => { answer.unit.kind = 'percent' }], ['another money', (answer) => { answer.unit.currency = 'EUR' }],
    ['change', (answer) => { answer.change.unit = 'points' }], ['series', (answer) => { answer.series[0].points.reverse() }], ['levels', (answer) => { answer.levels[0].days = ['many'] }], ['missing', (answer) => { answer.missing = 'later' }], ['day', (answer) => { answer.value.date = '2026-12-23' }],
  ]
  for (const [name, change] of studies) {
    const answer = sent(MARK)
    change(answer)
    assert.throws(() => readCurrencyStudy(answer, MARK, { code: 'EUR', money: 'USD' }), AnswerError, name)
  }
  const values = valuesSent('EUR')
  values.rows[0].unit.kind = 'points'
  assert.throws(() => readCurrencyChanges(values), AnswerError)
  const around = sent(MARK, 'related')
  around.peers[0].instrument.kind = 'index'
  assert.throws(() => readCurrencyRelated(around, MARK, { money: 'USD', codes: new Map() }), AnswerError)
})

test('a reading without words here is left out and logged; the chart stays', () => {
  const answer = sent(MARK), keep = console.error, said: string[] = []
  answer.measures.push({ ...answer.measures[0], key: 'next_thing' })
  console.error = (...text) => { said.push(text.join(' ')) }
  try { assert.equal(readCurrencyStudy(answer, MARK, { code: 'EUR', money: 'USD' })!.chapter!.view.measures.length, 3) } finally { console.error = keep }
  assert.deepEqual(said.map((text) => text.includes('next_thing')), [true])
})

/* ---------- Codes and the reader's money ---------- */

test('the code of a currency is the one the backend gives, or the one among its other names', () => {
  assert.equal(currencyCode({ kind: 'currency', aliases: ['dollar', 'USD', 'US$'] }), 'USD')
  assert.equal(currencyCode({ kind: 'currency', code: 'EUR', aliases: ['USD'] }), 'EUR')
  assert.equal(currencyCode({ kind: 'currency', aliases: ['ILS', 'shekel', 'NIS', 'USD/ILS'] }), 'ILS')
  for (const aliases of [undefined, [], ['yuan', 'RMB'], ['EUR', 'USD']]) assert.equal(currencyCode({ kind: 'currency', aliases }), null)
  // A country's or a fund's other names are no currency.
  assert.equal(currencyCode({ kind: 'commodity', aliases: ['XAU', 'USD'] }), null)
})

test('the countries that use a currency are the ones the backend ties to it, and none is an answer', () => {
  const tied = (id: string) => structuredClone(instrumentCurrenciesFixture(`/v1/instruments/${id}/links`, new URLSearchParams({ kind: 'country' }))!.body) as Json, users = (id: string, answer = tied(id)) => readCurrencyUsers(answer, id)
  assert.deepEqual(users(MARK), [{ name: 'Qa Coast', href: '/countries/qa-coast' }, { name: 'Qa Harbour', href: '/countries/qa-harbour' }, { name: 'Qa Hills', href: '/countries/qa-hills' }])
  assert.deepEqual(users(SEN), [])
  const other = tied(MARK)
  other.links[0].instrument.kind = 'fund'
  assert.throws(() => users(MARK, other), AnswerError)
  const guessed = sent(MARK, 'links')
  guessed.links[0].basis = 'same_place'
  assert.throws(() => users(MARK, guessed), AnswerError)
})

const shares = (id: string, change: (answer: Json) => void = () => undefined) => { const answer = sent(id, 'exposure'); change(answer); return readCurrencyShares(answer, id) }

test('each market is told by its months, in its own money, and only what stands is said of a side', () => {
  const { markets, none } = shares(MARK)!, [harbour, five] = markets
  assert.equal(none, null)
  assert.deepEqual([harbour.name, harbour.href, harbour.money, harbour.basis], ['Qa Harbour 50', '/indices/qa-harbour-50', 'euros', 'without dividends'])
  assert.deepEqual(harbour.months, { since: '1999-02', until: '2026-11', leftOut: 0, rose: { months: 161, middle: 0.4127 }, fell: { months: 173, middle: 1.4902 }, better: 'fell' })
  assert.deepEqual([five.money, five.months!.leftOut, five.months!.better], ['US dollars', 3, null])
  assert.deepEqual(shares(DOLLAR)!.markets.map(({ name, months }) => [name, months!.better]), [['Qa 500', 'fell'], ['Qa Harbour 50', null], ['Qa Sen 225', 'rose']])
  const better = (rose: number, fell: number) => shares(MARK, (answer) => { const [market] = answer.shares.markets; market.rose.middle = rose; market.fell.middle = fell })!.markets[0].months!.better
  // Of two falls the smaller is the better, and two that the page writes the same have no better one.
  assert.deepEqual([better(-0.4, -1.2), better(-1.2, -0.4), better(0.4127, 0.4127), better(0.4127, 0.4499), better(-0.04, 0.04), better(0.4499, 0.4501)], ['rose', 'fell', null, null, null, 'fell'])
})

test('a market of few months has no figures and says so, and what has no words here costs its own line alone', () => {
  assert.deepEqual(shares(SEN)!.markets.map(({ missing, months }) => [missing, months !== null]), [['Too few months', false], [null, true]])
  const keep = console.error, said: string[] = []
  console.error = (...text) => { said.push(text.join(' ')) }
  try {
    const { markets } = shares(MARK, (answer) => { answer.shares.markets[0].missing = 'moon_phase'; answer.shares.markets[1].basis = 'after_tax'; answer.shares.soon = 1 })!
    assert.deepEqual([markets[0].missing, markets[0].months, markets[1].basis, markets[1].months!.rose.months], ['Not known', null, null, 178])
    assert.equal(shares(PLAIN, (answer) => { answer.noShares = 'moon_phase' })!.none!.reason, 'Not known')
  } finally { console.error = keep }
  assert.deepEqual([said.length, said.every((text) => /^\[currency\].*(moon_phase|after_tax)/.test(text))], [3, true])
  // A way of counting that is not sent is not known, and no fault.
  assert.equal(shares(MARK, (answer) => { delete answer.shares.markets[0].basis })!.markets[0].basis, null)
})

test('a currency without such figures says why, and one that was held says to what and since when', () => {
  assert.deepEqual([PEG, PLAIN, LATE].map((id) => shares(id)!.none), [
    { reason: 'Held currency', note: 'It was held to the US dollar for most of the time since 1996. How it moved was then mostly how the US dollar moved.' },
    { reason: 'No trade basket', note: null }, { reason: 'No stock market', note: null },
  ])
  assert.equal(shares(PLAIN, (answer) => { answer.noShares = 'no_rate' })!.none!.reason, 'No rate')
  // The year is that of the first day looked at: there was no euro before 1999.
  assert.match(shares(PEG, (answer) => { answer.heldTo = 'EUR'; answer.heldSince = '1999-01-04' })!.none!.note!, /^It was held to the euro for most of the time since 1999\./)
  // A backend that has neither the figures nor a reason does not know the question.
  assert.equal(shares(PLAIN, (answer) => { delete answer.noShares }), null)
})

test('shares that are not what the contract says are refused whole', () => {
  const breaks: [string, string, (answer: Json) => void][] = [
    ['both', MARK, (answer) => { answer.noShares = 'no_rate' }], ['no market', MARK, (answer) => { answer.shares.markets = [] }], ['months', MARK, (answer) => { answer.shares.markets[0].rose.months = 1.5 }], ['side', MARK, (answer) => { answer.shares.markets[0].fell = null }],
    ['stands', MARK, (answer) => { delete answer.shares.markets[0].stands }], ['until', MARK, (answer) => { answer.shares.markets[0].until = '1998-01-01' }],
    ['held to', PEG, (answer) => { delete answer.heldTo }], ['held to another', PEG, (answer) => { answer.heldTo = 'JPY' }], ['held since', PEG, (answer) => { delete answer.heldSince }], ['instrument', MARK, (answer) => { answer.instrument.id = SEN }],
  ]
  for (const [name, id, change] of breaks) assert.throws(() => shares(id, change), AnswerError, name)
})

test('an orbit in another money than the one asked for is refused', () => {
  assert.throws(() => readCurrencyRelated(sent(MARK, 'related', 'JPY'), MARK, { money: 'USD', codes: new Map() }), AnswerError)
})

test('the search gets the code of every currency, so a pair of codes finds one', async () => {
  const read = async () => Response.json({ items: [...instrumentCurrenciesRows(), { id: 'commodity:gold', kind: 'commodity', slug: 'gold', name: 'Gold', aliases: ['XAU'] }] })
  const { items } = await (await withPagesBeingBuilt(new Request('https://site.example.test/api/tickers/index'), read)).json() as { items: Json[] }
  assert.deepEqual(items.filter(({ kind }) => kind === 'currency').map(({ code }) => code).slice(0, 4), ['USD', 'EUR', 'JPY', 'HKD'])
  assert.deepEqual(items.filter(({ id, beingBuilt }) => id.startsWith('currency:qa-') && beingBuilt), [])
  assert.equal('code' in items.find(({ id }) => id === 'commodity:gold'), false)
})

test('the euro is found, being built, until the backend lists it, and then the row is the backend’s', async () => {
  const euro = async (items: unknown[]) => ((await (await withPagesBeingBuilt(new Request('https://x.test/index'), async () => Response.json({ items }))).json()) as { items: { id: string; code?: string; beingBuilt?: boolean }[] }).items.filter(({ id }) => id === 'currency:euro')
  assert.deepEqual((await euro([])).map(({ code, beingBuilt }) => [code, beingBuilt]), [['EUR', true]])
  const row = { id: 'currency:euro', kind: 'currency', slug: 'euro', name: 'Euro', aliases: ['EUR', 'EUR/USD'] }
  assert.deepEqual(await euro([row]), [{ ...row, code: 'EUR' }])
})

test('the reader’s money is one the page offers, or the page’s own', () => {
  const money: CurrencyView = { param: 'currency', own: 'USD', codes: ['USD', 'EUR', 'JPY'] }
  assert.deepEqual([viewDefault(money), viewValue(money, null), viewValue(money, 'EUR'), viewValue(money, ['JPY', 'EUR']), viewValue(money, 'EGP'), viewValue(money, 'eur')], ['USD', 'USD', 'EUR', 'JPY', 'USD', 'USD'])
  // Without a list, any code is asked for; what is no code is not.
  assert.deepEqual([viewValue({ param: 'currency', own: 'USD' }, 'EGP'), viewValue({ param: 'currency', own: 'USD' }, '../x')], ['EGP', 'USD'])
})

/* ---------- Which addresses get the page ---------- */

const INDEX = '/v1/instruments/index'
const whole = (path: string, search: URLSearchParams): Sent => (path === INDEX ? { status: 200, body: { items: instrumentCurrenciesRows() } } : instrumentCurrenciesFixture(path, search) ?? { status: 404, body: {} })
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

test('a currency the backend knows has its page, with every currency to read it in; another address has none', () => withBackend(whole, async (asked, said) => {
  const found = (await findCurrency('qa-mark'))!
  assert.deepEqual([found.name, found.code, found.codes!.slice(0, 3), found.study!.value!.lead], ['Qa mark', 'EUR', ['USD', 'EUR', 'JPY'], '1 EUR ='])
  assert.equal((await listedOfKind('currency'))!.length, 14)
  // One without a figure held of it is a page that waits, which another file draws.
  for (const slug of ['qa-new', 'qa-nobody']) assert.equal(await findCurrency(slug), null, slug)
  asked.length = 0
  for (const slug of ['QA-MARK', '../index', 'currency:euro']) assert.equal(await findCurrency(slug), null, slug)
  assert.deepEqual([asked, said], [[], []])
}))

test('a list that cannot be read leaves the page without its code, and the reader may ask in any', () => withBackend((path, search) => (path === INDEX ? { status: 500, body: {} } : whole(path, search)), async () => {
  const found = (await findCurrency('qa-mark'))!
  assert.deepEqual([found.code, found.codes, found.study!.value!.lead], [null, null, '1 Qa mark ='])
}))

test('each block asks once, in the reader’s money, and the table in the currency itself', () => withBackend(whole, async (asked) => {
  const at = { id: MARK, code: 'EUR', money: 'JPY' }
  for (const answer of [await currencyStudy(at), await currencyChanges('EUR'), await currencyRelated(at)]) assert.equal(answer.state, 'ready')
  assert.deepEqual(asked.filter((path) => path !== INDEX).map((path) => path.replace(/\d{4}-\d{2}-\d{2}/, 'TODAY')), [
    `/v1/instruments/${MARK}/study?currency=JPY`, '/v1/instruments/values?kind=currency&currency=EUR&figures=change_1d,change_1w,change_1m,change_1y,change_5y&dates=TODAY', `/v1/instruments/${MARK}/related?currency=JPY`,
  ])
}))

test('the shares are asked for once, in no money, and a backend that does not know them has none', () => withBackend(whole, async (asked, said) => {
  assert.equal((await currencyShares(MARK)).state, 'ready')
  assert.deepEqual(asked, [`/v1/instruments/${MARK}/exposure`])
  assert.deepEqual(await currencyShares('currency:qa-new'), { state: 'ready', data: null })
  assert.deepEqual(said, [])
  assert.deepEqual([(await currencyShares('currency:qa-down')).state, (await currencyShares('currency:qa-limit')).state, (await currencyShares('currency:qa-broken')).state], ['failed', 'limit', 'failed'])
}))

test('figures are late while they are on their way, and not once they failed', async () => {
  const never = new Promise<never>(() => undefined), failed = { state: 'failed' } as const
  assert.deepEqual(await foundBy('country:qa', never, null, 'Qa'), { id: 'country:qa', name: 'Qa', study: null, late: true })
  assert.deepEqual(await foundBy('country:qa', Promise.resolve(failed), failed, 'Qa'), { id: 'country:qa', name: 'Qa', study: null, late: false })
})

test('a currency tied to no country, and a backend that has no answer on it, are none and no failure', () => withBackend(whole, async (asked) => {
  const [mark, sen, down] = [await currencyUsers(MARK), await currencyUsers(SEN), await currencyUsers('currency:qa-down')]
  assert.deepEqual([mark.state === 'ready' && mark.data.length, sen, down], [3, { state: 'ready', data: [] }, { state: 'ready', data: [] }])
  assert.equal(asked[0], `/v1/instruments/${MARK}/links?kind=country`)
}))

test('without its code a currency has no table, which is a block that did not load', () => withBackend(whole, async (asked) => {
  assert.deepEqual([await currencyChanges(null), asked], [{ state: 'failed' }, []])
}))

test('each way an answer can fail is its own state, and the page is there all the same', () => withBackend(whole, async (_, said) => {
  const of = async (slug: string) => [(await findCurrency(slug))!.study, (await currencyStudy({ id: `currency:${slug}`, code: null, money: 'USD' })).state]
  assert.deepEqual(await of('qa-down'), [null, 'failed'])
  assert.deepEqual(await of('qa-refused'), [null, 'refused'])
  assert.deepEqual(await of('qa-limit'), [null, 'limit'])
  assert.deepEqual(await of('qa-broken'), [null, 'failed'])
  assert.ok(said.some((text) => text.includes('[currency] An answer is not what the contract says')))
  assert.equal((await currencyRelated({ id: 'currency:qa-partial', code: 'CHF', money: 'USD' })).state, 'failed')
}))

test('a change is written with its sign', () => assert.equal(formatInstrumentChange(study(MARK, 'EUR').change!), '+0.18%'))

/* ---------- Beside another currency ---------- */

type Fixture = (path: string, search?: URLSearchParams) => Sent | null
/* eslint-disable @typescript-eslint/no-require-imports */
const { instrumentRatesFixture } = require('../../e2e/fixtures/instrument-rates.mjs') as { instrumentRatesFixture: Fixture }
const { instrumentFundFixture } = require('../../e2e/fixtures/instrument-funds.mjs') as { instrumentFundFixture: Fixture }
/* eslint-enable @typescript-eslint/no-require-imports */
const rates = (id: string): Json => structuredClone(instrumentRatesFixture(`/v1/instruments/${id}/study`)!.body)
const placeOf = (code: string, slug: string, change: (answer: Json) => void = () => undefined) => { const answer = rates(`central-bank:${slug}`); change(answer); return { code, bank: readBankStudy(answer, `central-bank:${slug}`)! } }
const curveOf = (slug: string) => readYieldStudy(rates(`yields:${slug}`), `yields:${slug}`)!
const RESERVE = placeOf('USD', 'qa-reserve'), UNION = placeOf('EUR', 'qa-union'), STILL = placeOf('ISK', 'qa-still')
const lastOf = (points: readonly { date: string; value: number }[]) => points[points.length - 1]

test('two policy rates are drawn under their own names, less each other on the last day that both have', () => {
  const { policy } = twoPlaces(UNION, RESERVE, null)
  assert.deepEqual(policy!.series.map(({ key, label, draw }) => [key, label, draw]), [['own', 'Qa Union deposit rate', 'steps'], ['other', 'Qa Reserve policy rate', 'steps']])
  // The union's rate moved the day after the last one of the reserve's: the gap is of the day before that move.
  assert.deepEqual([lastOf(policy!.series[0].points), lastOf(policy!.series[1].points)], [{ date: '2026-12-22', value: 2.25 }, { date: '2026-12-21', value: 4.125 }])
  assert.deepEqual(policy!.gap, { label: 'euro less US dollar', value: -2.125, unit: { kind: 'points', decimals: 3 }, on: { own: { date: '2026-12-21', value: 2 }, other: { date: '2026-12-21', value: 4.125 } } })
  assert.deepEqual(twoPlaces(RESERVE, UNION, null).policy!.gap!.value, 2.125)
  assert.equal(policy!.note, 'Qa Union deposit rate, its main rate since Sep 18, 2024.')
  assert.equal(twoPlaces(RESERVE, STILL, null).policy!.note, null)
  // Each window is of dates, and the longest goes back to the older of the two.
  assert.deepEqual([policy!.ranges.map(({ key }) => key), policy!.ranges.at(-1)], [['1Y', '5Y', '10Y', 'All'], { key: 'All', from: '1990-01-02', changes: [] }])
})

test('a rate of a stretch that nobody published has no gap to another, and its line stops there', () => {
  const quiet = placeOf('USD', 'qa-reserve', (answer) => { answer.series[0].holes = [{ from: '2026-10-01', to: '2026-12-21' }] })
  const { policy } = twoPlaces(quiet, STILL, null)
  assert.equal(policy!.gap, undefined)
  assert.deepEqual(policy!.gaps.map(({ series }) => series), ['own', 'other'])
})

test('two yields that do not count a year alike are never taken from each other here: their gap is the one worked out', () => {
  const land = curveOf('qa-land'), sentGap = lastOf(land.gap!.series.points), { yields } = twoPlaces(UNION, RESERVE, land), [coast, own] = yields!.series.map(({ points }) => lastOf(points).value)
  assert.deepEqual(yields!.series.map(({ label }) => label), ['Coast governments rated QQ', 'Qa Land Treasury'])
  assert.deepEqual([yields!.gap!.value, yields!.gap!.label], [-sentGap.value, 'euro less US dollar, counted the same way'])
  assert.notEqual(yields!.gap!.value, Number((coast - own).toFixed(4)))
  assert.equal(twoPlaces(RESERVE, UNION, land).yields!.gap!.value, sentGap.value)
  assert.match(yields!.note!, /do not count a year the same way/)
  // One that ends earlier takes the gap, and both yields, to its own last day.
  const early = placeOf('EUR', 'qa-union', (answer) => { answer.measures[0].points.pop() }), before = lastOf(early.bank.view.measures[0].points).date, shown = twoPlaces(early, RESERVE, land).yields!.gap!
  assert.deepEqual([shown.on!.own.date, shown.on!.other.date, shown.value], [before, before, -land.gap!.series.points.find(({ date }) => date === before)!.value])
  assert.equal(twoPlaces(UNION, RESERVE, null).yields!.gap, undefined)
  // Nor is a gap to a third place that of these two.
  assert.equal(twoPlaces(UNION, RESERVE, { ...land, gap: { ...land.gap!, against: 'Third governments' } }).yields!.gap, undefined)
})

test('two yields counted alike are taken from each other, on a day of both', () => {
  const same = placeOf('USD', 'qa-union', (answer) => { answer.measures[0].points.pop() }), { yields } = twoPlaces(UNION, same, null), day = lastOf(same.bank.view.measures[0].points).date
  assert.deepEqual([yields!.gap!.value, yields!.note], [0, null])
  assert.ok(day < '2026-12-22' && yields!.gap!.on!.own.date === day && yields!.gap!.on!.other.date === day)
  // Yields are written with two decimals, and so is what stands between them.
  const [one, two] = [4.126, 3.111].map((value, at) => placeOf(['EUR', 'USD'][at], 'qa-union', (answer) => { answer.measures[0].points.at(-1).value = value })), fine = twoPlaces(one, two, null).yields!.gap!
  assert.deepEqual([fine.value, fine.unit], [1.02, { kind: 'points', decimals: 2 }])
})

test('a month that nobody published stops its own line, in every pair', () => {
  const holed = placeOf('USD', 'qa-reserve', (answer) => { answer.measures[0].holes = [{ from: '2020-01-01', to: '2020-03-05' }]; answer.series[0].holes = [{ from: '2026-10-01', to: '2026-12-21' }] }), { policy, yields, afterInflation } = twoPlaces(UNION, holed, null)
  assert.deepEqual(policy!.gaps, [{ from: '2026-10-02', to: '2026-12-20', reason: 'Not published', series: 'other' }])
  assert.deepEqual(yields!.gaps, [{ from: '2020-01-02', to: '2020-03-04', reason: 'Not published', series: 'other' }])
  assert.deepEqual(afterInflation!.gaps.map(({ from, to, series }) => [from, to, series]), [['2025-10', '2025-10', 'own'], ['2025-10', '2025-10', 'other']])
})

test('a policy rate after inflation is the one worked out, month by month, and its gap is of one month', () => {
  const { afterInflation } = twoPlaces(UNION, RESERVE, null), sent = (slug: string) => rates(`central-bank:${slug}`).measures.find(({ key }: Json) => key === 'less_inflation').points.at(-1)
  assert.deepEqual(afterInflation!.series.map(({ points }) => lastOf(points)), [sent('qa-union'), sent('qa-reserve')].map(({ date, value }) => ({ date: date.slice(0, 7), value })))
  near(afterInflation!.gap!.value, Number((Number(sent('qa-union').value.toFixed(1)) - Number(sent('qa-reserve').value.toFixed(1))).toFixed(4)))
  const later = placeOf('USD', 'qa-reserve', (answer) => { answer.measures.find(({ key }: Json) => key === 'less_inflation').points.pop() })
  const { gap, series } = twoPlaces(UNION, later, null).afterInflation!, day = lastOf(series[1].points).date
  assert.ok(lastOf(series[0].points).date > day)
  assert.deepEqual(Object.values(gap!.on!).map(({ date }) => date), [day, day])
  // The three are read together: with one decimal each, they still add up.
  const odd = (slug: string, code: string, value: number) => placeOf(code, slug, (answer) => { answer.measures.find(({ key }: Json) => key === 'less_inflation').points.at(-1).value = value })
  assert.equal(twoPlaces(odd('qa-union', 'EUR', 1.46), odd('qa-reserve', 'USD', 3.44), null).afterInflation!.gap!.value, -1.9)
  // A half is written the one way that the page writes it.
  for (const [one, two] of [[-0.95, 0.45], [0.45, -0.95], [-0.04, 0.25], [1.35, 1.05]] as const) {
    const view = twoPlaces(odd('qa-union', 'EUR', one), odd('qa-reserve', 'USD', two), null).afterInflation!, seen = (value: number) => Number(formatInstrumentValue(value, { kind: 'percent', decimals: 1 }).replace('\u2212', '-').replace('%', ''))
    near(view.gap!.value, seen(one) - seen(two))
  }
})

test('a quarter stands beside its last month, whose rate it has, and is still named as a quarter', () => {
  const CALM = placeOf('TWD', 'qa-calm'), { afterInflation } = twoPlaces(CALM, RESERVE, null), [own, other] = afterInflation!.series, month = other.points.find(({ date }) => date === '2026-09')!, third = lastOf(own.points)
  assert.deepEqual([third.date, afterInflation!.gap!.on!.own.date, afterInflation!.gap!.on!.other], ['2026-Q3', '2026-Q3', month])
  near(afterInflation!.gap!.value, Number((Number(third.value.toFixed(1)) - Number(month.value.toFixed(1))).toFixed(1)))
  // On the chart it is read with September, never with July, the month of its first day.
  assert.equal(timed(own.points, -Infinity).at(-1)!.time, Date.UTC(2026, 8, 1))
  assert.ok(lastOf(other.points).date > '2026-09')
  assert.match(afterInflation!.note!, /each month or quarter, .* A quarter is compared with its last month\.$/)
  assert.deepEqual(afterInflation!.gaps.filter(({ series }) => series === 'own').map(({ from, to, until }) => [from, to, until]), [['2025-Q4', '2025-Q4', '2025-12']])
  // The other way round, and with two quarters.
  assert.equal(twoPlaces(RESERVE, CALM, null).afterInflation!.gap!.value, -afterInflation!.gap!.value)
  const both = twoPlaces(CALM, placeOf('EUR', 'qa-calm'), null).afterInflation!
  assert.deepEqual([both.gap!.value, both.gap!.on!.other.date], [0, '2026-Q3'])
  const notes = [twoPlaces(UNION, RESERVE, null).afterInflation!, afterInflation!, both].map(({ note }) => note!)
  assert.deepEqual(notes.map((note) => /end of each (month or quarter|month|quarter),/.exec(note)?.[1]), ['month', 'month or quarter', 'quarter'])
  for (const sentence of notes.flatMap((note) => note.split(/(?<=\.) /))) assert.ok(sentence.split(' ').length <= 20, sentence)
  // Without that month the quarter has nothing beside it, and the one before stands.
  const holed = placeOf('USD', 'qa-reserve', (answer) => { const left = answer.measures.find(({ key }: Json) => key === 'less_inflation'); left.points = left.points.filter(({ date }: Json) => date !== '2026-09-01') })
  assert.deepEqual(Object.values(twoPlaces(CALM, holed, null).afterInflation!.gap!.on!).map(({ date }) => date), ['2026-Q2', '2026-06'])
  // The longest window opens on the older line, whatever its dates are written like.
  assert.equal(afterInflation!.ranges.at(-1)!.from, [own.points[0], other.points[0]].sort((one, two) => timeOf(one.date) - timeOf(two.date))[0].date)
})

test('a place without bonds or prices leaves only the rates, and only their source', () => {
  const pair = twoPlaces(STILL, RESERVE, null)
  assert.deepEqual([pair.yields, pair.afterInflation, pair.policy!.series.length], [null, null, 2])
  assert.deepEqual([...new Set(pair.sources.flatMap(({ figures }) => figures))], ['Policy rates'])
  const { sources } = twoPlaces(UNION, RESERVE, curveOf('qa-land'))
  assert.deepEqual(new Set(sources.flatMap(({ figures }) => figures)), new Set(['Policy rates', 'Yields in both currencies', 'Policy rate after inflation']))
  assert.deepEqual(new Set(sources.flatMap(({ ours }) => ours)), new Set(['Policy rate after inflation']))
})

const everywhere = (path: string, search: URLSearchParams): Sent => { const found = instrumentRatesFixture(path, search); return found ?? (path.includes('/SPY/') ? instrumentFundFixture(path, search)! : whole(path, search)) }
const paths = (asked: string[]) => asked.filter((path) => path !== INDEX).map((path) => path.replace('/v1/instruments/', ''))

test('the bank and the bonds of a currency are in the one answer of what it is tied to', () => withBackend(everywhere, async (asked, said) => {
  const came = await ratesOfTwo('EUR', 'USD')
  assert.ok(came.state === 'ready' && came.data!.policy && came.data!.yields!.gap && came.data!.afterInflation)
  assert.deepEqual(paths(asked).sort(), [`${DOLLAR}/links`, `${MARK}/links`, 'central-bank:qa-reserve/study', 'central-bank:qa-union/study', 'yields:qa-land/study'].sort())
  assert.deepEqual(said, [])
}))

/** The ties of an instrument, with others of its kind added to them. */
const tiedAlso = (more: Readonly<Record<string, readonly string[]>>) => (path: string, search: URLSearchParams): Sent => {
  const id = decodeURIComponent(path.match(/instruments\/([^/]+)\/links$/)?.[1] ?? '')
  if (!more[id]) return everywhere(path, search)
  const sent = everywhere(path, search), had = sent.status === 200 ? (structuredClone(sent.body) as Json).links : [], [kind] = id.split(':')
  return { status: 200, body: { instrument: { id, kind, name: 'Qa' }, counts: {}, links: [...had, ...more[id].map((one) => ({ instrument: { id: one, kind: one.split(':')[0], name: one }, relation: 'government_bond_yield', basis: 'same_place', date: null, source: null }))] } }
}
test('of several pages of bonds the one of the bank’s own place has the gap, and where that is not said none has', async () => {
  const gapOf = async (more: Readonly<Record<string, readonly string[]>>) => { let gap: unknown = 'none came'; await withBackend(tiedAlso(more), async () => { const came = await ratesOfTwo('EUR', 'USD'); gap = came.state === 'ready' ? came.data!.yields!.gap?.value : came.state }); return gap }
  const own = await gapOf({})
  assert.equal(typeof own, 'number')
  assert.equal(await gapOf({ [DOLLAR]: ['yields:qa-partial'], 'central-bank:qa-reserve': ['yields:qa-land'] }), own)
  assert.equal(await gapOf({ [DOLLAR]: ['yields:qa-partial'], 'central-bank:qa-reserve': ['yields:qa-land', 'yields:qa-partial'] }), undefined)
  assert.equal(await gapOf({ [DOLLAR]: ['yields:qa-partial'], 'central-bank:qa-reserve': [] }), undefined)
  // Two banks of one currency: neither is its own.
  let came: unknown
  await withBackend(tiedAlso({ [DOLLAR]: ['central-bank:qa-still'] }), async () => { came = await ratesOfTwo('EUR', 'USD') })
  assert.deepEqual(came, { state: 'ready', data: null })
})

test('a pair without one side is none, and one that did not come or is over a limit says so', async () => {
  const pair = async (own: string | null, other: string, reply = everywhere) => { let came; await withBackend(reply, async () => { came = await ratesOfTwo(own, other) }); return came as unknown as Json }
  assert.deepEqual(await pair('JPY', 'USD'), { state: 'ready', data: null })
  assert.deepEqual(await pair('USD', 'JPY'), { state: 'ready', data: null })
  assert.deepEqual(await pair('USD', 'EGP'), { state: 'ready', data: null })
  assert.deepEqual(await pair(null, 'USD'), { state: 'failed' })
  const but = (end: string, status: number) => (path: string, search: URLSearchParams): Sent => (path.endsWith(end) ? { status, body: { detail: { code: 'market_limit_reached', message: 'limit' } }, headers: { 'retry-after': '240' } } : everywhere(path, search))
  // A backend without the read, ties and a study that fail.
  assert.deepEqual(await pair('EUR', 'USD', but('central-bank:qa-union/study', 404)), { state: 'ready', data: null })
  assert.deepEqual(await pair('EUR', 'USD', but(`${MARK}/links`, 404)), { state: 'ready', data: null })
  assert.deepEqual(await pair('EUR', 'USD', but(`${MARK}/links`, 500)), { state: 'failed' })
  assert.deepEqual(await pair('EUR', 'USD', but('central-bank:qa-union/study', 500)), { state: 'failed' })
  assert.equal((await pair('EUR', 'USD', but(`${MARK}/links`, 429))).state, 'limit')
  // The gap alone is lost with the page it is on.
  const without = await pair('EUR', 'USD', but('yields:qa-land/study', 500))
  assert.deepEqual([without.data.yields.gap, without.data.yields.series.length], [undefined, 2])
})

const moves = (currency: string) => readMoves(structuredClone(instrumentFundFixture('/v1/instruments/SPY/exposure', new URLSearchParams({ currency }))!.body), 'SPY')

test('a fund’s year in two currencies: the return in its own, what the rate added, and both together', () => {
  const euros = moves('EUR'), sent = (instrumentFundFixture('/v1/instruments/SPY/exposure', new URLSearchParams({ currency: 'EUR' }))!.body as Json).effects.find(({ currency }: Json) => currency === 'EUR').years
  for (const pair of [['EUR', 'USD'], ['USD', 'EUR']] as const) {
    const found = fundInMoneys([euros], 'USD', pair)!
    assert.deepEqual(found.columns.map(({ label, values, total }) => [label, ...values, total]), sent.map(({ year, own, effect, total }: Json) => [String(year), own, effect, total]))
    assert.deepEqual([found.series[0], found.totalLabel, found.open], [{ key: 'from', name: 'In US dollars' }, 'Return in euros, with payouts', { year: 2026, to: '2026-12-18' }])
  }
})

test('between two currencies the fund does not trade in, the rate’s part is what one return is over the other', () => {
  const found = fundInMoneys([moves('EUR')], 'USD', ['EUR', 'GBP'])!, of = (code: string) => (instrumentFundFixture('/v1/instruments/SPY/exposure', new URLSearchParams({ currency: 'EUR' }))!.body as Json).effects.find(({ currency }: Json) => currency === code).years
  assert.deepEqual(found.columns.map(({ total }) => total), of('EUR').map(({ total }: Json) => total))
  assert.deepEqual(found.columns.map(({ values }) => values[0]), of('GBP').map(({ total }: Json) => total))
  for (const { values, total } of found.columns) assert.ok(Math.abs(values[0]! + values[1]! - total!) < 0.0501)
  assert.deepEqual([found.series[0], found.from], [{ key: 'from', name: 'In British pounds' }, 'British pounds'])
  // A year that one of the two has not is not compared.
  const short = moves('EUR'), pounds = short.currency!.views.find(({ key }) => key === 'GBP')!
  const cut = { ...short, currency: { ...short.currency!, views: short.currency!.views.map((view) => (view === pounds ? { ...view, columns: view.columns.slice(1) } : view)) } }
  assert.equal(fundInMoneys([cut], 'USD', ['EUR', 'GBP'])!.columns.length, 9)
  assert.equal(fundInMoneys([moves('EUR')], 'USD', ['EUR', 'ISK']), null)
  // The year still running is compared when both count it to one day, and never when they do not.
  const krona = moves('ISK'), earlier = { ...krona, currency: { ...krona.currency!, views: krona.currency!.views.map((view) => ({ ...view, columns: view.columns.map((item) => (item.open ? { ...item, open: 'to Dec 17' } : item)) })) } }
  const running = (second: typeof krona) => fundInMoneys([moves('EUR'), second], 'USD', ['EUR', 'ISK'])!
  assert.deepEqual([running(krona).columns.at(-1)!.label, running(krona).open?.year], ['2026', 2026])
  assert.deepEqual([running(earlier).columns.at(-1)!.label, running(earlier).open], ['2025', null])
})

test('one answer has a pair, a second is asked for only where the first lacks one, and a money nobody counts in is none', () => withBackend(everywhere, async (asked) => {
  for (const [pair, currencies] of [[['EUR', 'USD'], ['EUR']], [['USD', 'EUR'], ['EUR']], [['ISK', 'GBP'], ['ISK']], [['ISK', 'HKD'], ['ISK', 'HKD']]] as const) {
    asked.length = 0
    const came = await fundInTwo(pair[0], pair[1])
    assert.ok(came.state === 'ready' && came.data && came.data.fund === 'SPY', pair.join())
    assert.deepEqual(paths(asked), currencies.map((code) => `SPY/exposure?currency=${code}`))
  }
  assert.deepEqual(await fundInTwo('EGP', 'USD'), { state: 'ready', data: null })
  // Its code is of the search list: without the list this did not load, and nobody is building it.
  assert.deepEqual(await fundInTwo(null, 'USD'), { state: 'failed' })
}))

test('a hole in the line of a currency is days without a rate, and not without a price', () => {
  const answer = sent(MARK, 'study')
  answer.series[0].holes = [{ from: '2020-01-01', to: '2020-03-05' }]
  assert.deepEqual(readCurrencyStudy(answer, MARK, { code: 'EUR', money: 'USD' })!.chapter!.view.gaps, [{ from: '2020-01-02', to: '2020-03-04', reason: 'No rates' }])
})
