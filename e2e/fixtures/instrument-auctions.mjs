import { readFileSync } from 'node:fs'

/**
 * Auctions of government bonds, as `/v1/instruments/<id>/events?kind=auction` sends them. The figures are real: those of the US Treasury
 * from September to December 2026, as the backend itself says them (auction-answers.json) and as they were known on Dec 27, 2026, on invented bonds.
 *
 * - `yields:qa-sold`         bonds of a fixed rate, linked to inflation and of a floating rate, and three to come. On a past day (`known_on`)
 *                            it has what was known by then; before Dec 20, 2026 nobody recorded what was due
 * - `yields:qa-sold-late`    the same, long after the page
 * - `yields:qa-sold-slow`    the same, after more than a list waits for
 * - `yields:qa-sold-down`, `qa-sold-limit`   the question fails, and is over the reader's limit
 * - `yields:qa-sold-soon`    nobody has read them yet
 * - `yields:qa-sold-apart`   no auction belongs to these bonds
 */
const NAMES = ['', ' Late', ' Slow', ' Down', ' Limit', ' Soon', ' Apart']
export const SOLD = Object.fromEntries(NAMES.map((way) => [`yields:qa-sold${way.toLowerCase().replaceAll(' ', '-')}`, `Qa Sold${way} government bond yields`]))
/** Read where the tests run, too: they are compiled to another folder. */
const ROWS = JSON.parse(readFileSync(`${process.cwd()}/e2e/fixtures/auction-answers.json`, 'utf8'))
const SOURCE = 'Source: US Department of the Treasury, Fiscal Data, Treasury Securities Auctions Data.', CALENDAR = '2026-12-20'
const UNSOLD = { state: 'scheduled', sold: null, yield: null, yieldAboveInflation: null, margin: null, cover: null, buyers: null }
const LATE = { 'yields:qa-sold-late': 1500, 'yields:qa-sold-slow': 5000 }

/** Null for bonds of which the backend does not know the question. */
export function auctionsOf(id, query) {
  if (!Object.hasOwn(SOLD, id)) return null
  if (id.endsWith('-down')) return { status: 500, body: { detail: 'fixture failure' } }
  if (id.endsWith('-limit')) return { status: 429, body: { detail: { code: 'market_limit_reached', message: 'limit' } }, headers: { 'Retry-After': '240' } }
  const known = query.get('known_on'), from = query.get('from'), to = query.get('to'), instrument = { id, kind: 'yields', name: SOLD[id], hasPage: true }
  const missing = id.endsWith('-apart') ? 'nothing_tied' : id.endsWith('-soon') ? 'not_collected' : known && known < CALENDAR ? 'no_calendar_then' : null
  const then = known === null ? ROWS : ROWS.flatMap((row) => (row.date < known ? [row] : missing || row.auction.announced > known ? [] : [{ ...row, auction: { ...row.auction, ...UNSOLD } }]))
  const events = missing === 'nothing_tied' || missing === 'not_collected' ? [] : then.filter(({ date }) => (!from || date >= from) && (!to || date <= to)).map(({ auction, ...row }) => ({ ...row, kind: 'auction', title: 'Auctions of US Treasury notes and bonds', instrument, source: SOURCE, release: null, rate: null, meeting: null, auction }))
  return { status: 200, delayMs: LATE[id] ?? 0, body: {
    instrument, knownFrom: '1994-09-29', knownOn: known, more: false, events,
    of: [{ kind: 'auction', instrument: missing === 'nothing_tied' ? null : instrument, dates: 'held', leavesOut: ['bills'], datesFrom: missing === 'nothing_tied' ? null : '1994-09-28', knownFrom: missing === 'nothing_tied' ? null : '1994-09-29', missing }],
    sources: events.length ? [{ provider: 'us_treasury', attribution: SOURCE, figures: ['auctions', 'auctions_compared'], ours: ['auctions_compared'] }] : [],
  } }
}
