import assert from 'node:assert/strict'
import test from 'node:test'
import type { Answer } from '../lib/instruments/answer'
import { auctionMark, auctionsIn, auctionsLeft, nextAuction, withAuctions } from '../lib/instruments/auctions'
import { AnswerError } from '../lib/instruments/contract'
import { neverAny, noneIn, notesOf, type EventRow, type InstrumentEvents } from '../lib/instruments/events'
import { readInstrumentEvents } from '../lib/instruments/events-reader'
import { instrumentAuctions } from '../lib/instruments/events-source'
import { OVERVIEW } from '../lib/instruments/examples/yields'
import { LAST_DAY } from '../lib/instruments/examples/seed'
// The answers of the stub backend.
const { instrumentEventsFixture } = require('../../e2e/fixtures/instrument-events.mjs') as { instrumentEventsFixture: (path: string, query?: URLSearchParams) => { status: number; body: unknown; delayMs?: number } | null } // eslint-disable-line @typescript-eslint/no-require-imports -- the stub is an ES module of its own

/* The auctions of a government's bonds, on the real rows of their source: how they are read, in which words, and what a list is without them. */

type Json = any // eslint-disable-line @typescript-eslint/no-explicit-any -- answers with whatever one test changes in them
const SOLD = 'yields:qa-sold', BEFORE = 'known_on=2026-12-24'
const read = (id = SOLD, query = '', change: (body: Json) => void = () => {}) => { const body: Json = structuredClone(instrumentEventsFixture(`/v1/instruments/${id}/events`, new URLSearchParams(query))!.body); change(body); return readInstrumentEvents(body, id) }
const auctions = (query = BEFORE, change?: (body: Json) => void, id = SOLD) => read(id, `kind=auction&${query}`, change)
const ready = (data: InstrumentEvents | null): Answer<InstrumentEvents | null> => ({ state: 'ready', data })
const on = (rows: readonly EventRow[], date: string) => rows.filter((row) => row.date === date)
const december = { key: '2026-12', label: 'Dec 2026' }, november = { key: '2026-11', label: 'Nov 2026' }

test('an auction says what was sold, what the buyers accepted by its own name, and what was bid beside the usual', () => {
  const { rows } = auctions(), [ten] = on(rows, '2026-12-08'), [floating, linked] = on(rows, '2026-12-23')
  assert.deepEqual([ten.name, ten.note, ten.figure, ten.also, ten.due, ten.clock, ten.href], ['10-year bond auction', null, { text: '4.977%', small: 'highest yield' }, ['$2.64 bid for each $1, usually $2.58'], false, null, null])
  assert.deepEqual([linked.name, linked.note, linked.figure], ['5-year bond auction', 'Pays above inflation', { text: '2.712%', small: 'yield above inflation' }])
  assert.deepEqual([floating.name, floating.note, floating.figure], ['2-year bond auction', 'Pays a floating rate', { text: '+0.075 pts', small: 'over a short rate' }])
  // A round yield has as many decimals as any other, and a margin can be nothing or less.
  assert.deepEqual(on(rows, '2026-12-10')[0].figure, { text: '5.300%', small: 'highest yield' })
  const margin = (value: number) => (on(auctions(BEFORE, (body) => { body.events.find((one: Json) => one.auction.pays === 'floating' && one.date === '2026-12-23').auction.margin = value }).rows, '2026-12-23')[0].figure as { text: string }).text
  assert.deepEqual([margin(0), margin(-0.01)], ['0.000 pts', '−0.010 pts'])
  assert.equal(new Set(rows.map(({ key }) => key)).size, rows.length)
})

test('the source is said once, and what is worked out from it is named as ours', () => {
  assert.deepEqual(auctions().sources.map(({ figures, ours }) => [figures, ours]), [[['Auctions', 'Usual bids and buyers'], ['Usual bids and buyers']]])
})

test('one to come says its day, its hour and its amount, and nothing that is not known', () => {
  const [seven] = on(auctions().rows, '2026-12-29')
  assert.deepEqual(seven, { key: seven.key, date: '2026-12-29', kind: 'auction', due: true, clock: { time: '13:00', place: 'New York time', at: '2026-12-29T18:00:00.000Z' }, since: false, href: null, name: '7-year bond auction', note: '$44B offered', figure: null })
  // Its day went by and the result is not here: it is no longer to come.
  const passed = on(auctions('known_on=2026-12-24', (body) => { body.knownOn = '2026-12-30' }).rows, '2026-12-29')[0]
  assert.deepEqual([passed.due, passed.figure, passed.clock, passed.note], [false, { missing: 'Not out yet' }, null, null])
  const off = on(auctions(BEFORE, (body) => { body.events.at(-1).auction.state = 'cancelled' }).rows, '2026-12-29')[0]
  assert.deepEqual([off.note, off.none, off.figure, off.clock], ['Called off', 'Not held', null, null])
})

test('who bought is three shares that add up to 100% as they are written', () => {
  const { rows } = auctions(), bought = rows.flatMap(({ more }) => (more ? [more] : []))
  assert.deepEqual(on(rows, '2026-12-08')[0].more, { ask: 'Buyers', lead: 'Of what was sold by bidding', lines: [
    { key: 'indirect', figure: '73.4%', words: 'through others, foreign central banks among them' }, { key: 'direct', figure: '22.6%', words: 'bidding for themselves' }, { key: 'dealers', figure: '4.0%', words: 'banks that must bid' },
  ] })
  const sum = (lines: readonly { figure: string }[]) => Math.round(lines.reduce((total, { figure }) => total + Number.parseFloat(figure), 0) * 10)
  assert.ok(bought.length > 25)
  for (const { lines } of bought) assert.equal(sum(lines), 1000)
  // Rounded one by one these are 100.1% and 99.9%.
  for (const [dealers, direct, indirect] of [[0.3336, 0.3336, 0.3328], [0.3333, 0.3333, 0.3334], [0, 0, 1]]) assert.equal(sum(auctions(BEFORE, (body) => { body.events[0].auction.buyers = { dealers, direct, indirect } }).rows[0].more!.lines), 1000)
})

test('what the source does not have is left out, never a zero', () => {
  const change = (more: Json) => auctions(BEFORE, (body) => Object.assign(body.events[0].auction, more)).rows[0]
  assert.deepEqual([change({ cover: null }).also, change({ buyers: null }).more], [undefined, undefined])
  assert.match(change({ usual: null }).also![0], /^\$\d\.\d\d bid for each \$1$/)
  // A way of paying and a state without words here say less, and take nothing away.
  assert.deepEqual([change({ pays: 'a_new_way' }).figure, change({ pays: null, yield: null }).figure], [{ missing: 'Not known' }, { missing: 'Not known' }])
  assert.equal(change({ state: 'a_new_state' }).due, false)
  assert.deepEqual([357, 363, 66, 6, null].map((termMonths) => change({ termMonths, usual: null }).name), ['29-year 9-month bond auction', '30-year 3-month bond auction', '5-year 6-month bond auction', '6-month bond auction', 'Bond auction'])
  // Rounded by the backend, the shares are a little more or less than one whole.
  for (const indirect of [0.7342, 0.734]) assert.ok(change({ buyers: { dealers: 0.04, direct: 0.2259, indirect } }).more)
  // Everything but the state can be missing from the source: the others keep their figures.
  assert.deepEqual([change({ yield: null }).figure, change({ yield: null }).also?.length], [{ missing: 'Not known' }, 1])
  assert.equal(change({ currency: null }).also![0].split(',')[0], '2.72 bid for each 1')
  const due = (more: Json) => on(auctions(BEFORE, (body) => Object.assign(body.events.at(-1).auction, more)).rows, '2026-12-29')[0]
  assert.deepEqual([due({ offered: null }).note, due({ currency: null }).note], [null, null])
  assert.deepEqual([due({ state: 'tentative' }).note, due({ state: 'tentative' }).due], ['Day may still move, $44B offered', true])
})

test('an answer that breaks the contract is refused whole', () => {
  for (const more of [
    { yield: null, margin: 0.1 }, { margin: 0.1 }, { termMonths: 0 }, { offered: 0 }, { cover: 0 }, { cover: undefined },
    { buyers: { dealers: 0.2, direct: 0.2, indirect: 0.2 } }, { buyers: { dealers: -0.2, direct: 0.6, indirect: 0.6 } }, { usual: { cover: 2 } },
  ]) assert.throws(() => auctions(BEFORE, (body) => Object.assign(body.events[0].auction, more)), AnswerError, JSON.stringify(more))
})

test('the two answers are one list in the order of the days, with the notes of both', () => {
  const others = read(SOLD, BEFORE), { events, lacks } = withAuctions(others, ready(auctions()), 'failed'), shown = events.rows.filter(({ date }) => date.startsWith('2026-12'))
  assert.deepEqual(lacks, [])
  assert.equal(events.rows.length, others.rows.length + auctions().rows.length)
  assert.deepEqual(events.rows.map(({ date }) => date), events.rows.map(({ date }) => date).sort())
  assert.ok(new Set(shown.map(({ kind }) => kind)).size === 3)
  const notes = notesOf(events, shown).join(' ')
  assert.match(notes, /“Usually” is the middle one of the last 6 auctions of the same length and kind\. The hour of an auction is when bidding closes\. Bonds repaid within a year are left out\./)
  assert.match(notes, /Release dates start on/)
  assert.doesNotMatch(notesOf(events, shown.filter(({ kind }) => kind !== 'auction')).join(' '), /auction|repaid/)
  const few = auctions(BEFORE, (body) => { body.events.find((one: Json) => one.date === '2026-12-08').auction.usual.auctions = 4 })
  assert.match(notesOf(few, few.rows).join(' '), /last 4 to 6 auctions/)
})

test('without auctions the rest is whole, and a line says so only where a reader would believe there was none', () => {
  const others = read(SOLD), told = (came: Answer<InstrumentEvents | null>) => { const { events, lacks } = withAuctions(others, came, 'failed'); assert.equal(events, others); return lacks }
  // A backend from before them, and bonds without any.
  assert.deepEqual([told(ready(null)), told(ready(auctions('', undefined, 'yields:qa-sold-apart')))], [[], []])
  assert.equal(neverAny(auctions('', undefined, 'yields:qa-sold-apart')), true)
  assert.deepEqual([told({ state: 'failed' }), told({ state: 'limit', wait: 'in about 4 minutes', signedIn: false })], [['failed'], ['failed']])
  assert.deepEqual(told({ state: 'unkept', day: '2026-01-01' }), ['Auctions are not known for that day.'])
  assert.deepEqual(told(ready(auctions('', (body) => { body.of[0].missing = 'not_known_then'; body.events = [] }))), ['Auctions are not known for that day.'])
  assert.deepEqual(told(ready(auctions('', undefined, 'yields:qa-sold-soon'))), ['Auctions are not listed yet.'])
  assert.deepEqual([auctionsIn(null), auctionsIn({ state: 'failed' }), auctionsIn(ready(auctions('', undefined, 'yields:qa-sold-apart')))], [null, null, null])
})

test('a month that is over had no auction, and one that goes on has none announced', () => {
  const bare = (query: string, drop: string) => withAuctions(read(SOLD, query), ready(auctions(query, (body) => { body.events = body.events.filter(({ date }: Json) => !date.startsWith(drop)) })), '').events
  const now = bare(BEFORE, '2026-12'), past = bare(BEFORE, '2026-11')
  assert.match(noneIn(past, november), /and no auction in Nov 2026\.$/)
  assert.doesNotMatch(noneIn(now, december), /auction/)
  assert.deepEqual([auctionsLeft(now, '2026-12'), auctionsLeft(past, '2026-11'), auctionsLeft(past, '2026-12')], [['Auctions are announced about a week before.'], [], []])
  // Before they were recorded, what was due on a past day is not known, whatever was held.
  const then = withAuctions(read(SOLD, 'known_on=2026-12-15'), ready(auctions('known_on=2026-12-15')), '').events
  assert.deepEqual([auctionsLeft(then, '2026-12'), auctionsLeft(then, '2026-11')], [['Auctions due after Dec 15, 2026 are not known.'], []])
  assert.ok(then.rows.some(({ kind, date }) => kind === 'auction' && date === '2026-12-10') && !then.rows.some(({ kind, date }) => kind === 'auction' && date > '2026-12-15'))
  assert.deepEqual(auctionsLeft(read(SOLD), '2026-12'), [])
  // The dates of what is due are not kept yet: those held are there.
  const kept = auctions(BEFORE, (body) => { body.of[0].missing = 'no_calendar' }), all = withAuctions(read(SOLD, BEFORE), ready(kept), '')
  assert.deepEqual([all.lacks, all.events.auctions.length, auctionsLeft(all.events, '2026-12')], [[], kept.auctions.length, ['Auctions to come are not known.']])
})

test('the next one is of the bonds whose yield the page shows, and nothing is said where none is announced', () => {
  const events = auctions()
  assert.deepEqual([nextAuction(events, '2y'), nextAuction(events, '5y')], [{ label: '2-year auction', date: '2026-12-28' }, { label: '5-year auction', date: '2026-12-28' }])
  assert.deepEqual([nextAuction(events, '10y'), nextAuction(events, '30y'), nextAuction(null, '2y')], [null, null, null])
  const other = (more: Json) => nextAuction(auctions(BEFORE, (body) => { for (const one of body.events) if (one.date === '2026-12-28') Object.assign(one.auction, more) }), '2y')
  assert.deepEqual([other({ pays: 'inflation_linked' }), other({ state: 'cancelled' }), other({ state: 'tentative' }), other({ termMonths: null })], [null, null, null, null])
})

test('the mark over a day names the bonds and how they pay', () => {
  const { auctions: all } = auctions()
  assert.deepEqual(all.filter(({ date }) => date === '2026-12-23' || date === '2026-12-08').map(auctionMark), ['10-year bond auction', '2-year bond auction, pays a floating rate', '5-year bond auction, pays above inflation'])
})

test('the drawn page names no auction that its source could not have announced', () => {
  for (const { next } of Object.values(OVERVIEW.studies)) if (next && / auction$/.test(next.label)) assert.ok((Date.parse(next.date) - Date.parse(LAST_DAY)) / 86_400_000 <= 8, `${next.label} ${next.date}`)
})

test('auctions are asked for by name and by day, and a slow answer is not waited for', async () => {
  const asked: string[] = [], keep = { fetch: globalThis.fetch, base: process.env.BACKEND_BASE_URL, key: process.env.CLERK_SECRET_KEY, open: process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY }
  delete process.env.CLERK_SECRET_KEY
  delete process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY
  process.env.BACKEND_BASE_URL = 'https://backend.example.test'
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const url = new URL(String(input instanceof Request ? input.url : input)); asked.push(`${url.pathname}${url.search}`)
    const { status, body, delayMs = 0 } = instrumentEventsFixture(decodeURIComponent(url.pathname), url.searchParams)!
    if (delayMs) await new Promise((resolve) => { setTimeout(resolve, delayMs) })
    return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
  }) as typeof fetch
  try {
    const came = await instrumentAuctions(SOLD, null, '2026-12-01')
    assert.ok(came.state === 'ready' && came.data!.auctions[0].date === '2026-12-07')
    assert.match(asked.pop()!, /events\?kind=auction&from=2026-12-01$/)
    await instrumentAuctions(SOLD, '2026-12-24', '2026-12-01')
    assert.match(asked.pop()!, /events\?kind=auction&from=2026-12-01&known_on=2026-12-24$/)
    // A backend that refuses the word has none, on a past day too.
    assert.deepEqual([await instrumentAuctions('yields:qa-land', null, '2026-12-01'), await instrumentAuctions('yields:qa-land', '2026-12-24', '2026-12-01')], [ready(null), ready(null)])
    assert.equal((await instrumentAuctions('yields:qa-sold-down', null, '2026-12-01')).state, 'failed')
    const from = Date.now()
    assert.equal((await instrumentAuctions('yields:qa-sold-slow', null, '2026-12-01')).state, 'failed')
    assert.ok(Date.now() - from < 4000)
    asked.length = 0
    assert.deepEqual([await instrumentAuctions(SOLD, null, 'soon'), await instrumentAuctions('yields:../x', null, '2026-12-01'), asked], [ready(null), ready(null), []])
  } finally {
    globalThis.fetch = keep.fetch
    for (const [name, value] of [['BACKEND_BASE_URL', keep.base], ['CLERK_SECRET_KEY', keep.key], ['NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY', keep.open]] as const) { if (value === undefined) delete process.env[name]; else process.env[name] = value }
  }
})
