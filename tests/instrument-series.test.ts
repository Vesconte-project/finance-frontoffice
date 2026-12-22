import assert from 'node:assert/strict'
import { test } from 'node:test'
import { formatAxisValue, formatInstrumentChange, formatInstrumentValue } from '../lib/instruments/format'
import { runsOf, stopsOf, thin, timed, timeOf } from '../lib/instruments/series'

test('a gap breaks the line and stays a place to stop on', () => {
  const points = timed(['2025-08', '2025-09', '2025-11'].map((date, value) => ({ date, value })), 0)
  const gaps = [{ from: '2025-10', to: '2025-10', reason: 'Not published' }]
  assert.deepEqual(runsOf(points, gaps).map((run) => run.length), [2, 1])
  assert.deepEqual(stopsOf([points], gaps, 0).map((stop) => stop.gap?.reason ?? stop.date), ['2025-08', '2025-09', 'Not published', '2025-11'])
})

test('thinning keeps the one day below zero', () => {
  const points = Array.from({ length: 1000 }, (_, index) => ({ time: index, date: String(index), value: index === 437 ? -35 : 20 }))
  const kept = thin(points, (time) => Math.floor(time / 100))
  assert.ok(kept.length <= 40)
  assert.ok(kept.some((point) => point.value === -35))
})

test('days and months sit on one time scale', () => {
  assert.equal(timeOf('2026-11'), timeOf('2026-11-01'))
})

test('a yield moves in points and a minus stands before the currency', () => {
  assert.equal(formatInstrumentChange({ value: 0.4, unit: 'points' }), '+0.40 pts')
  assert.equal(formatInstrumentChange({ value: -4.26, unit: 'percent' }), '\u22124.3%')
  assert.equal(formatInstrumentValue(-35.2, { kind: 'money', currency: 'USD' }), '\u2212$35.20')
  assert.equal(formatInstrumentValue(1.0431, { kind: 'rate', currency: 'USD' }), '1.0431 USD')
  assert.equal(formatAxisValue(100, { kind: 'money', currency: 'USD' }), '$100')
})
