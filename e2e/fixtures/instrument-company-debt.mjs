import { instrumentMarketsFixture } from './instrument-markets.mjs'

/**
 * The debt of invented companies, as the backend sends it (`/v1/instruments/<id>/debt`): no name and no figure here is a real one.
 * The first line of each market is that of `credit:qa-bonds`.
 *
 * - `credit:qa-debt`        140 companies: some with no table of repayments, some with the debt of Yahoo, a loss, no interest, no debt, one that nobody knows
 * - `credit:qa-debt-few`    four companies: too few for a sum, and their list
 * - `credit:qa-debt-unread` the debts could not be read this time
 * - `credit:qa-debt-none`, `-old`, `-down`, `-broken`, `-limit`  a market whose companies nobody names, a backend that does not know the question, one that fails, an answer that is not the contract's, and the reader's limit
 * - `credit:qa-debt-late-1440`, `-late-none-1440`, `-late-down-1440`  the first one's answer, nobody's and a failure, held back until a test lets it go (`/__qa/held` of the stub) or 7 seconds have passed. Any number: each test has its own
 * - any other credit market  its companies are named by nobody
 */
const SECTORS = ['Industrials', 'Technology', 'Healthcare', 'Utilities', 'Energy', 'Consumer Cyclical', 'Real Estate']
const NAMES = ['Harbour Freight Lines', 'Northern Grid', 'Copper Lantern Foods', 'Tall Pine Homes', 'Meridian Turbines', 'Blue Kettle', 'Quarry Lane Software'], KINDS = ['Holdings', 'Group', 'Industries', 'Company', 'Partners']
const STEPS = [[null, null], [0, 1], [1, 2], [2, 4], [4, 8], [8, null]], RATIOS = ['debtToProfit', 'interestCover']
const six = (value) => Number(value.toPrecision(6)), sum = (values) => values.reduce((total, value) => total + value, 0)
const tally = (reasons) => reasons.reduce((all, reason) => (reason ? { ...all, [reason]: (all[reason] ?? 0) + 1 } : all), {})

/** One company: `due` is its table, of the next five years and what is after. */
function company(index) {
  const name = `Qa ${NAMES[index % 7]} ${KINDS[index % 5]}${index < 35 ? '' : ` ${Math.floor(index / 35) + 1}`}`, debt = six(96e9 * Math.exp(-index / 16) + 4e6 * (index % 9 + 1)), way = index % 14
  const end = way === 3 ? '2026-06-30' : way === 8 ? '2025-01-31' : '2025-12-31', profit = way === 4 ? -six(debt * 0.03) : six(debt * (0.06 + (index * 7 % 23) / 60)), interest = six(debt * (0.03 + index % 5 / 100))
  const row = { symbol: `QD${String(index + 1).padStart(3, '0')}`, name, sector: SECTORS[index % 7], periodEnd: end, debt, profit, interest, without: {}, sources: { debt: 'filings', profit: 'filings', interest: 'filings' } }
  const lose = (figure, reason) => { row[figure] = null; row.without[figure] = reason; delete row.sources[figure] }
  let table = [0.08, 0.11, 0.1, 0.12, 0.09, 0.5].map((part, year) => six(debt * part * (year % 2 ? 0.9 : 1.05))), dueWithout = null
  if (way === 5) { row.sources.debt = 'yahoo'; table = null; dueWithout = 'unavailable' }
  if (way === 6) lose('interest', 'not-collected')
  if (way === 7) row.interest = 0
  if (way === 9) { table = null; dueWithout = 'incomplete' }
  if (way === 10) { table = null; dueWithout = 'checking' }
  if (way === 11) table[4] = null
  if (way === 12) { lose('debt', 'unavailable'); table = null; dueWithout = 'unavailable' }
  if (index === 139) { for (const figure of ['debt', 'profit', 'interest']) lose(figure, 'out-of-date'); row.periodEnd = null; table = null; dueWithout = 'out-of-date' }
  if (index === 137) row.debt = 0
  const nothing = { debtToProfit: ['debt', 'no-debt'], interestCover: ['interest', 'no-interest'] }
  for (const [key, over, under] of [['debtToProfit', 'debt', 'profit'], ['interestCover', 'profit', 'interest']]) {
    const [needed, none] = nothing[key], why = row.without[needed] ?? (row[needed] === 0 ? none : null) ?? row.without.profit ?? (row.profit <= 0 ? 'no-profit' : null)
    row[key] = why ? null : six(row[over] / row[under])
    if (why) row.without[key] = why
  }
  return { row, table: index === 137 ? null : table, dueWithout: index === 137 ? 'unavailable' : dueWithout }
}

const leased = ({ row }) => row.debt > 0 && row.sources.debt === 'yahoo', notAdded = (one) => one.row.without.debt ?? (leased(one) ? 'with-leases' : null)
const PLACE = { 'no-profit': 0, 'no-interest': 2, 'no-debt': 2 }
const byRatio = (key, down) => (one) => { const { [key]: value, without } = one.row; return [value === null ? PLACE[without[key]] ?? 3 : 1, value === null ? 0 : down ? -value : value] }
const byDebt = (key) => (one) => { const order = byRatio(key, true)(one); return [order[0] === 3 ? 1 : 0, leased(one) ? 1 : 0, ...order] }
const ORDER = { debt: byDebt('debt'), debtToProfit: byDebt('debtToProfit'), interestCover: byRatio('interestCover', false), name: () => [] }
const compare = (a, b) => { for (const [index, value] of a.entries()) if (value !== b[index]) return value - b[index]; return 0 }

function maturities(all, total) {
  const having = all.filter(({ table }) => table), without = tally(all.map(({ dueWithout }) => dueWithout))
  if (having.length < 5) return { missing: 'few_companies', of: having.length, without, debt: null, share: null, years: [], after: null, undated: null, passed: null, from: null, to: null, moved: null }
  // The year that the first 12 months of each are of: a balance of January is of the year before.
  const first = ({ row }) => (row.periodEnd < '2025-06' ? 2025 : row.periodEnd.startsWith('2026') ? 2027 : 2026), LAST = 2030, parts = {}
  for (const one of having) one.table.forEach((amount, index) => { const year = first(one) + index, where = index === 5 && year <= LAST ? 'undated' : year < 2026 ? 'passed' : year > LAST ? 'after' : year; ((parts[where] ??= new Map()).get(one) ?? parts[where].set(one, []).get(one)).push(amount) })
  const of = (where, year) => { const own = parts[where] && [...parts[where].values()], said = own?.flat().filter((amount) => amount !== null); return own ? { year, value: said.length ? six(sum(said)) : null, companies: own.filter((amounts) => amounts.some((amount) => amount !== null)).length, notSaid: own.filter((amounts) => amounts.includes(null)).length } : null }
  const debt = sum(having.map(({ row }) => row.debt)), ends = having.map(({ row }) => row.periodEnd).sort()
  return { missing: null, of: having.length, without, debt: six(debt), share: six(debt / total), years: [2026, 2027, 2028, 2029, 2030].flatMap((year) => of(year, year) ?? []), after: of('after', LAST), undated: of('undated', 2029), passed: of('passed', 2025), from: ends[0], to: ends.at(-1), moved: having.filter(({ row }) => !row.periodEnd.endsWith('12-31')).length }
}
function cover(all) {
  const why = (one) => notAdded(one) ?? one.row.without.interestCover ?? null, having = all.filter((one) => [null, 'no-profit'].includes(why(one))), without = tally(all.map(why).filter((reason) => reason !== 'no-profit'))
  if (having.length < 5) return { missing: 'few_companies', of: having.length, without, steps: [] }
  const whole = sum(having.map(({ row }) => row.debt))
  return { missing: null, of: having.length, without, steps: STEPS.map(([from, to]) => { const inside = having.filter(({ row: { interestCover: value } }) => (value === null ? from === null : from !== null && value >= from && (to === null || value < to))), debt = sum(inside.map(({ row }) => row.debt)); return { from, to, companies: inside.length, debt: six(debt), share: six(debt / whole) } }) }
}
const ALL = Array.from({ length: 140 }, (_, index) => company(index)).sort((a, b) => (a.row.name < b.row.name ? -1 : 1))
const unread = ({ row }) => ({ row: { ...row, periodEnd: null, ...Object.fromEntries(['debt', 'profit', 'interest', ...RATIOS].map((key) => [key, null])), without: Object.fromEntries(['debt', 'profit', 'interest', ...RATIOS].map((key) => [key, 'not_read'])), sources: {} }, table: null, dueWithout: 'not_read' })
const HELD = { '': ALL, '-few': ALL.slice(0, 4), '-unread': ALL.map(unread), '-broken': ALL }

function answer(instrument, all, sort, page) {
  const owed = all.filter((one) => notAdded(one) === null), total = sum(owed.map(({ row }) => row.debt)), enough = owed.length >= 5, place = ORDER[sort]
  return {
    instrument, version: 'qa-debt-1', missing: null, country: 'US', currency: 'USD', based: all.length + 31, financial: 27, sectorUnknown: 4, countryUnknown: 12, companies: all.length,
    debt: { value: enough ? six(total) : null, of: owed.length, missing: enough ? null : 'few_companies', without: tally(all.map(notAdded)) },
    maturities: maturities(all, total), cover: cover(all), sources: [...new Set(all.flatMap(({ row }) => Object.values(row.sources)))].sort(),
    list: { sort, page, limit: 100, count: all.length, rows: all.toSorted((a, b) => compare(place(a), place(b))).slice(page * 100, (page + 1) * 100).map(({ row }) => row) },
  }
}
const none = (instrument) => ({ status: 200, body: { instrument, version: 'qa-debt-1', missing: 'no_country', ...Object.fromEntries(['country', 'currency', 'based', 'financial', 'sectorUnknown', 'countryUnknown', 'companies', 'debt', 'maturities', 'cover', 'sources', 'list'].map((key) => [key, null])) } })
const WAYS = ['', '-few', '-unread', '-none', '-old', '-down', '-broken', '-limit'], LATE = /^-late(-none|-down)?-\d+$/, LATE_MS = 7000, nameOf = (way) => `Qa${way.replaceAll('-', ' ')} company debt`

/** What the backend answers on one of them, or null for an address that is not here. */
export function instrumentCompanyDebtFixture(path, query = new URLSearchParams()) {
  const late = path.match(/^(\/v1\/instruments\/credit(?::|%3A)qa-debt)-late(-none|-down)?(-\d+)\/debt$/i)
  if (late) { const sent = instrumentCompanyDebtFixture(`${late[1]}${late[2] ?? ''}/debt`, query), way = `-late${late[2] ?? ''}${late[3]}`; return { ...sent, body: sent.body.instrument ? { ...sent.body, instrument: { id: `credit:qa-debt${way}`, kind: 'credit', name: nameOf(way) } } : sent.body, held: { ms: LATE_MS, then: 0 } } }
  const [, name = '', end] = path.match(/^\/v1\/instruments\/([^/]+)\/(study|related|debt)$/) ?? [], id = decodeURIComponent(name), way = id.replace(/^credit:qa-debt/, '')
  if (end === 'debt' && way === id && id.startsWith('credit:')) return none({ id, kind: 'credit', name: id })
  if (way === id || !(WAYS.includes(way) || LATE.test(way))) return null
  const instrument = { id, kind: 'credit', name: nameOf(way) }
  if (end !== 'debt') { const { status, body } = instrumentMarketsFixture(`/v1/instruments/credit:qa-bonds/${end}`, query); return { status, body: status === 200 ? { ...body, instrument } : body } }
  if (way === '-old') return { status: 404, body: { detail: 'Not Found' } }
  if (way === '-down') return { status: 500, body: { detail: 'fixture failure' } }
  if (way === '-limit') return { status: 429, body: { detail: { code: 'market_limit_reached' } }, headers: { 'retry-after': '240' } }
  const sort = query.get('sort') ?? 'debt', page = Number(query.get('page') ?? 0)
  if (!Object.hasOwn(ORDER, sort)) return { status: 422, body: { detail: 'fixture order' } }
  if (way === '-none') return none(instrument)
  const body = answer(instrument, HELD[way], sort, page)
  return { status: 200, body: way === '-broken' ? { ...body, cover: { ...body.cover, of: body.cover.of + 1 } } : body }
}

/** Their rows in the search list. */
export const instrumentCompanyDebtRows = () => WAYS.map((way) => ({ id: `credit:qa-debt${way}`, kind: 'credit', slug: `qa-debt${way}`, name: nameOf(way), aliases: [] }))
