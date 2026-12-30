import { instrumentCountriesFixture } from './instrument-countries.mjs'

/**
 * Invented homes, as the backend sends them: four lines of `/study` of a country and the change over ten years of all of
 * them in `/v1/instruments/values`. No figure here is a real one. The rest of each page is of another invented country.
 *
 * - `country:qa-homes`       every line; a fall that was made up; a month without all loans; a quarter without its three months
 * - `country:qa-homes-few`   prices alone, for less than 20 years, not back at their first high
 * - `country:qa-homes-none`  no line of homes, and not among the countries beside each other
 * - `country:qa-homes-old`   a backend that does not know the lines; `-down` one that fails; `-late` answers after the page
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
function studyOf({ id, name, key, rhythm, unit, series, ranges, measures = [], figures, ours, attribution, ...more }) {
  const last = series[0].points.at(-1)
  return {
    instrument: headOf(id, name), value: { value: last.value, unit: more.valued ?? unit, date: last.date, says: key }, missing: null, change: null, unit, series, ranges, measures, pending: [],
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

/* ---------- The invented countries ---------- */

const HOMES = 'Source: Qa Settlements, home prices, from national sources.', BANK = 'Source: Qa Bank, bank interest rates.', STATS = 'Source: Qa Statistics, prices over incomes (re-use with acknowledgement of the source).'
const LAST = '2026-04-01'
/** Up to a high in 2000, down by a third to 2012, and up since; the shorter one only falls and comes halfway back. */
const longLine = every('1988-01-01', LAST, 3).map((date, at) => ({ date, value: round(at <= 48 ? 98 + at : at <= 97 ? 146 - (at - 48) : 97 + (at - 97) * 2, 3) }))
const shortLine = every('2009-01-01', LAST, 3).map((date, at) => ({ date, value: round(at <= 30 ? 130 - at * 1.6 : 82 + (at - 30) * 0.5, 3) }))
const dearer = (points) => points.map(({ date, value }, at) => ({ date, value: round((value * (100 + at)) / 200, 3) }))
const rate = (from, size, seed) => every(from, '2026-10-01', 1).map((date, at) => ({ date, value: round(size + 1.6 * Math.sin(at / 40 + seed), 2) }))
const ANSWERS = {
  house_price_index_real: (id, name, few) => homePricesAnswer(id, name, { real: few ? shortLine : longLine, nominal: dearer(few ? shortLine : longLine), attribution: HOMES }),
  new_home_loan_rate: (id, name, few) => (few ? null : loanRatesAnswer(id, name, { own: rate('2003-01-01', 2.7, 0), all: rate('2003-01-01', 2.6, 0.6).filter(({ date }) => date !== '2020-05-01'), area: rate('2003-01-01', 3.1, 0.2), attribution: BANK })),
  price_to_income: (id, name, few) => (few ? null : incomesAnswer(id, name, { points: every('2000-01-01', '2025-01-01', 12).map((date, at) => ({ date, value: at === 25 ? 36.97 : round(10 * Math.sin(at / 4), 2) })), attribution: STATS })),
  new_home_loans: (id, name, few) => (few ? null : loansAnswer(id, name, { points: every('2003-01-01', '2026-10-01', 1).filter((date) => date !== '2015-02-01').map((date, at) => ({ date, value: 900e6 + at * 7e6 })), attribution: BANK })),
}
const NAMES = { 'qa-homes': 'Qa Homes', 'qa-homes-few': 'Qa Few Homes', 'qa-homes-none': 'Qa No Homes', 'qa-homes-old': 'Qa Old Homes', 'qa-homes-down': 'Qa Down Homes', 'qa-homes-late': 'Qa Late Homes' }
const OTHERS = [['country:qa-homes', NAMES['qa-homes'], 61.5], ['country:qa-homes-few', NAMES['qa-homes-few'], -12.4], ...Array.from({ length: 39 }, (_, at) => [`country:qa-place-${at + 1}`, `Qa Place ${at + 1}`, round(96 - at * 3.1, 2)]), ['country:qa-place-stopped', 'Qa Place Stopped', null], ['country:qa-place-behind', 'Qa Place Behind', null]]
const FAILS = { 'qa-homes-old': { status: 422, body: { detail: 'No such line.' } }, 'qa-homes-down': { status: 500, body: { detail: 'fixture failure' } } }

/** The rest of a page is another country's, under its own name. */
export function restOf(id, name, end, query) {
  const came = instrumentCountriesFixture(`/v1/instruments/country:qa-north/${end}`, query)
  return came && { ...came, body: JSON.parse(JSON.stringify(came.body).replaceAll('"country:qa-north"', `"${id}"`).replaceAll('"Qa North"', `"${name}"`)) }
}

/** What the backend answers on homes, or null for an address that is not here. */
export function instrumentPropertyFixture(path, query = new URLSearchParams()) {
  if (path === '/v1/instruments/values') return query.get('figures') === 'house_price_index_real_10y' ? { status: 200, body: othersAnswer(OTHERS, { quarter: LAST, on: query.get('dates'), attribution: HOMES }) } : null
  const [, sent = '', end] = path.match(/^\/v1\/instruments\/([^/]+)\/([\w-]+)$/) ?? [], id = decodeURIComponent(sent), slug = id.replace('country:', ''), key = query.get('line') ?? ''
  if (!Object.hasOwn(NAMES, slug)) return null
  const name = NAMES[slug]
  if (end !== 'study' || !Object.hasOwn(ANSWERS, key)) return restOf(id, name, end, query)
  if (FAILS[slug]) return FAILS[slug]
  if (query.has('known_on') && query.get('known_on') < '2026-12-27') return { status: 404, body: { detail: { code: 'not_known', knownFrom: '2026-12-27' } } }
  const body = slug === 'qa-homes-none' ? null : ANSWERS[key](id, name, slug === 'qa-homes-few')
  return { status: 200, body: body ?? { instrument: headOf(id, name), value: null, missing: 'no_source', change: null, unit: null, series: [], ranges: [], measures: [], pending: [], line: key, lines: [], sources: [] }, ...(slug === 'qa-homes-late' ? { delayMs: LATE_MS } : {}) }
}

/** Their rows in the search list. */
export const instrumentPropertyRows = () => Object.entries(NAMES).map(([slug, name]) => ({ id: `country:${slug}`, kind: 'country', slug, name, aliases: [] }))
