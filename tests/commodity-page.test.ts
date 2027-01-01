import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { BEING_BUILT } from '../lib/instruments/being-built'
import { readCommodityBeside } from '../lib/instruments/beside-reader'
import type { Answer } from '../lib/instruments/answer'
import { AnswerError } from '../lib/instruments/contract'
import { formatInstrumentDate, formatInstrumentValue } from '../lib/instruments/format'
import { forgetListedFunds } from '../lib/instruments/listed-funds'
import { creditOf, sourcesOf } from '../lib/instruments/indicator'
import { readDeliveries, readMarketStudy } from '../lib/instruments/market-reader'
import { deliveries, findMarket, linkedCurrencies, marketStudy, quartersBeside } from '../lib/instruments/market-source'
import { JOINED, monthlyOf, noChangeWords, earlyNote, periodsOf, pricesChoice, type LinkedCurrencies, type QuartersBeside } from '../lib/instruments/markets'
import { longWords } from '../lib/instruments/positions'
import { readPositions } from '../lib/instruments/positions-reader'
import { positionsOf } from '../lib/instruments/positions-source'
import { withPagesBeingBuilt } from '../lib/instruments/without-figures'
import type { InstrumentKind } from '../lib/instruments/kinds'
import { viewOption } from '../lib/view-params'
import { sentences, words } from './copy-scan'
// The answers of the stub backend.
const { instrumentCommoditiesFixture, instrumentCommoditiesRows, priceOn, CURVE } = require('../../e2e/fixtures/instrument-commodities.mjs') as { instrumentCommoditiesFixture: (path: string, search?: URLSearchParams) => Sent | null; instrumentCommoditiesRows: () => Json[]; priceOn: (id: string, line: string, date: string, money?: string) => number; CURVE: Json } // eslint-disable-line @typescript-eslint/no-require-imports

/** Real answers of the backend, each under what was asked, with most of their points left out. */
const RECORDED = JSON.parse(readFileSync('e2e/fixtures/commodity-answers.json', 'utf8')) as Record<string, Json>

/* Commodities, and positions in the futures of anything, on a backend's answers. */

type Json = any // eslint-disable-line @typescript-eslint/no-explicit-any -- answers with whatever one test changes in them
type Sent = { status: number; body: unknown; headers?: Record<string, string> }
const OIL = 'commodity:qa-oil', CORN = 'commodity:qa-corn', GOLD = 'commodity:qa-gold', COAL = 'commodity:qa-coal', GAS = 'commodity:qa-gas', CACAO = 'commodity:qa-cacao'
const sent = (path: string, search = ''): Json => structuredClone(instrumentCommoditiesFixture(`/v1/instruments/${path}`, new URLSearchParams(search))!.body)
const read = (id: string, answer: Json, money = 'USD') => readMarketStudy(answer, id, { kind: 'commodity', money })!
const study = (id: string, search = '', money = 'USD') => read(id, sent(`${id}/study`, search), money)
const curve = (id: string, line = 'front', money = 'USD', change: (answer: Json) => void = () => {}) => {
  const answer = sent('values', `instrument=${id}&figures=curve&dates=2026-12-24,2025-12-24${money === 'USD' ? '' : `&currency=${money}`}`)
  change(answer)
  return readDeliveries(answer, id, { line, money })
}
const held = (id: string, line = 'positions', change: (answer: Json) => void = () => {}) => {
  const answer = sent(`${id}/study`, `line=${line}`)
  change(answer)
  return readPositions(answer, id, id.split(':')[0] as InstrumentKind)!
}

/* ---------- The price ---------- */

test('a commodity is the price of its front contract, in words people use, and never a return', () => {
  const oil = study(OIL)
  assert.deepEqual([oil.name, oil.line, oil.basis, oil.title], ['Qa oil', 'Front contract, US dollars a barrel', 'front contract', 'Qa light oil (QAX), front futures contract, daily close'])
  assert.deepEqual([oil.value!.value, oil.value!.dateLabel, oil.value!.date], [priceOn(OIL, 'front', '2026-12-24'), 'Close', '2026-12-24'])
  assert.equal(oil.change!.basis, 'Feb 2027 contract')
  assert.equal(oil.chapter!.context, 'front contract, in US dollars a barrel')
  assert.ok(oil.chapter!.view.ranges.every(({ changes }) => changes.every(({ basis }) => basis === 'front contract')))
  assert.doesNotMatch(JSON.stringify([oil.chapter!.view.measures, oil.change, oil.chapter!.context]), /return|dividend/i)
})

test('a price quoted in cents is written in cents, and in another money it is counted in that money', () => {
  const corn = study(CORN), euros = study(CORN, 'currency=EUR', 'EUR')
  assert.equal(corn.line, 'Front contract, US cents a bushel')
  assert.match(formatInstrumentValue(corn.value!.value!, corn.value!.unit), /^\d+\.\d\d¢$/)
  assert.equal(euros.line, 'Front contract, euros a bushel')
  assert.match(formatInstrumentValue(euros.value!.value!, euros.value!.unit), /^€\d\.\d{3}$/)
  assert.throws(() => study(CORN, '', 'EUR'), AnswerError)
  // The words under the chart are those of the chart: no cents above dollars.
  const [high, day] = corn.chapter!.view.measures
  assert.equal(high.name, 'Below the last high, across front contracts, in US cents a bushel')
  assert.equal(day.name, 'Middle daily move over 3 months, up or down, across front contracts, in US cents a bushel')
  assert.equal(study(COAL).chapter!.view.measures[0].name, 'Below the last high, average of the month, in US dollars a metric ton')
})

test('the average of a month has its month, its own money and its own words', () => {
  for (const [id, search] of [[COAL, ''], [OIL, 'line=monthly&currency=EUR']] as const) {
    const one = study(id, search, 'EUR')
    assert.deepEqual([one.basis, one.money, one.value!.dateLabel, one.value!.date], ['average of the month', 'USD', 'Month', '2026-11'])
    assert.match(one.chapter!.context!, /^average of the month, in US dollars a /)
    assert.equal(one.change!.basis, 'average of the month')
  }
  assert.match(study(COAL).line, /^US dollars a metric ton$/)
})

test('a size of more than one is said with "per"', () => {
  const answer = sent(`${OIL}/study`)
  answer.unit.per = '1000 board feet'
  assert.equal(read(OIL, answer).line, 'Front contract, US dollars per 1,000 board feet')
})

test('the change since the day before is of one contract, which is named, or is not said', () => {
  assert.deepEqual([study(GOLD).change, study(GOLD).noChange, study('commodity:qa-partial').noChange, study(GAS).noChange], [null, 'contract_unknown', 'no_price_before', null])
  // Where the backend does not say which contract it is, two can be behind the change.
  const unnamed = sent(`${CORN}/study`)
  delete unnamed.change.delivery
  assert.deepEqual([read(CORN, unnamed).change, read(CORN, unnamed).noChange], [null, null])
  assert.equal(study(GAS).change!.basis, 'Feb 2027 contract')
  assert.match(study(GAS).change!.period, /^since Dec 23, 2026$/)
  // So is that of a week and of a month, where the backend measures it on the contract in front. A longer one is of the line.
  assert.ok(study(GAS).chapter!.view.ranges.every(({ changes }) => changes.every(({ basis }) => basis === 'front contract')))
  // Nor is there one where the backend says why it has none, in words the page does not need.
  assert.equal(read(GAS, { ...sent(`${GAS}/study`), change: null, noChange: 'contract_unknown' }).change, null)
  assert.throws(() => read(GAS, { ...sent(`${GAS}/study`), noChange: 'contract_unknown' }), AnswerError, 'a change and a reason for none')
  const answer = sent(`${GAS}/study`)
  answer.change.delivery = 'February'
  assert.throws(() => read(GAS, answer), AnswerError)
})

/* ---------- The backend's own words ---------- */

const REAL = Object.entries(RECORDED), kept = (path: string) => { const [at, search = ''] = path.split('?'); return { id: at.split('/')[0], query: new URLSearchParams(search) } }
test('a grade has the name its own title begins with', () => {
  const names = (slug: string) => pricesChoice(readMarketStudy(structuredClone(RECORDED[`commodity:${slug}/study?currency=USD`]), `commodity:${slug}`, { kind: 'commodity', money: 'USD' })!.lines)!.options.map(({ label }) => label)
  assert.deepEqual(names('crude-oil'), ['WTI crude oil', 'Brent crude oil', 'Crude oil, WTI, monthly average', 'Crude oil, Brent, monthly average'])
  assert.deepEqual(names('natural-gas'), ['US natural gas, Henry Hub', 'European natural gas, Dutch TTF', 'Natural gas, US, monthly average', 'Natural gas, Europe, monthly average'])
  assert.deepEqual(names('coffee'), ['Arabica coffee', 'Coffee, Arabica, monthly average', 'Coffee, Robusta, monthly average'])
  // One that has a single grade says how it is counted.
  assert.deepEqual(names('corn'), ['Front contract', 'Monthly average'])
})

test('a period that starts on another contract says so, and one of which it is not known says nothing', () => {
  const week = (id: string, search = '', change: (answer: Json) => void = () => {}) => { const answer = sent(`${id}/study`, search); change(answer); const one = read(id, answer); return [one.across, one.chapter!.view.ranges.map(({ changes }) => changes[0]?.period)[0]] }
  assert.deepEqual(week(OIL, 'line=front_brent'), [['1W'], 'in 1 week, between two contracts'])
  assert.deepEqual(week(CORN), [[], 'in 1 week'])
  assert.deepEqual(week(OIL), [[], 'in 1 week'])
  assert.throws(() => week(OIL, '', (answer) => { answer.ranges[0].changes[0].acrossContracts = 'yes' }), AnswerError)
  assert.deepEqual(study(COAL).across, [])
})

/** What each period of a price says: its change, what that counts, why it has none. */
const said = ({ chapter, noChanges }: ReturnType<typeof read>) => Object.fromEntries(chapter!.view.ranges.map(({ key, changes: [one], context }) => [key, [one?.value ?? null, one?.period ?? null, context ?? null, noChanges[key] ?? null]]))
const real = (path: string) => structuredClone(RECORDED[path])
test('a week and a month are of the contract in front, which is named, or say why they have no change', () => {
  const gas = read('commodity:natural-gas', real('commodity:natural-gas/study?currency=USD')), ore = read('commodity:iron-ore', real('commodity:iron-ore/study?currency=USD'))
  const periods = said(gas), none = said(ore)
  assert.deepEqual(periods['1W'], [-0.6359, 'in 1 week', `Feb 2027 contract alone, in US dollars a million Btu. ${JOINED}`, null])
  assert.deepEqual(periods['1M'], [-2.7086, 'in 1 month', `Feb 2027 contract alone, in US dollars a million Btu. ${JOINED}`, null])
  assert.deepEqual(periods['6M'], [-2.9804, 'in 6 months', null, null])
  for (const [key, over] of [['1W', 'over 1 week'], ['1M', 'over 1 month']]) assert.deepEqual(none[key], [null, null, `front contract, in US dollars a metric ton. No change ${over}: the front contract is unknown`, 'contract_unknown'])
  assert.deepEqual([none['6M'][0], none['6M'][2], ore.noChange], [-11.6494, null, 'contract_unknown'])
  assert.deepEqual([gas, ore, study(GAS), study(OIL), study(CORN), study(OIL, 'line=front_brent'), study(COAL)].map(({ ofOne, across }) => [ofOne, across]), [[true, []], [true, []], [true, ['6M']], [false, []], [true, []], [false, ['1W']], [false, []]])
  assert.match(said(study('commodity:qa-partial'))['1M'][2] as string, /No change over 1 month: this contract had no price then$/)
  // An empty change with no reason is a price of zero or less, and says nothing here.
  const below = sent(`${GAS}/study`)
  below.ranges[0].changes = []
  assert.deepEqual(said(read(GAS, below))['1W'], [null, null, null, null])
  // Of an older backend every period is of the line.
  for (const id of [OIL, CACAO]) for (const [, , context, why] of Object.values(said(study(id)))) assert.deepEqual([context, why], [null, null], id)
  const refused: ((answer: Json) => void)[] = [(a) => { a.ranges[0].noChange = 'contract_unknown' }, (a) => { a.ranges[0].changes = []; a.ranges[0].noChange = 'holiday' }, (a) => { a.ranges[0].changes[0].delivery = 'February' }, (a) => { a.ranges[0].changes[0].acrossContracts = true }]
  for (const change of refused) { const answer = sent(`${GAS}/study`); change(answer); assert.throws(() => read(GAS, answer), AnswerError, String(change)) }
  const monthly = sent(`${COAL}/study`)
  monthly.ranges[0].changes[0].delivery = '2027-02'
  assert.throws(() => read(COAL, monthly), AnswerError)
})

test('a week or a month of one contract says so beside a line that joins several, or may', () => {
  const corn = read('commodity:corn', real('commodity:corn/study?currency=USD')), periods = said(corn)
  // The line went from 434.00 to 445.75 that month.
  assert.deepEqual(periods['1M'], [-0.9994, 'in 1 month', `Mar 2027 contract alone, in US cents a bushel. ${JOINED}`, null])
  // Known from before the week, with no other contract in it: there is nothing to explain.
  assert.deepEqual(periods['1W'], [0.9626, 'in 1 week', 'Mar 2027 contract, in US cents a bushel', null])
  assert.deepEqual(corn.chapter!.view.ranges.map(({ key, marks }) => [key, marks ?? null]), [['1W', null], ['1M', { label: 'Contract known since Dec 15, 2026', marks: [] }], ['6M', { label: 'Contract known since Dec 15, 2026', marks: [] }], ['5Y', null], ['All', null]])
  assert.equal(periods['6M'][2], null)
  // One whose contracts are not sent may have gone to another.
  const bare = real('commodity:corn/study?currency=USD')
  delete bare.frontContracts
  assert.ok(String(said(read('commodity:corn', bare))['1W'][2]).endsWith(JOINED))
})

test('no sentence that is built from an answer has more than 20 words', () => {
  const texts = (value: unknown): string[] => (typeof value === 'string' ? [value] : value && typeof value === 'object' ? Object.values(value).flatMap(texts) : [])
  const answers = [...REAL.filter(([path]) => path.includes('/study') && !path.includes('positions')).map(([path, answer]) => read(kept(path).id, structuredClone(answer), kept(path).query.get('currency') ?? 'USD')), ...[OIL, CORN, GOLD, COAL, GAS, CACAO, 'commodity:qa-partial'].map((id) => study(id))]
  for (const text of answers.flatMap(texts)) for (const sentence of sentences(text)) assert.ok(words(sentence).length <= 20, sentence)
  // All that can have no change at once, each since a day of its own.
  for (const why of ['contract_unknown', 'no_price_before'] as const) for (const over of [['since the day before', 'over 1 week', 'over 1 month'], ['since the day before', 'over 1 week', 'since Nov 26, 2026']]) assert.ok(words(noChangeWords(over, why)).length <= 20, noChangeWords(over, why))
  assert.ok(sentences(JOINED).every((sentence) => words(sentence).length <= 20))
})

test('the days on which the line goes to another contract are marked up to a year back, and nothing is said of before they are known', () => {
  const marked = (one: ReturnType<typeof read>) => Object.fromEntries(one.chapter!.view.ranges.flatMap(({ key, marks }) => (marks ? [[key, [marks.label, ...marks.marks.map(({ date, label }) => `${date} ${label}`)]]] : [])))
  assert.deepEqual(marked(read('commodity:natural-gas', real('commodity:natural-gas/study?currency=USD'))), {
    '1W': ['Contract changes', '2026-12-24 Contract changes: Feb 2027'],
    '1M': ['Contract changes, known since Nov 27, 2026', '2026-12-24 Contract changes: Feb 2027'],
    '6M': ['Contract changes, known since Nov 27, 2026', '2026-12-24 Contract changes: Feb 2027'],
  })
  const gas = marked(study(GAS))
  assert.deepEqual(Object.entries(gas).map(([key, [label, ...marks]]) => [key, label, marks.length]), [['1W', 'Contract changes', 1], ['1M', 'Contract changes', 2], ['6M', 'Contract changes', 7], ['1Y', 'Contract changes, known since Jan 15, 2026', 12]])
  // Over a weekend it is that day. Where a day between is not known it is not.
  assert.ok(gas['1Y'].includes('2026-03-30 Contract changes: May 2026'))
  assert.ok(gas['1Y'].includes('2026-08-28 Contract changes after Aug 24, 2026: Oct 2026'))
  assert.equal(study(GAS).chapter!.view.marks, undefined)
  // A line that begins on the day of a mark does not go to another contract in what is drawn.
  const change = (edit: (answer: Json) => void) => { const answer = sent(`${GAS}/study`); edit(answer); return () => marked(read(GAS, answer)) }
  assert.equal(change((a) => { a.frontContracts.changes = [{ from: '2026-12-16', to: '2026-12-17', before: '2027-01', after: '2027-02' }] })()['1W'], undefined)
  // None since they are known: nothing is marked, and since when is said of a range that begins before. Where none is known nothing is said.
  assert.deepEqual(change((a) => { a.frontContracts.changes = [] })(), { '1Y': ['Contract known since Jan 15, 2026'] })
  assert.deepEqual(change((a) => { delete a.frontContracts })(), {})
  // A range that begins on the first known day is known whole.
  const since = (day: string) => Object.entries(change((a) => { a.frontContracts = { since: day, changes: [] } })()).filter(([key]) => key === '1W')
  assert.deepEqual([since('2026-12-17'), since('2026-12-18')], [[], [['1W', ['Contract known since Dec 18, 2026']]]])
  for (const id of [OIL, GOLD, COAL]) assert.deepEqual(marked(study(id)), {}, id)
  const refused: ((answer: Json) => void)[] = [(a) => { a.frontContracts.since = '2026-12-19' }, (a) => { a.frontContracts.changes[0].to = '2026-02-01' }, (a) => { a.frontContracts.changes[0].from = '2026-01-14' }, (a) => { a.frontContracts.changes[0].from = a.frontContracts.changes[0].to }, (a) => { a.frontContracts.changes[0].after = 'March' }]
  for (const edit of refused) assert.throws(change(edit), AnswerError, String(edit))
  const monthly = sent(`${COAL}/study`)
  monthly.frontContracts = { since: '2026-11-01', changes: [] }
  assert.throws(() => read(COAL, monthly), AnswerError)
})

test('a daily move says that the contract is not known, when it is known of none of its days', () => {
  const said = (id: string, change: (answer: Json) => void = () => {}) => { const answer = sent(`${id}/study`); change(answer); return read(id, answer).chapter!.view.measures.map(({ doubt }) => doubt) }
  assert.deepEqual(said(GOLD), [undefined, 'which contract each day was of is not known, so some moves can be steps between two contracts'])
  for (const id of [GAS, CORN]) assert.deepEqual(said(id), [undefined, undefined], id)
  assert.match(study(GAS).chapter!.view.measures[1].name, /across front contracts/)
  assert.deepEqual(said(GOLD, (answer) => { delete answer.measures[1].moves }), [undefined, undefined])
  assert.throws(() => said(GAS, (answer) => { answer.measures[1].moves.unknown = 65 }), AnswerError)
})

test('real answers of the backend are read: every grade, in the money that is asked for', () => {
  const read = REAL.filter(([path]) => /\/study\?currency/.test(path)).map(([path, answer]) => {
    const { id, query } = kept(path), money = query.get('currency')!, one = readMarketStudy(structuredClone(answer), id, { kind: 'commodity', money })!, line = query.get('line') ?? answer.lines[0].key
    assert.equal(one.basis, line.startsWith('front') ? 'front contract' : 'average of the month', path)
    assert.equal(one.money, line.startsWith('front') ? money : 'USD', path)
    assert.ok(one.sources.length === 1 && one.chapter!.view.series[0].points.length, path)
    return `${id.split(':')[1]} ${line}`
  })
  for (const line of ['crude-oil front_brent', 'crude-oil monthly_brent', 'natural-gas front_europe', 'natural-gas monthly_europe', 'wheat front_hard_red', 'wheat monthly_hard_red', 'coffee monthly_robusta']) assert.ok(read.includes(line), line)
  for (const [path, answer] of REAL.filter(([path]) => path.startsWith('values'))) for (const { key, basis } of RECORDED[`${kept(path).query.get('instrument')}/study?currency=USD`].lines) {
    const { missing, lines } = readDeliveries(structuredClone(answer), kept(path).query.get('instrument')!, { line: key, money: 'USD' })
    assert.ok(missing === null ? lines.length : missing === 'no_source', `${path} ${key} ${basis}`)
  }
  assert.equal(readPositions(structuredClone(RECORDED['commodity:cocoa/study?line=positions']), 'commodity:cocoa', 'commodity')!.title, 'Cocoa (ICE) futures')
})

/** What an answer is made of: its fields, the kind of each, and every code that is no name of its own. */
const CODES = new Set(['says', 'basis', 'every', 'kind', 'missing', 'provider', 'draw', 'cents', 'figure', 'figures', 'ours'])
const madeOf = (value: Json, at = ''): string[] => (Array.isArray(value) ? value.flatMap((one) => madeOf(one, `${at}[]`)) : value && typeof value === 'object' ? Object.entries(value).flatMap(([key, one]) => [`${at}.${key}`, ...(CODES.has(key) ? [`${at}.${key}=${one}`] : madeOf(one, `${at}.${key}`))]) : [`${at}: ${value === null ? 'null' : typeof value}`])
test('the invented answers are made of what the real ones are', () => {
  const pairs = [
    ...['', '&line=front_brent', '&line=monthly', '&line=monthly_brent'].map((line) => [`commodity:crude-oil/study?currency=USD${line}`, OIL]),
    ...['', '&line=front_europe', '&line=monthly', '&line=monthly_europe'].map((line) => [`commodity:natural-gas/study?currency=USD${line}`, GAS]),
    ['commodity:natural-gas/study?currency=EUR&line=front_europe', GAS], ['commodity:corn/study?currency=USD', CORN], ['commodity:iron-ore/study?currency=USD', GOLD], ['commodity:lumber/study?currency=USD', 'commodity:qa-partial'], ['commodity:coal/study?currency=USD', COAL],
    ['commodity:cocoa/study?line=positions', CACAO], ['commodity:coal/study?line=positions', COAL],
  ]
  // A hole, a null or a list can be in one and not in the other.
  const loose = /\.holes|\.released|\.spread|\.weekChange|: null$/, words = (answer: Json) => [...new Set(madeOf(answer))].filter((one) => !loose.test(one)).sort()
  // The recorded answers are older than what a price by month says of its falls and of inflation: that part is held to the contract below.
  const before = (whole: Json): Json => {
    const answer = Object.fromEntries(Object.entries(whole as Json).filter(([key]) => !['falls', 'fallsSince', 'afterInflation'].includes(key))) as Json
    const older = (keys: string[]) => keys.filter((key) => !['falls', 'after_inflation'].includes(key))
    return { ...answer, ...(answer.sources ? { sources: answer.sources.filter(({ provider }: Json) => provider !== 'bls').map((one: Json) => ({ ...one, figures: older(one.figures), ...(one.ours ? { ours: older(one.ours) } : {}) })) } : {}) }
  }
  for (const [path, id] of pairs) {
    const [at, search] = path.split('?'), real = RECORDED[path]
    assert.deepEqual(words(before(sent(at.replace(/^[^/]+/, id), search))), words(real), path)
  }
  const FALL = ['change', 'from', 'low', 'recovered'], shape = (fall: Json) => Object.keys(fall).filter((key) => key !== 'until').sort(), { falls, fallsSince, afterInflation } = sent(`${OIL}/study`, 'line=monthly')
  assert.deepEqual([shape(falls[0]), shape(afterInflation.falls[0]), fallsSince, afterInflation.since], [FALL, FALL, '1982-01-01', '1990-01-01'])
  // Only one that goes on says until when.
  for (const fall of [...falls, ...afterInflation.falls]) assert.equal('until' in fall, fall.recovered === null)
  assert.deepEqual(Object.keys(afterInflation).sort(), ['falls', 'index', 'missing', 'moneyOf', 'ranges', 'series', 'since', 'without'])
  // Without a money the backend answers in the one a grade is quoted in, and so does the stub.
  assert.equal(sent(`${GAS}/study`, 'line=front_europe').unit.currency, 'EUR')
})

test('a price below zero is drawn, and no percent is made from it', () => {
  assert.ok(study(OIL).chapter!.view.series[0].points.some(({ date, value }) => date === '2020-04-20' && value === -20.5))
  const answer = sent(`${OIL}/study`)
  answer.change = null
  answer.ranges[3].changes = []
  assert.equal(read(OIL, answer).change, null)
  assert.deepEqual(read(OIL, answer).chapter!.view.ranges[3].changes, [])
})

test('the words of the price and of its changes have to agree', () => {
  const changes: ((answer: Json) => void)[] = [(a) => { a.basis = 'month_average' }, (a) => { a.change.basis = 'month_average' }, (a) => { a.ranges[0].changes[0].basis = null }, (a) => { a.value.says = 'monthly' }, (a) => { a.every = 'month' }, (a) => { delete a.unit.per }]
  for (const change of changes) { const answer = sent(`${OIL}/study`); change(answer); assert.throws(() => read(OIL, answer), AnswerError, String(change)) }
  // An average that does not say it is of months would be written with a day.
  const daily = sent(`${COAL}/study`)
  delete daily.every
  assert.throws(() => read(COAL, daily), AnswerError)
})

/* ---------- Falls and inflation ---------- */

const near = (one: number | null | undefined, other: number, by: number) => assert.ok(typeof one === 'number' && Math.abs(one - other) <= by, `${one} is not ${other}`)
const FAILED = { state: 'failed' }, NONE = { state: 'ready', data: null }
/** What came of a part that did not fail. */
const got = <T,>(answer: Answer<T>): T => (answer.state === 'ready' ? answer.data : assert.fail(answer.state))
const byMonth = (id: string, change: (answer: Json) => void = () => {}, line = 'monthly') => { const answer = sent(`${id}/study`, `line=${line}`); change(answer); return got(read(id, answer).byMonth) }
/** Runs with the log kept, and gives what was said. */
const logged = (run: () => void) => { const said: string[] = [], keep = console.error; console.error = (...words) => { said.push(words.join(' ')) }; try { run() } finally { console.error = keep } return said }

test('the falls of a price by month are drawn as sent, with their months, and say where the line begins', () => {
  const answer = sent(`${OIL}/study`, 'line=monthly'), { falls, real, to, title, counted } = byMonth(OIL)!, [first] = answer.falls
  assert.deepEqual([title, counted, to, falls!.since, real!.falls!.since, real!.to, real!.without], ['Qa light oil, average of the month', 'in US dollars', '2026-11', '1982-01', '1990-01', '2026-10', 1])
  assert.deepEqual(falls!.falls.map(({ depth }) => depth), answer.falls.map(({ change }: Json) => change))
  const between = (from: string, till: string) => (Number(till.slice(0, 4)) - Number(from.slice(0, 4))) * 12 + Number(till.slice(5, 7)) - Number(from.slice(5, 7))
  const drawn = falls!.falls[0]
  assert.deepEqual([drawn.from, drawn.low, drawn.monthsDown, drawn.monthsBack], [first.from.slice(0, 7), first.low.slice(0, 7), between(first.from, first.low), first.recovered && between(first.low, first.recovered)])
  // Below the high of the fall itself, from its peak to its end.
  assert.deepEqual([drawn.path![0], Math.min(...drawn.path!.map(({ value }) => value)).toFixed(1)], [{ step: 0, value: 0 }, first.change.toFixed(1)])
  // One that goes on says where it stands.
  const open = (list: readonly { recovered: string | null; now?: number | null; path?: unknown }[]) => list.filter(({ recovered }) => recovered === null)
  assert.ok([falls!, real!.falls!].every((list) => open(list.falls).length === 1 && open(list.falls).every(({ now }) => typeof now === 'number')))
  assert.ok(real!.falls!.falls.every(({ path }) => path))
})

test('the falls after inflation are drawn from the line they were measured on, by its own peaks', () => {
  const answer = sent(`${OIL}/study`, 'line=monthly'), after = answer.afterInflation, { points, falls, gaps, span } = byMonth(OIL)!.real!.falls!, line = new Map<string, number>(after.series[0].points.map(({ date, value }: Json) => [date.slice(0, 7), value]))
  assert.deepEqual(span, ['1990-01', '2026-10'])
  const at = new Map(points.map(({ date, value }) => [date, value]))
  for (const [place, fall] of falls.entries()) {
    const sentOne = after.falls[place]
    assert.deepEqual([at.get(fall.from), at.get(fall.low), fall.path![0], Math.min(...fall.path!.map(({ value }) => value))], [0, sentOne.change, { step: 0, value: 0 }, sentOne.change])
    if (fall.recovered) assert.equal(at.get(fall.recovered), 0)
    else near(fall.now, (line.get('2026-10')! / line.get(fall.from)! - 1) * 100, 0.001)
  }
  assert.ok(points.every(({ date, value }, index) => value <= 0 && (!index || date > points[index - 1].date)))
  // Fewer falls than are sent at most: those are all there are. What is missing is the month without an index.
  assert.deepEqual(gaps!.map(({ from, to, reason }) => [from, to, reason]), [['2025-10', '2025-10', 'No price index']])
  // So every other month is a new high, from the first to the last.
  assert.deepEqual(points.map(({ date }) => date), [...line.keys()])
  // As many as are sent at most: there can be smaller ones, and why nothing is said of the months before, between and after them.
  const five = byMonth(OIL, ({ afterInflation: one }) => {
    const [, second] = one.falls, held = new Map(one.series[0].points.map((point: Json) => [point.date, point]))
    for (let at = 0; at < 60; at += 1) { const date = `${1990 + Math.floor(at / 12)}-${String((at % 12) + 1).padStart(2, '0')}-01`; if (!held.has(date)) held.set(date, { date, value: 20 }) }
    one.series[0].points = [...held.values()].sort((a: Json, b: Json) => (a.date < b.date ? -1 : 1))
    one.falls = [['1990-05-01', '1990-06-01', '1990-07-01'], ['1991-01-01', '1991-02-01', '1991-03-01'], ['1992-01-01', '1992-02-01', '1992-03-01'], ['1993-01-01', '1993-02-01', '1993-03-01'], ['1994-01-01', '1994-02-01', '1994-03-01']].map(([from, low, recovered]) => ({ ...second, from, low, recovered, change: -10 }))
  })!.real!.falls!
  const small = (list: typeof five) => list.gaps!.filter(({ reason }) => reason === 'Not in the five deepest falls').map(({ from, to }) => [from, to])
  assert.deepEqual(small(five), [['1990-01', '1990-04'], ['1990-08', '1990-12'], ['1991-04', '1991-12'], ['1992-04', '1992-12'], ['1993-04', '1993-12'], ['1994-04', '2026-10']])
  assert.ok(!five.points.some(({ date }) => date < '1990-05' || (date > '1990-07' && date < '1991-01') || date > '1994-03'))
  // One that starts in the month after another ended leaves no month between them, and one that goes on none after it.
  const close = byMonth(OIL, ({ afterInflation: one }) => {
    const [, second] = one.falls, months: string[] = one.series[0].points.slice(-13).map(({ date }: Json) => date)
    one.falls = [0, 2, 4, 6, 8].map((at) => ({ ...second, from: months[at], low: months[at + 1], recovered: at === 8 ? null : months[at + 2], ...(at === 8 ? { until: months[12] } : {}), change: -10 }))
  })!.real!.falls!
  assert.deepEqual(small(close).length, 1)
  assert.equal(small(close)[0][0], '1990-01')
})

test('the price after inflation is a line beside the price as traded, in the money of its last month', () => {
  const answer = sent(`${OIL}/study`, 'line=monthly'), after = answer.afterInflation, own = read(OIL, answer), { line, to } = got(own.byMonth)!.real!, { view, context } = line!, [real, traded] = view.series
  assert.deepEqual([context, to, view.unit], ['average of the month, in Oct 2026 US$ a barrel', '2026-10', own.chapter!.view.unit])
  assert.deepEqual([[real.key, real.label], [traded.key, traded.label]], [['real', 'After inflation'], ['traded', 'As traded']])
  assert.deepEqual(real.points, after.series[0].points.map(({ date, value }: Json) => ({ date: date.slice(0, 7), value })))
  // The price of November has no index yet: neither line goes on without the other, and there they meet.
  const [end, last] = [real, traded].map(({ points }) => points.at(-1)!)
  assert.deepEqual([end.date, last.date, traded.points[0].date >= real.points[0].date], ['2026-10', '2026-10', true])
  near(end.value, last.value, 0.001)
  assert.deepEqual(view.ranges.map(({ key }) => key), after.ranges.map(({ key }: Json) => key))
  assert.deepEqual(view.ranges.at(-1)!.changes.map(({ value, period, series }) => [value, period, series]), [[after.ranges.at(-1).changes[0].value, 'since Jan 1990', 'real']])
  assert.equal(view.ranges.find(({ key }) => key === '1Y')!.changes[0].period, 'since Sep 2025')
  assert.deepEqual(view.gaps, [{ from: '2025-10', to: '2025-10', reason: 'No price index', series: 'real' }])
  // A month that the price itself has none of is not the fault of the index, and each line has its own.
  const holes = [{ from: '1995-03-01', to: '1995-06-01' }], both = byMonth(OIL, (answer) => { answer.series[0].holes = holes; answer.afterInflation.series[0].holes.unshift(...holes) })!.real!.line!.view.gaps
  assert.deepEqual(both, [...['real', 'traded'].map((series) => ({ from: '1995-04', to: '1995-05', reason: 'No prices', series }))].flatMap((gap) => (gap.series === 'real' ? [gap, view.gaps![0]] : [gap])))
  assert.ok(!('measures' in view) && !('breaks' in real))
})

test('a new way of counting the index parts the line, and says why nothing is measured across it', () => {
  const { real } = byMonth('commodity:qa-recounted')!, changes = Object.fromEntries(real!.changes.map(({ key, value, missing }) => [key, value === null ? missing : 'has']))
  assert.deepEqual([real!.breaks, real!.falls, real!.line!.view.series.map(({ breaks }) => breaks)], [['2008-01'], null, [['2008-01'], undefined]])
  assert.equal(real!.line!.context, 'average of the month, in Oct 2026 US$ a barrel')
  assert.deepEqual([changes['5Y'], changes['10Y'], real!.line!.view.ranges.at(-1)!.changes], ['has', 'has', []])
  // A period that starts before it, and one that it starts in.
  const over = byMonth('commodity:qa-recounted', ({ afterInflation: one }) => { one.breaks = one.series[0].breaks = ['2020-02-01']; one.ranges.find(({ key }: Json) => key === '10Y').changes = [] })!.real!
  assert.deepEqual(over.changes.filter(({ value }) => value === null).map(({ key, missing }) => [key, missing]).filter(([key]) => key !== 'All'), [['10Y', 'Counted in another way']])
  // One that starts in the month of the break is on one side of it: what it lacks is not because of it.
  const lacks = (months: number) => byMonth('commodity:qa-recounted', ({ afterInflation: one }) => {
    const range = one.ranges.find(({ key }: Json) => key === '10Y'), first = new Date(range.from)
    range.changes = []
    one.breaks = one.series[0].breaks = [new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + months, 1)).toISOString().slice(0, 10)]
  })!.real!.changes.find(({ key }) => key === '10Y')!.missing
  assert.deepEqual([lacks(0), lacks(1)], ['Not calculated', 'Counted in another way'])
  // A break in a month without a point is still one.
  assert.deepEqual(byMonth('commodity:qa-recounted', ({ afterInflation: one }) => { one.breaks = one.series[0].breaks = ['2025-10-01'] })!.real!.line!.view.series[0].breaks, ['2025-10'])
})

test('without the line the answer reads as it did, and one that is not what the contract says did not load', () => {
  const without = byMonth(OIL, ({ afterInflation: one }) => { delete one.series; delete one.moneyOf })!.real!
  assert.deepEqual([without.line, without.to, without.falls!.points, without.falls!.falls.map(({ now, path }) => [now, path])], [null, '2026-10', [], without.falls!.falls.map(() => [null, undefined])])
  assert.equal(byMonth(CORN)!.real!.line, null)
  for (const spoil of [
    (one: Json) => { delete one.moneyOf }, (one: Json) => { one.moneyOf = '2026-11-01' }, (one: Json) => { one.series.push(one.series[0]) }, (one: Json) => { one.series = [] },
    (one: Json) => { one.series[0].points = one.series[0].points.filter(({ date }: Json) => date !== one.falls[0].from) }, (one: Json) => { one.ranges = [] },
  ]) {
    const answer = sent(`${OIL}/study`, 'line=monthly')
    spoil(answer.afterInflation)
    const said = logged(() => assert.deepEqual([read(OIL, answer).byMonth, read(OIL, answer).chapter!.view.series.length], [FAILED, 1]))
    assert.ok(said.length, String(spoil))
  }
})

test('a period that starts days before its name says since when it is, in the block and over the chart', () => {
  const answer = sent(`${OIL}/study`), plain = read(OIL, answer)
  assert.ok(periodsOf(plain).traded!.changes.every((change) => !('late' in change)))
  Object.assign(answer.ranges[0], { from: '2026-12-09' })
  answer.ranges[0].changes[0].from = '2026-12-09'
  const late = read(OIL, answer), [week, month] = late.chapter!.view.ranges
  assert.deepEqual([week.key, week.changes[0].period, month.changes[0].period], ['1W', 'since Dec 9, 2026', 'in 1 month'])
  assert.deepEqual(periodsOf(late).traded!.changes.map(({ late }) => late).filter(Boolean), ['since Dec 9, 2026'])
})

test('the change after inflation is by the ranges of the answer, and ends on its own month', () => {
  const answer = sent(`${OIL}/study`, 'line=monthly'), { real, sources } = byMonth(OIL)!
  // The index of October 2025 was never published: the year begins the month before, and says so.
  assert.equal(answer.afterInflation.ranges[1].changes[0].from, '2025-09-01')
  assert.deepEqual(real!.changes, answer.afterInflation.ranges.map(({ key, changes }: Json) => ({ key, value: changes[0].value, ...(key === '1Y' ? { late: 'since Sep 2025' } : {}) })))
  assert.equal(real!.index, 'Qa inflation')
  assert.deepEqual(sources.map(({ figures }) => figures), [['Deepest falls', 'Change after inflation'], ['Change after inflation']])
  assert.equal(byMonth(OIL, ({ afterInflation }) => { afterInflation.ranges[0].changes = [] })!.real!.changes[0].value, null)
})

test('a price without an index, one that was zero, one that never fell and an older backend are four different things', () => {
  assert.equal(byMonth(CACAO)!.real, null)
  assert.ok(byMonth(CACAO)!.falls!.falls.length)
  assert.equal(byMonth(COAL)!.falls, null)
  assert.deepEqual([byMonth(COAL)!.real!.falls, byMonth(COAL)!.real!.changes.length > 0], [null, true])
  assert.deepEqual(byMonth(OIL, (answer) => { answer.falls = [] })!.falls!.falls, [])
  assert.equal(byMonth(GOLD), null)
  assert.deepEqual(study(OIL).byMonth, NONE)
  // Only the line by month has them, whatever is sent beside another.
  const { afterInflation } = sent(`${OIL}/study`, 'line=monthly'), front = read(OIL, { ...sent(`${OIL}/study`), afterInflation })
  assert.deepEqual([front.byMonth, logged(() => read(OIL, { ...sent(`${OIL}/study`), afterInflation }))], [NONE, []])
})

test('falls that are not what the contract says did not load, and cost nothing else', () => {
  for (const spoil of [
    ({ afterInflation }: Json) => { afterInflation.missing = 'next_word' }, (answer: Json) => { delete answer.fallsSince }, ({ falls }: Json) => { falls[0].change = 3 }, ({ falls }: Json) => { falls[0].low = falls[0].from },
    ({ falls }: Json) => { falls[0].from = '1970-01-01' }, ({ afterInflation }: Json) => { afterInflation.ranges[0].changes[0].to = '2026-09-01' }, ({ afterInflation }: Json) => { delete afterInflation.index },
  ]) {
    const answer = sent(`${OIL}/study`, 'line=monthly')
    spoil(answer)
    const said = logged(() => { const one = read(OIL, answer); assert.deepEqual([one.byMonth, one.chapter!.view.series.length], [FAILED, 1]) })
    assert.ok(said.length === 1 && said[0].startsWith('[commodity]'), said.join())
  }
  assert.ok(byMonth(OIL, (answer) => { answer.afterInflation.next = 1; answer.falls[0].next = 1 }))
})

test('one that goes on is counted to the last month of its own line, sent or not', () => {
  const ends = (change?: (answer: Json) => void) => { const { falls, real } = byMonth(OIL, change)!; return [falls!, real!.falls!].map((list) => [...new Set(list.falls.filter(({ recovered }) => !recovered).map(({ dates }) => dates.split(' to ')[1]))]) }
  assert.deepEqual(ends(), [['Nov 2026'], ['Oct 2026']])
  assert.deepEqual(ends((answer) => { for (const fall of [...answer.falls, ...answer.afterInflation.falls]) delete fall.until }), [['Nov 2026'], ['Oct 2026']], 'an older backend')
  assert.deepEqual(ends((answer) => { for (const fall of answer.falls) if (fall.until) fall.until = '2026-09-01' })[0], ['Sep 2026'])
  assert.ok(byMonth(OIL)!.falls!.falls.every(({ recovered, dates }) => !recovered || dates.endsWith(formatInstrumentDate(recovered))))
})

test('the drawn line of 803 months reaches the depth that the list says, in its peak and in its low', () => {
  const answer = sent(`${CORN}/study`, 'line=monthly'), { falls } = byMonth(CORN)!, at = new Map(falls!.points.map(({ date, value }) => [date, value]))
  assert.deepEqual([(2026 - 1960) * 12 + 11, falls!.since, falls!.falls.length], [803, '1960-01', 5])
  assert.ok(falls!.points.length < 600 && falls!.points.length === answer.measures[0].points.length, `${falls!.points.length} points`)
  for (const { from, low, recovered, depth, path } of falls!.falls) {
    near(at.get(low)!, depth, 0.001)
    assert.deepEqual([at.get(from), recovered && at.get(recovered)], [0, recovered && 0], from)
    near(Math.min(...path!.map(({ value }) => value)), depth, 0.001)
  }
})

test('a hole in the line by month goes with it', () => {
  const holes = [{ from: '1990-02-01', to: '1990-06-01' }]
  assert.deepEqual(byMonth(OIL, (answer) => { answer.measures[0].holes = holes })!.falls!.gaps!.map(({ from, to }) => [from, to]), [['1990-03', '1990-05']])
  // Over their peaks too: a fall is drawn again only from the first month known after the hole.
  const [whole] = byMonth(OIL)!.falls!.falls, [, , before, , , after] = byMonth(OIL)!.falls!.points.filter(({ date }) => date >= whole.from).map(({ date }) => date)
  const torn = byMonth(OIL, (answer) => {
    answer.measures[0].holes = [{ from: `${before}-01`, to: `${after}-01` }]
    answer.measures[0].points = answer.measures[0].points.filter(({ date }: Json) => date <= `${before}-01` || date >= `${after}-01`)
  })!.falls!.falls[0]
  assert.equal(whole.path!.some(({ opens }) => opens), false)
  assert.deepEqual(torn.path!.flatMap(({ opens }, place) => (opens ? [place] : [])), [3])
  assert.equal(torn.path!.length, whole.path!.length - 2)
})

test('the grade by month is the one on the page', () => {
  const { lines } = study(OIL)
  assert.deepEqual([undefined, 'front', 'front_brent', 'monthly_brent', 'front_other'].map((line) => monthlyOf(lines, line)), ['monthly', 'monthly', 'monthly_brent', 'monthly_brent', null])
  assert.equal(monthlyOf(study('commodity:qa-partial').lines), null)
})

test('several grades are named, one is chosen by what its price is of, and one line offers no choice', () => {
  const labels = (id: string) => pricesChoice(study(id).lines)?.options.map(({ label }) => label)
  assert.deepEqual(labels(OIL), ['Qa light oil', 'Qa sea oil', 'Qa light oil, monthly average', 'Qa sea oil, monthly average'])
  assert.deepEqual(labels(CORN), ['Front contract', 'Monthly average'])
  assert.equal(labels(COAL), undefined)
  assert.deepEqual(pricesChoice([{ key: 'front', basis: 'front contract', title: null }, { key: 'front_new_kind', basis: 'front contract', title: null }])!.options.map(({ label }) => label), ['Main grade', 'New kind'])
})

test('the band and the tab say the same word for the same choices', () => {
  const both = [{ param: 'currency', own: 'USD' }, pricesChoice(study(OIL).lines)!] as const, chosen: Record<string, string> = { currency: 'EUR', grade: 'front_brent' }
  assert.equal(viewOption(both, () => null), 'USD front')
  assert.equal(viewOption(both, (param) => chosen[param]), 'EUR front_brent')
  assert.equal(viewOption([both[0]], () => null), 'USD')
})

/* ---------- Price by delivery month ---------- */

test('each month ahead has its price of the last day beside a year before, and a month without one is a hole that is counted', () => {
  const { terms, lines, without, counted, missing } = curve(OIL), priced = CURVE[OIL].curve.filter(([month]: [string]) => month >= '2027-01')
  assert.deepEqual([missing, counted, without], [null, 'in US dollars a barrel', 2])
  assert.deepEqual(terms.map(({ key }) => key), priced.map(([month]: [string]) => month))
  assert.deepEqual(terms.map(({ at }) => at), [0, 1, 2, 3, 4, 5, 8, 11, 17])
  assert.deepEqual([terms[0].label, terms[0].name], ["Jan '27", 'Jan 2027'])
  assert.deepEqual(lines.map(({ label, date }) => [label, date]), [['Latest close', '2026-12-24'], ['A year before', '2025-12-24']])
  for (const [month, now, before] of priced) assert.deepEqual([lines[0].values[month], lines[1].values[month]], [now, before], month)
})

test('the curve is of the grade on the page, in its money', () => {
  assert.deepEqual(curve(OIL, 'monthly_brent').terms.map(({ key }) => key), ['2027-02', '2027-03', '2027-04'])
  assert.equal(curve(CORN).counted, 'in US cents a bushel')
  assert.equal(curve(CORN, 'front', 'EUR').counted, 'in euros a bushel')
  assert.throws(() => curve(CORN, 'front', 'EUR', (answer) => { answer.rows[0].unit.currency = 'USD' }), AnswerError)
})

test('a grade quoted in euros is asked for in the reader’s money, and read in it', async () => {
  assert.equal(study(GAS, 'line=front_europe&currency=USD').money, 'USD')
  for (const money of ['USD', 'EUR']) {
    const one = await marketStudy({ id: GAS, kind: 'commodity', money, line: 'front_europe' }) as Json, months = await deliveries(GAS, 'front_europe', money) as Json
    assert.deepEqual([one.state, one.data?.money, months.state, months.data?.unit.currency], ['ready', money, 'ready', money])
  }
})

test('contracts too new for a year before have one line, and nothing takes its place', () => {
  assert.deepEqual(curve(CORN).lines.map(({ label }) => label), ['Latest close'])
})

test('a commodity without prices by month says which of the reasons it is', () => {
  assert.deepEqual([curve(GOLD).missing, curve(COAL).missing, curve(CORN, 'front_brent').missing], ['not_yet', 'no_source', 'no_source'])
  assert.equal(curve(OIL, 'front', 'KRW').missing, 'no_rate')
  assert.equal(curve(OIL, 'front', 'USD', (answer) => { for (const row of answer.rows) row.values[0] = null }).missing, 'not_yet')
})

test('a curve of two days, or with one month twice, is not a curve', () => {
  assert.throws(() => curve(OIL, 'front', 'USD', (answer) => { answer.rows[2].days[0] = '2026-12-23' }), AnswerError)
  assert.throws(() => curve(OIL, 'front', 'USD', (answer) => { answer.rows[3].delivery = answer.rows[2].delivery }), AnswerError)
})

/* ---------- Positions ---------- */

test('positions are each holder in plain words, on both days, against its own usual range', () => {
  const oil = held(OIL), [first, second, , fourth] = oil.holders
  assert.deepEqual([oil.title, oil.open, oil.date, oil.released, oil.years], ['Qa light oil (QAX) futures', 1_800_000, '2026-12-21', '2026-12-23', '20 years'])
  assert.deepEqual(oil.holders.map(({ name }) => name), ['Producers and users', 'Swap dealers', 'Hedge funds', 'Other large holders', 'Small holders'])
  assert.deepEqual([first.long, first.short, first.share, first.week], [801_000, 360_000, 24.5, { from: '2026-12-14', net: 566_100 }])
  assert.equal(first.standing, 'The highest in 20 years')
  assert.match(second.standing!, /^Higher than \d+% of reports in 20 years$/)
  assert.equal(fourth.week, null)
  assert.ok(first.usual!.low < first.usual!.high)
  assert.equal(first.points.at(-1)!.value, first.share)
  assert.ok(first.ranges.every(({ changes }) => changes.length === 1 && changes[0].series === 'producer' && changes[0].unit === 'points' && changes[0].tone !== 'price'))
  assert.deepEqual(held('index:qa-prices').holders.map(({ name }) => name), ['Dealers', 'Asset managers', 'Hedge funds', 'Other large holders', 'Small holders'])
})

test('each kind of holder is said by its own name, and who that is', () => {
  const said = (id: string) => held(id).holders.map(({ key, name, who }) => [key, name, who])
  assert.deepEqual(said(OIL), [
    ['producer', 'Producers and users', 'Make it, use it or trade it'], ['swap_dealer', 'Swap dealers', 'Banks that pass on clients’ bets'], ['managed_money', 'Hedge funds', 'And funds that follow trends'],
    ['other_reportable', 'Other large holders', 'Large, and none of the others'], ['small', 'Small holders', 'Too small to report'],
  ])
  assert.deepEqual(said('index:qa-prices').slice(0, 3), [['dealer', 'Dealers', 'Banks that serve clients on both sides'], ['asset_manager', 'Asset managers', 'Pension and mutual funds, insurers'], ['leveraged_fund', 'Hedge funds', 'And funds that follow trends']])
})

test('no share of the reports is rounded to all of them or to none', () => {
  const standing = (below: number) => held(OIL, 'positions', (answer) => { answer.positions.holders[1].below = below }).holders[1].standing
  assert.deepEqual([99.9, 99.5, 99.4, 1, 0.5, 0.4, 0].map(standing), [
    'More than 99% of reports in 20 years were lower', 'More than 99% of reports in 20 years were lower', 'Higher than 99% of reports in 20 years', 'Higher than 1% of reports in 20 years', 'Higher than 1% of reports in 20 years',
    'Less than 1% of reports in 20 years were lower', 'Less than 1% of reports in 20 years were lower',
  ])
})

test('a young history has no usual range and stands nowhere', () => {
  const coin = held('crypto:qa-bit')
  assert.equal(coin.years, null)
  assert.ok(coin.holders.every(({ usual, standing }) => usual === null && standing === null))
})

test('an instrument without reported futures has no positions, and a day not published stays unsaid', () => {
  assert.equal(held(COAL), null)
  assert.equal(held(CORN).released, null)
})

test('figures that do not add up are refused', () => {
  const changes: ((answer: Json) => void)[] = [(a) => { a.positions.holders[0].net += 1 }, (a) => { a.positions.holders[0].netShare = 3 }, (a) => { a.positions.holders[0].key = 'whale' }, (a) => { a.series.pop() }, (a) => { a.value.date = '2026-12-14' }, (a) => { a.positions.holders[0].below = null }]
  for (const change of changes) assert.throws(() => held(OIL, 'positions', change), AnswerError, String(change))
})

test('what long means is said where it is not plain', () => {
  assert.match(longWords('currency', 'currency:japanese-yen', 'yen'), /the yen rises against the US dollar/)
  assert.match(longWords('currency', 'currency:us-dollar', 'dollar'), /against six currencies/)
  assert.match(longWords('yields', 'yields:united-states', 'US'), /bond prices rise, which is when yields fall/)
  for (const kind of ['commodity', 'crypto'] as const) assert.equal(longWords(kind, `${kind}:x`, 'x'), 'Long gains when the price rises, short when it falls.')
})

test('all five kinds that can have positions keep one place for them', () => {
  const having = Object.entries(BEING_BUILT).filter(([, tabs]) => Object.values(tabs).some((chapters) => chapters.chapters.flat().some(({ id }) => id === 'positions'))).map(([kind]) => kind)
  assert.deepEqual(having.sort(), ['commodity', 'crypto', 'currency', 'index', 'yields'])
})

/* ---------- What it moved beside ---------- */

/** Of one that is set beside something: a front contract by month is not, and is below. */
const beside = (id: string, change: (answer: Json) => void = () => {}) => { const answer = sent(`${id}/exposure`); change(answer); return readCommodityBeside(answer, id) as { quarters: QuartersBeside | null; currencies: LinkedCurrencies | null } }

test('each quarter is the one its last month ends, with the changes of that same quarter', () => {
  const raw = sent(`${OIL}/exposure`).quarters, { quarters } = beside(OIL), [shares, bonds] = quarters!.beside
  assert.deepEqual([shares.key, bonds.key, shares.name], ['shares', 'bonds', 'Qa World Shares ETF'])
  assert.deepEqual({ ...shares.quarters.at(-1) }, { quarter: '2026-Q3', own: raw.own.at(-1), other: raw.beside[0].changes.at(-1), high: raw.inflation.above.at(-1) })
  assert.deepEqual(shares.quarters.map(({ own }) => own), raw.own)
  // The bonds are younger: their first quarter is their own, never an empty one or that of the shares.
  assert.deepEqual([bonds.quarters.length, bonds.quarters[0].quarter, bonds.quarters[0].own], [raw.own.length - 8, '2017-Q1', raw.own[8]])
})

test('the newest quarter and month say that they come from an early estimate, and nothing is said without the mark', () => {
  const marked = beside(OIL, (answer) => { answer.quarters.early = true; answer.currencies[0].early = true; answer.quarters.beside[1].changes[answer.quarters.ends.length - 1] = null })
  const [shares, bonds] = marked.quarters!.beside
  assert.deepEqual(shares.quarters.flatMap(({ quarter, early }) => (early ? [quarter] : [])), ['2026-Q3'])
  // The last one is not among those of the bonds here, and no other takes its mark.
  assert.ok(bonds.quarters.at(-1)!.quarter === '2026-Q2' && bonds.quarters.every(({ early }) => early === undefined))
  assert.deepEqual(marked.currencies!.windows.map(({ early }) => early), [true, undefined])
  for (const change of [() => {}, (answer: Json) => { answer.quarters.early = false; answer.currencies[0].early = false }]) assert.doesNotMatch(JSON.stringify(beside(OIL, change)), /early/)
  assert.throws(() => beside(OIL, (answer) => { answer.quarters.early = 'yes' }), AnswerError)
})

test('a quarter without inflation is neither above nor below, and is counted', () => {
  const { quarters } = beside(OIL), [shares] = quarters!.beside
  assert.equal(quarters!.high, 'Qa inflation above 4%')
  assert.equal(shares.quarters.find(({ quarter }) => quarter === '2025-Q4')!.high, null)
  assert.equal(shares.unknown, 1)
  const none = beside(COAL).quarters!
  assert.deepEqual([none.high, none.beside[0].unknown, none.beside[0].quarters[0].high], [null, 0, null])
})

test('every currency that was compared is there, the closest first, with its range, its luck and its page', () => {
  const raw = sent(`${OIL}/exposure`).currencies, { windows, title } = beside(OIL).currencies!, [five, ten] = windows
  assert.deepEqual([windows.map(({ key }) => key), ten.to, title], [['5Y', '10Y'], '2026-11', 'Qa light oil, average of the month'])
  // Also the ones whose range holds 0: over five years, all of them.
  assert.deepEqual([five.currencies.length, five.compared, ten.compared], [7, 7, 7])
  assert.ok(five.currencies.every(({ link }) => link!.low! <= 0 && link!.high! >= 0 && link!.luck! > 5))
  assert.deepEqual(ten.currencies, raw[1].currencies.map(({ instrument: { id, name }, link }: Json) => ({ id, name, href: `/currencies/${id.split(':')[1]}`, link })))
  assert.ok(ten.currencies.some(({ link }) => link!.value < 0))
  // In the order of the link, whatever the order sent.
  assert.deepEqual(beside(OIL, (answer) => { answer.currencies[1].currencies.reverse() }).currencies!.windows[1].currencies.map(({ link }) => Math.abs(link!.value)), ten.currencies.map(({ link }) => Math.abs(link!.value)))
  assert.deepEqual(beside(COAL).currencies!.windows.map(({ currencies, compared }) => [currencies.length, compared]), [[7, 7], [7, 7]])
})

test('a part the backend has not is null, and the other stays', () => {
  assert.deepEqual(beside(CORN), { quarters: null, currencies: null })
  assert.equal(beside(GOLD).quarters, null)
  assert.ok(beside(GOLD).currencies)
  assert.equal(beside(OIL, (answer) => { answer.quarters.beside = [] }).quarters, null)
  assert.equal(beside(OIL, (answer) => { for (const one of answer.currencies) one.currencies = [] }).currencies, null)
  // Each part is credited to who gave its figures, and to nobody else.
  const { quarters, currencies } = beside(OIL), said = JSON.stringify(quarters!.sources)
  assert.deepEqual([quarters!.sources.length, currencies!.sources.length], [1, 2])
  // The World Bank gives no share and no bond: its price is what is credited.
  assert.ok(said.includes('Price and inflation by quarter') && !/shares|bonds/i.test(said), said)
})

test('when the rates of a fund could not be read, what does not need them stays', () => {
  const { quarters, currencies } = beside(OIL, (a) => { a.missing = 'fx_rates_unavailable'; a.quarters.beside.pop() })
  assert.deepEqual([quarters!.beside.length, currencies!.windows.length], [1, 2])
  assert.deepEqual(beside(OIL, (a) => { a.missing = 'no_source' }), { quarters: null, currencies: null })
})

test('quarters and links that do not add up are refused', () => {
  const changes: ((answer: Json) => void)[] = [(a) => { a.quarters.own.pop() }, (a) => { a.quarters.beside[0].changes.pop() }, (a) => { a.quarters.inflation.above.pop() }, (a) => { a.quarters.ends[3] = '2015-11-01' }, (a) => { a.quarters.ends.reverse() }, (a) => { a.quarters.beside[0].key = 'gold' }, (a) => { Object.assign(a.currencies[0].currencies[0].link, { value: 1.2, low: 0.9, high: 1.3 }) }, (a) => { delete a.currencies[0].currencies[0].link }, (a) => { a.currencies[0].key = '3Y' }, (a) => { a.currencies[0].currencies[0].instrument.kind = 'fund' }]
  for (const change of changes) assert.throws(() => beside(OIL, change), AnswerError, String(change))
})

/* ---------- What is asked, and what fails ---------- */

const asked: string[] = [], original = { fetch: globalThis.fetch, url: process.env.BACKEND_BASE_URL }
test.beforeEach(() => {
  forgetListedFunds()
  asked.length = 0
  process.env.BACKEND_BASE_URL = 'http://backend.test'
  globalThis.fetch = async (input: unknown) => {
    const url = new URL(String(input instanceof Request ? input.url : input))
    asked.push(url.pathname + url.search)
    const answer = url.pathname === '/v1/instruments' || url.pathname === '/tickers/index' ? { status: 200, body: { items: instrumentCommoditiesRows(), count: 0 } } : instrumentCommoditiesFixture(decodeURIComponent(url.pathname), url.searchParams) ?? { status: 404, body: { detail: 'none' } }
    return new Response(JSON.stringify(answer.body), { status: answer.status, headers: { 'Content-Type': 'application/json', ...(answer as Sent).headers } })
  }
})
test.after(() => { globalThis.fetch = original.fetch; if (original.url === undefined) delete process.env.BACKEND_BASE_URL; else process.env.BACKEND_BASE_URL = original.url })

test('a commodity is found by its slug, and one nobody lists has no page of figures', async () => {
  assert.equal((await findMarket('commodity', 'qa-oil'))!.id, OIL)
  assert.equal(await findMarket('commodity', 'qa-nothing'), null)
})

test('the reader’s money and grade are always asked for, dollars too', async () => {
  await marketStudy({ id: OIL, kind: 'commodity', money: 'USD' })
  await marketStudy({ id: OIL, kind: 'commodity', money: 'EUR', line: 'front_brent' })
  const studies = asked.filter((path) => path.includes('/study')).map((path) => decodeURIComponent(path))
  assert.ok(studies.some((path) => path.endsWith(`${OIL}/study?currency=USD`)), studies.join())
  assert.ok(studies.some((path) => /line=front_brent/.test(path) && /currency=EUR/.test(path)))
  await deliveries(OIL, 'front', 'USD')
  const curves = new URLSearchParams(asked.find((path) => path.includes('figures=curve'))!.split('?')[1]), [now, before] = curves.get('dates')!.split(',')
  assert.equal(curves.get('currency'), 'USD')
  assert.equal(Date.parse(now) - Date.parse(before), 365 * 86_400_000, 'a year before, to the day')
  assert.ok(Math.abs(Date.now() - Date.parse(now)) < 2 * 86_400_000)
})

test('positions and prices by month fail on their own, each with its state', async () => {
  const states = async (id: string) => [(await positionsOf(id)).state, (await deliveries(id, 'front', 'USD')).state]
  assert.deepEqual(await states('commodity:qa-partial'), ['failed', 'failed'])
  assert.deepEqual(await states('commodity:qa-limit'), ['limit', 'limit'])
  assert.deepEqual(await states(OIL), ['ready', 'ready'])
  assert.deepEqual(await positionsOf('yields:qa-land', 'positions_7y'), { state: 'ready', data: null })
  assert.match(((await positionsOf('yields:qa-land', 'positions_30y')) as Json).data.title, /Qa Land/)
})

test('what it moved beside is one answer for two blocks, and one the backend has not is no failure', async () => {
  const [quarters, currencies] = [await quartersBeside(OIL), await linkedCurrencies(OIL)] as Json[]
  assert.deepEqual([quarters.state, quarters.data.beside.length, currencies.state, currencies.data.windows.length], ['ready', 2, 'ready', 2])
  assert.deepEqual([(await quartersBeside('commodity:qa-partial')).state, (await linkedCurrencies('commodity:qa-limit')).state], ['failed', 'limit'])
  assert.deepEqual(await quartersBeside('commodity:qa-new'), { state: 'ready', data: null })
})

test('a commodity the backend lists has its page, and one it does not list yet keeps the page that waits', async () => {
  const rows = async (items: unknown[]) => ((await (await withPagesBeingBuilt(new Request('https://x.test/index'), async () => Response.json({ items }))).json()) as { items: Json[] }).items
  assert.deepEqual((await rows(instrumentCommoditiesRows())).filter(({ id, beingBuilt }) => id.includes(':qa-') && beingBuilt), [])
  assert.equal((await rows([])).find(({ id }) => id === 'commodity:crude-oil')?.beingBuilt, true)
})

test('a change in positions keeps the name of its period though the weekly report it starts from is up to six days older', () => {
  const periods = (positions: ReturnType<typeof held>) => positions.holders.map(({ ranges }) => ranges.filter(({ key }) => key !== 'All').map(({ changes }) => changes[0].period)), usual = periods(held(OIL))
  assert.ok(usual.length > 0 && usual.every((all) => all.length > 1 && all.every((period) => /^in \d+ (week|month|year)s?$/.test(period))), String(usual))
  assert.deepEqual(periods(held(OIL, 'positions', (answer) => { for (const range of answer.ranges) for (const change of range.changes) change.from = new Date(Date.parse(change.from) - 6 * 86_400_000).toISOString().slice(0, 10) })), usual)
})

/* ---------- What a price by month is of ---------- */

const GASOLINE = 'commodity:gasoline', PALLADIUM = 'commodity:palladium', HOGS = 'commodity:lean-hogs', LUMBER = 'commodity:lumber'
const monthOf = (id: string, change: (answer: Json) => void = () => {}) => { const answer = sent(`${id}/study`, 'line=monthly'); change(answer); return read(id, answer) }
const besideOf = (id: string) => readCommodityBeside(sent(`${id}/exposure`), id)
const ofMonth = (answer: Json) => answer.lines.find(({ key }: Json) => key === 'monthly')

test('a price by month says what it is the average of, and a worked out one is not called a daily close', () => {
  const said = (id: string) => { const one = monthOf(id); return [one.month, one.title, one.chapter!.context, one.chapter!.about] }
  assert.deepEqual(said(GASOLINE), [{ front: true, ours: true }, 'US gasoline, RBOB (NYMEX), front futures contract, average of the month’s daily closes', 'front contract, average of the month’s daily closes, in US dollars a gallon', undefined])
  assert.deepEqual(said(PALLADIUM), [{ front: true, ours: false }, 'Palladium (NYMEX), front futures contract, average of the month', 'front contract, average of the month, in US dollars a troy ounce', undefined])
  // The title says of what goods it is, and nothing is added to it.
  const hogs = 'Hogs in live weight, sold by US producers, cash price'
  assert.deepEqual(said(HOGS), [{ front: false, ours: false }, `${hogs}, average of the month`, 'average of the month, in US dollars a hundredweight', hogs])
  // The price by day keeps its own title, and knows what the other line is.
  const front = study(GASOLINE)
  assert.deepEqual([front.title, front.month, front.lines.map(({ title }) => title)], ['US gasoline, RBOB (NYMEX), front futures contract, daily close', undefined, ['US gasoline, RBOB (NYMEX), front futures contract, daily close', monthOf(GASOLINE).title]])
  assert.deepEqual([periodsOf(front).month, periodsOf(monthOf(HOGS)).month, monthOf(PALLADIUM).byMonth!.state], [{ front: true, ours: true }, { front: false, ours: false }, 'ready'])
  // A backend that does not say it leaves the page as it was.
  const today = study(OIL, 'line=monthly')
  assert.deepEqual([today.month, today.chapter!.context, 'month' in periodsOf(today)], [undefined, 'average of the month, in US dollars a barrel', false])
  for (const id of [GASOLINE, PALLADIUM, HOGS, LUMBER]) assert.deepEqual(pricesChoice(study(id).lines)!.options.map(({ label }) => label), ['Front contract', 'Monthly average'], id)
})

test('after inflation the line says the same of its months as the price does', () => {
  const line = (id: string) => { const months = monthOf(id).byMonth!; assert.ok(months.state === 'ready'); const { context, about } = months.data!.real!.line!; return [context, about] }
  assert.deepEqual(line(GASOLINE), ['front contract, average of the month’s daily closes, in Nov 2026 US$ a gallon', undefined])
  assert.deepEqual(line(HOGS), ['average of the month, in Nov 2026 US$ a hundredweight', 'Hogs in live weight, sold by US producers, cash price'])
})

test('a price by month whose title is the name of the page says no more than what it is, after inflation too', () => {
  const about = (title: string) => {
    const one = monthOf(HOGS, (answer) => { answer.title = title; ofMonth(answer).title = title }), months = one.byMonth!
    assert.ok(months.state === 'ready')
    return [one.name, one.chapter!.about, months.data!.real!.line!.about]
  }
  assert.deepEqual(about('Lean hogs, average of the month'), ['Lean hogs', undefined, undefined])
  assert.deepEqual(about('LEAN HOGS, average of the month'), ['Lean hogs', undefined, undefined])
  assert.deepEqual(about('Lean hogs, US, average of the month'), ['Lean hogs', 'Lean hogs, US', 'Lean hogs, US'])
})

test('what a month is of is said whole, in the words of the contract, or refused', () => {
  const refused: ((line: Json, answer: Json) => void)[] = [
    (line) => { delete line.average }, (line) => { delete line.priceOf }, (line) => { line.average = null }, (line) => { line.priceOf = null },
    (line) => { line.average = 'median' }, (line) => { line.priceOf = 'spot' }, (line, answer) => { Object.assign(answer.lines[0], { priceOf: line.priceOf, average: line.average }) },
  ]
  for (const change of refused) assert.throws(() => monthOf(GASOLINE, (answer) => change(ofMonth(answer), answer)), AnswerError, String(change))
  assert.equal(monthOf(GASOLINE, (answer) => { delete ofMonth(answer).average; delete ofMonth(answer).priceOf }).month, undefined)
})

test('a price that has had one month so far has its value, and nothing to compare it with', () => {
  const one = monthOf('commodity:qa-month'), months = one.byMonth!
  assert.deepEqual([one.value!.date, one.change, one.chapter, periodsOf(one).traded], ['2026-11', null, null, { to: '2026-11', changes: [] }])
  assert.ok(months.state === 'ready' && months.data)
  assert.deepEqual([months.data.falls!.falls, months.data.real], [[], null])
  // Of a day, or with a change from nowhere, it is no such answer.
  assert.throws(() => monthOf('commodity:qa-month', (answer) => { answer.value.date = '2026-11-03' }), AnswerError)
  assert.throws(() => monthOf('commodity:qa-month', (answer) => { answer.change = { value: 1 } }), AnswerError)
})

test('a month that its source marks as an early estimate says so in the words of an indicator, and one without the mark says nothing', () => {
  const marked = (id: string, change: (answer: Json) => void = () => {}) => monthOf(id, (answer) => { answer.value.early = true; change(answer) }), words = 'The price in Nov 2026 is an early estimate.'
  for (const id of [HOGS, PALLADIUM, 'commodity:qa-month']) {
    const one = marked(id), plain = monthOf(id), months = [one, plain].map(({ byMonth }) => { assert.ok(byMonth.state === 'ready'); return byMonth.data })
    assert.deepEqual([one.value!.dateLabel, plain.value!.dateLabel], ['Early estimate', 'Month'], id)
    assert.deepEqual([one.early, months[0]!.early], [true, true], id)
    for (const without of [plain, months[1]!, periodsOf(plain).traded!]) assert.ok(!('early' in without), id)
    assert.deepEqual([one, plain].map((own) => earlyNote(periodsOf(own).traded!, own.value!.date)), [words, null], id)
  }
  // The line after inflation can end before that month: then none of its figures is of it.
  assert.equal(earlyNote({ early: true, to: '2026-11' }, '2026-10'), null)
  assert.equal(earlyNote({ early: true, to: '2026-11' }, '2026-11'), words)
  // Never sent as anything but true; what is no yes or no is no such answer.
  assert.ok(!('early' in monthOf(HOGS, (answer) => { answer.value.early = false })))
  assert.throws(() => monthOf(HOGS, (answer) => { answer.value.early = 'yes' }), AnswerError)
})

test('a front contract by month is beside nothing, says so, and a word nobody knows is of that answer alone', async () => {
  for (const id of [GASOLINE, PALLADIUM, LUMBER]) {
    const { quarters, currencies } = besideOf(id)
    assert.deepEqual([quarters, currencies], [quarters, quarters], id)
    assert.equal(quarters!.title, monthOf(id).title!.replace(/average of the month’s daily closes$/, 'daily close'), id)
    assert.deepEqual([quarters && 'missing' in quarters && quarters.missing, quarters!.sources], ['front contract', []], id)
  }
  assert.deepEqual(besideOf(HOGS), { quarters: null, currencies: null })
  assert.throws(() => besideOf('commodity:qa-word'), AnswerError)
  assert.ok(study('commodity:qa-word').chapter && monthOf('commodity:qa-word').chapter)
})

test('a source keeps the day it was last updated, and that its months are worked out from days', () => {
  assert.deepEqual(monthOf(PALLADIUM).sources.map(({ words, updatedOn, ofDays }) => [words, updatedOn, ofDays]), [['Source: Insee.', '2026-12-17', undefined]])
  assert.deepEqual(monthOf(GASOLINE).sources.map(({ ofDays }) => ofDays), [true])
  for (const day of [null, '', 'yesterday', '2026-12']) assert.throws(() => monthOf(PALLADIUM, (answer) => { answer.sources[0].updatedOn = day }), AnswerError, String(day))
  // Beside the name, or after a line of more than one sentence; the newest of two answers, whichever came first.
  const one = (words: string, updatedOn?: string) => ({ words, figures: ['A'], ours: [], ...(updatedOn ? { updatedOn } : {}) })
  assert.equal(creditOf(one('Source: Insee.', '2026-12-17')), 'Source: Insee, updated on Dec 17, 2026.')
  assert.equal(creditOf(one('Source: Insee', '2026-12-17')), 'Source: Insee, updated on Dec 17, 2026')
  assert.equal(creditOf(one('Source: Office. Changed by nobody.', '2026-12-17')), 'Source: Office. Changed by nobody. Updated on Dec 17, 2026.')
  assert.equal(creditOf(one('Source: Insee.')), 'Source: Insee.')
  for (const days of [['2026-12-17', '2026-11-02'], ['2026-11-02', '2026-12-17'], ['2026-12-17', undefined], [undefined, '2026-12-17']]) assert.equal(sourcesOf(days.map((day) => [one('S.', day)]))[0].updatedOn, '2026-12-17', String(days))
  assert.ok(!('updatedOn' in sourcesOf([[one('S.')], [one('S.')]])[0]))
})
