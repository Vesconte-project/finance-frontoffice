import { instrumentCountriesFixture } from './instrument-countries.mjs'
import { instrumentHomesFixture } from './instrument-homes.mjs'
import { instrumentRegionsFixture } from './instrument-regions.mjs'

/**
 * Invented property and costs, as the backend sends them: lines of `/study` of a country and the figures of all of them in
 * `/v1/instruments/values`. No figure here is a real one. The rest of each page is of another invented country.
 *
 * - `country:qa-homes`       every line; a fall that was made up; a month without all loans; a quarter without its three months
 * - `country:denmark`        as the first one, with the types of loans in the months that the source publishes for that country, few of the last ten years; `country:czechia` too, after the page
 * - `country:qa-homes-one`   as the first one, with one month alone of the types of loans
 * - `country:qa-homes-few`   prices alone, for less than 20 years, not back at their first high; offices by month, without homes; an average price per square metre, as appraised; public investment without the EU
 * - `country:qa-homes-none`  no line of homes, and not among the countries beside each other
 * - `country:qa-homes-plain` as the first one, for its regions (`instrument-regions.mjs`, which has those of all of them)
 * - `country:qa-homes-asked` as the first one, with what is asked for vacant homes by region, and a rate of new loans with the commissions in it, alone
 * - `country:qa-homes-rents` as the first one, with a year of rent by place
 * - `country:qa-homes-anew`  as the first one, with past loan rates counted in another way (`instrument-homes.mjs`)
 * - `country:qa-homes-old`   a backend that does not know the lines; `-down` one that fails; `-late` and `-none-late` answer after the page; `country:portugal` too, with regions, whose place the site keeps by its name; `country:spain` too, with the average price of `-few`
 */
const PERCENT = { kind: 'percent', currency: null }, EUR = { kind: 'money-compact', currency: 'EUR' }, LATE_MS = 3_000
const LONG = { 6: '6M', 12: '1Y', 60: '5Y', 120: '10Y', 240: '20Y' }
const round = (value, digits = 4) => Number(value.toFixed(digits)) || 0
const moved = (date, months) => new Date(Date.UTC(Number(date.slice(0, 4)), Number(date.slice(5, 7)) - 1 + months, 1)).toISOString().slice(0, 10)
const every = (from, to, step) => { const dates = []; for (let date = from; date <= to; date = moved(date, step)) dates.push(date); return dates }
/** The last date before a stretch without figures and the first one after it. */
const holesOf = (points, step) => points.flatMap(({ date }, at) => (at > 0 && moved(points[at - 1].date, step) !== date ? [{ from: points[at - 1].date, to: date }] : []))
const line = (key, name, title, points, step) => ({ key, name, ...(title ? { title } : {}), points, holes: holesOf(points, step) })

function rangesOf(series, unit, lengths) {
  const own = series[0].points, first = own[0].date, last = own.at(-1).date
  return [...lengths, null].flatMap((months) => {
    const from = months === null ? first : moved(last, -months)
    if (months !== null && from <= first) return []
    const changes = series.flatMap(({ key, points }) => {
      const start = points.find(({ date }) => date === from), end = points.find(({ date }) => date === last)
      return start && end ? [{ series: key, value: round(unit === 'points' ? end.value - start.value : (end.value / start.value - 1) * 100), unit, from, to: last, basis: null }] : []
    })
    return [{ key: months === null ? 'All' : LONG[months], from, changes }]
  })
}
/** Each fall from a high to the lowest quarter before it was as high again, the deepest first. */
function fallsOf(points) {
  const falls = [], last = points.at(-1).date
  let high = points[0], low = null
  const close = (recovered) => { if (low) falls.push({ from: high.date, low: low.date, change: round((low.value / high.value - 1) * 100), recovered, ...(recovered ? {} : { until: last }) }) }
  for (const point of points) {
    if (point.value >= high.value) { close(point.date); high = point; low = null } else if (!low || point.value < low.value) low = point
  }
  close(null)
  return falls.sort((a, b) => a.change - b.change).slice(0, 5)
}
const headOf = (id, name) => ({ id, kind: 'country', name })
function studyOf({ id, name, key, rhythm, unit, series, ranges, measures = [], figures, ours, attribution, sent = series, ...more }) {
  const last = series[0].points.at(-1)
  return {
    instrument: headOf(id, name), value: { value: last.value, unit: more.valued ?? unit, date: last.date, says: key }, missing: null, change: null, unit, series: sent, ranges, measures, pending: [],
    every: rhythm, title: `Qa ${key}, in millions of euros`, line: key, lines: [], knownOn: null, sources: [{ provider: 'qa', attribution, figures, ours }], ...more,
  }
}

export const homePricesAnswer = (id, name, { real, nominal, base = '2010', attribution }) => {
  const series = [line(id, name, null, real, 3), line('house_price_index', null, `House prices before inflation: ${name}`, nominal, 3)], falls = fallsOf(real)
  return studyOf({ id, name, key: 'house_price_index_real', rhythm: 'quarter', basis: 'after_inflation', unit: { kind: 'index', currency: null, base }, series, ranges: rangesOf(series, 'percent', [6, 12, 60, 120, 240]), falls, fallsSince: real[0].date, figures: ['house_price_index_real', 'falls', 'house_price_index'], ours: ['falls'], attribution })
}
export const loanRatesAnswer = (id, name, { own, all, area, attribution }) => {
  const series = [line(id, name, null, own, 1), line('home_loan_rate', null, `Interest rate of all home loans still being repaid: ${name}`, all, 1), line('euro_area', null, 'Interest rate of home loans: euro area, changing composition', area, 1)]
  return studyOf({ id, name, key: 'new_home_loan_rate', rhythm: 'month', unit: PERCENT, series, ranges: rangesOf(series, 'points', [6, 12, 60, 120]), figures: ['new_home_loan_rate', 'home_loan_rate', 'euro_area'], ours: [], attribution })
}
/** The euro area comes over the months of the country's own line, and no further. */
export const loanTypesAnswer = (id, name, { own, area, attribution }) => {
  // One month is no line: its figure comes without one.
  if (own.length === 1) return studyOf({ id, name, key: 'new_home_loans_variable', rhythm: 'month', unit: PERCENT, series: [{ points: own }], ranges: [], figures: ['new_home_loans_variable'], ours: [], attribution, sent: [] })
  const series = [line(id, name, null, own, 1), line('euro_area', null, 'Share of the amount of home loans agreed in the month whose rate is variable or fixed for up to a year: euro area, changing composition', area.filter(({ date }) => date >= own[0].date && date <= own.at(-1).date), 1)]
  return studyOf({ id, name, key: 'new_home_loans_variable', rhythm: 'month', unit: PERCENT, series, ranges: rangesOf(series, 'points', [6, 12, 60, 120]), figures: ['new_home_loans_variable', 'euro_area'], ours: [], attribution })
}
export const incomesAnswer = (id, name, { points, attribution }) => studyOf({
  id, name, key: 'price_to_income', rhythm: 'year', basis: 'own_average', unit: { kind: 'index', currency: null }, series: [line(id, name, null, points.map(({ date, value }) => ({ date, value: round(value + 100) })), 12)], ranges: [{ key: 'All', from: points[0].date, changes: [] }],
  measures: [{ key: 'from_own_average', every: 'year', draw: 'line', unit: PERCENT, points, holes: holesOf(points, 12), place: null }], figures: ['price_to_income', 'from_own_average'], ours: ['from_own_average'], attribution,
})
export const loansAnswer = (id, name, { points, attribution }) => {
  const sums = new Map()
  for (const { date, value } of points) { const quarter = `${date.slice(0, 5)}${String(Math.floor((Number(date.slice(5, 7)) - 1) / 3) * 3 + 1).padStart(2, '0')}-01`; sums.set(quarter, [...(sums.get(quarter) ?? []), value]) }
  const quarters = [...sums].flatMap(([date, all]) => (all.length === 3 ? [{ date, value: all.reduce((sum, one) => sum + one, 0) }] : []))
  return studyOf({ id, name, key: 'new_home_loans', rhythm: 'month', unit: EUR, series: [line(id, name, null, points, 1)], ranges: [], measures: [{ key: 'quarter_sum', every: 'quarter', draw: 'line', unit: EUR, points: quarters, holes: holesOf(quarters, 3), place: null }], figures: ['new_home_loans', 'quarter_sum'], ours: ['quarter_sum'], attribution })
}
/** Prices of commercial property, and of homes to compare them with. `homes` null: a country without them. */
export const commercialAnswer = (id, name, { kind, rhythm, own, homes, averaged = false, base = '2015', attribution }) => {
  const step = STEPS[rhythm], series = [line(id, name, null, own, step), ...(homes ? [{ ...line('house_price_index', null, `House prices before inflation: ${name}`, homes, step), unit: { kind: 'index', currency: null, base: '2010' } }] : [])]
  // From the first period of both to the last one of both.
  const cut = (points) => points.filter(({ date }) => homes && date >= [own[0].date, homes[0].date].sort()[1] && date <= [own.at(-1).date, homes.at(-1).date].sort()[0])
  return studyOf({
    id, name, key: 'commercial_property_prices', rhythm, basis: 'current_prices', unit: { kind: 'index', currency: null, base }, series, ranges: rangesOf(series, 'percent', [12, 60, 120]), propertyKind: kind,
    ...(homes ? { sameStart: rangesOf(series.map((one) => ({ ...one, points: cut(one.points) })), 'percent', [12, 60, 120]) } : {}), figures: ['commercial_property_prices', ...(homes ? ['house_price_index'] : [])], ours: averaged ? ['house_price_index'] : [], attribution,
  })
}
/** The average price of homes, in money. `homePrice`: which homes, and how each got its price. */
export const averagePriceAnswer = (id, name, { homes, price, per, rhythm, currency = 'EUR', own, attribution }) => {
  const series = [line(id, name, null, own, STEPS[rhythm])]
  return studyOf({ id, name, key: 'average_home_price', rhythm, basis: 'current_prices', unit: { kind: 'money', currency, per }, series, ranges: rangesOf(series, 'percent', [12, 60, 120]), homePrice: { homes, price }, figures: ['average_home_price'], ours: [], attribution })
}
const STEPS = { month: 1, quarter: 3, half_year: 6, year: 12 }
/** How each figure that is a line of its own is sent, and what is drawn with it. */
const KWH = { kind: 'money', currency: 'EUR', per: 'kWh' }, LEVEL = { kind: 'index', currency: null }
const LINES = {
  public_investment: { rhythm: 'year', unit: PERCENT }, property_taxes: { rhythm: 'year', unit: PERCENT }, price_level: { rhythm: 'year', unit: LEVEL, basis: 'eu_average' }, price_level_housing: { rhythm: 'year', unit: LEVEL, basis: 'eu_average' },
  electricity_homes: { rhythm: 'half_year', unit: KWH, basis: 'taxes_included' }, electricity_companies: { rhythm: 'half_year', unit: KWH, basis: 'without_vat' }, gas_homes: { rhythm: 'half_year', unit: KWH, basis: 'taxes_included' },
}
export const figureAnswer = (key, id, name, { own, beside, attribution }) => {
  const { rhythm, unit, basis } = LINES[key], other = key === 'price_level' ? 'price_level_housing' : 'eu_average', series = [line(id, name, null, own, STEPS[rhythm]), ...(beside ? [line(other, null, `${key} beside`, beside, STEPS[rhythm])] : [])]
  return studyOf({ id, name, key, rhythm, ...(basis ? { basis } : {}), unit, series, ranges: rangesOf(series, unit === KWH ? 'percent' : 'points', [12, 60, 120]), figures: [key, ...(beside ? [other] : [])], ours: [], attribution })
}

/** `rows`: id, name, its change at the quarter that they share, or null for one without that quarter. */
export const othersAnswer = (rows, { quarter, on, attribution }) => ({
  instruments: rows.map(([id, name]) => headOf(id, name)), missing: null, every: null, dates: [on], knownOn: null, newestOfAll: quarter,
  rows: rows.map(([id, , value], at) => {
    // Half of them are a quarter ahead, where they stand elsewhere.
    const ahead = at % 2 === 0 && value !== null, date = value === null ? moved(quarter, -12) : ahead ? moved(quarter, 3) : quarter, newest = { date, value: value === null ? 500 : ahead ? round(-value) : value, from: moved(date, -120) }
    return { instrument: id, line: null, figure: 'house_price_index_real_10y', unit: PERCENT, every: 'quarter', basis: 'after_inflation', title: null, values: [newest.value], days: [date], starts: [newest.from], newest, ...(value === null ? { stopped: true } : { atNewestOfAll: { date: quarter, value, from: moved(quarter, -120) } }) }
  }),
  sources: [{ provider: 'qa', attribution, figures: ['house_price_index_real_10y'], ours: ['house_price_index_real_10y'] }],
})

/** Every country on one figure of its own, in its newest period. */
function listAnswer(figure, rows, { on, attribution }) {
  const { rhythm, unit, basis } = LINES[figure], period = rhythm === 'year' ? '2025-01-01' : '2026-01-01'
  return {
    instruments: rows.map(([id, name]) => headOf(id, name)), every: null, dates: [on], knownOn: null, newestOfAll: period,
    rows: rows.map(([id, , value]) => {
      const newest = { date: value === null ? moved(period, -STEPS[rhythm]) : period, value: value ?? 1 }
      return { instrument: id, line: null, figure, unit, every: rhythm, ...(basis ? { basis } : {}), title: figure, values: [newest.value], days: [newest.date], newest, ...(value === null ? {} : { atNewestOfAll: newest }) }
    }),
    sources: [{ provider: 'qa', attribution, figures: [figure] }],
  }
}

/* ---------- The invented countries ---------- */

const HOMES = 'Source: Qa Settlements, home prices, from national sources.', BANK = 'Source: Qa Bank, bank interest rates.', STATS = 'Source: Qa Statistics, prices over incomes (re-use with acknowledgement of the source).'
const LAST = '2026-04-01'
/** Up to a high in 2000, down by a third to 2012, and up since; the shorter one only falls and comes halfway back. */
const longLine = every('1988-01-01', LAST, 3).map((date, at) => ({ date, value: round(at <= 48 ? 98 + at : at <= 97 ? 146 - (at - 48) : 97 + (at - 97) * 2, 3) }))
const shortLine = every('2009-01-01', LAST, 3).map((date, at) => ({ date, value: round(at <= 30 ? 130 - at * 1.6 : 82 + (at - 30) * 0.5, 3) }))
const dearer = (points) => points.map(({ date, value }, at) => ({ date, value: round((value * (100 + at)) / 200, 3) }))
const rate = (from, size, seed) => every(from, '2026-10-01', 1).map((date, at) => ({ date, value: round(size + 1.6 * Math.sin(at / 40 + seed), 2) }))
/** A share that goes from one size to another, slowly at both ends. */
const share = (from, to) => every('2003-01-01', '2026-10-01', 1).map((date, at, all) => ({ date, value: round(to + ((from - to) * (1 + Math.cos((Math.PI * at) / (all.length - 1)))) / 2) }))
/** The months of the types of loans that the source publishes for Denmark: `from/to`, or one alone. The figures in them are invented, and go up and down as a few loans do. */
const PUBLISHED = '2003-01/2013-08 2013-12/2014-01 2014-07/2014-08 2014-12 2015-02 2015-05 2016-05/2016-09 2017-02 2017-04/2017-07 2017-10 2017-12/2018-03 2018-05 2018-08/2018-09 2019-02 2019-09/2019-12 2020-04/2020-05 2020-07 2020-10 2020-12/2021-03 2021-05 2021-07/2021-12 2022-11 2023-03 2024-01 2025-01 2025-06 2026-01 2026-06/2026-07'.split(' ').map((run) => run.split('/')).map(([from, to = from]) => [`${from}-01`, `${to}-01`])
const MONTHS_OF = {
  'country:denmark': (points) => points.filter(({ date }) => PUBLISHED.some(([from, to]) => date >= from && date <= to)).map(({ date, value }, at) => ({ date, value: round(value * 0.4 + 22 + 6 * Math.sin(at * 0.7)) })),
  'country:qa-homes-one': (points) => points.slice(-1),
}
MONTHS_OF['country:czechia'] = MONTHS_OF['country:denmark']
/** One line alone: that of the euro area is counted in another way. */
const withCommissions = (id, name) => { const series = [line(id, name, null, rate('2013-12-01', 3.9, 0.4), 1)]; return { ...studyOf({ id, name, key: 'new_home_loan_rate', rhythm: 'month', unit: PERCENT, series, ranges: rangesOf(series, 'points', [6, 12, 60, 120]), figures: ['new_home_loan_rate'], ours: [], attribution: BANK }), basis: 'commissions_included' } }
const ANSWERS = {
  house_price_index_real: (id, name, few) => homePricesAnswer(id, name, { real: few ? shortLine : longLine, nominal: dearer(few ? shortLine : longLine), attribution: HOMES }),
  new_home_loan_rate: (id, name, few) => (few ? null : id === 'country:qa-homes-asked' ? withCommissions(id, name) : loanRatesAnswer(id, name, { own: rate('2003-01-01', 2.7, 0), all: rate('2003-01-01', 2.6, 0.6).filter(({ date }) => date !== '2020-05-01'), area: rate('2003-01-01', 3.1, 0.2), attribution: BANK })),
  new_home_loans_variable: (id, name, few) => (few ? null : loanTypesAnswer(id, name, { own: (MONTHS_OF[id] ?? ((points) => points))(share(97.6, 12.3456)), area: share(44.9, 17.2), attribution: 'Source: Qa Bank series, risk assessment indicators (QAI).' })),
  price_to_income: (id, name, few) => (few ? null : incomesAnswer(id, name, { points: every('2000-01-01', '2025-01-01', 12).map((date, at) => ({ date, value: at === 25 ? 36.97 : round(10 * Math.sin(at / 4), 2) })), attribution: STATS })),
  new_home_loans: (id, name, few) => (few ? null : loansAnswer(id, name, { points: every('2003-01-01', '2026-10-01', 1).filter((date) => date !== '2015-02-01').map((date, at) => ({ date, value: 900e6 + at * 7e6 })), attribution: BANK })),
}
/** A slow wave around a size, by its step. */
const wave = (from, to, step, size, swing, seed = 0) => every(from, to, step).map((date, at) => ({ date, value: round(size + swing * Math.sin(at / 3 + seed), step === 6 ? 4 : 1) }))
const yearsOf = (size, swing, eu) => ({ own: wave('1995-01-01', '2025-01-01', 12, size, swing), beside: wave('1995-01-01', '2025-01-01', 12, eu, swing / 4, 1), attribution: COSTS })
const halvesOf = (size, swing, eu) => ({ own: wave('2007-07-01', '2026-01-01', 6, size, swing), beside: wave('2007-07-01', '2026-01-01', 6, eu, swing / 2, 1), attribution: COSTS })
const COSTS = 'Source: Qa Union Statistics.', FIGURES = { public_investment: yearsOf(3.4, 1.2, 3.6), property_taxes: yearsOf(0.6, 0.2, 0.9), electricity_homes: halvesOf(0.21, 0.04, 0.24), electricity_companies: halvesOf(0.12, 0.02, 0.15), gas_homes: halvesOf(0.09, 0.02, 0.1) }
const LEVELS = { own: wave('1995-01-01', '2025-01-01', 12, 84, 4), beside: wave('2022-01-01', '2025-01-01', 12, 79, 2), attribution: COSTS }
for (const [key, given] of Object.entries({ ...FIGURES, price_level: LEVELS })) ANSWERS[key] = (id, name, few) => (few ? (key === 'public_investment' ? figureAnswer(key, id, name, { ...given, beside: null }) : null) : figureAnswer(key, id, name, given))
ANSWERS.commercial_property_prices = (id, name, few) => commercialAnswer(id, name, few
  ? { kind: 'offices', rhythm: 'month', own: wave('1999-01-01', '2026-10-01', 1, 150, 40), homes: null, attribution: HOMES }
  : { kind: 'all', rhythm: 'year', averaged: true, own: every('2009-01-01', '2025-01-01', 12).map((date, at) => ({ date, value: round(110 + at * 2.5, 2) })), homes: every('2005-01-01', '2024-01-01', 12).map((date, at) => ({ date, value: round(90 + at * 7, 2) })), attribution: HOMES })
// The names of the sources are the real ones: how long they are is part of what is drawn.
const PRICED = 'Source: BIS, Detailed residential property prices (WS_DPP), from: '
ANSWERS.average_home_price = (id, name, few) => averagePriceAnswer(id, name, few || id === 'country:spain'
  ? { homes: 'open_market', price: 'appraised', per: 'square metre', rhythm: 'quarter', own: every('1995-01-01', LAST, 3).map((date, at) => ({ date, value: 700 + at * 13 })), attribution: PRICED + 'the ministry of Spain in charge of housing.' }
  : { homes: 'existing', price: 'sold', per: 'home', rhythm: 'month', own: every('1995-01-01', '2026-10-01', 1).filter((date) => date !== '2026-09-01').map((date, at) => ({ date, value: 90_000 + at * 1_100 })), attribution: PRICED + 'Statistics Netherlands (CBS).' })
/** The size of a figure in the first country of its list, and how far the last one with it is under that. */
const LISTED = { public_investment: [6, 4], property_taxes: [2.4, 2.4], price_level: [180, 120], price_level_housing: [200, 150], electricity_homes: [0.36, 0.27], electricity_companies: [0.25, 0.18], gas_homes: [0.2, 0.15] }
const listOf = (figure) => { const [most, fall] = LISTED[figure]; return OTHERS.filter(([id]) => id !== 'country:qa-homes-few').map(([id, name], at, all) => [id, name, id.endsWith('behind') ? null : round(most - (fall * at) / (all.length - 2), 4)]) }
const NAMES = { 'qa-homes': 'Qa Homes', 'qa-homes-few': 'Qa Few Homes', 'qa-homes-none': 'Qa No Homes', 'qa-homes-rents': 'Qa Rented Homes', 'qa-homes-asked': 'Qa Asked Homes', 'united-states': 'Qa Late Asked Homes', portugal: 'Qa Late Whole Homes', germany: 'Qa Late Few Homes', 'united-kingdom': 'Qa Late Rented Homes', 'qa-homes-old': 'Qa Old Homes', 'qa-homes-down': 'Qa Down Homes', 'qa-homes-late': 'Qa Late Homes', 'qa-homes-plain': 'Qa Plain Homes', 'qa-homes-none-late': 'Qa Late No Homes' }
const OTHERS = [['country:qa-homes', NAMES['qa-homes'], 61.5], ['country:qa-homes-few', NAMES['qa-homes-few'], -12.4], ...Array.from({ length: 39 }, (_, at) => [`country:qa-place-${at + 1}`, `Qa Place ${at + 1}`, round(96 - at * 3.1, 2)]), ['country:qa-place-stopped', 'Qa Place Stopped', null], ['country:qa-place-behind', 'Qa Place Behind', null]]
const FAILS = { 'qa-homes-old': { status: 422, body: { detail: 'No such line.' } }, 'qa-homes-down': { status: 500, body: { detail: 'fixture failure' } } }

// Under a real name: only of some countries does the site say that loans in their own money count.
Object.assign(NAMES, { denmark: 'Qa Behind Homes', czechia: 'Qa Late Behind Homes', spain: 'Qa Late Appraised Homes', 'qa-homes-one': 'Qa One Month Homes', 'qa-homes-anew': 'Qa Recounted Homes' })

/** The rest of a page is another country's, under its own name. */
export function restOf(id, name, end, query) {
  const came = instrumentCountriesFixture(`/v1/instruments/country:qa-north/${end}`, query)
  return came && { ...came, body: JSON.parse(JSON.stringify(came.body).replaceAll('"country:qa-north"', `"${id}"`).replaceAll('"Qa North"', `"${name}"`)) }
}

const isLate = (slug) => slug.endsWith('-late') || ['portugal', 'czechia', 'spain', 'united-states'].includes(slug)
/** What the backend answers on homes, or null for an address that is not here. */
export function instrumentPropertyFixture(path, query = new URLSearchParams()) {
  if (path === '/v1/instruments/values') {
    const figure = query.get('figures') ?? '', rows = figure === 'house_price_index_real_10y' ? OTHERS : Object.hasOwn(LISTED, figure) ? listOf(figure) : null
    return rows && { status: 200, body: rows === OTHERS ? othersAnswer(rows, { quarter: LAST, on: query.get('dates'), attribution: HOMES }) : listAnswer(figure, rows, { on: query.get('dates'), attribution: COSTS }) }
  }
  const [, sent = '', end] = path.match(/^\/v1\/instruments\/([^/]+)\/([\w-]+)$/) ?? [], id = decodeURIComponent(sent), slug = id.replace('country:', ''), key = query.get('line') ?? ''
  // Their companies are with those of the other countries.
  if (!Object.hasOwn(NAMES, slug) || end === 'market-companies') return null
  const name = NAMES[slug], regions = instrumentRegionsFixture(slug, name, end, query)
  if (regions) return regions
  if (end === 'home-costs') { const homes = instrumentHomesFixture(id, slug, name, query); return isLate(slug) ? { ...homes, delayMs: LATE_MS } : homes }
  if (end !== 'study' || !Object.hasOwn(ANSWERS, key)) return restOf(id, name, end, query)
  if (FAILS[slug]) return FAILS[slug]
  if (query.has('known_on') && query.get('known_on') < '2026-12-27') return { status: 404, body: { detail: { code: 'not_known', knownFrom: '2026-12-27' } } }
  const body = slug.startsWith('qa-homes-none') ? null : ANSWERS[key](id, name, slug === 'qa-homes-few')
  return { status: 200, body: body ?? { instrument: headOf(id, name), value: null, missing: 'no_source', change: null, unit: null, series: [], ranges: [], measures: [], pending: [], line: key, lines: [], sources: [] }, ...(isLate(slug) ? { delayMs: LATE_MS } : {}) }
}

/** Their rows in the search list. */
export const instrumentPropertyRows = () => Object.entries(NAMES).map(([slug, name]) => ({ id: `country:${slug}`, kind: 'country', slug, name, aliases: [] }))
