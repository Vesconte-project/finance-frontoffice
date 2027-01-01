import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { aheadFrom, bondsOver, boughtIn, compare, evenHomePrices, evenLetting, evenRent, letHome, loanOf, lostMoney, nearestZero, returnOf, steady, withoutRate, zeroOf, type Home, type Letting, type PastYear, type Years } from '../lib/instruments/home-costs-math'

/** The same file as in the backend, which works each case out in two other ways. */
type Case = {
  name: string
  years: number
  input: Record<string, number | null>
  letting: Record<string, number> & { byRoom: { emptyMonths: number; upkeep: number } }
  past?: { bought: number; prices: Record<string, number>; rents: Record<string, number>; loanRates: Record<string, number | null>; bondYields: Record<string, number>; now: { price: number; rent: number } }
  expected: {
    buying: { owner: number[]; renter: number[]; payment: number; lost: Record<string, number>; sameRent: number | null; sameHomePrices?: number | null; ownerMoreFrom?: number | null }
    letting: { firstYear: Record<string, number>; flows: number[]; returnOnOwnMoney: number | null; noReturn: 'less_than_nothing' | 'no_single_rate' | null; nothingLostAt?: number | null }
  }
}
const { cases } = JSON.parse(readFileSync('tests/fixtures/home-costs-cases.json', 'utf8')) as { cases: Case[] }
const of = (percent: number | null) => (percent ?? 0) / 100

function read({ input: i, letting: l, past, years: held }: Case): { home: Home; letting: Letting; path: Years; past: { years: Map<number, PastYear>; bought: number } | null } {
  const byRoom = l.let_by_room === 1, loan = i.loan_rate !== null
  const home: Home = {
    price: i.price!, rent: of(i.rent), own: loan ? of(i.own_money) : 1, buying: of(i.cost_of_buying), selling: of(i.cost_of_selling), upkeep: of(i.upkeep), insurance: of(i.insurance), yearlyTax: of(i.yearly_tax),
    fees: of(i.building_fees), loanRate: of(i.loan_rate), loanYears: i.loan_years!, taxOnGains: of(i.tax_on_gains), investsDifference: i.invests_difference === 1,
  }
  const letting: Letting = {
    own: loan ? of(l.own_money) : 1, buying: of(l.cost_of_buying), upkeep: of(byRoom ? l.byRoom.upkeep : i.upkeep), share: byRoom ? l.rooms * of(l.room_rent) : 1, emptyMonths: byRoom ? l.byRoom.emptyMonths : l.empty_months,
    management: of(l.management), taxOnRent: of(l.tax_on_rent), lossOff: l.loss_off_salary === 1 ? of(l.salary_tax) : 0, taxOnGain: of(l.tax_on_gain),
  }
  if (!past) return { home, letting, path: steady(of(i.home_prices), of(i.rents), of(i.invested)), past: null }
  const years = new Map(Object.keys(past.prices).map(Number).map((year) => [year, { year, price: past.prices[year], rent: past.rents[year], loanRate: past.loanRates[year] == null ? null : of(past.loanRates[year]), bondYield: past.bondYields[year] == null ? null : of(past.bondYields[year]) }]))
  // The loan of the past is there only where its rate is.
  const was = boughtIn(years, past.bought, home, past.now, held)!
  return { home: was.home, letting: { ...letting, own: was.home.own === 1 ? 1 : letting.own }, path: was.path, past: { years, bought: past.bought } }
}

for (const one of cases) test(`the case "${one.name}" comes to what the backend works out`, () => {
  const { home, letting, path } = read(one), { buying, letting: let_ } = one.expected, within = one.input.price! >= 100_000 ? 0.01 : 1e-6
  const near = (value: number | null, expected: number | null, most: number, what: string) => (expected === null ? assert.equal(value, null, what) : assert.ok(value !== null && Math.abs(value - expected) <= most, `${what}: ${value}, not ${expected}`))
  const came = compare(home, path, one.years)
  assert.equal(came.owner.length, buying.owner.length)
  buying.owner.forEach((value, year) => near(came.owner[year], value, within, `owner, year ${year}`))
  buying.renter.forEach((value, year) => near(came.renter[year], value, within, `renter, year ${year}`))
  near(loanOf(home).payment, buying.payment, within, 'payment')
  const { interest, upkeep, insurance, yearlyTax, fees, rent, buying: bought, selling } = came.spent[one.years]
  Object.entries({ interest, upkeep, insurance, yearly_tax: yearlyTax, building_fees: fees, rent, cost_of_buying: bought, cost_of_selling: selling }).forEach(([key, value]) => near(value, buying.lost[key], within, key))
  // The cases have the rent of today, also in the past.
  const today = one.past ? of(one.input.rent) / home.rent : 1, even = evenRent(home, path, one.years)
  near(even === null ? null : even * today * 100, buying.sameRent, 1e-6, 'the same rent')
  if ('sameHomePrices' in buying) { const same = evenHomePrices(home, path, one.years, path.value(1) - 1); near(same === null ? null : same * 100, buying.sameHomePrices!, 1e-6, 'the same home prices') }
  if ('ownerMoreFrom' in buying) assert.equal(aheadFrom(home, path).year, buying.ownerMoreFrom)

  const rented = letHome(home, letting, path, one.years), [first] = rented.years
  const year = { rent: first.rent, empty: first.empty, upkeep: first.upkeep, insurance: first.insurance, yearly_tax: first.yearlyTax, building_fees: first.fees, management: first.management, net: first.net, tax: first.tax, back: first.back, payments: first.payments, left: first.left }
  Object.entries(year).forEach(([key, value]) => near(value, let_.firstYear[key], within, `first year, ${key}`))
  near((first.rent / home.price) * 100, let_.firstYear.yearOfRent, 1e-6, 'year of rent')
  near((first.net / (home.price * (1 + letting.buying))) * 100, let_.firstYear.afterCosts, 1e-6, 'after costs')
  let_.flows.forEach((value, at) => near(rented.flows[at], value, within, `flow ${at}`))
  const rate = returnOf(rented.flows)
  near(rate === null ? null : rate * 100, let_.returnOnOwnMoney, 1e-6, 'return')
  assert.equal(withoutRate(rented.flows), let_.noReturn && ({ less_than_nothing: 'all', no_single_rate: 'several' } as const)[let_.noReturn])
  if ('nothingLostAt' in let_) { const nothing = evenLetting(home, letting, path, one.years, path.value(1) - 1); near(nothing === null ? null : nothing * 100, let_.nothingLostAt!, 1e-6, 'nothing lost') }
})

const HOME: Home = { price: 1000, rent: 0.05, own: 1, buying: 0, selling: 0, upkeep: 0, insurance: 0, yearlyTax: 0, fees: 0, loanRate: 0, loanYears: 30, taxOnGains: 0, investsDifference: true }

test('on the day of buying the renter still has what the owner paid', () => {
  const { owner, renter } = compare({ ...HOME, own: 0.2, buying: 0.05, selling: 0.06 }, steady(0, 0, 0), 1)
  assert.equal(owner[0], 1000 * 0.94 - 800)
  assert.equal(renter[0], 250)
})

test('without interest or growth the owner is ahead by the rent not paid', () => {
  const { owner, renter } = compare(HOME, steady(0, 0, 0), 3)
  owner.forEach((value, year) => assert.ok(Math.abs(value - renter[year] - 50 * year) < 1e-9))
})

test('the owner has more from the first year after which it is so to the end, and not before', () => {
  assert.deepEqual(aheadFrom(HOME, steady(0, 0, 0)), { year: 1, ever: true })
  // Ahead at first, behind at the end: there is no year from which it holds.
  const turns: Years = { ...steady(0, 0, 0), value: (year) => (year < 10 ? 1 + year / 100 : 0.01) }
  assert.deepEqual(aheadFrom({ ...HOME, rent: 0 }, turns), { year: null, ever: true })
  assert.deepEqual(aheadFrom({ ...HOME, rent: 0 }, steady(-0.01, 0, 0)), { year: null, ever: false })
})

test('a measure that never crosses zero, or is zero everywhere, has no single place', () => {
  assert.equal(zeroOf((x) => x * x + 1, -1, 1), null)
  assert.equal(zeroOf(() => 0, 0, 1), null)
  assert.ok(Math.abs(zeroOf((x) => x - 0.25, 0, 1)! - 0.25) < 1e-12)
  assert.equal(zeroOf((x) => x, 0, 1), 0)
})

test('more lost than was put in has no yearly return', () => {
  assert.equal(returnOf([-100, -10, -50]), null)
  assert.deepEqual([withoutRate([-100, -10, -50]), withoutRate([-100, 0, 50])], ['all', null])
  // Something came back, if less than was put in.
  assert.deepEqual([returnOf([-100, 60, -20]), withoutRate([-100, 60, -20])], [null, 'several'])
  // More came back than went in after the first day, and yet no one rate fits.
  const odd = [-15, ...Array.from({ length: 19 }, (_, year) => 0.38 + (3.11 * year) / 18), -4.92]
  assert.equal(returnOf(odd), null)
  assert.equal(withoutRate(odd), 'several')
  assert.deepEqual([lostMoney([-100, 0, 50]), lostMoney([-100, 0, 150])], [true, false])
  assert.ok(Math.abs(returnOf([-100, 0, 121])! - 0.1) < 1e-9)
})

test('the one yearly return is found however large or small it is', () => {
  const near = (flows: number[], rate: number) => { const found = returnOf(flows); assert.ok(found !== null && Math.abs(found - rate) < 1e-9 * (1 + Math.abs(rate)), `${flows}: ${found}`); assert.equal(withoutRate(flows), null) }
  near([-2600, 60233.33], 60233.33 / 2600 - 1)
  near([-1, 11], 10)
  near([-1, 5_000_000], 4_999_999)
  near([-2, 0, 2 * 400 ** 2], 399)
  // Less than a hundredth of what was put in came back.
  near([-100, 0.5], -0.995)
  near([-1000, 0, 0.001], -0.999)
  // Nothing put in, or nothing back: no rate at all, and an end to the search.
  for (const flows of [[0, 500, 600], [-100, 0], [0, 0], [], [-1e-9, -5, 1e9, -1]]) assert.equal(returnOf(flows), null, String(flows))
  // Three rates fit, and none of them is the one: two within -99% and 1,000% with one beyond, one within with two beyond, and three within.
  const fitting = (...rates: number[]) => rates.reduce((flows, rate) => [...flows, 0].map((flow, at) => flow - (1 + rate) * (flows[at - 1] ?? 0)), [-1])
  for (const rates of [[0.1, 0.5, 20], [0.1, 15, 20], [0.1, -0.995, 20], [0.1, 0.2, 0.3]]) assert.equal(returnOf(fitting(...rates)), null, String(rates))
  assert.equal(withoutRate(fitting(0.1, 0.5, 20)), 'several')
  for (const rate of [0.1, 20, -0.995]) near(fitting(rate), rate)
  // The flows turn three times, and still only one rate fits.
  near([-100, 60, -20, 100], 1 / 0.8583260609987315 - 1)
  // Put in a year later, as nothing was needed on the first day.
  near([0, -10, 500], 49)
})

test('a past home has its own first loan rate, and bonds are bought again after ten years', () => {
  const years = new Map(Array.from({ length: 21 }, (_, at) => [2000 + at, { year: 2000 + at, price: 50 + at * 2.5, rent: 100, loanRate: at === 0 ? 0.07 : 0.01, bondYield: at < 10 ? 0.05 : 0.01 }]))
  const was = boughtIn(years, 2000, { ...HOME, own: 0.2, loanRate: 0.03 }, { price: 125, rent: 125 }, 20)!
  assert.equal(was.home.loanRate, 0.07)
  // Of today a rent is 5% of the price: rents were 100/125 of it, and prices 50/125.
  assert.ok(Math.abs(was.home.rent - 0.1) < 1e-12)
  assert.equal(was.path.value(20), 2)
  assert.deepEqual([0, 9, 10, 19].map(was.path.invested), [0.05, 0.05, 0.01, 0.01])
  assert.ok(Math.abs(bondsOver(was.path, 20) - (Math.sqrt(1.05 * 1.01) - 1)) < 1e-12)
  assert.equal(boughtIn(years, 1990, HOME, { price: 125, rent: 125 }, 10), null)
})

test('of a crossing on each side, the nearer is given', () => {
  const between = (one: number, other: number) => nearestZero((change) => (change - one) * (change - other), 0.02)!
  assert.ok(Math.abs(between(0.018, 0.0235) - 0.018) < 1e-9)
  assert.ok(Math.abs(between(0.0165, 0.0215) - 0.0215) < 1e-9)
})

test('of two changes in home prices at which both have the same, the one nearest to the reader’s is given', () => {
  const home: Home = { price: 100, rent: 0.06, own: 0.2, buying: 0.045, selling: 0.05, upkeep: 0.01, insurance: 0.002, yearlyTax: 0.003, fees: 0, loanRate: 0.04, loanYears: 30, taxOnGains: 0, investsDifference: true }
  const at = (change: number) => steady(change, 0, 0.03), ahead = (change: number) => { const { owner, renter } = compare(home, at(change), 30); return owner[30] - renter[30] }
  // The owner is ahead at both ends of the search, and behind between them.
  assert.ok(ahead(-0.5) > 0 && ahead(-0.03) < 0 && ahead(0.02) > 0)
  const near = evenHomePrices(home, at(0.02), 30, 0.02)!, far = evenHomePrices(home, at(-0.4), 30, -0.4)!
  assert.ok(near > -0.03 && near < 0.02 && far < -0.03)
  for (const found of [near, far]) assert.ok(Math.abs(ahead(found)) < 1e-6)
})

test('a bond yield of 0% or below is one, and a home whose bonds have none cannot be worked out', () => {
  const NOW = { price: 100, rent: 100 }, flat = (yields: Record<number, number | null>) => new Map(Array.from({ length: 21 }, (_, at): [number, PastYear] => [2000 + at, { year: 2000 + at, price: 100, rent: 100, loanRate: 0, bondYield: at in yields ? yields[at] : 0.05 }]))
  const was = (yields: Record<number, number | null>, held = 20) => boughtIn(flat(yields), 2000, { ...HOME, own: 0.2 }, NOW, held)
  assert.deepEqual([0, 9, 10, 19].map(was({ 0: 0, 10: 0 })!.path.invested), [0, 0, 0, 0])
  assert.deepEqual([0, 9, 10, 19].map(was({ 0: -0.005, 10: 0 })!.path.invested), [-0.005, -0.005, 0, 0])
  assert.equal(bondsOver(was({ 0: 0, 10: 0 })!.path, 20), 0)
  // A loan at 0% is a loan.
  assert.deepEqual([was({})!.home.own, was({})!.home.loanRate], [0.2, 0])
  assert.deepEqual([was({ 0: 0, 10: null }), was({ 0: null, 10: 0 })], [null, null])
  // Sold after ten years, no second bond is bought.
  assert.ok(was({ 0: 0, 10: null }, 10))
})
