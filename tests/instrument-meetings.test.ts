import assert from 'node:assert/strict'
import test from 'node:test'
import { AnswerError } from '../lib/instruments/contract'
import { comingOf, noneIn, notesOf, pastOf, type EventRow } from '../lib/instruments/events'
import { readInstrumentEvents } from '../lib/instruments/events-reader'
import { instrumentEvents } from '../lib/instruments/events-source'
import { bankCalled, decisionsOf, haveMeetings, lineSince, nextMeeting } from '../lib/instruments/meetings'
import { whenWords } from '../lib/when'
// The answers of the stub backend.
const { instrumentEventsFixture } = require('../../e2e/fixtures/instrument-events.mjs') as { instrumentEventsFixture: (path: string, query?: URLSearchParams) => { status: number; body: unknown } | null } // eslint-disable-line @typescript-eslint/no-require-imports

/* The meetings of central banks: what each did, who voted how and when the next is, and never more than the answer says. */

type Json = any // eslint-disable-line @typescript-eslint/no-explicit-any -- answers with whatever one test changes in them
const VOTE = 'central-bank:qa-vote', COUNCIL = 'central-bank:qa-council'
const sent = (id: string, query = ''): Json => structuredClone(instrumentEventsFixture(`/v1/instruments/${id}/events`, new URLSearchParams(query))!.body)
const read = (id: string, change: (body: Json) => void = () => {}, query = '') => { const body = sent(id, query); change(body); return readInstrumentEvents(body, id) }
const on = (rows: readonly EventRow[], date: string) => rows.find((row) => row.date === date)!
/** What a row says of its moment. */
const line = ({ when, kind }: EventRow) => whenWords(when, kind).line
const meeting = (body: Json, date: string) => body.events.find((one: Json) => one.meeting && one.date === date).meeting
/** The same answer on the page of a country that the bank sets the rate of. */
const country = (id: string, change: (body: Json) => void = () => {}) => { const body = sent(id); body.instrument = { id: 'country:qa-north', kind: 'country', name: 'Qa North', hasPage: true }; change(body); return readInstrumentEvents(body, 'country:qa-north') }

test('a meeting says what it did to the rate, and its change is no second row', () => {
  const { rows } = read(VOTE), raised = on(rows, '2026-12-09')
  assert.deepEqual([raised.kind, raised.name, raised.note, raised.figure, raised.coming, line(raised)], ['meeting', 'Raised', 'In force Dec 10, 2026', { text: '4.125%', small: 'from\u00a03.875%' }, false, 'Dec 9, 2026 · 14:00, New York time'])
  assert.deepEqual([on(rows, '2025-12-10').name, on(rows, '2026-11-12').name, on(rows, '2026-11-12').figure, on(rows, '2026-11-12').note], ['Cut', 'Unchanged', { text: '3.875%', small: null }, null])
  assert.equal(on(rows, '2026-12-10'), undefined)
  // The changes from before its first meeting here stay, each on the day it came into force.
  const before = rows.filter(({ kind }) => kind === 'rate_change')
  assert.ok(before.length > 10 && before.every((row) => row.date < '2021-01-27' && line(row).endsWith(' · first day in force')))
  assert.deepEqual([on(rows, '2020-03-16').name, on(rows, '1995-02-07').name], ['Cut', 'Raised'])
  // One whose meeting was not sent is a row of its own.
  const alone = read(VOTE, (body) => { body.events = body.events.filter((one: Json) => one.date !== '2026-12-09') })
  assert.equal(on(alone.rows, '2026-12-10').kind, 'rate_change')
})

test('on the page of a country the meeting is under the name of its bank, and leads to it', () => {
  const { rows, meetings } = country(COUNCIL), raised = on(rows, '2026-12-16')
  assert.deepEqual([raised.name, raised.note, raised.href, raised.figure], ['Qa Council Bank meeting', 'Raised, in force Dec 22, 2026', '/central-banks/qa-council/rate-changes', { text: '2.25%', small: 'from\u00a02.00%' }])
  assert.equal(on(rows, '2026-11-19').note, 'Unchanged')
  assert.deepEqual([on(rows, '2026-12-22'), raised.votes, meetings.length], [undefined, undefined, 0])
  assert.deepEqual([on(rows, '2027-02-04').note, on(rows, '2027-02-04').figure, on(rows, '2027-02-04').coming], [null, null, true])
})

test('the votes are counted, and who voted against stands beside what the source says they wanted, once for all who wanted it', () => {
  const { rows } = read(VOTE), split = on(rows, '2025-11-17')
  assert.equal(split.votes!.tally, '9 for, 3 against')
  assert.deepEqual(split.votes!.against, [{ who: 'Ana Qa and Bento Qa', wanted: 'preferred no change to the rate at this meeting' }, { who: 'Carla Qa', wanted: 'preferred to lower the rate by 1/2 percentage point at this meeting' }])
  assert.deepEqual(on(rows, '2026-11-12').votes, { tally: '9 for, 1 absent', against: [], wait: null })
  assert.deepEqual(on(rows, '2026-12-09').votes, { tally: '9 for', against: [], wait: 'Names come with the minutes' })
  // Someone against whose wish the source does not say, and votes nobody knows.
  const bare = read(VOTE, (body) => { for (const one of meeting(body, '2025-11-17').names) one.wanted = null; Object.assign(meeting(body, '2026-11-12'), { votes: null, votesMissing: 'not_known', names: [], namesMissing: 'not_known' }) })
  assert.deepEqual(on(bare.rows, '2025-11-17').votes!.against, [{ who: 'Ana Qa, Bento Qa and Carla Qa', wanted: null }])
  assert.deepEqual(on(bare.rows, '2026-11-12').votes, { tally: 'Votes not known', against: [], wait: null })
})

test('a bank that never tells its votes says so once, and on no row', () => {
  const events = read(COUNCIL), notes = notesOf(events, pastOf(events), { own: true })
  assert.ok(events.rows.every(({ votes }) => votes === undefined))
  assert.equal(notes.filter((note) => note === 'Qa Council Bank does not publish its votes.').length, 1)
  assert.doesNotMatch(notesOf(read(VOTE), pastOf(read(VOTE)), { own: true }).join(' '), /does not publish/)
  assert.doesNotMatch(notesOf(country(COUNCIL), pastOf(country(COUNCIL))).join(' '), /votes/)
})

test('what a meeting did is said to be a calculation, from the rate that is named', () => {
  const events = read(COUNCIL), past = pastOf(events), notes = notesOf(events, past, { own: true })
  assert.deepEqual(notes.slice(0, 2), ['At a meeting, the rate shown is the Qa Union deposit rate, where no other is named.', 'What each meeting did to the rate is our calculation.'])
  assert.equal(notesOf(events, past.slice(0, 5), { own: true })[0], 'At a meeting, the rate shown is the Qa Union deposit rate.')
  // Where every row names its own, there is nothing left to name.
  assert.equal(notesOf(events, [on(events.rows, '2023-09-14')], { own: true })[0], 'What each meeting did to the rate is our calculation.')
  assert.ok(notesOf(read(VOTE), pastOf(read(VOTE))).includes('At a meeting, the rate shown is the Qa Reserve policy rate.'))
  // Nothing to say of days that have done nothing yet.
  assert.deepEqual(notesOf(events, comingOf(events), { own: true }), [])
  assert.deepEqual(notesOf(country(COUNCIL), comingOf(country(COUNCIL)), { own: true }), [])
})

test('a meeting of which it is not known what it did is never called unchanged', () => {
  const words = (outcomeMissing: string, more = {}) => { const { rows } = read(VOTE, (body) => { Object.assign(meeting(body, '2026-11-12'), { outcome: null, outcomeMissing, ...more }) }); return on(rows, '2026-11-12') }
  for (const [reason, said] of [['not_reached', 'Not known yet'], ['not_proven', 'Not certain'], ['no_rate', 'No rate'], ['not_held', 'Not out yet'], ['not_the_main_rate', 'Not known'], ['a_new_reason', 'Not known']]) {
    const { name, figure } = words(reason)
    assert.deepEqual([name, (figure as { missing: string }).missing], ['Meeting', said], reason)
  }
  // An outcome with a word of its own that the site does not have is no outcome.
  const odd = on(read(VOTE, (body) => { meeting(body, '2026-11-12').outcome.did = 'paused' }).rows, '2026-11-12')
  assert.deepEqual([odd.name, (odd.figure as { missing: string }).missing], ['Meeting', 'Not known'])
  for (const id of [VOTE, COUNCIL]) for (const row of [...read(id).rows, ...country(id).rows]) if (/unchanged/i.test(`${row.name} ${row.note}`)) assert.equal(sent(id).events.find((one: Json) => one.meeting && one.date === row.date).meeting.outcome.did, 'unchanged')
})

test('a meeting with two rates says what it did to each, the main one of that day first and by its name', () => {
  const { rows } = read(COUNCIL), both = on(rows, '2023-09-14')
  assert.deepEqual([both.name, both.note, both.figure, both.also], ['Raised', 'Qa Union main rate, in force Sep 20, 2023', { text: '4.50%', small: 'from\u00a00.50%' }, ['Qa Union deposit rate raised to 4.00% from 0.00%']])
  // Each its own way: no one word for both.
  const mixed = on(rows, '2003-05-31')
  assert.deepEqual([mixed.name, mixed.note, mixed.figure, mixed.also], ['Raised and cut', 'Qa Union main rate raised, in force Jun 6, 2003', { text: '3.50%', small: 'from\u00a03.25%' }, ['Qa Union deposit rate cut to 1.00% from 2.25%']])
  const abroad = on(country(COUNCIL).rows, '2003-05-31')
  assert.deepEqual([abroad.name, abroad.note, abroad.also], ['Qa Council Bank meeting', 'Qa Union main rate raised, in force Jun 6, 2003', mixed.also])
  assert.equal(on(country(COUNCIL).rows, '2023-09-14').note, 'Raised, Qa Union main rate, in force Sep 20, 2023')
  // One moved and the other stayed: the one that moved is said, and nothing of the other.
  const main = on(rows, '2009-05-28'), deposit = on(rows, '2019-09-12')
  assert.deepEqual([main.name, main.note, main.also, deposit.name, deposit.note, deposit.also], ['Cut', 'Qa Union main rate, in force Jun 3, 2009', undefined, 'Cut', 'In force Sep 18, 2019', undefined])
  // One left alone is the main one of that day.
  const quiet = rows.find(({ date, name }) => date > '2023-10-01' && name === 'Unchanged')!
  assert.deepEqual([quiet.note, quiet.figure], ['Qa Union main rate', { text: '4.50%', small: null }])
  // The day of the second, where it is another.
  const later = on(read(COUNCIL, (body) => { meeting(body, '2023-09-14').outcome.rates[1].inForce = '2023-09-21' }).rows, '2023-09-14')
  assert.deepEqual(later.also, ['Qa Union deposit rate raised to 4.00% from 0.00%, in force Sep 21, 2023'])
})

test('only the change of the rate that is followed is one with its meeting', () => {
  const { rows } = read(COUNCIL), changes = rows.filter(({ kind }) => kind === 'rate_change')
  // The one whose meeting nobody can be sure of stays a row of its own.
  assert.deepEqual(changes.map(({ date }) => date), ['2001-09-18'])
  // Without any change to tell by, it is the main one of the newest meeting.
  const none = read(COUNCIL, (body) => { body.events = body.events.filter(({ kind }: Json) => kind !== 'rate_change') })
  assert.deepEqual([none.rate, on(none.rows, '2025-06-05').note, on(none.rows, '2009-05-28').note], ['Qa Union deposit rate', 'In force Jun 11, 2025', 'Qa Union main rate, in force Jun 3, 2009'])
  // A change of the other rate on the day of a change that no meeting is said to have made explains nothing.
  const other = read(COUNCIL, (body) => { meeting(body, '2025-06-05').outcome.rates[0].rate = 'Qa Union main rate' })
  assert.equal(on(other.rows, '2025-06-11').kind, 'rate_change')
})

test('a day that can still move, one called off and one out of the calendar each say so', (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.parse('2026-12-27T12:00:00Z') }) // whether one called off is still ahead is told by today
  const { rows } = read(VOTE)
  assert.deepEqual([on(rows, '2027-01-27').note, on(rows, '2027-03-17').note, on(rows, '2027-04-28').note], [null, null, 'Called off'])
  assert.deepEqual([line(on(rows, '2027-01-27')), line(on(rows, '2027-03-17')), line(on(rows, '2027-04-28'))], ['Jan 27, 2027 · 14:00, New York time', 'Mar 17, 2027 · hour not known · the day may still move', 'Apr 28, 2027'])
  assert.equal(rows.filter(({ note }) => /unscheduled/i.test(note ?? '')).length, 1)
  assert.equal(on(rows, '2027-04-28').coming, true)
  // One of the past that was called off is no meeting that is due.
  const off = on(read(VOTE, (body) => { body.events.find((one: Json) => one.meeting && one.date === '2026-11-12').when.state = null; Object.assign(meeting(body, '2026-11-12'), { state: 'cancelled', votes: null, votesMissing: 'not_held', names: [], namesMissing: 'not_held', outcome: null, outcomeMissing: 'not_held' }) }).rows, '2026-11-12')
  assert.deepEqual([off.coming, off.name, off.note, off.figure, off.votes, line(off)], [false, 'Meeting', 'Called off', null, undefined, 'Nov 12, 2026'])
})

test('a meeting that only left the calendar is not said to be called off, and what happened to its day is said once', () => {
  const plan = (off: string) => ({ off, offOn: '2026-12-20', offIs: 'scheduled' })
  const gone = (state: string) => on(read(VOTE, (body) => { const row = body.events.find((one: Json) => one.date === '2027-01-27'); Object.assign(row, { plan: plan(state === 'cancelled' ? 'called_off' : 'taken_out') }); Object.assign(row.when, { state: null, dayIs: null }); row.meeting.state = state }).rows, '2027-01-27')
  assert.deepEqual(['cancelled', 'withdrawn'].map((state) => { const { note, figure, none, coming, when } = gone(state); return [note, figure, none, coming, whenWords(when, 'meeting').change] }), [
    [null, null, 'No decision', true, 'Called off. It was planned for Jan 27, 2027. We saw it on Dec 20, 2026'],
    [null, null, 'No decision', true, 'Taken out of the calendar. It was planned for Jan 27, 2027. We saw it on Dec 20, 2026'],
  ])
})

test('days that can all still move are said once under the list, and one among sure ones on its row', () => {
  const more = (state: string) => (body: Json) => { const last = body.events.at(-1); for (const date of ['2027-06-16', '2027-07-28']) body.events.push({ ...structuredClone(last), date, when: { ...last.when, day: date, state: 'to_come', dayIs: date === '2027-07-28' ? state : 'tentative' }, meeting: { ...last.meeting, state: date === '2027-07-28' ? state : 'tentative' } }) }
  const loose = read(VOTE, more('tentative')), abroad = country(VOTE, more('tentative')), mixed = read(VOTE, more('scheduled'))
  assert.deepEqual(['2027-03-17', '2027-06-16', '2027-07-28'].map((date) => line(on(loose.rows, date))), ['Mar 17, 2027 · hour not known', 'Jun 16, 2027 · hour not known', 'Jul 28, 2027 · hour not known'])
  assert.deepEqual(notesOf(loose, comingOf(loose), { own: true }), ['The days after Jan 27, 2027 may still move.'])
  assert.deepEqual(notesOf(abroad, comingOf(abroad), { own: true }), ['Qa Vote Bank meetings after Jan 27, 2027 may still move.'])
  // None of them is shown, and nothing is said.
  assert.doesNotMatch(notesOf(loose, pastOf(loose), { own: true }).join(' '), /may still move/)
  assert.deepEqual(['2027-03-17', '2027-06-16'].map((date) => line(on(mixed.rows, date))), ['Mar 17, 2027 · hour not known · the day may still move', 'Jun 16, 2027 · hour not known · the day may still move'])
  assert.deepEqual(notesOf(mixed, comingOf(mixed), { own: true }), [])
})

test('a bank has its article inside a sentence, where its name takes one', () => {
  const none = ['Bangko Sentral ng Pilipinas', 'Bank Al-Maghrib', 'Bank Indonesia', 'Bank Negara Malaysia', 'Danmarks Nationalbank', 'Magyar Nemzeti Bank', 'Norges Bank', 'Sveriges Riksbank']
  const the = ['Bank of Japan', 'Central Bank of Türkiye', 'Central Reserve Bank of Peru', 'Czech National Bank', 'European Central Bank', 'Federal Reserve', 'Hong Kong Monetary Authority', 'National Bank of Poland', 'People\'s Bank of China', 'Reserve Bank of India', 'Saudi Central Bank', 'South African Reserve Bank', 'Swiss National Bank']
  assert.deepEqual([...none, ...the].map(bankCalled), [...none, ...the.map((name) => `the ${name}`)])
  const said = (name: string) => { const events = read(COUNCIL, (body) => { for (const one of [...body.events, ...body.of]) if (one.instrument) one.instrument.name = name }); return notesOf(events, pastOf(events), { own: true }).join(' ') }
  assert.match(said('European Central Bank'), /calculation\. The European Central Bank does not publish its votes\./)
  assert.match(said('Norges Bank'), /calculation\. Norges Bank does not publish its votes\./)
  const gone = read(VOTE, (body) => { for (const one of body.of) if (one.instrument) Object.assign(one, { instrument: { ...one.instrument, name: 'Federal Reserve' }, missing: 'no_calendar_then' }) })
  assert.match(notesOf(gone, []).join(' '), /What was due for the Federal Reserve is not known/)
})

test('a meeting whose day has passed is never said to be coming, though nobody has said that it was held', () => {
  // The next one was to be on Dec 23, and the page is read on Dec 25.
  const late = (state: string) => (body: Json) => { body.knownOn = '2026-12-25'; for (const one of body.events) if (one.date === '2027-01-27') { one.date = '2026-12-23'; one.meeting.state = state; Object.assign(one.when, { day: '2026-12-23', at: '2026-12-23T19:00:00Z', state: 'due', dayIs: null }) } }
  for (const state of ['scheduled', 'tentative']) for (const [events, said] of [[read(VOTE, late(state)), 'Expected Dec 23, 2026 · we have no figure yet'], [country(VOTE, late(state)), 'Expected Dec 23, 2026 · we have no figure yet']] as const) {
    const row = on(events.rows, '2026-12-23')
    assert.deepEqual([row.coming, row.note, line(row), row.figure], [false, null, said, { missing: 'Not out yet' }], state)
    assert.ok(!comingOf(events).includes(row) && pastOf(events)[0] === row)
  }
  assert.equal(nextMeeting(read(VOTE, late('scheduled')))!.date, '2027-03-17')
  // One that passed is not among the days that can still move.
  assert.match(line(on(read(VOTE, late('tentative')).rows, '2027-03-17')), /the day may still move$/)
})

test('a day before the first meeting that is kept lacks the meetings alone, beside the changes of the rate', () => {
  const gone = (kinds: string[]) => { const events = read(VOTE, (body) => { for (const one of body.of) if (kinds.includes(one.kind)) one.missing = 'not_known_then' }); return notesOf(events, events.rows.filter(({ kind }) => kind === 'rate_change'), { own: true }).join(' ') }
  assert.match(gone(['meeting']), /No meeting of Qa Vote Bank is kept from that day\./)
  assert.doesNotMatch(gone(['meeting']), /Nothing of/)
  assert.match(gone(['meeting', 'rate_change']), /Nothing of Qa Vote Bank is kept from that day\./)
  assert.doesNotMatch(gone(['meeting', 'rate_change']), /No meeting of/)
})

test('the next meeting is the first that is due and was not called off', () => {
  assert.equal(nextMeeting(read(VOTE, undefined, 'kind=meeting&from=2026-12-25'))!.date, '2027-01-27')
  assert.equal(nextMeeting(read(VOTE, (body) => { meeting(body, '2027-01-27').state = 'cancelled' }))!.date, '2027-03-17')
  assert.equal(nextMeeting(read(VOTE, (body) => { meeting(body, '2027-01-27').state = 'a_new_state' }))!.date, '2027-03-17')
  assert.equal(nextMeeting(read(VOTE, (body) => { body.events = body.events.filter((one: Json) => one.date < '2027-01-01') })), null)
  // Read on a past day, a meeting of that day that has been held is not to come.
  assert.equal(nextMeeting(read(VOTE, (body) => { body.knownOn = '2026-12-09' }))!.date, '2027-01-27')
})

test('whether a bank has meetings is what the answer says, for a bank or for a list of names', () => {
  assert.deepEqual([haveMeetings(read(VOTE)), haveMeetings(read(COUNCIL, undefined, 'kind=meeting&from=2026-12-25')), haveMeetings(read('central-bank:qa-union')), haveMeetings(null)], [true, true, false, false])
  const untied = (missing: string) => read('central-bank:qa-union', (body) => { body.of.push({ kind: 'meeting', instrument: null, dates: 'decided', leavesOut: [], datesFrom: null, knownFrom: null, missing }) })
  assert.deepEqual(['nothing_tied', 'not_collected', 'not_known_then'].map((missing) => haveMeetings(untied(missing))), [false, false, false])
  assert.equal(haveMeetings(read(VOTE, (body) => { body.of[2].missing = 'no_calendar_then'; body.events = body.events.filter((one: Json) => one.date < '2027-01-01') })), true)
  // Without them the page says what it says today.
  assert.deepEqual(notesOf(untied('nothing_tied'), pastOf(untied('nothing_tied')), { own: true }), notesOf(read('central-bank:qa-union'), pastOf(read('central-bank:qa-union')), { own: true }))
})

test('the drawing has each meeting that was held on its day, with the level of the rate then and its votes', () => {
  const { points, line, rate, votes } = decisionsOf(read(VOTE))!
  assert.ok(points.every(({ date }) => date < '2027-01-01') && points.length === read(VOTE).meetings.filter(({ state }) => state === 'held').length)
  const { rates, ...newest } = points.at(-1)!
  assert.deepEqual(newest, { key: '2026-12-09', date: '2026-12-09', said: 'Raised', way: 'raised', level: 4.125, votes: { for: 9, against: 0, absent: null } })
  assert.deepEqual(rates.map(({ before, after }) => [before, after]), [[3.875, 4.125]])
  const still = points.find(({ date }) => date === '2026-11-12')!
  assert.deepEqual([still.said, still.way, still.level, rate], ['Unchanged', null, 3.875, 'Qa Reserve policy rate'])
  assert.equal(votes, true)
  // The line starts with the first meeting, on the level of that day, and steps on the day a change came into force.
  assert.deepEqual([line[0], line.at(-1)], [{ date: '2021-01-27', value: 0.125 }, { date: '2026-12-10', value: 4.125 }])
  assert.ok(line.some(({ date, value }) => date === '2022-03-17' && value === 0.375))
})

test('the line of the last years opens on its first day, at a level set long before', () => {
  const { line } = decisionsOf(read(COUNCIL))!
  assert.deepEqual(lineSince(line, '2017-02-01').slice(0, 2), [{ date: '2017-02-01', value: -0.1 }, { date: '2019-09-18', value: -0.5 }])
  assert.deepEqual(lineSince(line, line[0].date), line)
  assert.deepEqual(lineSince([], '2017-02-01'), [])
})

test('the drawing marks what moved its own line, and what was done to another rate is in the words', () => {
  const { points, rate, votes } = decisionsOf(read(COUNCIL))!, at = (date: string) => points.find((point) => point.date === date)!
  assert.deepEqual([votes, rate], [false, 'Qa Union deposit rate'])
  assert.deepEqual([at('2009-05-28').said, at('2009-05-28').way, at('2009-05-28').level, at('2009-05-28').rates[0].rate], ['Cut', null, 1, 'Qa Union main rate'])
  assert.deepEqual([at('2003-05-31').said, at('2003-05-31').way, at('2003-05-31').level], ['Raised and cut', 'cut', 1])
  const unsure = points.find(({ said }) => said === 'Not certain')!
  assert.deepEqual([unsure.way, unsure.rates], [null, []])
  assert.equal(decisionsOf(read(VOTE, (body) => { body.events = body.events.filter((one: Json) => !one.meeting || one.date > '2027-01-01') })), null)
})

test('a month in which a change came into force has the meeting that decided it', () => {
  const events = country(COUNCIL), told = (key: string) => noneIn(events, { key, label: key })
  assert.deepEqual(on(events.rows, '2025-06-05').decided!.inForce, ['2025-06-11'])
  assert.equal(told('1999-02'), 'No rate change in 1999-02. Meetings start on Mar 4, 1999.')
  assert.equal(told('2026-09'), 'No rate change and no meeting in 2026-09.')
})

test('a change that no meeting explains is said to be dated otherwise', () => {
  const events = read(VOTE), notes = (rows: readonly EventRow[]) => notesOf(events, rows, { own: true }).join(' ')
  assert.match(notes(pastOf(events)), /A change without a meeting is dated when it came into force\./)
  assert.doesNotMatch(notes(pastOf(events)), /decisions to hold are left out/)
  assert.doesNotMatch(notes(pastOf(events).slice(0, 8)), /came into force/)
  assert.match(notesOf({ ...events, of: events.of.map((one) => ({ ...one, missing: 'no_calendar_then' as const })) }, []).join(' '), /What was due for Qa Vote Bank is not known for that day\./)
})

test('a meeting that contradicts itself is refused', () => {
  const breaks: ((one: Json) => void)[] = [
    (one) => { one.outcomeMissing = 'not_reached' },
    (one) => { one.outcome = null },
    (one) => { one.outcome.rates[0].after = one.outcome.rates[0].before - 1 },
    (one) => { one.outcome.rates = [] },
    (one) => { one.outcome.rates[0].inForce = null },
    (one) => { one.outcome.did = 'mixed' },
    (one) => { one.outcome.did = 'unchanged' },
    (one) => { one.outcome.rates.push({ ...one.outcome.rates[0], before: 5, after: 4 }) },
    (one) => { one.votes = null },
    (one) => { one.votesMissing = 'not_known' },
    (one) => { one.unscheduled = 'no' },
    (one) => { one.votes.for = '9' },
  ]
  for (const change of breaks) assert.throws(() => read(VOTE, (body) => change(meeting(body, '2026-12-09'))), AnswerError, String(change))
  // A side without words here is no vote against, and the count stands.
  const side = on(read(VOTE, (body) => { for (const one of meeting(body, '2025-11-17').names) if (one.name === 'Carla Qa') one.side = 'a_new_side' }).rows, '2025-11-17')
  assert.deepEqual([side.votes!.tally, side.votes!.against.length], ['9 for, 3 against', 1])
})

test('the next meeting is asked for by itself, from today, and a backend that refuses the question has none', async () => {
  const asked: string[] = [], real = globalThis.fetch, keep = ['BACKEND_BASE_URL', 'CLERK_SECRET_KEY', 'NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY'].map((name) => [name, process.env[name]] as const)
  for (const [name] of keep) delete process.env[name]
  process.env.BACKEND_BASE_URL = 'https://backend.example.test'
  const answering = (status: number, body: unknown) => { globalThis.fetch = (async (input: unknown) => { asked.push(String(input instanceof Request ? input.url : input)); return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } }) }) as typeof fetch }
  try {
    answering(422, { detail: 'Input should be release or rate_change' })
    assert.deepEqual(await instrumentEvents('central-bank:qa-union', null, 'meetings'), { state: 'ready', data: null })
    const query = new URL(asked[0]).searchParams
    assert.deepEqual([query.get('kind'), query.get('from'), query.has('to'), query.has('known_on')], ['meeting', new Date().toISOString().slice(0, 10), false, false])
    assert.equal((await instrumentEvents('central-bank:qa-union', null, 'all')).state, 'failed', 'any other question that is refused is a failure')
    answering(200, sent(VOTE, 'kind=meeting&from=2026-12-25'))
    const came = await instrumentEvents(VOTE, null, 'meetings')
    assert.equal(came.state === 'ready' && nextMeeting(came.data!)!.date, '2027-01-27')
    // What is due on the page of an index is of every kind.
    answering(200, sent('index:qa-prices'))
    await instrumentEvents('index:qa-prices', null, 'due')
    assert.deepEqual([new URL(asked.at(-1)!).searchParams.has('kind'), new URL(asked.at(-1)!).searchParams.has('to')], [false, true])
  } finally {
    globalThis.fetch = real
    for (const [name, value] of keep) { if (value === undefined) delete process.env[name]; else process.env[name] = value }
  }
})

test('a history longer than one answer holds is asked for in parts, and no day is lost or twice', async () => {
  const asked: URLSearchParams[] = [], real = globalThis.fetch, base = process.env.BACKEND_BASE_URL, whole = sent(COUNCIL)
  process.env.BACKEND_BASE_URL = 'https://backend.example.test'
  let failing = false, MOST = 100
  globalThis.fetch = (async (input: unknown) => {
    const query = new URL(String(input instanceof Request ? input.url : input)).searchParams, to = query.get('to'); asked.push(query)
    if (to && failing) return new Response('{}', { status: 500 })
    const found = whole.events.filter(({ date }: Json) => !to || date <= to), events = found.slice(-MOST)
    return new Response(JSON.stringify({ ...whole, events, more: found.length > events.length }), { status: 200, headers: { 'content-type': 'application/json' } })
  }) as typeof fetch
  try {
    const came = await instrumentEvents(COUNCIL, null)
    assert.ok(came.state === 'ready' && came.data)
    assert.deepEqual([came.data.rows, came.data.more, came.data.sources], [read(COUNCIL).rows, false, read(COUNCIL).sources])
    assert.ok(asked.length > 2 && asked.slice(1).every((query) => query.has('to')))
    failing = true
    const part = await instrumentEvents(COUNCIL, null)
    assert.ok(part.state === 'ready' && part.data!.more && part.data!.rows.length <= MOST)
    assert.match(notesOf(part.data!, pastOf(part.data!), { own: true }).join(' '), /Older ones are left out\./)
    // It is not asked for without end: five answers, and what they lack is said.
    failing = false; MOST = 10; asked.length = 0
    const long = await instrumentEvents(COUNCIL, null)
    assert.ok(long.state === 'ready' && long.data!.more && long.data!.rows.length > MOST)
    assert.equal(asked.length, 5)
  } finally { globalThis.fetch = real; if (base === undefined) delete process.env.BACKEND_BASE_URL; else process.env.BACKEND_BASE_URL = base }
})
