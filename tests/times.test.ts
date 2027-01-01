import assert from 'node:assert/strict'
import test from 'node:test'
import { AnswerError } from '../lib/instruments/contract'
import { BEING_BUILT } from '../lib/instruments/being-built'
import type { InstrumentKind } from '../lib/instruments/kinds'
import { CHANGES_TITLE, fallName, fallsNone, periodsNone, periodsTitle, RETURNS_TITLE, fallsBefore, fallsDrawn, fallsMeta, fallsSaid, fallWords, inflationName, inflationOf, linesOf, noInflation, noRuns, ownBack, ownChange, ownNone, periodName, periodNone, periodsWords, runsBefore, runsName, sharesName, sideOf, todayName, type OwnFall, type Times } from '../lib/instruments/times'
import { readTimes } from '../lib/instruments/times-reader'
import { sentences, words } from './copy-scan'

const { instrumentTimesFixture } = require('../../e2e/fixtures/instrument-times.mjs') as { instrumentTimesFixture: (path: string) => { status: number; body: Json } | null } // eslint-disable-line @typescript-eslint/no-require-imports

type Json = any // eslint-disable-line @typescript-eslint/no-explicit-any -- answers with whatever one test changes in them
const sent = (id: string): Json => structuredClone(instrumentTimesFixture(`/v1/instruments/${id}/times`)!.body)
const read = (id: string, change: (answer: Json) => void = () => {}): Times => { const answer = sent(id); change(answer); return readTimes(answer, id, answer.instrument.kind as InstrumentKind) }
const COIN = 'crypto:qa-bit', INDEX = 'index:qa-prices', YIELD = 'yields:qa-land', MARK = 'currency:qa-mark', OIL = 'commodity:qa-oil'
const said = (id: string, change?: (answer: Json) => void) => { const { falls, currency } = read(id, change); return [fallsMeta({ ...falls, list: falls.list! }, { id, name: 'Qa', currency }), fallsSaid(falls, falls.list!)] }

test('every fall is counted, with since when, and the ones before a price are named and never filled in', () => {
  assert.deepEqual(said(INDEX), ['Below the last high, price only, in US dollars', '12 falls since 1928'])
  assert.deepEqual(said(COIN), ['World shares, high to low, and Qa over the same dates, in US dollars', 'Prices in 2 of 7 falls since 1970'])
  assert.match(said(YIELD)[1], /^Levels in 8 of 9 falls since 1960$/)
  const { before } = read(COIN).falls
  assert.deepEqual(fallsBefore(before!, 'percent'), { name: '5 earlier falls', dates: '1973 to 2009', says: 'No price before Sep 2014: not through 1973–74, 1987, 1990, 2000–02 or 2007–09' })
  assert.match(fallsBefore(before!, 'points').says, /^No figure before Sep 2014/)
  assert.equal(said(INDEX, ({ falls }) => { falls.rows = []; falls.list.count = 0 })[1], 'No falls of 20% or more since 1928')
})

test('shares are named by what they are, and a fund in the place of an index is', () => {
  const list = read(COIN).falls.list!
  assert.equal(sharesName(list), 'World shares')
  assert.equal(sharesName({ ...list, index: { id: 'QAFLC', kind: 'fund', name: 'Qa World ETF' } }), 'Qa World ETF')
  assert.equal(sharesName({ ...list, key: 'home' }), 'Qa World')
  // A country's own falls are of an index with a page of its own.
  assert.match(said('country:qa-north')[0], /^Qa Paid, below the last high/)
  // Two moneys are both said, and points are of none.
  assert.match(said(COIN, (answer) => { answer.falls.list.currency = 'EUR' })[0], /^World shares, in euros, high to low, and Qa, in US dollars, over the same dates$/)
  assert.match(said(YIELD)[0], /and Qa, in points, over the same dates$/)
})

test('a fall says how long it lasted, and one that goes on says so', () => {
  assert.deepEqual(fallWords({ monthsDown: 9, monthsBack: 14, recovered: '2023-12-14' }), { length: '9 months down, 14 back', back: 'Old high again Dec 2023' })
  assert.deepEqual(fallWords({ monthsDown: 1, monthsBack: null, recovered: null }), { length: '1 month down', back: 'Not yet back' })
  assert.deepEqual([['1999-12-30', '2000-02-01'], ['1973-01-02', '1974-02-01'], ['2022-01-05', '2022-10-11']].map(([from, low]) => fallName({ from, low })), ['1999–2000', '1973–74', '2022'])
  const drawn = fallsDrawn(read(INDEX).falls)
  assert.deepEqual([drawn.falls.length, drawn.falls[0].depth, drawn.points[0].value], [12, -24.6, 0])
})

test('a fall that runs on the first day of the shares is said to have begun before', () => {
  const first = ({ falls }: Json) => { falls.rows.at(-1).fromFirstDay = true }, { rows } = read(INDEX, first).falls, last = fallsDrawn(read(INDEX, first).falls).falls.at(-1)!
  assert.deepEqual(rows.filter(({ running }) => running).length, 1)
  assert.equal(last.dates, 'Already falling in Sep 1929, low in Jun 1932')
  assert.match(fallWords(last).back, /^First price again /)
  const { before } = read(COIN, ({ falls }) => { falls.before.falls.at(-1).fromFirstDay = true }).falls
  assert.match(fallsBefore(before!, 'percent').says, /or 2007–09\. Shares were already falling in Mar 1973$/)
  assert.throws(() => read(COIN, ({ falls }) => { delete falls.rows[0].fromFirstDay }), AnswerError)
})

test('beside a fall of shares the instrument has its change and its way back, or why not', () => {
  const own: OwnFall = { basis: null, every: 'day', title: null, change: -12, unit: 'percent', back: '2023-11-09', monthsBack: 13, why: null }
  assert.deepEqual(ownBack(own), { dated: true, when: 'Nov 2023', after: '13 months after the low' })
  assert.deepEqual(ownBack({ ...own, back: null, monthsBack: null, why: 'not_back' }), { when: 'Not yet' })
  assert.deepEqual(ownBack({ ...own, change: 8, back: null, monthsBack: null, why: 'not_below' }), { when: 'Was not below it' })
  // It fell and the days after are counted in another way: its prices are not missing.
  for (const unit of ['percent', 'points'] as const) assert.deepEqual(ownBack({ ...own, unit, back: null, monthsBack: null, why: 'counted_in_two_ways' }), { when: 'Counted in another way' })
  assert.deepEqual(ownBack({ ...own, back: null, monthsBack: null, why: 'no_price' }), { when: 'Prices missing' })
  const none = { ...own, change: null, back: null, monthsBack: null }
  assert.equal(ownBack({ ...none, why: 'no_price' }), null)
  assert.deepEqual((['no_price', 'zero_or_below', 'same_period'] as const).map((why) => ownNone({ ...none, every: 'month', why })), ['No price then', 'Price at or below zero', 'High and low in one month'])
})

test('1, 3 and 10 years never stand without the whole history, and end on the month whose inflation is out', () => {
  const { periods } = read(INDEX)
  assert.deepEqual(periods.today.map(periodName), ['1 year', '3 years', '10 years', 'Since 1928'])
  assert.equal(todayName(periods), 'To Nov 2026')
  assert.deepEqual(periods.runs.map(periodName), ['2022', '1990', '1973–82', '1969–70', '1946–48', '1941–43'])
  for (const missing of ['All', '1Y', '10Y']) assert.throws(() => read(INDEX, ({ periods: one }) => { one.today = one.today.filter(({ key }: Json) => key !== missing) }), AnswerError, missing)
  // A young coin keeps the row of the years that it has not lived.
  assert.equal(periodNone(read('crypto:qa-young').periods.today[2].why), 'History too short')
})

test('inflation is of one place in the whole column, which is named where it is not that of the years', () => {
  const same = read(COIN).periods
  assert.equal(inflationName(same), 'Inflation')
  assert.equal(inflationOf(same.runs[0], same), same.runs[0].inflation)
  const other = read(COIN, ({ periods }) => { Object.assign(periods.inflation, { key: 'DE', name: 'Germany' }); periods.runs[0].inflation = 6.9; periods.runs[0].inflationBetween = 2.1 }).periods
  assert.deepEqual([runsName(other.inflation!), inflationName(other), inflationOf(other.runs[0], other)], ['Years of inflation above 5%, Germany', 'US inflation', 2.1])
  assert.equal(inflationName({ ...other, moneyInflation: { key: 'EA', name: 'Euro area', month: '2026-11-01' } }), 'Euro area inflation')
  const unknown = read(COIN, ({ periods }) => { periods.moneyInflation = null }).periods
  assert.deepEqual([inflationName(unknown), inflationOf(unknown.runs[0], unknown)], ['Inflation', unknown.runs[0].inflation])
  assert.deepEqual([noInflation(same), noInflation({ ...same, inflation: null }), noInflation({ inflation: null, moneyInflation: null, ofInflation: false })], [null, 'No inflation figures for its own country.', 'No inflation figures to compare.'])
})

test('the years of high inflation say whose they are and above what', () => {
  const { inflation, before } = read(COIN).periods
  assert.equal(runsName(inflation!), 'Years of US inflation above 5%')
  assert.equal(runsName({ ...inflation!, key: 'EA', name: 'Euro area' }), 'Years of inflation above 5%, Euro area')
  assert.deepEqual([noRuns(inflation!), noRuns({ ...inflation!, since: null })], ['No year above 5% since 1920', 'No whole year of inflation figures yet'])
  assert.equal(read(COIN, ({ periods }) => { periods.inflation.since = null }).periods.inflation!.since, null)
  assert.deepEqual(runsBefore(before!, 'after_inflation'), { name: '5 earlier times', dates: '1941 to 1990', says: 'No price before Sep 2014' })
})

test('only what somebody could have earned is a return, and each kind says what it counts', () => {
  const of = (id: string) => { const { periods, kind, currency } = read(id); return periodsWords({ ...periods, measure: periods.measure! }, { kind, currency }) }
  assert.deepEqual(of(INDEX), { meta: 'With dividends, in US dollars', change: 'Return a year, after inflation' })
  assert.deepEqual(of(OIL), { meta: 'Front contract, in US dollars', change: 'Change a year, after inflation' })
  assert.deepEqual(of(MARK), { meta: 'In US dollars, without interest, before inflation', change: 'Change a year' })
  assert.deepEqual(of(YIELD), { meta: '', change: 'Change in points' })
})

test('a country without a main index says that, and is not said to lack prices', () => {
  const none = read('country:qa-north', ({ falls, periods }) => { Object.assign(falls, { missing: 'no_index', list: null, rows: [], below: null }); Object.assign(periods, { missing: 'no_value', measure: null, today: [], runs: [] }) })
  assert.deepEqual([fallsNone(none.falls, none.kind), periodsNone(none.periods.missing!, none.falls.missing, none.kind)], ['No main share index', 'No main share index'])
  const beside = (missing: NonNullable<Times['falls']['missing']>, list: Times['falls']['list'] = null) => fallsNone({ of: 'beside', missing, list }, 'yields')
  assert.deepEqual([beside('no_index'), periodsNone('no_value', 'no_index', 'yields')], ['No share index to compare', 'No prices'])
  // One that could not be read is not said to be missing, and what stops the index is not said of the page's own prices.
  assert.deepEqual([beside('index_unavailable'), periodsNone('no_value', 'index_unavailable', 'country')], ['Share index not available now', 'Share index not available now'])
  assert.deepEqual([beside('counted_in_two_ways'), beside('zero_or_below'), beside('zero_or_below', read(COIN).falls.list)], ['Share index: counted in another way', 'Share index: price at or below zero', 'Price at or below zero'])
  assert.throws(() => read(COIN, ({ falls }) => { falls.missing = 'odd' }), AnswerError)
})

test('each part of the answer has its own source', () => {
  assert.deepEqual(read(COIN).sources.map(({ figures }) => figures), [['Falls of 20% or more', 'Returns by period'], ['Inflation']])
})

test('a row of another line than the first says which', () => {
  const day = { basis: 'with_dividends', every: 'day', title: 'A' } as const, { all, of } = linesOf([null, day, { ...day, basis: 'without_dividends', every: 'month' }])
  assert.deepEqual([all, of(day), of({ ...day, basis: 'without_dividends', every: 'month' }), of({ ...day, title: 'B' }), of(null)], ['with dividends', null, 'price only, by month', 'B', null])
})

test('an answer that does not add up is refused', () => {
  const refused: [string, (answer: Json) => void][] = [
    [COIN, ({ falls }) => { falls.list.count = 6 }], [COIN, ({ falls }) => { falls.rows.reverse() }], [COIN, ({ falls }) => { falls.rows[0].own = null }], [INDEX, ({ falls }) => { falls.of = 'beside' }], [COIN, ({ falls }) => { falls.rows[0].own.change = null }],
    [COIN, ({ falls }) => { falls.rows[0].change = 3 }], [COIN, ({ falls }) => { falls.list = null }], [COIN, ({ periods }) => { periods.today[0].change = null }], [COIN, ({ periods }) => { periods.today[0].fall = 4 }],
    [COIN, ({ periods }) => { periods.runs[0].key = 'high' }], [INDEX, ({ periods }) => { periods.runs.reverse() }], [COIN, ({ periods }) => { periods.measure = 'real' }], [COIN, (answer) => { answer.instrument.id = INDEX }],
  ]
  for (const [id, change] of refused) assert.throws(() => read(id, change), AnswerError, `${id} ${change}`)
  assert.equal(read(COIN, ({ falls }) => { Object.assign(falls, { missing: 'no_index', list: null, rows: [], before: null }) }).falls.missing, 'no_index')
})

test('no sentence made of an answer is long, asks or judges', () => {
  for (const id of [INDEX, COIN, YIELD, MARK, OIL, 'country:qa-north', 'QAFLC']) for (const text of said(id)) {
    for (const sentence of sentences(text)) assert.ok(words(sentence).length <= 20, sentence)
    assert.doesNotMatch(text, /average|usually|safe|odds|crisis|expect|\?|—/i, text)
  }
})

test('a change under one percent keeps its tenth, and what is written as zero has no colour', () => {
  const say = (change: number) => [ownChange({ change, unit: 'percent' }), sideOf(change, 'percent')]
  assert.deepEqual([-57.3, -0.96, 0.4, -0.04, 0].map(say), [['−57%', 'down'], ['−1.0%', 'down'], ['+0.4%', 'up'], ['0.0%', 'neutral'], ['0%', 'neutral']])
  assert.deepEqual([sideOf(-3, 'points'), sideOf(0.04, 'percent', 1)], ['neutral', 'neutral'])
})

test('a grade or a maturity that was chosen is named over both blocks, once', () => {
  const chosen = (id: string, title: string, kept = false) => {
    const { falls, periods, kind, currency } = read(id, (answer) => { for (const row of [...answer.falls.rows.map(({ own }: Json) => own), ...answer.periods.today, ...answer.periods.runs]) row.title = title })
    return [fallsMeta({ ...falls, list: falls.list! }, { id, name: 'Qa', currency, chosen: !kept }), periodsWords({ ...periods, measure: periods.measure! }, { kind, currency, chosen: !kept }).meta]
  }
  assert.deepEqual(chosen(OIL, 'Qa sea oil (QBX), front futures contract'), ['World shares, high to low, and Qa sea oil (QBX), front futures contract, over the same dates, in US dollars', 'Qa sea oil (QBX), front futures contract, in US dollars'])
  assert.deepEqual(chosen(YIELD, 'Qa 2-year yield'), ['Qa Prices, in US dollars, high to low, and Qa 2-year yield, in points, over the same dates', 'Qa 2-year yield'])
  assert.doesNotMatch(chosen(YIELD, 'Qa 2-year yield', true).join(), /2-year/)
})

test('where inflation only stands beside a change, its month is said when it ends earlier', () => {
  assert.equal(todayName(read(MARK).periods), 'To Dec 2026, inflation to Nov 2026')
  assert.equal(todayName(read(MARK, ({ periods }) => { periods.moneyInflation.month = '2026-12-01' }).periods), 'To Dec 2026')
  assert.equal(todayName(read(MARK, ({ periods }) => { periods.moneyInflation = null }).periods), 'To Dec 2026')
  // A return after inflation ends with it.
  assert.equal(todayName(read(COIN, ({ periods }) => { periods.moneyInflation.month = '2026-10-01' }).periods), 'To Nov 2026')
})

test('an indicator of inflation has no inflation beside it, and any other has that of its place', () => {
  const of = (id: string, change?: (answer: Json) => void) => { const { periods } = read(id, change); return [periods.ofInflation, todayName(periods)] }
  assert.deepEqual(of('macro:qa-prices'), [true, 'To Dec 2026'])
  assert.deepEqual(of('macro:qa-jobs'), [false, 'To Oct 2026'])
  assert.equal(of('macro:qa-jobs', (answer) => { answer.instrument.name = 'Qa core inflation' })[0], true)
  assert.equal(of(YIELD, (answer) => { answer.instrument.name = 'Qa inflation-linked' })[0], false)
  assert.equal(noInflation(read('macro:qa-prices', ({ periods }) => { periods.inflation = periods.moneyInflation = null; periods.runs = []; periods.before = null }).periods), 'No inflation figures to compare.')
})

test('the first coin of the stub fell as its line falls', () => {
  const { lineOf } = require('../../e2e/fixtures/instrument-markets.mjs') as { lineOf: (id: string, line: string) => { date: string; value: number }[] } // eslint-disable-line @typescript-eslint/no-require-imports
  const line = lineOf(COIN, 'price'), on = (day: string) => line.filter(({ date }) => date <= day).at(-1)!.value, { falls, periods } = read(COIN)
  for (const { from, low, own } of falls.rows) {
    assert.ok(Math.abs((on(low) / on(from) - 1) * 100 - own!.change!) < 0.1, from)
    assert.equal(line.find(({ date, value }) => date > low && value >= on(from))!.date.slice(0, 7), own!.back!.slice(0, 7))
  }
  for (const { from, to, fall } of [...periods.today, ...periods.runs]) {
    let top = 0, deepest = 0
    for (const { date, value } of line) if (date >= from! && date <= to!) { top = Math.max(top, value); deepest = Math.min(deepest, (value / top - 1) * 100) }
    assert.ok(Math.abs(deepest - fall!) < 0.1, `${from} ${deepest}`)
  }
})

test('the source line calls each block what it is called on its page', () => {
  const figures = (id: string, kind: InstrumentKind, title?: string) => readTimes(instrumentTimesFixture(`/v1/instruments/${id}/times`)!.body, id, kind, title).sources[0]!.figures
  assert.deepEqual(figures(MARK, 'currency'), ['Falls of 20% or more', 'Change by period'])
  // An index in points has no return, whatever the others of its kind have.
  assert.deepEqual(figures(INDEX, 'index'), ['Falls of 20% or more', 'Returns by period'])
  assert.deepEqual(figures(INDEX, 'index', CHANGES_TITLE), ['Falls of 20% or more', 'Change by period'])
  // By kind, the title is the one of the block that waits on that page.
  for (const [kind, tabs] of Object.entries(BEING_BUILT)) {
    const said = JSON.stringify(tabs), titles = [RETURNS_TITLE, CHANGES_TITLE].filter((title) => said.includes(`"${title}"`))
    if (titles.length) assert.deepEqual(titles, [periodsTitle(kind as InstrumentKind)], kind)
  }
  assert.deepEqual([periodsTitle('company'), periodsTitle('fund')], [RETURNS_TITLE, RETURNS_TITLE])
})
