import { instrumentCommoditySupplyFixture } from './instrument-commodity-supply.mjs'
import { instrumentCountriesFixture } from './instrument-countries.mjs'
import { instrumentMarketCompaniesFixture } from './instrument-market-companies.mjs'

/**
 * Invented lines of `/study` that no page opens on, as the backend sends them: who holds the listed shares of a country's
 * companies (`listed_shares`), what a commodity's group of goods added to inflation (`inflation_part_euro_area`) and what
 * shops charge for it (`consumer_prices_euro_area`). No figure here is a real one. The rest of each page is of another
 * invented country or crop.
 *
 * - `country:qa-holders`  31 years; the newest is provisional and counted in another way, so its ranges end a year before
 * - `country:qa-recount`  counted in another way since 2021: a range over it has no changes; two provisional years
 * - `country:qa-shares`   11 years and one without figures; a holder the site has no name for; parts that come to 101; a year not complete
 * - `country:qa-sole`     one year, so no range
 * - `commodity:qa-vapour` a large part of inflation, and a front contract in dollars
 * - `commodity:qa-pods`   a part published as zero, a month's average of a long name, an early inflation
 * - `commodity:qa-husk`   no inflation for the newest month, a group without a weight, and no market price
 * - `commodity:qa-gravel`    no inflation beside it, and a price without an exchange rate
 * - `commodity:qa-rind`   a market that begins later than the shops, in euros, and a year without shops
 * - `-nosource`, `-old` (a backend that does not know the line), `-gone`, `-down`, `-bent` (an answer of another shape)
 * - `-late` its own lines long after the page; `-later` everything, and its own last; `-late-shops` and `-late-part` one of them
 */
const LATE_MS = 3_000, OTHERS_MS = 1_500, EUR = 'EUR'
const round = (value, digits = 2) => Number(value.toFixed(digits)) || 0
const day = (year) => `${year}-01-01`

/** `shares` are of the newest year, `was` of the first. Between them every holder goes from the one to the other, unevenly. */
const HELD = {
  'qa-holders': { name: 'Qa Holders', first: 1995, total: 2.883e12, now: { abroad: 53.2, companies: 22.37, financial: 13.15, households: 6.51, state: 4.76 }, was: { abroad: 28.85, companies: 21.1, financial: 23.55, households: 20.95, state: 5.55 }, provisional: [2025], breaks: [2025] },
  'qa-recount': { name: 'Qa Recount', first: 2005, total: 6.1e11, now: { companies: 41.3, abroad: 30.2, households: 14.1, state: 9.4, financial: 5 }, was: { companies: 30, abroad: 25, households: 27, state: 12, financial: 6 }, provisional: [2024, 2025], breaks: [2021] },
  'qa-shares': { name: 'Qa Shares', first: 2015, total: 7.4e10, now: { abroad: 76.5, pension_funds: 12.5, state: 8, households: 4 }, was: { abroad: 70, pension_funds: 9, state: 15, households: 6 }, provisional: [], breaks: [], without: 2018, leftOut: [2026] },
  'qa-sole': { name: 'Qa Sole', first: 2025, total: 8.01e9, now: { abroad: 58.8, state: 29.8, households: 11.4 }, was: {}, provisional: [], breaks: [] },
}
const GONE = 'recounted'
function owners(slug, { name, first, total, now, was, provisional, breaks, without, leftOut = [] }) {
  const LAST = 2025, years = Array.from({ length: LAST - first + 1 }, (_, at) => first + at), keys = Object.keys(now)
  const raw = (key, year) => { const part = (year - first) / (LAST - first); return was[key] + (now[key] - was[key]) * part + 1.6 * Math.sin(year * 1.3 + keys.indexOf(key) * 2.1) * (year === first ? 0 : 1) }
  const shareAt = (key, year) => (year === LAST ? now[key] : round((raw(key, year) / keys.reduce((sum, one) => sum + raw(one, year), 0)) * 100))
  const newest = Math.min(LAST, ...breaks.filter((year) => year === LAST).map((year) => year - 1))
  const ranges = [['5Y', 5], ['10Y', 10], ['20Y', 20], ['All', null]].flatMap(([key, back]) => {
    const from = back === null ? first : newest - back
    if (from < first || (back !== null && from === first) || from === newest) return []
    const crossed = breaks.some((year) => year > from && year <= newest)
    // A holder that is not in the first year is measured from its own.
    return [{ key, from: day(from), changes: crossed ? [] : keys.map((holder) => { const start = holder === 'state' && slug === 'qa-shares' ? from + 1 : from; return { value: round(shareAt(holder, newest) - shareAt(holder, start)), unit: 'points', from: day(start), to: day(newest), basis: null, series: holder } }) }]
  })
  return {
    instrument: { id: `country:${slug}`, kind: 'country', name }, value: { value: total, unit: { kind: 'money-compact', currency: EUR }, date: day(LAST), says: 'listed_shares' }, missing: null, change: null, unit: { kind: 'percent', currency: null },
    series: keys.map((key) => ({ key, name: null, title: `Shares held by ${GONE} ${key}, in millions`, points: years.filter((year) => year !== without).map((year) => ({ date: day(year), value: shareAt(key, year) })), holes: without ? [{ from: day(without - 1), to: day(without + 1) }] : [] })),
    ranges, measures: [], pending: [], every: 'year', title: 'Listed shares at the end of the year, in millions', line: 'listed_shares',
    owners: { date: day(LAST), provisional: provisional.includes(LAST), provisionalYears: provisional.map(day), leftOut: leftOut.map(day), total: round(keys.reduce((sum, key) => sum + now[key], 0)), holders: keys.map((key) => ({ key, title: `Shares held by ${GONE} ${key}, in millions`, amount: round(total * now[key] / 100, 0), share: now[key] })), breaks: breaks.map(day) },
    knownFrom: '2026-12-27',
    sources: [{ provider: 'qa_stats', attribution: 'Source: Qa Statistics, balance sheets.', figures: ['listed_shares', 'holders', 'shares_of_holders'], ours: ['shares_of_holders'] }],
  }
}

const AREA = { id: 'macro:euro-area-inflation', kind: 'macro', name: 'Euro area inflation' }
const GOODS = {
  'qa-vapour': { name: 'Qa vapour', from: 2018, goods: { name: 'Vapour through pipes', weight: 15.13 }, size: 0.42, now: 0.36, shops: 24, market: { title: 'Vapour, Qa hub, front contract', basis: 'front_contract', currency: 'USD' } },
  'qa-pods': { name: 'Qa pods', from: 2002, goods: { name: 'Pods, husks of pods and what is used in their place', weight: 4.31 }, size: 0.05, now: 0, early: true, shops: 9, market: { title: 'Pods, mild sorts of the southern hills, by the average of a month', basis: 'month_average', currency: 'USD' } },
  'qa-husk': { name: 'Qa husk', from: 2010, goods: { name: 'Husks', weight: null }, size: 0.12, now: -0.04, without: true, shops: 7, market: { missing: 'no_price' } },
  'qa-gravel': { name: 'Qa gravel', from: 2016, goods: { name: 'Rings and watches', weight: 5.2 }, size: 0.08, now: 0.07, alone: true, shops: 8, market: { title: 'Gravel, Qa exchange', basis: 'month_average', currency: 'KRW', missing: 'no_rate' } },
  'qa-rind': { name: 'Qa rind', from: 2012, goods: { name: 'Rind', weight: 1.6 }, size: 0.03, now: 0.02, shops: 5, later: 2019, hole: 2015, market: { title: 'Rind, Qa market', basis: 'month_average', currency: EUR } },
}
const MONTHS = (from) => Array.from({ length: (2026 - from) * 12 + 11 }, (_, at) => new Date(Date.UTC(from, at, 1)).toISOString().slice(0, 10))
const wave = (at, seed, size, digits) => round(size * (Math.sin(at / 9 + seed) + 0.45 * Math.sin(at / 3.7 + seed * 2)) / 1.2, digits)
function rangesOf(lines, last) {
  const first = lines[0].points[0].date
  return [['6M', 6], ['1Y', 12], ['5Y', 60], ['10Y', 120], ['All', null]].flatMap(([key, months]) => {
    const from = months === null ? first : new Date(Date.UTC(Number(last.slice(0, 4)), Number(last.slice(5, 7)) - 1 - months, 1)).toISOString().slice(0, 10)
    if (from < first || (months !== null && from === first)) return []
    return [{ key, from, changes: lines.flatMap(({ key: series, points }) => { const start = points.find((point) => point.date >= from), end = points.at(-1); return start ? [{ value: round(end.value - start.value), unit: 'points', from: start.date, to: end.date, basis: null, series }] : [] }) }]
  })
}
function line(slug, land, { key, says, kind, series, ...more }) {
  const last = series[0].points.at(-1), unit = { kind, currency: null }, before = series[0].points.at(-2), { goods } = land
  return {
    instrument: { id: `commodity:${slug}`, kind: 'commodity', name: land.name }, value: { value: last.value, unit, date: last.date, says }, missing: null, change: { value: round(last.value - before.value), unit: 'points', from: before.date, to: last.date, basis: null }, unit,
    series, ranges: rangesOf(series, last.date), measures: [], pending: [], every: 'month', title: `Qa ${says}`, line: key, goods: { name: goods.name, weight: goods.weight && { date: '2026-01-01', value: goods.weight } }, ...more,
  }
}
function inflationPart(slug, land) {
  const months = MONTHS(land.from), own = months.map((date, at) => ({ date, value: at === months.length - 1 ? land.now : wave(at, 1, land.size, 2) })), all = months.map((date, at) => ({ date, value: round(2.4 + wave(at, 2, 2.6, 1), 1) })).slice(0, land.without ? -1 : undefined)
  const series = [{ key: `commodity:${slug}`, name: land.name, points: own, holes: [] }, ...(land.alone ? [] : [{ key: AREA.id, name: null, title: 'All prices', points: all, holes: [] }])]
  return line(slug, land, {
    key: 'inflation_part_euro_area', says: 'inflation_part', kind: 'points', series,
    ...(land.alone ? {} : { inflation: { instrument: AREA, newest: land.without ? null : { ...all.at(-1), early: Boolean(land.early) } } }),
    sources: [{ provider: 'qa_stats', attribution: 'Source: Qa Statistics, prices.', figures: ['inflation_part', 'consumer_weight', 'change_12m'], ours: [] }],
  })
}
function consumerPrices(slug, land) {
  const months = MONTHS(land.from), shops = months.map((date, at) => ({ date, value: round(3 + wave(at, 0.6, land.shops, 1), 1) })).filter(({ date }) => !date.startsWith(`${land.hole}-`)), traded = months.map((date, at) => ({ date, value: round(4 + wave(at + 5, 0.6, land.shops * 4, 1), 1) })).filter(({ date }) => date >= day(land.later ?? 0)), { title = null, basis = null, currency = null, missing = null } = land.market
  const series = [{ key: `commodity:${slug}`, name: land.name, points: shops, holes: land.hole ? [{ from: `${land.hole - 1}-12-01`, to: `${land.hole + 1}-01-01` }] : [] }, ...(missing ? [] : [{ key: 'market', name: null, title, points: traded, holes: [] }])]
  return line(slug, land, {
    key: 'consumer_prices_euro_area', says: 'consumer_prices_12m', kind: 'percent', series, market: { line: missing === 'no_price' ? null : 'front', title, basis, currency, countedIn: EUR, missing, newest: missing ? null : traded.at(-1) },
    sources: [{ provider: 'qa_stats', attribution: 'Source: Qa Statistics, prices.', figures: ['consumer_prices_12m', 'consumer_weight'], ours: [] }, ...(missing ? [] : [{ provider: 'qa_market', attribution: 'Source: Qa Exchange.', figures: ['market_12m'], ours: ['market_12m'] }])],
  })
}

const LINES = { listed_shares: owners, inflation_part_euro_area: inflationPart, consumer_prices_euro_area: consumerPrices }
const WAYS = ['-late', '-later', '-late-shops', '-late-part', '-nosource', '-old', '-gone', '-down', '-bent']
const KNOWN = {
  ...Object.fromEntries(Object.entries(HELD).flatMap(([slug, of]) => ['', ...(slug === 'qa-holders' ? WAYS : slug === 'qa-shares' ? ['-late'] : [])].map((way) => [`country:${slug}${way}`, { of, way }]))),
  ...Object.fromEntries(Object.entries(GOODS).flatMap(([slug, of]) => ['', ...(slug === 'qa-pods' ? WAYS : ['-late'])].map((way) => [`commodity:${slug}${way}`, { of, way }]))),
}
const FAILS = { '-old': { status: 422, body: { detail: 'No such line.' } }, '-gone': { status: 404, body: { detail: 'Not Found' } }, '-down': { status: 500, body: { detail: 'fixture failure' } } }
const isLate = (way, key) => way === '-late' || way === '-later' || (way === '-late-shops' && key === 'consumer_prices_euro_area') || (way === '-late-part' && key === 'inflation_part_euro_area')

/** The rest of a page is another one's, under its own name. */
function rest(id, { of, way }, end, query) {
  const country = id.startsWith('country:'), [from, name] = country ? ['country:qa-north', 'Qa North'] : ['commodity:qa-maize', 'Qa maize'], path = `/v1/instruments/${from}/${end}`
  const came = country ? instrumentMarketCompaniesFixture(path, query) ?? instrumentCountriesFixture(path, query) : instrumentCommoditySupplyFixture(path, query)
  if (!came) return null
  const body = JSON.parse(JSON.stringify(came.body).replaceAll(`"${from}"`, `"${id}"`).replaceAll(`"${name}"`, `"${of.name}"`))
  return { ...came, body, ...(way === '-later' && end !== 'study' ? { delayMs: OTHERS_MS } : {}) }
}

/** What the backend answers on one of them, or null for an address that is not here. */
export function instrumentStudyLinesFixture(path, query = new URLSearchParams()) {
  const [, sent = '', end] = path.match(/^\/v1\/instruments\/([^/]+)\/([\w-]+)$/) ?? [], id = decodeURIComponent(sent), known = KNOWN[id], key = query.get('line')
  if (!known) return null
  if (end !== 'study' || !Object.hasOwn(LINES, key ?? '')) return rest(id, known, end, query)
  const { of, way } = known, slug = id.split(':')[1], delay = isLate(way, key) ? { delayMs: LATE_MS } : {}
  if (FAILS[way]) return FAILS[way]
  // The past has the figures of the first day they were read, and nothing before it.
  if (query.has('known_on') && query.get('known_on') < '2026-12-27') return { status: 404, body: { detail: { code: 'not_known', knownFrom: '2026-12-27' } } }
  const body = LINES[key](slug, of)
  if (way === '-nosource') return { status: 200, body: { instrument: body.instrument, value: null, missing: 'no_source', change: null, unit: null, series: [], ranges: [], measures: [], pending: [], line: key } }
  return { status: 200, body: way === '-bent' ? { ...body, series: 'none' } : body, ...delay }
}

/** Their rows in the search list. */
export const instrumentStudyLinesRows = () => Object.entries(KNOWN).map(([id, { of }]) => ({ id, kind: id.split(':')[0], slug: id.split(':')[1], name: of.name, aliases: [] }))
