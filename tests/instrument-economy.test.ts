import assert from 'node:assert/strict'
import test from 'node:test'
import { BITCOIN_CONNECTIONS, BITCOIN_FUNDS, BITCOIN_IDENTITY, BITCOIN_OVERVIEW } from '../lib/qa/instruments/crypto'
import { FED_CONNECTIONS, FED_FACTS, FED_IDENTITY, FED_OVERVIEW, FED_PATH } from '../lib/qa/instruments/central-bank'
import { INFLATION_CONNECTIONS, INFLATION_IDENTITY, INFLATION_KNOWN, INFLATION_MARKETS, INFLATION_OVERVIEW, INFLATION_RELEASES, INFLATION_SHARES, INFLATION_CLIMATES, KNOWN_DATES } from '../lib/qa/instruments/macro'
import { identityView } from '../lib/instruments/identity-view'
import { disagreements } from './instrument-agreement'

const near = (a: number, b: number, room: number, words: string) => assert.ok(Math.abs(a - b) <= room, `${words}: ${a} and ${b}`)
const last = <T,>(items: readonly T[]) => items[items.length - 1]
const number = (facts: readonly { key: string; value: object }[], key: string) => (facts.find((fact) => fact.key === key)!.value as { number: number }).number

test('US inflation agrees with itself today and on every past date', () => {
  for (const [key, view] of Object.entries(INFLATION_KNOWN)) {
    const said = { ...INFLATION_IDENTITY, ...identityView(INFLATION_IDENTITY, new URLSearchParams({ known: key })) }
    assert.deepEqual(disagreements({ identity: said, facts: view.facts, series: [{ key: 'headline', label: 'All prices', points: view.recent }], connections: INFLATION_CONNECTIONS[key] }), [])
    const { releases, counts } = INFLATION_RELEASES[key]
    assert.equal(releases[0].period, view.until)
    assert.equal(releases[0].now, last(view.recent).value)
    assert.equal(view.next.forecasts.spread.reduce((sum, item) => sum + item.count, 0), view.next.forecasts.count)
    assert.equal(number(view.facts, 'expected'), view.next.expected)
    for (const release of releases) near(release.first - release.expected, release.surprise, 1e-6, `surprise of ${release.period}`)
    for (const [size, count] of Object.entries(counts)) assert.equal(count.above + count.asExpected + count.below, Math.min(Number(size), releases.length))
    // The releases that moved markets are the ones listed.
    assert.equal(last(INFLATION_MARKETS[key].assets.two.sameDay['5'].dots).period, view.until)
    for (const sector of INFLATION_MARKETS[key].sectors['1']) assert.equal(sector.above === null, sector.releases < 24)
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

test('the pace, the change and the index are one series', () => {
  const change = new Map(INFLATION_OVERVIEW.lines.change.headline.points.map((point) => [point.date, point.value]))
  for (const { month, pace } of INFLATION_OVERVIEW.pace) near(pace.find((item) => item.months === 12)!.value, change.get(month)!, 1e-6, month)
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

test('the price index stands at 100 on average from 1982 to 1984', () => {
  for (const line of [INFLATION_OVERVIEW.lines.index.headline, INFLATION_OVERVIEW.lines.index.core]) {
    const base = line.points.filter((point) => point.date >= '1982-01' && point.date <= '1984-12')
    near(base.reduce((sum, point) => sum + point.value, 0) / 36, 100, 0.1, line.label)
  }
})

test('a turn of the policy rate starts in the month it moved', () => {
  for (const [side, { rate, shares }] of Object.entries(FED_OVERVIEW.cycles)) {
    for (const { key, path } of rate) assert.ok(side === 'cuts' ? path[0].value < 0 : path[0].value > 0, `${side} ${key}: ${path[0].value}`)
    for (const { path } of shares) assert.equal(path[0].value, 0)
  }
})

test('the Federal Reserve agrees with itself and with inflation', () => {
  const { rate, inflation, real, meeting, banks } = FED_OVERVIEW
  const identity = { ...FED_IDENTITY, value: { ...FED_IDENTITY.value!, date: last(rate.points).date } }
  assert.deepEqual(disagreements({ identity, facts: FED_FACTS, series: [rate], connections: FED_CONNECTIONS }), [])
  assert.equal(last(inflation.points).value, INFLATION_IDENTITY.value!.value)
  near(number(FED_FACTS, 'real'), (FED_IDENTITY.value!.value! + FED_IDENTITY.value!.to!) / 2 - last(inflation.points).value, 0.006, 'rate after inflation')
  assert.equal(last(real.points).value, number(FED_FACTS, 'real'))
  assert.equal(meeting.outcomes.reduce((sum, item) => sum + item.now, 0), 100)
  assert.equal(meeting.outcomes.reduce((sum, item) => sum + item.before, 0), 100)
  assert.ok(banks.every((bank) => bank.cells.length === FED_OVERVIEW.months.length))
})

test('the path, the meetings and the chances tell one story', () => {
  const { market, meetings, outcomes, lastYear } = FED_PATH
  assert.equal(number(FED_FACTS, 'priced'), market.points.find((point) => point.date === last(meetings).date)!.value)
  for (const meeting of meetings) assert.equal(last(meeting.points).value, market.points.find((point) => point.date === meeting.date)!.value, meeting.key)
  for (const edition of lastYear) assert.equal(edition.points.length, meetings.length)
  outcomes.quarters.forEach((_, column) => assert.equal(outcomes.rows.reduce((sum, row) => sum + row.cells[column]!.value!, 0), 100))
})

test('bitcoin agrees with itself in every currency', () => {
  for (const [code, { price, facts, entry }] of Object.entries(BITCOIN_OVERVIEW.currencies)) {
    const said = { ...BITCOIN_IDENTITY, ...identityView(BITCOIN_IDENTITY, new URLSearchParams({ currency: code })) }
    assert.deepEqual(disagreements({ identity: said, facts, series: [{ key: 'price', label: 'Close', points: price.price }], ranges: price.ranges, connections: code === 'USD' ? BITCOIN_CONNECTIONS : [] }), [])
    assert.equal(number(facts, 'fall'), last(price.below).value)
    for (const fall of price.falls) assert.equal(price.below.find((point) => point.date === fall.low)!.value, fall.depth)
    assert.equal(entry.cells.length, (14 * 15) / 2)
  }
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
