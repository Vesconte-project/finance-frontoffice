import assert from 'node:assert/strict'
import test from 'node:test'
import { STOPS, US_PRICE } from '../lib/instruments/examples/companies'
import { countriesView } from '../lib/instruments/examples/countries'
import { dollarYears, OWN_MARKETS } from '../lib/instruments/examples/country'
import { SP500, SP500_MEMBERS, SP500_MEMBERS_IN } from '../lib/instruments/examples/index-fund'
import { EURO_PRICE } from '../lib/instruments/examples/prices'
import { valueOn } from '../lib/instruments/examples/sums'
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

test('the related items agree with the index', () => {
  for (const connections of Object.values(SP500.connections)) assert.deepEqual(disagreements({ identity: SP500.identity, connections }), [])
})

test('every line ends at the change written above it', () => {
  for (const [currency, view] of Object.entries(SP500.study)) for (const range of view.ranges) for (const line of range.series!) {
    const change = range.changes.find((item) => item.series === line.key)!.value
    const start = line.points[0].value, end = line.points.at(-1)!.value
    // The points are rounded to the unit drawn, the change is not.
    close((end / start - 1) * 100, change, 0.03, `${currency} ${range.key} ${line.key}`)
  }
})

test('the readings of the first chapter are the figures of the other tabs', () => {
  for (const view of Object.values(SP500.study)) close(reading(view, 'ten'), SP500_MEMBERS.concentration.lead.share, 0.06, 'the ten largest members')
})

test('another country’s index did what the Countries page says of its market', () => {
  for (const currency of ['USD', 'EUR']) {
    const rows = countriesView(currency, OWN_MARKETS, dollarYears(currency)).rows
    for (const item of SP500.connections[currency]) close(item.change!.value, rows.find((row) => row.key === item.key)!.values.year!, 0.051, `${item.name} in ${currency}`)
  }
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
  for (const [name, groups] of Object.entries(SP500.map.USD.groups)) {
    close(sum(groups.map((group) => group.weight)), 100, 0.06, name)
    for (const group of groups) close(sum(group.members.map((member) => member.weight)), group.weight, 0.011, `${name} ${group.name}`)
  }
  const { table } = SP500_MEMBERS
  close(sum([...table.rows, ...table.others].map((row) => row.weight)), 100, 0.011, 'table')
  const members = new Map(table.rows.map((row) => [row.key, row]))
  for (const row of SP500_MEMBERS.then.frames.at(-1)!.rows) assert.equal(row.value, members.get(row.key)!.weight, row.name)
})

test('sectors and countries are whole on every date', () => {
  for (const grouping of SP500_MEMBERS.then.groupings) for (const point of grouping.points) close(sum(point.shares.map((share) => share ?? 0)), 100, 0.11, `${grouping.key} ${point.date}`)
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
  for (const [name, groups] of Object.values(SP500.map).flatMap((map) => Object.entries(map.groups))) {
    const members = groups.flatMap((group) => group.members)
    for (const member of members) if (!member.kind) assert.ok(member.weight >= 0.3, `${name} ${member.name}`)
    assert.equal(sum(members.map((member) => member.count ?? 1)), SP500_MEMBERS.table.count, `${name}: every member is on the map once`)
    for (const group of groups) {
      const last = group.members.at(-1)!
      assert.ok(last.kind === 'rest' && last.count! > 0 && typeof last.change === 'number', `${name} ${group.name}`)
      close(sum(group.members.map((member) => member.weight * member.change!)) / group.weight, group.change!, 0.06, `${name} ${group.name}: its return is its members'`)
    }
  }
})

test('what a table does not list is counted by the values its filters keep', () => {
  const { rows, count, others } = SP500_MEMBERS.table
  assert.equal(sum(others.map((group) => group.count)) + rows.length, count)
  assert.ok(others.every((group) => group.count >= 0 && group.weight >= 0))
})

test('a map in euros says so', () => {
  assert.match(SP500.map.EUR.basis, /in euros$/)
})

test('the share that heads the concentration is the one its line ends at', () => {
  const { lead, series } = SP500_MEMBERS.concentration
  close(series.find((line) => line.key === 'ten')!.points.at(-1)!.value, lead.share, 0.06, lead.words)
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
})
