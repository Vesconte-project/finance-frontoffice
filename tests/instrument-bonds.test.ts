import assert from 'node:assert/strict'
import test from 'node:test'
import { REAL, US } from '../lib/instruments/examples/bonds'
import { INFLATION_12M } from '../lib/instruments/examples/economy'
import * as credit from '../lib/instruments/examples/credit'
import * as yields from '../lib/instruments/examples/yields'
import type { StudyView } from '../lib/instruments/study'
import { identityView } from '../lib/instruments/identity-view'
import type { InstrumentIdentity } from '../lib/instruments/view'
import { disagreements } from './instrument-agreement'

const near = (a: number, b: number, room = 0.0101) => assert.ok(Math.abs(a - b) <= room, `${a} is not ${b}`)
const last = <T>(items: readonly T[]) => items[items.length - 1]
const sum = (values: readonly number[]) => values.reduce((all, value) => all + value, 0)
const readingOf = (view: StudyView, key: string) => last(view.measures.find((measure) => measure.key === key)!.points).value
const seenAs = (identity: InstrumentIdentity, chosen: Record<string, string>) => ({ ...identity, ...identityView(identity, new URLSearchParams(chosen)) })

test('government bonds say the same on the band, the readings and every tab', () => {
  const { OVERVIEW, CURVE, STOCKS, IDENTITY, MONTHS } = yields
  for (const line of Object.entries(OVERVIEW.studies).map(([key, view]) => ({ key, ...view }))) {
    const identity = seenAs(IDENTITY, { maturity: line.key })
    assert.deepEqual(disagreements({ identity, series: line.series, ranges: line.ranges, connections: OVERVIEW.connections[line.key] }), [])
    const now = last(line.series[0].points).value
    assert.equal(CURVE.terms.find((row) => row.key === line.key)!.yield, now)
    assert.equal(last(CURVE.kinds[0].history).values[line.key], now)
    assert.equal(OVERVIEW.places[line.key].find((place) => place.key === 'united-states')!.yield, now)
    assert.equal(STOCKS.paying.yields[line.key], now)
  }
  // The readings follow the maturity chosen, agree with the other tabs, and add up.
  for (const [term, view] of Object.entries(OVERVIEW.studies)) {
    const now = STOCKS.paying.yields[term], curve = last(CURVE.kinds[0].history).values
    near(readingOf(view, 'slope'), now - curve[term === '2y' ? '3m' : '2y']!)
    near(last(OVERVIEW.extra.germany[term].series.points).value, now - OVERVIEW.places[term].find((place) => place.key === 'germany')!.yield)
    if (term !== '2y') {
      near(readingOf(view, 'real'), last(CURVE.kinds[1].history).values[term]!)
      near(readingOf(view, 'real') + readingOf(view, 'expected'), now)
    }
  }
  const { points } = OVERVIEW.studies['2y'].measures.find((measure) => measure.key === 'real')!
  for (const { date, value } of points) near(value + INFLATION_12M.find((point) => point.date === date)!.value, last(US['2y'].filter((point) => point.date.startsWith(date))).value)
  for (const item of OVERVIEW.pay) {
    const row = CURVE.terms.find((found) => found.key === item.key)!
    near(item.earns, row.yield * 10 * (item.key === '3m' ? 1 / 4 : 1), 0.0051)
    assert.equal(item.month, row.month)
    const line = OVERVIEW.studies[item.key]
    if (line) near(item.week, row.yield - line.series[0].points.find((point) => point.date === '2026-12-11')!.value, 0.0051)
  }
  // The date a reader presses has its own curve, and so has the last close.
  assert.deepEqual(CURVE.field.curves.map((item) => item.date), CURVE.field.dates)
  assert.ok(CURVE.field.dates.includes(CURVE.field.opens))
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
  for (const views of Object.values(STOCKS.earnings)) for (const view of Object.values(views)) {
    near(view.gap, last(view.earnings.points).value - view.against)
    assert.equal(view.against, last(STOCKS.nominal.points).value)
    assert.equal(view.gapDate, last(STOCKS.nominal.points).date)
  }
})

test('corporate bonds say the same on the band, the readings and every tab', () => {
  const { OVERVIEW, REFINANCING, IDENTITY } = credit
  for (const line of Object.entries(OVERVIEW.studies).map(([key, view]) => ({ key, ...view }))) {
    const identity = seenAs(IDENTITY, { grade: line.key })
    assert.deepEqual(disagreements({ identity, series: line.series, ranges: line.ranges, connections: OVERVIEW.connections[line.key] }), [])
    const part = OVERVIEW.earned[0].parts.find((item) => item.grade === line.series[0].label)!
    assert.equal(part.spread, last(line.series[0].points).value)
    near(part.total, REFINANCING.yields[line.key])
    near(REFINANCING.renewing[line.key].all[0].now, REFINANCING.yields[line.key])
  }
  for (const date of OVERVIEW.earned) for (const part of date.parts) near(part.total, part.government + part.spread)
  const years = REFINANCING.due.all.bonds
  for (const [at, grade] of (['investment', 'high-yield'] as const).entries()) {
    const view = OVERVIEW.studies[grade], sold = view.measures.find((measure) => measure.key === 'new')!.points
    near(readingOf(view, 'yield'), REFINANCING.yields[grade])
    near(readingOf(view, 'due'), ((years[0].amounts[grade] + years[1].amounts[grade]) / sum(years.map((year) => year.amounts[grade]))) * 100, 0.051)
    // The month under way is not a whole one yet.
    const whole = REFINANCING.issuance.filter((month) => !month.partial)
    assert.equal(last(sold).date, last(whole).month)
    near(last(sold).value, sum(whole.slice(-12).map((month) => month.grades[at])), 1e6)
    assert.equal(readingOf(view, 'banks'), last(REFINANCING.banks.large).net)
  }
  for (const firsts of Object.values(OVERVIEW.history)) for (const { bins, months } of Object.values(firsts)) assert.equal(sum(bins.map((bin) => bin.count)), months)
})

test('debt due adds up by quality, by sector and by company; new bonds by quality and by use', () => {
  const { REFINANCING, COMPANIES_TAB } = credit
  for (const debts of ['bonds', 'loans']) REFINANCING.due.all[debts].forEach((year, index) => {
    const sectors = Object.entries(REFINANCING.due).filter(([key]) => key !== 'all').map(([, due]) => due[debts][index].total)
    near(sum(sectors), year.total, 1e6)
  })
  for (const due of Object.values(REFINANCING.due)) for (const years of Object.values(due)) for (const year of years) {
    near(sum(Object.values(year.amounts)), year.total, 1e6)
    // What we cover never reads as the whole: the rows are part of it, and it is part of the market.
    const listed = sum(year.companies.map((row) => row.value!))
    assert.ok(year.companies.every((row) => row.value! > 0))
    assert.ok(year.companies.length <= year.covered.companies)
    if (year.companies.length === year.covered.companies) near(listed, year.covered.amount, 1e6)
    else assert.ok(listed < year.covered.amount)
    assert.ok(year.covered.amount < year.total)
    near(year.covered.share, (year.covered.amount / year.total) * 100, 0.051)
  }
  for (const rows of Object.values(REFINANCING.added)) for (const row of rows) assert.ok(row.asked > row.coupon, `${row.name}: a new bond costs more, or there is nothing to add`)
  for (const month of REFINANCING.issuance) near(sum(month.grades), sum(month.uses), 1.1e8)
  for (const fund of COMPANIES_TAB.funds) near(sum(fund.mix!), 100, 0.05)
  for (const issuer of COMPANIES_TAB.issuers) assert.match(issuer.name, /^Qa /)
})

test('shares and bonds disagree only beyond the quality group’s own move', () => {
  const { COMPANIES_TAB, OVERVIEW } = credit
  const from: Record<string, string> = { '1M': '2026-11-18', '3M': '2026-09-18', '1Y': '2025-12-18' }
  for (const [grade, moves] of Object.entries(COMPANIES_TAB.groups)) for (const [period, move] of Object.entries(moves)) {
    const points = OVERVIEW.studies[grade].series[0].points
    near(move, last(points).value - points.find((point) => point.date === from[period])!.value)
  }
  for (const period of Object.keys(from)) {
    const apart = COMPANIES_TAB.issuers.filter((issuer) => issuer.moves[period].apart)
    for (const issuer of COMPANIES_TAB.issuers) near(issuer.moves[period].own, issuer.moves[period].spread - COMPANIES_TAB.groups[issuer.grade][period])
    // The rule the page writes is the whole rule: every company past both limits and with opposite signs is listed.
    const least = COMPANIES_TAB.least[period]
    for (const issuer of COMPANIES_TAB.issuers) {
      const { price, own, counts, apart: listed } = issuer.moves[period]
      assert.equal(counts, Math.abs(price) >= least.price && Math.abs(own) >= least.own, issuer.name)
      assert.equal(listed, counts && price * own > 0, issuer.name)
    }
    // Not one market move seen many times: both kinds of disagreement are there.
    assert.equal(new Set(apart.map(({ moves }) => Math.sign(moves[period].own))).size, 2)
  }
})

test('the largest days of a yield say since when, and are larger than any lately', () => {
  for (const [side, terms] of Object.entries(yields.STOCKS.jumps)) for (const [term, { since, size }] of Object.entries(terms)) {
    const points = term === 'real' ? REAL['10y'] : US[term as '2y' | '10y'], days = points.filter(({ date }) => date >= '2025').map(({ value }) => value)
    assert.equal(String(since), points[0].date.slice(0, 4))
    const moves = days.slice(1).map((value, index) => (value - days[index]) * (side === 'up' ? 1 : -1)).sort((a, b) => b - a).slice(0, 25)
    assert.ok(Math.abs(size) > sum(moves) / moves.length, `${side} ${term}`)
  }
})

test('extra yield by company lists the two ends of its own group', () => {
  const { COMPANIES_TAB } = credit
  for (const [grade, sectors] of Object.entries(COMPANIES_TAB.paying)) for (const [sector, view] of Object.entries(sectors)) {
    const group = COMPANIES_TAB.issuers.filter((issuer) => issuer.grade === grade && (sector === 'all' || issuer.sector === sector)).map((issuer) => issuer.spread).sort((a, b) => b - a)
    assert.equal(view.of, group.length)
    const top = view.rows.length - view.lowest
    assert.deepEqual(view.rows.map((row) => row.value), [...group.slice(0, top), ...(view.lowest ? group.slice(-view.lowest) : [])])
  }
})

test('in 2020 the curve fell to its low as it did: near zero to a year, half a percent at ten, one at thirty', () => {
  const low = (term: keyof typeof US) => Math.min(...US[term].filter(({ date }) => date >= '2020' && date < '2021').map(({ value }) => value))
  for (const [term, from, to] of [['3m', 0.01, 0.2], ['1y', 0.01, 0.2], ['2y', 0.08, 0.15], ['10y', 0.5, 0.55], ['30y', 1, 1.2]] as const) assert.ok(low(term) >= from && low(term) <= to, `${term}: ${low(term)}`)
  assert.equal(Math.min(...US['10y'].map(({ value }) => value)), low('10y'))
})
