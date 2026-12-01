import assert from 'node:assert/strict'
import test from 'node:test'
import { formatDay, formatMoment } from '../components/dashboard/dates'

const now = new Date('2026-12-01T10:00:00Z')

test('a calendar day reads as its UTC day, with the year only outside the current one', () => {
  assert.equal(formatDay('2026-11-27', now), 'Nov 27')
  assert.equal(formatDay('2025-11-27', now), 'Nov 27, 2025')
  assert.equal(formatDay('not a date', now), null)
})

test('a moment is the same day with its UTC time and zone', () => {
  assert.equal(formatMoment('2026-11-28T14:12:00Z', now), 'Nov 28, 14:12 UTC')
  assert.equal(formatMoment('2026-11-28T23:30:00-02:00', now), 'Nov 29, 01:30 UTC')
  assert.equal(formatMoment('2025-11-28T14:12:00Z', now), 'Nov 28, 2025, 14:12 UTC')
  assert.equal(formatMoment('', now), null)
})
