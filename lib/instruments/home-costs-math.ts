/**
 * What a home costs against renting it, and what letting it returns. The only place where this is worked out: the
 * backend sends figures and starting values, and the reader changes them. No words, no React, and every rate a
 * fraction (0.03 for 3%). The cases that the backend works out in two other ways are in
 * `tests/fixtures/home-costs-cases.json`.
 */

/** The figures of one home. `price` in money, or 100 where all is counted in % of the price. */
export type Home = {
  price: number
  /** A year of rent over the price, in the first year. */
  rent: number
  /** Paid with own money, over the price. 1 without a loan. */
  own: number
  buying: number
  selling: number
  /** A year, over the value at the start of that year. */
  upkeep: number
  insurance: number
  yearlyTax: number
  /** A year, over the price paid. They move with rents. */
  fees: number
  loanRate: number
  loanYears: number
  taxOnGains: number
  /** Whether who pays less in a month invests what is left. */
  investsDifference: boolean
}

/** How the years go. `value` and `rent` are 1 in the year of buying; `invested` is the return in the year that starts then. */
export type Years = { value: (year: number) => number; rent: (year: number) => number; invested: (year: number) => number }

/** The same change every year. */
export const steady = (homePrices: number, rents: number, invested: number): Years => ({
  value: (year) => (1 + homePrices) ** year, rent: (year) => (1 + rents) ** year, invested: () => invested,
})

/** What a loan takes each month: the same amount, until it is paid. */
export function loanOf(home: Pick<Home, 'price' | 'own' | 'loanRate' | 'loanYears'>) {
  const amount = home.price * (1 - home.own), rate = home.loanRate / 12, months = 12 * home.loanYears
  const payment = amount <= 0 ? 0 : rate === 0 ? amount / months : (amount * rate) / (1 - (1 + rate) ** -months)
  return { amount, rate, months, payment }
}

/** The years of a loan: what is owed at the end of each, and the interest and the payments in it. */
function loanYears(home: Home, years: number) {
  const { amount, rate, months, payment } = loanOf(home), owed = [amount], interest: number[] = [], paid: number[] = []
  let left = amount
  for (let year = 0; year < years; year++) {
    let cost = 0, sum = 0
    for (let month = year * 12; month < (year + 1) * 12; month++) {
      if (month >= months) { left = 0; continue }
      cost += left * rate
      sum += payment
      left = left * (1 + rate) - payment
    }
    if ((year + 1) * 12 >= months) left = 0
    owed.push(left)
    interest.push(cost)
    paid.push(sum)
  }
  return { owed, interest, paid }
}

/** Money that does not come back, from the day of buying to the end of a year. */
export type Spent = { interest: number; upkeep: number; insurance: number; yearlyTax: number; fees: number; buying: number; selling: number; rent: number }
/** At the end of each year from 0, the day of buying: what each has left when the home is sold then. */
export type Compared = { owner: number[]; renter: number[]; spent: Spent[] }

export function compare(home: Home, path: Years, years: number): Compared {
  const { price, own, buying, selling, taxOnGains } = home, loan = loanOf(home), { owed, interest } = loanYears(home, years)
  let ownerPot = 0, ownerPaid = 0, renterPot = price * (own + buying), renterPaid = renterPot
  const spent: Spent = { interest: 0, upkeep: 0, insurance: 0, yearlyTax: 0, fees: 0, buying: price * buying, selling: 0, rent: 0 }
  const came: Compared = { owner: [], renter: [], spent: [] }
  const close = (year: number) => {
    const value = price * path.value(year)
    came.owner.push(value * (1 - selling) - owed[year] - taxOnGains * Math.max(0, ownerPot - ownerPaid) + ownerPot)
    came.renter.push(renterPot - taxOnGains * Math.max(0, renterPot - renterPaid))
    came.spent.push({ ...spent, selling: value * selling })
  }
  close(0)
  for (let year = 0; year < years; year++) {
    const value = price * path.value(year), rent = (price * home.rent * path.rent(year)) / 12, fees = price * home.fees * path.rent(year)
    const costs = (value * (home.upkeep + home.insurance + home.yearlyTax) + fees) / 12, grows = (1 + path.invested(year)) ** (1 / 12)
    for (let month = year * 12; month < (year + 1) * 12; month++) {
      ownerPot *= grows
      renterPot *= grows
      const more = (month < loan.months ? loan.payment : 0) + costs - rent
      if (!home.investsDifference) continue
      if (more > 0) { renterPot += more; renterPaid += more } else { ownerPot -= more; ownerPaid -= more }
    }
    spent.interest += interest[year]
    spent.upkeep += value * home.upkeep
    spent.insurance += value * home.insurance
    spent.yearlyTax += value * home.yearlyTax
    spent.fees += fees
    spent.rent += rent * 12
    close(year + 1)
  }
  return came
}

/** How much more the owner has than the renter at the end of the last year. */
const ahead = (home: Home, path: Years, years: number) => { const { owner, renter } = compare(home, path, years); return owner[years] - renter[years] }

/** Where a measure is zero, between two values. Null when it has the same sign at both: there is then none, or no single one. */
export function zeroOf(measure: (value: number) => number, low: number, high: number): number | null {
  const from = measure(low), to = measure(high)
  if (from === 0 && to === 0) return null
  if (from === 0) return low
  if (to === 0) return high
  if (!(from < 0 ? to > 0 : to < 0)) return null
  let a = low, b = high
  for (let step = 0; step < 100; step++) {
    const middle = (a + b) / 2, at = measure(middle)
    if (at === 0) return middle
    if (at < 0 === from < 0) a = middle; else b = middle
  }
  return (a + b) / 2
}

export const LONGEST = 30
/** The first year from which the owner has more in every year to the thirtieth. Null when the renter has as much or more then. */
export function aheadFrom(home: Home, path: Years): { year: number | null; /** In some year, if not to the end. */ ever: boolean } {
  const { owner, renter } = compare(home, path, LONGEST), more = owner.map((value, year) => value > renter[year])
  const last = more.lastIndexOf(false)
  return { year: last === LONGEST ? null : last + 1, ever: more.includes(true) }
}

/** The year of rent, over the price, at which both have the same. */
export const evenRent = (home: Home, path: Years, years: number) => zeroOf((rent) => ahead({ ...home, rent }, path, years), 0, 1)
/** How far on both sides, and by how much at a time, a change in home prices is looked for. */
const FARTHEST = 0.5, APART = 0.005
/** The change in home prices nearest to `from` at which a measure is nothing. It can rise and fall, as costs move with the price too, so its two ends alone do not tell. */
export function nearestZero(measure: (change: number) => number, from: number): number | null {
  const within = (change: number) => Math.min(FARTHEST, Math.max(-FARTHEST, change))
  for (let away = 0; from + away < FARTHEST || from - away > -FARTHEST; away += APART) {
    const over = zeroOf(measure, within(from + away), within(from + away + APART)), under = zeroOf(measure, within(from - away - APART), within(from - away))
    if (over !== null && under !== null) return over - from < from - under ? over : under
    if (over !== null || under !== null) return over ?? under
  }
  return null
}
const rising = (path: Years, change: number): Years => ({ ...path, value: (year) => (1 + change) ** year })
/** The yearly change in home prices at which both have the same, the nearest to `from`. */
export const evenHomePrices = (home: Home, path: Years, years: number, from: number) => nearestZero((change) => ahead(home, rising(path, change), years), from)

/* ---------- Letting ---------- */

/** What is of letting alone. The price, the rent, the rates and the other costs are the home's. */
export type Letting = {
  own: number
  buying: number
  upkeep: number
  /** The rent of all that is let, over that of the whole home: 1, or the rooms. */
  share: number
  emptyMonths: number
  /** Over the rent that comes in. */
  management: number
  taxOnRent: number
  /** The rate at which a loss comes off the tax on a salary. 0 where it does not. */
  lossOff: number
  taxOnGain: number
}

export type LetYear = { rent: number; empty: number; upkeep: number; insurance: number; yearlyTax: number; fees: number; management: number; /** After costs. */ net: number; tax: number; back: number; payments: number; left: number }
/** `put`: own money on the first day. `flows`: what goes in and comes out, from that day to the sale. */
export type Let = { put: number; years: LetYear[]; flows: number[] }

export function letHome(home: Home, letting: Letting, path: Years, years: number): Let {
  const { price, selling } = home, { owed, interest, paid } = loanYears({ ...home, own: letting.own }, years), put = price * (letting.own + letting.buying)
  const each = Array.from({ length: years }, (_, year): LetYear => {
    const value = price * path.value(year), rent = price * home.rent * path.rent(year) * letting.share, empty = (rent * letting.emptyMonths) / 12
    const upkeep = value * letting.upkeep, insurance = value * home.insurance, yearlyTax = value * home.yearlyTax, fees = price * home.fees * path.rent(year), management = letting.management * (rent - empty)
    const net = rent - empty - upkeep - insurance - yearlyTax - fees - management
    // Where a loss does not come off the salary, the interest does not come off the rent.
    const taxed = letting.lossOff > 0 ? net - interest[year] : net
    const tax = letting.taxOnRent * Math.max(0, taxed), back = letting.lossOff * Math.max(0, -taxed)
    return { rent, empty, upkeep, insurance, yearlyTax, fees, management, net, tax, back, payments: paid[year], left: net - tax + (letting.lossOff > 0 ? back : 0) - paid[year] }
  })
  const flows = [-put, ...each.map(({ left }) => left)], sold = price * path.value(years) * (1 - selling)
  flows[years] += sold - owed[years] - letting.taxOnGain * Math.max(0, sold - price * (1 + letting.buying))
  return { put, years: each, flows }
}

/**
 * Every x above zero at which the sum of `terms[power] * x ** power` is nothing. The first term and the last are not zero.
 *
 * There are as many as the terms change sign, or fewer. Divided by a power between two terms of unlike signs, the sum
 * turns only where another one is nothing, whose terms change sign once less: between two turns there is one place or none.
 */
function placesOf(terms: readonly number[]): number[] {
  let sign = Math.sign(terms[0])
  const change = terms.findIndex((term) => { const turned = Math.sign(term) === -sign; if (term !== 0) sign = Math.sign(term); return turned })
  if (change < 0) return []
  // Cauchy's bounds: nearer to zero the first term outweighs all the others, and further out the last one does.
  const largest = Math.max(...terms.map(Math.abs)), least = 1 / (1 + largest / Math.abs(terms[0])), most = 1 + largest / Math.abs(terms[terms.length - 1])
  // Above 1 it is divided by the highest power, so that it stays a number.
  const sum = (x: number) => (x <= 1 ? terms.reduceRight((all, term) => all * x + term, 0) : terms.reduce((all, term) => all / x + term, 0))
  const turns = placesOf(terms.map((term, power) => term * (power - change + 0.5))).filter((x) => x > least && x < most), edges = [least, ...turns, most]
  return [...new Set(edges.slice(1).flatMap((edge, at) => zeroOf(sum, edges[at], edge) ?? []))]
}
/** The yearly rate at which the flows are worth nothing today, however large or small. Null where there is none, or more than one. */
export function returnOf(flows: readonly number[]): number | null {
  const some = flows.flatMap((flow, year) => (flow === 0 ? [] : [year])), places = some.length ? placesOf(flows.slice(some[0], some[some.length - 1] + 1)) : []
  return places.length === 1 ? 1 / places[0] - 1 : null
}
const sumOf = (flows: readonly number[]) => flows.reduce((sum, flow) => sum + flow, 0)
/** What there is in the place of a yearly rate: `all`, less than nothing came back after the first money; `several`, no one rate fits. Null where there is a rate. */
export const withoutRate = (flows: readonly number[]): 'all' | 'several' | null => (returnOf(flows) !== null ? null : sumOf(flows.slice(1)) < 0 ? 'all' : 'several')
/** Less came back than was put in, over all the years. */
export const lostMoney = (flows: readonly number[]) => sumOf(flows) < 0
/** The yearly change in home prices at which what comes back is what was put in, the nearest to `from`. */
export const evenLetting = (home: Home, letting: Letting, path: Years, years: number, from: number) => nearestZero((change) => sumOf(letHome(home, letting, rising(path, change), years).flows), from)

/* ---------- Past years ---------- */

/** A whole year of a country. `price` and `rent` are indexes. Rates are fractions, and null where there is none: 0% is a rate. */
export type PastYear = { year: number; price: number; rent: number; loanRate: number | null; bondYield: number | null }

/** For how long the money is in the bonds of one year. */
export const BOND_YEARS = 10
/**
 * Bought in a past year. The rent of the first year is that of today, moved back as rents and prices moved until `now`, the newest figure of both indexes.
 * The loan keeps its first rate; a ten-year bond is repaid after ten years and bought again. Null where a bond that is bought before the home is sold has no yield.
 */
export function boughtIn(years: ReadonlyMap<number, PastYear>, bought: number, home: Home, now: { price: number; rent: number }, held: number): { home: Home; path: Years } | null {
  const first = years.get(bought), yields: number[] = []
  if (!first) return null
  for (let after = 0; after < held; after += BOND_YEARS) {
    const own = years.get(bought + after)?.bondYield ?? null
    if (own === null) return null
    yields.push(own)
  }
  const at = (year: number) => years.get(bought + year) ?? first
  return {
    home: { ...home, rent: (home.rent * (first.rent / now.rent)) / (first.price / now.price), loanRate: first.loanRate ?? 0, own: first.loanRate === null ? 1 : home.own },
    path: { value: (year) => at(year).price / first.price, rent: (year) => at(year).rent / first.rent, invested: (year) => yields[Math.floor(year / BOND_YEARS)] },
  }
}
/** A year, of the same money in the bonds alone. */
export const bondsOver = (path: Years, years: number) => Array.from({ length: years }, (_, year) => 1 + path.invested(year)).reduce((product, one) => product * one, 1) ** (1 / years) - 1
