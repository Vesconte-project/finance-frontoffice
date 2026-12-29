import { readFileSync } from 'node:fs'
import { moment } from './when.mjs'

/**
 * Auctions of government bonds, as `/v1/instruments/<id>/events?kind=auction` sends them, for the one page that asks (lib/instruments/shares-and-bonds.ts).
 * The figures are real: those of the US Treasury from September to December 2026, as the backend itself says them (auction-answers.json) and as they
 * were known on Dec 27, 2026, on invented bonds. Those held keep their day. The three to come are as far from the day the tests run as they were from that one.
 *
 * What the page is told is the same for every reader of the stub, until the next `POST /__qa/auctions?state=`:
 * - `here`           bonds of a fixed rate, linked to inflation and of a floating rate, and three to come
 * - `late`           the same, long after the page; `slow`, after more than a list waits for
 * - `down`, `limit`  the question fails, and is over the reader's limit
 * - `soon`           nobody has read them yet
 * - `apart`          no auction belongs to these bonds
 */
export const AUCTION_STATES = ['here', 'late', 'slow', 'down', 'limit', 'soon', 'apart']
export const SOLD = 'yields:united-states'
let state = 'here'
export const setAuctions = (next) => { state = next }

/** Read where the tests run, too: they are compiled to another folder. */
const ROWS = JSON.parse(readFileSync(`${process.cwd()}/e2e/fixtures/auction-answers.json`, 'utf8'))
const SOURCE = 'Source: US Department of the Treasury, Fiscal Data, Treasury Securities Auctions Data.', KNOWN = Date.parse('2026-12-27'), DAY = 86_400_000
const DELAY = { late: 1500, slow: 5000 }
const rowsNow = () => {
  const passed = Math.floor((Date.now() - KNOWN) / DAY) * DAY, moved = (date) => new Date(Date.parse(date) + passed).toISOString().slice(0, 10)
  return ROWS.map((row) => (row.auction.state === 'held' ? row : { ...row, date: moved(row.date), auction: { ...row.auction, announced: moved(row.auction.announced) } }))
}

/** Null for bonds of which the backend does not know the question. */
export function auctionsOf(id, name, query) {
  if (id !== SOLD) return null
  if (state === 'down') return { status: 500, body: { detail: 'fixture failure' } }
  if (state === 'limit') return { status: 429, body: { detail: { code: 'market_limit_reached', message: 'limit' } }, headers: { 'Retry-After': '240' } }
  const from = query.get('from'), to = query.get('to'), instrument = { id, kind: 'yields', name, hasPage: true }, missing = { apart: 'nothing_tied', soon: 'not_collected' }[state] ?? null
  const events = missing ? [] : rowsNow().filter(({ date }) => (!from || date >= from) && (!to || date <= to)).map(({ auction, ...row }) => ({ ...row, ...moment('auction', row.date, auction.state === 'held' ? 'out' : 'to_come', { hour: row.time, place: row.timezone, dayIs: auction.state }), kind: 'auction', title: 'Auctions of US Treasury notes and bonds', instrument, source: SOURCE, release: null, rate: null, meeting: null, auction }))
  return { status: 200, delayMs: DELAY[state] ?? 0, body: {
    instrument, knownFrom: '1994-09-29', knownOn: null, more: false, events,
    of: [{ kind: 'auction', instrument: missing === 'nothing_tied' ? null : instrument, dates: 'held', leavesOut: ['bills'], datesFrom: missing === 'nothing_tied' ? null : '1994-09-28', knownFrom: missing === 'nothing_tied' ? null : '1994-09-29', missing }],
    sources: events.length ? [{ provider: 'us_treasury', attribution: SOURCE, figures: ['auctions', 'auctions_compared'], ours: ['auctions_compared'] }] : [],
  } }
}
