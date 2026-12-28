import assert from 'node:assert/strict'
import test from 'node:test'
import { nextResults, normalizeEarningsHistory } from '../lib/event-research'
import { descriptionSourceLabel } from '../lib/research-provenance'

const summary = (more: object) => ({ ticker: 'AIR', earningsDate: '2026-11-10', epsEstimate: null, revenueEstimate: null, fiscalPeriod: null, asOf: null, ...more })
const WHEN = { day: '2026-11-10', hour: '16:30', until: null, lastDay: null, hourIs: 'exact', timezone: 'America/New_York', at: '2026-11-10T21:30:00Z', state: 'to_come', dayIs: 'expected', knownOn: null }

test('the next results are the ones that the answer calls next, whatever the day of the clock', () => {
  for (const today of ['2026-10-01', '2026-11-10', '2026-11-11']) {
    assert.equal(nextResults(summary({ when: WHEN }), today)?.at, '2026-11-10T21:30:00Z')
    for (const state of ['due', 'out']) assert.equal(nextResults(summary({ when: { ...WHEN, state } }), today), null)
  }
  // The day is the one of the event, not a cut of the instant.
  assert.equal(nextResults(summary({ earningsDate: '2026-11-11', when: WHEN }), '2026-10-01')?.day, '2026-11-10')
})

test('an answer without the block has next results until their day has passed, and says only the day', () => {
  assert.deepEqual(['2026-11-09', '2026-11-10', '2026-11-11'].map((today) => nextResults(summary({}), today)?.day ?? null), ['2026-11-10', '2026-11-10', null])
  assert.equal(nextResults(summary({}), '2026-11-10')?.hourIs, null)
  for (const row of [null, summary({ earningsDate: null }), summary({ earningsDate: 'invalid' })]) assert.equal(nextResults(row, '2026-11-01'), null)
})

test('description sources use an allowlist instead of exposing technical identifiers', () => {
  assert.equal(descriptionSourceLabel('yahoo_finance'), 'Yahoo Finance')
  assert.equal(descriptionSourceLabel('feature_store.instrument'), 'Yahoo Finance')
  for (const value of ['data_ops', 'unknown_provider', '__proto__', '', null, undefined]) {
    assert.equal(descriptionSourceLabel(value), null)
  }
})


test('distinct reported dates with a colliding fiscal label survive frontend normalization', () => {
  const row = (earningsDate: string) => ({ ticker: 'AIR', earningsDate, fiscalPeriod: '2014Q3',
    epsActual: 1, epsEstimate: null, epsSurprisePct: null,
    revenueActual: null, revenueEstimate: null, revenueSurprisePct: null })
  const normalized = normalizeEarningsHistory([row('2014-07-15'), row('2014-09-23')])
  assert.equal(normalized.rows.length, 2)
  assert.deepEqual(normalized.duplicateKeys, [])
  // Results have a name of their own: two of one day are two, and one name twice is told apart by nobody.
  const named = normalizeEarningsHistory([{ ...row('2014-07-15'), resultId: 'a' }, { ...row('2014-07-15'), resultId: 'b' }, { ...row('2014-09-23'), resultId: 'c' }, { ...row('2014-09-24'), resultId: 'c' }])
  assert.deepEqual([named.rows.map((item) => item.resultId), named.duplicateKeys], [['a', 'b'], ['c']])
})
