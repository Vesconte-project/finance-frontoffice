import assert from 'node:assert/strict'
import test from 'node:test'
import { STOPS } from '../lib/qa/instruments/companies'
import { FUND_PAYOUTS, QAWLD, QAWLD_EXPOSURE, QAWLD_HOLDINGS, QAWLD_INCOME } from '../lib/qa/instruments/fund'
import { QABND, QABND_HOLDINGS } from '../lib/qa/instruments/fund-bond'
import { SP500, SP500_MEMBERS } from '../lib/qa/instruments/index-fund'
import { FUND } from '../lib/qa/instruments/shell'
import type { FundOverview, HistoryViews } from '../lib/instruments/fund'
import { disagreements } from './instrument-agreement'

const sum = (values: readonly number[]) => values.reduce((all, value) => all + value, 0)
const close = (actual: number, expected: number, room: number, words: string) => assert.ok(Math.abs(actual - expected) <= room, `${words}: ${actual}, not ${expected}`)

test('the band, facts and connections of each page agree with their series', () => {
  const series = FUND.series.filter((line) => line.key === 'price')
  assert.deepEqual(disagreements({ identity: QAWLD.identity, facts: QAWLD.facts, series, connections: QAWLD.connections }), [])
  assert.deepEqual(disagreements({ identity: QABND.identity, connections: QABND.connections }), [])
  assert.deepEqual(disagreements({ identity: SP500.identity, connections: SP500.connections }), [])
})

test('every line ends at the change written above it', () => {
  const check = (views: HistoryViews, name: string) => {
    for (const [currency, bases] of Object.entries(views)) for (const [basis, view] of Object.entries(bases)) for (const range of view.ranges) for (const line of range.series!) {
      const change = range.changes.find((item) => item.series === line.key)!.value
      const start = line.points[0].value, end = line.points.at(-1)!.value
      // The points are rounded to the unit drawn, the change is not.
      close((end / start - 1) * 100, change, start >= 1000 ? 0.03 : 0.06, `${name} ${currency} ${basis} ${range.key} ${line.key}`)
    }
  }
  check(QAWLD.growth, 'QAWLD')
  check(QABND.growth, 'QABND')
  check(SP500.history, 'S&P 500')
})

test('what moved a fund adds up to what it returned in the reader’s currency', () => {
  const check = (fund: FundOverview) => {
    for (const [currency, groupings] of Object.entries(fund.moves)) for (const grouping of groupings) for (const period of fund.periods) {
      const { parts, total } = grouping.byPeriod[period.key]
      const words = `${fund.identity.code} ${currency} ${grouping.key} ${period.key}`
      close(sum(parts.map((part) => part.value)), total.value, 0.011, words)
      const range = fund.growth[currency].nominal.ranges.find((item) => item.key === period.key)
      if (range) close(range.changes.find((item) => item.series === 'return')!.value, total.value, 0.011, `${words}, the chart`)
    }
  }
  check(QAWLD)
  check(QABND)
})

test('what moved the index adds up between any two dates', () => {
  for (const grouping of SP500.moves.groupings) for (const [index, from] of STOPS.entries()) for (const to of STOPS.slice(index + 1)) {
    const { parts, total } = grouping.results[`${from}>${to}`]
    close(sum(parts.map((part) => part[1])), total, 0.011, `${grouping.key} ${from} ${to}`)
    for (const [key] of parts) assert.ok(grouping.parts[key], key)
  }
})

test('weights add up to the whole and are the same on every tab', () => {
  for (const [name, groups] of [['QAWLD', QAWLD.inside.groups], ['QABND', QABND.inside.groups], ...Object.entries(SP500.map.groups)] as const) {
    close(sum(groups.map((group) => group.weight)), 100, 0.06, name)
    for (const group of groups) close(sum(group.members.map((member) => member.weight)), group.weight, 0.011, `${name} ${group.name}`)
  }
  for (const table of [QAWLD_HOLDINGS.table, QABND_HOLDINGS.table, SP500_MEMBERS.table]) close(sum(table.rows.map((row) => row.weight)) + table.rest, 100, 0.011, 'table')
  const weights = new Map(QAWLD_HOLDINGS.table.rows.map((row) => [row.key, row.weight]))
  for (const row of QAWLD_HOLDINGS.past![0].frames.at(-1)!.rows) assert.equal(row.value, weights.get(row.key), row.name)
  for (const member of QAWLD.inside.groups.flatMap((group) => group.members)) if (!member.kind) assert.equal(member.weight, weights.get(member.key), member.name)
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

test('payouts agree between the years, the quarters and the record', () => {
  const [share, hundred] = QAWLD_INCOME.yearly
  for (const [index, column] of share.columns.entries()) {
    close(sum(column.values.map((value) => value ?? 0)), column.total!, 0.011, column.label)
    close(hundred.columns[index].total!, column.total! * 100, 0.001, `100 shares, ${column.label}`)
  }
  for (const quarter of QAWLD_INCOME.next.quarters) {
    close(sum(quarter.sources.map((source) => source.cents)), quarter.gathered, 0.011, quarter.label)
    if (quarter.paid) close(FUND_PAYOUTS.find((payout) => payout.date === quarter.paid!.date)!.value * 100, quarter.paid.cents, 0.06, quarter.label)
  }
  assert.equal(QAWLD_INCOME.record.rows.flatMap((row) => row.cells).filter(Boolean).length, FUND_PAYOUTS.length)
})

test('an index opened through a fund never shows a level', () => {
  assert.equal(SP500.identity.value, null)
  assert.equal(SP500.identity.change, null)
  // Its lines are what 100 put in the fund became, in every view.
  for (const bases of Object.values(SP500.history)) for (const view of Object.values(bases)) for (const range of view.ranges) for (const line of range.series!) assert.equal(line.points[0].value, 100)
})

test('a map names every member down to 0.3%, and the rest says how many, how large and what it did', () => {
  for (const [name, groups, count] of [['QAWLD', QAWLD.inside.groups, QAWLD_HOLDINGS.table.count], ...Object.entries(SP500.map.groups).map(([key, value]) => [key, value, SP500_MEMBERS.table.count] as const)] as const) {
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
  for (const member of QAWLD.inside.groups.flatMap((group) => group.members)) if (!member.kind) assert.equal(member.change, returns.get(member.key), member.name)
})

test('what a table does not list is counted by the values its filters keep', () => {
  for (const { rows, count, rest, others } of [QAWLD_HOLDINGS.table, SP500_MEMBERS.table, QABND_HOLDINGS.table]) {
    assert.equal(sum(others.map((group) => group.count)) + rows.length, count)
    close(sum(others.map((group) => group.weight)), rest, 0.011, 'rest')
    assert.ok(others.every((group) => group.count >= 0 && group.weight >= 0))
  }
  // A sector's total in the table is the sector's on the map.
  for (const group of QAWLD.inside.groups) {
    const { rows, others } = QAWLD_HOLDINGS.table
    close(sum([...rows, ...others].filter((row) => row.cells.sector === group.name).map((row) => row.weight)), group.weight, 0.011, group.name)
  }
})
