import { instrumentCommoditiesFixture } from './instrument-commodities.mjs'
import { linkAll } from './links.mjs'

/**
 * Invented companies of the industry of a commodity, as the backend sends them (`companies` of `/v1/instruments/<id>/related` and `/exposure`):
 * no name and no figure here is a real one.
 *
 * - `commodity:qa-metal`         the 30 largest of 41: one that came later, one of each reason to have no figures, one that moves against the price, and months left out for each reason
 * - `commodity:qa-metal-few`     too few companies
 * - `commodity:qa-metal-soon`    five of them when first asked for, and all a moment later
 * - `commodity:qa-metal-stuck`   not ready, however often it is asked for
 * - `commodity:qa-metal-down`    the backend fails
 * - `commodity:qa-metal-long`, `-long-few`, `-long-old`, `-long-down`   the same, long after the page, and those around the price after everything else; `-old` is a backend from before these companies
 *
 * Their prices are in `instrument-commodities.mjs`.
 */
const LATE_MS = { related: 3500, exposure: 1500 }, SOON_MS = 2500, AGAIN_MS = 10_000, FROM = '2025-12-24', TO = '2026-12-24', INDUSTRY = 'Metal & Ore E&P'
const round = (value, digits = 2) => Number(value.toFixed(digits))
const NAMES = ['Qa Northern Metals', 'Qa Old Seam', 'Qa Longest Company Name of the Whole Industry and Its Many Subsidiaries', 'Qa Late Arrival', 'Qa Royalty', 'Qa Stopped', 'Qa Against', 'Qa Split', 'Qa Young', 'Qa No Rate']
const COMPANIES = Array.from({ length: 30 }, (_, place) => ({ id: `QM${String(place + 1).padStart(2, '0')}`, kind: 'company', name: NAMES[place] ?? `Qa Metal Company ${place + 1}` }))
const WITHOUT = { QM06: 'stopped', QM08: 'checking', QM09: 'few_months', QM10: 'no_rate' }

const peer = (instrument, place) => {
  const link = instrument.id === 'QM07' ? -0.71 : round(0.89 - place * 0.019, 3), values = Array.from({ length: 40 }, (_, at) => round(100 + at * (0.9 - place * 0.045) + 5 * Math.sin(at / 4 + place) - 5 * Math.sin(place)))
  return {
    currency: 'USD', missing: null, change: { value: round(values.at(-1) - 100, 4), unit: 'percent', from: FROM, to: TO, basis: 'payouts' }, line: { from: FROM, to: TO, values: [100, ...values.slice(1)] },
    // Too few weeks to be compared.
    instrument, link: instrument.id === 'QM09' ? null : link, ...(instrument.id === 'QM09' ? { noTie: 'few_weeks' } : {}), basis: { code: 'industry', value: INDUSTRY },
  }
}
const row = (instrument, place) => {
  const missing = WITHOUT[instrument.id] ?? null, later = instrument.id === 'QM04', few = missing === 'few_months', none = missing && !few
  return {
    instrument, sector: 'Basic Materials', rose: missing ? null : instrument.id === 'QM07' ? -1.2 : round(7.4 - place * 0.17), fell: missing ? null : instrument.id === 'QM07' ? 0.8 : round(-6.1 + place * 0.13),
    roseMonths: none ? 0 : few ? 3 : later ? 24 : 45, fellMonths: none ? 0 : few ? 2 : later ? 10 : 41, months: none ? 0 : few ? 14 : later ? 92 : 177, since: none ? null : few ? '2025-10-01' : later ? '2019-04-01' : '2011-12-01', missing,
  }
}
const head = (more) => ({ industry: INDUSTRY, which: 'followed_today', followed: 41, largest: 30, currency: 'USD', missing: null, ...more })
const credit = (figure) => [{ provider: 'yfinance', attribution: 'Source: Yahoo Finance.', figures: [figure], ours: [figure] }]
const around = (count) => { const peers = linkAll(COMPANIES.slice(0, count).filter(({ id }) => !['QM06', 'QM08', 'QM10'].includes(id)).map(peer), 53).sort((a, b) => Math.abs(b.link?.value ?? 0) - Math.abs(a.link?.value ?? 0)); return { peers, companies: head(count < 30 ? { followed: count } : {}), sources: credit('change_1w') } }
const LEFT_OUT = [{ month: '2013-04-01', why: 'contract' }, { month: '2020-04-01', why: 'below_zero' }, { month: '2025-07-01', why: 'contract' }]
const moved = (count) => ({ companies: head({ ...(count < 30 ? { followed: count } : {}), move: 4.6, from: '2011-12-01', to: '2026-11-01', months: 177, leftOut: LEFT_OUT, rose: 45, fell: 41, less: { id: 'QAWLD', kind: 'fund', name: 'Qa World Shares ETF' }, rows: COMPANIES.slice(0, count).map(row), sources: credit('companies') }) })
const none = (missing, end) => ({ ...(end === 'related' ? { peers: [] } : {}), companies: head({ missing, followed: missing === 'not_ready' ? null : 3, ...(end === 'exposure' ? { rows: [] } : {}) }) })

const asked = new Map()
/** Being worked out for a while after it is first asked for. */
function isSoon(at) {
  const now = Date.now(), first = asked.get(at)
  if (first === undefined || now - first > AGAIN_MS) { asked.set(at, now); return true }
  return now - first < SOON_MS
}
const some = (end, count) => (end === 'related' ? around(count) : moved(count)), PENDING = { pending: ['companies'] }
const ANSWERS = {
  'commodity:qa-metal': (end) => some(end, 30),
  'commodity:qa-metal-few': (end) => none('few_companies', end),
  'commodity:qa-metal-soon': (end) => (isSoon(end) ? { ...some(end, 5), ...PENDING } : some(end, 30)),
  'commodity:qa-metal-stuck': (end) => ({ ...none('not_ready', end), ...PENDING }),
  'commodity:qa-metal-down': null,
  'commodity:qa-metal-old': () => ({}),
}

/** `{ status, body, delayMs }`, or null for another address. */
export function instrumentCommodityCompaniesFixture(path) {
  const [, name = '', end] = path.match(/^\/v1\/instruments\/([^/]+)\/(related|exposure)$/) ?? [], id = decodeURIComponent(name), like = id.replace('-long', '')
  if (!Object.hasOwn(ANSWERS, like)) return null
  const delayMs = id.includes('-long') ? LATE_MS[end] : 0
  if (!ANSWERS[like]) return { status: 500, body: { detail: 'fixture failure' }, delayMs }
  return { status: 200, body: structuredClone({ ...instrumentCommoditiesFixture(path).body, ...ANSWERS[like](end) }), delayMs }
}
