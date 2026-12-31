import { groupsOf, history, members, round } from './instrument-funds.mjs'
import { instrumentMarketsFixture } from './instrument-markets.mjs'
/**
 * Synthetic answers on invented indexes that are seen through an invented fund, used ONLY by the Playwright backend stub and
 * the unit tests. Never imported by application code. The shapes follow finance-backend's `/v1/instruments/{id}/members` and
 * `/members/history` of an index, read by `lib/instruments/fund-reader.ts`. Prices are those of Qa Prices.
 *
 * qa-followed        the shares of QAFLC, 1,230 over two pages, on four days; it has a page. Two kinds of shares of one company, contracts and two holdings the filing does not call a share.
 * qa-followed-old    a fund without a page or a name, and a list of more than 12 months ago.
 * qa-followed-once   one list only.
 * qa-followed-none   a fund, and no list of it.   qa-followed-ended  no fund.
 * qa-followed-bare   four lists whose filings call no line a share.  qa-followed-gap  the same of the one before the newest, and qa-followed-turn of the newest.
 * qa-followed-unsaid figures without the fund they are of, as from a backend that does not send the word yet.
 * qa-followed-late   qa-followed in twelve sectors, one of them not known, after the page.  qa-followed-late-none  no fund, after the page.
 * qa-followed-down   its lists do not come.        qa-followed-limit      nor do they over the limit; its prices do.
 */
const NAMES = {
  'index:qa-followed': 'Qa Followed', 'index:qa-followed-old': 'Qa Followed Old', 'index:qa-followed-once': 'Qa Followed Once', 'index:qa-followed-none': 'Qa Followed None', 'index:qa-followed-ended': 'Qa Followed Ended', 'index:qa-followed-bare': 'Qa Followed Bare', 'index:qa-followed-gap': 'Qa Followed Gap', 'index:qa-followed-turn': 'Qa Followed Turn',
  'index:qa-followed-unsaid': 'Qa Followed Unsaid', 'index:qa-followed-late': 'Qa Followed Late', 'index:qa-followed-late-none': 'Qa Followed Late None', 'index:qa-followed-down': 'Qa Followed Down', 'index:qa-followed-limit': 'Qa Followed Limit',
}
const FUND = 'QAFLC', PAGE_ROWS = 1000, LATE_MS = 2500
const sum = (rows) => round(rows.reduce((all, row) => all + row.weight, 0))
const OTHERS = [{ key: 'qa-odd', name: 'Qa Odd Line', country: 'US', kind: 'Other', weight: 0.0021 }, { key: 'qa-idle', name: 'Qa Idle Cash Fund', country: 'US', kind: 'Cash fund', weight: 0.0004 }]
const others = { count: OTHERS.length, weight: sum(OTHERS) }
const NOTHING = { count: 0, weight: 0 }

/** The newest list whole: the third share is a second kind of the first company's. */
const NOW = [0, 1].flatMap((page) => members(FUND, page).body.holdings.rows).map((row, index) => (index === 2 ? { ...row, name: 'Qa Company 1', listing: 'QAC1B' } : index === 0 ? { ...row, listing: 'QAC1' } : row))
/** The list before it: without the ninth, the twentieth and the last share, and with two that have gone since. */
const GONE = [{ key: 'qa-left-1', name: 'Qa Left Company', country: 'US', kind: 'Shares', listing: 'QALFT', sector: 'Energy', weight: 0.0031 }, { key: 'qa-left-2', name: 'Qa Merged Company', country: 'US', kind: 'Shares', weight: 0.0002 }]
const BEFORE = [...NOW.filter((_, index) => ![8, 19, NOW.length - 1].includes(index)), ...GONE].sort((a, b) => b.weight - a.weight)

const through = (id) => (id === 'index:qa-followed-old'
  ? { fund: { id: 'QAOLD', kind: 'fund', name: null, hasPage: false }, relation: 'follows', official: false, every: 'quarter', old: true }
  : { fund: { id: FUND, kind: 'fund', name: 'Qa Large Companies ETF', hasPage: true }, relation: 'follows', official: false, every: 'quarter', old: id === 'index:qa-followed-none' ? null : false })
/** The days of an index's lists, years ago for the old one. */
const dayOf = (id, date) => (id === 'index:qa-followed-old' ? `${Number(date.slice(0, 4)) - 2}${date.slice(4)}` : date)
const listOf = (id, list) => ({ ...list, date: dayOf(id, list.date), published: dayOf(id, list.published) })

/** As many sectors as a list can be drawn in, the last of them not known. */
const SECTORS = ['Technology', 'Financials', 'Communication Services', 'Consumer Cyclical', 'Healthcare', 'Industrials', 'Consumer Defensive', 'Energy', 'Utilities', 'Real Estate', 'Basic Materials', null]
const inSectors = (rows) => rows.map((row, index) => ({ ...row, sector: SECTORS[index % SECTORS.length] ?? undefined }))

/** Whether the filing of a list calls no line a share: of its place from the newest. */
const bareAt = (id, at) => id === 'index:qa-followed-bare' || (id === 'index:qa-followed-gap' && at === 1) || (id === 'index:qa-followed-turn' && at === 0)

function membersOf(id, page, date) {
  const { body } = members(FUND, 0), days = history(FUND).body.dates, kept = id === 'index:qa-followed-once' ? days.slice(-1) : days, dates = kept.map((one) => dayOf(id, one.date)).reverse()
  const at = date ? dates.indexOf(date) : 0, listed = bareAt(id, at) ? [] : at === 0 ? NOW : BEFORE
  const rows = id === 'index:qa-followed-late' ? inSectors(listed) : listed
  if (at < 0) return { status: 404, body: { detail: 'No list on this date' } }
  return { status: 200, body: {
    ...body, dates, list: listOf(id, kept[kept.length - 1 - at]), page, pages: Math.max(1, Math.ceil(rows.length / PAGE_ROWS)), others: { ...(bareAt(id, at) ? { count: 1230, weight: 0.996 } : others), rows: page === 0 ? OTHERS : [] }, ...(bareAt(id, at) ? { noShares: true } : {}),
    holdings: { count: rows.length, weight: sum(rows), groups: groupsOf(rows), owed: NOTHING, rows: rows.slice(page * PAGE_ROWS, (page + 1) * PAGE_ROWS) },
  } }
}

function historyOf(id) {
  const { body } = history(FUND), from = id === 'index:qa-followed-once' ? body.dates.length - 1 : 0, days = body.dates.slice(from), bare = (index) => bareAt(id, days.length - 1 - index)
  const some = (rows) => (days.every((_, index) => bare(index)) ? [] : rows.map((row) => ({ ...row, weights: row.weights.slice(from).map((weight, index) => (bare(index) ? null : weight)) })))
  return { status: 200, body: {
    ...body, members: some(body.members), countries: some(body.countries), sectors: some(body.sectors), maturities: [],
    dates: days.map((one, index) => ({ ...listOf(id, one), others, ...(bare(index) ? { noShares: true, others: { count: 1230, weight: 0.996 }, holdings: NOTHING, largest1: null, largest10: null, largest50: null, likeEqual: null } : {}) })),
  } }
}

/** The answer to a path of one of these, or null for any other. */
export function instrumentIndexFundsFixture(path, search = new URLSearchParams()) {
  const [, name = '', end] = /^\/v1\/instruments\/([^/]+)\/(members|members\/history|study|related)$/.exec(path) ?? [], id = decodeURIComponent(name)
  if (!Object.hasOwn(NAMES, id)) return null
  const instrument = { id, kind: 'index', name: NAMES[id] }, late = id.includes('-late') ? { delayMs: LATE_MS } : {}
  if (!end.startsWith('members')) {
    const sent = instrumentMarketsFixture(`/v1/instruments/index:qa-prices/${end}`, search)
    return { ...sent, body: { ...sent.body, instrument } }
  }
  if (id === 'index:qa-followed-down') return { status: 500, body: { detail: 'fixture failure' } }
  if (id === 'index:qa-followed-limit') return { status: 429, body: { detail: { code: 'market_limit_reached', message: 'limit' } }, headers: { 'Retry-After': '240' } }
  if (id.endsWith('-none') || id.endsWith('-ended')) return { status: 200, ...late, body: { instrument, through: id === 'index:qa-followed-none' ? through(id) : null, noList: id === 'index:qa-followed-none' ? 'no_lists' : 'no_fund', dates: [], ...(end === 'members' ? { list: null } : { members: [], countries: [], sectors: [], maturities: [] }) } }
  const sent = end === 'members' ? membersOf(id, Number(search.get('page') ?? 0), search.get('date')) : historyOf(id)
  if (sent.status !== 200) return sent
  return { ...sent, ...late, body: { ...sent.body, instrument, ...(id === 'index:qa-followed-unsaid' ? {} : { through: through(id) }) } }
}

/** Their rows in the search list. */
export const instrumentIndexFundsRows = () => Object.entries(NAMES).map(([id, name]) => ({ id, kind: 'index', slug: id.split(':')[1], name, aliases: [`${name} market`] }))
