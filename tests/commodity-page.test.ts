import assert from 'node:assert/strict'
import test from 'node:test'
import { BEING_BUILT } from '../lib/instruments/being-built'
import { readCommodityBeside } from '../lib/instruments/beside-reader'
import { AnswerError } from '../lib/instruments/contract'
import { formatInstrumentValue } from '../lib/instruments/format'
import { forgetListedFunds } from '../lib/instruments/listed-funds'
import { readDeliveries, readMarketStudy } from '../lib/instruments/market-reader'
import { deliveries, findMarket, linkedCurrencies, marketStudy, quartersBeside } from '../lib/instruments/market-source'
import { pricesChoice } from '../lib/instruments/markets'
import { longWords } from '../lib/instruments/positions'
import { readPositions } from '../lib/instruments/positions-reader'
import { positionsOf } from '../lib/instruments/positions-source'
import { withPagesBeingBuilt } from '../lib/instruments/without-figures'
import type { InstrumentKind } from '../lib/instruments/kinds'
import { viewOption } from '../lib/view-params'
// The answers of the stub backend.
const { instrumentCommoditiesFixture, instrumentCommoditiesRows, priceOn, CURVE } = require('../../e2e/fixtures/instrument-commodities.mjs') as { instrumentCommoditiesFixture: (path: string, search?: URLSearchParams) => Sent | null; instrumentCommoditiesRows: () => Json[]; priceOn: (id: string, line: string, date: string, money?: string) => number; CURVE: Json } // eslint-disable-line @typescript-eslint/no-require-imports

/* Commodities, and positions in the futures of anything, on a backend's answers. */

type Json = any // eslint-disable-line @typescript-eslint/no-explicit-any -- answers with whatever one test changes in them
type Sent = { status: number; body: unknown; headers?: Record<string, string> }
const OIL = 'commodity:qa-oil', CORN = 'commodity:qa-corn', GOLD = 'commodity:qa-gold', COAL = 'commodity:qa-coal'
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

test('a commodity is the price of its nearest contract, in words people use, and never a return', () => {
  const oil = study(OIL)
  assert.deepEqual([oil.name, oil.line, oil.basis, oil.title], ['Qa oil', 'US dollars a barrel', 'nearest contract', 'Qa light oil (QAX), front futures contract, daily close'])
  assert.deepEqual([oil.value!.value, oil.value!.dateLabel, oil.value!.date], [priceOn(OIL, 'front', '2026-12-24'), 'Close', '2026-12-24'])
  assert.equal(oil.change!.basis, 'nearest contract')
  assert.equal(oil.chapter!.context, 'nearest contract, in US dollars a barrel')
  assert.ok(oil.chapter!.view.ranges.every(({ changes }) => changes.every(({ basis }) => basis === 'nearest contract')))
  assert.doesNotMatch(JSON.stringify([oil.chapter!.view.measures, oil.change, oil.chapter!.context]), /return|dividend/i)
})

test('a price quoted in cents is written in cents, and in another money it is counted in that money', () => {
  const corn = study(CORN), euros = study(CORN, 'currency=EUR', 'EUR')
  assert.equal(corn.line, 'US cents a bushel')
  assert.match(formatInstrumentValue(corn.value!.value!, corn.value!.unit), /^\d+\.\d\d¢$/)
  assert.equal(euros.line, 'Euros a bushel')
  assert.match(formatInstrumentValue(euros.value!.value!, euros.value!.unit), /^€\d\.\d{3}$/)
  assert.throws(() => study(CORN, '', 'EUR'), AnswerError)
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
  assert.equal(read(OIL, answer).line, 'US dollars per 1,000 board feet')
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

test('several grades are named, one is chosen by what its price is of, and one line offers no choice', () => {
  const labels = (id: string) => pricesChoice(study(id).lines)?.options.map(({ label }) => label)
  assert.deepEqual(labels(OIL), ['WTI', 'Brent', 'WTI, monthly average', 'Brent, monthly average'])
  assert.deepEqual(labels(CORN), ['Nearest contract', 'Monthly average'])
  assert.equal(labels(COAL), undefined)
  assert.deepEqual(pricesChoice([{ key: 'front', basis: 'nearest contract' }, { key: 'front_new_kind', basis: 'nearest contract' }])!.options.map(({ label }) => label), ['Main grade', 'New kind'])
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

test('contracts too new for a year before have one line, and nothing takes its place', () => {
  assert.deepEqual(curve(CORN).lines.map(({ label }) => label), ['Latest close'])
})

test('a commodity without prices by month says which of the reasons it is', () => {
  assert.deepEqual([curve(GOLD).missing, curve(COAL).missing, curve(CORN, 'front_brent').missing], ['not_yet', 'no_source', 'no_source'])
  assert.equal(curve(OIL, 'front', 'JPY').missing, 'no_rate')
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

const beside = (id: string, change: (answer: Json) => void = () => {}) => { const answer = sent(`${id}/exposure`); change(answer); return readCommodityBeside(answer, id) }

test('each quarter is the one its last month ends, with the changes of that same quarter', () => {
  const raw = sent(`${OIL}/exposure`).quarters, { quarters } = beside(OIL), [shares, bonds] = quarters!.beside
  assert.deepEqual([shares.key, bonds.key, shares.name], ['shares', 'bonds', 'Qa World Shares ETF'])
  assert.deepEqual({ ...shares.quarters.at(-1) }, { quarter: '2026-Q3', own: raw.own.at(-1), other: raw.beside[0].changes.at(-1), high: raw.inflation.above.at(-1) })
  assert.deepEqual(shares.quarters.map(({ own }) => own), raw.own)
  // The bonds are younger: their first quarter is their own, never an empty one or that of the shares.
  assert.deepEqual([bonds.quarters.length, bonds.quarters[0].quarter, bonds.quarters[0].own], [raw.own.length - 8, '2017-Q1', raw.own[8]])
})

test('a quarter without inflation is neither above nor below, and is counted', () => {
  const { quarters } = beside(OIL), [shares] = quarters!.beside
  assert.equal(quarters!.high, 'Qa inflation above 4%')
  assert.equal(shares.quarters.find(({ quarter }) => quarter === '2025-Q4')!.high, null)
  assert.equal(shares.unknown, 1)
  const none = beside(COAL).quarters!
  assert.deepEqual([none.high, none.beside[0].unknown, none.beside[0].quarters[0].high], [null, 0, null])
})

test('only the currencies that stand out among all that were compared are said, with their sign and their page', () => {
  const raw = sent(`${OIL}/exposure`).currencies, { windows, title } = beside(OIL).currencies!, [five, ten] = windows
  assert.deepEqual([windows.map(({ key }) => key), ten.to, title], [['5Y', '10Y'], '2026-11', 'Qa light oil, average of the month'])
  // None over five years, although some have a range of their own without zero.
  assert.deepEqual([five.currencies, five.compared, ten.compared], [[], 7, 7])
  assert.ok(raw[0].currencies.some(({ low, high }: Json) => low > 0 || high < 0))
  const held = raw[1].currencies.filter(({ stands }: Json) => stands)
  assert.ok(held.length > 2 && held.length < 7)
  assert.deepEqual(ten.currencies.map((one) => ({ ...one })), held.map(({ instrument: { id, name }, tie }: Json) => ({ id, name, href: `/currencies/${id.split(':')[1]}`, tie })))
  assert.ok(ten.currencies.some(({ tie }) => tie < 0))
  assert.deepEqual(beside(COAL).currencies!.windows.map(({ currencies, compared }) => [currencies.length, compared]), [[0, 7], [0, 7]])
})

test('a part the backend has not is null, and the other stays', () => {
  assert.deepEqual(beside(CORN), { quarters: null, currencies: null })
  assert.equal(beside(GOLD).quarters, null)
  assert.ok(beside(GOLD).currencies)
  assert.equal(beside(OIL, (answer) => { answer.quarters.beside = [] }).quarters, null)
  assert.equal(beside(OIL, (answer) => { for (const one of answer.currencies) one.currencies = [] }).currencies, null)
  // Each part is credited to who gave its figures, and to nobody else.
  assert.deepEqual([beside(OIL).quarters!.sources.length, beside(OIL).currencies!.sources.length], [1, 2])
})

test('when the rates of a fund could not be read, what does not need them stays', () => {
  const { quarters, currencies } = beside(OIL, (a) => { a.missing = 'fx_rates_unavailable'; a.quarters.beside.pop() })
  assert.deepEqual([quarters!.beside.length, currencies!.windows.length], [1, 2])
  assert.deepEqual(beside(OIL, (a) => { a.missing = 'no_source' }), { quarters: null, currencies: null })
})

test('quarters and links that do not add up are refused', () => {
  const changes: ((answer: Json) => void)[] = [(a) => { a.quarters.own.pop() }, (a) => { a.quarters.beside[0].changes.pop() }, (a) => { a.quarters.inflation.above.pop() }, (a) => { a.quarters.ends[3] = '2015-11-01' }, (a) => { a.quarters.ends.reverse() }, (a) => { a.quarters.beside[0].key = 'gold' }, (a) => { Object.assign(a.currencies[0].currencies[0], { tie: 1.2, low: 0.9, high: 1.3 }) }, (a) => { delete a.currencies[0].currencies[0].stands }, (a) => { a.currencies[0].key = '3Y' }, (a) => { a.currencies[0].currencies[0].instrument.kind = 'fund' }]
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

test('the reader’s money and grade are asked for, and dollars are not', async () => {
  await marketStudy({ id: OIL, kind: 'commodity', money: 'USD' })
  await marketStudy({ id: OIL, kind: 'commodity', money: 'EUR', line: 'front_brent' })
  const studies = asked.filter((path) => path.includes('/study')).map((path) => decodeURIComponent(path))
  assert.ok(studies.some((path) => path.endsWith(`${OIL}/study`)), studies.join())
  assert.ok(studies.some((path) => /line=front_brent/.test(path) && /currency=EUR/.test(path)))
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
