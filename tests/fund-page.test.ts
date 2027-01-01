import assert from 'node:assert/strict'
import test from 'node:test'
import { GET } from '../app/api/instruments/[id]/members/route'
import { NOT_KNOWN, othersOf } from '../lib/instruments/charts-funds'
import { formatInstrumentDate } from '../lib/instruments/format'
import type { TreemapGroup } from '../lib/instruments/charts'
import { AROUND, CLOSE_FROM, readChanges, readIncome, readMembers, readMoves, readOverlap, readRelated, readRows, readStudy, readThrough as readHistory, ROWS_FIRST } from '../lib/instruments/fund-reader'
import { findFund, fundChanges, fundIncome, fundMap, fundMembers, fundMoves, fundOverlap, fundRelated, fundRows, fundStudy, fundThrough, moneyAsked } from '../lib/instruments/fund-source'
import { AnswerError } from '../lib/instruments/contract'
import { forgetListedFunds, listedFund } from '../lib/instruments/listed-funds'
import { fundsOf } from '../lib/instruments/listed-rows'
import { runsOf, timed } from '../lib/instruments/series'

/** The page of a real fund: what the reader makes of the backend's answers, and which tickers get the page. */

type Json = Record<string, any> // eslint-disable-line @typescript-eslint/no-explicit-any
type Sent = { status: number; body: Json; headers?: Record<string, string> }
// The answers the browser specs use too.
const { instrumentFundFixture, instrumentFundRows } = require('../../e2e/fixtures/instrument-funds.mjs') as { instrumentFundFixture: (path: string, search?: URLSearchParams) => Sent | null; instrumentFundRows: () => Json[] } // eslint-disable-line @typescript-eslint/no-require-imports
const { instrumentIndexFundsFixture } = require('../../e2e/fixtures/instrument-index-funds.mjs') as { instrumentIndexFundsFixture: (path: string, search?: URLSearchParams) => Sent | null } // eslint-disable-line @typescript-eslint/no-require-imports
const { currenciesFixture } = require('../../e2e/fixtures/display-currency.mjs') as { currenciesFixture: () => Json } // eslint-disable-line @typescript-eslint/no-require-imports
const TODAY = '2026-12-19'
const sent = (id: string, end: string, search = ''): Json => structuredClone(instrumentFundFixture(`/v1/instruments/${id}/${end}`, new URLSearchParams(search))!.body)
/** What a fund held: never null, as it is for an index without a list. */
const readThrough = (answer: unknown, id: string) => readHistory(answer, id, TODAY)!
const sum = (values: readonly number[]) => values.reduce((all, value) => all + value, 0)
const close = (actual: number, expected: number, room: number, words: string) => assert.ok(Math.abs(actual - expected) <= room, `${words}: ${actual}, not ${expected}`)

/* ---------- The reader ---------- */

test('a fund of shares: the figures of the answer, by sector, with the rest counted', () => {
  const answer = sent('QAFLC', 'members'), { map, holdings } = readMembers(answer, 'qaflc', TODAY)!
  assert.equal(holdings.table.count, answer.holdings.count)
  assert.equal(holdings.list.date, answer.list.date)
  assert.equal(holdings.list.url, answer.list.url)
  assert.equal(holdings.list.source, 'the fund’s filing')
  assert.deepEqual(holdings.table.rows.map((row) => [row.name, row.weight]), answer.holdings.rows.slice(0, ROWS_FIRST).map((row: Json) => [row.name, row.weight * 100]))
  assert.deepEqual(holdings.table.columns.map((column) => column.key), ['sector', 'country'])
  // The map holds the whole fund once.
  assert.equal(map.ariaLabel, 'Holdings by sector')
  close(sum(map.groups.map((group) => group.weight)), answer.holdings.weight * 100, 1e-6, 'groups')
  for (const group of map.groups) close(sum(group.members.map((member) => member.weight)), group.weight, 0.02, group.name)
  assert.equal(sum(map.groups.flatMap((group) => group.members).map((member) => member.count ?? 1)), answer.holdings.count)
  assert.ok(map.groups.some((group) => group.name === 'Sector not known'))
  // A holding opens its page only where it is listed under a ticker.
  const listed = answer.holdings.rows.find((row: Json) => row.listing), other = answer.holdings.rows.find((row: Json) => !row.listing)
  assert.equal(holdings.table.rows.find((row) => row.key === listed.key)!.href, `/stocks/${listed.listing}`)
  assert.equal(holdings.table.rows.find((row) => row.key === other.key)!.href, undefined)
})

test('when most of a fund has no sector, its holdings stand by country', () => {
  const answer = sent('QAFLC', 'members')
  for (const item of [...answer.holdings.groups, ...answer.holdings.rows]) if (item.sector !== 'Energy') delete item.sector
  const { map, holdings } = readMembers(answer, 'QAFLC', TODAY)!
  assert.equal(map.ariaLabel, 'Holdings by country in the filing')
  assert.ok(map.countries)
  // Wherever the reader meets the country it is said to be the filing's.
  assert.deepEqual([holdings.table.columns[0].label, readThrough(sent('QAFLC', 'members/history'), 'QAFLC').past!.at(-1)!.label], ['Country in filing', 'Country in filing'])
  assert.ok(map.groups.some((group) => group.name === 'Ireland'))
  assert.deepEqual(holdings.table.columns.map((column) => column.key), ['country'])
})

test('a fund of bonds: each told apart, by kind, with the years they fall due', () => {
  const { map, holdings } = readMembers(sent('QAFLB', 'members'), 'QAFLB', TODAY)!
  assert.ok(holdings.bonds)
  assert.deepEqual(holdings.table.columns.map((column) => column.key), ['due', 'coupon', 'kind', 'country'])
  assert.deepEqual(map.groups.map((group) => group.name), ['Qa Treasury', 'Cash funds'])
  assert.equal(map.groups[0].members[0].name, '2% Aug 2041')
  assert.deepEqual([holdings.issuer, holdings.table.rows[0].name, holdings.table.rows[0].also], ['Qa Treasury', '2% Aug 2041', 'Qa Treasury'])
  assert.equal(new Set(map.groups[0].members.map((member) => member.name)).size, map.groups[0].members.length)
  // A cash fund never falls due: that is not a gap.
  assert.equal(holdings.table.rows.find((row) => row.name === 'Qa Cash Fund')!.missing, 'None')

  const answer = sent('QAFLB', 'members/history'), { ladder, past } = readThrough(answer, 'QAFLB')
  assert.equal(past, undefined)
  assert.equal(ladder!.frames.length, answer.dates.length)
  for (const [index, frame] of ladder!.frames.entries()) close(sum(frame.columns.map((column) => column.values[0]!)), sum(answer.maturities.map((item: Json) => item.weights[index] ?? 0)) * 100, 1e-6, frame.date)
  assert.deepEqual(new Set(ladder!.frames.map((frame) => frame.columns.map((column) => column.key).join())).size, 1)
})

test('who issued a bond is beside it when the list has more than one issuer', () => {
  // One small bond of another: the rest of the group still has one title, and its figure is its own.
  const few = sent('QAFLB', 'members'), last = few.holdings.rows.filter((row: Json) => row.kind === 'Bond').at(-1)
  last.name = 'Qa Agency'
  const small = readMembers(few, 'QAFLB', TODAY)!, of = (name: string) => small.map.groups.find((group) => group.name === name)!
  assert.deepEqual(small.map.groups.map((group) => group.name), ['Qa Treasury', 'Other bonds', 'Cash funds'])
  close(of('Qa Treasury').weight, sum(few.holdings.rows.filter((row: Json) => row.name === 'Qa Treasury').map((row: Json) => row.weight)) * 100, 1e-6, 'issuer')
  assert.match(of('Other bonds').members[0].name, /^Qa Agency \d/)
  assert.deepEqual([small.holdings.issuer, small.holdings.table.columns[0].key, small.holdings.table.rows[0].cells.issuer], [undefined, 'issuer', 'Qa Treasury'])

  // Many: the group is of a kind, and every tile says whose bond it is.
  const many = sent('QAFLB', 'members')
  many.holdings.rows.forEach((row: Json, index: number) => { if (row.kind === 'Bond' && index % 2) row.name = 'Qa Agency' })
  const { map } = readMembers(many, 'QAFLB', TODAY)!
  assert.equal(map.groups[0].name, 'Bonds')
  assert.deepEqual(map.groups[0].members.slice(0, 2).map((member) => member.name.split(' ').slice(0, 2).join(' ')), ['Qa Treasury', 'Qa Agency'])

  // The same in what two funds share.
  const shared = sent('QAFLC', 'overlap'), bonds = sent('QAFLB', 'members').holdings.rows.slice(0, 2)
  shared.peers[0].largest = bonds.map((row: Json) => ({ ...row, own: 0.01, other: 0.02 }))
  const one = readOverlap(shared, 'QAFLC')!.data!.peers[0]
  assert.deepEqual([one.issuer, one.largest[0].name], ['Qa Treasury', '2% Aug 2041'])
  shared.peers[0].largest[1].name = 'Qa Agency'
  const two = readOverlap(shared, 'QAFLC')!.data!.peers[0]
  assert.deepEqual([two.issuer, two.largest[0].name], [undefined, 'Qa Treasury 2% Aug 2041'])
})

test('the ladder starts at the first year any list has a bond in', () => {
  const answer = sent('QAFLB', 'members/history'), empty = answer.dates.map(() => null), first = answer.maturities[0].year
  answer.maturities.unshift({ year: first - 9, weights: empty }, { year: first - 2, weights: [0.01, ...empty.slice(1)] })
  assert.equal(readThrough(answer, 'QAFLB').ladder!.frames.at(-1)!.columns[0].key, String(first - 2))
})

const through = (river: { flows: readonly { path: readonly string[]; value: number }[] }, key: string) => sum(river.flows.filter((flow) => flow.path.includes(key)).map((flow) => flow.value))

test('each $100 is followed whole, from the holdings to the countries of the filing', () => {
  const answer = sent('QAFLC', 'members'), river = readMembers(answer, 'QAFLC', TODAY)!.river!
  assert.deepEqual(river.stages.map((stage) => stage.name), ['Fund', 'Holdings', 'Sectors', 'Country in filing'])
  for (const stage of river.stages) close(sum(river.nodes.filter((node) => node.stage === stage.key).map((node) => node.value)), answer.holdings.weight * 100, 0.02, stage.name)
  for (const node of river.nodes) close(through(river, node.key), node.value, 1e-9, node.name)
  // Every country and every sector weighs what the backend's groups say.
  const weightBy = (key: string, value: string) => sum(answer.holdings.groups.filter((item: Json) => item[key] === value).map((item: Json) => item.weight * 100))
  for (const [code, name] of [['US', 'US'], ['IE', 'Ireland'], ['GB', 'UK'], ['JP', 'Japan']]) close(river.nodes.find((node) => node.name === name)!.value, weightBy('country', code), 1e-9, code)
  for (const sector of ['Technology', 'Energy']) close(river.nodes.find((node) => node.name === sector)!.value, weightBy('sector', sector), 1e-9, sector)
  // The six largest have a name, and what is left of a sector is without them.
  assert.deepEqual(river.nodes.filter((node) => node.stage === 'company' && !node.kind).map((node) => node.name).sort(), [1, 2, 3, 4, 5, 6].map((order) => `Qa Company ${order}`))
  const known = sum(answer.holdings.groups.filter((item: Json) => item.sector).map((item: Json) => item.weight * 100))
  close(river.sectors!.share, known, 1e-9, 'sectors')
  assert.ok(river.sectors!.drawn && river.nodes.some((node) => node.name === 'Sector not known' && node.kind === 'unknown'))
})

test('sectors that few holdings have are left out of what is followed, with how few', () => {
  const answer = sent('QAFLC', 'members'), { groups } = answer.holdings
  for (const item of [...groups, ...answer.holdings.rows]) if (item.sector !== 'Energy') delete item.sector
  // One group for each kind, country and sector, as the backend sends them.
  answer.holdings.groups = groups.filter((item: Json, index: number) => { const first = groups.findIndex((one: Json) => one.country === item.country && one.sector === item.sector); if (first < index) { groups[first].weight += item.weight; groups[first].count += item.count } return first === index })
  const river = readMembers(answer, 'QAFLC', TODAY)!.river!
  assert.deepEqual(river.stages.map((stage) => stage.key), ['fund', 'company', 'country'])
  assert.ok(!river.sectors!.drawn && river.sectors!.share > 0 && river.sectors!.share < 50)
  close(sum(river.flows.map((flow) => flow.value)), answer.holdings.weight * 100, 0.02, 'whole')
})

test('a fund of one country and no sector has nothing to follow, and small countries stand together', () => {
  assert.equal(readMembers(sent('QAFLB', 'members'), 'QAFLB', TODAY)!.river, null)
  const answer = sent('QAFLB', 'members'), codes = ['US', 'GB', 'FR', 'DE', 'IT', 'ES', 'JP', 'CA', 'AU', 'SE', 'NO', null]
  const cash = answer.holdings.groups.find((item: Json) => item.kind === 'Cash fund'), bonds = answer.holdings.groups.find((item: Json) => item.kind === 'Bond')
  answer.holdings.groups = [cash, ...codes.map((country, index) => ({ ...bonds, country, count: index ? 1 : bonds.count - codes.length + 1, weight: index ? 0.01 * (codes.length - index) : bonds.weight - 0.66 }))]
  const river = readMembers(answer, 'QAFLB', TODAY)!.river!
  assert.deepEqual(river.stages.map((stage) => stage.name), ['Fund', 'Kinds', 'Country in filing'])
  const places = river.nodes.filter((node) => node.stage === 'country').map((node) => [node.name, Number(node.value.toFixed(6))])
  assert.equal(places.length, 10)
  assert.deepEqual(places.slice(-2), [['Other countries', 9], ['Country not known', 1]])
  assert.equal(river.sectors, null)
})

test('what a fund owes is not followed, and is said', () => {
  const river = readMembers(sent('QAFOW', 'members'), 'QAFOW', TODAY)!.river!
  assert.ok(river.nodes.every((node) => node.value > 0) && river.owed! > 70)
})

test('what moves a fund: the figures of the answer, under the site’s names', () => {
  const answer = sent('QAFLC', 'exposure', 'currency=EUR'), { link, currency } = readMoves(answer, 'QAFLC')
  assert.deepEqual(link!.factors.map((factor) => [factor.name, factor.code, factor.href]), [['Large US companies', 'SPY', '/funds/SPY'], ['Long US government bonds', 'TLT', '/funds/TLT'], ['Qa Neighbour 3 ETF', 'QAFXC', '/funds/QAFXC']])
  assert.deepEqual(link!.factors.map((factor) => Object.keys(factor.windows)), [['1Y', '3Y', '10Y'], ['1Y', '3Y', '10Y'], ['1Y']])
  assert.equal(link!.basis, 'with payouts, in euros')
  assert.deepEqual(link!.factors[1].windows['3Y'].link, answer.others[1].windows[1].link)
  assert.deepEqual(currency!.views.map((view) => view.key), ['EUR', 'GBP', 'JPY'])
  assert.deepEqual(currency!.series, [{ key: 'own', name: 'In US dollars' }, { key: 'rate', name: 'Exchange rate' }])
  const last = currency!.views[0].columns.at(-1)!, year = answer.effects[0].years.at(-1)
  assert.deepEqual([last.values, last.total, last.open, currency!.open], [[year.own, year.effect], year.total, 'to Dec 18', { year: 2026, to: '2026-12-18' }])
  assert.equal(currency!.views[0].columns[0].open, undefined)
  const none = readMoves(sent('QAFMI', 'exposure'), 'QAFMI')
  assert.deepEqual([none.link, none.currency], [null, null])
})

test('what a fund paid: by quarter and year, the open year said, a year in doubt without a figure', () => {
  const answer = sent('QAFLC', 'income'), { yearly, capital, currency } = readIncome(answer, 'QAFLC')!
  assert.equal(currency, 'USD')
  assert.deepEqual(yearly!.lead, { share: answer.years.at(-2).total, year: 2025 })
  assert.deepEqual(yearly!.open, { year: 2026, to: '2026-12-18' })
  assert.deepEqual(yearly!.sizes[0].columns.map((column) => [column.values, column.total, column.open]), answer.years.map((year: Json) => [year.quarters, year.total, year.to ? 'to Dec 18' : undefined]))
  close(yearly!.sizes[1].columns[3].total!, answer.years[3].total * 100, 1e-9, '100 shares')
  yearly!.sizes[1].columns[3].values.forEach((value, quarter) => close(value!, answer.years[3].quarters[quarter] * 100, 1e-9, '100 shares, by quarter'))
  assert.deepEqual(capital!.ranges.map((range) => [range.key, range.changes[0].period]), [['1Y', 'in 1 year'], ['5Y', 'in 5 years'], ['10Y', 'in 10 years'], ['All', 'since 2014']])
  assert.deepEqual(capital!.ranges[1].changes.map((change) => change.value), [answer.ranges[1].changes.collected, answer.ranges[1].changes.price])
  assert.deepEqual(capital!.ranges[1].series!.map((line) => line.points.at(-1)!.value), [answer.ranges[1].points.at(-1).collected, answer.ranges[1].points.at(-1).price])

  // Paid once a year: the quarters that never pay have no colour of their own.
  const bonds = readIncome(sent('QAFLB', 'income'), 'QAFLB')!.yearly!, doubt = bonds.sizes[0].columns.find((column) => column.key === '2022')!
  assert.deepEqual(bonds.series.map((item) => (item as { name: string }).name), ['October to December'])
  assert.deepEqual([doubt.values, doubt.total, doubt.missing, bonds.unsaid], [[null], undefined, 'Not confirmed', [2022]])
  assert.equal(readIncome(sent('QAFOW', 'income'), 'QAFOW'), null)
})

test('a year that cannot be measured leaves the note of the open one, and a year without a total is not said to be open', () => {
  const answer = sent('QAFLC', 'exposure')
  // The first currency has no rate this year; the others do.
  answer.effects[0].years.pop()
  assert.deepEqual(readMoves(answer, 'QAFLC').currency!.open, { year: 2026, to: '2026-12-18' })
  const paid = sent('QAFLC', 'income'), last = paid.years.at(-1)
  Object.assign(last, { total: null, quarters: [null, null, null, null] })
  const { yearly, until } = readIncome(paid, 'QAFLC')!
  assert.deepEqual([yearly!.open, yearly!.unsaid, until], [null, [2026], null])
  // The figures end before a payout that has not come: the day is the answer's.
  assert.equal(readIncome(sent('QAFIS', 'income'), 'QAFIS')!.until, '2026-12-16')
})

test('answers on moves and payouts that are not the contract’s are refused', () => {
  const broken = (end: string, read: (payload: unknown, symbol: string) => unknown, change: (answer: Json) => void) => { const answer = sent('QAFLC', end); change(answer); assert.throws(() => read(answer, 'QAFLC'), AnswerError) }
  broken('exposure', readMoves, (answer) => { answer.others[0].windows[0].worst = null })
  broken('exposure', readMoves, (answer) => { answer.instrument.id = 'QAX' })
  broken('exposure', readMoves, (answer) => { delete answer.effects[0].years[0].to })
  broken('income', readIncome, (answer) => { answer.years[0].quarters.pop() })
  broken('income', readIncome, (answer) => { delete answer.years[0].total })
  broken('income', readIncome, (answer) => { delete answer.until })
  broken('income', readIncome, (answer) => { answer.ranges[0].points = [] })
})

test('two kinds of shares of one company are told apart', () => {
  const answer = sent('QAFLC', 'members')
  answer.holdings.rows[1].name = answer.holdings.rows[2].name
  assert.deepEqual(readMembers(answer, 'QAFLC', TODAY)!.holdings.table.rows.slice(1, 4).map((row) => row.name), ['Qa Company 3 (QAC2)', 'Qa Company 3 (QAC3)', 'Qa Company 4'])
})

test('years far away stand together, and none is lost', () => {
  const answer = sent('QAFLB', 'members/history')
  answer.maturities.push({ year: 2099, weights: [0.01, 0.01, 0.01, 0.01] }, { year: 2120, weights: [null, null, null, 0.02] })
  const columns = readThrough(answer, 'QAFLB').ladder!.frames.at(-1)!.columns, later = columns.at(-1)!
  assert.equal(later.label, 'Later')
  close(later.values[0]!, 3, 1e-9, 'later')
  assert.ok(columns.length <= 32)
  // The first of the years that stand together is one of them, and is the one named.
  const edge = sent('QAFLB', 'members/history'), start = edge.maturities[0].year
  edge.maturities.push({ year: start + 29, weights: [null, null, null, 0.04] }, { year: start + 30, weights: [null, null, null, 0.07] }, { year: start + 31, weights: [null, null, null, 0.01] })
  const at = readThrough(edge, 'QAFLB').ladder!.frames.at(-1)!.columns
  assert.deepEqual(at.slice(-2).map((column) => column.label), [String(start + 29), 'Later'])
  assert.equal(at.at(-1)!.name, `${start + 30} or later`)
  close(at.at(-2)!.values[0]!, 4, 1e-9, 'last of its own')
  close(at.at(-1)!.values[0]!, 8, 1e-9, 'first of the later ones')
})

test('what it held through time ends at what it holds, and says who came and left', () => {
  const answer = sent('QAFLC', 'members/history'), { past, ladder, concentration } = readThrough(answer, 'QAFLC')
  assert.equal(ladder, undefined)
  assert.deepEqual(past!.map((grouping) => grouping.key), ['holding', 'sector', 'country'])
  const [first, , , last] = past![0].frames
  assert.equal(last.rows[0].value, answer.members[0].weights[3] * 100)
  assert.equal(first.rows.find((row) => row.name === 'Qa Former Company')!.mark, 'gone')
  assert.equal(past![0].frames[1].rows.find((row) => row.name === 'Qa Company 3')!.mark, 'entered')
  assert.equal(concentration!.lead.share, answer.dates.at(-1).largest10 * 100)
  assert.equal(concentration!.series.find((line) => line.key === 'largest10')!.points.at(-1)!.value, concentration!.lead.share)
  assert.equal(concentration!.actsLike, Math.round(answer.dates.at(-1).likeEqual))
  // One list: its day is said, and there is no line to draw.
  const one = structuredClone(answer)
  one.dates = one.dates.slice(-1)
  for (const item of [...one.members, ...one.sectors, ...one.countries]) item.weights = item.weights.slice(-1)
  const single = readThrough(one, 'QAFLC')
  assert.deepEqual([single.only, single.concentration!.series], ['2026-09-30', []])
  answer.dates.at(-1).likeEqual = null
  assert.equal(readThrough(answer, 'QAFLC').concentration!.actsLike, null)
})

test('contracts are said when they matter or cannot be measured, and an old list is said to be old', () => {
  const noted = (derivatives: Json, today = TODAY) => readMembers({ ...sent('QAFLC', 'members'), derivatives: { amountCount: 0, rows: [], ...derivatives } }, 'QAFLC', today)!.holdings.list
  assert.deepEqual(readMembers(sent('QAFLC', 'members'), 'QAFLC', TODAY)!.holdings.list.contracts, { count: 2, share: null })
  assert.equal(noted({ count: 3, amountShare: 0.4, amountCount: 3 }).contracts!.share, 40)
  assert.equal(noted({ count: 3, amountShare: 0.049, amountCount: 3 }).contracts, null)
  assert.equal(noted({ count: 0, amountShare: null }).contracts, null)
  assert.equal(noted({ count: 0, amountShare: null }).old, false)
  assert.equal(noted({ count: 0, amountShare: null }, '2027-04-18').old, false)
  assert.equal(noted({ count: 0, amountShare: null }, '2027-04-19').old, true)
})

test('what a fund owes takes no area, and its total is said', () => {
  const answer = sent('QAFOW', 'members'), { map, holdings } = readMembers(answer, 'QAFOW', TODAY)!
  assert.deepEqual(map.groups.map((group) => [group.name, Math.round(group.weight), group.members.map((member) => member.name)]), [['US', 90, ['Qa Alpha']], ['Japan', 40, ['Qa Beta']], ['Cash funds', 5, ['Qa Treasury']]])
  close(map.owed!, 75, 1e-9, 'owed')
  // Drawn less owed is the fund.
  close(sum(map.groups.map((group) => group.weight)) - map.owed!, answer.holdings.weight * 100, 1e-9, 'whole')
  // The table keeps every holding, the ones below zero too.
  assert.equal(holdings.table.rows.at(-1)!.weight, -45)
  const owing = (owed: Json | undefined) => { const one = sent('QAFOW', 'members'); if (owed) one.holdings.owed = owed; else delete one.holdings.owed; return readMembers(one, 'QAFOW', TODAY)!.map.owed }
  // Too little to say, or not known.
  assert.deepEqual([owing({ count: 1, weight: -0.0009 }), owing({ count: 1, weight: -0.001 }), owing(undefined)], [null, 0.1, null])
  // One too small for a tile is among the others, whatever stands below zero beside it.
  const small = sent('QAFOW', 'members')
  small.holdings.rows.splice(3, 0, { key: 'qa-owing-small', name: 'Qa Small', country: 'JP', kind: 'Shares', weight: 0.002 })
  Object.assign(small.holdings, { count: 6, weight: small.holdings.weight + 0.002 })
  delete small.holdings.issuers
  Object.assign(small.holdings.groups.find((group: Json) => group.country === 'JP'), { count: 3, weight: -0.048 })
  const japan = readMembers(small, 'QAFOW', TODAY)!.map.groups.find((group) => group.name === 'Japan')!
  close(japan.weight, 40.2, 1e-9, 'with the small one')
  assert.deepEqual([japan.members[1].kind, japan.members[1].count], ['rest', 1])
})

test('bonds of several issuers have a tile for each issuer, by kind, over the whole list', () => {
  const answer = sent('QAFIS', 'members'), { map, holdings, later } = readMembers(answer, 'QAFIS', TODAY)!, of = (name: string) => map.groups.find((group) => group.name === name)!
  assert.deepEqual([map.ariaLabel, map.itemName, later, holdings.itemName], ['Issuers by kind of bond', 'Issuer', false, 'Bond'])
  assert.deepEqual(map.groups.map((group) => group.name), ['Bonds', 'Mortgage bonds', 'Cash funds', 'Asset-backed bonds'])
  close(sum(map.groups.map((group) => group.weight)), answer.holdings.weight * 100, 1e-6, 'whole')
  // An issuer is there once in each kind it sold, at the weight of that kind.
  assert.deepEqual([of('Bonds').members[0].name, of('Mortgage bonds').members[0].name], ['Qa Treasury', 'Qa Homes'])
  close(of('Bonds').members[0].weight, 40, 1e-6, 'treasury')
  close(of('Mortgage bonds').members[0].weight, 10, 1e-6, 'homes')
  // Two issuers with one name are two tiles.
  const twins = of('Bonds').members.filter((member) => member.name === 'Qa Twin')
  assert.equal(new Set(twins.map((member) => member.key)).size, 2)
  // What has no tile is counted in holdings, which is known of each kind, and in issuers for the whole map.
  const rest = of('Bonds').members.at(-1)!, bonds = answer.holdings.groups.find((group: Json) => group.kind === 'Bond')
  assert.deepEqual([rest.kind, rest.of, rest.count], ['rest', 'other bonds', bonds.count - 6 * (of('Bonds').members.length - 1)])
  assert.deepEqual([of('Asset-backed bonds').members[0].count, of('Asset-backed bonds').members[0].of], [1, 'other asset-backed bond'])
  assert.equal(new Set(map.groups.flatMap((group) => group.members.filter((member) => member.kind !== 'rest')).map((member) => member.key.split(':')[1])).size + map.smaller, 62)

  // Issuers not added up yet: the same fund from its rows, and a later answer has them.
  const early = sent('QAFIS', 'members')
  early.pending = ['issuers']
  delete early.holdings.issuers
  const first = readMembers(early, 'QAFIS', TODAY)!
  assert.deepEqual([first.later, first.map.itemName, first.map.smaller], [true, 'Bond', 0])
  // One issuer with nearly all of the bonds keeps a tile for each bond; shares keep one for each company.
  assert.deepEqual([readMembers(sent('QAFLB', 'members'), 'QAFLB', TODAY)!.map.itemName, readMembers(sent('QAFLC', 'members'), 'QAFLC', TODAY)!.map.itemName], ['Bond', 'Holding'])
  const shares = sent('QAFLC', 'members')
  shares.pending = ['issuers']
  assert.equal(readMembers(shares, 'QAFLC', TODAY)!.later, false)
})

test('the years are titled by what falls due', () => {
  const titled = (kindOf: (index: number) => string) => { const answer = sent('QAFLB', 'members/history'); answer.members.forEach((row: Json, index: number) => { if (row.maturity) row.kind = kindOf(index) }); return readThrough(answer, 'QAFLB').ladder!.title }
  assert.deepEqual([titled(() => 'Mortgage bond'), titled(() => 'Loan'), titled((index) => (index % 2 ? 'Loan' : 'Bond'))], ['Bond maturities', 'Loan maturities', 'Maturities'])
})

test('only funds that share enough are near, and none is an answer too', () => {
  const near = readOverlap(sent('QAFLC', 'overlap'), 'QAFLC')!
  assert.deepEqual(near.data!.peers.map((peer) => [peer.code, peer.shared]), [['QAFXA', 62], ['QAFXB', 18]])
  assert.equal(near.data!.pairs['QAFLC>QAFXA'], 62)
  assert.equal(near.data!.pairs['QAFXA>QAFLC'], 62)
  assert.equal(near.data!.pairs['QAFLC>QAFXC'], undefined)
  // The day of a list far from this one's.
  assert.deepEqual(near.data!.peers.map((peer) => peer.listed), [undefined, '2026-06-30'])
  assert.deepEqual(readOverlap(sent('QAFLB', 'overlap'), 'QAFLB'), { data: null, compared: 60, floor: CLOSE_FROM })
  assert.equal(readOverlap({ ...sent('QAFLB', 'overlap'), compared: null, peers: [], pairs: [] }, 'QAFLB'), null)
})

test('the wheel holds funds, the ones that share their holdings apart from the others', () => {
  const { connections, held } = readRelated(sent('QAFLC', 'related'), 'QAFLC', false, TODAY)
  assert.ok(connections.length <= AROUND)
  assert.ok(held >= connections.length && connections.every((item) => item.link))
  const loose = sent('QAFLC', 'related')
  // A weak link is no reason to leave a fund out: its range and its luck say how weak.
  for (const peer of loose.peers) Object.assign(peer.link, { value: 0.02, low: -0.3, high: 0.34, luck: 99.9 })
  assert.equal(readRelated(loose, 'QAFLC', false, TODAY).connections.length, connections.length)
  assert.deepEqual([...new Set(connections.map((item) => item.kind))], ['fund'])
  assert.deepEqual(connections.filter((item) => item.group === 'Shared holdings').map((item) => item.short), ['QAFXA', 'QAFXB'])
  assert.equal(connections.find((item) => item.short === 'QAFXA')!.basis, '62% in the same holdings')
  assert.equal(connections.find((item) => item.short === 'QAFXC')!.basis, 'less than 5% in the same holdings')
  assert.ok(connections.some((item) => item.basis === 'holdings not compared'))
  assert.equal(connections[0].change!.basis, 'with payouts')
  assert.equal(readRelated(sent('QAFLC', 'related', 'currency=EUR'), 'QAFLC', true, TODAY).connections[0].change!.basis, 'with payouts, in euros')
})

test('what a fund costs and its size, beside those of the others', () => {
  const cost = (id: string, change: (answer: Json) => void = () => undefined, search = '') => { const answer = sent(id, 'related', search); change(answer); return readRelated(answer, id, false, TODAY).cost }
  const large = cost('QAFLC')!, of = (key: string) => large.others.find((item) => item.key === key)
  assert.deepEqual(large.measures.map((measure) => measure.label), ['Yearly cost', 'Size'])
  close(large.own.values[0]!, 0.09, 1e-9, 'cost')
  assert.deepEqual([large.own.values[1], large.own.waived, large.own.sized], [4.1e10, true, { date: '2026-09-30', source: 'filings' }])
  assert.deepEqual(large.alike, ['QAFXB', 'QAFXA', 'QAFXC'])
  // Every one with a figure, those too that are not among the closest; nothing of it is read from `peers`.
  assert.ok(of('QAFZZ') && !sent('QAFLC', 'related').peers.some((peer: Json) => peer.instrument.id === 'QAFZZ'))
  assert.equal(large.others.length, sent('QAFLC', 'related').compared.length)
  assert.deepEqual([large.name, cost('QAFIS')!.name, cost('QAFLC', (answer) => { delete answer.netAssets })!.name], ['Cost and size', 'Size', 'Yearly cost'])
  // One with neither figure is not offered; one with one of them says the other is not known.
  assert.equal(of('QAFXD'), undefined)
  assert.deepEqual(of('QAFXC')!.values, [null, 26666666666.67])
  assert.deepEqual(large.others.map((item) => item.key), large.others.map((item) => item.key).sort())
  // Its cost through the years holds to today.
  assert.deepEqual([large.history!.draw, large.history!.points.map((point) => point.date)], ['steps', ['2012-05-11', '2016-05-12', '2021-05-14', TODAY]])
  assert.equal(large.history!.points.at(-1)!.value, large.history!.points.at(-2)!.value)
  assert.equal(cost('QAFLB')!.history, null)
  // A cost of zero is a cost.
  assert.equal(cost('QAFLC', (answer) => { answer.cost.value = 0 })!.own.values[0], 0)
  // The reader's currency changes the size alone.
  const euros = cost('QAFLC', undefined, 'currency=EUR')!
  assert.deepEqual([euros.own.values[0], euros.own.values[1], euros.measures[1].unit], [large.own.values[0], 3.69e10, { kind: 'money-compact', currency: 'EUR' }])
  // An amount in another currency, or in none, has no place on the scale.
  const mixed = cost('QAFLC', (answer) => { answer.compared.find((peer: Json) => peer.instrument.id === 'QAFXA').netAssets.currency = 'JPY'; Object.assign(answer.compared.find((peer: Json) => peer.instrument.id === 'QAFXB').netAssets, { value: null, missing: 'no_rate' }) })!
  assert.deepEqual(['QAFXA', 'QAFXB'].map((key) => { const { values, sized } = mixed.others.find((item) => item.key === key)!; return [values[1], sized] }), [[null, null], [null, null]])
  assert.deepEqual(cost('QAFLC', (answer) => { Object.assign(answer.netAssets, { value: null, missing: 'no_rate' }) })!.measures.map((measure) => measure.key), ['cost'])
  assert.deepEqual(cost('QAFIS')!.measures.map((measure) => measure.key), ['size'])
  assert.equal(cost('QAFLC', (answer) => { for (const peer of answer.peers) Object.assign(peer, answer.compared.find((one: Json) => one.instrument.id === peer.instrument.id)); delete answer.compared }), null)
  // Neither figure; and a backend that does not send them yet, whose related funds are there as before.
  assert.deepEqual([cost('QAFIP'), cost('QAFOW')], [null, null])
  assert.ok(readRelated(sent('QAFOW', 'related'), 'QAFOW', false, TODAY).connections.length > 0)
  for (const spoil of [(answer: Json) => { answer.cost.value = '0.09%' }, (answer: Json) => { delete answer.compared.find((peer: Json) => peer.cost).cost.afterWaivers }, (answer: Json) => { answer.netAssets.date = null }]) assert.throws(() => cost('QAFLC', spoil), AnswerError)
})

test('days without prices break the line of a fund and each of its readings, as on the page of a market', () => {
  const answer = sent('QAFLC', 'study'), dates = answer.series[0].points.map(({ date }: Json) => date), hole = { from: dates[500], to: dates[520] }
  answer.series[0].points = answer.series[0].points.filter((_: Json, index: number) => index <= 500 || index >= 520)
  answer.series[0].holes = [hole]
  answer.measures[0].holes = [hole]
  answer.measures[1].holes = []
  const { series, gaps, measures } = readStudy(answer, 'QAFLC', false).study!, runs = runsOf(timed(series[0].points, -Infinity), gaps!)
  assert.deepEqual([runs.length, runs[0].at(-1)!.date, runs[1][0].date, gaps![0].reason], [2, hole.from, hole.to, 'No prices'])
  assert.deepEqual(measures.map((measure) => measure.gaps?.length), [1, 0, undefined, undefined, undefined])
  assert.deepEqual(measures[0].gaps, gaps)
  assert.throws(() => readStudy({ ...answer, series: [{ ...answer.series[0], holes: [{ from: hole.to, to: hole.from }] }] }, 'QAFLC', false), AnswerError)
})

test('the first chapter: the line, its changes and its readings as they came', () => {
  const answer = sent('QAFLC', 'study'), { study, band, context } = readStudy(answer, 'QAFLC', false)
  assert.equal(band.value!.value, answer.value.value)
  assert.equal(band.change!.value, answer.change.value)
  assert.equal(context, 'with payouts')
  // Each change says its own period.
  assert.deepEqual(study!.ranges.map((range) => range.changes[0].period), ['in 1 week', 'in 1 month', 'in 6 months', 'in 1 year', 'in 5 years', 'in 10 years', `since ${answer.ranges.at(-1).from.slice(0, 4)}`])
  assert.equal(band.change!.period, 'in 1 day')
  assert.deepEqual(study!.ranges.map((range) => [range.key, range.changes[0].value]), answer.ranges.map((range: Json) => [range.key, range.changes[0].value]))
  assert.deepEqual(study!.measures.map((measure) => [measure.label, measure.points.at(-1)!.value]), answer.measures.map((measure: Json, index: number) => [['Below high', 'Usual day', 'Past year', 'Size', 'Largest 10'][index], measure.points.at(-1).value]))
  // A size over several share classes says so.
  assert.equal(study!.measures.find((measure) => measure.key === 'net_assets')!.name, `Size of the fund, all share classes, ${formatInstrumentDate(study!.measures.find((measure) => measure.key === 'net_assets')!.points.at(-1)!.date)}`)
  assert.equal(study!.usualLabel, 'Usual range, 11 years')
  // A reading that could not be worked out is not in the answer, nor on the page.
  assert.deepEqual(readStudy({ ...answer, measures: answer.measures.slice(2, 3) }, 'QAFLC', false).study!.measures.map((measure) => measure.key), ['year_return'])
  assert.equal(readStudy({ ...answer, measures: [] }, 'QAFLC', false).study!.measures.length, 0)
  assert.ok(!('gaps' in study!) && study!.measures.every((measure) => !('gaps' in measure)))
  assert.equal(readStudy({ ...answer, series: [], ranges: [], measures: [], unit: null }, 'QAFLC', false).study, null)
  assert.equal(readStudy({ ...answer, value: null, change: null }, 'QAFLC', false).band.value, null)
})

test('an answer that is not what the contract says is refused whole', () => {
  const broken = (id: string, end: string, spoil: (answer: Json) => void) => { const answer = sent(id, end); spoil(answer); return answer }
  const members = (spoil: (answer: Json) => void) => () => readMembers(broken('QAFLC', 'members', spoil), 'QAFLC', TODAY)
  for (const read of [
    members((answer) => { answer.instrument.id = 'QAFLB' }), members((answer) => { answer.holdings.rows[4].weight = '0.01' }), members((answer) => { answer.holdings.rows.pop() }), members((answer) => { answer.holdings.count += 1 }),
    members((answer) => { answer.holdings.groups.pop() }), members((answer) => { delete answer.derivatives.amountShare }), members((answer) => { answer.holdings.issuers.others.count += 1 }), members((answer) => { answer.holdings.issuers.rows[0].weight += 0.01 }), members((answer) => { answer.holdings.owed.weight = 0.1 }), members((answer) => { answer.list = null }), members((answer) => { answer.list.date = '30/09/2026' }), members((answer) => { answer.page = 1 }),
    () => readThrough(broken('QAFLC', 'members/history', (answer) => { answer.members[0].weights.pop() }), 'QAFLC'), () => readThrough(broken('QAFLC', 'members/history', (answer) => { answer.dates = [] }), 'QAFLC'),
    () => readOverlap(broken('QAFLC', 'overlap', (answer) => { answer.pairs[0].shared = null }), 'QAFLC'), () => readRelated(broken('QAFLC', 'related', (answer) => { answer.peers[0].basis.code = 'another' }), 'QAFLC', false, TODAY),
    () => readStudy(broken('QAFLC', 'study', (answer) => { answer.measures[0].key = 'another' }), 'QAFLC', false), () => readStudy(broken('QAFLC', 'study', (answer) => { answer.series[0].points.reverse() }), 'QAFLC', false),
    () => readStudy(broken('QAFLC', 'study', (answer) => { answer.ranges[0].changes[0].unit = 'points' }), 'QAFLC', false), () => readRows(sent('QAFLC', 'members'), 'QAFLC', 1),
  ]) assert.throws(read, AnswerError, String(read))
  // No list is an answer: the ticker then has no fund page.
  assert.equal(readMembers(sent('QAFNL', 'members'), 'QAFNL', TODAY), null)
})

test('the rows still to come are counted by what the filters keep', () => {
  const { table } = readMembers(sent('QAFLC', 'members'), 'QAFLC', TODAY)!.holdings, by = table.columns.map((column) => column.key)
  const others = othersOf(table.groups, table.rows, by)
  assert.equal(sum(others.map((group) => group.count)) + table.rows.length, table.count)
  close(sum([...others, ...table.rows].map((item) => item.weight)), 99.6, 1e-6, 'weight')
  const energy = (items: readonly { cells: Json }[]) => items.filter((item) => item.cells.sector === 'Energy')
  assert.equal(sum(energy(others).map((group) => (group as unknown as { count: number }).count)) + energy(table.rows).length, 246)
  assert.ok(others.some((group) => group.cells.sector === NOT_KNOWN))
  // With every row here nothing is left over.
  const every = [...readRows(sent('QAFLC', 'members'), 'QAFLC', 0).rows, ...readRows(sent('QAFLC', 'members', 'page=1'), 'QAFLC', 1).rows]
  assert.equal(every.length, table.count)
  assert.deepEqual(othersOf(table.groups, every, by), [])
})

test('no words of the answer’s codes reach the page', () => {
  const said: string[] = [], walk = (value: unknown): void => {
    if (typeof value === 'string') said.push(value)
    else if (value && typeof value === 'object') for (const [key, inside] of Object.entries(value)) if (!['key', 'reference', 'series', 'url', 'href'].includes(key)) walk(inside)
  }
  for (const id of ['QAFLC', 'QAFLB']) walk([readMembers(sent(id, 'members'), id, TODAY), readThrough(sent(id, 'members/history'), id), readOverlap(sent(id, 'overlap'), id), readRelated(sent(id, 'related'), id, false, TODAY), readStudy(sent(id, 'study'), id, false)])
  assert.deepEqual(said.filter((word) => /_|undefined|null|NaN|N-PORT/.test(word)), [])
  const groups: readonly TreemapGroup[] = readMembers(sent('QAFLC', 'members'), 'QAFLC', TODAY)!.map.groups
  assert.ok(groups.length > 3)
})

/* ---------- Which tickers get the page, and what each failure becomes ---------- */

type Reply = Sent | Error
/** A backend that answers from `reply`, and what it was asked. */
async function withBackend(reply: (path: string, search: URLSearchParams) => Reply, run: (asked: string[]) => Promise<void>) {
  const keep = { fetch: globalThis.fetch, base: process.env.BACKEND_BASE_URL, key: process.env.CLERK_SECRET_KEY, open: process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY, error: console.error }, asked: string[] = []
  delete process.env.CLERK_SECRET_KEY
  delete process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY
  process.env.BACKEND_BASE_URL = 'https://backend.example.test'
  console.error = () => undefined
  globalThis.fetch = async (input) => {
    const url = new URL(String(input instanceof Request ? input.url : input))
    asked.push(url.pathname + url.search)
    const answer = reply(url.pathname, url.searchParams)
    if (answer instanceof Error) throw answer
    return Response.json(answer.body, { status: answer.status, headers: answer.headers })
  }
  forgetListedFunds()
  try { await run(asked) } finally {
    globalThis.fetch = keep.fetch
    console.error = keep.error
    for (const [name, value] of [['BACKEND_BASE_URL', keep.base], ['CLERK_SECRET_KEY', keep.key], ['NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY', keep.open]] as const) if (value === undefined) delete process.env[name]; else process.env[name] = value
    forgetListedFunds()
  }
}
const INDEX = '/v1/instruments/index'
const index = (): Sent => ({ status: 200, body: { items: [{ id: 'QAA', kind: 'company', name: 'Qa A' }, { id: 'currency:euro', kind: 'currency', name: 'Euro' }, ...instrumentFundRows()] } })
const whole = (path: string, search: URLSearchParams): Reply => (path === INDEX ? index() : path === '/v1/currencies' ? { status: 200, body: currenciesFixture() } : path.startsWith('/v1/tickers/') ? { status: 404, body: { detail: 'not_found' } } : instrumentFundFixture(path, search) ?? { status: 503, body: {} })
const down = (status: number, headers?: Record<string, string>): Sent => ({ status, body: { detail: 'no' }, headers })

test('every fund of the list has the page, also one whose holdings are not held; a company and an unknown ticker do not', () => withBackend(whole, async (asked) => {
  const found = await findFund('qaflc')
  assert.equal(found!.fund.name, 'Qa Large Companies ETF')
  assert.equal((await found!.band).value!.date, '2026-12-18')
  const without = await findFund('QAFNL')
  assert.equal(without!.fund.name, 'Qa Unlisted Holdings ETF')
  assert.ok((await without!.band).value, 'it has its price')
  // Its Exposure has what its source says of its holdings, or their places.
  assert.equal(await without!.has.exposure, true)
  await without!.has.income
  asked.length = 0
  // Neither asks for anything: the list is remembered.
  for (const ticker of ['QAA', 'QAZZ']) assert.equal(await findFund(ticker), null)
  assert.deepEqual(asked, [])
}))

/** Its tabs that only some funds have, once every answer has come. */
const tabsHad = async (ticker: string) => { const { has } = (await findFund(ticker))!; return { exposure: await has.exposure, income: await has.income } }

test('a fund shows the tabs it has something for, and asks once', () => withBackend((path, search) => {
  // Prices that nothing can be measured by.
  if (path === '/v1/instruments/QAFLB/exposure') return { status: 200, body: { ...sent('QAFLB', 'exposure'), others: [], effects: [] } }
  return whole(path, search)
}, async (asked) => {
  for (const [code, exposure, income] of [['QAFLC', true, true], ['QAFOW', true, false], ['QAFMI', true, false], ['QAFLB', false, true]] as const) assert.deepEqual(await tabsHad(code), { exposure, income }, code)
  // A list with more than one country is enough.
  assert.deepEqual(asked.filter((path) => path.includes('/exposure')), ['/v1/instruments/QAFLB/exposure?currency=USD'])
  asked.length = 0
  // What a fund never had is not asked again either, an hour long.
  const now = Date.now
  Date.now = () => now() + 59 * 60_000
  try { for (const code of ['QAFLC', 'QAFLB', 'QAFOW']) await tabsHad(code) } finally { Date.now = now }
  assert.deepEqual(asked.filter((path) => /exposure|income/.test(path)), [])
}))

test('a backend without the two new reads leaves out the tabs that have nothing else, and they come with it', async () => {
  let here = false
  await withBackend((path, search) => (!here && /\/(exposure|income)$/.test(path) ? down(404) : whole(path, search)), async (asked) => {
    // QAFLC's list alone draws the first block of Exposure.
    assert.deepEqual([await tabsHad('QAFLC'), await tabsHad('QAFLB')], [{ exposure: true, income: false }, { exposure: false, income: false }])
    // No error: what the tab would draw is nothing.
    assert.deepEqual(await fundIncome('QAFLC', 'EUR'), { state: 'ready', data: null })
    assert.deepEqual(await fundMoves('QAFLC', 'EUR', 'USD'), { state: 'ready', data: { missing: false, link: null, currency: null } })
    asked.length = 0
    assert.deepEqual(await tabsHad('QAFLB'), { exposure: false, income: false })
    assert.deepEqual(asked.filter((path) => /exposure|income/.test(path)), [], 'one fund’s answer is enough for all')
    here = true
    const now = Date.now
    Date.now = () => now() + 61_000
    try { assert.deepEqual([await tabsHad('QAFLC'), await tabsHad('QAFLB')], [{ exposure: true, income: true }, { exposure: true, income: true }]) } finally { Date.now = now }
  })
})

test('a page does not wait for what moves the fund, nor for what it paid', () => withBackend(whole, async () => {
  const quick = globalThis.fetch, held: (() => void)[] = []
  globalThis.fetch = (input, init) => (/\/(exposure|income)/.test(String(input)) ? new Promise<Response>((resolve, reject) => { held.push(() => { quick(input, init).then(resolve, reject) }) }) : quick(input, init))
  const soon = (ticker: string) => Promise.race([findFund(ticker), new Promise<never>((_, reject) => { setTimeout(() => reject(new Error('the page waited')), 1_500).unref() })])
  const found = await soon('QAFLC')
  // What its list draws needs no link, on a server that has only just started too.
  assert.ok((await found!.band).value && await Promise.race([found!.has.exposure, new Promise((resolve) => { setTimeout(resolve, 1_500, 'waited').unref() })]) === true && found!.has.income instanceof Promise)
  // One country and no sectors: only the links can say.
  const bonds = await soon('QAFLB')
  assert.ok(bonds!.has.exposure instanceof Promise)
  while (held.length < 3) await new Promise((resolve) => { setTimeout(resolve, 5) })
  assert.equal(held.length, 3)
  for (const send of held) send()
  assert.deepEqual([await found!.has.income, await bonds!.has.exposure], [true, true])
}))

test('a tab is there while nobody knows that it has nothing', async () => {
  for (const reply of [down(500), down(409), down(429, { 'retry-after': '60' })]) {
    await withBackend((path, search) => (/\/(exposure|income)$/.test(path) ? reply : whole(path, search)), async () => {
      assert.deepEqual(await tabsHad('QAFLB'), { exposure: true, income: true })
      const states = [(await fundMoves('QAFLB', null, 'USD')).state, (await fundIncome('QAFLB', null)).state]
      assert.deepEqual(states, reply.status === 409 ? ['refused', 'refused'] : reply.status === 429 ? ['limit', 'limit'] : ['failed', 'failed'])
    })
  }
})

test('moves and payouts follow the reader’s currency, and stay in the fund’s own without a rate', () => withBackend((path, search) => {
  if (!/\/(exposure|income)$/.test(path) || search.get('currency') !== 'GBP') return whole(path, search)
  const body = { ...sent('QAFLC', path.split('/').at(-1)!), missing: 'no_rate', others: [], effects: [], years: [], ranges: [] }
  return { status: 200, body }
}, async () => {
  for (const [asked, moves, paid] of [['EUR', 'with payouts, in euros', 'EUR'], ['JPY', 'with payouts, in US dollars', 'USD'], ['GBP', 'with payouts, in US dollars', 'USD']]) {
    const link = await fundMoves('QAFLC', asked, 'USD'), income = await fundIncome('QAFLC', asked)
    assert.ok(link.state === 'ready' && link.data.link!.basis === moves, asked)
    assert.ok(income.state === 'ready' && income.data!.currency === paid, asked)
  }
}))

test('a list that cannot be read makes no ticker a fund, and is not asked for again at once', () => withBackend((path) => (path === INDEX ? down(503) : whole(path, new URLSearchParams())), async (asked) => {
  assert.equal(await findFund('QAFLC'), null)
  assert.equal(await findFund('QAA'), null)
  assert.deepEqual(asked, [INDEX])
}))

test('a list that takes longer than a page waits is read to its end, and serves the next page', () => {
  const slow = globalThis.setTimeout, held: Promise<unknown>[] = []
  let send = () => {}
  return withBackend(whole, async (asked) => {
    const quick = globalThis.fetch
    globalThis.fetch = (input, init) => new Promise<Response>((resolve, reject) => {
      init?.signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')))
      send = () => { void quick(input, init).then(resolve, reject) }
    })
    const start = Date.now()
    assert.equal(await listedFund('QAFLC', { hold: (work) => { held.push(work) } }), null)
    assert.ok(Date.now() - start < 2_000, 'the page waited')
    assert.equal(held.length, 1)
    await new Promise((resolve) => slow(resolve, 300))
    send()
    await Promise.all(held)
    assert.equal((await listedFund('QAFLC'))!.symbol, 'QAFLC')
    assert.deepEqual(asked, [INDEX])
  })
})

test('one reader’s limit does not stop the next from reading the list', async () => {
  let refused = true
  await withBackend((path, search) => (path === INDEX && refused ? down(429, { 'retry-after': '60' }) : whole(path, search)), async () => {
    assert.equal(await listedFund('QAFLC'), null)
    refused = false
    assert.equal((await listedFund('QAFLC'))!.symbol, 'QAFLC')
  })
})

test('a list past its hour answers at once while the next one is read', () => withBackend(whole, async (asked) => {
  await listedFund('QAFLC')
  const now = Date.now, held: Promise<unknown>[] = []
  Date.now = () => now() + 61 * 60_000
  try {
    assert.equal((await listedFund('QAFLC', { hold: (work) => { held.push(work) } }))!.symbol, 'QAFLC')
    assert.equal(held.length, 1)
    await Promise.all(held)
    assert.deepEqual(asked, [INDEX, INDEX])
  } finally { Date.now = now }
}))

test('only funds are kept from the search list', () => {
  assert.deepEqual([...fundsOf(index().body).keys()], instrumentFundRows().map((row) => row.id))
  assert.throws(() => fundsOf({ detail: 'no' }))
})

test('a fund seen before keeps its page when its holdings do not come, and says so', async () => {
  let broken = false
  await withBackend((path, search) => (broken && path !== INDEX ? down(500) : whole(path, search)), async () => {
    assert.ok(await findFund('QAFLC'))
    broken = true
    assert.deepEqual(await (await findFund('QAFLC'))!.band, { value: null, change: null })
    assert.deepEqual(await fundMembers('QAFLC'), { state: 'failed' })
  })
})

test('issuers still being added up do not hold back the page or the map, and take its place when they come', async () => {
  let turns = 0, broken = false
  const half = (path: string, search: URLSearchParams): Reply => {
    if (path !== '/v1/instruments/QAFIS/members') return whole(path, search)
    turns += 1
    if (turns > 1) return broken ? down(500) : whole(path, search)
    const body = structuredClone((whole(path, search) as Sent).body) as Json
    body.pending = ['issuers']
    delete body.holdings.issuers
    return { status: 200, body }
  }
  for (broken of [false, true]) {
    turns = 0
    await withBackend(half, async () => {
      const start = Date.now(), came = await fundMap('QAFIS')
      assert.ok(came.state === 'ready' && came.data.map.itemName === 'Bond' && Date.now() - start < 1_000)
      assert.equal((await came.data.next!).itemName, broken ? 'Bond' : 'Issuer')
      assert.equal(turns, 2)
      const known = await fundMap('QAFLB')
      assert.ok(known.state === 'ready' && known.data.next === null)
    })
  }
})

test('a fund whose holdings do not come has its page at once, and one without a list has its list as soon as there is one', async () => {
  for (const reply of [down(500), down(503), down(429, { 'retry-after': '60' }), new Error('timeout')]) {
    await withBackend((path, search) => (path.endsWith('/members') ? reply : whole(path, search)), async () => {
      assert.equal((await findFund('QAFLC'))!.fund.symbol, 'QAFLC')
      assert.notEqual((await fundMembers('QAFLC')).state, 'ready')
    })
  }
  let lost = true
  const now = Date.now
  await withBackend((path, search) => (lost && path.endsWith('/members') ? down(404) : whole(path, search)), async (asked) => {
    try {
      assert.ok(await findFund('QAFLC'))
      assert.deepEqual(await fundMembers('QAFLC'), { state: 'ready', data: null })
      assert.equal((await tabsHad('QAFLC')).exposure, true)
      lost = false
      asked.length = 0
      Date.now = () => now() + 61_000
      const members = await fundMembers('QAFLC')
      assert.ok(members.state === 'ready' && members.data)
      assert.equal(asked.filter((path) => path.endsWith('/members')).length, 1)
    } finally { Date.now = now }
  })
})

test('each failure is one of the states the page knows', () => withBackend(whole, async () => {
  assert.deepEqual(await fundStudy('QAFNP', null), { state: 'refused' })
  assert.deepEqual(await fundRelated('QAFNP', null, 'USD'), { state: 'refused' })
  assert.equal((await fundMembers('QAFNP')).state, 'ready')
  const limited = await fundOverlap('QAFLM')
  assert.ok(limited.state === 'limit' && /4 minutes/.test(limited.wait) && !limited.signedIn, JSON.stringify(limited))
}))

test('an answer being prepared is asked for once more, after the time it names', async () => {
  let turns = 0
  await withBackend((path, search) => (path.endsWith('/overlap') && (turns += 1) === 1 ? down(503, { 'retry-after': '0' }) : whole(path, search)), async () => { assert.equal((await fundOverlap('QAFLC')).state, 'ready') })
  assert.equal(turns, 2)
  await withBackend((path) => (path.endsWith('/overlap') ? down(503, { 'retry-after': '600' }) : down(503)), async (asked) => {
    assert.notEqual((await fundOverlap('QAFLC')).state, 'ready')
    assert.equal(asked.length, 1)
  })
})

test('the reader’s currency reaches the prices, and one that is not offered leaves the fund’s own', () => withBackend(whole, async (asked) => {
  assert.equal(await moneyAsked('EUR', 'USD'), 'EUR')
  assert.equal(await moneyAsked('USD', 'USD'), null)
  const euros = await fundStudy('QAFLC', 'EUR')
  assert.ok(euros.state === 'ready' && euros.data.context === 'with payouts, in euros')
  const yen = await fundStudy('QAFLC', 'JPY')
  assert.ok(yen.state === 'ready' && yen.data.context === 'with payouts, in US dollars')
  assert.deepEqual(asked.filter((path) => path.includes('/study')), ['/v1/instruments/QAFLC/study?currency=EUR', '/v1/instruments/QAFLC/study?currency=JPY', '/v1/instruments/QAFLC/study'])
}))

test('what is still being worked out is asked for once more, and the band does not wait for it', async () => {
  let related = 0, study = 0
  const half = (path: string, search: URLSearchParams): Reply => {
    const answer = whole(path, search)
    if (!/\/(related|study)$/.test(path)) return answer
    const body = structuredClone((answer as Sent).body) as Json
    if (path.endsWith('/study')) { study += 1; if (study === 1) Object.assign(body, { pending: ['net_assets'], measures: body.measures.slice(0, 3) }) }
    else { related += 1; if (related === 1) { body.pending = ['shared_weight']; for (const peer of body.peers) peer.basis = null } }
    return { status: 200, body }
  }
  await withBackend(half, async () => {
    const start = Date.now(), found = await findFund('QAFLC')
    assert.ok((await found!.band).value && Date.now() - start < 1_000)
    study = 0
    const [prices, near] = await Promise.all([fundStudy('QAFLC', null), fundRelated('QAFLC', null, 'USD')])
    assert.ok(prices.state === 'ready' && prices.data.study!.measures.length === 5)
    assert.ok(near.state === 'ready' && near.data.connections.some((item) => item.group === 'Shared holdings'))
    assert.deepEqual([study, related], [2, 2])
  })
  // Still not there: what came is drawn.
  await withBackend((path, search) => { const answer = whole(path, search); return path.endsWith('/study') ? { status: 200, body: { ...(answer as Sent).body as Json, pending: ['net_assets'] } } : answer }, async (asked) => {
    assert.equal((await fundStudy('QAFLC', null)).state, 'ready')
    assert.equal(asked.filter((path) => path.includes('/study')).length, 2)
  })
})

test('a currency without a rate leaves the related funds in the fund’s own, as the prices', () => withBackend((path, search) => {
  const answer = whole(path, search)
  if (!path.endsWith('/related') || search.get('currency') !== 'EUR') return answer
  const body = structuredClone((answer as Sent).body) as { own: object; peers: object[] }
  for (const year of [body.own, ...body.peers]) Object.assign(year, { missing: 'no_rate', change: null, line: null, link: null })
  return { status: 200, body }
}, async (asked) => {
  const related = await fundRelated('QAFLC', 'EUR', 'USD')
  assert.ok(related.state === 'ready' && related.data.connections.length > 0 && related.data.connections[0].change?.basis === 'with payouts, in US dollars')
  assert.deepEqual(asked.filter((path) => path.includes('/related')), ['/v1/instruments/QAFLC/related?currency=EUR', '/v1/instruments/QAFLC/related?currency=USD'])
}))

test('a currency the backend refuses leaves both blocks in the fund’s own, and both name it', () => withBackend(whole, async () => {
  const [study, related] = await Promise.all([fundStudy('QAFOW', 'EUR'), fundRelated('QAFOW', 'EUR', 'USD')])
  assert.ok(study.state === 'ready' && study.data.context === 'with payouts, in US dollars')
  assert.ok(study.state === 'ready' && study.data.study!.unit.kind === 'money' && study.data.study!.unit.currency === 'USD')
  assert.ok(related.state === 'ready' && related.data.connections.length > 0 && related.data.connections.every((item) => item.change?.basis === 'with payouts, in US dollars'))
}))

test('the site’s own route sends one page of rows, and errors as they came', () => withBackend(whole, async (asked) => {
  const get = (id: string, search: string) => GET(new Request(`https://site.example.test/api/instruments/${id}/members?${search}`), { params: Promise.resolve({ id }) })
  const answer = await get('qaflc', 'date=2026-09-30&page=1'), rows = await answer.json()
  assert.equal(answer.headers.get('cache-control'), 'private, no-store')
  assert.deepEqual([rows.reference, rows.page, rows.rows.length], ['qa-QAFLC-2026-09-30', 1, 230])
  assert.deepEqual(asked, ['/v1/instruments/QAFLC/members?date=2026-09-30&page=1'])
  for (const search of ['', 'date=2026-09-30', 'date=x&page=0', 'date=2026-09-30&page=-1', 'date=2026-09-30&page=999']) assert.equal((await get('QAFLC', search)).status, 400, search)
  assert.equal((await get('QA%2F..', 'date=2026-09-30&page=0')).status, 400)
  assert.equal(asked.length, 1)
  assert.equal((await get('QAFLC', 'date=2026-09-30&page=7')).status, 404)
  await assert.rejects(fundRows('QAFLC', '2026-09-30', 7))
  await get('QAFLM', 'date=2026-09-30&page=0')
  const limited = await get('QAFLM', 'date=2026-09-30&page=0')
  assert.deepEqual([limited.status, limited.headers.get('retry-after'), await limited.json()], [429, '240', { error: 'limit_reached', signedIn: false }])
}))

/* ---------- An index, seen through a fund ---------- */

const seen = (slug: string, end: string, search = ''): Json => structuredClone(instrumentIndexFundsFixture(`/v1/instruments/index:${slug}/${end}`, new URLSearchParams(search))!.body)
const listsOf = (slug: string, date: string) => [0, 1].map((page) => seen(slug, 'members', `date=${date}&page=${page}`))

test('an index has the list of the fund that follows it, under the fund’s name and its day', () => {
  const answer = seen('qa-followed', 'members'), { map, holdings } = readMembers(answer, 'index:qa-followed', TODAY)!, { through } = holdings.list
  assert.deepEqual(through, { code: 'QAFLC', name: 'Qa Large Companies ETF', href: '/funds/QAFLC', published: '2026-11-24', others: { count: 2, share: answer.others.weight * 100 } })
  assert.deepEqual([holdings.list.date, holdings.list.old, holdings.itemName, holdings.table.symbol, holdings.table.count], ['2026-09-30', false, 'Share', 'index:qa-followed', 1230])
  assert.equal(map.ariaLabel, 'Shares held by QAFLC, by sector')
  // Two kinds of shares of one company are two lines, told apart by their tickers.
  assert.deepEqual(holdings.table.rows.flatMap(({ name }) => (/^Qa Company 1( |$)/.test(name) ? [name] : [])), ['Qa Company 1 (QAC1)', 'Qa Company 1 (QAC1B)'])
  // Any contract is something else than a share, however small.
  answer.derivatives = { ...answer.derivatives, count: 1, amountShare: 0.0001 }
  assert.deepEqual(readMembers(answer, 'index:qa-followed', TODAY)!.holdings.list.contracts, { count: 1, share: 0.01 })
  const { past, concentration, list } = readHistory(seen('qa-followed', 'members/history'), 'index:qa-followed', TODAY)!
  assert.deepEqual([list!.through!.code, list!.date, past![0].label, concentration!.lead.words], ['QAFLC', '2026-09-30', 'Share', 'of QAFLC in its 10 largest shares'])
  // Its age is the backend's to say, not the site's.
  const old = readMembers(seen('qa-followed-old', 'members'), 'index:qa-followed-old', TODAY)!.holdings.list
  assert.deepEqual([old.old, old.through!.name, old.through!.href], [true, null, null])
})

test('an index without a list, or whose figures do not say whose they are, has none', () => {
  for (const slug of ['qa-followed-none', 'qa-followed-ended', 'qa-followed-unsaid']) {
    assert.equal(readMembers(seen(slug, 'members'), `index:${slug}`, TODAY), null, slug)
    assert.equal(readHistory(seen(slug, 'members/history'), `index:${slug}`, TODAY), null, slug)
    assert.equal(readChanges([seen(slug, 'members')], [], `index:${slug}`, TODAY), null, slug)
    assert.throws(() => readRows(seen(slug, 'members'), `index:${slug}`, 0), AnswerError)
  }
  // What the words of the page would not be true of is refused.
  for (const wrong of [{ official: true }, { relation: 'like' }, { every: 'day' }]) {
    const answer = seen('qa-followed', 'members')
    Object.assign(answer.through, wrong)
    assert.throws(() => readMembers(answer, 'index:qa-followed', TODAY), AnswerError)
  }
})

test('a filing that calls no line a share is said to say none, and never to hold none', () => {
  const id = 'index:qa-followed-bare', bare = readMembers(seen('qa-followed-bare', 'members'), id, TODAY)!, past = readHistory(seen('qa-followed-bare', 'members/history'), id, TODAY)!
  assert.deepEqual([bare.map.list.through!.unsaid, bare.holdings.list.through!.unsaid, past.list!.through!.unsaid, past.past, past.concentration], [true, true, true, undefined, null])
  assert.equal(readChanges([seen('qa-followed-bare', 'members')], [], id, TODAY)!.unsaid, '2026-09-30')
  // Shares beside the word are a broken answer.
  assert.throws(() => readMembers({ ...seen('qa-followed', 'members'), noShares: true }, 'index:qa-followed', TODAY), AnswerError)
  // One such list among others is left out, and nothing is new or gone beside it.
  const gap = 'index:qa-followed-gap', whole = readHistory(seen('qa-followed', 'members/history'), 'index:qa-followed', TODAY)!, some = readHistory(seen('qa-followed-gap', 'members/history'), gap, TODAY)!
  assert.deepEqual(some.unsaid, ['2026-06-30'])
  assert.deepEqual(some.past![0].frames.map(({ date }) => date), ['2025-12-31', '2026-03-31', '2026-09-30'])
  assert.deepEqual(some.past![0].frames[0].rows, whole.past![0].frames[0].rows)
  assert.equal(some.concentration!.series[0].points.length, 3)
  // Without the newest the older ones stay: none is called the latest, so nothing is said to be missing from it.
  const turn = readHistory(seen('qa-followed-turn', 'members/history'), 'index:qa-followed-turn', TODAY)!
  assert.deepEqual([turn.list!.date, turn.list!.through!.unsaid, turn.list!.old, turn.unsaid], ['2026-06-30', undefined, false, ['2026-09-30']])
  assert.deepEqual(turn.past![0].frames.map(({ date }) => date), ['2025-12-31', '2026-03-31', '2026-06-30'])
  assert.ok(turn.past![0].frames.every(({ rows }) => rows.length > 0 && rows.every(({ mark }) => mark !== 'gone')))
  // Its age is its own, and not that of the newest.
  assert.equal(readHistory(seen('qa-followed-turn', 'members/history'), 'index:qa-followed-turn', '2027-07-15')!.list!.old, true)
  const changes = readChanges(listsOf('qa-followed-gap', '2026-09-30'), [seen('qa-followed-gap', 'members', 'date=2026-06-30&page=0')], gap, TODAY)!
  assert.deepEqual([changes.unsaid, changes.entered, changes.gone], ['2026-06-30', [], []])
})

test('what is in one list and not in the next is told from both, whole', () => {
  const id = 'index:qa-followed', now = listsOf('qa-followed', '2026-09-30'), before = listsOf('qa-followed', '2026-06-30'), changes = readChanges(now, before, id, TODAY)!
  assert.deepEqual([changes.from, changes.list.date], ['2026-06-30', '2026-09-30'])
  // The last one stands on the second page.
  assert.deepEqual(changes.entered.map(({ name }) => name), ['Qa Company 9', 'Qa Company 20', 'Qa Company 1230'])
  assert.deepEqual(changes.gone.map(({ name, href, weight }) => [name, href, weight]), [['Qa Left Company', '/stocks/QALFT', 0.31], ['Qa Merged Company', undefined, 0.02]])
  assert.deepEqual(readChanges(now, [], id, TODAY), { ...changes, from: null, entered: [], gone: [] })
  // A list that is not whole, two that are mixed, or an older one without a share would call shares new or gone that are not.
  const mixed = structuredClone(now); mixed[1].list.reference = 'another'
  const bare = seen('qa-followed-bare', 'members'); bare.instrument.id = id; bare.list.date = '2026-06-30'; delete bare.noShares
  for (const [one, two] of [[now.slice(0, 1), before], [now, before.slice(0, 1)], [mixed, before], [now, [bare]], [before, now]]) assert.throws(() => readChanges(one, two, id, TODAY), AnswerError)
})

test('an index asks for its lists once each, and has none where the backend does not know the question', async () => {
  const of = (path: string, search: URLSearchParams): Reply => (instrumentIndexFundsFixture(path, search) as Reply | null) ?? down(404), at = '/v1/instruments/index:qa-followed/members'
  await withBackend(of, async (asked) => {
    const came = await fundChanges('index:qa-followed')
    assert.ok(came.state === 'ready' && came.data!.entered.length === 3)
    assert.deepEqual(asked.map((path) => decodeURIComponent(path)).sort(), [at, `${at}?date=2026-06-30&page=0`, `${at}?date=2026-06-30&page=1`, `${at}?date=2026-09-30&page=1`])
    const once = await fundChanges('index:qa-followed-once')
    assert.ok(once.state === 'ready' && once.data!.from === null)
    const answer = await GET(new Request('https://site.example.test/api/instruments/x/members?date=2026-09-30&page=1'), { params: Promise.resolve({ id: 'index:qa-followed' }) })
    assert.equal((await answer.json()).rows.length, 230)
    for (const id of ['INDEX:QA-FOLLOWED', 'index:', 'index:../x', 'country:qa-followed']) assert.equal((await GET(new Request('https://site.example.test/api/instruments/x/members?date=2026-09-30&page=1'), { params: Promise.resolve({ id }) })).status, 400, id)
  })
  for (const status of [404, 422]) await withBackend(() => down(status), async () => {
    for (const read of [fundMembers, fundThrough, fundChanges]) assert.deepEqual(await read('index:qa-followed'), { state: 'ready', data: null })
  })
  await withBackend(() => down(500), async () => {
    for (const read of [fundMembers, fundThrough, fundChanges]) assert.deepEqual(await read('index:qa-followed'), { state: 'failed' })
  })
})

test('no page of a fund waits for its list of holdings', () => withBackend(whole, async () => {
  const quick = globalThis.fetch
  let send = () => {}
  const gate = new Promise<void>((resolve) => { send = resolve })
  globalThis.fetch = (input, init) => (/\/members/.test(String(input)) ? gate.then(() => quick(input, init)) : quick(input, init))
  const found = await Promise.race([findFund('QAFLC'), new Promise<never>((_, reject) => { setTimeout(() => reject(new Error('the page waited')), 1_500).unref() })])
  assert.ok((await found!.band).value)
  send()
  assert.equal(await found!.has.exposure, true)
}))
