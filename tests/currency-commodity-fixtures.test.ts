import assert from 'node:assert/strict'
import test from 'node:test'
import { WHEAT_SUPPLY, GOLD_SUPPLY, OIL_COMPANIES, OIL_ECONOMY, OIL_IDENTITY, OIL_SUPPLY, US_CRUDE, GRADES, oilOverview } from '../lib/qa/instruments/commodity'
import { EURO_COMPANIES, EURO_SALES_TOTAL, READERS, euroOverview, euroRates } from '../lib/qa/instruments/currency'
import { INFLATION } from '../lib/qa/instruments/shell'
import { identityView } from '../lib/instruments/identity-view'
import { disagreements } from './instrument-agreement'

const near = (a: number, b: number, room: number, words: string) => assert.ok(Math.abs(a - b) <= room, `${words}: ${a} and ${b}`)
const sum = (values: readonly number[]) => values.reduce((total, value) => total + value, 0)
const known = (values: readonly (number | null)[]) => values.map((value) => value ?? 0)

test('the euro page agrees with itself in every currency it can be read in', () => {
  for (const reader of READERS) {
    const page = euroOverview(reader)
    const { series, ranges } = page.rate.pair
    // Facts about the basket and the pair are held against their own lines below.
    assert.deepEqual(disagreements({ identity: page.identity, series, ranges, connections: page.connections }), [])
    const year = page.others['1Y']
    const fact = (key: string) => {
      const value = page.facts.find((item) => item.key === key)!.value
      return 'number' in value ? value.number : NaN
    }
    near(fact('basket'), year.basket, 0.011, `${reader}: basket fact and ranking`)
    near(fact('pair'), year.rows.find((row) => row.key === reader)!.value!, 0.011, `${reader}: pair fact and ranking`)
    const two = euroRates(reader).yields['2Y'].series.map((line) => line.points[line.points.length - 1].value)
    near(fact('gap'), two[0] - two[1], 0.006, `${reader}: yield gap and lines`)
    assert.equal(page.levels.value, page.identity.value!.value)
  }
})

test('what reached the reader is the fund and the currency together', () => {
  for (const reader of READERS) for (const fund of euroOverview(reader).funds) {
    for (const reached of Object.values(fund.periods)) near(sum(reached.parts.map((part) => part.value)), reached.total.value, 0.051, fund.name)
    for (const year of fund.years) near(sum(known(year.values)), year.total!, 0.051, `${fund.name} ${year.label}`)
  }
  for (const reader of READERS) for (const year of euroRates(reader).extra) near(sum(known(year.values)), year.total!, 0.051, `interest ${year.label}`)
})

test('the hedge and the extra interest are the same gap, seen from both sides', () => {
  const { hedge, extra } = euroRates('USD')
  extra.forEach((year, index) => near(year.values[0]!, -hedge['3M'][index].values[0]!, 0.051, year.label))
})

test('sales flow from home to company to place without loss', () => {
  const { stages, nodes, flows } = EURO_COMPANIES.sellsWhere
  for (const stage of stages) near(sum(nodes.filter((node) => node.stage === stage.key).map((node) => node.value)), EURO_SALES_TOTAL, 1e7, stage.name)
  near(sum(flows.map((flow) => flow.value)), EURO_SALES_TOTAL, 1e7, 'flows')
})

test('exposures net to what is disclosed, and nothing else', () => {
  for (const row of [...EURO_COMPANIES.exposures, ...OIL_COMPANIES.exposures]) {
    const parts = [row.revenue, row.cost, ...(row.debt === undefined ? [] : [row.debt])]
    if (parts.includes(null)) assert.equal(row.net, null, row.name)
    else assert.equal(row.net, row.revenue! - row.cost! - (row.debt ?? 0), row.name)
  }
})

test('the oil page agrees with itself in both grades and both kinds of money', () => {
  for (const grade of GRADES) {
    const page = oilOverview(grade)
    const identity = { ...OIL_IDENTITY, ...identityView(OIL_IDENTITY, new URLSearchParams({ grade })) }
    assert.deepEqual(disagreements({ identity, facts: page.facts.filter((fact) => !fact.range), ...page.price.asTraded, connections: page.connections }), [])
    assert.deepEqual(disagreements({ identity: { ...identity, change: null }, facts: page.facts.filter((fact) => fact.range), ...page.price.afterInflation }), [])
    for (const falls of Object.values(page.falls)) for (const fall of falls.falls) assert.equal(falls.points.find((point) => point.date === fall.low)!.value, fall.depth)
  }
})

test('stocks are one series on every tab, and each week leads to the next', () => {
  const stocks = OIL_SUPPLY.stocks['crude/us'].series[0].points
  const beside = oilOverview('WTI').drivers.by.find((driver) => driver.key === 'stocks')!.view.series[0].points
  assert.deepEqual(stocks.at(-1), US_CRUDE.at(-1))
  assert.deepEqual(beside.at(-1), US_CRUDE.at(-1))
  for (const view of Object.values(OIL_SUPPLY.stocks)) {
    const points = view.series[0].points
    near(sum(view.weeks.map((week) => week.values[0]!)), points.at(-1)!.value - points.at(-27)!.value, 0.051, 'weeks')
  }
})

test('shares of the world stay within the world, and add up as they are read', () => {
  for (const producers of [OIL_SUPPLY.producers, GOLD_SUPPLY.producers, WHEAT_SUPPLY.producers]) for (const { rows, places } of Object.values(producers)) {
    const total = sum(rows.map((row) => row.value!))
    assert.ok(total < 100, `${total}`)
    assert.ok(rows.at(-1)!.basis!.startsWith(`${total.toFixed(1)}%`), rows.at(-1)!.basis)
    assert.deepEqual(places.map((place) => place.value), rows.map((row) => row.value))
  }
})

test('a forecast ends at what the balance shows', () => {
  const use = OIL_SUPPLY.balance.eia.series[1].points
  for (const line of OIL_SUPPLY.editions.world) {
    const year = use.filter((point) => point.date.startsWith(line.key)).map((point) => point.value)
    near(line.path.at(-1)!.value, sum(year) / year.length, 0.051, line.label)
  }
  for (const line of WHEAT_SUPPLY.editions.world) near(line.path.at(-1)!.value, WHEAT_SUPPLY.balance.series[0].points.find((point) => point.date === `${Number(line.key) + 1}-06`)!.value, 0.51, line.label)
})

test('gold bought by each buyer adds up to all that is used', () => {
  const use = new Map(GOLD_SUPPLY.balance.series[1].points.map((point) => [point.date, point.value]))
  for (const quarter of GOLD_SUPPLY.demand.tonnes) {
    assert.equal(sum(known(quarter.values)), quarter.total)
    assert.equal(use.get(quarter.key), quarter.total)
  }
})

test("oil's part and the rest are the inflation the macro page shows", () => {
  const rate = new Map(INFLATION.series[0].points.map((point) => [point.date, point.value]))
  for (const country of OIL_ECONOMY.inflation) for (const month of country.months) near(sum(known(month.values)), month.total!, 0.051, month.label)
  for (const month of OIL_ECONOMY.inflation[0].months) if (rate.has(month.key)) assert.equal(month.total, rate.get(month.key))
})

test('every lane of a journey starts at 100 on the same day', () => {
  for (const { lanes } of OIL_ECONOMY.travel) for (const lane of lanes) {
    assert.deepEqual(lane.points[0], { date: lanes[0].points[0].date, value: 100 })
    assert.equal(lane.points.find((point) => point.date === lane.peak.date)!.value, lane.peak.value)
  }
})
