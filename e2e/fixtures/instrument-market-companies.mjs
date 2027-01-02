import { yieldOn } from './instrument-rates.mjs'

/**
 * The companies of a country, whole answers with nothing real in them: every company and amount is invented.
 * `/v1/instruments/{id}/market-companies`:
 * - `country:qa-north`    260 based there and 330 listed there: long names, some without a value, a profit, a dividend or a sector
 * - `country:qa-south`    three, too few for a figure
 * - `country:nigeria`     260, for a page that opens on its market; the list is of another copy after the first answer
 * - `country:qa-century`  seven, that lost money together, as the first answer was: in dollars, without returns, days and versions
 * - `country:iceland`     none
 * - `country:qa-harbor`   no country of the kind that has companies
 * - `country:vietnam`, `country:qa-place-1`, `country:qa-place-2`, `country:qa-place-5`   5,700, three, none and ten, two seconds late: ten is the most that a phone's list opens on
 * - `country:qa-place-3`, `country:qa-place-4`   no such answer, and a failure, one second late
 * - `country:egypt`, `country:romania`   the figures are not ready, and the reader's limit, one second late
 * - `country:qa-bent`     not what the contract says
 * - `country:qa-homes`      as Qa North, for its property companies; `-few` four, one of them of property; `-none` none; `-late` and `-none-late` the same after the page; `-down` a failure
 * - every other country   a backend without the answer
 * Beside government bonds the list has only those with a dividend yield above the bond's (`over`), and the profits over the price are counted (`profitYields`):
 * - `yields:qa-land`, `yields:euro-area`, `yields:qa-under`   260, the last beside a yield under zero
 * - `yields:united-states`   5,700
 * - `yields:qa-turned`   the same 260 at first, and another copy with fewer of them for every page of the list
 * - `yields:qa-few`, `yields:qa-old`, `yields:qa-unplaced`   three companies; bonds without a yield of the last week; bonds of nobody knows which countries
 * - `yields:qa-long`, `-long-few`, `-long-none`, `-long-down`, `-long-over`   5,700, three, none, a failure and the reader's limit, two seconds late
 * - `yields:qa-partial`      a failure
 * - `yields:qa-older`        a backend that has companies of countries alone; every other one has no such answer
 * In CHF there is no rate: every company stays, without its value and return.
 * The second page of `sector=Energy` in `country:qa-north`, and `sort=priceToEarnings` there, fail.
 */

const LATE_MS = 1800, SOON_MS = 1000, PAGE = 100
const NONE = { status: 404, body: { detail: 'Instrument not found' } }
const LIMIT = { status: 429, body: { detail: { code: 'market_limit_reached', message: 'limit' } }, headers: { 'Retry-After': '240' } }
const UNREADY = { status: 503, body: { detail: { code: 'figures_unavailable', message: 'not ready' } }, headers: { 'Retry-After': '30' } }
const six = (value) => Number(value.toPrecision(6))

const SECTORS = ['Technology', 'Financial Services', 'Industrials', 'Healthcare', 'Consumer Cyclical', 'Energy', 'Consumer Defensive', 'Basic Materials', 'Communication Services', 'Utilities', 'Real Estate']
const WORDS = ['Harbour', 'Meridian', 'Copper Lake', 'Northgate', 'Silver Birch', 'Union', 'Bright Field', 'Atlas', 'Red River', 'Stonebridge', 'Lantern', 'Orchard'], ENDS = ['Semiconductor', 'Bank', 'Machines', 'Therapeutics', 'Stores', 'Oil', 'Foods', 'Minerals', 'Networks', 'Power', 'Property']
const LONG = 'Quality Assurance Northern Atlantic Semiconductor Equipment Manufacturing Company Limited'
const pad = (index) => String(index + 1).padStart(3, '0')

/** One company, `index` places from the largest. */
function company(index, country, more = {}) {
  const kind = (index * 7 + Math.floor(index / 11)) % 11, without = {}
  const own = { symbol: `QN${pad(index)}`, name: index === 3 ? LONG : `Qa ${WORDS[index % 12]} ${ENDS[kind]}${index >= 132 ? ` ${Math.floor(index / 132) + 1}` : ''}`, sector: index % 29 === 17 ? null : SECTORS[kind], value: six(412_000_000_000 / (index + 1) ** 1.12), dividendYield: index % 6 === 4 ? 0 : six(0.008 + ((index * 37) % 50) / 1000), priceToEarnings: six(9 + ((index * 53) % 380) / 10) }
  const drop = (reason, ...keys) => { for (const key of keys) { own[key] = null; without[key] = reason } }
  if (index % 9 === 5) drop('loss', 'priceToEarnings')
  if (index % 23 === 11) drop('checking', 'priceToEarnings', 'dividendYield')
  if (index % 17 === 9) without.change = index % 2 ? 'checking' : 'unavailable'
  if (index % 13 === 12) drop(index % 2 ? 'out-of-date' : 'unavailable', 'value', 'dividendYield', 'priceToEarnings')
  return { ...own, without, home: { country, basis: 'head_office', date: '2026-12-01' }, listedIn: [country],
    ...(index % 17 === 9 ? { change: null } : { change: { value: six(((index * 53) % 90) - 32.5), unit: 'percent', from: '2025-12-23', to: '2026-12-23', basis: 'payouts' } }), nextResults: index % 5 === 3 ? null : `2027-0${1 + index % 3}-${pad(1 + index % 27).slice(-2)}`, ...more }
}
/** The answer before it had a copy, a money, returns and days: a page stands without them. */
const without = (one, ...keys) => Object.fromEntries(Object.entries(one).filter(([key]) => !keys.includes(key)))
const first = (answer) => ({ ...without(answer, 'version'), priceToProfit: without(answer.priceToProfit, 'low', 'high'), list: { ...answer.list, rows: answer.list.rows.map((row) => ({ ...without(row, 'change', 'nextResults'), without: without(row.without, 'change') })) } })
const RATES = { USD: 1, EUR: 0.9, GBP: 0.8, CHF: null }
/** Every amount in another money, or none of them where the day has no rate of it: the companies stay, and each says why. */
const unrated = (row) => ({ ...row, value: null, change: null, without: { ...row.without, value: row.without.value ?? 'no_rate', change: row.without.change ?? 'no_rate' } })
const inMoney = (answer, code) => { const of = (one) => (one.value === null ? one : { ...one, value: six(one.value * RATES[code]) }); return { ...answer, currency: code, value: of(answer.value), largest: answer.largest.map(of), sectors: answer.sectors.map(of), list: { ...answer.list, rows: answer.list.rows.map(of) } } }
const many = (count, country) => Array.from({ length: count }, (_, index) => company(index, country))
const NORTH = many(260, 'QN'), MOST = many(5700, 'VN'), ELSEWHERE = Array.from({ length: 70 }, (_, index) => ({ ...company(index + 4, 'US'), symbol: `QE${pad(index)}`, name: `Qa Elsewhere ${WORDS[index % 12]} ${pad(index)}`, listedIn: ['US', 'QN'] }))
const THREE = [
  { ...company(40, 'QS'), symbol: 'QS001', name: 'Qa Southern Ports', value: 191_669_000, dividendYield: 0.01875, priceToEarnings: 21.3333, without: {} },
  { ...company(42, 'QS'), symbol: 'QS002', name: 'Qa Southern Clinics', value: 29_071_400, dividendYield: 0, priceToEarnings: 33.3333, without: {} },
  { ...company(43, 'QS'), symbol: 'QS003', name: 'Qa Southern Mills', sector: null, value: null, dividendYield: null, priceToEarnings: null, without: { value: 'unavailable', dividendYield: 'unavailable', priceToEarnings: 'unavailable' } },
]
const LOSING = Array.from({ length: 7 }, (_, index) => ({ ...company(index + 60, 'QC'), symbol: `QC${pad(index)}`, value: six(9e9 / (index + 1)), dividendYield: 0, priceToEarnings: index < 5 ? null : 14, without: index < 5 ? { priceToEarnings: 'loss' } : {}, lost: index < 5 ? 0.2 : 0 }))

const reasons = (rows, key) => rows.reduce((all, row) => (row[key] === null ? { ...all, [row.without[key]]: (all[row.without[key]] ?? 0) + 1 } : all), {})
const sum = (rows, of) => rows.reduce((total, row) => total + of(row), 0)
const of = (row, key) => (key === 'change' ? row.change?.value : row[key]) ?? -1e9
const ranked = (rows, sort) => [...rows].sort((a, b) => (sort === 'name' ? a.name.localeCompare(b.name) : (of(b, sort) - of(a, sort) || 0) || a.symbol.localeCompare(b.symbol)))

function answerOf(id, name, rows, query) {
  const set = query.get('set') ?? 'based', sort = query.get('sort') ?? 'value', page = Number(query.get('page') ?? 0), limit = Number(query.get('limit') ?? PAGE), sector = query.get('sector')
  const held = ranked(rows.filter((row) => row.value !== null), 'value'), whole = sum(held, (row) => row.value), few = held.length < 5
  // A loss is of a company with a known profit: it is counted, and has no price over profit of its own.
  const earned = held.filter((row) => row.priceToEarnings !== null || row.without.priceToEarnings === 'loss'), paid = held.filter((row) => row.dividendYield !== null)
  const profit = sum(earned, (row) => (row.priceToEarnings === null ? -row.value * (row.lost ?? 0.02) : row.value / row.priceToEarnings))
  const unearned = reasons(rows.filter((row) => !earned.includes(row)), 'priceToEarnings'), of = (list, missing, value, without) => ({ value: missing ? null : six(value), of: list.length, missing, without })
  const names = [...new Set(rows.map((row) => row.sector))], asked = ranked(rows.filter((row) => sector === null || (row.sector ?? '') === sector), sort)
  const sectors = names.map((own) => {
    const all = rows.filter((row) => row.sector === own), with_ = all.filter((row) => row.value !== null), value = sum(with_, (row) => row.value)
    return { name: own, companies: all.length, of: with_.length, value: few || !with_.length ? null : six(value), share: few || !with_.length ? null : six(value / whole) }
  }).sort((a, b) => Number(a.name === null) - Number(b.name === null) || (b.value ?? -1) - (a.value ?? -1))
  return {
    instrument: { id, kind: 'country', name }, version: name === 'Qa Nigeria' && query.has('sort') ? 'copy-2' : 'copy-1', set, missing: rows.length ? null : 'no_companies', asOf: held.length ? '2026-12-23' : null, currency: 'USD', companies: rows.length, countryUnknown: 1500,
    value: of(held, few ? 'few_companies' : null, whole, reasons(rows, 'value')),
    largest: [1, 5, 10].map((companies) => { const value = sum(held.slice(0, companies), (row) => row.value), none = few || held.length < companies; return { companies, value: none ? null : six(value), share: none ? null : six(value / whole) } }),
    priceToProfit: { ...of(earned, earned.length < 5 ? 'few_companies' : profit <= 0 ? 'loss' : null, sum(earned, (row) => row.value) / profit, unearned), low: rows.length ? 12 : null, high: rows.length ? 50 : null, losses: earned.filter((row) => row.priceToEarnings === null).length },
    dividendYield: of(paid, paid.length < 5 ? 'few_companies' : null, sum(paid, (row) => row.value * row.dividendYield) / sum(paid, (row) => row.value), reasons(rows, 'dividendYield')),
    sectors, sources: rows.length ? ['filings', 'yahoo'] : [],
    list: { sector, sort, page, limit, count: asked.length, rows: asked.slice(page * limit, (page + 1) * limit).map((row) => ({ ...row, lost: undefined })) },
  }
}

const NAMES = { 'qa-north': 'Qa North', 'qa-south': 'Qa South', 'qa-century': 'Qa Century', nigeria: 'Qa Nigeria', iceland: 'Qa Iceland', vietnam: 'Qa Vietnam', 'qa-place-1': 'Qa Place 1', 'qa-place-2': 'Qa Place 2', 'qa-place-5': 'Qa Place 5', 'qa-homes': 'Qa Homes', 'qa-homes-few': 'Qa Few Homes', 'qa-homes-none': 'Qa No Homes', 'qa-homes-late': 'Qa Late Homes', portugal: 'Qa Late Whole Homes', 'qa-homes-none-late': 'Qa Late No Homes' }
const ROWS = { 'qa-north': NORTH, 'qa-south': THREE, 'qa-century': LOSING, nigeria: NORTH, iceland: [], vietnam: MOST, 'qa-place-1': THREE, 'qa-place-2': [], 'qa-place-5': many(10, 'QP'), 'qa-homes': NORTH, 'qa-homes-few': many(4, 'QF'), 'qa-homes-none': [], 'qa-homes-late': NORTH, portugal: NORTH, 'qa-homes-none-late': [] }
const LATE = new Set(['vietnam', 'qa-place-1', 'qa-place-2', 'qa-place-5', 'qa-homes-late', 'portugal', 'qa-homes-none-late'])

const BESIDE = { 'qa-land': NORTH, 'euro-area': NORTH, 'qa-under': NORTH, 'qa-turned': NORTH, 'united-states': MOST, 'qa-few': THREE, 'qa-old': NORTH, 'qa-long': MOST, 'qa-long-few': THREE, 'qa-long-none': [] }
/** The profits of `rows` over their price, beside `value`. A loss is the lowest, and in no bar. */
function profitsOf(rows, value) {
  const all = rows.flatMap((row) => (row.priceToEarnings === null ? [] : [Number((100 / row.priceToEarnings).toPrecision(5))])).sort((a, b) => a - b), losses = rows.filter((row) => row.without.priceToEarnings === 'loss').length
  const ranked = [...Array(losses).fill(-Infinity), ...all], few = ranked.length < 5, last = Math.floor(Math.max(10, value ?? 0)) + 1, middle = few ? -Infinity : (ranked[Math.floor((ranked.length - 1) / 2)] + ranked[Math.floor(ranked.length / 2)]) / 2
  return {
    companies: value === null || few ? null : all.filter((one) => one > value).length, of: all.length, losses, middle: middle === -Infinity ? null : six(middle), without: without(reasons(rows, 'priceToEarnings'), 'loss'),
    bins: few ? [] : Array.from({ length: last + 1 }, (_, step) => ({ from: step, to: step === last ? null : step + 1, companies: all.filter((one) => Math.min(Math.floor(one), last) === step).length })), missing: value === null ? 'no_yield' : few ? 'few_companies' : null,
  }
}
const STEP = 0.5, YIELD_DAY = '2026-12-22', LINES = ['1m', '3m', '6m', '1y', '2y', '3y', '5y', '7y', '10y', '20y', '30y']
/** Beside one line of a curve. Only the list is of the companies above it. */
function besideOf(id, name, rows, query) {
  const line = query.get('over') ?? '10y', value = id === 'yields:qa-old' ? null : yieldOn(id, line, YIELD_DAY), paid = rows.filter((row) => row.dividendYield !== null), percent = (row) => six(row.dividendYield * 100)
  const above = paid.filter((row) => value !== null && percent(row) > value), few = paid.length < 5, last = Math.floor(Math.max(5.6, value ?? 0) / STEP) + 1, asked = new URLSearchParams(query)
  if (!asked.has('sort')) asked.set('sort', 'dividendYield')
  const whole = answerOf(id, name, rows, asked), { list } = answerOf(id, name, value === null ? rows : above, asked)
  return {
    ...whole, instrument: { id, kind: 'yields', name }, version: `copy-1-${line}`, list, profitYields: profitsOf(rows, value),
    over: {
      line, value, date: value === null ? null : YIELD_DAY, companies: value === null || few ? null : above.length, of: paid.length, paidNothing: paid.filter((row) => row.dividendYield === 0).length, without: reasons(rows, 'dividendYield'),
      bins: few ? [] : Array.from({ length: last + 1 }, (_, step) => ({ from: step * STEP, to: step === last ? null : (step + 1) * STEP, companies: paid.filter((row) => Math.min(Math.floor(percent(row) / STEP), last) === step).length })),
      missing: value === null ? 'no_yield' : few ? 'few_companies' : null,
    },
  }
}
function besideBonds(slug, query) {
  // Only the first answer is late: a page of the list names its set.
  const id = `yields:${slug}`, late = slug.startsWith('qa-long') && !query.has('set') ? LATE_MS : 0, nothing = (missing) => ({ status: 200, body: { instrument: { id, kind: 'yields', name: 'Qa Bonds' }, version: 'copy-1', set: 'based', missing, asOf: null, currency: 'USD', companies: null, countryUnknown: null, value: null, largest: [], priceToProfit: null, dividendYield: null, sectors: [], sources: [], list: null } })
  if (slug === 'qa-partial' || slug === 'qa-long-down') return { status: 500, body: { detail: 'fixture failure' }, delayMs: late }
  if (slug === 'qa-long-over') return { ...LIMIT, delayMs: late }
  if (slug === 'qa-older') return nothing('not_of_this_kind')
  if (slug === 'qa-unplaced') return nothing('not_here')
  if (!BESIDE[slug]) return NONE
  if (query.get('set') === 'listed' || (query.has('over') && !LINES.includes(query.get('over')))) return { status: 422, body: { detail: 'No such question here.' } }
  if (slug === 'qa-turned' && query.has('set')) return { status: 200, body: { ...besideOf(id, 'Qa Bonds', NORTH.filter((_, index) => index % 12 !== 7), query), version: 'copy-2' } }
  return { status: 200, body: besideOf(id, 'Qa Bonds', BESIDE[slug], query), delayMs: late }
}

/** `{ status, body, headers?, delayMs? }`, or null for another address. */
export function instrumentMarketCompaniesFixture(path, query) {
  const bonds = /^\/v1\/instruments\/yields:([a-z0-9-]+)\/market-companies$/.exec(decodeURIComponent(path))?.[1]
  if (bonds) return besideBonds(bonds, query)
  const slug = /^\/v1\/instruments\/country:([a-z0-9-]+)\/market-companies$/.exec(decodeURIComponent(path))?.[1]
  if (!slug) return null
  const id = `country:${slug}`
  if (slug === 'qa-place-3') return { ...NONE, delayMs: SOON_MS }
  if (slug === 'qa-homes-down') return { status: 500, body: { detail: 'fixture failure' } }
  if (slug === 'qa-place-4') return { status: 500, body: { detail: 'fixture failure' }, delayMs: SOON_MS }
  if (slug === 'egypt') return { ...UNREADY, delayMs: SOON_MS }
  if (slug === 'romania') return { ...LIMIT, delayMs: SOON_MS }
  if (slug === 'qa-bent') return { status: 200, body: { ...answerOf(id, 'Qa Bent', THREE, query), currency: 'EUR' } }
  if (slug === 'qa-harbor') return { status: 200, body: { instrument: { id, kind: 'country', name: 'Qa Harbor' }, set: query.get('set') ?? 'based', missing: 'not_of_this_kind', asOf: null, currency: 'USD', companies: null, countryUnknown: null, value: null, largest: [], priceToProfit: null, dividendYield: null, sectors: [], sources: [], list: null } }
  if (!ROWS[slug]) return NONE
  if (slug === 'qa-north' && ((query.get('sector') === 'Energy' && query.get('page') === '1') || query.get('sort') === 'priceToEarnings')) return UNREADY
  const every = query.get('set') === 'listed' && ROWS[slug].length > 100 ? [...ROWS[slug], ...ELSEWHERE] : ROWS[slug]
  // Only the first answer is late: what a reader asks for after it is not. That of the property companies is of their sector.
  const opening = !query.has('sort') || ((slug.startsWith('qa-homes') || slug === 'portugal') && query.get('sector') === 'Real Estate' && query.get('sort') === 'value' && query.get('page') === '0')
  const code = query.get('currency') ?? 'USD'
  if (RATES[code] === undefined) return { status: 422, body: { detail: 'No such currency.' } }
  const answer = answerOf(id, NAMES[slug], every, query)
  // Parts of an amount and the days are the same in any money.
  if (RATES[code] === null) return { status: 200, body: { ...answerOf(id, NAMES[slug], every.map(unrated), query), currency: code, asOf: answer.asOf, priceToProfit: answer.priceToProfit, dividendYield: answer.dividendYield } }
  return { status: 200, body: slug === 'qa-century' ? first(answer) : inMoney(answer, code), delayMs: LATE.has(slug) && opening ? LATE_MS : 0 }
}
