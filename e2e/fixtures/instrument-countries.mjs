import { drawnAs, measure, monthsBack, on, plus, RANGES, weekday } from './instrument-currencies.mjs'
import { belowHigh, besideLine, CHANGES, euro, lineOf, PUBLISHED, returnParts, thinned, UNSUPPORTED } from './instrument-markets.mjs'
import { linkAll } from './links.mjs'

/**
 * Invented countries, as the backend sends them (`/v1/instruments/<id>/study`, `/links` and `/v1/instruments/values`):
 * no name and no figure here is a real one.
 *
 * - `country:qa-north`    every figure, its bonds with a daily curve a month ahead of the others, a year without one, and a central bank, a currency and bonds with pages
 * - `country:qa-south`    few figures: prices and manufacturing stopped years ago, one by the quarter, a currency without a page
 * - `country:qa-isle`     the search names it and no source has a figure of it; it has a currency
 * - `country:qa-partial`  its first chapter comes, and nothing else does
 * - `country:qa-place-1` to `-18`   more of them, for the table; the first fifteen have a yield of ten years, `-7` one that is two months late
 *
 * Stock markets. A country on the map needs an address that the map knows, so six have a real one; the name and every figure are invented.
 * - `country:qa-north`    an index without dividends, in euros
 * - `country:iceland`     the same, in dollars, three days behind the others
 * - `country:hungary`     an index with dividends, in dollars, on a backend that does not know its largest daily moves
 * - `country:vietnam`     in won, which no other money has a rate for
 * - `country:egypt`       no index of its own: a fund follows its shares
 * - `country:romania`     its market is one year old
 * - `country:nigeria`     a market and no figure of its economy: its page opens on the market
 * - `country:qa-century`  since 1928, drawn with 600 days and those the answer names
 * - `country:qa-north`, `iceland`, `qa-century` and `qa-tardy` have a central bank with 48 decisions since 2021; in `iceland` some days have no price
 * - `country:qa-harbor`   two stretches of 2015 without prices
 * - `country:qa-bent`     its largest daily moves, and those on rate decisions, are not what the contract says
 * - where a return came from: `qa-north` and `vietnam` price and dividends, and with the rate in another money than its own; `iceland` and `egypt` only in another; `qa-bent` has too little history; `hungary` is of a backend that does not know it
 * - `country:qa-tardy-figures`   its figures one by one, but for its output: each a while after the page; `-tardy-bonds` the same, with a ten-year yield too; `-tardy-few` the figures of `qa-south` alone, all of them after the page, the one it opens on too
 * - `country:qa-tardy`, `-tardy-fund`, `-tardy-one`, `-tardy-old`   a market that comes late: two parts, those of a fund (in its own money too), one alone, and a backend that does not know them
 * - every other one has no index; these last are in no list of countries
 * - `country:qa-limit`, `-down`, `-refused`, `-broken`, `-slow`, `-stuck`: each way a page can fail or wait
 */
const PERCENT = { kind: 'percent', currency: null }, DOLLARS = { kind: 'money-compact', currency: 'USD' }, PEOPLE = { kind: 'count', currency: null }
const TODAY = '2026-12-25'
/** Five months before it: how far back the page of a government's bonds looks (lib/instruments/country-source.ts). */
const LAST_MONTHS = '2026-07-01'
const round = (value, digits = 4) => Number(value.toFixed(digits))
const two = (value) => String(value).padStart(2, '0')

/** Each figure: how often it comes, its last date and the first year of it, the title of its series, how it is counted. */
const FIGURES = {
  output: { every: 'year', last: '2025-01-01', first: 1960, unit: DOLLARS, title: 'Gross domestic product in current US dollars', basis: 'current_prices', source: 'bank' },
  current_account: { every: 'year', last: '2025-01-01', first: 1980, title: 'Current account balance, share of gross domestic product', source: 'bank' },
  debt_service: { every: 'quarter', last: '2026-04-01', first: 1999, title: 'Debt service of households and companies, share of their income', source: 'record' },
  government_debt: { every: 'quarter', last: '2026-04-01', first: 1995, title: 'Debt of the general government at face value, share of gross domestic product', basis: 'face_value', source: 'record' },
  growth: { every: 'year', last: '2025-01-01', first: 1961, title: 'Growth of gross domestic product at constant prices, year on year', basis: 'after_inflation', source: 'bank' },
  house_prices: { every: 'quarter', last: '2026-07-01', first: 1990, title: 'House prices after inflation, change over 12 months', basis: 'after_inflation', source: 'record' },
  household_debt: { every: 'quarter', last: '2026-04-01', first: 1995, title: 'Debt of households and the non-profit institutions serving them, share of gross domestic product', basis: 'market_value', source: 'record' },
  inflation: { every: 'month', last: '2026-11-01', first: 1975, title: 'Consumer prices, change over 12 months', source: 'record' },
  manufacturing: { every: 'year', last: '2024-01-01', first: 1970, title: 'Value added by manufacturing, share of gross domestic product', source: 'bank' },
  policy_rate: { every: null, last: '2026-12-21', first: 2005, source: 'record' },
  population: { every: 'year', last: '2025-01-01', first: 1960, unit: PEOPLE, title: 'Population in the middle of the year', source: 'bank' },
  services: { every: 'year', last: '2024-01-01', first: 1970, title: 'Value added by services, share of gross domestic product', source: 'bank' },
  ten_year_yield: { every: 'month', last: '2026-10-01', first: 1996, title: 'Long-term government bond yield', source: 'record' },
  unemployment: { every: 'year', last: '2025-01-01', first: 1991, title: 'Unemployment, share of the labour force, as estimated by the ILO', basis: 'ilo_estimate', source: 'bank' },
}
const LINES = Object.keys(FIGURES)
const PLACES = Array.from({ length: 18 }, (_, index) => [`qa-place-${index + 1}`, { name: `Qa Place ${index + 1}`, seed: index + 3, size: 0.05 * 1.5 ** index, ...(index < 15 ? { bonds: 'published_mean' } : {}), ...(index === 6 ? { last: { ten_year_yield: '2026-08-01' } } : {}) }])
const COUNTRIES = {
  'qa-north': { name: 'Qa North', seed: 1, size: 3.2, holes: { growth: [1990] }, bonds: 'our_mean', last: { ten_year_yield: '2026-11-01' }, links: ['central-bank:qa-reserve', 'currency:qa-crown', 'macro:qa-jobs', 'yields:qa-land'], market: { id: 'index:qa-prices', name: 'Qa Prices', money: 'EUR' } },
  'qa-south': { name: 'Qa South', seed: 2, size: 0.3, lines: ['output', 'growth', 'inflation', 'manufacturing', 'population', 'services'], last: { inflation: '2025-07-01', manufacturing: '2021-01-01' }, every: { inflation: 'quarter' }, currency: 'QQS' },
  'qa-partial': { name: 'Qa Partial', seed: 2, size: 0.4 },
  ...Object.fromEntries(PLACES),
  iceland: { name: 'Qa Iceland', seed: 4, size: 0.2, bonds: 'published_mean', market: { id: 'index:qa-small', name: 'Qa Small', money: 'USD' } },
  hungary: { name: 'Qa Hungary', seed: 5, size: 0.9, bonds: 'published_mean', market: { id: 'index:qa-paid', name: 'Qa Paid', money: 'USD' } },
  vietnam: { name: 'Qa Vietnam', seed: 6, size: 1.4, market: { id: 'index:qa-prices', name: 'Qa Prices', money: 'KRW' } },
  egypt: { name: 'Qa Egypt', seed: 7, size: 0.7, market: { id: 'index:qa-reward', name: 'Qa Egypt Shares Fund', money: 'USD', fund: 'QAEF' } },
  romania: { name: 'Qa Romania', seed: 8, size: 0.4, bonds: 'published_mean', market: { id: 'index:qa-partial', name: 'Qa Partial', money: 'EUR', since: '2025-06-02' } },
  nigeria: { name: 'Qa Nigeria', seed: 9, size: 0, lines: [], market: { id: 'index:qa-prices', name: 'Qa Prices', money: 'EUR' } },
}
/** A market with days of its own: the jumps, in percent, that stay in its level. */
const JUMPS = { '1929-10-28': -12.9, '1929-10-29': -11.7, '1931-10-06': 14.9, '1932-08-03': 9.5, '1932-09-21': 11.8, '1933-03-15': 16.6, '1933-07-21': -8.7, '1934-07-26': -7.8, '1937-10-18': -9.1, '1939-09-05': 9.6, '1987-10-19': -20.5, '1987-10-21': 9.1, '1987-10-26': -8.3, '2000-04-14': -5.8, '2008-10-13': 11.6, '2008-10-15': -9, '2008-10-28': 10.8, '2020-03-16': -12, '2020-03-24': 9.4, '2025-04-09': 9.5 }
const ownDays = (first, shut = []) => {
  const found = []
  let left = 1
  for (let date = first; date <= '2026-12-24'; date = plus(date, 1)) {
    if (!weekday(date) || shut.some(([from, to]) => date > from && date < to)) continue
    const days = (Date.parse(date) - Date.parse(first)) / 86_400_000
    left *= 1 + (JUMPS[date] ?? 0) / 100
    found.push({ date, value: round(17 * left * Math.exp(days / 365.25 * 0.055 + 0.12 * Math.sin(days / 700) + 0.004 * Math.sin(days * 1.3)), 6) })
  }
  return found
}
const SHUT = [['2014-12-18', '2015-05-13'], ['2015-06-26', '2015-08-03']], CRISIS = ['1933-03-03', '1933-03-15'], PRICES = { id: 'index:qa-prices', name: 'Qa Prices', money: 'USD' }
const ASIDE = {
  'qa-century': { name: 'Qa Century', seed: 10, size: 5, market: { ...PRICES, days: ownDays('1928-01-03', [CRISIS]), holes: [] } },
  'qa-harbor': { name: 'Qa Harbor', seed: 11, size: 0.3, market: { ...PRICES, days: ownDays('1987-01-02', SHUT), holes: SHUT.map(([from, to]) => ({ from, to })) } },
  // Their market comes late: two parts, a fund with a long name, one part alone, and a backend that does not know where a return came from.
  'qa-tardy': { name: 'Qa Tardy', seed: 13, size: 0.3, market: { ...PRICES } },
  'qa-tardy-fund': { name: 'Qa Tardy Fund', seed: 14, size: 0.3, market: { ...PRICES, name: 'Qa Tardy Shares Fund', fund: 'QATF' } },
  'qa-tardy-one': { name: 'Qa Tardy One', seed: 15, size: 0.3, market: { id: 'index:qa-small', name: 'Qa Small', money: 'USD' } },
  'qa-tardy-figures': { name: 'Qa Tardy Figures', seed: 17, size: 0.3, market: { ...PRICES } },
  'qa-tardy-bonds': { name: 'Qa Tardy Bonds', seed: 18, size: 0.3, bonds: 'published_mean', market: { ...PRICES } },
  'qa-tardy-few': { name: 'Qa Tardy Few', seed: 2, size: 0.3, lines: ['output', 'growth', 'inflation', 'manufacturing', 'population', 'services'] },
  'qa-tardy-old': { name: 'Qa Tardy Old', seed: 16, size: 0.3, market: { ...PRICES } },
  'qa-bent': { name: 'Qa Bent', seed: 12, size: 0.3, market: { ...PRICES, bent: true } },
}
const LANDS = { ...COUNTRIES, ...ASIDE }
const WITH = new Set(['index:qa-paid', 'index:qa-reward'])
const NOTHING = { 'qa-isle': { name: 'Qa Isle', currency: 'QQI' } }
const FAILING = { 'qa-limit': 'Qa Limit', 'qa-down': 'Qa Down', 'qa-refused': 'Qa Refused', 'qa-broken': 'Qa Broken', 'qa-slow': 'Qa Slow', 'qa-stuck': 'Qa Stuck' }

const linesOf = (land) => LINES.filter((line) => (!land.lines || land.lines.includes(line)) && (line !== 'ten_year_yield' || land.bonds))
const everyOf = (land, line) => land.every?.[line] ?? FIGURES[line].every
const lastOf = (land, line) => land.last?.[line] ?? FIGURES[line].last

/** An invented figure of a country on the first day of its period. */
function level({ seed, size }, line, date) {
  const [year, month] = date.split('-').map(Number), time = year + (month - 1) / 12, wave = Math.sin(time / 2.3 + seed) + 0.4 * Math.sin(time * 1.7 + seed * 2)
  switch (line) {
    case 'output': return round(size * 1e12 * Math.exp((time - 2025) * 0.052) * (1 + wave * 0.04), 0)
    case 'population': return Math.round(size * 2.1e7 * Math.exp((time - 2025) * 0.008))
    case 'growth': return round(2.1 + wave * 2.2)
    case 'inflation': return round(2.6 + wave * 1.9)
    case 'ten_year_yield': return round(3.4 + (seed % 7) * 0.31 + wave * 0.5)
    case 'unemployment': return round(6.4 + wave * 1.8)
    case 'house_prices': return round(1.5 + wave * 5)
    case 'current_account': return round(wave * 3.1)
    case 'debt_service': return round(13 + wave * 1.2, 1)
    case 'government_debt': return round(60 + seed * 4 + wave * 6 + (time - 2010) * 0.8, 1)
    case 'household_debt': return round(48 + seed * 2 + wave * 4, 1)
    case 'manufacturing': return round(17 + wave - (time - 2010) * 0.11)
    case 'services': return round(58 + wave + (time - 2010) * 0.24)
    default: return null
  }
}
/** The moves of its policy rate, each on its day. */
const movesOf = ({ seed }) => Array.from({ length: 22 }, (_, index) => ({ date: `${2005 + index}-${two(1 + ((index * 5 + seed) % 12))}-12`, value: Math.max(0.25, round(2.5 + Math.round(Math.sin(index / 3 + seed) * 8) / 4, 3)) }))

const STEP = { month: 1, quarter: 3, year: 12 }
/** Every period of a figure that has one, by its first day. */
function points(land, line) {
  if (line === 'policy_rate') { const moves = movesOf(land).filter(({ date }) => date <= lastOf(land, line)); return [...moves, { date: lastOf(land, line), value: moves.at(-1).value }].filter((point, index, all) => index === 0 || point.date > all[index - 1].date) }
  const found = [], step = STEP[everyOf(land, line)], last = lastOf(land, line)
  for (let at = 0; ; at += step) {
    const date = `${FIGURES[line].first + Math.floor(at / 12)}-${two((at % 12) + 1)}-01`
    if (date > last) return found
    if (!land.holes?.[line]?.includes(Number(date.slice(0, 4)))) found.push({ date, value: level(land, line, date) })
  }
}
export const countryPoints = (slug, line) => points(COUNTRIES[slug], line)

const SOURCES = {
  bank: (figures) => ({ provider: 'qa_world', attribution: `Source: Qa World Fund, table ${figures[0].toUpperCase()}.`, figures }),
  record: (figures) => ({ provider: 'qa_record', attribution: 'Source: Qa Bank of Records, from national sources.', figures }),
}
const sourcesOf = (figures) => [...figures.filter((figure) => FIGURES[figure].source === 'bank').map((figure) => SOURCES.bank([figure])), ...(figures.some((figure) => FIGURES[figure].source === 'record') ? [SOURCES.record(figures.filter((figure) => FIGURES[figure].source === 'record'))] : [])]
const meaning = (land, line) => ({
  ...(line === 'policy_rate' ? { rate: { name: 'Policy rate of the central bank: Qa Reserve', mainFrom: null } } : { title: land.bonds === 'our_mean' && line === 'ten_year_yield' ? `${land.name} par yield, 10y, compounded twice a year` : `${FIGURES[line].title}: ${land.name}`, every: everyOf(land, line) }),
  ...(FIGURES[line].basis || line === 'ten_year_yield' ? { basis: FIGURES[line].basis ?? land.bonds } : {}),
})
const unitOf = (line) => FIGURES[line].unit ?? PERCENT
const back = (date, years) => `${Number(date.slice(0, 4)) - years}${date.slice(4)}`

/* ---------- Stock markets ---------- */

const NOTHING_READ = { value: null, change: null, unit: null, series: [], ranges: [], measures: [], pending: [] }
/** Dollars for one of a money that has a rate. */
const DOLLARS_FOR = { USD: () => 1, EUR: euro }
/** One bad day over a weekend, on which its central bank changed its rate, made good the day after. */
const SHOCK = { 'qa-north': ['2020-03-16', 0.9] }
/** Every day of a market in one money, or null without a rate for it. It ends on the published level. */
export function marketPoints(slug, currency) {
  const { id, money, since = '', days } = LANDS[slug].market, [bad, left] = SHOCK[slug] ?? []
  const own = (days ?? lineOf(id, 'level')).filter(({ date }) => date >= since).map((point) => (point.date === bad ? { ...point, value: round(point.value * left, 6) } : point))
  if (!currency || currency === money) return own
  const [from, to] = [DOLLARS_FOR[money], DOLLARS_FOR[currency]]
  if (!from || !to) return null
  const counted = own.map(({ date, value }) => ({ date, value: value * from(date) / to(date) })), last = own.at(-1).value / counted.at(-1).value
  return counted.map(({ date, value }) => ({ date, value: round(value * last, 6) }))
}
const moveOf = (land, from, to) => ({ value: round((to.value / from.value - 1) * 100, 4), unit: 'percent', from: from.date, to: to.date, basis: WITH.has(land.market.id) ? 'payouts' : null })
const facts = ({ market: { id, name, money, fund } }, currency) => ({ basis: WITH.has(id) ? 'with_dividends' : 'without_dividends', currency: currency ?? money, follows: { id: fund ?? id, kind: fund ? 'fund' : 'index', name, ...(fund ? { hasPage: true } : {}), currency: money } })
const quoted = (figures) => [{ provider: 'yfinance', attribution: PUBLISHED.yfinance, figures, ours: figures }]

/** The best and the worst steps from one trading day to the next. */
function largestDays(all, holes = []) {
  const steps = all.slice(1).map((point, index) => ({ from: all[index].date, to: point.date, value: round((point.value / all[index].value - 1) * 100) })).filter(({ from }) => !holes.some((hole) => hole.from === from))
  return { holes, since: all[0].date, best: steps.filter(({ value }) => value > 0).sort((a, b) => b.value - a.value).slice(0, 10), worst: steps.filter(({ value }) => value < 0).sort((a, b) => a.value - b.value).slice(0, 10) }
}
/** The markets whose central bank has enough decisions: one every six weeks since 2021. */
const WITH_DECISIONS = ['qa-north', 'iceland', 'qa-century', 'qa-tardy']
/** How far it moved on the days of a decision and on the others since the first of them. */
function decisionDays(slug, all) {
  const decided = new Set(Array.from({ length: 48 }, (_, index) => plus('2021-01-27', index * 42)))
  const steps = all.slice(1).map((point, index) => ({ from: all[index].date, to: point.date, value: round((point.value / all[index].value - 1) * 100) })).filter(({ to }) => to >= '2021-01-27')
  const on = steps.filter(({ to }) => decided.has(to)), others = steps.filter(({ to }) => !decided.has(to))
  const usual = (some, without) => { const sizes = some.map(({ value }) => Math.abs(value)).sort((a, b) => a - b), half = sizes.length >> 1; return { usual: round(sizes.length % 2 ? sizes[half] : (sizes[half - 1] + sizes[half]) / 2), days: some.length, without } }
  return { since: on[0].to, until: steps.at(-1).to, decisions: usual(on, slug === 'iceland' ? 1 : 0), others: usual(others, slug === 'iceland' ? 12 : 0), largest: [...on].sort((a, b) => Math.abs(b.value) - Math.abs(a.value)).slice(0, 5) }
}
/** The market of a backend that does not know them. */
const WITHOUT_DAYS = ['hungary']
/** The market of a backend that does not know where its return came from. */
const WITHOUT_PARTS = ['hungary', 'qa-south', 'qa-tardy-old']
function partsOf(slug, { market: { id, money, days, fund } }, currency) {
  if (WITHOUT_PARTS.includes(slug)) return {}
  if (slug === 'qa-bent') return { noParts: 'short' }
  const own = marketPoints(slug), basis = WITH.has(id) ? 'with_dividends' : 'without_dividends'
  return returnParts(own, days ? null : besideLine(id, 'level'), currency && currency !== money ? { basis, turned: (date) => DOLLARS_FOR[money](date) / DOLLARS_FOR[currency](date) } : { basis, money: fund ? 'fund_money' : 'same_money' })
}
function marketStudy(slug, land, currency) {
  if (!land.market) return { ...NOTHING_READ, missing: 'no_index', ...(WITHOUT_PARTS.includes(slug) ? {} : { noParts: 'no_value' }) }
  const all = marketPoints(slug, currency), said = facts(land, currency), key = `country:${slug}`
  if (!all) return { ...NOTHING_READ, missing: 'no_rate', ...said, noParts: 'no_value' }
  // The page of a listing is in its money, where an index has none.
  const { days, holes = [], bent } = land.market, largest = bent ? 3 : largestDays(all, holes)
  const decides = WITH_DECISIONS.includes(slug), parted = partsOf(slug, land, currency), end = all.at(-1), unit = land.market.fund ? { kind: 'money', currency: said.currency } : { kind: 'index', currency: null }
  const ranges = [...RANGES.flatMap(([name, months]) => { const from = on(all, months ? monthsBack(end.date, months) : plus(end.date, -7)); return from ? [[name, from]] : [] }), ['All', all[0]]]
  const named = days && [...ranges.map(([, from]) => from.date), ...[...largest.best, ...largest.worst, ...holes].flatMap(({ from, to }) => [from, to])], drawn = days ? drawnAs(all, named) : thinned(all), kept = new Set(drawn.map(({ date }) => date))
  return {
    value: { value: end.value, unit, date: end.date, says: 'market' }, missing: null, change: moveOf(land, all.at(-2), end), unit,
    series: [{ key, name: land.name, points: drawn, holes }], ranges: ranges.map(([name, from]) => ({ key: name, from: from.date, changes: [{ ...moveOf(land, from, end), series: key }] })),
    measures: [measure('below_high', PERCENT, days ? belowHigh(all).filter(({ date }) => kept.has(date)) : belowHigh(drawn), days ? { holes } : {}), measure('usual_day', PERCENT, drawn.slice(12).map(({ date }, index) => ({ date, value: round(0.7 + 0.2 * Math.sin(index / 23), 3) })))], pending: [],
    ...(WITHOUT_DAYS.includes(slug) ? {} : { largestDays: largest }), ...(decides ? { decisionDays: decisionDays(slug, all) } : bent ? { decisionDays: 3 } : {}), ...said, ...parted, title: `${land.market.name}, daily close`, sources: quoted([...(parted.parts ? ['parts'] : []), 'market', 'below_high', 'usual_day', ...(WITHOUT_DAYS.includes(slug) ? [] : ['largest_days']), ...(decides ? ['decision_days'] : [])]).concat(decides ? [{ provider: 'qa_reserve', attribution: 'Source: Qa Reserve, calendar of its meetings.', figures: ['meetings'] }] : []),
  }
}
function marketRow(slug, figure, dates, currency) {
  const land = LANDS[slug], all = marketPoints(slug, currency), row = { instrument: `country:${slug}`, line: 'market', figure, every: 'day', unit: PERCENT, ...facts(land, currency) }
  if (!all) return { ...row, values: dates.map(() => null), days: null, newest: null, missing: 'no_rate' }
  const end = all.at(-1), back = CHANGES[figure], from = back === null ? all.at(-2) : on(all, back ? monthsBack(end.date, back) : plus(end.date, -7))
  return from ? [{ ...row, values: dates.map(() => moveOf(land, from, end).value), days: dates.map(() => end.date), newest: { date: end.date, value: moveOf(land, from, end).value, from: from.date } }] : []
}
const TIES = [0.91, 0.62, -0.18, 0.44]
function related(slug, land, currency) {
  const head = { instrument: { id: `country:${slug}`, kind: 'country', name: land.name } }
  const year = (one) => {
    const of = LANDS[one], all = marketPoints(one, currency), { currency: counted, follows } = facts(of, currency)
    if (!all) return { currency: counted, follows, missing: 'no_rate', change: null, line: null }
    const end = all.at(-1), from = on(all, monthsBack(end.date, 12)) ?? all[0], kept = all.filter(({ date }) => date >= from.date)
    return { currency: counted, follows, missing: null, change: moveOf(of, from, end), line: { from: from.date, to: end.date, values: Array.from({ length: 40 }, (_, index) => round(kept[Math.round(index * (kept.length - 1) / 39)].value / from.value * 100, 2)) } }
  }
  if (!land.market) return { ...head, own: { currency: null, missing: 'no_index', change: null, line: null }, peers: [], pending: [] }
  const own = year(slug)
  if (own.missing) return { ...head, own, peers: [], pending: [] }
  const peers = Object.keys(COUNTRIES).filter((one) => one !== slug && COUNTRIES[one].market).map((one, index) => { const said = year(one); return { ...said, instrument: { id: `country:${one}`, kind: 'country', name: COUNTRIES[one].name }, basis: null, link: said.missing ? null : TIES[index % TIES.length], ...(said.missing ? { noTie: 'few_weeks' } : {}) } })
  return { ...head, own, peers: linkAll(peers, 53), pending: [], sources: quoted(['change_1y']) }
}

function study(slug, land, line, currency) {
  const own = linesOf(land).includes(line), head = { instrument: { id: `country:${slug}`, kind: 'country', name: land.name } }, lines = [...(linesOf(land).includes('output') ? ['output'] : []), ...linesOf(land).filter((key) => key !== 'output'), ...(land.market ? ['market'] : [])].map((key) => ({ key }))
  if (line === 'market') return { ...head, ...marketStudy(slug, land, currency), line, lines }
  if (!own) return { ...head, value: null, missing: 'no_source', change: null, unit: null, series: [], ranges: [], measures: [], pending: [], line, lines }
  const held = points(land, line), last = held.at(-1), rate = line === 'policy_rate', amount = unitOf(line) !== PERCENT, key = `country:${slug}`
  const by = (from, to) => ({ value: amount ? round((to.value / from.value - 1) * 100, 2) : round(to.value - from.value, 2), unit: amount ? 'percent' : 'points', from: from.date, to: to.date, basis: null })
  const lengths = [...(rate || STEP[everyOf(land, line)] === 1 ? [['1Y', 1]] : []), ['5Y', 5], ['10Y', 10]]
  const ranges = [...lengths.map(([name, years]) => [name, back(last.date, years)]).filter(([, from]) => from > held[0].date), ['All', held[0].date]].map(([name, from]) => {
    const start = rate ? { ...held.findLast((point) => point.date <= from), date: from } : held.find((point) => point.date >= from)
    return { key: name, from: start.date, changes: [{ ...by(start, last), series: key }] }
  })
  const moved = rate ? held.findLast((point, index) => index > 0 && point.value !== held[index - 1].value) : last, before = held[held.indexOf(moved) - 1]
  const holes = (land.holes?.[line] ?? []).map((year) => ({ from: `${year - 1}-01-01`, to: `${year + 1}-01-01` }))
  return {
    ...head, value: { value: last.value, unit: unitOf(line), date: last.date, says: line }, missing: null, change: by(before, moved), unit: unitOf(line),
    series: [{ key, name: land.name, points: held, ...(rate ? { draw: 'steps' } : {}), holes }], ranges, measures: [], pending: [], ...meaning(land, line), line, lines, knownFrom: TODAY, sources: sourcesOf([line]),
  }
}

/** How long a figure stands, in months. */
const STANDS = { month: 4, quarter: 9, year: 24 }
const monthsFrom = (from, to) => (Number(to.slice(0, 4)) - Number(from.slice(0, 4))) * 12 + Number(to.slice(5, 7)) - Number(from.slice(5, 7))
function values(query) {
  const one = query.get('instrument')?.split(':')[1], lands = one ? [one] : Object.keys(COUNTRIES), figures = query.get('figures').split(','), every = query.get('every')
  // The last months a page asks for are counted from the day these figures are of, or they would hold none once the tests run long after it.
  const sent = query.get('from') ?? '1960', since = every === 'month' && sent > LAST_MONTHS ? LAST_MONTHS : sent
  const from = Number(since.slice(0, 4)), months = every === 'month' ? monthsFrom(since, TODAY) + 1 : 0
  const dates = months ? Array.from({ length: months }, (_, index) => new Date(Date.UTC(from, Number(since.slice(5, 7)) - 1 + index, 1)).toISOString().slice(0, 10)) : every ? Array.from({ length: 2026 - from + 1 }, (_, index) => `${from + index}-01-01`) : query.get('dates').split(',')
  const moves = figures.filter((figure) => Object.hasOwn(CHANGES, figure)).flatMap((figure) => lands.filter((slug) => LANDS[slug].market).flatMap((slug) => marketRow(slug, figure, dates, query.get('currency'))))
  const rows = lands.flatMap((slug) => figures.filter((figure) => linesOf(LANDS[slug]).includes(figure)).map((figure) => {
    const land = LANDS[slug], held = points(land, figure), rate = figure === 'policy_rate', often = everyOf(land, figure)
    const found = dates.map((date) => {
      if (months) return held.find((point) => point.date === date) ?? null
      if (every) return (rate ? (held.findLast((point) => point.date.slice(0, 4) <= date.slice(0, 4)) ?? null) : held.findLast((point) => point.date.startsWith(date.slice(0, 4)))) ?? null
      const point = held.findLast((item) => item.date <= date) ?? null
      return point && (rate || monthsFrom(point.date, date) < STANDS[often]) ? point : null
    })
    return { instrument: `country:${slug}`, line: null, figure, unit: unitOf(figure), values: found.map((point) => point?.value ?? null), days: every && often === 'year' ? null : found.map((point) => point?.date ?? null), newest: { date: held.at(-1).date, value: held.at(-1).value }, ...meaning(land, figure), ...(rate ? { every: 'day' } : {}) }
  }))
  return { instruments: lands.map((slug) => ({ id: `country:${slug}`, kind: 'country', name: LANDS[slug].name })), every, dates, knownOn: null, missing: null, rows: [...rows, ...moves], sources: [...sourcesOf(figures.filter((figure) => rows.some((row) => row.figure === figure))), ...(moves.length ? quoted(figures.filter((figure) => Object.hasOwn(CHANGES, figure))) : [])] }
}

const LINKED = {
  'central-bank:qa-reserve': ['Qa Reserve', 'central_bank_policy_rate', 'same_series', '2005-01-12'], 'currency:qa-crown': ['Qa crown', 'currency', 'same_currency', null], 'macro:qa-jobs': ['Qa Land jobs', 'unemployment_rate', 'same_place', null], 'yields:qa-land': ['Qa Land government bond yields', 'government_bond_yield', 'same_place', null],
}
function links(slug, land) {
  const found = (land.links ?? []).map((id) => { const [name, relation, basis, date] = LINKED[id], kind = id.split(':')[0]; return { instrument: { id, kind, name }, relation, basis, date, source: basis === 'same_currency' ? null : { provider: 'qa', attribution: 'Source: Qa Statistics Office.' }, ...(basis === 'same_currency' ? { currency: 'QQN' } : {}) } })
  if (land.currency) found.push({ instrument: null, relation: 'currency', basis: 'same_currency', date: null, source: null, currency: land.currency })
  return { instrument: { id: `country:${slug}`, kind: 'country', name: land.name }, counts: {}, links: found }
}

/** The market of this one comes long after its page. */
const LATE_MARKET = { vietnam: 1500, 'qa-tardy': 1500, 'qa-tardy-fund': 1500, 'qa-tardy-one': 1500, 'qa-tardy-old': 1500 }
/** The figures of these, but the one their page opens on. */
const LATE_FIGURES = { 'qa-tardy-figures': 3000, 'qa-tardy-bonds': 3000, 'qa-tardy-few': 7000 }
/** The one its page opens on too: after the band has stopped waiting, so that which figures it has is not known as the page is laid out. */
const LATE_WHOLE = { 'qa-tardy-few': 5000 }
const ok = (body, delayMs = 0) => ({ status: 200, body, delayMs })
const LIMIT = () => ({ status: 429, body: { detail: { code: 'market_limit_reached', message: 'limit' } }, headers: { 'Retry-After': '240' } })
const DOWN = () => ({ status: 500, body: { detail: 'fixture failure' } })
const as = (slug) => ({ ...study('qa-south', COUNTRIES['qa-south'], 'output'), instrument: { id: `country:${slug}`, kind: 'country', name: FAILING[slug] } })
const FAILS = {
  'qa-limit': LIMIT, 'qa-down': DOWN, 'qa-refused': () => ({ status: 409, body: { detail: 'fixture refusal' } }), 'qa-broken': () => ok({ ...as('qa-broken'), ranges: 'none' }),
  // After the band has stopped waiting; and longer than the site waits for any answer.
  'qa-slow': () => ok(as('qa-slow'), 7000), 'qa-stuck': () => ok(as('qa-stuck'), 12_000),
}

/** What the backend answers on one of them, or null for an address that is not here. */
export function instrumentCountriesFixture(path, query = new URLSearchParams()) {
  if (query.has('currency') && !['USD', 'EUR', 'KRW'].includes(query.get('currency')) && (path.startsWith('/v1/instruments/country') || query.get('kind') === 'country')) return UNSUPPORTED
  if (path === '/v1/instruments/values') {
    const slug = query.get('instrument')?.match(/^country:(.+)$/)?.[1]
    if (query.get('kind') === 'country') return ok(values(query))
    if (!slug) return null
    if (slug === 'qa-limit') return LIMIT()
    if (FAILING[slug] || slug === 'qa-partial') return DOWN()
    if (NOTHING[slug]) return ok({ instruments: [{ id: `country:${slug}`, kind: 'country', name: NOTHING[slug].name }], every: query.get('every'), dates: query.get('dates')?.split(',') ?? ['2026-01-01'], knownOn: null, rows: [], sources: [] })
    return LANDS[slug] ? ok(values(query), LATE_FIGURES[slug]) : null
  }
  const [, id = '', end] = path.match(/^\/v1\/instruments\/([^/]+)\/(study|links|related)$/) ?? [], slug = decodeURIComponent(id).match(/^country:(.+)$/)?.[1]
  if (!slug) return null
  if (FAILS[slug]) return end !== 'links' || slug === 'qa-limit' ? FAILS[slug]() : ok(links(slug, { name: FAILING[slug] }))
  if (slug === 'qa-partial' && (end !== 'study' || query.get('line') === 'market')) return DOWN()
  const land = LANDS[slug] ?? NOTHING[slug]
  if (!land) return null
  if (end === 'links') return ok(links(slug, land))
  if (end === 'related') return ok(related(slug, land, query.get('currency')))
  const line = query.get('line')
  if (line && line !== 'market' && !LINES.includes(line)) return { status: 422, body: { detail: 'No such line here.' } }
  if (NOTHING[slug]) return ok({ instrument: { id: `country:${slug}`, kind: 'country', name: land.name }, value: null, missing: line === 'market' ? 'no_index' : 'no_source', ...(line === 'market' ? { noParts: 'no_value' } : {}), change: null, unit: null, series: [], ranges: [], measures: [], pending: [], ...(line ? { line } : {}), lines: [] })
  return ok(study(slug, land, line ?? (linesOf(land).length ? 'output' : 'market'), query.get('currency')), line === 'market' ? LATE_MARKET[slug] : line && line !== 'output' ? LATE_FIGURES[slug] : LATE_WHOLE[slug] ?? 0)
}

/** Their rows in the search list. */
export const instrumentCountriesRows = () => [...Object.entries({ ...LANDS, ...NOTHING }).map(([slug, { name }]) => [slug, name]), ...Object.entries(FAILING)]
  .map(([slug, name]) => ({ id: `country:${slug}`, kind: 'country', slug, name, code: null, aliases: [] }))
