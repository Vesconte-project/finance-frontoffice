import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import test from 'node:test'
import { hasUsualHour, isToCome, KIND_NAME, onDay, readWhen, timeLeft, whenOf, whenWords, type When } from '../lib/when'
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
  assert.equal(whenOf({ when: { day: 'x' }, time: null }, 'release', '2026-11-17', '2026-11-17'), null)
})

test('an answer from before the block says the day and the hour that it has, and nothing of an hour that it lacks', () => {
  const older = (row: object, kind = 'release', more: Partial<When> = {}) => whenOf(row, kind, '2026-11-17', '2026-11-17', more)
  assert.equal(whenWords(older({ time: '08:30', timezone: 'America/New_York' })!, 'release').line, 'Nov 17, 2026 · 08:30, New York time')
  assert.equal(older({ time: '08:30', timezone: 'America/New_York' })!.at, '2026-11-17T13:30:00.000Z')
  for (const row of [{}, { time: null, timezone: null }, { time: null, timezone: 'America/New_York' }, { when: null }]) assert.deepEqual([whenWords(older(row)!, 'release').line, whenWords(older(row)!, 'release').technical], ['Nov 17, 2026', null])
  assert.equal(whenWords(older({}, 'rate_change')!, 'rate_change').line, 'Nov 17, 2026 · first day in force')
  // On its day it is still to come: nothing there says that its hour has passed.
  assert.deepEqual([older({})!.state, whenOf({}, 'release', '2026-11-16', '2026-11-17')!.state, older({}, 'meeting', { state: null })!.state], ['to_come', 'out', null])
  for (const wrong of [{ time: '8.30', timezone: 'UTC' }, { time: '08:30', timezone: 'Nowhere/At all' }, { time: 830, timezone: 'UTC' }]) assert.equal(older(wrong), null)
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
    for (const words of ['hour not known', 'expected day', 'we have no figure yet', 'ex-dividend date: ', 'may still move ·', 'first day in force', 'first day after the split', 'exchange time']) assert.ok(!text.includes(words), `${file}: ${words}`)
    for (const reader of [/\binstantIn\b/, /\btimeZonePlace\b/, /\bearningsTime\b/]) assert.ok(!reader.test(text), `${file}: ${reader}`)
  }
})
