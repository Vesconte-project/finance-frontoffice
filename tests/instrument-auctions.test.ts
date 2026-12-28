import assert from 'node:assert/strict'
import test, { mock } from 'node:test'
import type { Answer } from '../lib/instruments/answer'
import { auctionMarks, auctionsIn, auctionsLeft, LIKE_A_MONTH, nextAuction, withAuctions } from '../lib/instruments/auctions'
import { AnswerError } from '../lib/instruments/contract'
import { neverAny, noneIn, notesOf, type EventRow, type InstrumentEvents } from '../lib/instruments/events'
import { readInstrumentEvents } from '../lib/instruments/events-reader'
import { instrumentAuctions } from '../lib/instruments/events-source'
import { OVERVIEW } from '../lib/instruments/examples/yields'
import { LAST_DAY } from '../lib/instruments/examples/seed'
import { whenWords } from '../lib/when'
// The answers of the stub backend.
const { setAuctions } = require('../../e2e/fixtures/instrument-auctions.mjs') as { setAuctions: (state: string) => void } // eslint-disable-line @typescript-eslint/no-require-imports -- the same
const { instrumentEventsFixture } = require('../../e2e/fixtures/instrument-events.mjs') as { instrumentEventsFixture: (path: string, query?: URLSearchParams) => { status: number; body: unknown; delayMs?: number; headers?: Record<string, string> } | null } // eslint-disable-line @typescript-eslint/no-require-imports -- the stub is an ES module of its own
const { older } = require('../../e2e/fixtures/when.mjs') as { older: <T>(answer: T) => T } // eslint-disable-line @typescript-eslint/no-require-imports

/* The auctions of a government's bonds, on the real rows of their source: how they are read, in which words, and what a list is without them. */

type Json = any // eslint-disable-line @typescript-eslint/no-explicit-any -- answers with whatever one test changes in them
const SOLD = 'yields:united-states'
/** The day on which the rows were read: no test here is of the day it runs. */
mock.timers.enable({ apis: ['Date'], now: Date.parse('2026-12-27T12:00:00Z') })
const told = <T,>(state: string, of: () => T): T => { setAuctions(state); try { return of() } finally { setAuctions('here') } }
const read = (id = SOLD, query = '', change: (body: Json) => void = () => {}) => { const body: Json = structuredClone(instrumentEventsFixture(`/v1/instruments/${id}/events`, new URLSearchParams(query))!.body); change(body); return readInstrumentEvents(body, id) }
const auctions = (change?: (body: Json) => void) => read(SOLD, 'kind=auction', change)
const ready = (data: InstrumentEvents | null): Answer<InstrumentEvents | null> => ({ state: 'ready', data })
/** What a row says of its moment. */
const line = ({ when, kind }: EventRow) => whenWords(when, kind).line
const on = (rows: readonly EventRow[], date: string) => rows.filter((row) => row.date === date)
const december = { key: '2026-12', label: 'Dec 2026' }, november = { key: '2026-11', label: 'Nov 2026' }

test('an auction says what was sold, what the buyers accepted by its own name, and what was bid beside the usual', () => {
  const { rows } = auctions(), [ten] = on(rows, '2026-12-08'), [floating, linked] = on(rows, '2026-12-23')
  assert.deepEqual([ten.name, ten.note, ten.figure, ten.also, ten.coming, line(ten), ten.href], ['10-year bond auction', null, { text: '4.977%', small: 'highest yield' }, ['$2.64 bid for each $1, usually $2.58'], false, 'Dec 8, 2026 · 13:00, New York time', null])
  assert.deepEqual([linked.name, linked.note, linked.figure], ['5-year bond auction', 'Pays above inflation', { text: '2.712%', small: 'yield above inflation' }])
  assert.deepEqual([floating.name, floating.note, floating.figure], ['2-year bond auction', 'Pays a floating rate', { text: '+0.075 pts', small: 'over a short rate' }])
  // A round yield has as many decimals as any other, and a margin can be nothing or less.
  assert.deepEqual(on(rows, '2026-12-10')[0].figure, { text: '5.300%', small: 'highest yield' })
  const margin = (value: number) => (on(auctions((body) => { body.events.find((one: Json) => one.auction.pays === 'floating' && one.date === '2026-12-23').auction.margin = value }).rows, '2026-12-23')[0].figure as { text: string }).text
  assert.deepEqual([margin(0), margin(-0.01)], ['0.000 pts', '−0.010 pts'])
  assert.equal(new Set(rows.map(({ key }) => key)).size, rows.length)
})

test('the source is said once, and what is worked out from it is named as ours', () => {
  assert.deepEqual(auctions().sources.map(({ figures, ours }) => [figures, ours]), [[['Auctions', 'Usual bids and buyers'], ['Usual bids and buyers']]])
})

test('one to come says its day, its hour and its amount, and nothing that is not known', () => {
  const [seven] = on(auctions().rows, '2026-12-29')
  assert.deepEqual([line(seven), seven.coming, seven.name, seven.note, seven.figure, seven.href], ['Dec 29, 2026 · 13:00, New York time', true, '7-year bond auction', '$44B offered', null, null])
  // Its day went by and the result is not here: it is no longer to come.
  const passed = on(auctions((body) => { body.events = [{ ...body.events.at(-1), date: '2026-12-26', when: { ...body.events.at(-1).when, day: '2026-12-26', state: 'due' } }] }).rows, '2026-12-26')[0]
  assert.deepEqual([passed.coming, passed.figure, line(passed), passed.note], [false, { missing: 'Not available' }, 'Expected Dec 26, 2026 · we have no figure yet', null])
  // In an answer without the block, on its day it still is, until the day is over.
  const same = on(auctions((body) => { body.events = older([{ ...body.events.at(-1), date: '2026-12-27' }]) }).rows, '2026-12-27')[0]
  assert.deepEqual([same.coming, same.figure, same.note], [true, null, '$44B offered'])
  const off = on(auctions((body) => { body.events.at(-1).auction.state = 'cancelled'; body.events.at(-1).when.state = null }).rows, '2026-12-29')[0]
  assert.deepEqual([off.note, off.none, off.figure, line(off)], ['Called off', 'Not held', null, 'Dec 29, 2026'])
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
  for (const [dealers, direct, indirect] of [[0.3336, 0.3336, 0.3328], [0.3333, 0.3333, 0.3334], [0, 0, 1]]) assert.equal(sum(auctions((body) => { body.events[0].auction.buyers = { dealers, direct, indirect } }).rows[0].more!.lines), 1000)
})

test('what the source does not have is left out, never a zero', () => {
  const change = (more: Json) => auctions((body) => Object.assign(body.events[0].auction, more)).rows[0]
  assert.deepEqual([change({ cover: null }).also, change({ buyers: null }).more], [undefined, undefined])
  assert.match(change({ usual: null }).also![0], /^\$\d\.\d\d bid for each \$1$/)
  // A way of paying and a state without words here say less, and take nothing away.
  assert.deepEqual([change({ pays: 'a_new_way' }).figure, change({ pays: null, yield: null }).figure], [{ missing: 'Not known' }, { missing: 'Not known' }])
  assert.equal(change({ state: 'a_new_state' }).coming, false)
  assert.deepEqual([357, 363, 66, 6, null].map((termMonths) => change({ termMonths, usual: null }).name), ['29-year 9-month bond auction', '30-year 3-month bond auction', '5-year 6-month bond auction', '6-month bond auction', 'Bond auction'])
  // Rounded by the backend, the shares are a little more or less than one whole.
  for (const indirect of [0.7342, 0.734]) assert.ok(change({ buyers: { dealers: 0.04, direct: 0.2259, indirect } }).more)
  // Everything but the state can be missing from the source: the others keep their figures.
  assert.deepEqual([change({ yield: null }).figure, change({ yield: null }).also?.length], [{ missing: 'Not known' }, 1])
  assert.equal(change({ currency: null }).also![0].split(',')[0], '2.72 bid for each 1')
  const due = (more: Json) => on(auctions((body) => Object.assign(body.events.at(-1).auction, more)).rows, '2026-12-29')[0]
  assert.deepEqual([due({ offered: null }).note, due({ currency: null }).note], [null, null])
  assert.deepEqual([due({ state: 'tentative' }).note, due({ state: 'tentative' }).coming], ['$44B offered', true])
})

test('an answer that breaks the contract is refused whole', () => {
  for (const more of [
    { yield: null, margin: 0.1 }, { margin: 0.1 }, { termMonths: 0 }, { offered: 0 }, { cover: 0 }, { cover: undefined },
    { buyers: { dealers: 0.2, direct: 0.2, indirect: 0.2 } }, { buyers: { dealers: -0.2, direct: 0.6, indirect: 0.6 } }, { usual: { cover: 2 } },
  ]) assert.throws(() => auctions((body) => Object.assign(body.events[0].auction, more)), AnswerError, JSON.stringify(more))
})

test('the two answers are one list in the order of the days, with the notes of both', () => {
  const others = read(), { events, lacks } = withAuctions(others, ready(auctions()), 'failed'), shown = events.rows.filter(({ date }) => date.startsWith('2026-12'))
  assert.deepEqual(lacks, [])
  assert.equal(events.rows.length, others.rows.length + auctions().rows.length)
  assert.deepEqual(events.rows.map(({ date }) => date), events.rows.map(({ date }) => date).sort())
  assert.ok(new Set(shown.map(({ kind }) => kind)).size === 3)
  const notes = notesOf(events, shown).join(' ')
  assert.match(notes, /“Usually” is the middle of the last 6 auctions of the same length and kind\. The hour of an auction is when bidding closes\. Bonds repaid within a year are left out\./)
  assert.match(notes, /Release dates start on/)
  assert.doesNotMatch(notesOf(events, shown.filter(({ kind }) => kind !== 'auction')).join(' '), /auction|repaid/)
  const few = auctions((body) => { body.events.find((one: Json) => one.date === '2026-12-08').auction.usual.auctions = 4 })
  assert.match(notesOf(few, few.rows).join(' '), /last 4 to 6 auctions/)
})

test('without auctions the rest is whole, and a line says so only where a reader would believe there was none', () => {
  const others = read(SOLD), lacksOf = (came: Answer<InstrumentEvents | null>) => { const { events, lacks } = withAuctions(others, came, 'failed'); assert.equal(events, others); return lacks }
  // A backend from before them, and bonds without any.
  assert.deepEqual([lacksOf(ready(null)), lacksOf(ready(told('apart', () => auctions())))], [[], []])
  assert.equal(neverAny(told('apart', () => auctions())), true)
  assert.deepEqual([lacksOf({ state: 'failed' }), lacksOf({ state: 'limit', wait: 'in about 4 minutes', signedIn: false })], [['failed'], ['failed']])
  assert.deepEqual(lacksOf(ready(told('soon', () => auctions()))), ['Auctions are not listed yet.'])
  assert.deepEqual([auctionsIn(null), auctionsIn({ state: 'failed' }), auctionsIn(ready(told('apart', () => auctions())))], [null, null, null])
})

test('a month that is over had no auction, and one that goes on has none announced', () => {
  const bare = (drop: string) => withAuctions(read(), ready(auctions((body) => { body.events = body.events.filter(({ date }: Json) => !date.startsWith(drop)) })), '').events
  const now = bare('2026-12'), past = bare('2026-11')
  assert.match(noneIn(past, november), /and no auction in Nov 2026\.$/)
  assert.doesNotMatch(noneIn(now, december), /auction/)
  assert.deepEqual([auctionsLeft(now, '2026-12'), auctionsLeft(past, '2026-11'), auctionsLeft(past, '2026-12')], [['Auctions are announced about a week before.'], [], []])
  assert.deepEqual(auctionsLeft(read(SOLD), '2026-12'), [])
  // The dates of what is due are not kept yet: those held are there.
  const kept = auctions((body) => { body.of[0].missing = 'no_calendar' }), all = withAuctions(read(), ready(kept), '')
  assert.deepEqual([all.lacks, all.events.auctions.length, auctionsLeft(all.events, '2026-12')], [[], kept.auctions.length, ['Auctions to come are not known.']])
})

test('the month that keeps the room of a late one has the longest words of each column, and every note', () => {
  const { events } = withAuctions(read(), ready(auctions()), 'Auctions didn’t load.'), opens = 4, longest = (lines: readonly (string | null | undefined)[]) => Math.max(...lines.map((line) => line?.length ?? 0))
  const columns = (rows: readonly EventRow[]) => {
    const open = rows.slice(0, opens), of = (figure: EventRow['figure']) => (!figure ? [] : 'missing' in figure ? [figure.missing] : [figure.text, figure.small])
    return [open.flatMap(({ name }) => name), open.flatMap(({ note, also }) => [note, ...(also ?? [])]), open.flatMap(({ figure }) => of(figure)), open.map((row) => whenWords(row.when, row.kind).rest)].map(longest)
  }
  const kept = columns(LIKE_A_MONTH.rows), said = notesOf(LIKE_A_MONTH, LIKE_A_MONTH.rows).join(' ')
  for (const month of ['2026-09', '2026-10', '2026-11', '2026-12']) {
    const rows = events.rows.filter(({ date }) => date.startsWith(month))
    columns(rows).forEach((most, column) => assert.ok(most <= kept[column], `${month}, column ${column}: ${most} letters over ${kept[column]}`))
    assert.ok(notesOf(events, rows).join(' ').length <= said.length, month)
  }
})

test('the next one is of the bonds whose yield the page shows, and nothing is said where none is announced', () => {
  const events = auctions()
  assert.deepEqual([nextAuction(events, '2y'), nextAuction(events, '5y')], [{ label: '2-year auction', date: '2026-12-28' }, { label: '5-year auction', date: '2026-12-28' }])
  assert.deepEqual([nextAuction(events, '10y'), nextAuction(events, '30y'), nextAuction(null, '2y')], [null, null, null])
  const other = (more: Json) => nextAuction(auctions((body) => { for (const one of body.events) if (one.date === '2026-12-28') Object.assign(one.auction, more) }), '2y')
  assert.deepEqual([other({ pays: 'inflation_linked' }), other({ state: 'cancelled' }), other({ state: 'tentative' }), other({ termMonths: null })], [null, null, null, null])
})

test('the marks over a day name the bonds and how they pay, and none that was called off', () => {
  const marks = (day: string, change?: (body: Json) => void) => auctionMarks(auctions(change), day)
  assert.deepEqual([marks('2026-12-08'), marks('2026-12-09')], [['10-year bond auction'], []])
  assert.deepEqual(marks('2026-12-23'), ['2-year bond auction, pays a floating rate', '5-year bond auction, pays above inflation'])
  assert.deepEqual(marks('2026-12-23', (body) => { body.events.find((one: Json) => one.date === '2026-12-23').auction.state = 'cancelled' }), ['5-year bond auction, pays above inflation'])
})

test('the drawn page names no auction that its source could not have announced', () => {
  for (const { next } of Object.values(OVERVIEW.studies)) if (next && / auction$/.test(next.label)) assert.ok((Date.parse(next.date) - Date.parse(LAST_DAY)) / 86_400_000 <= 8, `${next.label} ${next.date}`)
})

test('auctions are asked for by name, from a day on or the newest, and a slow answer is not waited for', async () => {
  const asked: string[] = [], keep = { fetch: globalThis.fetch, base: process.env.BACKEND_BASE_URL, key: process.env.CLERK_SECRET_KEY, open: process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY }
  delete process.env.CLERK_SECRET_KEY
  delete process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY
  process.env.BACKEND_BASE_URL = 'https://backend.example.test'
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const url = new URL(String(input instanceof Request ? input.url : input)); asked.push(`${url.pathname}${url.search}`)
    const { status, body, delayMs = 0, headers = {} } = instrumentEventsFixture(decodeURIComponent(url.pathname), url.searchParams)!
    if (delayMs) await new Promise((resolve) => { setTimeout(resolve, delayMs) })
    return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', ...headers } })
  }) as typeof fetch
  try {
    const came = await instrumentAuctions(SOLD, '2026-12-01')
    assert.ok(came.state === 'ready' && came.data!.auctions[0].date === '2026-12-07')
    assert.match(asked.pop()!, /events\?kind=auction&from=2026-12-01$/)
    const all = await instrumentAuctions(SOLD, null)
    assert.ok(all.state === 'ready' && all.data!.auctions[0].date === '2026-09-08')
    assert.match(asked.pop()!, /events\?kind=auction$/)
    // A backend that refuses the word has none.
    assert.deepEqual(await instrumentAuctions('yields:qa-land', '2026-12-01'), ready(null))
    setAuctions('down')
    assert.equal((await instrumentAuctions(SOLD, '2026-12-01')).state, 'failed')
    setAuctions('limit')
    assert.deepEqual(await instrumentAuctions(SOLD, '2026-12-01'), { state: 'limit', wait: 'in about 4 minutes', signedIn: false })
    setAuctions('slow')
    const from = performance.now()
    assert.equal((await instrumentAuctions(SOLD, '2026-12-01')).state, 'failed')
    assert.ok(performance.now() - from < 4000)
    asked.length = 0
    assert.deepEqual([await instrumentAuctions(SOLD, 'soon'), await instrumentAuctions('yields:../x', '2026-12-01'), asked], [ready(null), ready(null), []])
  } finally {
    setAuctions('here')
    globalThis.fetch = keep.fetch
    for (const [name, value] of [['BACKEND_BASE_URL', keep.base], ['CLERK_SECRET_KEY', keep.key], ['NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY', keep.open]] as const) { if (value === undefined) delete process.env[name]; else process.env[name] = value }
  }
})
