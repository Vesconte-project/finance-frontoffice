/**
 * Instruments read in another money, whose exchange rates come from one source up to a day and from another after it: another one's answers under
 * its own name, with that day in `rateBreaks` and `acrossRateSources` on every change that goes over it, as the backend does. In their own money
 * they have neither.
 *
 * - `country:qa-two-rates`     a stock market in euros, read in dollars: its line, the countries beside it, and where its return came from
 * - `country:qa-two-rates-late`   the same, and its market comes long after the page
 * - `crypto:qa-two-rates`      a coin in dollars, read in euros, with the others beside it
 * - `crypto:qa-two-rates-funds`   the same with the funds that hold it, read in euros
 * - every country in Swedish kronor (`COUNTRIES_IN`): their changes over 1M, 1Y and 5Y, but those of one that no rate changed for
 * - `commodity:qa-two-rates`   a price in dollars, read in euros, and `-late` another, whose week and month are of one contract, with its price long after the page
 * - `commodity:qa-one-rate-late`   the same as that one, with all its rates of one source
 * - `QAFTR`                    a fund in dollars, read in euros: its line, the funds beside it, and what the exchange rate did in each year
 */
import { instrumentCommoditiesFixture } from './instrument-commodities.mjs'
import { instrumentCountriesFixture } from './instrument-countries.mjs'
import { instrumentFundFixture } from './instrument-funds.mjs'
import { instrumentMarketsFixture } from './instrument-markets.mjs'

/** The first day at a rate of the other source. */
export const TURNED = '2026-09-16'
const over = ({ from, to }) => from < TURNED && TURNED <= to
const said = (change) => (change && over(change) ? { ...change, acrossRateSources: true } : change)
/** The backend keeps the first day at the other rate among those that it draws. */
const withDay = (points) => (points.some(({ date }) => date === TURNED) ? points : [...points, { ...points.filter(({ date }) => date < TURNED).at(-1), date: TURNED }].sort((a, b) => (a.date < b.date ? -1 : 1)))
export const studyTurned = (body) => ({
  ...body, rateBreaks: [TURNED], change: said(body.change), series: body.series.map((line) => ({ ...line, points: withDay(line.points) })),
  ranges: body.ranges.map((range) => ({ ...range, changes: range.changes.map(said) })), ...(body.parts ? { parts: body.parts.map(said) } : {}),
})
const relatedTurned = (body) => ({ ...body, ...(body.funds ? { funds: body.funds.map((fund) => ({ ...fund, change: said(fund.change) })) } : {}), own: body.own && { ...body.own, change: said(body.own.change) }, peers: body.peers.map((peer) => ({ ...peer, change: said(peer.change) })) })
const yearsTurned = (body) => ({ ...body, effects: body.effects?.map((one) => ({ ...one, years: one.years.map((year) => (year.year === Number(TURNED.slice(0, 4)) ? { ...year, acrossRateSources: true } : year)) })) })

const WAYS = { study: (body) => (body.series.length ? studyTurned(body) : body), related: relatedTurned, exposure: yearsTurned }
/** All countries in one money whose rates have another source since a day inside the last month. */
export const COUNTRIES_IN = 'SEK'
const LATELY = '2026-12-11', ALIKE = 'country:iceland'
const countriesTurned = (body) => ({ ...body, rows: body.rows.map((row) => {
  if (row.line !== 'market') return row
  const own = { ...row, currency: row.currency && COUNTRIES_IN }
  return !row.newest || row.instrument === ALIKE || !(row.newest.from < LATELY && LATELY <= row.newest.date) ? own : { ...own, newest: { ...row.newest, acrossRateSources: true }, acrossRateSources: row.values.map(() => true) }
}) })
const ASKED = {
  'country:qa-two-rates': { fixture: instrumentCountriesFixture, base: 'country:qa-north', name: 'Qa Two Rates', own: 'EUR', line: 'market' },
  'country:qa-two-rates-late': { fixture: instrumentCountriesFixture, base: 'country:qa-north', name: 'Qa Two Rates Late', own: 'EUR', line: 'market', delayMs: 3000 },
  'crypto:qa-two-rates': { fixture: instrumentMarketsFixture, base: 'crypto:qa-bit', name: 'Qa Two Rates', own: 'USD' },
  'crypto:qa-two-rates-funds': { fixture: instrumentMarketsFixture, base: 'crypto:qa-funds', name: 'Qa Two Rates Funds', own: 'USD' },
  'commodity:qa-two-rates': { fixture: instrumentCommoditiesFixture, base: 'commodity:qa-oil', name: 'Qa two rates', own: 'USD' },
  'commodity:qa-two-rates-late': { fixture: instrumentCommoditiesFixture, base: 'commodity:qa-gas', name: 'Qa two rates late', own: 'USD', delayMs: 3000 },
  'commodity:qa-one-rate-late': { fixture: instrumentCommoditiesFixture, base: 'commodity:qa-gas', name: 'Qa one rate late', own: 'USD', one: true, delayMs: 3000 },
  QAFTR: { fixture: instrumentFundFixture, base: 'QAFLC', name: 'Qa Two Rates Fund', own: 'USD' },
}

/** What the backend answers on one of them, or null for an address that is not here. */
export function instrumentRateBreaksFixture(path, query = new URLSearchParams()) {
  const [, sent = '', rest] = path.match(/^\/v1\/instruments\/([^/]+)\/([\w/-]+)$/) ?? [], values = path === '/v1/instruments/values', id = values ? query.get('instrument') : decodeURIComponent(sent), known = ASKED[id]
  if (values && query.get('kind') === 'country' && query.get('currency') === COUNTRIES_IN) {
    const other = new URLSearchParams(query)
    other.set('currency', 'EUR')
    const came = instrumentCountriesFixture(path, other)
    return came.status === 200 ? { ...came, body: countriesTurned(came.body) } : came
  }
  if (!known) return null
  const asked = new URLSearchParams(query)
  if (values) asked.set('instrument', known.base)
  const came = known.fixture(values ? path : `/v1/instruments/${known.base}/${rest}`, asked)
  if (!came || came.status !== 200) return came
  const was = (came.body.instrument ?? came.body.instruments?.[0])?.name, text = JSON.stringify(came.body).replaceAll(`"${known.base}"`, `"${id}"`), body = JSON.parse(was ? text.replaceAll(JSON.stringify(was), JSON.stringify(known.name)) : text)
  const converted = query.get('currency') && query.get('currency') !== known.own, line = query.get('line') ?? undefined, counts = !known.line || line === known.line || rest !== 'study'
  return { ...came, body: converted && counts && !known.one && Object.hasOwn(WAYS, rest ?? '') ? WAYS[rest](body) : body, ...(known.delayMs && line === known.line && rest === 'study' ? { delayMs: known.delayMs } : {}) }
}

/** Their rows in the search list. */
export const instrumentRateBreaksRows = () => Object.entries(ASKED).map(([id, { name }]) => (id.includes(':')
  ? { id, kind: id.split(':')[0], slug: id.split(':')[1], name, aliases: [] } : { id, kind: 'fund', name, line: 'Qa', exchange: 'FIXTURE', currency: 'USD', hasSignals: false }))
