import { GOVERNMENT_BONDS, linkAll, linkOf, throughTime, withMoves } from './links.mjs'
/**
 * Synthetic answers on invented funds, used ONLY by the Playwright backend stub and the unit tests of the
 * fund page. This is not production data and must never be imported by application code.
 *
 * The shapes follow finance-backend's `/v1/instruments/{id}/members`, `/members/history`, `/overlap`,
 * `/related`, `/study`, `/exposure` and `/income` (`docs/api-contract.json`), read by `lib/instruments/fund-reader.ts`.
 *
 * QAFLC  shares: 1,230 holdings over two pages, two contracts, one of them of unknown size, prices of 12 years.
 * QAFLB  bonds: 24 of them on four dates, and a cash fund, all of one country. It pays once a year, and what it paid in 2022 cannot be confirmed.
 * QAFNP  QAFLC's holdings; its prices are refused (409).
 * QAFNB  QAFLB's holdings; its prices are refused (409), so nobody ever knows whether it has more tabs before the answers come.
 * QAFNL  a fund with no list: it keeps the company page.
 * QAFLM  its holdings came once; from the second read on, the reader is over the limit (429).
 * QAFOW  never paid; owes more than it owns in one country and in cash, stands by country, and has prices in dollars only (422).
 * QAFUN  a fund of the search list whose holdings do not come (500).
 * QAFMI  its holdings are here and its prices are missing.
 * QAFIS  its newest payout has not come: what it paid ends the day before. Bonds of 60 issuers in three kinds, two issuers with one name, and a cash fund.
 * QAFIP  QAFIS's holdings; its issuers are still being added up in every other answer, so one test alone reads it. QAFIR: the same, all added up.
 *
 * Cost and size in `/related`: QAFLC has both, a cost that changed and three funds like it, one of them without a cost. QAFLB has both and none
 * like it. QAFIS has a size and no cost. QAFIP and QAFIR have neither. QAFOW's answer is of a backend that does not send them yet.
 * `compared` has every other fund with a figure, QAFZZ too, which is in nobody's `peers`.
 */

const LAST = '2026-12-18'
export const round = (value, digits = 12) => Number(value.toFixed(digits))
export const add = (values) => values.reduce((all, value) => all + value, 0)
const dayBefore = (date, days) => new Date(Date.parse(date) - days * 86_400_000).toISOString().slice(0, 10)

export const FUNDS = [
  { id: 'QAFLC', name: 'Qa Large Companies ETF', line: 'ETF' }, { id: 'QAFLB', name: 'Qa Long Bonds ETF', line: 'Bond ETF' },
  { id: 'QAFNP', name: 'Qa Checked Prices ETF', line: 'ETF' }, { id: 'QAFNB', name: 'Qa Checked Bonds ETF', line: 'Bond ETF' }, { id: 'QAFNL', name: 'Qa Unlisted Holdings ETF', line: 'ETF' }, { id: 'QAFLM', name: 'Qa Busy Hours ETF', line: 'ETF' },
  { id: 'QAFOW', name: 'Qa Long and Short ETF', line: 'ETF' }, { id: 'QAFUN', name: 'Qa Silent Holdings ETF', line: 'ETF' }, { id: 'QAFMI', name: 'Qa Missing Prices ETF', line: 'ETF' },
  { id: 'QAFIS', name: 'Qa Whole Bond Market ETF', line: 'Bond ETF' }, { id: 'QAFIP', name: 'Qa New Bond List ETF', line: 'Bond ETF' }, { id: 'QAFIR', name: 'Qa Read Bond List ETF', line: 'Bond ETF' },
]
/** Funds around them, known by their prices only. */
const AROUND = Array.from({ length: 12 }, (_, index) => ({ id: `QAFX${String.fromCharCode(65 + index)}`, name: `Qa Neighbour ${index + 1} ETF` }))
/** One no other is close to: its cost and size are known, and it is among nobody's `peers`. */
const FAR = { id: 'QAFZZ', name: 'Qa Far Away ETF' }
/** One with every other that a fund is measured against, which come late, and so do its prices. */
const BROAD = { id: 'QAFEO', name: 'Qa Eight Others ETF', line: 'ETF' }
/** Funds that the list has and no filing says the holdings of. `ticker-page.mjs` has what their source says of them. */
const UNLISTED = [{ id: 'QAFGB', name: 'Qa Pence Fund ETF', line: 'ETF', currency: 'GBp' }, { id: 'QAFUND', name: 'Qa World Shares', line: 'ETF' }, { id: 'QAYIELD', name: 'Qa High Income Fund', line: 'ETF' }, { id: 'QAFILED', name: 'Qa Filing Fund ETF', line: 'ETF' }, { id: 'QAFND', name: 'Qa Kept Fund ETF', line: 'ETF' }]
const isUnlisted = (id) => id === 'QAFNL' || UNLISTED.some((fund) => fund.id === id)
const nameOf = (id) => [...FUNDS, ...UNLISTED, BROAD, ...AROUND, FAR].find((fund) => fund.id === id)?.name ?? null
const instrument = (id) => ({ id, kind: 'fund', name: nameOf(id) })

const SECTORS = ['Technology', 'Health Care', 'Financials', 'Energy', null], COUNTRIES = ['US', 'US', 'US', 'IE', 'GB', 'JP']
const COMPANIES = 1230, PAGE_ROWS = 1000

/** The years its bonds fall due, with one, 2044, that has none. */
const dueYear = (index) => { const after = (index * 7) % 12; return 2041 + after + (after > 2 ? 1 : 0) }

const scaled = (raw, whole) => { const all = add(raw); return raw.map((value) => round((value / all) * whole)) }
const SHARES = scaled(Array.from({ length: COMPANIES }, (_, index) => 1 / (index + 6) ** 1.25), 0.996).map((weight, index) => ({
  key: `qa-share-${index}`, name: `Qa Company ${index + 1}`, country: COUNTRIES[(index * 5) % 6], kind: 'Shares',
  ...(index % 4 ? { listing: `QAC${index + 1}` } : {}), ...(SECTORS[index % 5] ? { sector: SECTORS[index % 5] } : {}), weight,
}))
const BONDS = [
  ...scaled(Array.from({ length: 24 }, (_, index) => 30 - index), 0.97).map((weight, index) => ({
    key: `qa-bond-${index}`, name: 'Qa Treasury', country: 'US', kind: 'Bond', maturity: `${dueYear(index)}-${index % 2 ? '02' : '08'}-15`, coupon: 2 + (index % 9) * 0.375, couponKind: 'Fixed', weight,
  })),
  { key: 'qa-cash', name: 'Qa Cash Fund', country: 'US', kind: 'Cash fund', weight: 0.012 },
]
/** Largest first, as the backend sends them: what is owed comes last. */
const OWING = [['Alpha', 'US', 0.9], ['Beta', 'JP', 0.4], ['Treasury', 'US', 0.05], ['Cash', 'US', -0.3], ['Delta', 'JP', -0.45]].map(([name, country, weight]) => ({
  key: `qa-owing-${name}`, name: `Qa ${name}`, country, kind: name === 'Cash' || name === 'Treasury' ? 'Cash fund' : 'Shares', weight,
}))
/** What issuer `index` sold: the first two much more than the others, the second mostly mortgage bonds. */
const ISSUED = [['Qa Treasury', 0.4, 0], ['Qa Homes', 0.004, 0.1], ...Array.from({ length: 58 }, (_, index) => [index < 2 ? 'Qa Twin' : `Qa Issuer ${index + 1}`, 0.016 / (1 + index / 4), index % 9 ? 0 : 0.002])]
const MARKET = [
  ...ISSUED.flatMap(([name, bonds, mortgages], issuer) => [['Bond', bonds], ['Mortgage bond', mortgages]].flatMap(([kind, weight]) => (weight ? Array.from({ length: 6 }, (_, index) => ({
    key: `qa-market-${issuer}-${kind}-${index}`, name, issuer, country: 'US', kind, maturity: `${2030 + index * 3}-06-15`, coupon: 3 + index * 0.25, couponKind: 'Fixed', weight: round(weight / 6),
  })) : []))),
  { key: 'qa-market-cars', name: 'Qa Car Loans', issuer: 'cars', country: 'US', kind: 'Asset-backed bond', maturity: '2029-01-15', coupon: 5, couponKind: 'Fixed', weight: 0.002 },
  { key: 'qa-market-cash', name: 'Qa Cash Fund', issuer: 'cash', country: 'US', kind: 'Cash fund', weight: 0.03 },
].sort((a, b) => b.weight - a.weight)
const HELD = { QAFIS: MARKET, QAFIP: MARKET, QAFIR: MARKET, QAFLC: SHARES, QAFNP: SHARES, QAFLM: SHARES, QAFLB: BONDS, QAFNB: BONDS, QAFOW: OWING, QAFMI: SHARES, QAFEO: SHARES }
const DATES = ['2025-12-31', '2026-03-31', '2026-06-30', '2026-09-30']

const listOf = (id, date) => ({
  date, published: dayBefore(date, -55), source: { code: 'sec_nport', name: 'SEC filing, form N-PORT' }, reference: `qa-${id}-${date}`, url: `https://example.com/${id}/${date}`,
  coverage: 'full', count: HELD[id].length, netAssets: 41_000_000_000, currency: 'USD',
})
const totals = (rows) => ({ count: rows.length, weight: round(add(rows.map((row) => row.weight))) })
const CONTRACTS = [
  { key: 'qa-forward', name: 'Qa Forward', weight: 0.0003, kind: 'forward', expiry: '2026-12-16', bought: 2_000_000, boughtCurrency: 'EUR', sold: 2_200_000, soldCurrency: 'USD' },
  { key: 'qa-future', name: 'Qa Future', weight: 0.0001, kind: 'future', underlying: 'Qa Index', side: 'Long', expiry: '2026-12-18', amount: 5_000_000, amountCurrency: 'EUR' },
]
const derivatives = (id) => (['QAFLC', 'QAFNP', 'QAFLM', 'QAFMI'].includes(id) ? { count: 2, weight: 0.0004, amountShare: null, amountCount: 1 } : { count: 0, weight: 0, amountShare: null, amountCount: 0 })

export function groupsOf(rows) {
  const groups = new Map()
  for (const { kind, country, sector, weight } of rows) {
    const key = `${kind}|${country}|${sector}`, group = groups.get(key) ?? { kind, country, ...(sector ? { sector } : {}), count: 0, weight: 0 }
    groups.set(key, { ...group, count: group.count + 1, weight: group.weight + weight })
  }
  return [...groups.values()].map((group) => ({ ...group, weight: round(group.weight) })).sort((a, b) => b.weight - a.weight)
}

const byKind = (rows) => ({ ...totals(rows), kinds: [...new Set(rows.map((row) => row.kind))].map((kind) => ({ kind, ...totals(rows.filter((row) => row.kind === kind)) })).sort((a, b) => b.weight - a.weight) })
/** The 50 largest issuers and the others together. */
function issuersOf(rows) {
  const by = new Map()
  for (const row of rows) by.set(row.issuer ?? row.name, [...(by.get(row.issuer ?? row.name) ?? []), row])
  const all = [...by.values()].map((held) => ({ name: held[0].name, ...byKind(held), held })).sort((a, b) => b.weight - a.weight), others = all.slice(50)
  return { rows: all.slice(0, 50).map(({ name, count, weight, kinds }) => ({ name, count, weight, kinds })), others: { issuers: others.length, ...byKind(others.flatMap(({ held }) => held)) } }
}
const ISSUERS = Object.fromEntries(Object.entries(HELD).map(([id, rows]) => [id, issuersOf(rows)]))
const sentRow = (row) => ({ ...row, issuer: undefined })

let newLists = 0
export function members(id, page) {
  const rows = HELD[id], pages = Math.ceil(rows.length / PAGE_ROWS)
  if (page >= pages) return { status: 404, body: { detail: 'no_such_page' } }
  const pending = id === 'QAFIP' && page === 0 && (newLists += 1) % 2 === 1
  return { status: 200, body: {
    instrument: instrument(id), dates: DATES, pending: pending ? ['issuers'] : [], list: listOf(id, DATES.at(-1)), page, pages, pageRows: PAGE_ROWS,
    holdings: { ...totals(rows), groups: groupsOf(rows), ...(pending ? {} : { issuers: ISSUERS[id] }), owed: totals(rows.filter((row) => row.weight < 0)), rows: rows.slice(page * PAGE_ROWS, (page + 1) * PAGE_ROWS).map(sentRow) },
    derivatives: { ...derivatives(id), rows: page === 0 && derivatives(id).count ? CONTRACTS : [] }, collateral: { count: 0, weight: 0, rows: [] },
  } }
}

/** What it held before: the same names, some of them not there yet or since gone. */
export function history(id) {
  const now = HELD[id], gone = { key: 'qa-gone', name: 'Qa Former Company', country: 'US', kind: 'Shares', weight: 0.02 }
  const rows = id === 'QAFLB' ? now : [...now, gone]
  const at = DATES.map((_, index) => rows.map((row, order) => (row === gone ? (index < 2 ? row.weight : null) : index === 0 && order === 2 ? null : round(row.weight * (1 - (DATES.length - 1 - index) * 0.02 * ((order % 3) - 1))))))
  const sumBy = (keep) => at.map((weights) => { const held = rows.flatMap((row, order) => (keep(row) && weights[order] !== null ? [weights[order]] : [])); return held.length ? round(add(held)) : null })
  const each = (key) => [...new Set(rows.map((row) => row[key] ?? null))].map((value) => ({ [key]: value, weights: sumBy((row) => (row[key] ?? null) === value) }))
  const years = [...new Set(rows.flatMap((row) => (row.maturity ? [Number(row.maturity.slice(0, 4))] : [])))].sort()
  return { status: 200, body: {
    instrument: instrument(id),
    dates: DATES.map((date, index) => {
      const weights = at[index].filter((weight) => weight !== null).sort((a, b) => b - a), whole = round(add(weights)), top = (count) => round(add(weights.slice(0, count)))
      return { ...listOf(id, date), holdings: { count: weights.length, weight: whole }, derivatives: derivatives(id), largest1: top(1), largest10: top(10), largest50: top(50), likeEqual: round(whole ** 2 / add(weights.map((weight) => weight ** 2))) }
    }),
    members: rows.map((row, order) => ({ ...row, weight: undefined, followed: true, weights: at.map((weights) => weights[order]) })).slice(0, 40).concat(id === 'QAFLB' ? [] : [{ key: gone.key, name: gone.name, country: gone.country, kind: gone.kind, followed: true, weights: at.map((weights) => weights.at(-1)) }]),
    countries: each('country'), sectors: each('sector'),
    maturities: years.map((year) => ({ year, weights: sumBy((row) => row.maturity?.startsWith(String(year))) })),
  } }
}

function overlap(id) {
  const own = { instrument: instrument(id), list: listOf(id, DATES.at(-1)), holdings: totals(HELD[id]), derivatives: derivatives(id) }
  // Nothing close to the bond fund: the page says so.
  const shares = id === 'QAFLB' ? [0.031, 0.004] : [0.62, 0.18, 0.049]
  const peers = shares.map((shared, index) => ({
    instrument: instrument(AROUND[index].id), list: { ...listOf(id, index === 1 ? DATES[2] : DATES.at(-1)), reference: `qa-${AROUND[index].id}` }, holdings: { count: 300, weight: 0.99 }, derivatives: derivatives(id),
    daysApart: index === 1 ? 92 : 0, farApart: index === 1, shared, count: 200 - index * 60, ownInBoth: shared, ownComparable: 0.98, inBoth: shared, comparable: 0.98,
    largest: HELD[id].slice(0, 5).map(({ weight, ...row }, order) => ({ ...row, own: weight, other: round(weight * (1.2 - order * 0.1)) })),
  }))
  const ids = [id, ...peers.map((peer) => peer.instrument.id)]
  const pairs = ids.flatMap((a, one) => ids.slice(one + 1).map((b, two) => ({ a, b, shared: one === 0 ? shares[two] : 0.1 })))
  return { status: 200, body: { own, compared: 60, peers, pairs } }
}

/** Euros to a dollar of the synthetic world. */
const RATE = { USD: 1, EUR: 0.9 }
const yearIn = (currency, value) => ({ currency, missing: null, change: { value, unit: 'percent', from: '2025-12-18', to: LAST, basis: 'payouts' }, line: { from: '2025-12-18', to: LAST, values: Array.from({ length: 40 }, (_, index) => round(100 + (value * index) / 39 + Math.sin(index / 3) * 1.5, 2)) } })

const costing = (value, afterWaivers = false) => ({ cost: { value, afterWaivers, prospectus: '2026-04-28' } })
const sized = (value, currency, date = '2026-09-30') => ({ netAssets: { value: round(value * RATE[currency], 2), currency, date, missing: null, source: 'filings' } })
/** What a fund costs and its size, as `/related` says them of the fund asked for. */
const ownFigures = (id, currency) => ({
  QAFLC: { ...costing(0.0009, true), ...sized(4.1e10, currency), costs: [['2012-05-11', 0.002, false], ['2016-05-12', 0.0014, false], ['2021-05-14', 0.0009, true]].map(([since, value, waived]) => ({ since, ...costing(value, waived).cost })), alike: ['QAFXB', 'QAFXA', 'QAFXC'] },
  QAFLB: { ...costing(0.0015), ...sized(9e9, currency), costs: [{ since: '2012-05-11', ...costing(0.0015).cost }], alike: [] },
  QAFIS: { ...sized(9e10, currency), alike: ['QAFXC'] },
  QAFIP: { alike: [] }, QAFIR: { alike: [] },
}[id])
/** The third around them has no cost, the fourth neither. */
const peerFigures = (index, currency) => (index === 3 ? {} : { ...(index === 2 ? {} : costing(round(0.0004 + index * 0.0008, 6), index === 1)), ...sized(8e10 / (index + 1), currency, index === 0 ? '2026-08-31' : undefined) })
const comparedWith = (id, currency) => [...FUNDS, ...AROUND, FAR].flatMap((fund) => {
  const { cost, netAssets } = (fund === FAR ? { ...costing(0.005), ...sized(2e9, currency) } : AROUND.includes(fund) ? peerFigures(AROUND.indexOf(fund), currency) : ownFigures(fund.id, currency)) ?? {}
  return fund.id !== id && (cost || netAssets) ? [{ instrument: instrument(fund.id), ...(cost ? { cost } : {}), ...(netAssets ? { netAssets } : {}) }] : []
}).sort((a, b) => a.instrument.id.localeCompare(b.instrument.id))

function related(id, currency) {
  const extra = currency === 'EUR' ? -4 : 0, mine = ownFigures(id, currency)
  return { status: 200, body: {
    instrument: instrument(id), own: yearIn(currency, 11 + extra), pending: [], ...mine,
    ...(mine ? { compared: comparedWith(id, currency) } : {}),
    peers: linkAll([...FUNDS.filter((fund) => fund.id !== id && !['QAFNP', 'QAFNB', 'QAFMI', 'QAFOW', 'QAFUN', 'QAFIS', 'QAFIP', 'QAFIR'].includes(fund.id)), ...AROUND].map((fund, index) => ({
      ...yearIn(currency, round(14 - index * 1.7 + extra, 2)), instrument: instrument(fund.id), link: round(0.96 - index * 0.055, 3),
      basis: index === 6 ? null : { code: 'shared_weight', value: { QAFXA: 0.62, QAFXB: 0.18, QAFXC: 0.049 }[fund.id] ?? 0 },
    })), 52),
  } }
}

const RANGES = [['1W', 7], ['1M', 30], ['6M', 182], ['1Y', 365], ['5Y', 1826], ['10Y', 3652], ['All', 4380]]
function study(id, currency) {
  const rate = RATE[currency], weeks = Array.from({ length: 627 }, (_, index) => 4382 - index * 7).filter((days) => days >= 0)
  const closes = (days) => days.map((ago) => { const index = (4382 - ago) / 7; return { date: dayBefore(LAST, ago), value: round(rate * (40 + index * 0.16 + Math.sin(index / 17) * 6), 4) } })
  // One close a week, and one on the day a period starts, as a line of daily closes has.
  const weekly = closes(weeks), line = closes([...new Set([...weeks, ...RANGES.map(([, ago]) => ago)])].sort((a, b) => b - a))
  const measure = (key, unit, value, more = {}) => {
    const points = weekly.slice(52).map(({ date }, index) => ({ date, value: round(value(index), 4) })), values = points.map((point) => point.value).sort((a, b) => a - b), part = (share) => values[Math.floor((values.length - 1) * share)]
    return { key, unit, draw: 'line', covers: null, points, place: { date: points.at(-1).date, since: points[0].date, years: 11, low: values[0], high: values.at(-1), usual: { low: part(0.1), high: part(0.9) } }, ...more }
  }
  const percent = { kind: 'percent', currency: null }, last = line.at(-1).value
  return { status: 200, body: {
    instrument: instrument(id), value: { value: round(last, 2), unit: { kind: 'money', currency }, date: LAST, says: 'close' }, missing: null,
    change: { value: 0.42, unit: 'percent', from: '2026-12-17', to: LAST, basis: 'payouts' }, unit: { kind: 'money', currency },
    series: [{ key: id, name: nameOf(id), points: line }],
    ranges: RANGES.map(([key, ago]) => {
      const from = [...line].reverse().find((point) => point.date <= dayBefore(LAST, ago)) ?? line[0]
      return { key, from: from.date, changes: [{ series: id, value: round((last / from.value - 1) * 100, 2), unit: 'percent', from: from.date, to: LAST, basis: 'payouts' }] }
    }),
    measures: [
      measure('below_high', percent, (index) => -6 - Math.sin(index / 9) * 6), measure('usual_day', percent, (index) => 0.7 + Math.sin(index / 13) * 0.3),
      measure('year_return', percent, (index) => 9 + Math.sin(index / 11) * 14), measure('net_assets', { kind: 'money-compact', currency }, (index) => rate * (2e10 + index * 3.6e7), { covers: 'whole_fund', draw: 'steps' }),
      measure('largest_10', percent, (index) => 24 + Math.sin(index / 40) * 2, { draw: 'steps' }),
    ],
    pending: [],
  } }
}

/** How it moved with others and what the exchange rate did. QAFXC's prices are of two years, so it has no longer window. */
function exposure(id, currency) {
  const others = [['SPY', 'Qa Tracker of 500', 0.9, 520], ['TLT', 'Qa Tracker of Bonds', -0.4, 520], ['QAFXC', nameOf('QAFXC'), 0.2, 104]].filter(([other]) => other !== id)
  const effect = (code, turn) => ({ currency: code, years: Array.from({ length: 10 }, (_, index) => { const own = round(8 + Math.sin(index) * 14, 1), rate = round(Math.cos(index + turn) * 5, 1); return { year: 2017 + index, own, effect: rate, total: round(own + rate, 1), to: index === 9 ? LAST : null } }) })
  return { status: 200, body: {
    instrument: instrument(id), traded: 'USD', currency, missing: null,
    ...withMoves(others.map(([other, name, link, count], place) => {
      return {
        instrument: { id: other, kind: 'fund', name },
        windows: [['1Y', 52], ['3Y', 156], ['10Y', 520]].filter(([, weeks]) => weeks <= count).map(([key, weeks], index) => ({ key, link: linkOf(round(link - index * 0.05, 3), weeks, others.filter(([, , , held]) => weeks <= held).length) })),
        ...throughTime(link, count, place, LAST),
      }
    }), { earlier: { SPY: [[2007, 0.93], [1997, 0.88]], TLT: [[2007, -0.42]] } }),
    effects: [effect('EUR', 0), effect('GBP', 1), effect('JPY', 2)].sort((a, b) => Number(b.currency === currency) - Number(a.currency === currency)),
  } }
}

/** The same beside all eight, four of which something stood in for before they began. */
function besideEight(id, currency) {
  const { body } = exposure('QAFLC', currency), dates = ['SPY', 'IWM', 'VGK', 'EWJ', 'MCHI', 'TLT', 'AGG', 'DBC'], index = (name, before) => ({ id: `index:${name}`, kind: 'index', name: `Qa ${name}`, line: null, basis: 'without_dividends', before })
  const others = dates.map((other, place) => ({
    instrument: { id: other, kind: 'fund', name: `Qa Tracker ${other}` }, windows: [['1Y', 52], ['3Y', 156], ['10Y', 520]].map(([key, weeks]) => ({ key, link: linkOf(round(0.8 - place * 0.17, 3), weeks, 8) })), ...throughTime(0.8 - place * 0.17, 520, place, LAST),
  }))
  return { status: 200, body: { ...body, instrument: instrument(id), ...withMoves(others, {
    earlier: { SPY: [[2007, 0.9], [1997, 0.7, true]], IWM: [[2007, 0.6], [1997, 0.5, true]], VGK: [[2007, 0.5]], EWJ: [[2007, 0.4], [1997, 0.2]], TLT: [[2007, -0.4], [1997, 0.1, true]], AGG: [[2007, -0.3], [1997, 0.2, true]], DBC: [[2007, 0.4]] },
    standIn: { SPY: index('five hundred', 1994), IWM: index('two thousand', 2001), TLT: { ...GOVERNMENT_BONDS, line: '20y', before: 2003 }, AGG: { ...GOVERNMENT_BONDS, before: 2004 } },
  }) } }
}

/** The fund that currencies and bonds are read with: its ties to two funds of bonds and one of shares, and its return in any money of the invented currencies. Late in francs. */
const POLICY = ['EUR', 'GBP', 'JPY', 'CHF'], MONEYS = [...POLICY, 'USD', 'HKD', 'ISK', 'TWD', 'SEK']
function tracker(currency) {
  const { body } = exposure('QAFLC', currency), [, bonds] = body.others, years = body.effects[0].years
  const as = (id, name, turn) => ({ ...bonds, instrument: { id, kind: 'fund', name }, windows: bonds.windows.map(({ key, link }) => ({ key, link: linkOf(round(link.value * turn, 3), link.rows, 3) })) })
  const codes = [...new Set([currency, ...POLICY])].filter((code) => code !== 'USD')
  return { status: 200, delayMs: currency === 'CHF' ? 3000 : 0, body: {
    ...body, instrument: { id: 'SPY', kind: 'fund', name: 'Qa Tracker of 500' }, ...withMoves([as('IWM', 'Qa Tracker of 2000', -2), as('TLT', 'Qa Tracker of Bonds', 1), as('AGG', 'Qa Tracker of All Bonds', -0.6)], { earlier: { AGG: [[2007, -0.36], [1997, -0.19, true]] }, standIn: { AGG: GOVERNMENT_BONDS } }),
    sources: [{ provider: 'federal_reserve', name: 'Qa Reserve', url: 'https://example.com/reserve', attribution: 'Qa Reserve', figures: ['others'], ours: ['others'] }],
    effects: codes.map((code) => ({ currency: code, years: years.map((year, index) => { const effect = round(Math.cos(index * 1.3 + code.charCodeAt(0) + code.charCodeAt(1)) * 7, 1); return { ...year, effect, total: round(year.own + effect, 1) } }) })),
  } }
}

/** What one share was paid: each quarter, or each December for the bonds. */
function income(id, currency) {
  const rate = RATE[currency], none = { instrument: instrument(id), currency, missing: null, until: null, years: [], ranges: [] }
  if (id === 'QAFOW') return { status: 200, body: none }
  const paid = (year, quarter) => (id === 'QAFLB' ? (quarter === 3 ? 1.2 : null) : year === 2026 && quarter === 3 ? null : round((0.4 + (year - 2017) * 0.03 + quarter * 0.01) * rate, 4))
  const end = id === 'QAFIS' ? '2026-12-16' : LAST
  const years = Array.from({ length: 10 }, (_, index) => 2017 + index).map((year) => {
    const quarters = [0, 1, 2, 3].map((quarter) => paid(year, quarter)), unsaid = id === 'QAFLB' && year === 2022
    return { year, quarters: unsaid ? [null, null, null, null] : quarters, total: unsaid ? null : round(add(quarters.filter((amount) => amount !== null)), 4), to: year === 2026 ? end : null }
  })
  return { status: 200, body: { ...none, until: end === LAST ? null : end, years, ranges: [['1Y', 365], ['5Y', 1826], ['10Y', 3652], ['All', 4380]].filter(([key]) => id !== 'QAFLB' || key === '1Y' || key === 'All').map(([key, ago]) => {
    const all = id === 'QAFLB' && key === 'All' ? 1200 : ago, points = Array.from({ length: 120 }, (_, index) => { const price = (60 + index * 0.3 + Math.sin(index / 6) * 4) * rate; return { date: dayBefore(end, Math.round((all * (119 - index)) / 119)), price: round(price, 4), collected: round(price + (index / 119) * (all / 365) * 1.8 * rate, 4) } })
    const change = (name) => round((points.at(-1)[name] / points[0][name] - 1) * 100, 2)
    return { key, from: points[0].date, to: end, changes: { price: change('price'), collected: change('collected') }, points }
  }) } }
}

/** The rows of the search list for these funds, in the registry's shape. */
export const instrumentFundRows = () => [...FUNDS, ...UNLISTED, BROAD].map(({ id, name, line, currency = 'USD' }) => ({ id, kind: 'fund', name, line, exchange: 'FIXTURE', currency, hasSignals: false }))

let busyReads = 0
/** The answer to `/v1/instruments/{id}/…`, or null for a path that is not one of a fund's. */
export function instrumentFundFixture(path, search = new URLSearchParams()) {
  const [, asked, end] = /^\/v1\/instruments\/([^/]+)\/(members|members\/history|overlap|related|study|exposure|income)$/.exec(path) ?? []
  if (!asked) return null
  const id = decodeURIComponent(asked).toUpperCase(), currency = search.get('currency') ?? 'USD'
  if (id === 'SPY' && end === 'exposure') return MONEYS.includes(currency) ? tracker(currency) : { status: 422, body: { detail: 'unsupported_currency' } }
  if (isUnlisted(id) && end === 'members') return { status: 200, body: { instrument: instrument(id), dates: [], list: null } }
  if (id === 'QAFUN') return { status: 500, body: { detail: 'broken' } }
  // Every listing has prices, also one whose list of holdings is not held.
  if (!HELD[id] && !(isUnlisted(id) && !['members/history', 'overlap'].includes(end))) return { status: 404, body: { detail: 'not_found' } }
  if (id === 'QAFLM' && (end !== 'members' || (busyReads += 1) > 1)) return { status: 429, body: { detail: 'rate_limited' }, headers: { 'retry-after': '240' } }
  if (end === 'members') return members(id, Number(search.get('page') ?? 0))
  if (end === 'members/history') return history(id)
  if (end === 'overlap') return overlap(id)
  if (id === 'QAFNP' || id === 'QAFNB') return { status: 409, body: { detail: 'prices_refused' } }
  if (id === 'QAFMI' && end === 'exposure') return { status: 200, body: { instrument: instrument(id), traded: 'USD', currency, missing: null, others: [], effects: [] } }
  if (id === 'QAFMI' && end === 'income') return { status: 200, body: { instrument: instrument(id), currency, missing: null, until: null, years: [], ranges: [] } }
  if (id === 'QAFMI') return { status: 200, body: end === 'study' ? { ...study(id, currency).body, value: null, missing: 'no_prices', change: null, unit: null, series: [], ranges: [], measures: [] } : { ...related(id, currency).body, own: null, peers: [] } }
  if (!RATE[currency] || (id === 'QAFOW' && currency !== 'USD')) return { status: 422, body: { detail: 'unsupported_currency' } }
  if (id === 'QAFEO' && end === 'exposure') return { ...besideEight(id, currency), delayMs: 5000 }
  if (id === 'QAFEO' && end === 'study') return { ...study(id, currency), delayMs: 1500 }
  return { related, study, exposure, income }[end](id, currency)
}
