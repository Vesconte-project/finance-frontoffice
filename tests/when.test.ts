import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import test from 'node:test'
import { dueWords, hasUsualHour, isToCome, KIND_NAME, onDay, readDueBy, readWhen, timeLeft, whenWords, type Plan, type Session, type When } from '../lib/when'
import { readRepoFile } from './copy-scan'

/* When an event happens: one answer, in the same words for every kind and on every page. */

type Example = { id: string; event: { kind: keyof typeof KIND_NAME }; now: string; when: When; says: { moment: string; left: string | null } }
const FILE = join(process.cwd(), 'tests/contracts/when_examples.json')
const { examples } = JSON.parse(readFileSync(FILE, 'utf8')) as { examples: Example[] }
const EXACT: When = onDay('2026-11-17', { hour: '16:05', hourIs: 'exact', timezone: 'America/New_York', at: '2026-11-17T21:05:00Z', state: 'to_come', dayIs: 'expected', knownOn: '2026-11-10' })
const say = (more: Partial<When> = {}, kind = 'results') => whenWords({ ...EXACT, ...more }, kind)

test('the examples are the same file as in every other repository', () => {
  assert.equal(createHash('sha256').update(readFileSync(FILE)).digest('hex'), 'c4cf478c94f8105f4fb7b338a63af910784fad796e2899789ef45dcf51c68171')
  assert.equal(examples.length, 51)
})

for (const { id, event, now, when, says } of examples) test(`example ${id}`, () => {
  const read = readWhen(when)
  assert.ok(read)
  assert.equal(whenWords(read, event.kind).line, says.moment)
  assert.equal(timeLeft(read, Date.parse(now)), says.left)
})

type Moved = { id: string; event: { kind: string; day: string }; now: string; when: When; plan: Plan | null; dueBy: unknown; says: { moment: string | null; left: string | null; change: string | null; dueBy: string | null } }
const MOVED = join(process.cwd(), 'tests/contracts/moved_examples.json')
const moved = (JSON.parse(readFileSync(MOVED, 'utf8')) as { examples: Moved[] }).examples

test('the examples of a day that changed are the same file as in every other repository', () => {
  assert.equal(createHash('sha256').update(readFileSync(MOVED)).digest('hex'), 'fe883d39d252e76d288580379bffd563edfba79daf194cf71690581d27089339')
  assert.equal(moved.length, 83)
})

for (const { id, event, now, when, plan, dueBy, says } of moved) test(`example ${id}`, () => {
  const read = readWhen(when, { plan, dueBy }), words = whenWords(read!, event.kind), due = readDueBy(dueBy)
  assert.equal(words.change, says.change)
  // One that is off has no moment: its line is what happened to it.
  assert.equal(words.line, says.moment ?? says.change)
  assert.equal(timeLeft(read!, Date.parse(now)), says.left)
  assert.equal(due && dueWords(due), says.dueBy)
  assert.equal(words.lastDay, due?.day ? says.dueBy : null)
})

const SESSION: Session = { exchange: 'XNYS', partFrom: 'after_close', partTo: 'after_close', closedEarlyAt: null, before: '2026-11-17', first: '2026-11-18', last: '2026-11-18', move: { from: 50, to: 45, percent: -10 } }
const UNKNOWN = { hour: null, at: null, hourIs: 'not_known' as const }
const during = (session: Partial<Session>, more: Partial<When> = {}, kind = 'results', today = '2026-11-20') => whenWords(readWhen({ ...EXACT, state: 'out', dayIs: null, ...more }, { session: { ...SESSION, ...session } })!, kind, today)

test('the part of the session is the one that is served', () => {
  const part = (...given: Parameters<typeof during>) => during(...given).session
  assert.deepEqual([part({}), part({ partFrom: 'before_open', partTo: 'before_open' }), part({ partFrom: 'during', partTo: 'during' })], ['After the close', 'Before the open', 'During the session'])
  assert.equal(part({ closedEarlyAt: '2026-11-27T18:00:00Z' }), 'After the close: New York closed early, at 13:00')
  assert.equal(part({ partFrom: 'no_session', partTo: 'no_session' }), 'New York was closed that day')
  assert.equal(part({ partFrom: 'no_session', partTo: 'no_session' }, { state: 'to_come' }), 'New York is closed that day')
  assert.equal(part({}, { hourIs: 'usual' }), 'After the close, by its usual hour')
  const page = { hourIs: 'whole_hour' as const, until: '17:05' }
  assert.equal(part({ partFrom: 'during' }, page), 'During the session or after the close: we only know the hour')
  assert.equal(part({ partFrom: 'before_open', partTo: 'during' }, page), 'Before the open or during the session: we only know the hour')
  assert.equal(part({ partFrom: 'before_open' }, UNKNOWN), 'It could be before or after the close')
  assert.equal(part({ partFrom: 'before_close', partTo: 'before_close' }), 'Before the figure of that day was fixed')
  assert.equal(part({ exchange: null, partFrom: null, partTo: null, before: null, first: null, last: null, move: null }), 'We do not have the opening hours of this exchange')
  // What begins with its day has no hour to place.
  assert.equal(part({ partFrom: 'before_open', partTo: 'before_open' }, { hour: null, hourIs: 'starts_the_day' }, 'ex_dividend'), null)
  assert.equal(part({}, { state: null }), null)
})

test('the move is the served one, over two sessions when it can be either', () => {
  const move = (...given: Parameters<typeof during>) => during(...given).move
  assert.deepEqual(move({}), { percent: '−10.0%', down: true, span: 'close of Nov 17 to close of Nov 18' })
  assert.deepEqual(move({ before: '2026-11-16', first: '2026-11-17', move: { from: 100, to: 104.2, percent: 4.2 } }, UNKNOWN), { percent: '+4.2% over two sessions', down: false, span: 'close of Nov 16 to close of Nov 18, because the hour is not known' })
  assert.equal(move({ move: { from: 100, to: 98, percent: -1 } })!.span, 'close of Nov 17 to close of Nov 18, dividends and splits taken into account')
  assert.deepEqual([move({ move: { from: 100, to: 99.99, percent: -0.01 } })!.percent, move({ move: { from: 100, to: 99.99, percent: -0.01 } })!.down], ['0.0%', false])
  assert.equal(move({ move: null }, {}, 'results', '2026-11-17')!.span, 'The first session after it has not closed yet')
  assert.equal(move({ move: null }, {}, 'results', '2026-11-18')!.span, 'There is no price yet of the first session after it')
  assert.equal(move({ move: null })!.span, 'We have no price of that session')
  assert.deepEqual([move({}, { state: 'to_come' }), move({}, { state: 'due' }), move({ last: null })], [null, null, null])
})

test('of several days no part of a session is said, and never that the exchange is closed on all of them', () => {
  const shut = { partFrom: 'no_session' as const, partTo: 'no_session' as const }
  assert.equal(during(shut, { ...UNKNOWN, lastDay: '2026-11-22', state: 'to_come' }).session, null)
  assert.equal(during(shut, { ...UNKNOWN, state: 'to_come' }).session, 'New York is closed that day')
  assert.equal(during({ last: '2026-11-25' }, { ...UNKNOWN, lastDay: '2026-11-24' }).move!.percent, '\u221210.0% over the sessions of those days')
})

test('an event in a state that is new here has its day, and is never said to be off', () => {
  for (const state of ['postponed', undefined]) {
    const { line, sign, change, session } = whenWords(readWhen({ ...EXACT, state }, { session: SESSION })!, 'results')
    assert.deepEqual([line, sign, change, session], ['Nov 17, 2026', null, null, null])
  }
})

test('a list says that a day changed only of a day that was given', () => {
  const sign = (plan: Partial<Plan> | null, more: Partial<When> = {}) => whenWords(readWhen({ ...EXACT, ...more }, { plan })!, 'release').sign
  const given = { before: '2026-11-10', beforeIs: 'scheduled' as const, times: 1 }
  assert.deepEqual([sign(given), sign({ ...given, beforeIs: 'tentative' }), sign({ ...given, beforeIs: 'expected' }), sign(null)], ['New day', 'New day', null, null])
  assert.deepEqual([sign(given, { state: 'out' }), sign({ off: 'called_off' }, { state: null }), sign({ off: 'taken_out' }, { state: null }), sign(null, { state: null })], [null, 'Called off', 'Taken out', 'Called off'])
})

test('an answer of before the three blocks says nothing of them, and one that cannot be read takes nothing away', () => {
  for (const beside of [undefined, null, {}, { session: null, plan: null, dueBy: null }, { session: 'x', plan: [], dueBy: 3 }, { plan: { before: 'soon', times: 'two' }, dueBy: { what: 'form' }, session: { partFrom: 'at_night', exchange: 'XNYS' } }]) {
    const { change, sign, session, move, lastDay, line } = whenWords(readWhen({ ...EXACT, state: 'out', dayIs: null }, beside)!, 'results')
    assert.deepEqual({ change, sign, session, move, lastDay, line }, { change: null, sign: null, session: null, move: null, lastDay: null, line: 'Nov 17, 2026 · 16:05, New York time' })
  }
})

test('for who wants it: the exchange, how often the day changed and how the last day is counted', () => {
  const plan = { before: '2026-11-10', beforeIs: 'expected', times: 2 }, dueBy = { what: 'report', day: '2026-12-10', periodEnd: '2026-10-31', by: 'rule', place: 'US', count: 40, unit: 'days', state: 'to_come' }
  assert.equal(whenWords(readWhen(EXACT, { session: SESSION, plan, dueBy })!, 'results').technical, '21:05 UTC · XNYS · hour given by the source · read on Nov 10, 2026 · day changed 2 times · last day 40 days after Oct 31, 2026, by the rule of the United States')
  assert.match(whenWords(readWhen(EXACT, { dueBy: { what: 'report', by: 'rule', place: 'JP', why: 'country_not_read' } })!, 'results').technical!, / · We do not know the last day for this country$/)
})

test('a list sets the day apart, and the parts are the line', () => {
  for (const { event, when } of examples) {
    const { line, lead, day, rest, stamp } = whenWords(readWhen(when)!, event.kind)
    assert.equal([[lead, day].filter(Boolean).join(' '), rest].filter(Boolean).join(' · '), line)
    assert.equal(stamp, when.hour ? when.at ?? when.day : when.day)
  }
  // The start of a day with a clock is not its hour: in UTC it can be the day before.
  assert.equal(whenWords(onDay('2026-11-17', { hourIs: 'starts_the_day', at: '2026-11-16T15:00:00Z', timezone: 'Asia/Tokyo' }), 'split').stamp, '2026-11-17')
})

test('for who wants it: the moment in UTC, where the hour is from and the day of our reading', () => {
  assert.equal(say().technical, '21:05 UTC · hour given by the source · read on Nov 10, 2026')
  // The day in UTC is said where it is not the one of the event.
  assert.equal(say({ hour: '20:30', at: '2026-11-18T01:30:00Z' }).technical, 'Nov 18, 2026, 01:30 UTC · hour given by the source · read on Nov 10, 2026')
  assert.equal(say({ hourIs: 'usual', knownOn: null }, 'release').technical, '21:05 UTC · usual hour of the source')
  assert.equal(say({ hour: null, at: null, hourIs: 'not_known', timezone: null }).technical, 'the source gives no hour · read on Nov 10, 2026')
  assert.equal(say({ hourIs: 'whole_hour', until: '17:00' }).technical, '21:05 UTC · the source gives only the hour · read on Nov 10, 2026')
  // One that is written in UTC is not said twice.
  assert.equal(say({ hour: '21:05', timezone: 'UTC' }).technical, 'hour given by the source · read on Nov 10, 2026')
  assert.equal(whenWords(onDay('2026-11-17', { hourIs: 'starts_the_day', at: '2026-11-17T05:00:00Z' }), 'ex_dividend').technical, null)
  assert.equal(whenWords(onDay('2026-11-17'), 'results').technical, null)
})

test('one that was called off has its day and no moment', () => {
  const off = say({ state: null, dayIs: null }, 'meeting')
  assert.deepEqual([off.line, off.stamp, off.technical, timeLeft({ ...EXACT, state: null }, Date.parse('2026-11-17T20:00:00Z'))], ['Nov 17, 2026', '2026-11-17', 'read on Nov 10, 2026', null])
  // It is still among those to come until its day is over.
  const row = { ...EXACT, state: null }
  assert.deepEqual([isToCome(row, '2026-11-16'), isToCome(row, '2026-11-17'), isToCome(row, '2026-11-18')], [true, true, false])
  assert.deepEqual([isToCome(EXACT, '2099-01-01'), isToCome({ ...EXACT, state: 'due' }, '2026-01-01'), isToCome({ ...EXACT, state: 'out' }, '2026-01-01')], [true, false, false])
})

test('what is left is counted down to the minute, and is never less than nothing', () => {
  const left = (before: string) => timeLeft(EXACT, Date.parse(before))
  assert.deepEqual([left('2026-11-17T21:05:00Z'), left('2026-11-17T21:04:00Z'), left('2026-11-17T21:04:01Z'), left('2026-11-17T21:05:01Z')], ['in 0 minutes', 'in 1 minute', 'in 0 minutes', null])
  assert.deepEqual([left('2026-11-17T20:05:00Z'), left('2026-11-15T21:06:00Z'), left('2026-11-15T21:05:00Z')], ['in 1 hour', 'in 47 hours', 'in 2 days'])
  // Without a clock of the page's own there is nothing to count from.
  assert.equal(timeLeft(EXACT, NaN), null)
  assert.equal(timeLeft({ ...EXACT, state: 'due' }, 0), null)
})

test('a block that cannot be read is none, and a word that is new here only says less', () => {
  for (const wrong of [null, 'x', [], {}, { ...EXACT, day: '2026-11' }, { ...EXACT, hour: '4 pm' }, { ...EXACT, hour: null }, { ...EXACT, timezone: '-05:00' }, { ...EXACT, at: 'soon' }, { ...EXACT, hourIs: 'whole_hour' }, { ...EXACT, lastDay: 'later' }]) assert.equal(readWhen(wrong), null, JSON.stringify(wrong))
  assert.equal(whenWords(readWhen({ ...EXACT, hourIs: 'about', dayIs: 'rumoured' })!, 'results').line, 'Nov 17, 2026')
  assert.equal(whenWords(onDay('2026-11-17', { hourIs: 'starts_the_day' }), 'merger').line, 'Nov 17, 2026')
})

test('usual hours are told of the moments that show one', () => {
  const usual: When = { ...EXACT, hourIs: 'usual' }
  assert.deepEqual([hasUsualHour([{ when: EXACT }]), hasUsualHour([{ when: EXACT }, { when: usual }]), hasUsualHour([{ when: { ...usual, state: 'due' } }]), hasUsualHour([{ when: { ...usual, state: null } }])], [false, true, false, false])
})

test('no other file has these words, and none reads an hour of its own', () => {
  const files = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', 'app', 'components', 'lib', 'hooks'], { encoding: 'utf8' }).split('\n').filter((file) => /\.tsx?$/.test(file) && file !== 'lib/when.ts' && file !== 'lib/format-date.ts')
  assert.ok(files.length > 500)
  for (const file of files) {
    const text = readRepoFile(file)
    for (const words of ['hour not known', 'expected day', 'we have no figure yet', 'ex-dividend date: ', 'may still move ·', 'first day in force', 'first day after the split', 'exchange time', 'because the hour is not known', 'After the close', 'Taken out of the calendar', 'New day', 'We saw the change', 'size class']) assert.ok(!text.includes(words), `${file}: ${words}`)
    for (const reader of [/\btimeZonePlace\b/, /\bearningsTime\b/]) assert.ok(!reader.test(text), `${file}: ${reader}`)
  }
})
