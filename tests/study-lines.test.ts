import assert from 'node:assert/strict'
import test from 'node:test'
import { hasNothing, ready } from '../lib/instruments/answer'
import { goodsWords, marketNote, partNote, type ConsumerPrices, type InflationPart } from '../lib/instruments/consumer-prices'
import { readConsumerPrices, readInflationPart } from '../lib/instruments/consumer-prices-reader'
import { AnswerError } from '../lib/instruments/contract'
import { formatInstrumentValue, formatSignedInstrumentValue } from '../lib/instruments/format'
import { changeWords, holderName, ownerColumns, ownerRanges, ownerRows, ownersMeta, ownersNote, type Owners } from '../lib/instruments/owners'
import { readOwners } from '../lib/instruments/owners-reader'
import { consumerPricesOf, inflationPartOf, ownersOf } from '../lib/instruments/study-lines-source'
// The answers of the stub backend.
const { instrumentStudyLinesFixture } = require('../../e2e/fixtures/instrument-study-lines.mjs') as { instrumentStudyLinesFixture: (path: string, query: URLSearchParams) => { status: number; body: unknown } | null } // eslint-disable-line @typescript-eslint/no-require-imports -- the tests compile to CommonJS

/* The lines of `/study` no page opens on: how each answer is read, and that no figure is ours. */

type Json = any // eslint-disable-line @typescript-eslint/no-explicit-any -- answers with whatever one test changes in them
type Change = (body: Json) => void
type Reads<T> = (payload: unknown, id: string) => T | null
const LINES = { owners: 'listed_shares', part: 'inflation_part_euro_area', shops: 'consumer_prices_euro_area' }
const sent = (id: string, line: string): Json => structuredClone(instrumentStudyLinesFixture(`/v1/instruments/${id}/study`, new URLSearchParams({ line }))!.body)
const reads = <T,>(kind: string, line: string, read: (payload: unknown, id: string) => T | null) => (slug: string, change: Change = () => {}): T => { const id = `${kind}:${slug}`, body = sent(id, line); change(body); return read(body, id)! }
const held = reads('country', LINES.owners, readOwners), part = reads('commodity', LINES.part, readInflationPart as Reads<InflationPart>), shops = reads('commodity', LINES.shops, readConsumerPrices as Reads<ConsumerPrices>)
const refused = <T,>(read: (slug: string, change: Change) => T, slug: string, changes: readonly Change[]) => changes.forEach((change, at) => assert.throws(() => read(slug, change), AnswerError, `change ${at}`))
const rangeOf = (owners: Owners, key: string) => owners.ranges.find((range) => range.key === key)!

/* ---------- Ownership ---------- */

test('each holder has the share, the amount and the change that were sent, and the parts are not made to add up', () => {
  const body = sent('country:qa-holders', LINES.owners), owners = held('qa-holders'), all = rangeOf(owners, 'All'), rows = ownerRows(owners, all)
  assert.deepEqual(rows.map(({ key, value }) => [key, value]), body.owners.holders.map((one: Json) => [one.key, one.share]))
  assert.deepEqual(rows[0], { key: 'abroad', name: 'Holders abroad', value: 53.2, basis: `€1.53T · +${body.ranges.at(-1).changes[0].value.toFixed(1)} pts, 1995 to 2024`, shade: rows[0].shade })
  assert.equal(new Set(rows.map(({ shade }) => shade)).size, 5)
  assert.equal(ownersMeta(owners), '€2.88T of listed shares at the end of 2025, provisional')
  // A figure changed in the answer is the one drawn, whatever the others are.
  const other = held('qa-holders', (one) => { one.owners.holders[0].share = 60; one.series[0].points.at(-1).value = 60; one.ranges.at(-1).changes[0].value = 1 })
  assert.deepEqual([ownerRows(other, rangeOf(other, 'All'))[0].value, ownerRows(other, rangeOf(other, 'All'))[0].basis], [60, '€1.53T · +1.0 pts, 1995 to 2024'])
  assert.deepEqual(ownerColumns(other, rangeOf(other, 'All')).at(-1)!.values, [60, 22.37, 13.15, 6.51, 4.76])
})

test('every change says between which years it is, beside a share that can be of another year', () => {
  const owners = held('qa-holders'), all = rangeOf(owners, 'All')
  assert.equal(owners.year, '2025')
  for (const { basis } of ownerRows(owners, all)) assert.match(basis!, /^€\S+ · [+\u2212]\d+\.\d pts, 1995 to 2024$/)
  // The rows say it all, so no sentence says it again.
  assert.equal(changeWords(owners, all), null)
  // A holder of other years says its own.
  const other = held('qa-shares')
  assert.deepEqual(ownerRows(other, rangeOf(other, '5Y')).map(({ key, basis }) => [key, basis!.split(', ')[1]]), [['abroad', '2020 to 2025'], ['pension_funds', '2020 to 2025'], ['state', '2021 to 2025'], ['households', '2020 to 2025']])
})

test('a year counted in another way stands apart and is said, and a range over it has no change', () => {
  const owners = held('qa-holders'), columns = ownerColumns(owners, rangeOf(owners, 'All'))
  assert.equal(columns.length, 31)
  assert.deepEqual(columns.filter(({ apart }) => apart).map(({ key, apart, open }) => [key, apart, open]), [['2025', 'counted in another way', 'provisional']])
  assert.equal(ownersNote(owners, rangeOf(owners, 'All')), '2025 is provisional and counted in another way. Only listed companies count, and each share is with its direct holder.')
  const recount = held('qa-recount'), range = rangeOf(recount, '5Y')
  assert.deepEqual(range.changes, [])
  assert.equal(changeWords(recount, range), 'No change since the end of 2020: counted in another way since 2021.')
  assert.ok(ownerRows(recount, range).every(({ basis }) => !/pts/.test(basis!)))
  assert.match(ownersNote(recount, range), /^2024 and 2025 are provisional\. Shares are counted in another way since 2021\./)
  // The first year drawn has nothing before it to stand apart from.
  assert.equal(ownerColumns(recount, { key: 'x', from: '2021', changes: [] })[0].apart, undefined)
  assert.doesNotMatch(ownersNote(recount, { key: 'x', from: '2021', changes: [] }), /another way/)
  assert.equal(changeWords(held('qa-shares'), { key: 'x', from: '2020', changes: [] }), 'No change is known since the end of 2020.')
})

test('of two new ways of counting, the one that emptied the range is the first after its beginning', () => {
  const owners = held('qa-recount', (body) => { body.owners.breaks = ['2012-01-01', '2021-01-01']; for (const range of body.ranges) range.changes = [] })
  assert.equal(changeWords(owners, rangeOf(owners, 'All')), 'No change since the end of 2005: counted in another way since 2012.')
  assert.equal(changeWords(owners, rangeOf(owners, '10Y')), 'No change since the end of 2015: counted in another way since 2021.')
  assert.match(ownersNote(owners, rangeOf(owners, 'All')), /Shares are counted in another way since 2012 and 2021\./)
})

test('without a range there is still the newest year, and why it has no change yet', () => {
  const sole = held('qa-sole'), [range, ...more] = ownerRanges(sole)
  assert.deepEqual([sole.ranges, more, range], [[], [], { key: 'All', from: '2025', changes: [] }])
  assert.deepEqual(ownerRows(sole, range).map(({ basis }) => basis), ['€4.71B', '€2.39B', '€913.1M'])
  assert.equal(changeWords(sole, range), 'No change yet: 2025 is the only year with figures.')
  const early = (settled: number) => { const owners = held('qa-shares', (body) => { body.ranges = []; body.owners.provisional = true; body.owners.provisionalYears = body.series[0].points.slice(settled).map(({ date }: Json) => date) }), [all] = ownerRanges(owners); return [changeWords(owners, all), ownersNote(owners, all).split('. ')[0]] }
  assert.deepEqual(early(0), ['No change yet: every year is provisional.', '2015 to 2017 and 2019 to 2025 are provisional'])
  assert.deepEqual(early(1), ['No change yet: only 2015 is not provisional.', '2016, 2017 and 2019 to 2025 are provisional'])
  // With ranges they are the ones that were sent.
  const holders = held('qa-holders')
  assert.equal(ownerRanges(holders), holders.ranges)
})

test('a break in a year without figures is seen from the next one that has them', () => {
  const owners = held('qa-shares', (body) => { body.owners.breaks = ['2018-01-01'] })
  assert.deepEqual(owners.years.filter(({ recounted }) => recounted).map(({ year }) => year), ['2019'])
})

test('a year without figures is empty with its reason, never a zero, and one not complete is only said', () => {
  const owners = held('qa-shares'), columns = ownerColumns(owners, rangeOf(owners, 'All'))
  assert.deepEqual(columns.find(({ key }) => key === '2018'), { key: '2018', label: '2018', values: [null, null, null, null], missing: 'Not complete' })
  assert.deepEqual([columns.length, columns.at(-1)!.key], [11, '2025'])
  assert.match(ownersNote(owners, rangeOf(owners, 'All')), /The figures of 2026 are not complete yet\./)
  assert.equal(ownersMeta(owners), '€74B of listed shares at the end of 2025')
})

test('a holder without a name of ours is its own key in words, and never the title of the source', () => {
  assert.equal(holderName('pension_funds'), 'Pension funds')
  assert.equal(holderName('central-bank'), 'Central bank')
  assert.equal(holderName('constructor'), 'Constructor')
  assert.ok(ownerRows(held('qa-shares'), rangeOf(held('qa-shares'), 'All')).some(({ name }) => name === 'Pension funds'))
  assert.doesNotMatch(JSON.stringify(held('qa-holders')), /recounted abroad|in millions/)
})

test('owners of another shape are refused whole', () => {
  refused(held, 'qa-holders', [
    (body) => { body.owners.holders[1].share = 1 }, (body) => { body.series.pop() }, (body) => { body.series.reverse() }, (body) => { body.owners.holders = []; body.series = [] },
    (body) => { body.owners.provisional = false }, (body) => { body.owners.date = '2024-01-01' }, (body) => { body.every = 'month' }, (body) => { body.unit.kind = 'money' },
    (body) => { body.ranges[0].changes[0].series = 'nobody' }, (body) => { body.ranges[0].changes[0].unit = 'percent' }, (body) => { body.value.unit.kind = 'percent' }, (body) => { body.owners.breaks = 'none' },
    (body) => { for (const one of body.series) one.points.push({ date: '2026-01-01', value: 1 }) }, (body) => { delete body.owners },
  ])
})

/* ---------- Contribution to inflation ---------- */

test('a part published as zero is about zero, without a sign, and no other zero is', () => {
  const pods = part('qa-pods'), unit = pods.part.unit!
  assert.equal(pods.part.points.at(-1)!.value, 0)
  assert.equal(formatInstrumentValue(0, unit), 'about 0 pts')
  assert.equal(formatInstrumentValue(-0.004, unit), 'about 0 pts')
  assert.equal(formatSignedInstrumentValue(0.004, unit), 'about 0 pts')
  assert.equal(formatInstrumentValue(0, unit, true), 'about 0')
  assert.equal(formatInstrumentValue(-0.01, unit), '\u22120.01 pts')
  assert.equal(formatInstrumentValue(0, { kind: 'points' }), '0.00 pts')
})

test('the group is named with its weight and the year of the weight, or by its name alone', () => {
  assert.equal(goodsWords(part('qa-vapour').goods), 'Vapour through pipes: 15.13 of every 1,000 euros that the index counts, 2026')
  assert.equal(goodsWords(part('qa-husk').goods), 'Husks')
})

test('inflation is of the same months: early, without the newest one, or not there at all', () => {
  const pods = part('qa-pods'), husk = part('qa-husk'), ore = part('qa-gravel')
  assert.deepEqual([pods.inflation!.early, pods.inflation!.known, pods.inflation!.series.label], [true, true, 'Euro area inflation'])
  assert.match(partNote(pods), /Each chart has its own scale\. Inflation in Nov 2026 is an early estimate\.$/)
  assert.deepEqual([husk.month, husk.inflation!.known, husk.inflation!.series.points.at(-1)!.date], ['2026-11', false, '2026-10'])
  assert.equal(partNote(husk), 'Both are over 12 months, in the euro area. Each chart has its own scale. No inflation figure for Nov 2026.')
  assert.doesNotMatch(partNote(pods), /No inflation/)
  assert.equal(ore.inflation, null)
  assert.equal(partNote(ore), 'Figures are over 12 months, in the euro area.')
  assert.ok(pods.ranges.every(({ changes }) => changes.length === 0), 'a difference of two rates is not drawn as a change')
})

test('a part of another shape is refused whole', () => {
  refused(part, 'qa-pods', [
    (body) => { body.value.says = 'price' }, (body) => { body.value.unit.kind = 'percent' }, (body) => { body.value.value = 9 }, (body) => { delete body.inflation }, (body) => { body.series.pop() }, (body) => { body.series.reverse() },
    (body) => { body.inflation.instrument.id = 'macro:other' }, (body) => { body.inflation.newest.value = 77 }, (body) => { body.inflation.newest.date = '2026-10-01' }, (body) => { delete body.goods }, (body) => { body.every = 'day' }, (body) => { delete body.inflation.newest.early },
  ])
})

/* ---------- Consumer prices ---------- */

test('the shops and the market are two lines, each by its own name', () => {
  const { series, gaps } = shops('qa-vapour')
  assert.deepEqual(series.map(({ label }) => label), ['Shops: Vapour through pipes', 'Market: Vapour, Qa hub, front contract'])
  assert.deepEqual(gaps, [])
  const rind = shops('qa-rind')
  assert.deepEqual(rind.gaps.map(({ from, to, series: of }) => [from, to, of]), [['2015-01', '2015-12', 'commodity:qa-rind']])
  assert.equal(rind.series[1].points[0].date, '2019-01')
})

test('what the market price is says its month, its contract and its money, and nothing of a cause', () => {
  const [vapour, pods, rind] = ['qa-vapour', 'qa-pods', 'qa-rind'].map((slug) => marketNote(shops(slug).market))
  assert.equal(vapour, 'The market price is the average of a month, for the contract due next. A year later that is another contract. It is counted in euros at each month’s average rate, so the exchange rate moves it too.')
  assert.equal(pods, 'The market price is the average of each month. It is counted in euros at each month’s average rate, so the exchange rate moves it too.')
  assert.equal(rind, 'The market price is the average of each month.')
  for (const words of [vapour, pods, rind]) assert.doesNotMatch(words, /follow|cause|because|lead|pass/i)
})

test('a market price of an early estimate says so beside the shops, and one without the mark says nothing of it', () => {
  const marked = (early: unknown, more: Change = () => {}) => shops('qa-pods', (body) => { body.market.newest.early = early; more(body) }).market, plain = shops('qa-pods').market
  assert.equal(marketNote(marked(true)), `${marketNote(plain)} The market price in Nov 2026 is an early estimate.`)
  assert.ok(!('early' in plain) && !('early' in marked(false)))
  assert.doesNotMatch(marketNote(plain), /early|final/)
  assert.throws(() => marked('yes'), AnswerError)
  // It is of the last month that is drawn.
  assert.throws(() => marked(true, (body) => { body.market.newest = { ...body.market.newest, date: '2026-10-01' } }), AnswerError)
})

test('a market whose months are worked out from days says so, and one that names a price of the goods adds nothing', () => {
  const told = (slug: string, priceOf: unknown, average: unknown, title?: string) => { const { market, series } = shops(slug, (answer) => { Object.assign(answer.market, { priceOf, average, ...(title ? { title } : {}) }) }); return { note: marketNote(market), line: series[1].label } }
  const ours = told('qa-pods', 'front_contract', 'our_mean', 'Pods (QAX), front futures contract, daily close')
  assert.match(ours.note, /^The market price is the average of each month’s daily closes, for the contract due next\. A year later that is another contract\. It is counted in euros/)
  assert.equal(ours.line, 'Market: Pods (QAX), front futures contract, average of the month’s daily closes')
  assert.match(told('qa-pods', 'front_contract', 'published_mean').note, /^The market price is the average of a month, for the contract due next\. A year later that is another contract\./)
  assert.equal(told('qa-rind', 'reference_price', 'published_mean').note, marketNote(shops('qa-rind').market))
  for (const [priceOf, average] of [[null, 'our_mean'], ['front_contract', null], ['spot', 'our_mean'], ['front_contract', undefined]]) assert.throws(() => told('qa-pods', priceOf, average), AnswerError, `${priceOf} ${average}`)
  // Its basis says that it is a month: what is of a contract alone cannot say what a month is of.
  assert.throws(() => told('qa-vapour', 'front_contract', 'our_mean'), AnswerError)
})

test('a market without a price or without a rate is one line and its reason', () => {
  const husk = shops('qa-husk'), ore = shops('qa-gravel')
  assert.deepEqual([husk.series.length, ore.series.length], [1, 1])
  assert.equal(marketNote(husk.market), 'No market price is known for these months.')
  assert.equal(marketNote(ore.market), 'Gravel, Qa exchange is not drawn: it has no exchange rate.')
})

test('prices of another shape are refused whole', () => {
  refused(shops, 'qa-vapour', [
    (body) => { body.market.missing = 'no_price' }, (body) => { body.series.pop() }, (body) => { body.series[1].key = 'other' }, (body) => { body.market.title = null }, (body) => { body.market.basis = 'close' },
    (body) => { body.market.missing = 'late' }, (body) => { delete body.market }, (body) => { body.value.says = 'inflation_part' }, (body) => { body.value.date = '2026-10-01' }, (body) => { body.market.countedIn = null },
  ])
})

/* ---------- How they are asked for ---------- */

test('each line is asked for by its name, on the reader’s day, and nothing or a failure leaves the block as it waits', async () => {
  const before = globalThis.fetch, url = process.env.BACKEND_BASE_URL, error = console.error, asked: string[] = [], logged: string[] = []
  process.env.BACKEND_BASE_URL = 'http://stub.test'
  console.error = (...words: unknown[]) => { logged.push(words.join(' ')) }
  globalThis.fetch = (async (input: Json) => { const { pathname, searchParams, search } = new URL(String(input?.url ?? input)); asked.push(decodeURIComponent(pathname) + search); const came = instrumentStudyLinesFixture(pathname, searchParams)!; return new Response(JSON.stringify(came.body), { status: came.status, headers: { 'content-type': 'application/json' } }) }) as typeof fetch
  try {
    assert.equal((await ownersOf('country:qa-holders')).state, 'ready')
    assert.ok(!hasNothing(await inflationPartOf('commodity:qa-pods')) && !hasNothing(await consumerPricesOf('commodity:qa-pods')))
    assert.deepEqual(asked, ['/v1/instruments/country:qa-holders/study?line=listed_shares', '/v1/instruments/commodity:qa-pods/study?line=inflation_part_euro_area', '/v1/instruments/commodity:qa-pods/study?line=consumer_prices_euro_area'])
    assert.deepEqual(await ownersOf('country:qa-holders', '2020-06-30'), ready(null))
    assert.match(asked.at(-1)!, /&known_on=2020-06-30$/)
    for (const way of ['nosource', 'old', 'gone']) assert.deepEqual([await ownersOf(`country:qa-holders-${way}`), await inflationPartOf(`commodity:qa-pods-${way}`), await consumerPricesOf(`commodity:qa-pods-${way}`)], [ready(null), ready(null), ready(null)], way)
    assert.deepEqual(logged, [])
    for (const way of ['down', 'bent']) assert.deepEqual([await ownersOf(`country:qa-holders-${way}`), await consumerPricesOf(`commodity:qa-pods-${way}`)], [ready(null), ready(null)], way)
    assert.match(logged.join('\n'), /listed_shares of country:qa-holders-down did not come: failed/)
  } finally { globalThis.fetch = before; console.error = error; if (url === undefined) delete process.env.BACKEND_BASE_URL; else process.env.BACKEND_BASE_URL = url }
})

test('one that is still to come is not one that has nothing', () => {
  assert.deepEqual([hasNothing(null), hasNothing(ready(null)), hasNothing(ready(0)), hasNothing({ state: 'failed' })], [false, true, false, true])
})
