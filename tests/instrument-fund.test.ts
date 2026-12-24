import assert from 'node:assert/strict'
import test from 'node:test'
import { returnOver, STOPS, US_PRICE } from '../lib/instruments/examples/companies'
import { FUND_PAYOUTS, QAWLD, QAWLD_EXPOSURE, QAWLD_HOLDINGS, QAWLD_HOLDINGS_IN, QAWLD_INCOME } from '../lib/instruments/examples/fund'
import { BOND_FUND_PRICE, QABND, QABND_HOLDINGS, QABND_HOLDINGS_IN } from '../lib/instruments/examples/fund-bond'
import { countriesView } from '../lib/instruments/examples/countries'
import { dollarYears, OWN_MARKETS } from '../lib/instruments/examples/country'
import { SP500, SP500_MEMBERS, SP500_MEMBERS_IN } from '../lib/instruments/examples/index-fund'
import { AROUND_QABND, AROUND_QAWLD } from '../lib/instruments/examples/related-funds'
import { EURO_PRICE } from '../lib/instruments/examples/prices'
import { FUND } from '../lib/instruments/examples/shell'
import { FUND_PRICE } from '../lib/instruments/examples/markets'
import { valueOn } from '../lib/instruments/examples/sums'
import type { FundOverview } from '../lib/instruments/fund'
import type { StudyView } from '../lib/instruments/study'
import type { SeriesPoint } from '../lib/instruments/view'
import { disagreements } from './instrument-agreement'

const sum = (values: readonly number[]) => values.reduce((all, value) => all + value, 0)
/** The last value of a reading in the first chapter. */
const reading = (view: StudyView, key: string) => view.measures.find((measure) => measure.key === key)!.points.at(-1)!.value
/** What a daily price did in the last year, in the reader's money. */
const yearOf = (points: readonly SeriesPoint[], currency: string) => {
  const [then, now] = ['2025-12-18', '2026-12-18'].map((date) => valueOn(points, date) / (currency === 'EUR' ? valueOn(EURO_PRICE, date) : 1))
  return (now / then - 1) * 100
}
const close = (actual: number, expected: number, room: number, words: string) => assert.ok(Math.abs(actual - expected) <= room, `${words}: ${actual}, not ${expected}`)

test('the band and related items of each page agree with their series', () => {
  const series = FUND.series.filter((line) => line.key === 'price')
  assert.deepEqual(disagreements({ identity: QAWLD.identity, series, connections: AROUND_QAWLD.USD.connections }), [])
  assert.deepEqual(disagreements({ identity: QABND.identity, series: [{ key: 'price', label: 'Price', points: BOND_FUND_PRICE }], connections: AROUND_QABND.USD.connections }), [])
  for (const connections of [AROUND_QAWLD.EUR.connections, AROUND_QABND.EUR.connections, SP500.connections.USD, SP500.connections.EUR]) assert.deepEqual(disagreements({ identity: SP500.identity, connections }), [])
})

test('every line ends at the change written above it', () => {
  for (const [name, study] of [['QAWLD', QAWLD.study], ['QABND', QABND.study], ['S&P 500', SP500.study]] as const) for (const [currency, view] of Object.entries(study)) for (const range of view.ranges) for (const line of range.series!) {
    const change = range.changes.find((item) => item.series === line.key)!.value
    const start = line.points[0].value, end = line.points.at(-1)!.value
    // The points are rounded to the unit drawn, the change is not.
    close((end / start - 1) * 100, change, 0.03, `${name} ${currency} ${range.key} ${line.key}`)
  }
})

test('the readings of the first chapter are the figures of the other tabs', () => {
  for (const currency of ['USD', 'EUR']) {
    const world = QAWLD.study[currency], bonds = QABND.study[currency], index = SP500.study[currency]
    assert.equal(reading(world, 'priced'), QAWLD_HOLDINGS_IN[currency].price.measures[0].series.points.at(-1)!.value)
    close(reading(world, 'ten'), QAWLD_HOLDINGS.concentration.lead.share, 0.06, 'the ten largest')
    assert.equal(reading(world, 'us'), QAWLD_HOLDINGS.past!.find((grouping) => grouping.key === 'country')!.frames.at(-1)!.rows.find((row) => row.key === 'us')!.latest)
    assert.equal(reading(bonds, 'yield'), QABND_HOLDINGS_IN[currency].price.measures[0].series.points.at(-1)!.value)
    assert.equal(reading(bonds, 'treasury'), QABND_HOLDINGS.concentration.lead.share)
    close(reading(index, 'ten'), SP500_MEMBERS.concentration.lead.share, 0.06, 'the ten largest members')
    // The gap is the one compared with other funds, and what the two lines say over the five years drawn.
    for (const [view, fund] of [[world, QAWLD], [bonds, QABND]] as const) {
      assert.equal(reading(view, 'gap'), fund.similar[currency].own.values.at(-1))
      const [own, other] = view.ranges.find((range) => range.key === '5Y')!.changes.map((change) => ((1 + change.value / 100) ** (1 / 5) - 1) * 100)
      if (currency === 'USD') close(own - other, reading(view, 'gap'), 0.02, fund.identity.code!)
    }
  }
})

test('a related fund did what its own page says', () => {
  for (const currency of ['USD', 'EUR']) {
    const did = (key: string) => AROUND_QAWLD[currency].connections.find((item) => item.key === key)!.change!.value
    close(did('QABND'), yearOf(BOND_FUND_PRICE, currency), 0.006, `QABND in ${currency}`)
    close(did('QA500'), yearOf(US_PRICE, currency), 0.006, `QA500 in ${currency}`)
    close(did('QAGOV'), AROUND_QABND[currency].connections.find((item) => item.key === 'QAGOV')!.change!.value, 0.006, `QAGOV in ${currency}`)
    for (const [key, sector] of [['QATEC', 'tech'], ['QAENR', 'energy']]) assert.equal(did(key), QAWLD.inside[currency].groups.find((group) => group.key === sector)!.change)
    // Another country's index did what the Countries page says of its market.
    const rows = countriesView(currency, OWN_MARKETS, dollarYears(currency)).rows
    for (const item of SP500.connections[currency]) close(item.change!.value, rows.find((row) => row.key === item.key)!.values.year!, 0.051, `${item.name} in ${currency}`)
  }
})

test('what moved a fund adds up to what it returned in the reader’s currency', () => {
  const check = (fund: FundOverview) => {
    for (const [currency, groupings] of Object.entries(fund.moves)) for (const grouping of groupings) for (const period of fund.periods) {
      const { parts, total } = grouping.byPeriod[period.key]
      const words = `${fund.identity.code} ${currency} ${grouping.key} ${period.key}`
      close(sum(parts.map((part) => part.value)), total.value, 0.011, words)
      const range = fund.study[currency].ranges.find((item) => item.key === period.key)
      if (range) close(range.changes.find((item) => item.series === 'return')!.value, total.value, 0.011, `${words}, the chart`)
    }
  }
  check(QAWLD)
  check(QABND)
})

test('what moved the index adds up between any two dates', () => {
  for (const [currency, moves] of Object.entries(SP500.moves)) for (const grouping of moves.groupings) for (const [index, from] of STOPS.entries()) for (const to of STOPS.slice(index + 1)) {
    const { parts, total } = grouping.results[`${from}>${to}`]
    close(sum(parts.map((part) => part[1])), total, 0.011, `${currency} ${grouping.key} ${from} ${to}`)
    // The line drawn over it runs in the same money.
    const [start, end] = [from, to].map((date) => moves.stops.find((stop) => stop.date === date)!.value)
    close(((100 + end) / (100 + start) - 1) * 100, total, 0.03, `${currency} ${from} ${to}, the line`)
    for (const [key] of parts) assert.ok(grouping.parts[key], key)
  }
})

test('weights add up to the whole and are the same on every tab', () => {
  for (const [name, groups] of [['QAWLD', QAWLD.inside.USD.groups], ['QABND', QABND.inside.USD.groups], ...Object.entries(SP500.map.USD.groups)] as const) {
    close(sum(groups.map((group) => group.weight)), 100, 0.06, name)
    for (const group of groups) close(sum(group.members.map((member) => member.weight)), group.weight, 0.011, `${name} ${group.name}`)
  }
  for (const table of [QAWLD_HOLDINGS.table, QABND_HOLDINGS.table, SP500_MEMBERS.table]) close(sum(table.rows.map((row) => row.weight)) + table.rest, 100, 0.011, 'table')
  const weights = new Map(QAWLD_HOLDINGS.table.rows.map((row) => [row.key, row.weight]))
  for (const row of QAWLD_HOLDINGS.past![0].frames.at(-1)!.rows) assert.equal(row.value, weights.get(row.key), row.name)
  for (const member of QAWLD.inside.USD.groups.flatMap((group) => group.members)) if (!member.kind) assert.equal(member.weight, weights.get(member.key), member.name)
  const members = new Map(SP500_MEMBERS.table.rows.map((row) => [row.key, row]))
  for (const row of SP500_MEMBERS.then.frames.at(-1)!.rows) assert.equal(row.value, members.get(row.key)!.weight, row.name)
  // A company has one return, whichever page names it.
  for (const row of SP500_MEMBERS.table.rows) assert.equal(row.cells.return, QAWLD_HOLDINGS.table.rows.find((item) => item.key === row.key)!.cells.return, row.name)
})

test('sectors and countries are whole on every date', () => {
  for (const grouping of QAWLD_HOLDINGS.past!.slice(1)) for (const frame of grouping.frames) close(sum(frame.rows.map((row) => row.value)), 100, 0.06, `${grouping.key} ${frame.date}`)
  for (const grouping of SP500_MEMBERS.then.groupings) for (const point of grouping.points) close(sum(point.shares.map((share) => share ?? 0)), 100, 0.11, `${grouping.key} ${point.date}`)
  for (const frame of QABND_HOLDINGS.ladder!.frames) close(sum(frame.columns.map((column) => column.total!)), 100, 0.2, frame.date)
})

test('every stage of the river carries the whole hundred dollars', () => {
  for (const path of QAWLD_EXPOSURE.paths) {
    close(sum(path.flows.map((flow) => flow.value)), 100, 0.05, path.key)
    for (const stage of path.stages) close(sum(path.nodes.filter((node) => node.stage === stage.key).map((node) => node.value)), 100, 0.1, `${path.key} ${stage.key}`)
  }
})

test('payouts agree between the years, the quarters and the first figure', () => {
  for (const income of Object.values(QAWLD_INCOME)) {
    const [share, hundred] = income.yearly
    for (const [index, column] of share.columns.entries()) {
      close(sum(column.values.map((value) => value ?? 0)), column.total!, 0.011, column.label)
      close(hundred.columns[index].total!, column.total! * 100, 0.001, `100 shares, ${column.label}`)
    }
    for (const quarter of income.next.quarters) {
      close(sum(quarter.sources.map((source) => source.cents)), quarter.gathered, 0.011, quarter.label)
      if (quarter.paid && income.currency === 'USD') close(FUND_PAYOUTS.find((payout) => payout.date === quarter.paid!.date)!.value * 100, quarter.paid.cents, 0.06, quarter.label)
    }
    assert.equal(income.lead.share, share.columns.at(-1)!.total, 'the first figure is the last bar')
    assert.equal(String(income.lead.year), share.columns.at(-1)!.key)
    assert.equal(income.lead.ofPrice, reading(QAWLD.study[income.currency], 'paid'))
    assert.equal(share.columns.flatMap((column) => column.values).filter((value) => value !== null).length, FUND_PAYOUTS.length)
  }
})

test('an index opened through a fund never shows a level', () => {
  assert.equal(SP500.identity.value, null)
  assert.equal(SP500.identity.change, null)
  // The band says what the fund did, by name and day: the changes of its price, in the reader's money.
  for (const said of [{ currency: 'USD', ...SP500.identity }, ...SP500.identity.views!.map((view) => ({ currency: view.for.currency!, ...view }))]) {
    assert.equal(said.value, null)
    assert.equal(said.through!.name, said.currency === 'EUR' ? 'Qa 500 ETF, in euros' : 'Qa 500 ETF')
    close(said.through!.changes.find((change) => change.period === 'in 1 year')!.value, yearOf(US_PRICE, said.currency), 0.006, said.currency)
    assert.ok(said.through!.changes.every((change) => change.basis === 'price' && change.unit === 'percent'))
  }
  // Its line is what 10,000 put in the fund became, in every currency.
  for (const view of Object.values(SP500.study)) for (const range of view.ranges) for (const line of range.series!) assert.equal(line.points[0].value, 10_000)
})

test('a map names every member down to 0.3%, and the rest says how many, how large and what it did', () => {
  for (const [name, groups, count] of [['QAWLD', QAWLD.inside.USD.groups, QAWLD_HOLDINGS.table.count], ['QAWLD in euros', QAWLD.inside.EUR.groups, QAWLD_HOLDINGS.table.count], ...Object.values(SP500.map).flatMap((map) => Object.entries(map.groups)).map(([key, value]) => [key, value, SP500_MEMBERS.table.count] as const)] as const) {
    const members = groups.flatMap((group) => group.members)
    for (const member of members) if (!member.kind) assert.ok(member.weight >= 0.3, `${name} ${member.name}`)
    assert.equal(sum(members.map((member) => member.count ?? 1)), count, `${name}: every member is on the map once`)
    for (const group of groups) {
      const last = group.members.at(-1)!
      assert.ok(last.kind === 'rest' && last.count! > 0 && typeof last.change === 'number', `${name} ${group.name}`)
      close(sum(group.members.map((member) => member.weight * member.change!)) / group.weight, group.change!, 0.06, `${name} ${group.name}: its return is its members'`)
    }
  }
  // One return for a company, on the map as in the table.
  const returns = new Map(QAWLD_HOLDINGS.table.rows.map((row) => [row.key, row.cells.return]))
  for (const member of QAWLD.inside.USD.groups.flatMap((group) => group.members)) if (!member.kind) assert.equal(member.change, returns.get(member.key), member.name)
})

test('what a table does not list is counted by the values its filters keep', () => {
  for (const { rows, count, rest, others } of [QAWLD_HOLDINGS.table, SP500_MEMBERS.table, QABND_HOLDINGS.table]) {
    assert.equal(sum(others.map((group) => group.count)) + rows.length, count)
    close(sum(others.map((group) => group.weight)), rest, 0.011, 'rest')
    assert.ok(others.every((group) => group.count >= 0 && group.weight >= 0))
  }
  // A sector's total in the table is the sector's on the map.
  for (const group of QAWLD.inside.USD.groups) {
    const { rows, others } = QAWLD_HOLDINGS.table
    close(sum([...rows, ...others].filter((row) => row.cells.sector === group.name).map((row) => row.weight)), group.weight, 0.011, group.name)
  }
})

test('a company has one return in the table, the map and what moved the fund', () => {
  const inTable = QAWLD_HOLDINGS.table.rows.find((row) => row.key === 'QAQ')!.cells.return as number
  assert.equal(QAWLD.inside.USD.groups.flatMap((group) => group.members).find((member) => member.key === 'QAQ')!.change, inTable)
  for (const part of QAWLD.moves.USD[0].byPeriod['1Y'].parts) {
    // There, before currency.
    const row = QAWLD_HOLDINGS.table.rows.find((item) => item.key === part.key)
    if (row) close(part.value, (row.weight * returnOver(row.key, '1Y')) / 100, 0.006, row.name)
  }
})

test('a reader in euros reads one page in euros', () => {
  const returned = (currency: string) => QAWLD.study[currency].ranges.find((range) => range.key === '1Y')!.changes.find((item) => item.series === 'return')!.value
  const whole = (groups: FundOverview['inside'][string]['groups']) => sum(groups.map((group) => group.weight * group.change!)) / 100
  for (const currency of ['USD', 'EUR']) {
    assert.deepEqual(QAWLD.study[currency].unit, { kind: 'money', currency })
    assert.deepEqual(QAWLD.similar[currency].measures.find((measure) => measure.key === 'size')!.unit, { kind: 'money-compact', currency })
    assert.equal(QAWLD_INCOME[currency].currency, currency)
  }
  // Each company is converted from its own money, so the map comes to what the fund's own price did, in each currency.
  for (const currency of ['USD', 'EUR']) {
    close(whole(QAWLD.inside[currency].groups), yearOf(FUND_PRICE, currency), 0.06, `the world map in ${currency}`)
    const { parts } = QAWLD.moves[currency][1].byPeriod['1Y'], part = (key: string) => parts.find((item) => item.key === key)!.value
    // What is left between the companies in their own money and the fund in the reader's is the currency.
    close(sum(parts.filter((item) => !['payouts', 'currency'].includes(item.key)).map((item) => item.value)) + part('currency'), returned(currency) - part('payouts'), 0.02, currency)
    assert.notEqual(part('currency'), 0)
  }
  const [dollars, euros] = ['USD', 'EUR'].map((currency) => QAWLD_HOLDINGS_IN[currency].table.rows.find((row) => row.key === 'QAQ')!.cells.return as number)
  const own = returnOver('QAQ', '1Y')
  close(euros, own, 0.051, 'a company of the euro area has its own return in euros')
  close(dollars, ((1 + own / 100) * (valueOn(EURO_PRICE, '2026-12-18') / valueOn(EURO_PRICE, '2025-12-18')) - 1) * 100, 0.051, 'and the euro’s beside it in dollars')
  assert.match(QAWLD.inside.EUR.period!, /in euros$/)
  assert.match(SP500.map.EUR.basis, /in euros$/)
})

test('the bonds of a fund return what the fund did', () => {
  const total = QABND.study.USD.ranges.find((range) => range.key === '1Y')!.changes.find((item) => item.series === 'return')!.value
  const { groups } = QABND.inside.USD
  close(sum(groups.map((group) => group.weight * group.change!)) / 100, total, 0.06, 'the map')
  for (const group of groups) {
    close(sum(group.members.map((member) => member.weight * member.change!)) / group.weight, group.change!, 0.11, group.name)
    const rows = QABND_HOLDINGS.table.rows.filter((row) => row.cells.kind === group.name)
    if (rows.length) close(sum(rows.map((row) => row.weight * (row.cells.return as number))) / sum(rows.map((row) => row.weight)), group.change!, 0.11, `${group.name} in the table`)
  }
  // Two bonds of one borrower never share a name.
  assert.equal(new Set(QABND_HOLDINGS.table.rows.map((row) => row.name)).size, QABND_HOLDINGS.table.rows.length)
})

test('the share that heads a concentration is the one its line ends at', () => {
  for (const [{ lead, series }, key] of [[QAWLD_HOLDINGS.concentration, 'ten'], [QABND_HOLDINGS.concentration, 'one'], [SP500_MEMBERS.concentration, 'ten']] as const) {
    close(series.find((line) => line.key === key)!.points.at(-1)!.value, lead.share, 0.06, lead.words)
  }
  const treasury = QABND.inside.USD.groups.find((group) => group.key === 'government')!.weight
  assert.equal(QABND_HOLDINGS.concentration.lead.share, treasury)
})

test('a bond fund falls where yields rose, by about what its rule says', () => {
  const [{ series }] = QABND_HOLDINGS.price.measures, rule = -reading(QABND.study.USD, 'duration')
  for (const [key, from] of [['1Y', '2025-12'], ['5Y', '2021-12'], ['10Y', '2016-12']] as const) {
    const rose = series.points.at(-1)!.value - series.points.find((point) => point.date === from)!.value
    const price = (BOND_FUND_PRICE.at(-1)!.value / valueOn(BOND_FUND_PRICE, `${from}-18`) - 1) * 100
    assert.equal(Math.sign(price), -Math.sign(rose), `${key}: yields ${rose}, price ${price}`)
    // A month's end and the last day are not the same day, and a long fall bends.
    close(price, rose * rule, 1.6 + Math.abs(rose), `${key}: yields ${rose}`)
  }
  // The longer its bonds, the more the same rise took from them.
  const year = QABND.inside.USD.groups.find((group) => group.key === 'government')!.members.map((member) => member.change!)
  assert.ok(year[0] > year.at(-1)!, year.join(', '))
})

test('the band and what moved the fund say one change for the day', () => {
  for (const fund of [QAWLD, QABND]) for (const currency of ['USD', 'EUR']) {
    const said = currency === 'USD' ? fund.identity.change : fund.identity.views!.find((view) => view.for.currency === currency)!.change
    assert.equal(fund.moves[currency][0].byPeriod['1D'].total.value, said!.value, `${fund.identity.code} ${currency}`)
  }
})

test('the index’s buttons stand between two of its stops and give what its history says', () => {
  for (const [currency, { stops, periods, groupings }] of Object.entries(SP500.moves)) for (const { key, from, to } of periods) {
    assert.ok([from, to].every((date) => stops.some((stop) => stop.date === date)), key)
    const range = SP500.study[currency].ranges.find((item) => item.key === key)
    for (const { results } of groupings) if (range) close(results[`${from}>${to}`].total, range.changes.find((change) => change.series === 'dividends')!.value, 0.05, `${currency} ${key}`)
  }
})

test('a member’s return is one figure on the map and in the list, in each currency', () => {
  for (const currency of ['USD', 'EUR']) {
    const onMap = new Map(SP500.map[currency].groups['sector:1Y'].flatMap((group) => group.members.map((member) => [member.key, member.change!])))
    for (const row of SP500_MEMBERS_IN[currency].table.rows) if (onMap.has(row.key)) close(onMap.get(row.key)!, row.cells.return as number, 0.051, `${row.name} ${currency}`)
  }
  assert.notEqual(QABND_HOLDINGS_IN.EUR.table.rows[0].cells.return, QABND_HOLDINGS_IN.USD.table.rows[0].cells.return)
})
