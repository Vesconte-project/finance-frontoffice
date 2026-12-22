import assert from 'node:assert/strict'
import test from 'node:test'
import * as credit from '../lib/qa/instruments/credit'
import * as yields from '../lib/qa/instruments/yields'
import { identityView } from '../lib/instruments/identity-view'
import type { InstrumentIdentity } from '../lib/instruments/view'
import { disagreements } from './instrument-agreement'

const near = (a: number, b: number, room = 0.0101) => assert.ok(Math.abs(a - b) <= room, `${a} is not ${b}`)
const last = <T>(items: readonly T[]) => items[items.length - 1]
const sum = (values: readonly number[]) => values.reduce((all, value) => all + value, 0)
const numberOf = (facts: readonly { key: string; value: object }[], key: string) => (facts.find((fact) => fact.key === key)!.value as { number: number }).number
const seenAs = (identity: InstrumentIdentity, chosen: Record<string, string>) => ({ ...identity, ...identityView(identity, new URLSearchParams(chosen)) })

test('government bonds say the same on the band, the facts and every tab', () => {
  const { OVERVIEW, CURVE, STOCKS, IDENTITY, MONTHS } = yields
  for (const line of OVERVIEW.maturities) {
    const identity = seenAs(IDENTITY, { maturity: line.key })
    assert.deepEqual(disagreements({ identity, series: [line.series], ranges: line.ranges, connections: OVERVIEW.connections }), [])
    const now = last(line.series.points).value
    assert.equal(CURVE.terms.find((row) => row.key === line.key)!.yield, now)
    assert.equal(last(CURVE.kinds[0].history).values[line.key], now)
    assert.equal(OVERVIEW.places[line.key].find((place) => place.key === 'united-states')!.yield, now)
    assert.equal(STOCKS.paying.yields[line.key], now)
  }
  const ten = numberOf([{ key: 'ten', value: { number: IDENTITY.value!.value! } }], 'ten')
  near(numberOf(OVERVIEW.facts, 'slope'), ten - numberOf(OVERVIEW.facts, '2y'))
  near(numberOf(OVERVIEW.facts, 'slope'), last(OVERVIEW.slopes[0].series.points).value)
  near(numberOf(OVERVIEW.facts, 'extra'), ten - OVERVIEW.places['10y'].find((place) => place.key === 'germany')!.yield)
  near(numberOf(OVERVIEW.facts, 'real'), last(CURVE.kinds[1].history).values['10y']!)
  for (const month of MONTHS) for (const [term, changes] of Object.entries(month.changes)) {
    assert.equal(changes.length, month.days.length)
    near(sum(changes), month.total[term])
    assert.ok(month.events.every((event) => month.days.includes(event.date)))
  }
})

test('a yield above every country is fixed to a home currency at no cost at home', () => {
  for (const place of yields.OVERVIEW.places['10y']) {
    if (place.key === 'united-states') assert.equal(place.kept.USD, place.yield)
    if (place.group === 'euro') assert.equal(place.kept.EUR, place.yield)
  }
})

test('the curve’s arithmetic holds: rises cost price, the longest most, and counts add up', () => {
  const { CURVE, STOCKS } = yields
  for (const rows of Object.values(CURVE.fall)) rows.forEach((row, index) => assert.ok(row.value < (index ? rows[index - 1].value : 0)))
  for (const rows of Object.values(CURVE.cushion)) rows.forEach((row, index) => assert.ok(row.value > 0 && (index === 0 || row.value < rows[index - 1].value)))
  for (const measure of CURVE.field.measures) for (const row of measure.rows) assert.equal(row.length, CURVE.field.dates.length)
  for (const [measure, terms] of Object.entries(STOCKS.paying.bins)) for (const [term, bins] of Object.entries(terms)) {
    // Every company is in one bar, the ones that pay nothing in their own; the coloured part is the count said.
    assert.equal(sum(bins.map((bin) => bin.count)) + STOCKS.paying.none[measure], STOCKS.paying.counted)
    const line = STOCKS.paying.yields[term], count = STOCKS.paying.above[measure][term]
    assert.equal(sum(bins.map((bin) => bin.past ?? (bin.from >= line ? bin.count : 0))), count)
    assert.equal(STOCKS.paying.companies.filter((company) => company.values[measure] > line).length, count)
  }
  for (const views of Object.values(STOCKS.earnings)) for (const view of Object.values(views)) near(view.gap, last(view.earnings.points).value - last(STOCKS.nominal.points).value)
})

test('corporate bonds say the same on the band, the facts and every tab', () => {
  const { OVERVIEW, REFINANCING, IDENTITY } = credit
  for (const line of Object.values(OVERVIEW.spreads)) {
    const identity = seenAs(IDENTITY, { grade: line.key })
    assert.deepEqual(disagreements({ identity, series: [line.series], ranges: line.ranges, connections: OVERVIEW.connections }), [])
    const part = OVERVIEW.earned[0].parts.find((item) => item.grade === line.label)!
    assert.equal(part.spread, last(line.series.points).value)
    near(part.total, REFINANCING.yields[line.key])
    near(REFINANCING.renewing[line.key].all[0].now, REFINANCING.yields[line.key])
  }
  for (const date of OVERVIEW.earned) for (const part of date.parts) near(part.total, part.government + part.spread)
  assert.equal(numberOf(OVERVIEW.facts, 'ig'), last(OVERVIEW.spreads.investment.series.points).value)
  near(numberOf(OVERVIEW.facts, 'yield'), REFINANCING.yields['high-yield'])
  assert.equal(numberOf(OVERVIEW.facts, 'place'), OVERVIEW.history['high-yield']['1973'].lower)
  for (const firsts of Object.values(OVERVIEW.history)) for (const { bins, months } of Object.values(firsts)) assert.equal(sum(bins.map((bin) => bin.count)), months)
  const years = REFINANCING.due.all.bonds
  near(numberOf(OVERVIEW.facts, 'due'), years[0].total + years[1].total, 1e6)
  near(numberOf(OVERVIEW.facts, 'new'), sum(last(REFINANCING.issuance).grades), 1e6)
})

test('debt due adds up by quality, by sector and by company; new bonds by quality and by use', () => {
  const { REFINANCING, COMPANIES_TAB } = credit
  for (const debts of ['bonds', 'loans']) REFINANCING.due.all[debts].forEach((year, index) => {
    const sectors = Object.entries(REFINANCING.due).filter(([key]) => key !== 'all').map(([, due]) => due[debts][index].total)
    near(sum(sectors), year.total, 1e6)
  })
  for (const due of Object.values(REFINANCING.due)) for (const years of Object.values(due)) for (const year of years) {
    near(sum(Object.values(year.amounts)), year.total, 1e6)
    near(sum(year.companies.map((row) => row.value!)), year.total, 1.01e8)
    assert.ok(year.companies.every((row) => row.value! >= 0))
  }
  for (const month of REFINANCING.issuance) near(sum(month.grades), sum(month.uses), 1.1e8)
  for (const fund of COMPANIES_TAB.funds) near(sum(fund.mix!), 100, 0.05)
  for (const issuer of COMPANIES_TAB.issuers) assert.match(issuer.name, /^Qa /)
})
