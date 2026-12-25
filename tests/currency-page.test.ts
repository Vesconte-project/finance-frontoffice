import assert from 'node:assert/strict'
import test from 'node:test'
import { foundBy } from '../lib/instruments/ask'
import { AnswerError } from '../lib/instruments/contract'
import { currencyCode } from '../lib/instruments/currency-code'
import { readCurrencyChanges, readCurrencyRelated, readCurrencyStudy, readCurrencyUsers } from '../lib/instruments/currency-reader'
import { currencyChanges, currencyRelated, currencyStudy, currencyUsers, findCurrency } from '../lib/instruments/currency-source'
import { formatAxisValue, formatInstrumentChange, formatInstrumentValue } from '../lib/instruments/format'
import { forgetListedFunds, listedOfKind } from '../lib/instruments/listed-funds'
import { moneyWords, oneOfMoney } from '../lib/instruments/money-words'
import { withPagesBeingBuilt } from '../lib/instruments/without-figures'
import { viewDefault, viewValue, type CurrencyView } from '../lib/view-params'
import { SERVED_CURRENCIES } from './fixtures/currency-rows'
// The answers of the stub backend.
const { instrumentCurrenciesFixture, instrumentCurrenciesRows, rateOn } = require('../../e2e/fixtures/instrument-currencies.mjs') as { instrumentCurrenciesFixture: (path: string, search?: URLSearchParams) => Sent | null; instrumentCurrenciesRows: () => Json[]; rateOn: (id: string, money: string, date: string) => number | null } // eslint-disable-line @typescript-eslint/no-require-imports

/* Currencies on a backend's answers: how they are read, which address has a page, what each failure becomes. */

type Json = any // eslint-disable-line @typescript-eslint/no-explicit-any -- answers with whatever one test changes in them
type Sent = { status: number; body: unknown; headers?: Record<string, string> }
const MARK = 'currency:qa-mark', DOLLAR = 'currency:qa-dollar', SEN = 'currency:qa-sen', PEG = 'currency:qa-peg', LATE = 'currency:qa-late', PLAIN = 'currency:qa-plain'
const sent = (id: string, end: 'study' | 'related' | 'links' = 'study', money?: string): Json => structuredClone(instrumentCurrenciesFixture(`/v1/instruments/${id}/${end}`, new URLSearchParams(money ? { currency: money } : {}))!.body)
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
    ['After inflation', 'Its trade basket after inflation, 2020 = 100', '2026-11'],
    ['Policy rate gap', 'Its policy rate less that of the US dollar', undefined],
  ])
  assert.equal(usualLabel, 'Usual range, 20 years; Policy rate gap, 18 years')
  assert.deepEqual(ranges.map(({ key }) => key), ['1W', '1M', '6M', '1Y', '5Y', '10Y', 'All'])
  assert.deepEqual(study(PLAIN, 'ISK').chapter!.view.measures.map(({ label }) => label), ['Daily move'])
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
  const users = (id: string, answer = sent(id, 'links')) => readCurrencyUsers(answer, id)
  assert.deepEqual(users(MARK), [{ name: 'Qa Coast', href: '/countries/qa-coast' }, { name: 'Qa Harbour', href: '/countries/qa-harbour' }, { name: 'Qa Hills', href: '/countries/qa-hills' }])
  assert.deepEqual(users(SEN), [])
  const other = sent(MARK, 'links')
  other.links[0].instrument.kind = 'fund'
  assert.throws(() => users(MARK, other), AnswerError)
  const guessed = sent(MARK, 'links')
  guessed.links[0].basis = 'same_place'
  assert.throws(() => users(MARK, guessed), AnswerError)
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
