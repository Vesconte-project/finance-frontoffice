import assert from 'node:assert/strict'
import { test } from 'node:test'
import { dailyYearIsWholeHistory, calendarDay, endedEvents, figuresDay, historyThrough, lifecycleView, listingMark, listingWords, pauseEvents, rangesForHistory, shortHistoryStart } from '../lib/listing-lifecycle'
const suspended = { lifecycle_state: 'suspended', suspension_reason: 'invalid_source_data', suspended_at: '2026-09-23T12:00:00Z', review_by: '2026-11-12T12:00:00Z', lifecycle_revision: 'synthetic' }
test('a suspension carries its UTC days and a dated historical boundary, never the source reason', () => {
  const view = lifecycleView(suspended)
  assert.deepEqual(view, { state: 'suspended', since: '2026-09-23', reviewBy: '2026-11-12' })
  assert.equal(JSON.stringify(view).includes('invalid_source_data'), false)
  assert.deepEqual(historyThrough([{ date: '2026-09-22' }, { date: '2026-09-23' }, { date: '2026-09-24' }], suspended.suspended_at), [{ date: '2026-09-22' }, { date: '2026-09-23' }])
})
test('unknown states, missing state and invalid suspended metadata fail closed', () => {
  for (const value of [undefined, {}, { lifecycle_state: 'unknown' }, { ...suspended, suspension_reason: 'private free text' }, { ...suspended, suspension_reason: null }, { ...suspended, suspended_at: 'bad' }, { ...suspended, lifecycle_revision: '' }]) assert.equal(lifecycleView(value).state, 'unavailable')
  assert.equal(lifecycleView({ lifecycle_state: 'active' }).state, 'available')
  // An unreadable review date is left out rather than shown wrong.
  assert.deepEqual(lifecycleView({ ...suspended, review_by: 'soon' }), { state: 'suspended', since: '2026-09-23', reviewBy: null })
})
test('the pause reads in date order, with days still ahead marked', () => {
  const keys = (events: ReturnType<typeof pauseEvents>) => events.map((event) => `${event.key}${event.ahead ? '+' : ''}`)
  // Review ahead: last session, paused, today, review (dashed).
  assert.deepEqual(keys(pauseEvents({ lastSession: '2026-11-09', since: '2026-11-11', reviewBy: '2026-12-11', today: '2026-12-01' })), ['last-session', 'paused', 'today', 'review+'])
  // Review passed while still paused: today comes last.
  assert.deepEqual(keys(pauseEvents({ lastSession: '2026-09-23', since: '2026-09-23', reviewBy: '2026-11-12', today: '2026-12-01' })), ['last-session', 'paused', 'review', 'today'])
  // History did not load: the last session keeps its place before the pause, with no day.
  const unknown = pauseEvents({ lastSession: null, since: '2026-11-11', reviewBy: null, today: '2026-12-01' })
  assert.deepEqual(keys(unknown), ['last-session', 'paused', 'today'])
  assert.equal(unknown[0]!.day, null)
})
test('figures speak for today, and those of a stopped listing for the day it stopped', () => {
  const day = (value: unknown, lastSession: string | null) => figuresDay(lifecycleView(value as Parameters<typeof lifecycleView>[0]), lastSession, '2026-12-27')
  assert.equal(day({ lifecycle_state: 'active' }, '2026-09-22'), '2026-12-27')
  assert.equal(day(suspended, '2026-09-22'), '2026-09-23')
  assert.equal(day({ lifecycle_state: 'inactive' }, '2026-07-31'), '2026-07-31')
  assert.equal(day({ lifecycle_state: 'inactive' }, null), '2026-12-27')
  assert.equal(day({ lifecycle_state: 'unknown' }, '2026-07-31'), '2026-12-27')
})
test('a listing that is not tracked any more is history only, dated by its sessions', () => {
  for (const state of ['inactive', 'removed', 'rejected']) assert.deepEqual(lifecycleView({ lifecycle_state: state }), { state: 'ended' })
  // Still refreshed or never registered: the page stays current.
  for (const state of ['active', 'pending_validation', 'legacy_unregistered']) assert.equal(lifecycleView({ lifecycle_state: state }).state, 'available')
  assert.deepEqual(endedEvents({ firstSession: '2016-08-02', lastSession: '2026-07-31', today: '2026-12-01' }).map((event) => event.key), ['first-session', 'last-session', 'today'])
  assert.deepEqual(listingMark({ state: 'ended' }, '2026-07-31'), { kind: 'ended', lastSession: '2026-07-31' })
  assert.deepEqual(listingMark({ state: 'suspended', since: '2026-11-11', reviewBy: null }, null), { kind: 'paused', since: '2026-11-11' })
  assert.equal(listingMark({ state: 'available' }, '2026-07-31'), null)
  assert.equal(calendarDay('2026-07-31T22:00:00Z'), '2026-07-31')
  assert.equal(calendarDay('soon'), null)
})
test('the mark says the same wherever a price would stand', (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.UTC(2026, 11, 1) }) // a day of the year it runs in is said without its year
  assert.deepEqual(listingWords({ kind: 'paused', since: '2026-09-23' }), { state: 'Paused since Sep 23', lastSession: null, full: 'Current figures paused since Sep 23, 2026' })
  assert.deepEqual(listingWords({ kind: 'ended', lastSession: '2026-07-31' }), { state: 'Not tracked', lastSession: 'Last session Jul 31', full: 'Last session Jul 31, 2026' })
  assert.equal(listingWords({ kind: 'paused', since: '2025-09-23' }).state, 'Paused since Sep 23, 2025')
  assert.deepEqual(listingWords({ kind: 'ended', lastSession: null }), { state: 'Not tracked', lastSession: null, full: null })
})
test('a short history offers only the ranges it fills, and ALL always', () => {
  const ranges = ['1D', '5D', '1M', '3M', 'YTD', '1Y', '5Y', '10Y', 'ALL'] as const
  // About four months: the calendar ranges from YTD up would all draw the same line as ALL.
  assert.deepEqual(rangesForHistory(ranges, { first: '2026-08-03', last: '2026-11-30', sessions: 86 }), ['1D', '5D', '1M', '3M', 'ALL'])
  assert.equal(shortHistoryStart('2026-08-03', '2026-11-30'), '2026-08-03')
  // A long history, read from its last year only (first session a few days inside it), keeps every range.
  assert.deepEqual(rangesForHistory(ranges, { first: '2025-12-03', last: '2026-11-30', sessions: 250 }), [...ranges])
  assert.equal(shortHistoryStart('2025-12-03', '2026-11-30'), null)
  // Three sessions: 1D still differs from ALL, 5D does not.
  assert.deepEqual(rangesForHistory(ranges, { first: '2026-11-26', last: '2026-11-30', sessions: 3 }), ['1D', 'ALL'])
  // Nothing loaded yet: every range, as before.
  assert.deepEqual(rangesForHistory(ranges, { first: null, last: null, sessions: 0 }), [...ranges])
})

test('a resumed listing is not new: the complete history must start inside the daily year too', () => {
  const daily = { first: '2026-08-20', last: '2026-12-01' }
  // Short daily year, complete history not loaded yet or starting with it (a weekly bar a few days earlier): new.
  assert.equal(dailyYearIsWholeHistory(daily, null), true)
  assert.equal(dailyYearIsWholeHistory(daily, '2026-08-20'), true)
  assert.equal(dailyYearIsWholeHistory(daily, '2026-08-17'), true)
  // The complete history starts years earlier: reinstated after a long pause, not newly listed.
  assert.equal(dailyYearIsWholeHistory(daily, '2016-08-02'), false)
  // A daily year that is already a year long is never the whole of a short history.
  assert.equal(dailyYearIsWholeHistory({ first: '2025-12-02', last: '2026-12-01' }, null), false)
  assert.equal(dailyYearIsWholeHistory({ first: null, last: null }, null), false)
})
