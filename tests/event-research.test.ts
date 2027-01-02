import assert from 'node:assert/strict'
import test from 'node:test'
import { nextResults, normalizeEarningsHistory, takenOutResults } from '../lib/event-research'
import { whenWords } from '../lib/when'
import { descriptionSourceLabel } from '../lib/research-provenance'

const summary = (more: object) => ({ ticker: 'AIR', earningsDate: '2026-11-10', epsEstimate: null, revenueEstimate: null, fiscalPeriod: null, asOf: null, ...more })
const WHEN = { day: '2026-11-10', hour: '16:30', until: null, lastDay: null, hourIs: 'exact', timezone: 'America/New_York', at: '2026-11-10T21:30:00Z', state: 'to_come', dayIs: 'expected', knownOn: null }

test('the next results are the ones that the answer calls next, whatever the day of the clock', () => {
  assert.equal(nextResults(summary({ when: WHEN }))?.at, '2026-11-10T21:30:00Z')
  for (const state of ['due', 'out']) assert.equal(nextResults(summary({ when: { ...WHEN, state } })), null)
  assert.equal(nextResults(null), null)
  // The day is the one of the event, not a cut of the instant.
  assert.equal(nextResults(summary({ earningsDate: '2026-11-11', when: WHEN }))?.day, '2026-11-10')
})

test('results that left the calendar are not the next ones, and an answer of before says nothing of them', () => {
  const plan = { off: 'taken_out', offOn: '2026-10-20', offIs: 'expected' }, off = { when: { ...WHEN, state: null, dayIs: null }, plan }
  assert.equal(nextResults(summary(off)), null)
  assert.equal(whenWords(takenOutResults(summary(off))!, 'results').line, 'Taken out of the calendar. It was expected on Nov 10, 2026. We saw it on Oct 20, 2026')
  for (const row of [null, undefined, summary({ when: WHEN }), summary({ when: off.when })]) assert.equal(takenOutResults(row), null)
})

test('description sources use an allowlist instead of exposing technical identifiers', () => {
  assert.equal(descriptionSourceLabel('yahoo_finance'), 'Yahoo Finance')
  // The registry of instruments does not say whose words it keeps.
  for (const value of ['feature_store.instrument', 'data_ops', 'unknown_provider', '__proto__', '', null, undefined]) {
    assert.equal(descriptionSourceLabel(value), null)
  }
  // The name that comes in the answer is the one said. Without one, today's words.
  assert.equal(descriptionSourceLabel('sec_edgar', 'US Securities and Exchange Commission (SEC)'), 'US Securities and Exchange Commission (SEC)')
  assert.equal(descriptionSourceLabel('feature_store.instrument', 'Another source'), 'Another source')
  assert.equal(descriptionSourceLabel('yahoo_finance', 'Yahoo Finance'), 'Yahoo Finance')
  for (const name of [null, undefined, ' ']) assert.deepEqual(['yahoo_finance', 'feature_store.instrument', 'data_ops'].map((code) => descriptionSourceLabel(code, name)), ['Yahoo Finance', null, null])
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
  // Who gave the day and who gave the figures go on as they came, and one that did not come is null.
  const [said] = normalizeEarningsHistory([{ ...row('2014-07-15'), daySourceName: 'Qa filings', figuresSourceName: 'Qa figures' }]).rows, [plain] = normalized.rows
  assert.deepEqual([said.daySourceName, said.figuresSourceName, plain.daySourceName, plain.figuresSourceName], ['Qa filings', 'Qa figures', null, null])
})
