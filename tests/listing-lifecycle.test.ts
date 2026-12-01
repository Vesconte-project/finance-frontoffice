import assert from 'node:assert/strict'
import { test } from 'node:test'
import { lifecycleView, historyThrough, pauseEvents } from '../lib/listing-lifecycle'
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
