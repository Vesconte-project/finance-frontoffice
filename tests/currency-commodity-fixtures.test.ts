import assert from 'node:assert/strict'
import test from 'node:test'
import { WHEAT_SUPPLY, GOLD_SUPPLY, OIL_COMPANIES, OIL_ECONOMY, OIL_IDENTITY, OIL_SUPPLY, US_CRUDE, GRADES, oilOverview } from '../lib/qa/instruments/commodity'
import { EURO_COMPANIES, EURO_SALES_TOTAL, READERS, euroOverview, euroRates, otherOf } from '../lib/qa/instruments/currency'
import { INFLATION } from '../lib/qa/instruments/shell'
import { stepsOf } from '../lib/qa/instruments/banks'
import { euroIn, rateBetween } from '../lib/qa/instruments/prices'
import { LAST_DAY } from '../lib/qa/instruments/seed'
import { QAWLD_EXPOSURE } from '../lib/qa/instruments/fund'
import { PRICE_CHANGE, rangesFor } from '../lib/qa/instruments/derive'
import { identityView } from '../lib/instruments/identity-view'
import { disagreements } from './instrument-agreement'

const near = (a: number, b: number, room: number, words: string) => assert.ok(Math.abs(a - b) <= room, `${words}: ${a} and ${b}`)
const sum = (values: readonly number[]) => values.reduce((total, value) => total + value, 0)
const known = (values: readonly (number | null)[]) => values.map((value) => value ?? 0)

test('the euro page agrees with itself in every currency it can be read in', () => {
  for (const reader of READERS) {
    const page = euroOverview(reader)
    const { series, ranges } = page.rate.pair ?? page.rate.basket
    // Someone who counts in euros opens on the trade basket, never on dollars in silence.
    assert.equal(page.rate.pair === undefined, reader === 'EUR')
    assert.equal(page.identity.value!.unit.kind, reader === 'EUR' ? 'index' : 'rate')
    // Facts about the basket and the pair are held against their own lines below.
    assert.deepEqual(disagreements({ identity: page.identity, series, ranges, connections: page.connections }), [])
    const year = page.others['1Y']
    const fact = (key: string) => {
      const value = page.facts.find((item) => item.key === key)!.value
      return 'number' in value ? value.number : NaN
    }
    near(fact('basket'), year.basket, 0.011, `${reader}: basket fact and ranking`)
    near(fact('pair'), year.rows.find((row) => row.key === otherOf(reader))!.value!, 0.011, `${reader}: pair fact and ranking`)
    const twoYears = euroRates(reader).yields['2Y'], two = twoYears.series.map((line) => line.points[line.points.length - 1].value)
    near(fact('gap'), two[0] - two[1], 0.006, `${reader}: yield gap and lines`)
    assert.equal(twoYears.gap!.value, fact('gap'))
    assert.equal(page.levels.value, page.identity.value!.value)
  }
})

test('a return in money: the exchange rate prints its own change, and the two multiply', () => {
  for (const reader of READERS) {
    const page = euroOverview(reader), rate = reader === 'EUR' ? rateBetween('USD', 'EUR') : euroIn(reader)
    const on = (date: string) => rate.filter((point) => point.date <= date).at(-1)!.value
    const own = (from: string, to: string) => (on(to) / on(from) - 1) * 100
    const both = (home: number, currency: number) => ((1 + home / 100) * (1 + currency / 100) - 1) * 100
    for (const fund of page.funds) {
      for (const { putIn, atHome, currency, yours, from, to } of Object.values(fund.periods)) {
        near(currency, own(from, to), 0.051, `${fund.name} in ${reader}, ${from}`)
        near(yours.change, both(atHome.change, currency), 0.4, fund.name)
        near(yours.amount, putIn * (1 + yours.change / 100), 6, fund.name)
        near(atHome.amount, putIn * (1 + atHome.change / 100), 6, fund.name)
      }
      for (const year of fund.years) {
        near(year.values[1]!, own(`${Number(year.key) - 1}-12-31`, year.key === '2026' ? LAST_DAY : `${year.key}-12-31`), 0.051, `${fund.name} ${year.key}`)
        near(year.total!, both(year.values[0]!, year.values[1]!), 0.16, `${fund.name} ${year.key}`)
      }
      // The Rates tab prints the same change of the rate for the same year.
      for (const { years } of Object.values(euroRates(reader).protection.by)) assert.deepEqual(years.map((year) => year.values[1]), fund.years.map((year) => year.values[1]), reader)
    }
  }
})

test('protection costs the difference between two short rates, whoever holds what', () => {
  const inDollars = euroRates('USD'), inEuros = euroRates('EUR')
  inDollars.protection.by['3M'].years.forEach((year, index) => near(year.values[0]!, -inEuros.protection.by['3M'].years[index].values[0]!, 0.051, year.label))
  const [eur, usd] = inDollars.yields['3M'].series.map((line) => line.points.at(-1)!.value)
  near(inDollars.protection.by['3M'].today, usd - eur, 0.051, 'today')
})

test('the rate moves are shaded, and the years without one are not', () => {
  const spans = euroOverview('USD').policy
  for (const [date] of stepsOf('EUR').slice(1)) assert.equal(spans.filter((span) => span.from <= date && date <= span.to).length, 1, date)
  for (const still of ['2013-06-01', '2015-06-01', '2018-01-01', '2021-01-01', '2026-01-15']) assert.ok(!spans.some((span) => span.from <= still && still <= span.to), still)
})

test('stated effects stand in order inside each stated move, in every year', () => {
  for (const [name, stated] of [...Object.entries(EURO_COMPANIES.stated), ...Object.entries(OIL_COMPANIES.stated)]) {
    for (const group of new Set(stated.map((row) => row.group))) {
      const rows = stated.filter((row) => row.group === group)
      const values = rows.map((row) => row.marks[0].value), up = [...values].sort((a, b) => a - b)
      assert.ok([up, [...up].reverse()].some((order) => order.join() === values.join()), `${name}, ${group}`)
    }
  }
})

test('sales flow from home to company to place without loss', () => {
  const { stages, nodes, flows } = EURO_COMPANIES.sellsWhere
  for (const stage of stages) near(sum(nodes.filter((node) => node.stage === stage.key).map((node) => node.value)), EURO_SALES_TOTAL, 1e7, stage.name)
  near(sum(flows.map((flow) => flow.value)), EURO_SALES_TOTAL, 1e7, 'flows')
})

test('shares when something moved: every covered company, up months and down months counted', () => {
  for (const { moved, exposures } of [EURO_COMPANIES, OIL_COMPANIES]) {
    assert.deepEqual(new Set(moved.rows.map((row) => row.key)), new Set(exposures.map((row) => row.key)))
    const gaps = moved.rows.slice(0, 5).map((row) => row.marks[1].value - row.marks[0].value)
    assert.ok(gaps.some((gap) => gap > 0) && gaps.some((gap) => gap < 0), 'the first five hold both sides')
    assert.ok(moved.up > 10 && moved.down > 10 && moved.up + moved.down <= 120, `${moved.up} and ${moved.down}`)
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

test('returns by period are the changes of the price', () => {
  for (const grade of GRADES) {
    const { returns, price, facts } = oilOverview(grade)
    const year = facts.find((fact) => fact.key === 'change-1Y')!.value as { number: number }
    assert.equal(returns.at(-1)!.value, year.number)
    for (const [key, range] of [['1M', '1M'], ['3M', '3M']]) assert.equal(returns.find((row) => row.key === key)!.value, price.asTraded.ranges.find((item) => item.key === range)!.changes[0].value)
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
  for (const producers of [GOLD_SUPPLY.producers, WHEAT_SUPPLY.producers]) for (const { rows, places } of Object.values(producers)) {
    const total = sum(rows.map((row) => row.value!))
    assert.ok(total < 100, `${total}`)
    assert.ok(rows.at(-1)!.basis!.startsWith(`${total.toFixed(1)}%`), rows.at(-1)!.basis)
    assert.deepEqual(places.map((place) => place.value), rows.map((row) => row.value))
  }
  for (const regions of Object.values(OIL_SUPPLY.producers)) {
    assert.ok(sum(regions.map((region) => region.value)) < 100)
    for (const region of regions) near(sum(region.countries.map((country) => country.value)), region.value, 0.01, region.name)
  }
  assert.equal(OIL_SUPPLY.producers.output.find((region) => region.name === 'Gulf')!.value, 26.9)
})

test('a forecast is held against what the balance shows, and only a finished year has a miss', () => {
  const use = OIL_SUPPLY.balance.eia.series[1].points
  const known = [...OIL_SUPPLY.editions.world.past.map((line) => [line.key, line.final] as const), ...OIL_SUPPLY.editions.world.open.map((year) => [year.key, year.now] as const)]
  for (const [key, final] of known) {
    const year = use.filter((point) => point.date.startsWith(key)).map((point) => point.value)
    near(final, sum(year) / year.length, 0.051, key)
  }
  for (const line of WHEAT_SUPPLY.editions.world.past) near(line.final, WHEAT_SUPPLY.balance.series[0].points.find((point) => point.date === `${Number(line.key) + 1}-06`)!.value, 0.51, line.label)
  for (const { past, open } of [OIL_SUPPLY, GOLD_SUPPLY, WHEAT_SUPPLY].flatMap((page) => Object.values(page.editions))) {
    for (const line of past) { assert.equal(Math.abs(line.path.at(-1)!.value), 0); assert.ok(line.key < '2026') }
    assert.ok(open.length > 0 && open.every((year) => year.key >= '2026'))
  }
})

test('gold bought by each buyer adds up to all that is used', () => {
  for (const quarter of GOLD_SUPPLY.demand.tonnes) assert.equal(sum(known(quarter.values)), quarter.total)
  const { total, mined, share, rows } = GOLD_SUPPLY.aboveGround
  assert.equal(sum(rows.map((row) => row.value!)), total)
  assert.equal(mined, GOLD_SUPPLY.editions.world.past.at(-1)!.final)
  near(share, (mined / total) * 100, 0.051, 'a year of mining')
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

test('the lanes of one start all say how low they went, or all how high', () => {
  for (const { key, lanes } of OIL_ECONOMY.travel) {
    const way = lanes[0].peak.after.split(',')[0]
    assert.equal(way, key === '2020' ? 'lowest' : 'highest')
    for (const lane of lanes) {
      assert.ok(lane.peak.after.startsWith(`${way}, after `), `${lane.name}: ${lane.peak.after}`)
      assert.equal(lane.peak.value, Math[way === 'lowest' ? 'min' : 'max'](...lane.points.map((point) => point.value)))
      assert.ok(way === 'lowest' ? lane.peak.value < 100 : lane.peak.value > 100, `${lane.name} since ${key}`)
    }
  }
})

test('one period, one change of the euro: the chart, the ranking and the fund’s return start on one day', () => {
  for (const reader of READERS) {
    const page = euroOverview(reader)
    const shown = page.rate.pair ?? { ranges: rangesFor([{ key: 'rate', label: 'Rate', points: rateBetween('USD', 'EUR') }], ['1Y', '5Y', '10Y'], PRICE_CHANGE) }
    for (const period of ['1Y', '5Y', '10Y']) {
      const change = shown.ranges.find((range) => range.key === period)!.changes[0].value
      for (const fund of page.funds) near(fund.periods[period].currency, change, 0.051, `${fund.name} in ${reader}, ${period}`)
      if (page.rate.pair && page.others[period]) near(page.others[period].rows.find((row) => row.key === reader)!.value!, change, 0.011, `ranking in ${reader}, ${period}`)
      if (page.others[period]) near(page.others[period].basket, page.rate.basket.ranges.find((range) => range.key === period)!.changes[0].value, 0.011, `basket, ${period}`)
    }
  }
})

test('a fund returns the same with payouts here and on its own page', () => {
  const years = euroOverview('EUR').funds[0].years
  const totals = (currency: string, of: (year: (typeof years)[number]) => number) => {
    const columns = QAWLD_EXPOSURE.currency[currency].find((view) => view.key === 'plain')!.columns
    assert.equal(columns.length, 10)
    for (const column of columns) near(of(years.find((year) => year.key === column.key)!), column.total!, 0.11, `QAWLD in ${currency}, ${column.label}`)
  }
  totals('USD', (year) => year.values[0]!)
  totals('EUR', (year) => year.total!)
  // Interest is counted: a bond fund gives more than its price says.
  assert.ok(euroOverview('USD').funds[1].periods['10Y'].atHome.change > 5)
})

test('who sells oil or fuel says so in its revenue', () => {
  for (const row of OIL_COMPANIES.exposures) assert.equal(Boolean(row.revenue), /Producer|Refiner|Pipelines/.test(row.sector), row.name)
})
