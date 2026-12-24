import assert from 'node:assert/strict'
import test from 'node:test'
import { BITCOIN_CONNECTIONS, BITCOIN_FUNDS, BITCOIN_IDENTITY, BITCOIN_OVERVIEW } from '../lib/instruments/examples/crypto'
import { FED_CONNECTIONS, FED_IDENTITY, FED_OVERVIEW, FED_PATH } from '../lib/instruments/examples/central-bank'
import { INFLATION_CONNECTIONS, INFLATION_IDENTITY, INFLATION_KNOWN, INFLATION_MARKETS, INFLATION_OVERVIEW, INFLATION_RELEASES, INFLATION_SHARES, INFLATION_CLIMATES, KNOWN_DATES, LEAST_RELEASES } from '../lib/instruments/examples/macro'
import type { StudyView } from '../lib/instruments/study'
import { countryFigures } from '../lib/instruments/examples/countries'
import { fallsOf } from '../lib/instruments/examples/derive'
import { identityView } from '../lib/instruments/identity-view'
import { disagreements } from './instrument-agreement'

const near = (a: number, b: number, room: number, words: string) => assert.ok(Math.abs(a - b) <= room, `${words}: ${a} and ${b}`)
const last = <T,>(items: readonly T[]) => items[items.length - 1]
/** The history of one of the first chapter's readings, and what it says today. */
const history = (study: StudyView, key: string) => study.measures.find((measure) => measure.key === key)!.points
const reading = (study: StudyView, key: string) => last(history(study, key)).value

test('US inflation agrees with itself today and on every past date', () => {
  for (const [key, view] of Object.entries(INFLATION_KNOWN)) {
    const said = { ...INFLATION_IDENTITY, ...identityView(INFLATION_IDENTITY, new URLSearchParams({ known: key })) }
    const { series, ranges } = view.study
    // The whole line is written with its last year, which is not the change over it.
    assert.deepEqual(disagreements({ identity: said, series, ranges: ranges.filter((range) => range.key !== 'All'), connections: INFLATION_CONNECTIONS[key] }), [])
    const { releases, counts } = INFLATION_RELEASES[key]
    assert.equal(releases[0].period, view.until)
    assert.equal(releases[0].now, last(series[0].points).value)
    assert.equal(view.next.forecasts.spread.reduce((sum, item) => sum + item.count, 0), view.next.forecasts.count)
    assert.equal(view.study.next!.date, view.next.date)
    for (const release of releases) near(release.first - release.expected, release.surprise, 1e-6, `surprise of ${release.period}`)
    for (const [size, count] of Object.entries(counts)) assert.equal(count.above + count.asExpected + count.below, Math.min(Number(size), releases.length))
    // The releases that moved markets are the ones listed.
    assert.equal(last(INFLATION_MARKETS[key].assets.two.sameDay['5'].dots).period, view.until)
    // One limit for a sector and for a company, on each side; a company counts its own releases.
    const seen = { higher: releases.filter((release) => release.surprise > 0).length, lower: releases.filter((release) => release.surprise < 0).length }
    for (const { above, below, releases: own } of INFLATION_MARKETS[key].sectors['1']) for (const value of [above, below]) assert.equal(value === null, Math.min(own.above, own.below) < LEAST_RELEASES)
    for (const [list, sides] of Object.entries(INFLATION_MARKETS[key].companies)) for (const side of ['higher', 'lower'] as const) {
      assert.ok(sides[side].length > 0, `${list} ${side} on ${key}`)
      for (const row of sides[side]) {
        const count = Number(/(\d+) releases$/.exec(row.basis!)![1])
        assert.ok(count >= LEAST_RELEASES && count <= seen[side], `${row.name}, ${side} on ${key}: ${count} of ${seen[side]}`)
        if (key !== 'today') { const now = INFLATION_MARKETS.today.companies[list][side].find((item) => item.key === row.key); if (now) assert.ok(Number(/(\d+) releases$/.exec(now.basis!)![1]) > count, `${row.name} has more releases today`) }
      }
    }
  }
})

test('a revised figure never takes the place of the first one', () => {
  const { releases, editions } = INFLATION_RELEASES.today
  assert.ok(releases.some((release) => release.first !== release.now))
  for (const edition of editions) {
    const release = releases.find((item) => item.releasedOn === edition.date)!
    assert.equal(last(edition.points).value, release.first)
  }
  for (const date of KNOWN_DATES) assert.ok(INFLATION_RELEASES[date].releases.every((release) => release.releasedOn <= date))
})

test('the pace over 3 months and the change over 12 are one series', () => {
  for (const [key, { study }] of Object.entries(INFLATION_KNOWN)) {
    const quarters = history(study, 'three').slice(-10).filter((_, index) => index % 3 === 0)
    near((quarters.reduce((product, point) => product * (1 + point.value / 100), 1) ** 0.25 - 1) * 100, last(study.series[0].points).value, 0.12, key)
    assert.equal(last(quarters).date, last(study.series[0].points).date)
  }
  assert.equal(last(INFLATION_OVERVIEW.countries.find((country) => country.key === 'us')!.points).value, INFLATION_IDENTITY.value!.value)
})

test('what shares did is what Markets and the past periods say', () => {
  for (const [key, shares] of Object.entries(INFLATION_SHARES)) {
    const fund = INFLATION_MARKETS[key].assets.fund
    for (const { days, higher, lower } of shares.after) assert.deepEqual([higher, lower], [fund.middle.above[days], fund.middle.below[days]])
    for (const { level, value } of shares.nextYear.levels) assert.equal(value, INFLATION_CLIMATES[key].rows.all.find((row) => row.asset === 'Shares' && row.level === level)!.middle)
    for (const release of shares.recent) assert.equal(release.move, fund.sameDay['10'].dots.find((dot) => dot.period === release.period)!.move)
    assert.ok(shares.usualMove > 0)
  }
})

test('a turn of the policy rate starts in the month it moved', () => {
  for (const [side, { rate, shares }] of Object.entries(FED_OVERVIEW.cycles)) {
    for (const { key, path } of rate) assert.ok(side === 'cuts' ? path[0].value < 0 : path[0].value > 0, `${side} ${key}: ${path[0].value}`)
    for (const { path } of shares) assert.equal(path[0].value, 0)
  }
})

test('the Federal Reserve agrees with itself and with inflation', () => {
  const { study, meeting, banks } = FED_OVERVIEW, { series, ranges } = study
  // The band says the range and the day it began, the chart its middle up to today.
  const middle = (FED_IDENTITY.value!.value! + FED_IDENTITY.value!.to!) / 2
  const identity = { ...FED_IDENTITY, value: { ...FED_IDENTITY.value!, value: middle, date: last(series[0].points).date } }
  assert.deepEqual(disagreements({ identity, series, ranges: ranges.filter((range) => range.key !== 'All'), connections: FED_CONNECTIONS }), [])
  assert.equal(reading(study, 'inflation'), INFLATION_IDENTITY.value!.value)
  near(reading(study, 'real'), middle - reading(study, 'inflation'), 0.006, 'rate after inflation')
  assert.equal(reading(study, 'unemployment'), countryFigures('united-states').unemployment)
  assert.equal(meeting.outcomes.reduce((sum, item) => sum + item.now, 0), 100)
  assert.equal(meeting.outcomes.reduce((sum, item) => sum + item.before, 0), 100)
  assert.ok(banks.every((bank) => bank.cells.length === FED_OVERVIEW.months.length))
})

test('the path, the meetings and the chances tell one story', () => {
  const { market, meetings, outcomes, lastYear } = FED_PATH
  assert.equal(reading(FED_OVERVIEW.study, 'expected'), market.points.find((point) => point.date === last(meetings).date)!.value)
  for (const meeting of meetings) assert.equal(last(meeting.points).value, market.points.find((point) => point.date === meeting.date)!.value, meeting.key)
  for (const edition of lastYear) assert.equal(edition.points.length, meetings.length)
  outcomes.quarters.forEach((_, column) => assert.equal(outcomes.rows.reduce((sum, row) => sum + row.cells[column]!.value!, 0), 100))
  // The range round the path is the middle two thirds of the chances printed for the same quarter.
  const rate = FED_IDENTITY.value!.value!, top = outcomes.rows.findIndex((row) => row.end === 'Rate now')
  let compared = 0
  outcomes.quarters.forEach((quarter, column) => {
    const point = market.points.find(({ date }) => date.startsWith(quarter.key))
    if (!point) return
    compared += 1
    const [range] = point.ranges!
    const inside = outcomes.rows.reduce((sum, row, index) => {
      const from = rate + (top - index) * 0.25, part = Math.max(0, Math.min(from + 0.25, range.high) - Math.max(from, range.low)) / 0.25
      return sum + row.cells[column]!.value! * part
    }, 0)
    near(inside, 200 / 3, 1.5, `${quarter.key}: chances inside ${range.low} to ${range.high}`)
    assert.ok(range.low < point.value! && point.value! < range.high)
  })
  assert.equal(compared, 6)
})

test('bitcoin agrees with itself in every currency', () => {
  for (const [code, { study, entry }] of Object.entries(BITCOIN_OVERVIEW.currencies)) {
    const said = { ...BITCOIN_IDENTITY, ...identityView(BITCOIN_IDENTITY, new URLSearchParams({ currency: code })) }
    assert.deepEqual(disagreements({ identity: said, series: study.series, ranges: study.ranges, connections: BITCOIN_CONNECTIONS[code] }), [])
    const { points } = study.series[0], fallen = history(study, 'fall')
    const { falls } = fallsOf(points), below = new Map(fallen.map((point) => [point.date, point.value]))
    assert.ok(falls.length > 0, code)
    for (const fall of falls) near(below.get(fall.low)!, fall.depth, 0.051, `${code} below its high on ${fall.low}`)
    near(last(fallen).value, (last(points).value / Math.max(...points.map((point) => point.value)) - 1) * 100, 0.051, `${code} below its high today`)
    // The same day's move as the panel under it, which is in dollars.
    if (code === 'USD') assert.equal(reading(study, 'swing'), BITCOIN_OVERVIEW.swings['1Y'].find((row) => row.key === 'coin')!.marks.find((mark) => mark.key === 'now')!.value)
    assert.equal(entry.cells.length, (14 * 15) / 2)
  }
})

test('what stands beside bitcoin moves in the page’s currency, over the same year', () => {
  const yearOf = (code: string, key: string) => 1 + BITCOIN_CONNECTIONS[code].find((item) => item.key === key)!.change!.value / 100
  const coin = (code: string) => 1 + BITCOIN_OVERVIEW.currencies[code].study.ranges.find((range) => range.key === '1Y')!.changes[0].value / 100
  for (const code of ['EUR', 'GBP']) for (const { key } of BITCOIN_CONNECTIONS.USD) near(yearOf(code, key), (yearOf('USD', key) * coin(code)) / coin('USD'), 0.001, `${key} in ${code}`)
})

test('a slice of nothing is the fund alone, and each route starts at 100', () => {
  const { alone, withSlice, starts } = BITCOIN_OVERVIEW.slice
  for (const start of starts) for (const kept of ['rebalanced', 'left']) {
    const { swings, ...record } = withSlice[`${start}:0:${kept}`]
    assert.equal(swings, 0)
    assert.deepEqual(record, alone[start])
  }
  for (const { funds, companies } of Object.values(BITCOIN_FUNDS.routes)) {
    for (const line of [...funds, ...companies]) assert.equal(line.points[0].value, 100)
    assert.deepEqual(funds[0], companies[0])
  }
})

test('coins behind a share move by what was added and what was diluted', () => {
  for (const company of BITCOIN_FUNDS.companies) for (const { quarters, changes, now } of Object.values(company.behind)) {
    changes.forEach((change, index) => near(quarters[index].values[0] + change.values[0] + change.values[1], quarters[index + 1].values[0], 0.21, `${company.key} ${change.key}`))
    assert.equal(last(quarters).values[0], now)
  }
})
