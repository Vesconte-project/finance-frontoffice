import assert from 'node:assert/strict'
import test from 'node:test'
import { camelizeKeys } from '../lib/model-lab/case'
import type { GuardCheck } from '../lib/model-lab/contract'
import { holdOutDays, yearsCount } from '../lib/model-lab/counted-days'
import { fixtureId } from '../lib/model-lab/fixtures/random'
import { DEFAULT_FIXTURE_STATE, FixtureSource, resetFixtureWorld, type FixtureState } from '../lib/model-lab/fixtures/source'
import { guardCount, guardNumbers, guardThreshold, guardValue, guardWhy, guardsHold } from '../lib/model-lab/guards'
import { sealedMetricRows } from '../lib/model-lab/holdout'
import { parseModelCard, parseModelHoldOut } from '../lib/model-lab/models'
import { parseHoldOut, parseTestResults, parseVariantDetail } from '../lib/model-lab/results'

/*
 * ENG-1723: which days the numbers of a run count, in the snake_case finance-backend sends (`days` of
 * the hold-out, `evidence` and `definition_version` of the period check, `dated_by` of the variant
 * detail). Every field is optional on the wire: absent is an older backend, and a shape that does not
 * fit makes that one part null, never a failed page.
 */

const NEW = { version: 2, sessions: 250, counted: 243, counted_without_prediction: 0, after_last_period: 7, no_prediction: 0 }
const OLD = { version: 1, sessions: 250, counted: 216, counted_without_prediction: null, after_last_period: 9, no_prediction: 25 }
const OPENED = { opened_by: 'user_1', opened_at: '2026-12-01T10:00:00Z', configurations_seen: 3, seen_before: false }

/** The hold-out of a run's results and of a model's card, read from the same numbers: both must say the same. */
const read = (results: Record<string, unknown>) => {
  const dates = { from: '2025-09-30', to: '2026-09-29', status: 'opened' }
  const run = parseHoldOut(camelizeKeys({ ...dates, reason: 'opened_once', applied: true, opened: { test_id: 't', variant_id: 'v001', keep_index: 1, from: '2025-09-30', to: '2026-09-29', ...OPENED }, results: { variant_id: 'v001', ...results } }), 't').results!
  const card = parseModelHoldOut(camelizeKeys({ ...dates, opened: OPENED, results, claims: [] })).results!
  assert.deepEqual(holdOutDays(card), holdOutDays(run))
  assert.deepEqual([card.days, card.unavailable?.days], [run.days, run.unavailable?.days])
  assert.deepEqual(card.metrics, run.metrics)
  return run
}
const sealed = (days: unknown, tradingDays: number | null) => read({ trading_days: tradingDays, metrics: { sharpe: 0.8 }, ...(days === undefined ? {} : { days }) })

test('a hold-out by the rule of today counts returns by the day they end, and says why some days have none', () => {
  assert.deepEqual(holdOutDays(sealed(NEW, 243)), {
    counted: '243 of 250',
    why: '7 have no return: they come after the last test period. Counts returns that end in these dates.',
  })
  // One day, a day without a prediction, and none left out.
  assert.equal(holdOutDays(sealed({ ...NEW, counted: 247, after_last_period: 1, no_prediction: 2 }, 247)).why, '1 has no return: it comes after the last test period. 2 had no prediction. Counts returns that end in these dates.')
  assert.deepEqual(holdOutDays(sealed({ ...NEW, counted: 250, after_last_period: 0 }, 250)), { counted: '250 of 250', why: 'Counts returns that end in these dates.' })
})

test('a hold-out made before keeps its own rule and says every day it left out', () => {
  assert.deepEqual(holdOutDays(sealed(OLD, 216)), {
    counted: '216 of 250',
    why: '9 came after the last test period and 25 had no prediction. Returns into the first sessions are not counted.',
  })
  // The gap of 20 days of the longest runs of that rule.
  assert.equal(holdOutDays(sealed({ ...OLD, counted: 139, no_prediction: 102 }, 139)).why, '9 came after the last test period and 102 had no prediction. Returns into the first sessions are not counted.')
  assert.equal(holdOutDays(sealed({ ...OLD, counted: 241, no_prediction: 0 }, 241)).why, '9 came after the last test period. Returns into the first sessions are not counted.')
  assert.equal(holdOutDays(sealed({ ...OLD, counted: 225, after_last_period: 0 }, 225)).why, '25 had no prediction. Returns into the first sessions are not counted.')
  assert.equal(holdOutDays(sealed({ ...OLD, counted: 1225, sessions: 1234, no_prediction: 0 }, 1225)).counted, '1,225 of 1,234')
})

test('the days counted while the run held cash are said, with their number', () => {
  const cash = (days: unknown) => holdOutDays(sealed({ ...NEW, counted_without_prediction: days }, 243)).why
  assert.equal(cash(21), '7 have no return: they come after the last test period. On 21 of the days counted no stock had a prediction, and the run held cash. Counts returns that end in these dates.')
  assert.match(cash(1)!, / On 1 of the days counted no stock had a prediction, /)
  assert.equal(cash(243)!.includes('On 243 of the days counted'), true)
  // None, not recorded, and a backend that does not serve it: nothing is said.
  for (const none of [0, null, undefined]) assert.equal(cash(none), '7 have no return: they come after the last test period. Counts returns that end in these dates.')
})

test('a hold-out that recorded only the days after its last test period says those, and that the others are not known', () => {
  // The rule of before: the last one or two days had a prediction and no return yet, and nothing says how many.
  const part = (after: number, counted: number) => holdOutDays(sealed({ ...OLD, counted, after_last_period: after, no_prediction: null }, counted)).why
  assert.equal(part(1, 216), '1 came after the last test period. The run did not record why the other 33 are left out. Returns into the first sessions are not counted.')
  assert.equal(part(1, 248), '1 came after the last test period. The run did not record why the other one is left out. Returns into the first sessions are not counted.')
  assert.equal(part(0, 216), '34 are left out, and the run did not record why. Returns into the first sessions are not counted.')
  assert.equal(part(1, 249), '1 came after the last test period. Returns into the first sessions are not counted.')
})

test('a hold-out that did not record which days it leaves out says how many, and that the reason is not known', () => {
  const unsaid = (days: object, tradingDays: number) => holdOutDays(sealed({ ...days, after_last_period: null, no_prediction: null }, tradingDays))
  assert.deepEqual(unsaid(OLD, 216), { counted: '216 of 250', why: '34 are left out, and the run did not record why. Returns into the first sessions are not counted.' })
  assert.deepEqual(unsaid({ ...NEW, counted: 249 }, 249), { counted: '249 of 250', why: '1 is left out, and the run did not record why. Counts returns that end in these dates.' })
  assert.deepEqual(unsaid({ ...NEW, counted: 250 }, 250), { counted: '250 of 250', why: 'Counts returns that end in these dates.' })
})

test('a hold-out that did not record how many days it has says so, beside the count and with no other number', () => {
  const without = (patch: object, tradingDays: number | null) => holdOutDays(sealed({ version: 1, sessions: null, counted: tradingDays, after_last_period: null, no_prediction: null, ...patch }, tradingDays))
  const UNRECORDED = 'This run did not record how many trading days its hold-out has, nor which were left out.'
  assert.deepEqual(without({}, 190), { counted: '190', why: `${UNRECORDED} Returns into the first sessions are not counted.` })
  assert.deepEqual(without({ version: 2 }, 190), { counted: '190', why: `${UNRECORDED} Counts returns that end in these dates.` })
  // What the run did record is still said.
  assert.equal(without({ version: 2, counted_without_prediction: 21 }, 190).why, `${UNRECORDED} On 21 of the days counted no stock had a prediction, and the run held cash. Counts returns that end in these dates.`)
  // Not even the count: no number at all is written.
  const nothing = without({}, null)
  assert.equal(nothing.counted, null)
  assert.doesNotMatch(nothing.why!, /\d/)
  // It recorded how many days there are, and not how many are counted.
  assert.deepEqual(without({ sessions: 1250 }, null), { counted: null, why: 'This run did not record how many of the 1,250 trading days of its hold-out are counted. Returns into the first sessions are not counted.' })
})

test('an older backend does not say whether the run recorded its days, so the count stands alone', () => {
  const before = sealed(undefined, 190)
  assert.equal('days' in before, false)
  assert.deepEqual(holdOutDays(before), { counted: '190', why: null })
  assert.deepEqual(holdOutDays(sealed(undefined, null)), { counted: null, why: null })
})

test('days that do not fit fail alone: the rest of the hold-out stays, with the count', () => {
  const wrong: readonly unknown[] = [
    { ...NEW, version: 3 }, { ...NEW, counted: 242 }, { ...NEW, sessions: '250' }, { ...NEW, no_prediction: -1 }, { ...NEW, after_last_period: 7.5 },
    { ...NEW, counted_without_prediction: 244 }, { ...NEW, counted_without_prediction: -1 }, { ...NEW, counted_without_prediction: '21' },
    { ...OLD, counted: 243, after_last_period: 8, no_prediction: null }, { ...NEW, sessions: undefined }, { ...NEW, sessions: 242, after_last_period: null, no_prediction: null }, 'all', [],
  ]
  for (const days of wrong) {
    const r = sealed(days, 243)
    assert.equal(r.days, null, JSON.stringify(days))
    assert.equal(r.unavailable?.days, 'detail_part_unreadable')
    assert.equal(r.metrics.sharpe, 0.8)
    assert.deepEqual(holdOutDays(r), { counted: '243', why: 'The counts of the days left out cannot be read here.' })
  }
  // The test periods beside them keep their own answer, on the run and on the card.
  const both = read({ trading_days: 243, metrics: {}, days: 'all', test_periods: { version: 1, planned: 3, scored: 3, left_out: 0, reasons: [] } })
  assert.equal(both.testPeriods?.planned, 3)
  assert.deepEqual(both.unavailable, { days: 'detail_part_unreadable' })
  // A backend whose stored counts contradict one another sends no block and its own reason.
  const told = read({ trading_days: 243, metrics: {}, days: null, test_periods: null, unavailable: { days: 'counts_inconsistent', test_periods: 'not_exported' } })
  assert.deepEqual([told.days, told.unavailable], [null, { days: 'counts_inconsistent', testPeriods: 'not_exported' }])
  assert.deepEqual(holdOutDays(told), { counted: '243', why: 'The day counts this run recorded do not add up, so which days were left out is not known.' })
  // Two parts that do not fit: each keeps its reason.
  assert.deepEqual(read({ trading_days: 243, metrics: {}, days: 'all', test_periods: 'all' }).unavailable, { days: 'detail_part_unreadable', testPeriods: 'detail_part_unreadable' })
})

test('the day counts and the rule an older backend leaves among the sealed numbers are never figures', () => {
  const r = read({ trading_days: 216, metrics: { sharpe: 0.8, holdout_sessions: 250, sessions_without_fold: 9, counted_without_prediction: 21, days_rule: 2, total_return: 0.1 } })
  assert.deepEqual(sealedMetricRows(r).map((m) => m.key), ['totalReturn', 'sharpe'])
  assert.deepEqual(sealedMetricRows({ ...r, metrics: { holdout_sessions: 250, sessions_without_fold: 9, counted_without_prediction: 21, days_rule: 2, sharpe: 0.8 } }).map((m) => m.key), ['sharpe'])
  // They do not become the block either: the count alone is what this backend says.
  assert.deepEqual(holdOutDays(r), { counted: '216', why: null })
})

/* ---------- the period check ---------- */

/** The default old run as definition 4 serves it: 387 trading days in its tests, 342 left to test by its own rule, all used. */
const period = (patch: Partial<GuardCheck> = {}): GuardCheck => ({
  id: 'period_used_vs_asked', family: 'guard', state: 'holds', value: 342, threshold: 342, comparison: 'eq', scale: 'sessions', sampleSize: 387,
  evidence: 'tests_left_days_out', reason: null, definitionVersion: 4, ...patch,
})
/** A run asked for every day in its tests, as definition 4 serves it. */
const asked = (value: number, patch: Partial<GuardCheck> = {}): GuardCheck => period({ state: value === 387 ? 'holds' : 'does_not_hold', value, threshold: 387, evidence: 'requested_oos_sessions', ...patch })
const LEFT_OUT = 'The return, the benchmark and the worst fall do not include them.'
const NEWER = 'Newer engines do not leave days out this way.'

test('a run that holds and whose rule left days out says how many, of how many, and what does not include them', () => {
  assert.equal(guardWhy(period()), `The way this run was tested left out 45 of the 387 trading days in its test periods that can have a return. ${LEFT_OUT} ${NEWER}`)
  assert.equal(guardWhy(period({ value: 386, threshold: 386 })), `The way this run was tested left out 1 of the 387 trading days in its test periods that can have a return. The return, the benchmark and the worst fall do not include it. ${NEWER}`)
  // A gap of 20 days, and a count of four digits.
  assert.match(guardWhy(period({ value: 207, threshold: 207 }))!, /^The way this run was tested left out 180 of the 387 trading days /)
  assert.match(guardWhy(period({ value: 1190, threshold: 1190, sampleSize: 1235 }))!, /^The way this run was tested left out 45 of the 1,235 trading days /)
  // The numbers beside the words: used, of all, and what the check asks for. Never "342 of 342", never "needs all".
  assert.deepEqual([guardValue(period()), guardThreshold(period())], ['342 of 387 sessions covered', 'needs 342'])
  assert.equal(guardNumbers(period()), '342 of 387 sessions covered · needs 342')
  assert.equal(guardNumbers(period({ state: 'not_evaluated', value: null, sampleSize: null })), 'needs 342')
  // It did what its rule asked: nothing is held against it, and it can be kept.
  assert.equal(guardsHold([period()]), true)
  assert.equal(guardCount([period()]), '1 of 1')
})

test('the days a rule left out and the days that are missing are two numbers, each said only when there is one', () => {
  const short = (patch: Partial<GuardCheck> = {}) => period({ state: 'does_not_hold', value: 305, ...patch })
  assert.equal(guardWhy(short()), `The way this run was tested left out 45 of the 387 trading days in its test periods that can have a return. ${LEFT_OUT} Of the other 342, 37 had no prediction, or no price, for any stock. ${NEWER}`)
  assert.deepEqual([guardValue(short()), guardThreshold(short()), guardsHold([short()])], ['305 of 387 sessions covered', 'needs 342', false])
  // A history that was shortened: the days are missing, and this check does not say what they lacked.
  assert.equal(guardWhy(short({ evidence: 'short_common_history' })), `The way this run was tested left out 45 of the 387 trading days in its test periods that can have a return. ${LEFT_OUT} Of the other 342, 37 are missing. ${NEWER}`)
  assert.match(guardWhy(short({ evidence: 'short_common_history', value: 341 }))!, / Of the other 342, 1 is missing\. /)
  // Nothing left out: only the missing days are said, and their number is not mixed with a rule.
  assert.doesNotMatch(guardWhy(asked(345))!, /tested|left out|engines/)
  // Nothing missing: only the rule's.
  assert.doesNotMatch(guardWhy(period())!, /Of the other|missing|no prediction/)
})

const NOTHING_BEYOND = 'Before the first prediction and after the last one nothing is counted. Running it again can give the same.'

test('a run asked for every day says what the missing ones lacked, never which of the two', () => {
  assert.equal(guardWhy(asked(345), 'return_end'), `42 of 387 trading days had no prediction, or no price, for any stock. On a day without a prediction the run holds cash and the benchmark goes on. ${NOTHING_BEYOND}`)
  assert.deepEqual([guardValue(asked(345)), guardThreshold(asked(345))], ['345 of 387 sessions covered', 'needs all'])
  // A run of one stock, one day without a price: it had a prediction and kept its position, so the day itself is not said to be in cash.
  const halted = guardWhy(asked(576, { threshold: 577, sampleSize: 577 }), 'return_end')!
  assert.match(halted, /^1 of 577 trading days had no prediction, or no price, for any stock\. On a day without a prediction /)
})

test('only a run that recorded when its returns end is said to hold cash: an old one without a gap is asked for every day too', () => {
  for (const datedBy of ['signal_day', undefined] as const) {
    for (const evidence of ['requested_oos_sessions', 'tests_left_days_out']) assert.equal(guardWhy(asked(345, { evidence }), datedBy), `42 of 387 trading days had no prediction, or no price, for any stock. ${NOTHING_BEYOND}`)
  }
  for (const datedBy of ['return_end', 'signal_day', undefined] as const) assert.doesNotMatch(guardWhy(period({ state: 'does_not_hold', value: 305 }), datedBy)!, /cash/)
})

test('the period check says nothing it was not told', () => {
  // The same evidence under an earlier definition was sent for other causes too.
  for (const definitionVersion of [1, 2, 3, undefined]) assert.equal(guardWhy(asked(342, { definitionVersion }), 'return_end'), null)
  // A check stored under an earlier definition keeps its numbers as they were stored.
  const stored = asked(342, { threshold: 342, sampleSize: 342, state: 'holds', definitionVersion: 3 })
  assert.deepEqual([guardWhy(stored), guardValue(stored), guardThreshold(stored)], [null, '342 of 342 sessions covered', 'needs all'])
  // A shortened history has its own reason, one this page does not know none, a complete period none, and a check not made no number.
  for (const evidence of ['short_common_history', 'another_reason']) assert.equal(guardWhy(asked(342, { evidence })), null)
  for (const evidence of ['tests_left_days_out', 'requested_oos_sessions']) assert.equal(guardWhy(asked(387, { evidence }), 'return_end'), null)
  for (const sampleSize of [null, 387]) assert.equal(guardWhy(period({ state: 'not_evaluated', value: null, sampleSize, reason: 'export_invalid' })), null)
  // The words are the period's alone: no other check, nor another unit.
  assert.equal(guardWhy(period({ id: 'costs_charged' })), null)
  assert.equal(guardWhy(period({ scale: 'days' })), null)
})

/* ---------- years ---------- */

const detail = (patch: Record<string, unknown>) => parseVariantDetail(camelizeKeys({
  id: 't', thesis_id: 'th', variant_id: 'v001', status: 'completed', values: null, return_basis: 'price_return', matches_label_basis: null,
  benchmark_symbol: 'SPY', dates: null, series: null, monthly: null, calendar_years: null, drawdown_episodes: null, drawdown_episode_count: null,
  findings: [], folds: null, fold_metrics: null, importance: null, training_rows: null, cost_grid: null, signal_actions: null, unavailable: {}, ...patch,
}))

test('a year says that it counts returns by their end only when the run recorded it', () => {
  assert.equal(yearsCount(detail({ dated_by: 'return_end' })), 'A year counts the returns that end in it.')
  assert.equal(yearsCount(detail({ dated_by: 'signal_day' })), null)
  assert.equal(yearsCount(detail({})), null)
  assert.equal('datedBy' in detail({}), false)
  // No dates (null), or an answer this page does not know: the detail stays readable, and says nothing.
  for (const dated_by of [null, 'trade_day', 4]) {
    const other = detail({ dated_by })
    assert.equal(other.datedBy, undefined)
    assert.equal(yearsCount(other), null)
  }
})

/* ---------- the fixtures play the contract ---------- */

const SINGLE = fixtureId('test:one-2')
const make = (patch: Partial<FixtureState>) => {
  resetFixtureWorld()
  return new FixtureSource({ ...DEFAULT_FIXTURE_STATE, plan: 'internal', detail: 'v2', holdout: 'kept', ...patch })
}

test('fixtures: every kind of run goes through the same readers and reads as its own', async () => {
  const said = async (days: FixtureState['days']) => {
    const source = make({ days })
    const kept = (await source.getTestResults(SINGLE)).kept!
    const out = await source.openHoldOut(SINGLE, kept.variantId)
    assert.equal(out.outcome, 'opened')
    const results = parseTestResults(await source.getTestResults(SINGLE))
    const v = results.variants.find((x) => x.id === kept.variantId)!
    const guard = v.checks!.guards.find((g) => g.id === 'period_used_vs_asked')!
    const sealedNumbers = results.holdOut.results!
    assert.ok(sealedMetricRows(sealedNumbers).every((m) => m.unit))
    const by = parseVariantDetail(await source.getVariantDetail(SINGLE, v.id)).datedBy
    assert.equal(guard.state, guard.value === guard.threshold ? 'holds' : 'does_not_hold')
    return { days: holdOutDays(sealedNumbers), guard, why: guardWhy(guard, by), by, leftOut: guard.sampleSize! - guard.threshold, missing: guard.threshold - guard.value! }
  }
  const fresh = await said('new')
  assert.equal(fresh.days.counted, '243 of 250')
  assert.match(fresh.why!, /^43 of \d+ trading days had no prediction, or no price, for any stock\. On a day without a prediction the run holds cash/)
  assert.deepEqual([fresh.by, fresh.leftOut, fresh.missing], ['return_end', 0, 43])
  const old = await said('old')
  assert.equal(old.days.counted, '216 of 250')
  assert.match(old.why!, /^The way this run was tested left out 45 of the \d+ trading days in its test periods that can have a return\./)
  assert.deepEqual([old.by, old.guard.state, old.guard.evidence, old.leftOut, old.missing], ['signal_day', 'holds', 'tests_left_days_out', 45, 0])
  const short = await said('old-short')
  assert.equal(short.days.counted, '179 of 250')
  assert.match(short.why!, / Of the other \d+, 38 had no prediction, or no price, for any stock\. /)
  assert.deepEqual([short.by, short.guard.state, short.leftOut, short.missing], ['signal_day', 'does_not_hold', 45, 38])
  const unrecorded = await said('unrecorded')
  assert.deepEqual(unrecorded.days, { counted: '190', why: 'This run did not record how many trading days its hold-out has, nor which were left out. Returns into the first sessions are not counted.' })
  assert.equal(unrecorded.why, null)
  assert.deepEqual([unrecorded.guard.definitionVersion, unrecorded.leftOut, unrecorded.missing], [3, 0, 45])
  const absent = await said('absent')
  assert.deepEqual([absent.days, absent.why, absent.by], [{ counted: '251', why: null }, null, undefined])
})

test('fixtures: a model kept from an old run holds, and its card says the days its rule left out', async () => {
  const MODEL = `${fixtureId('results:set-1')}-v002`
  const kept = async (days: FixtureState['days']) => {
    const guards = parseModelCard(await make({ days }).getModel(MODEL)).lines.guards.value!.guards
    assert.ok(guards.every((g) => g.state === 'holds'))
    const g = guards.find((x) => x.id === 'period_used_vs_asked')!
    return [guardValue(g), guardThreshold(g), guardWhy(g)?.split('.')[0] ?? null]
  }
  for (const days of ['old', 'old-short'] as const) assert.deepEqual(await kept(days), ['1,190 of 1,235 sessions covered', 'needs 1,190', 'The way this run was tested left out 45 of the 1,235 trading days in its test periods that can have a return'])
  for (const days of ['new', 'unrecorded', 'absent'] as const) assert.deepEqual(await kept(days), ['1,190 of 1,190 sessions covered', 'needs all', null])
})
