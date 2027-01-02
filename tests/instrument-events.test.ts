import assert from 'node:assert/strict'
import test from 'node:test'
import { AnswerError } from '../lib/instruments/contract'
import { areBuilt, comingOf, isUndated, neverAny, noneIn, notesOf, nothingWords, pastOf, type EventRow } from '../lib/instruments/events'
import { readInstrumentEvents } from '../lib/instruments/events-reader'
import { inHand, instrumentEvents } from '../lib/instruments/events-source'
import { whenWords } from '../lib/when'
// The answers of the stub backend.
const { instrumentEventsFixture } = require('../../e2e/fixtures/instrument-events.mjs') as { instrumentEventsFixture: (path: string, query?: URLSearchParams) => { status: number; body: unknown } | null } // eslint-disable-line @typescript-eslint/no-require-imports -- the stub is an ES module of its own

/* The events of an instrument on real answers: how they are read, and in which words. */

type Json = any // eslint-disable-line @typescript-eslint/no-explicit-any -- answers with whatever one test changes in them
const sent = (id: string, query = ''): Json => structuredClone(instrumentEventsFixture(`/v1/instruments/${id}/events`, new URLSearchParams(query))!.body)
const read = (id: string, change: (body: Json) => void = () => {}, query = '') => { const body = sent(id, query); change(body); return readInstrumentEvents(body, id) }
const on = (rows: readonly EventRow[], date: string) => rows.find((row) => row.date === date)!
/** What a row says of its moment. */
const line = ({ when, kind }: EventRow) => whenWords(when, kind).line

test('a report says its month, what came out that day and what the figure is today, and leads to its indicator', () => {
  const { rows } = read('country:qa-north')
  const { name, href, note, figure, coming } = on(rows, '2026-10-14')
  assert.deepEqual([name, href, note, coming], ['Qa Land inflation', '/economy/qa-year', 'Sep 2026', false])
  assert.deepEqual(figure, { text: '2.6%', small: '2.7% today' })
  // The hour stays after the day.
  assert.equal(line(on(rows, '2026-10-14')), 'Oct 14, 2026 · 08:30, New York time')
  // The same figure is said once; an early estimate and the full figures of one month say which they are.
  assert.deepEqual([on(rows, '2026-12-10').note, on(rows, '2026-12-10').figure], ['Nov 2026, early estimate', { text: '2.8%', small: null }])
  assert.equal(on(rows, '2026-12-17').note, 'Nov 2026, full figures')
  // One without a page is a name.
  assert.equal(on(rows, '2026-12-04').href, null)
})

test('a day without its figure says why, and the figure of the month when there is one', () => {
  const { rows } = read('country:qa-north')
  assert.deepEqual(on(rows, '2026-11-12').figure, { missing: 'Not calculated', detail: 'A figure that it needs was never published' })
  assert.deepEqual(on(rows, '2026-12-18').figure, { missing: 'Not published', detail: 'The day passed without a figure' })
  assert.deepEqual(on(rows, '2026-12-04').figure, { text: '4.4%', small: 'as it stands today', late: true })
  const alone = read('country:qa-north', (body) => { const row = body.events.find((one: Json) => one.date === '2026-12-04'); row.release.now = null })
  assert.equal((on(alone.rows, '2026-12-04').figure as { missing: string }).missing, 'Not recorded')
  const unread = read('country:qa-north', (body) => { body.events.find((one: Json) => one.date === '2026-12-18').release.missing = 'not_collected' })
  assert.equal((on(unread.rows, '2026-12-18').figure as { missing: string }).missing, 'Not available')
})

test('a report to come has its hour and no figure, and only the answer says which one has the full figures', () => {
  const [jobs, first, second] = comingOf(read('country:qa-north'))
  assert.deepEqual([jobs.date, jobs.figure, first.note, second.note], ['2027-01-08', null, 'Dec 2026', 'Dec 2026, full figures'])
  // Two days of one month are no proof of it: one can be the day that the other had before.
  const unsaid = comingOf(read('country:qa-north', (body) => { for (const one of body.events) if (one.release) one.release.again = false }))
  assert.deepEqual([unsaid[1].note, unsaid[2].note], ['Dec 2026', 'Dec 2026'])
  assert.equal(line(on(read('country:egypt').rows, '2026-12-22')), 'Dec 22, 2026 · hour not known')
  // The hour of the source, wherever the reader is.
  const south = comingOf(read('country:qa-south'))[0]
  assert.deepEqual([line(south), south.when.at], ['Jan 8, 2027 · 11:00, Luxembourg time', '2027-01-08T10:00:00Z'])
})

test('a day that passed without a figure is no longer to come, and says so in the same words for every kind', () => {
  const events = read('country:qa-north', (body) => { body.events.find((one: Json) => one.date === '2027-01-08').when.state = 'due' }), late = on(events.rows, '2027-01-08')
  assert.deepEqual([late.coming, late.figure, line(late)], [false, { missing: 'Not out yet' }, 'Expected Jan 8, 2027 · we have no figure yet'])
  assert.equal(pastOf(events)[0], late)
  assert.equal(line(on(read('country:qa-north').rows, '2026-12-18')), 'Expected Dec 18, 2026 · we have no figure yet')
})

test('a report whose day changed says so, and one that left the calendar has no figure to wait for', () => {
  const plan = { before: '2027-01-06', beforeIs: 'scheduled', beforePassed: false, changedOn: '2026-12-20', first: '2027-01-06', times: 1, off: null }
  const given = (more: Json, missing = 'not_yet') => read('country:qa-north', (body) => { const row = body.events.find((one: Json) => one.date === '2027-01-08'); Object.assign(row, more, more.off ? { plan: more.off, when: { ...row.when, state: null, dayIs: null } } : {}); row.release.missing = missing })
  const words = ({ when, kind }: EventRow) => whenWords(when, kind)
  const moved = on(given({ plan }).rows, '2027-01-08')
  assert.equal(words(moved).change, 'Now 2 days later: it was Jan 6, 2027. We saw the change on Dec 20, 2026')
  const gone = on(given({ off: { ...plan, before: null, times: 0, off: 'taken_out', offOn: '2026-12-20', offIs: 'scheduled' } }, 'off').rows, '2027-01-08')
  assert.deepEqual([words(gone).change, gone.figure, gone.none], ['Taken out of the calendar. It was planned for Jan 8, 2027. We saw it on Dec 20, 2026', null, 'No figure'])
  // An answer of before the block has nothing of it.
  assert.equal(words(on(read('country:qa-north', (body) => { for (const row of body.events) delete row.plan }).rows, '2027-01-08')).change, null)
})

test('a rate change says the level before and after and since when it is in force, never that it was decided', () => {
  const change = pastOf(read('country:qa-south')).find(({ kind }) => kind === 'rate_change')!
  assert.equal(change.name, 'Qa Union Bank')
  assert.equal(change.href, '/central-banks/qa-union/rate-changes')
  assert.match(change.note!, /^(Raised|Cut)$/)
  assert.match(line(change), / · first day in force$/)
  assert.match((change.figure as { small: string }).small, /^from\u00a0−?\d+\.\d{2,4}%$/)
  // On the bank's own page its name is not said again, and nothing leads to where the reader is.
  const own = pastOf(read('central-bank:qa-union'))
  for (const row of own) assert.deepEqual([/^(Raised|Cut)$/.test(row.name), row.note, row.href, / · /.test(line(row))], [true, null, null, false])
  const quarter = read('central-bank:qa-union', (body) => { body.events.at(-1).rate = { before: 3.875, after: 3.625, change: -0.25 } }).rows.at(-1)!
  assert.deepEqual([quarter.name, quarter.figure], ['Cut', { text: '3.625%', small: 'from\u00a03.875%' }])
})

test('a country of a money union has the changes since it joined, and the report of the union under the name of the union', () => {
  const south = read('country:qa-south')
  assert.ok(south.rows.every(({ date }) => date >= '2010-01-01') && read('central-bank:qa-union').rows[0].date < '2010-01-01')
  assert.deepEqual([...new Set(south.rows.filter(({ kind }) => kind === 'release').map(({ name }) => name))], ['Qa Union unemployment'])
  // A figure of the country itself is called what its source calls it, as the country is the page.
  const own = on(read('country:egypt').rows, '2026-12-22')
  assert.deepEqual([own.name, own.href, own.figure], ['The title of the source for Qa Egypt', null, { text: '7.1%', small: null }])
})

test('what the rows leave out is said once, and only of what is shown', () => {
  const north = read('country:qa-north'), egypt = read('country:egypt'), notes = notesOf(north, north.rows)
  assert.equal(notes.filter((note) => /came into force, not when it was decided; decisions to hold are left out/.test(note)).length, 1)
  assert.ok(notes.includes('Release dates start on Oct 14, 2026.') && notes.includes('Where it says “as it stands today”, the figure first published was not recorded.'))
  assert.doesNotMatch(notesOf(north, north.rows.filter(({ date }) => date !== '2026-12-04')).join(' '), /as it stands/)
  assert.deepEqual(notesOf(north, comingOf(north)), ['Hours are the usual ones of each source.'])
  assert.match(notesOf(egypt, egypt.rows).join(' '), /The whole history of Qa Still Bank has gaps of more than a month in its source: a change may be missing\./)
  // Days without a change say it too: one of theirs may be the one that is missing.
  assert.match(nothingWords({ ...egypt, rows: [] }, 'Qa Egypt', 'None.'), /^None\. The whole history of Qa Still Bank .* may be missing\.$/)
  assert.doesNotMatch(notes.join(' '), /more than a month/)
  const bank = read('central-bank:qa-reserve')
  assert.equal(notesOf(bank, bank.rows, { own: true }).length, 1)
  assert.match(notesOf({ ...bank, more: true }, bank.rows).join(' '), /Older ones are left out\. Only rate changes are listed/)
})

test('each reason of the backend has its words, and a list with nothing says why', () => {
  const north = read('country:qa-north'), told = (missing: string) => { const events = read('country:qa-north', (body) => { body.of[0].missing = missing }); return notesOf(events, comingOf(events)) }, USUAL = 'Hours are the usual ones of each source.'
  assert.deepEqual(told('not_collected'), [USUAL], 'a list of what is to come has no figure to miss')
  assert.deepEqual(told('no_calendar'), [USUAL, 'The release dates of Qa Land inflation are not known.'])
  assert.deepEqual(told('no_calendar_then'), [USUAL, 'What was due for Qa Land inflation is not known for that day.'])
  assert.deepEqual(told('not_known_then'), [USUAL, 'Nothing of Qa Land inflation is kept from that day.'])
  assert.throws(() => told('a_new_reason'), AnswerError)
  assert.equal(nothingWords(read('country:qa-isle'), 'Qa Isle', 'Nothing.'), 'No scheduled reports or rate changes for Qa Isle.')
  assert.equal(nothingWords(read('index:qa-paid', undefined, 'kind=release'), 'Qa Paid', 'Nothing.'), 'No scheduled reports for Qa Paid.')
  assert.equal(nothingWords({ ...north, rows: [] }, 'Qa North', 'Nothing is due.'), 'Nothing is due.')
})

test('that figures are being built is said only beside a past row that has none for it', () => {
  const WORDS = 'The figures of Qa Land unemployment are being built.'
  const north = read('country:qa-north', (body) => {
    body.of[1].missing = 'not_collected'
    for (const { instrument, release } of body.events) if (instrument.id === 'macro:qa-jobs' && release.missing !== 'not_yet') Object.assign(release, { missing: 'not_collected', now: null })
  })
  const of = (pick: (row: EventRow) => boolean) => notesOf(north, north.rows.filter(pick)).includes(WORDS)
  assert.deepEqual([of(() => true), of(({ coming }) => !coming), of(({ coming }) => coming), of(({ date }) => date === '2026-12-10'), of(({ date }) => date === '2026-12-04')], [true, true, false, false, true])
  assert.doesNotMatch(nothingWords({ ...north, rows: [] }, 'Qa North', 'None.'), /being built/)
  // A bank that nobody has read has no row at all to say it.
  const bank = read('country:qa-north', (body) => { body.of[2].missing = 'not_collected'; body.events = body.events.filter((one: Json) => one.release) })
  assert.ok(notesOf(bank, bank.rows).includes('The figures of Qa Reserve are being built.'))
})

test('a month without rows says which kind had none, and which had no dates yet', () => {
  const north = read('country:qa-north'), told = (key: string) => noneIn(north, { key, label: key })
  assert.equal(told('2026-10'), 'No report and no rate change in 2026-10.')
  assert.equal(told('2026-09'), 'No rate change in 2026-09. Release dates start on Oct 14, 2026.')
  assert.match(told('1950-01'), /^Release dates start on Oct 14, 2026\. Rate changes start on [A-Z][a-z]{2} \d+, \d{4}\.$/)
  assert.equal(noneIn(read('yields:qa-land', (body) => { body.of = body.of.filter((one: Json) => one.kind === 'rate_change') }), { key: '2026-09', label: 'September' }), 'No rate change in September.')
})

test('a place waits while nothing of it is collected, and is not on the page when nothing will ever be', () => {
  assert.deepEqual([areBuilt(null), areBuilt(read('country:hungary')), areBuilt(read('country:qa-isle')), areBuilt(read('country:qa-north'))], [false, false, true, true])
  assert.deepEqual([neverAny(read('country:qa-isle')), neverAny(read('country:hungary')), neverAny(read('central-bank:qa-reserve'))], [true, false, false])
  assert.deepEqual([isUndated(null), isUndated({ state: 'failed' }), isUndated({ state: 'ready', data: null }), isUndated({ state: 'ready', data: read('country:qa-isle') })], [false, false, false, true])
})

test('a kind that is new here is shown by the name and the moment that the answer gives it', () => {
  const add = (body: Json) => {
    const last = body.events.at(-1)
    body.events.push({ ...structuredClone(last), kind: 'a_new_kind', kindName: 'Budget day', date: '2030-01-01', release: null, when: { ...last.when, day: '2030-01-01', hour: null, at: null, hourIs: 'not_known', timezone: null, dayIs: null } })
    body.of.push({ kind: 'a_new_kind', instrument: null })
  }
  const more = read('country:qa-north', add), row = more.rows.at(-1)!
  assert.deepEqual([row.name, row.note, row.kind, row.coming, line(row)], ['Qa Land inflation', 'Budget day', 'other', true, 'Jan 1, 2030 · hour not known'])
  assert.deepEqual([more.rows.length, more.of.length], [read('country:qa-north').rows.length + 1, read('country:qa-north').of.length])
  assert.doesNotThrow(() => [notesOf(more, more.rows), noneIn(more, { key: '2030-02', label: 'Feb 2030' })])
})

test('an answer that breaks the contract is refused whole', () => {
  const breaks: ((body: Json) => void)[] = [
    (body) => { body.instrument.id = 'country:other' },
    (body) => { body.events.reverse() },
    (body) => { body.events.find((one: Json) => one.rate).rate.after = null },
    (body) => { const { rate } = body.events.find((one: Json) => one.rate); rate.after = rate.before },
    (body) => { body.events.find((one: Json) => one.release?.published).release.missing = 'not_out' },
    (body) => { body.events.find((one: Json) => one.time).when.timezone = '-05:00' },
    (body) => { body.events.find((one: Json) => one.time).when = {} },
    // A day alone is no answer to when it happens.
    (body) => { delete body.events.find((one: Json) => one.time).when },
    (body) => { delete body.of[0].leavesOut },
  ]
  for (const change of breaks) assert.throws(() => read('country:qa-north', change), AnswerError, String(change))
})

test('one request, on the day of the page, and a backend that does not know the question is no failure', async () => {
  const asked: string[] = [], keep = { fetch: globalThis.fetch, base: process.env.BACKEND_BASE_URL, key: process.env.CLERK_SECRET_KEY, open: process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY }
  delete process.env.CLERK_SECRET_KEY
  delete process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY
  process.env.BACKEND_BASE_URL = 'https://backend.example.test'
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const url = new URL(String(input instanceof Request ? input.url : input)); asked.push(`${url.pathname}${url.search}`)
    const { status, body } = instrumentEventsFixture(url.pathname, url.searchParams)!
    return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
  }) as typeof fetch
  try {
    const ready = async (id: string, day: string | null, which?: 'due') => { const came = await instrumentEvents(id, day, which); return came.state === 'ready' ? came.data : came.state }
    assert.equal((await ready('country:qa-north', '2026-12-20') as { on: string }).on, '2026-12-20')
    assert.match(asked.pop()!, /events\?known_on=2026-12-20$/)
    assert.deepEqual(await instrumentEvents('country:qa-north', '2020-01-01'), { state: 'unkept', day: '2020-01-01' })
    asked.length = 0
    assert.equal(await ready('country:unknown', null), null)
    const due = await ready('index:qa-prices', '2026-12-20', 'due') as { rows: readonly EventRow[] }
    assert.equal(due.rows.length, 3)
    assert.match(asked.at(-1)!, /events\?from=2026-12-20&to=2027-01-17&known_on=2026-12-20$/)
    asked.length = 0
    // What is no address or no day is not asked for.
    assert.deepEqual([await ready('country:../x', null), await ready('country:qa-north', 'soon'), asked], [null, null, []])
    assert.deepEqual([await inHand(Promise.resolve(1)), await inHand(new Promise(() => {}))], [1, null])
  } finally {
    globalThis.fetch = keep.fetch
    for (const [name, value] of [['BACKEND_BASE_URL', keep.base], ['CLERK_SECRET_KEY', keep.key], ['NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY', keep.open]] as const) { if (value === undefined) delete process.env[name]; else process.env[name] = value }
  }
})

test('the figures of other days are said on the day the page is read on', () => {
  const { rows } = read('country:qa-north', undefined, 'known_on=2026-12-20')
  assert.deepEqual(on(rows, '2026-10-14').figure, { text: '2.6%', small: '2.7% on Dec 20, 2026' })
  const { rows: past, ...rest } = read('country:qa-north', undefined, 'known_on=2026-12-20')
  assert.deepEqual(on(past, '2026-12-04').figure, { text: '4.4%', small: 'as it stood on Dec 20, 2026', late: true })
  assert.ok(notesOf({ ...rest, rows: past }, past).includes('Where it says “as it stood on Dec 20, 2026”, the figure first published was not recorded.'))
})
