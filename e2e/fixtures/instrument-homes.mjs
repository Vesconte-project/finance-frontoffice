/**
 * Invented starts of buying, renting and letting a home, as the backend sends them at `/home-costs` of a country. No figure
 * here is a real one. The countries are those of `instrument-property.mjs`:
 *
 * - `qa-homes`        an average price, a loan rate, and every past year from 1978, with loans from 1984
 * - `qa-homes-asked`  the same without rents: no past year
 * - `qa-homes-few`    no price of a home and no loan rate: all in percent of the price, and the past without a loan
 * - `qa-homes-anew`   the first one with loan rates counted in another way from a month of four years, and not published for the whole of one
 * - `qa-homes-none`   no home prices at all; `-old` a backend that does not know the question; `-down` one that fails; `-late` answers after the page, as every other
 */
const LAST = 2025, round = (value, digits = 4) => Number(value.toFixed(digits)), quarter = (at, from) => `${from + Math.floor(at / 4)}-${String((at % 4) * 3 + 1).padStart(2, '0')}-01`

const assumed = (key, group, unit, value, low, high, step) => ({ key, group, unit, value, low, high, step, origin: value === null ? 'none' : 'assumption', figure: null, date: null, every: null, basis: null })
const published = (start, figure, value, apart, date, every) => ({ ...start, value, low: round(value - apart), high: round(value + apart), origin: 'figure', figure, date, every })
const starts = (price, loan, bonds) => [
  assumed('rent', 'home', 'percent', null, null, null, 0.1),
  price ? { ...published(assumed('price', 'home', 'money', null, null, null, 1000), 'average_home_price', price, price / 5, '2026-07-01', 'quarter'), step: 10_000 } : assumed('price', 'home', 'money', null, null, null, 1000),
  assumed('years', 'home', 'years', 10, 5, 20, 1), assumed('own_money', 'home', 'percent', 20, 10, 40, 5), assumed('home_prices', 'growth', 'percent', 2, 0, 4, 0.5),
  published(assumed('invested', 'growth', 'percent', 3, 1, 5, 0.25), 'ten_year_yield', bonds, 2, '2026-11-01', 'month'),
  loan ? published({ ...assumed('loan_rate', 'growth', 'percent', null, null, null, 0.25), loanKind: 'new_and_renegotiated' }, 'new_home_loan_rate', loan, 1, '2026-10-01', 'month') : assumed('loan_rate', 'growth', 'percent', null, null, null, 0.25),
  assumed('rents', 'growth', 'percent', 2, 0, 4, 0.5), assumed('invests_difference', 'growth', 'yes_no', 1, 0, 1, 1), assumed('upkeep', 'costs', 'percent', 1, 0.5, 2, 0.1), assumed('building_fees', 'costs', 'percent', 0, 0, 0.4, 0.1),
  assumed('cost_of_buying', 'costs', 'percent', 4.5, 2, 8, 0.5), assumed('cost_of_selling', 'costs', 'percent', 5, 2, 7, 0.5), assumed('yearly_tax', 'costs', 'percent', 0.3, 0, 1, 0.1), assumed('insurance', 'costs', 'percent', 0.2, 0.1, 0.4, 0.1),
  assumed('loan_years', 'costs', 'years', 30, 20, 30, 1), assumed('tax_on_gains', 'costs', 'percent', 0, 0, 28, 1),
]
const LETTING = [
  assumed('let_by_room', 'letting', 'yes_no', 0, 0, 1, 1), assumed('rooms', 'letting', 'rooms', 3, 2, 4, 1), assumed('room_rent', 'letting', 'percent', 50, 40, 60, 5), assumed('own_money', 'letting', 'percent', 30, 20, 100, 5),
  assumed('empty_months', 'letting', 'months', 1, 0, 3, 0.5), assumed('management', 'letting', 'percent', 0, 0, 10, 1), assumed('cost_of_buying', 'letting', 'percent', 5, 2, 10, 0.5), assumed('tax_on_rent', 'tax', 'percent', 25, 0, 40, 1),
  assumed('loss_off_salary', 'tax', 'yes_no', 0, 0, 1, 1), assumed('salary_tax', 'tax', 'percent', 40, 20, 50, 1), assumed('tax_on_gain', 'tax', 'percent', 0, 0, 25, 1),
]

/** Home prices by quarter from a year: they rise by turns fast and slow, and fall for some years. */
function indexFrom(first, swing) {
  let value = 20
  return Array.from({ length: (LAST + 1 - first) * 4 }, (_, at) => { if (at) value *= 1 + (0.032 + swing * Math.sin(at / 11)) / 4; return { date: quarter(at, first), value } })
}
const apart = (firsts, years) => firsts.reduce(({ count, free }, year) => (year >= free ? { count: count + 1, free: year + years } : { count, free }), { count: 0, free: -Infinity }).count
function changesOf(points) {
  return Array.from({ length: 30 }, (_, at) => at + 1).flatMap((years) => {
    const all = points.slice(0, points.length - years * 4).map(({ date, value }, at) => ({ change: round(100 * ((points[at + years * 4].value / value) ** (1 / years) - 1)), from: date, to: points[at + years * 4].date }))
    const separate = Math.floor((points.length - 1) / (years * 4)), by = [...all].sort((a, b) => a.change - b.change)
    return all.length && (years <= 10 || separate >= 2) ? [{ years, separate, windows: all.length, worst: by[0], best: by.at(-1), latest: all.at(-1) }] : []
  })
}
function historyOf(points, first, loans) {
  const mean = (year) => { const own = points.filter(({ date }) => date.startsWith(String(year))); return own.reduce((sum, { value }) => sum + value, 0) / own.length }, last = mean(LAST)
  const years = Array.from({ length: LAST + 1 - first }, (_, at) => {
    const year = first + at, inflation = round(3.2 + 5.5 * Math.cos(at / 7) * Math.exp(-at / 30), 1)
    return { year, price: round((100 * mean(year)) / last), rent: round(100 * 1.024 ** (year - LAST) * (1 + 0.05 * Math.sin(at / 5) - 0.05 * Math.sin((LAST - first) / 5))), loanRate: loans ? round(9.2 - at * 0.13 + Math.sin(at / 4)) : null, bondYield: round(7.6 - at * 0.11 + 0.8 * Math.sin(at / 4)), inflation, highInflation: inflation > 5 }
  })
  const loansFrom = first + 6, boughtIn = (held, from) => { const bought = years.map(({ year }) => year).filter((year) => year >= from && year + held <= LAST); return { separate: apart(bought, held), bought } }
  const holds = [5, 10, 20].map((held) => ({ years: held, ...boughtIn(held, loans ? loansFrom : first), inFull: boughtIn(held, first) })).filter(({ inFull }) => inFull.bought.length)
  for (const one of years) if (one.year < loansFrom) one.loanRate = null
  return { missing: null, from: first, to: LAST, now: { price: 103.2, priceDate: '2026-07-01', priceEvery: 'quarter', rent: 101.4, rentDate: '2026-10-01', rentEvery: 'month' }, rentsOf: 'people_who_already_rent', withLoan: loans, loans: loans ? [{ figure: 'earlier_home_loan_rate', kind: 'existing', from: loansFrom, to: 2002 }, { figure: 'new_home_loan_rate', kind: 'new_and_renegotiated', from: 2003, to: LAST }] : [], holds, years }
}
const runsOf = ({ years }) => years.filter(({ highInflation }) => highInflation).reduce((runs, { year, inflation }) => { const last = runs.at(-1); if (last?.to === year - 1) { last.to = year; if (inflation > last.highest) Object.assign(last, { highest: inflation, highestIn: year }) } else runs.push({ from: year, to: year, highest: inflation, highestIn: year }); return runs }, [])
/** The loan rates of a past, without those of some years: where they are counted in another way, and where nobody published the whole year. */
const ANEW = ['2005-09-01', '2007-01-01', '2007-10-01', '2017-07-01', '2019-04-01'], UNPUBLISHED = 1995
function withoutRates(history) {
  const turned = ANEW.map((date) => Number(date.slice(0, 4))), gone = new Set([...turned, UNPUBLISHED])
  const years = history.years.map((one) => (gone.has(one.year) ? { ...one, loanRate: null, noLoanRate: one.year === UNPUBLISHED ? 'not_published' : 'counted_anew' } : one))
  const loans = history.loans.flatMap((one) => years.filter(({ year, loanRate }) => loanRate !== null && year >= one.from && year <= one.to).reduce((runs, { year }) => { const last = runs.at(-1); if (last?.to === year - 1) last.to = year; else runs.push({ ...one, from: year, to: year }); return runs }, []))
  const holds = history.holds.map((one) => { const bought = one.bought.filter((year) => !gone.has(year)); return { ...one, bought, separate: apart(bought, one.years) } })
  return { ...history, years, loans, holds, breaks: [{ figure: 'new_home_loan_rate', breaks: ANEW }] }
}
const NO_PAST = { missing: 'no_rents', from: null, to: null, now: null, rentsOf: null, withLoan: false, loans: [], holds: [], years: [] }

/** `price`: of an average home. `loan`: the rate of new loans. `rents`: whether they are known, and so the past. */
export function homeCostsAnswer(id, name, { price = null, loan = null, bonds = 3.1, first = 1978, swing = 0.09, rents = true, inflationApart = true, anew = false }) {
  const points = indexFrom(first, swing), known = rents ? historyOf(points, first, loan !== null) : NO_PAST, history = anew ? withoutRates(known) : known, buying = starts(price, loan, bonds), source = (provider, attribution, figures, ours = null) => ({ provider, attribution, figures, ours, updatedOn: null })
  const past = rents ? ['home_history'] : []
  // The inflation of past years has a name of its own, or as before that of all that a past year rests on.
  const inflationOf = inflationApart ? 'home_inflation' : 'home_history'
  return {
    instrument: { id, kind: 'country', name }, knownFrom: '2026-12-27', knownOn: null, missing: null, currency: 'EUR', buying, letting: LETTING, byRoom: { emptyMonths: 1.5, upkeep: 1.3 },
    investments: [{ key: 'government_bonds', value: bonds, origin: 'figure', date: '2026-11-01', missing: null }, ...['shares', 'savings'].map((key) => ({ key, value: null, origin: 'none', date: null, missing: 'no_source' }))],
    kinds: [{ key: 'house', price: 100, rent: 100 }, { key: 'flat', price: 75, rent: 85 }, { key: 'room', price: 45, rent: 50 }],
    averagePrice: price ? { value: price, currency: 'EUR', per: 'home', homes: 'existing', price: 'sold', date: '2026-07-01', every: 'quarter', late: false } : { value: 2140, currency: 'EUR', per: 'square metre', homes: 'open_market', price: 'appraised', date: '2026-07-01', every: 'quarter', late: false },
    averageRent: price ? { value: 1105, currency: 'EUR', per: 'home', homes: 'recent_tenancies', date: '2025-01-01', every: 'year', late: false } : null,
    homePrices: { missing: null, from: points[0].date, to: points.at(-1).date, every: 'quarter', changes: changesOf(points) },
    inflation: rents ? { missing: null, above: 5, from: first, to: LAST, latest: { year: LAST, value: history.years.at(-1).inflation }, runs: runsOf(history) } : { missing: 'no_source', above: 5, from: null, to: null, latest: null, runs: [] }, history,
    sources: [
      source('qa_offices', 'Source: Qa Offices, prices of homes and rents, from national sources.', ['average_home_price', ...(price ? ['average_rent'] : []), 'home_price_changes', ...past], ['home_price_changes', ...past]),
      source('qa_bank', 'Source: Qa Bank, bank interest rates.', ['ten_year_yield', ...(loan ? ['new_home_loan_rate'] : []), ...past], past.length ? past : null),
      ...(rents ? [source('qa_statistics', 'Source: Qa Statistics, prices of what people buy.', ['inflation_runs', inflationOf], ['inflation_runs', inflationOf])] : []),
    ].map(({ updatedOn, ours, ...rest }) => ({ ...rest, ...(ours ? { ours } : {}), ...(updatedOn ? { updatedOn } : {}) })),
  }
}

const COUNTRIES = {
  'qa-homes-asked': { price: 412_000, loan: 3.9, bonds: 3.4, first: 1992, rents: false },
  'qa-homes-anew': { price: 260_000, loan: 3.2, anew: true },
  'qa-homes-few': { inflationApart: false, first: 1996, swing: 0.12 },
}
/** What the backend answers, or null for another question. */
export function instrumentHomesFixture(id, slug, name, query) {
  if (slug === 'qa-homes-old') return { status: 404, body: { detail: 'Not Found' } }
  if (slug === 'qa-homes-down') return { status: 500, body: { detail: 'fixture failure' } }
  if (query.has('known_on') && query.get('known_on') < '2026-12-27') return { status: 404, body: { detail: { code: 'not_known', knownFrom: '2026-12-27' } } }
  const body = homeCostsAnswer(id, name, COUNTRIES[slug] ?? { price: 260_000, loan: 3.2 })
  const none = { missing: 'no_home_prices', currency: null, averagePrice: null, averageRent: null, homePrices: { missing: 'no_source', from: null, to: null, every: null, changes: [] }, history: { ...NO_PAST, missing: 'no_home_prices' }, sources: [] }
  return { status: 200, body: slug.startsWith('qa-homes-none') ? { ...body, ...none } : body }
}
