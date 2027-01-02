import assert from 'node:assert/strict'
import test from 'node:test'
import { BackendSource } from '../lib/model-lab/backend-source'
import { handleModelLabRequest, type BffRequest } from '../lib/model-lab/bff'
import { camelizeKeys } from '../lib/model-lab/case'
import { holdOutNotKept } from '../lib/model-lab/composer-board'
import { holdOutLater } from '../lib/model-lab/composer-view'
import { HOLDOUT_REFUSALS, ModelLabError, type HoldOut, type HoldOutOutcome } from '../lib/model-lab/contract'
import { resultsId } from '../lib/model-lab/fixtures/sets'
import { HOLDOUT_PRICE, HOLDOUT_STEPS, workerFigures, type HoldOutStepFixture } from '../lib/model-lab/fixtures/holdout-step'
import { quoteDraft } from '../lib/model-lab/fixtures/quote'
import { DEFAULT_FIXTURE_STATE, FixtureSource, worldNamed, type FixtureState } from '../lib/model-lab/fixtures/source'
import { specId } from '../lib/model-lab/fixtures/theses'
import { firstFigures, looksLine, noNumbersText, ofVariant, openings, ownOpening, paidInRun, sealedMetricRows } from '../lib/model-lab/holdout'
import { aboutTime, askFacts, askFailed, askPrice, askRefused, exactPrice, holdOutLine, holdOutStep, keepMeanwhile, lostRead, openedCost, outlivesResults, quoteHoldOut, servesStep, stepMark } from '../lib/model-lab/holdout-step'
import { defaultValues } from '../lib/model-lab/params'
import { parseHoldOut, parseTestResults } from '../lib/model-lab/results'
import { DEFAULT_SENTENCE } from '../lib/model-lab/thesis-sentence'
import { createPlatformClient } from '../lib/platform-client'
import type { SearchDraft } from '../lib/model-lab/search'

/*
 * The hold-out as its own step (ENG-504): asked for apart, paid apart, and only when the person asks. The answers
 * here are the platform's own words, snake_case, as finance-backend writes them down for this step; those of an
 * older backend have none of the new fields, and the page then stays as it was.
 */

const COINS = { one: 'coin', many: 'coins' }
const ACCOUNT = '7c9e6679-7425-40de-944b-e07fc1f90ae7'
const RUN = '0f3c1a2b-0000-4000-8000-000000000001'
const OTHER_RUN = '0f3c1a2b-0000-4000-8000-000000000002'
const JOB_ID = '7a6f0000-0000-4000-8000-000000000003'

/** Today's backend: the hold-out ran inside the main test. */
const TODAY = { status: 'sealed', reason: 'not_opened', applied: true, months: 12, from: '2025-12-25', to: '2026-12-24', seen_before: false, opened: null, results: null, not_scored: [] }
const ASK = { variant_id: 'v003', stored: false, cost: 1.3, estimated_seconds: 1210, limit_seconds: 7200, may_not_finish: false, until: '2027-01-03T10:00:00+00:00' }
const STEP = { ...TODAY, ask: ASK, ask_unavailable: null, job: null }
const STORED = { ...STEP, ask: { ...ASK, stored: true, cost: null, estimated_seconds: null, limit_seconds: null, may_not_finish: null } }
const TIMEOUT = { variant_id: 'v003', failure_code: 'timeout', failure_stage: 'ml_run', failure_reason: null, unavailable: { failure_reason: 'not_a_training_failure' } }
const JOB = { id: JOB_ID, variant_id: 'v003', status: 'running', asked_at: '2026-12-28T09:12:44.120000+00:00', cancel_requested: false, cost: 1.3, failure: null }
const withJob = (patch: Record<string, unknown>) => ({ ...STEP, ask: null, ask_unavailable: 'holdout_running', job: { ...JOB, ...patch } })
const ended = (patch: Record<string, unknown>) => ({ ...STEP, job: { ...JOB, cost: 0, ...patch } })
const OPENING = { test_id: RUN, variant_id: 'v003', keep_index: 1, opened_by: ACCOUNT, opened_at: '2026-12-28T09:33:00+00:00', from: '2025-12-25', to: '2026-12-24', configurations_seen: 3, seen_before: false }
const NUMBERS = { variant_id: 'v003', trading_days: 250, metrics: { net_return: 4.1, excess_points: -1.2, sharpe: 0.8 }, engines_changed: false }
const OPENED = { ...STEP, status: 'opened', reason: 'opened_once', opened: OPENING, results: NUMBERS, ask: null, job: { ...JOB, status: 'completed' } }

const read = (body: unknown): HoldOut => parseHoldOut(camelizeKeys(body), RUN)
const line = (h: HoldOut, variantId = 'v003') => holdOutLine(h, variantId)
const step = (body: unknown, variantId: string | null = 'v003', set = true) => holdOutStep(ofVariant(read(body), variantId), { runId: RUN, variantId, set, unit: COINS })

/* ---------- reading ---------- */

test('the new fields are read as served, on their own and in the results', () => {
  const h = read(STEP)
  assert.deepEqual(h.ask, { variantId: 'v003', stored: false, cost: 1.3, estimatedSeconds: 1210, limitSeconds: 7200, mayNotFinish: false, until: '2027-01-03T10:00:00+00:00' })
  assert.deepEqual([h.askUnavailable, h.job], [null, null])
  assert.deepEqual(read(withJob({})).job, { id: JOB_ID, variantId: 'v003', status: 'running', askedAt: JOB.asked_at, cancelRequested: false, cost: 1.3, failure: null })
  assert.deepEqual(read(ended({ status: 'failed', failure: TIMEOUT })).job?.failure, { variantId: 'v003', failureCode: 'timeout', failureStage: 'ml_run', failureReason: null, unavailable: { failureReason: 'not_a_training_failure' } })
  assert.equal(read(OPENED).results?.enginesChanged, false)
  assert.equal(read({ ...OPENED, results: { ...NUMBERS, engines_changed: null, unavailable: { engines_changed: 'not_recorded' } } }).results?.enginesChanged, null)
  // A run whose results expired still answers with the numbers it opened, and with a job.
  const wire = { id: RUN, thesis_id: RUN, statement: 'A', status: 'expired', dimensions: [], variants: [], dates: null, benchmark_series: null, unavailable: { receipt: 'test_purged' }, receipt: null, grids: { status: 'not_available', reason: 'not_built' } }
  const results = (hold_out: unknown) => parseTestResults(camelizeKeys({ ...wire, hold_out })).holdOut
  assert.equal(results(OPENED).results?.tradingDays, 250)
  assert.equal(results(withJob({})).job?.status, 'running')
})

test('an answer without the step stays without it, and the page is not told of one', () => {
  const h = read(TODAY)
  for (const key of ['ask', 'askUnavailable', 'job']) assert.equal(key in h, false, key)
  assert.equal(servesStep(h), false)
  assert.equal(holdOutStep(h, { runId: RUN, variantId: 'v003', set: true, unit: COINS }), null)
  const opened = read({ ...TODAY, status: 'opened', reason: 'opened_once', opened: OPENING, results: { variant_id: 'v003', trading_days: 250, metrics: { sharpe: 0.8 } } })
  assert.equal('enginesChanged' in opened.results!, false)
  assert.equal(openedCost(opened, COINS), null)
  assert.equal(line(h), '12 months kept apart · not opened')
  assert.equal(line(opened), 'Opened')
  assert.equal(line(read({ status: 'not_available', reason: 'not_requested', applied: false })), 'No hold-out in this run')
})

test('a part that does not fit offers nothing, and never costs the page the rest', () => {
  const bad: readonly unknown[] = [
    'yes', {}, { ...ASK, variant_id: null }, { ...ASK, stored: 'no' }, { ...ASK, cost: null }, { ...ASK, cost: 0 }, { ...ASK, cost: '1.3' }, { ...ASK, stored: true },
    { ...ASK, estimated_seconds: 'long' }, { ...ASK, estimated_seconds: -1 }, { ...ASK, may_not_finish: 1 }, { ...ASK, until: 'soon' },
  ]
  for (const ask of bad) {
    const h = read({ ...STEP, ask })
    assert.deepEqual([h.ask, h.askUnavailable, h.status], [null, 'detail_part_unreadable', 'sealed'], JSON.stringify(ask))
    assert.equal(step({ ...STEP, ask })?.next, 'It can’t be asked for now, for a reason this page can’t read.')
  }
  for (const patch of [{ id: 7 }, { variant_id: null }, { status: 'paused' }, { asked_at: 'then' }, { cancel_requested: null }, { cost: null }, { cost: -1 }]) assert.equal(read(withJob(patch)).job, null, JSON.stringify(patch))
  // The job stands without a reason this page can read.
  assert.deepEqual([read(ended({ status: 'failed', failure: { ...TIMEOUT, failure_code: 4 } })).job?.status, read(ended({ status: 'failed', failure: { ...TIMEOUT, failure_code: 4 } })).job?.failure], ['failed', null])
  assert.equal(read({ ...STEP, ask: null, ask_unavailable: 7 }).askUnavailable, 'detail_part_unreadable')
  assert.equal(read({ ...OPENED, results: { ...NUMBERS, engines_changed: 'yes' } }).results?.enginesChanged, null)
  // The limit alone: not known, and the ask stands. A backend that does not send it leaves it out.
  for (const limit_seconds of ['long', 0, -1, null]) assert.deepEqual([read({ ...STEP, ask: { ...ASK, limit_seconds } }).ask?.limitSeconds, read({ ...STEP, ask: { ...ASK, limit_seconds } }).ask?.cost], [null, 1.3], String(limit_seconds))
  const older = Object.fromEntries(Object.entries(ASK).filter(([key]) => key !== 'limit_seconds'))
  assert.equal('limitSeconds' in read({ ...STEP, ask: older }).ask!, false)
})

/* ---------- what each state says ---------- */

test('before it is asked: the months, what it costs and until when, and no line for what is not known', () => {
  const s = step(STEP)!
  assert.equal(s.said, 'Kept apart. This test has shown no numbers on these months.')
  assert.equal(s.next, 'It takes about 20 minutes. You can ask until Jan 3, 2027, 10:00 UTC.')
  assert.deepEqual([s.ask?.cost, s.again, s.job, s.elsewhere], [1.3, false, null, null])
  assert.equal(step({ ...STEP, ask: { ...ASK, until: null } })!.next, 'It takes about 20 minutes.')
  assert.equal(step({ ...STEP, ask: { ...ASK, until: null, estimated_seconds: null, limit_seconds: null, may_not_finish: null } })!.next, null)
  // The limit fits: only the time is said.
  assert.doesNotMatch(step(STEP)!.next!, /limit/)
  // Another run showed these dates: read before paying, on the page as in the dialog.
  assert.equal(step({ ...STEP, seen_before: true })!.said, 'Kept apart. Seen before: you have already seen results on some of these dates.')
  // Another variant of the set is the kept one: its page has the button.
  const other = step(STEP, 'v001')!
  assert.deepEqual([other.ask, other.elsewhere, other.next], [null, 'v003', 'Only the kept variant, v3, can run it.'])
})

test('a time over the limit is said with both figures, on the page and before paying', () => {
  const long = (patch: Record<string, unknown>) => ({ ...STEP, ask: { ...ASK, until: null, estimated_seconds: 9000, may_not_finish: true, ...patch } })
  const facts = (body: unknown) => askFacts(read(body), read(body).ask!)
  const price = (body: unknown) => askPrice(1.3, read(body).ask!, COINS)
  const over = 'The limit is 2 hours. Past it there are no numbers and no charge.'
  assert.equal(step(long({}))!.next, `It takes about 2.5 hours. ${over}`)
  assert.ok(facts(long({})).includes(over))
  assert.equal(price(long({})), '1.3 coins and takes about 2.5 hours')
  // Two times that round to the same words are said finer: "about 2 hours" beside "2 hours" says nothing.
  assert.equal(step(long({ estimated_seconds: 7300 }))!.next, `It takes about 122 minutes. ${over}`)
  assert.equal(price(long({ estimated_seconds: 7300 })), '1.3 coins and takes about 122 minutes')
  assert.match(step(long({ estimated_seconds: 6000, limit_seconds: 5400 }))!.next!, /about 1\.5 hours\. The limit is 90 minutes\./)
  assert.match(step(long({ estimated_seconds: 9900, limit_seconds: 8100 }))!.next!, /about 3 hours\. The limit is 2\.25 hours\./)
  // A backend that sends no limit: the time, and that it is over.
  const older = Object.fromEntries(Object.entries(ASK).filter(([key]) => key !== 'limit_seconds'))
  assert.equal(step({ ...STEP, ask: { ...older, until: null, estimated_seconds: 9000, may_not_finish: true } })!.next, 'It takes about 2.5 hours. That is longer than the time limit. Past it there are no numbers and no charge.')
  // It fits, or nobody can say: not a word of it.
  for (const may_not_finish of [false, null]) assert.doesNotMatch(`${step(long({ may_not_finish }))!.next} ${facts(long({ may_not_finish })).join(' ')}`, /limit/)
})

test('numbers an older run stored open free, and are never called unseen for sure', () => {
  const s = step(STORED)!
  assert.equal(s.said, 'Kept apart. Its numbers on these months are stored and not shown yet.')
  assert.equal(s.next, 'Opening them costs nothing. You can open them until Jan 3, 2027, 10:00 UTC.')
  assert.equal(s.ask?.stored, true)
  assert.equal(step({ ...STORED, seen_before: true })!.said, 'Kept apart. Its numbers on these months are stored and not shown yet. Seen before: you have already seen results on some of these dates.')
  assert.equal(step(STORED, 'v001')!.next, 'Only the kept variant, v3, can open it.')
})

test('while it waits or runs: what is charged and when, and whose it is', () => {
  const said = (patch: Record<string, unknown>, variant: string | null = 'v003') => step(withJob(patch), variant)!
  assert.equal(said({ status: 'queued' }).said, 'Waiting to start. You are charged 1.3 coins only if it gives numbers.')
  assert.equal(said({}).said, 'Running. You are charged 1.3 coins only if it gives numbers.')
  assert.equal(said({ cancel_requested: true }).said, 'Cancelling. You are not charged.')
  // A run whose variants are gone, and another variant's page, name it.
  for (const variant of ['v001', null]) assert.equal(said({}, variant).said, 'The hold-out of v3 is running. You are charged 1.3 coins only if it gives numbers.')
  // Nothing else is offered meanwhile, and it can be cancelled once.
  const s = said({})
  assert.deepEqual([s.ask, s.next, s.elsewhere, s.canCancel], [null, null, null, true])
  assert.equal(said({ cancel_requested: true }).canCancel, false)
  // A role that only reads can follow it, and not cancel it.
  assert.equal(step({ ...withJob({}), ask_unavailable: 'read_only_role' })!.canCancel, false)
})

test('ended without numbers: the reason, that nothing was charged, and the button again', () => {
  const failed = step(ended({ status: 'failed', failure: TIMEOUT }))!
  assert.equal(failed.said, 'The hold-out gave no numbers. The time limit was reached before the work was done. You were not charged.')
  assert.deepEqual([failed.again, failed.ask?.cost], [true, 1.3])
  assert.equal(step(ended({ status: 'failed' }))!.said, 'The hold-out gave no numbers. The reason was not recorded. You were not charged.')
  const cancelled = step(ended({ status: 'cancelled' }))!
  assert.deepEqual([cancelled.said, cancelled.again], ['Cancelled. You were not charged and saw no numbers.', true])
  // What was charged is the backend's figure, never this page's belief.
  assert.match(step(ended({ status: 'failed', cost: 1.3 }))!.said!, /You were charged 1\.3 coins\.$/)
  // Another variant is kept since: the first time it asks is not "again".
  const moved = step({ ...ended({ status: 'cancelled' }), ask: { ...ASK, variant_id: 'v001' } }, 'v001')!
  assert.deepEqual([moved.said, moved.again], ['The hold-out of v3 was cancelled. You were not charged and saw no numbers.', false])
})

test('opened: the first figures at once, what they cost, and that the months count as seen', () => {
  const h = read(OPENED)
  assert.equal(step(OPENED)!.said, 'The hold-out gave its numbers: return after costs +4.1%, 1.2 points behind the benchmark. These months now count as seen.')
  // Only for the variant they are of: another one of the set reads whose they are, and no figure.
  assert.equal(step(OPENED, 'v001')!.said, 'The hold-out of v3 gave its numbers. These months now count as seen.')
  // The run whose variants are gone has no other page for them.
  assert.equal(step(OPENED, null)!.said, 'The hold-out of v3 gave its numbers: return after costs +4.1%, 1.2 points behind the benchmark. These months now count as seen.')
  // A plan that is not served the numbers, or figures the run could not give.
  assert.equal(step({ ...OPENED, results: null })!.said, 'The hold-out gave its numbers. These months now count as seen.')
  assert.equal(step({ ...OPENED, results: { ...NUMBERS, metrics: { net_return: null, sharpe: null } } })!.said, 'The hold-out gave its numbers. These months now count as seen.')
  assert.equal(step(OPENED)!.next, null)
  assert.equal(openedCost(h, COINS), '1.3 coins')
  assert.equal(line(h), 'Opened')
  // Stored numbers opened free: no job, no cost, and nothing more to ask.
  const free = { ...OPENED, job: null }
  assert.deepEqual([openedCost(read(free), COINS), step(free)!.said, step(free)!.ask], [null, 'The hold-out is open: return after costs +4.1%, 1.2 points behind the benchmark. These months now count as seen.', null])
  // Opened after an ask of another variant ended without numbers: this variant's page says its own.
  assert.match(step({ ...OPENED, job: { ...JOB, variant_id: 'v001', status: 'failed', cost: 0 } })!.said!, /^The hold-out is open: /)
  // The numbers are of one variant of the run: a sibling, or another run, never reads them as its own.
  assert.deepEqual([ownOpening(h, RUN, 'v003'), ownOpening(h, RUN, 'v001'), ownOpening(h, OTHER_RUN, 'v003')], [true, false, false])
  // Expired since: the numbers stay, and "run it again" is not said under them.
  for (const variant of ['v003', null]) assert.equal(step({ ...OPENED, ask_unavailable: 'results_expired' }, variant)!.next, null)
  assert.equal(ownOpening(h, RUN, null), true)
})

test('a warning says how often these months were opened, and stops nothing', () => {
  const LUCK = 'Each look makes a good number easier to get by luck.'
  assert.equal(looksLine(read({ ...STEP, looks: 2 })), `These months were opened 2 times. ${LUCK}`)
  assert.equal(looksLine(read({ ...STEP, looks: 1 })), `These months were opened 1 time. ${LUCK}`)
  for (const body of [STEP, { ...STEP, looks: null }, TODAY]) assert.equal(looksLine(read(body)), null)
  // Beside the button, and in the dialog: the number says already that the months were seen.
  const seen = step({ ...STEP, seen_before: true, looks: 2 })!
  assert.equal(seen.said, 'Kept apart.')
  assert.equal(seen.next, `These months were opened 2 times. ${LUCK} It takes about 20 minutes. You can ask until Jan 3, 2027, 10:00 UTC.`)
  assert.deepEqual([seen.ask?.cost, seen.again], [1.3, false])
  // Only where this variant is offered it.
  const other = step({ ...STEP, seen_before: true, looks: 2 }, 'v001')!
  assert.equal(`${other.said} ${other.next}`, 'Kept apart. Seen before: you have already seen results on some of these dates. Only the kept variant, v3, can run it.')
})

test('each variant has its own hold-out: its page has its own numbers, and the kept one can still ask', () => {
  const FIRST = { opened: { ...OPENING, variant_id: 'v001', opened_at: '2026-12-27T09:33:00+00:00' }, results: { ...NUMBERS, variant_id: 'v001', metrics: { net_return: 2, excess_points: 0.5 } } }
  const both = read({ ...OPENED, looks: 2, others: [FIRST] })
  assert.deepEqual([both.looks, both.others?.length, both.others?.[0].results?.tradingDays], [2, 1, 250])
  const swapped = ofVariant(both, 'v001')
  assert.deepEqual([swapped.opened?.variantId, swapped.results?.metrics.netReturn, swapped.others?.map((o) => o.opened.variantId)], ['v001', 2, ['v003']])
  assert.deepEqual([ownOpening(both, RUN, 'v001'), ownOpening(swapped, RUN, 'v001')], [false, true])
  for (const variant of ['v003', 'v002', null]) assert.equal(ofVariant(both, variant), both)
  // The log has both, oldest first, whichever variant is on the page.
  for (const h of [both, swapped]) assert.deepEqual(openings(h).map((o) => o.opened.variantId), ['v001', 'v003'])
  // Another variant opened them and this one is kept since: the results stay, and it can be asked for.
  const later = { ...STEP, ...FIRST, status: 'opened', reason: 'opened_once', looks: 1, others: [], ask: ASK, job: { ...JOB, variant_id: 'v001', status: 'completed' } }
  const kept = step(later)!
  assert.equal(kept.said, 'The hold-out of v1 gave its numbers. These months now count as seen.')
  assert.match(kept.next!, /^These months were opened 1 time\. .* It takes about 20 minutes\./)
  assert.deepEqual([kept.ask?.variantId, kept.again], ['v003', false])
  // The page of the one that is open has its numbers, and no word on the button of another.
  const first = step(later, 'v001')!
  assert.match(first.said!, /return after costs \+2\.0%/)
  assert.deepEqual([first.next, first.elsewhere, first.ask], [null, null, null])
  // Open, and offered again by the backend: the numbers stay and the button asks again.
  const again = step({ ...OPENED, looks: 1, ask: ASK })!
  assert.match(again.said!, /^The hold-out gave its numbers: /)
  assert.deepEqual([again.ask?.cost, again.again], [1.3, true])
})

test('looks and the other variants are read alone: absent stays absent, and a misfit costs nothing else', () => {
  for (const key of ['looks', 'others']) assert.equal(key in read(OPENED), false, key)
  for (const looks of ['2', -1, 1.5]) assert.equal(read({ ...OPENED, looks }).looks, null, String(looks))
  for (const others of [null, 'x', [{}], [{ opened: { ...OPENING, opened_at: 'then' }, results: NUMBERS }]]) assert.deepEqual(read({ ...OPENED, others }).others, [], JSON.stringify(others))
  assert.deepEqual(read({ ...OPENED, others: [{ opened: OPENING, results: { ...NUMBERS, metrics: 'x' } }] }).others?.map((o) => o.results), [null])
  // An older backend answers with the opening of another run, or of a deleted one: this run has not opened its own.
  for (const test_id of [OTHER_RUN, null]) {
    const h = read({ ...OPENED, opened: { ...OPENING, test_id }, results: null, seen_before: true })
    assert.deepEqual([h.status, h.opened, h.results, h.seenBefore, line(h)], ['sealed', null, null, true, '12 months kept apart · not opened'])
  }
})

test('every reason that stops the ask has its words, and one this page does not know is said as such', () => {
  const why = (reason: string, set = true) => step({ ...STEP, ask: null, ask_unavailable: reason }, 'v003', set)!.next
  const said: Record<string, string> = {
    read_only_role: 'Your role can only read.',
    results_expired: 'The data of this test no longer exists. Run the test again.',
    run_not_completed: 'The run has not finished.',
    internal_plan_required: 'The hold-out needs the internal plan.',
    variant_not_kept: 'Keep one variant to run its hold-out.',
    holdout_results_missing: 'The stored hold-out has no scored day and cannot be repeated.',
    run_not_repeatable: 'This test can no longer be repeated as it was. Run the test again.',
    holdout_running: 'A hold-out of this test waits or runs.',
  }
  for (const [reason, text] of Object.entries(said)) assert.equal(why(reason), text, reason)
  assert.equal(why('variant_not_kept', false), 'Keep this variant to run its hold-out.')
  assert.equal(why('a_code_nobody_sends'), 'It can’t be asked for now, for a reason this page can’t read.')
})

test('"still charged" is said only of a run that paid inside its main test, and is history once it is asked for apart', () => {
  const paid = { ...TIMEOUT }
  assert.equal(noNumbersText(read({ ...TODAY, not_scored: [paid] }), 'v003', true), 'The time limit was reached before the work was done. The main results are complete. The hold-out was still charged.')
  // The receipt says who paid: a backend put back to before the step answers the same row for runs that never did.
  const cost = (key: string) => ({ key, label: 'A line', amount: 1, note: null })
  assert.deepEqual([paidInRun({ lines: [cost('training'), cost('holdout')] }), paidInRun({ lines: [cost('training')] }), paidInRun(null)], [true, false, false])
  assert.equal(noNumbersText(read({ ...TODAY, not_scored: [{ ...paid, failure_code: null, failure_stage: null, unavailable: { failure_reason: 'not_recorded' } }] }), 'v003', false), 'The reason was not recorded. The main results are complete.')
  assert.equal(noNumbersText(read(STEP), 'v003', true), null)
  assert.equal(noNumbersText(read(ended({ status: 'failed', failure: TIMEOUT })), 'v003', true), null)
  assert.doesNotMatch(step(ended({ status: 'failed', failure: TIMEOUT }))!.said!, /still/)
  // It can be asked for at the new price; the block keeps the old charge and says nothing twice.
  const again = { ...STEP, not_scored: [paid] }
  assert.match(noNumbersText(read(again), 'v003', true)!, /still charged/)
  assert.deepEqual([step(again)!.said, step(again)!.ask?.cost], [null, 1.3])
  assert.equal(line(read(again)), 'No hold-out numbers')
  const asked = { ...withJob({}), not_scored: [paid] }
  assert.equal(noNumbersText(read(asked), 'v003', true), 'An earlier hold-out, inside the main test, gave no numbers and was charged.')
  assert.equal(noNumbersText(read(asked), 'v003', false), 'An earlier hold-out, inside the main test, gave no numbers.')
  assert.equal(line(read(asked)), 'Running')
  assert.equal(line(read({ ...OPENED, not_scored: [paid] })), 'Opened')
})

test('the phone line, and the line beside "Keep this variant", say what runs', () => {
  assert.equal(line(read(withJob({ status: 'queued' }))), 'Waiting to start')
  assert.equal(line(read(withJob({}))), 'Running')
  assert.equal(keepMeanwhile(read(withJob({})), 'v001'), 'The hold-out of v3 is running and stays with v3.')
  assert.equal(keepMeanwhile(read(withJob({ status: 'queued' })), 'v001'), 'The hold-out of v3 is waiting to start and stays with v3.')
  assert.equal(keepMeanwhile(read(withJob({ cancel_requested: true })), 'v001'), 'The hold-out of v3 is being cancelled and stays with v3.')
  // Its own variant, or nothing that runs: no line.
  for (const [body, variant] of [[withJob({}), 'v003'], [STEP, 'v001'], [TODAY, 'v001'], [ended({ status: 'cancelled' }), 'v001']] as const) assert.equal(keepMeanwhile(read(body), variant), null)
})

test('a run whose results expired shows its hold-out when it has one to show', () => {
  assert.equal(outlivesResults(read(withJob({}))), true)
  assert.equal(outlivesResults(read(OPENED)), true)
  assert.equal(outlivesResults(read({ ...STEP, ask: null, ask_unavailable: 'results_expired' })), false)
  // Today's backend keeps the opening and not its numbers: the page stays as it is.
  const today = { ...TODAY, status: 'opened', reason: 'opened_once', opened: OPENING }
  assert.equal(outlivesResults(read(today)), false)
  assert.equal(outlivesResults(read({ ...today, results: { variant_id: 'v003', trading_days: 250, metrics: {} } })), true)
  assert.equal(outlivesResults(read(TODAY)), false)
})

test('the page is read again only when the hold-out stands elsewhere', () => {
  const mark = (body: unknown) => stepMark(read(body))
  assert.equal(mark(withJob({})), mark({ ...withJob({}), job: { ...JOB, cost: 1.3 } }))
  for (const other of [withJob({ status: 'queued' }), withJob({ cancel_requested: true }), withJob({ id: RUN }), ended({ status: 'failed' }), OPENED, STEP]) assert.notEqual(mark(withJob({})), mark(other))
})

/* ---------- asking ---------- */

test('the price is shown to its last decimal, since it is the one sent back', () => {
  assert.deepEqual([1.3, 1, 0.125, 12.4, 12, 1.2999999999999998].map((x) => exactPrice(x, COINS)), ['1.3 coins', '1 coin', '0.125 coins', '12.4 coins', '12 coins', '1.3 coins'])
  assert.deepEqual([20, 60, 1210, 5340, 5400, 9000].map(aboutTime), ['about 1 minute', 'about 1 minute', 'about 20 minutes', 'about 89 minutes', 'about 1.5 hours', 'about 2.5 hours'])
  assert.equal(askPrice(1.3, read(STEP).ask!, COINS), '1.3 coins and takes about 20 minutes')
  assert.equal(askPrice(1.4, { ...read(STEP).ask!, estimatedSeconds: null }, COINS), '1.4 coins')
})

test('before paying, the person reads the months, that numbers show at the end, the newest program and that none cost nothing', () => {
  const facts = (body: unknown) => askFacts(read(body), read(body).ask!)
  assert.deepEqual(facts(STEP), [
    'Months kept apart: Dec 25, 2025 – Dec 24, 2026.',
    'The numbers show when it ends, and these months then count as seen.',
    'It uses the newest version of the program, which may not be the one your test used.',
    'If it gives no numbers, you are not charged.',
    'The data of this test is kept until Jan 3, 2027, 10:00 UTC. After that it can’t be asked for again.',
  ])
  // Opened before, in this run or in another: how often, in the place of "seen before".
  assert.equal(facts({ ...STEP, seen_before: true, looks: 3 })[1], 'These months were opened 3 times. Each look makes a good number easier to get by luck.')
  assert.doesNotMatch(facts({ ...STEP, seen_before: true, looks: 3 }).join(' '), /Seen before/)
  // The data can go: that it can be asked again is never promised.
  assert.doesNotMatch(facts(STEP).join(' '), /can ask again/)
  assert.equal(facts({ ...STEP, ask: { ...ASK, until: null } }).at(-1), 'If it gives no numbers, you are not charged.')
  assert.equal(facts({ ...STEP, seen_before: true })[1], 'Seen before: you have already seen results on some of these dates.')
  assert.doesNotMatch(facts(STEP).join(' '), /once only|only once|opens once/i)
})

test('every refusal says that nothing was charged, and only a changed price can be pressed again', () => {
  const refused = (reason: string, cost: number | null = null) => askRefused({ outcome: 'refused', reason: reason as never, cost }, COINS)
  assert.deepEqual(refused('price_not_confirmed', 1.4), { text: 'The price is now 1.4 coins. You were not charged.', again: true, cost: 1.4 })
  assert.equal(refused('price_not_confirmed').again, false)
  for (const reason of HOLDOUT_REFUSALS) {
    const said = refused(reason, reason === 'price_not_confirmed' ? 1.4 : null)
    assert.match(said.text, /You were not charged\.$/, reason)
    assert.equal(said.again, reason === 'price_not_confirmed', reason)
  }
  assert.equal(refused('holdout_running').text, 'Another hold-out of this test is waiting or running. You were not charged.')
  assert.deepEqual(askFailed({ code: 'quota', reason: 'quota_exhausted' }), { text: 'Not enough allowance left. You were not charged.', again: false })
  assert.equal(askFailed({ code: 'quota', reason: 'storage_held_by_runs' }).text, 'Runs in progress hold the storage. You were not charged.')
  assert.equal(askFailed({ code: 'quota', reason: null }).text, 'Not enough allowance left. You were not charged.')
  for (const code of ['forbidden', 'rate-limited', 'invalid'] as const) assert.match(askFailed({ code, reason: null }).text, /not charged/, code)
  assert.equal(askFailed({ code: 'unauthenticated', reason: null }).signIn, true)
})

test('a lost answer says that it may have started, and what the page has read since', () => {
  assert.deepEqual(askFailed({ code: 'upstream', reason: null }), { text: 'No answer came back, so it may have started. This page is reading it again. Asking again never charges twice.', again: true, lost: true })
  // A server in between can say "not available" after the request went through: nothing is said of a charge.
  assert.deepEqual(askFailed({ code: 'unavailable', reason: null }), { text: 'The service is not available now, so it may or may not have started. This page is reading it again. Asking again never charges twice.', again: true, lost: true })
  for (const code of ['quota', 'forbidden', 'unauthenticated', 'rate-limited', 'invalid'] as const) assert.equal(askFailed({ code, reason: null }).lost, undefined, code)
  assert.deepEqual(lostRead(null), { text: 'This page read it again, and nothing has started so far. Asking again never charges twice.', again: true, lost: true })
  assert.deepEqual([lostRead('signed-out').again, lostRead('signed-out').signIn, lostRead('gone').again], [false, true, false])
  for (const said of [askFailed({ code: 'upstream', reason: null }), askFailed({ code: 'unavailable', reason: null }), lostRead(null), lostRead('signed-out'), lostRead('gone')]) assert.doesNotMatch(said.text, /not charged/)
})

/* ---------- the figures ---------- */

/** Every name finance-research-orchestrator `platform_holdout.metrics` sends, whole and in its order. One added there is added here, and fails until it has a unit. */
const WORKER_NAMES = [
  'total_return', 'annualized_return', 'annualized_volatility', 'sharpe', 'sortino', 'max_drawdown', 'hit_rate_daily', 'avg_gross_exposure', 'avg_turnover', 'total_cost',
  'counted_without_prediction', 'days_rule', 'net_return', 'benchmark_total_return', 'excess_return', 'benchmark_return', 'excess_points',
]
/** The counts of days that go with them: said beside the figures, never as one. */
const COUNTS = ['counted_without_prediction', 'days_rule']
const RATIOS = ['Sharpe', 'Sortino']

test('every figure of a hold-out has its unit, and the one sent twice is shown once', () => {
  const sent = { total_return: -0.15, annualized_return: -0.1507, annualized_volatility: 0.2134, sharpe: -0.62, sortino: -0.81, max_drawdown: -0.1932, hit_rate_daily: 0.46, avg_gross_exposure: 1, avg_turnover: 0.0412, total_cost: 0.0053, counted_without_prediction: 4, days_rule: 2, net_return: -15.0021, benchmark_total_return: -0.0258, excess_return: -0.1242, benchmark_return: -2.58, excess_points: -12.42 }
  assert.deepEqual(Object.keys(sent), WORKER_NAMES)
  const rows = sealedMetricRows(read({ ...OPENED, results: { ...NUMBERS, metrics: sent } }).results!)
  assert.deepEqual(rows.map((r) => [r.name, r.text]), [
    ['Return after costs', '−15.0%'], ['Sharpe', '−0.62'], ['Points ahead', '−12.4 pts'], ['Worst fall', '−19.3%'], ['Benchmark return', '−2.6%'], ['Annualized return', '−15.1%'],
    ['Annualized volatility', '21.3%'], ['Sortino', '−0.81'], ['Daily hit rate', '46.0%'], ['Average gross exposure', '100.0%'], ['Average daily turnover', '4.1%'], ['Total cost', '0.53%'],
  ])
  assert.ok(rows.every((r) => r.unit && (RATIOS.includes(r.name) || /(%| pts)$/.test(r.text!))))
  // Each name alone too: none falls through to a figure without a unit, in either of the two ways it can be written.
  for (const name of WORKER_NAMES.filter((n) => !COUNTS.includes(n))) {
    for (const key of [name, Object.keys(camelizeKeys({ [name]: 1 }) as object)[0]]) {
      const [row, ...rest] = sealedMetricRows({ variantId: 'v003', tradingDays: 250, metrics: { [key]: 0.1 } })
      assert.deepEqual([row.unit, row.key, rest.length], [true, key, 0], key)
    }
  }
  for (const name of COUNTS) assert.deepEqual(sealedMetricRows({ variantId: 'v003', tradingDays: 250, metrics: { [name]: 1 } }), [])
  // The fixtures send the worker's whole list, so that a page of the examples shows what a real one does.
  assert.deepEqual(Object.keys(workerFigures({ net: 4, points: 1, sharpe: 1 })).sort(), Object.keys(camelizeKeys(sent) as object).filter((key) => !['countedWithoutPrediction', 'daysRule'].includes(key)).sort())
})

test('a figure sent on one scale reads the same as on the other, and one without a value or a known name says so', () => {
  const rows = (metrics: Record<string, number | null>) => sealedMetricRows({ variantId: 'v003', tradingDays: 250, metrics })
  assert.equal(rows({ totalReturn: 0.041 })[0].text, rows({ netReturn: 4.1 })[0].text)
  assert.equal(rows({ excessReturn: 0.012 })[0].text, '+1.2 pts')
  // One of the two without a value: the other stands. Both without: one row, not recorded.
  assert.deepEqual(rows({ netReturn: null, totalReturn: 0.041 }).map((r) => [r.key, r.text]), [['totalReturn', '+4.1%']])
  assert.deepEqual(rows({ netReturn: null, totalReturn: null }).map((r) => [r.name, r.value, r.text]), [['Return after costs', null, null]])
  // Nothing rounds to a signed zero.
  assert.equal(rows({ netReturn: -0.04 })[0].text, '0.0%')
  // A new name keeps its own, at the end, and the page does not guess its unit.
  assert.deepEqual(rows({ sharpe: 1, tail_ratio: 0.00321 }).map((r) => [r.name, r.text, r.unit]), [['Sharpe', '1.00', true], ['Tail ratio', '0.00321', false]])
  assert.equal(firstFigures({ variantId: 'v003', tradingDays: 250, metrics: { netReturn: 4.1, excessPoints: 0 } }), 'return after costs +4.1%, 0.0 points ahead of the benchmark')
  assert.equal(firstFigures({ variantId: 'v003', tradingDays: 250, metrics: { netReturn: 4.1 } }), 'return after costs +4.1%')
  assert.deepEqual([firstFigures(null), firstFigures({ variantId: 'v003', tradingDays: 250, metrics: { sharpe: 1 } })], [null, null])
})

type Call = { url: string; method: string; body: unknown }
function backend(answer: (call: Call) => [number, unknown]) {
  const calls: Call[] = []
  const fetcher = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = new URL(String(input))
    const call = { url: url.pathname + url.search, method: init?.method ?? 'GET', body: init?.body === undefined ? undefined : JSON.parse(String(init.body)) }
    calls.push(call)
    const [status, body] = answer(call)
    return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
  }) as typeof fetch
  const request = createPlatformClient({ baseUrl: 'http://localhost', getToken: async () => 'token', fetcher })
  const Ctor = BackendSource as unknown as new (session: unknown) => BackendSource
  return { src: new Ctor({ request, account: { id: ACCOUNT }, clerkUserId: 'user_x', userId: ACCOUNT }), calls }
}
const bff = (source: unknown, request: Partial<BffRequest> & Pick<BffRequest, 'method' | 'parts'>) => handleModelLabRequest(source as never, { body: undefined, idempotencyKey: null, ...request })
const OPEN = ['tests', RUN, 'variants', 'v003', 'holdout', 'open']

test('the ask sends the price it showed, and nothing but the account where none was served', async () => {
  const { src, calls } = backend(() => [202, { created: true, hold_out: withJob({ status: 'queued' }) }])
  const asked = await bff(src, { method: 'POST', parts: OPEN, body: { cost: 1.3 } })
  assert.equal(asked.status, 200)
  assert.deepEqual([(asked.body as HoldOutOutcome).outcome, (asked.body as { created: boolean }).created, (asked.body as { holdOut: HoldOut }).holdOut.job?.status], ['asked', true, 'queued'])
  assert.deepEqual(calls, [{ url: `/v1/model-lab/tests/${RUN}/variants/v003/holdout/open`, method: 'POST', body: { account_id: ACCOUNT, cost: 1.3 } }])
  // Today's backend refuses a field it does not know, null included.
  const today = backend(() => [201, { created: true, hold_out: { ...TODAY, status: 'opened', reason: 'opened_once', opened: OPENING } }])
  const opened = await bff(today.src, { method: 'POST', parts: OPEN, body: {} })
  assert.equal((opened.body as HoldOutOutcome).outcome, 'opened')
  assert.deepEqual(today.calls[0].body, { account_id: ACCOUNT })
  for (const cost of [null, 0, -1, '1.3', Number.NaN]) assert.equal((await bff(today.src, { method: 'POST', parts: OPEN, body: { cost } })).status, 422, String(cost))
  assert.equal(today.calls.length, 1)
})

test('a refusal of the ask is an answer: the price now, another one running, a run that cannot be repeated', async () => {
  const refuse = async (detail: Record<string, unknown>) => (await bff(backend(() => [409, { detail: { not_scored: null, cost: null, ...detail } }]).src, { method: 'POST', parts: OPEN, body: { cost: 1.3 } })).body
  assert.deepEqual(await refuse({ reason: 'price_not_confirmed', cost: 1.4 }), { outcome: 'refused', reason: 'price_not_confirmed', notScored: null, cost: 1.4 })
  for (const reason of ['holdout_running', 'run_not_repeatable']) assert.deepEqual(await refuse({ reason }), { outcome: 'refused', reason, notScored: null })
  // The refusals of every run keep their own codes.
  const short = await bff(backend(() => [402, { detail: { reason: 'storage_held_by_runs' } }]).src, { method: 'POST', parts: OPEN, body: { cost: 1.3 } })
  assert.deepEqual([short.status, (short.body as { error: string }).error, (short.body as { reason: string }).reason], [402, 'quota', 'storage_held_by_runs'])
})

test('a hold-out is followed on its own route, and cancelled as any job of the platform', async () => {
  const { src, calls } = backend((call) => (call.method === 'GET' ? [200, withJob({})] : [200, { status: 'canceled', cancel_requested: true }]))
  assert.equal(((await bff(src, { method: 'GET', parts: ['tests', RUN, 'holdout'] })).body as HoldOut).job?.id, JOB_ID)
  assert.deepEqual((await bff(src, { method: 'POST', parts: ['holdouts', JOB_ID, 'cancel'] })).body, { status: 'cancelled', cancelRequested: true })
  assert.deepEqual(calls.map((c) => [c.method, c.url]), [['GET', `/v1/model-lab/tests/${RUN}/holdout?account_id=${ACCOUNT}`], ['POST', `/v1/research/jobs/${JOB_ID}/cancel?account_id=${ACCOUNT}`]])
  for (const answer of [{}, { status: 'gone', cancel_requested: true }, { status: 'running' }]) assert.equal((await bff(backend(() => [200, answer]).src, { method: 'POST', parts: ['holdouts', JOB_ID, 'cancel'] })).status, 502)
  assert.equal((await bff(src, { method: 'POST', parts: ['holdouts', 'v003', 'cancel'] })).status, 404)
})

/* ---------- the price before the test ---------- */

test('the quote says what the hold-out would cost later, apart from the total', () => {
  const holdout = { from: '2025-12-25', to: '2026-12-24', months: 12, least: 1.1, most: 1.6, seconds: 1210 }
  assert.deepEqual(holdOutLater({ holdout, unit: COINS }, true), {
    months: 'Months kept apart: Dec 25, 2025 – Dec 24, 2026. They are left out of this test’s results.',
    price: 'Hold-out, later and only if you ask: 1.1 to 1.6 coins for the variant you keep, about 20 minutes.',
  })
  assert.equal(holdOutLater({ holdout: { ...holdout, least: 1.6, seconds: null }, unit: COINS }, true)?.price, 'Hold-out, later and only if you ask: 1.6 coins for the variant you keep.')
  assert.equal(holdOutLater({ holdout, unit: COINS }, false)?.price, 'Their hold-out is a later step. It needs the internal plan.')
  for (const other of [undefined, null, 'x', { ...holdout, from: null }, { ...holdout, least: null }, { ...holdout, most: 0.5 }]) assert.equal(quoteHoldOut({ holdout: other as never }), null, JSON.stringify(other))
})

test('months are not kept when the quote says none are, and nothing is said of a draft it could not work out', () => {
  const lines = [{ key: 'training', label: 'A line', amount: 1, note: null }]
  const holdout = { from: '2025-12-25', to: '2026-12-24', months: 12, least: 1.1, most: 1.6, seconds: 1210 }
  assert.equal(holdOutNotKept({ lines, holdout }), false)
  assert.equal(holdOutNotKept({ lines, holdout: null }), true)
  assert.equal(holdOutNotKept({ lines, holdout: null, stageCountsUnavailable: 'draft_not_compiled' }), false)
  // A quote without the field is an older backend's: no line for it, no months.
  assert.equal(holdOutNotKept({ lines }), true)
})

/* ---------- the fixtures answer as the platform does ---------- */

const INTERNAL = { ...DEFAULT_FIXTURE_STATE, plan: 'internal', holdout: 'kept' } as const
let worlds = 0
/** A source on a world of its own, with a clock the test moves. */
function fixture(state: Partial<FixtureState>, world = `holdout-step-${worlds++}`, clock = { at: Date.parse('2026-12-28T09:00:00Z') }) {
  return { source: new FixtureSource({ ...INTERNAL, ...state }, worldNamed(world), () => clock.at), clock, world }
}
const single = async (source: FixtureSource) => (await source.getThesis(specId('winners'))).tests.find((t) => t.kind === 'single')!.id
/** The keys the platform's own answer has, at each depth where the shape is closed. */
const KEYS = { ask: Object.keys(camelizeKeys(ASK) as object).sort(), job: Object.keys(camelizeKeys(JOB) as object).sort(), holdOut: Object.keys(camelizeKeys({ ...STEP, looks: 0, others: [] }) as object).sort() }

test('fixtures: each state has the platform’s own fields, and one the page can read', async () => {
  for (const holdoutStep of HOLDOUT_STEPS) {
    const { source } = fixture({ holdoutStep })
    const id = await single(source)
    const h = (await source.getTestResults(id)).holdOut
    // Read again as an answer would be, so a shape the page refuses fails here.
    assert.doesNotThrow(() => parseHoldOut(h, id), holdoutStep)
    assert.deepEqual(parseHoldOut(h, id), h, holdoutStep)
    if (holdoutStep === 'absent') {
      assert.equal(servesStep(h), false)
      continue
    }
    assert.deepEqual(Object.keys(h).sort(), KEYS.holdOut, holdoutStep)
    if (h.ask) assert.deepEqual(Object.keys(h.ask).sort(), KEYS.ask, holdoutStep)
    if (h.job) assert.deepEqual(Object.keys(h.job).sort(), KEYS.job, holdoutStep)
    assert.ok(h.ask === null || h.askUnavailable === null, holdoutStep)
    // The light route answers with the same object.
    assert.deepEqual(await source.holdOut(await single(source)), h, holdoutStep)
  }
  await assert.rejects(fixture({}).source.holdOut(resultsId('set-1')), (e: unknown) => e instanceof ModelLabError && e.code === 'not-found')
})

test('fixtures: asked for, it runs apart, opens when it ends and is charged then', async () => {
  const { source, clock } = fixture({ holdoutStep: 'ask', engines: 'differ' })
  const id = await single(source)
  const left = async () => (await source.viewer()).quota.remaining
  const before = await left()
  assert.equal((await source.getTestResults(id)).holdOut.ask?.cost, HOLDOUT_PRICE)
  // Without the price, or with another one, nothing starts.
  for (const cost of [undefined, 1]) {
    const no = await source.openHoldOut(id, 'v001', cost)
    assert.deepEqual([no.outcome, no.outcome === 'refused' && no.reason, no.outcome === 'refused' && no.cost], ['refused', 'price_not_confirmed', HOLDOUT_PRICE])
  }
  const asked = await source.openHoldOut(id, 'v001', HOLDOUT_PRICE)
  assert.ok(asked.outcome === 'asked' && asked.created && asked.holdOut.job?.status === 'queued' && asked.holdOut.askUnavailable === 'holdout_running')
  const again = await source.openHoldOut(id, 'v001', HOLDOUT_PRICE)
  assert.ok(again.outcome === 'asked' && !again.created && again.holdOut.job?.id === asked.holdOut.job.id)
  clock.at += 3_000
  assert.equal((await source.holdOut(id)).job?.status, 'running')
  assert.equal(await left(), before)
  clock.at += 4_000
  const done = await source.holdOut(id)
  assert.deepEqual([done.status, done.job?.status, done.job?.cost, done.opened?.variantId, done.results?.enginesChanged], ['opened', 'completed', HOLDOUT_PRICE, 'v001', true])
  assert.ok(Math.abs(before! - (await left())! - HOLDOUT_PRICE) < 1e-6)
  const free = await source.openHoldOut(id, 'v001')
  assert.ok(free.outcome === 'opened' && !free.created)
})

test('fixtures: without numbers, or cancelled, nothing is charged and it can be asked again', async () => {
  const { source, clock } = fixture({ holdoutStep: 'ask', run: 'fail-time' })
  const id = await single(source)
  const before = (await source.viewer()).quota.remaining
  await source.openHoldOut(id, 'v001', HOLDOUT_PRICE)
  clock.at += 7_000
  const failed = await source.holdOut(id)
  assert.deepEqual([failed.status, failed.job?.status, failed.job?.cost, failed.job?.failure?.failureCode, failed.ask?.cost], ['sealed', 'failed', 0, 'timeout', HOLDOUT_PRICE])
  const second = await source.openHoldOut(id, 'v001', HOLDOUT_PRICE)
  assert.ok(second.outcome === 'asked' && second.created && second.holdOut.job?.id !== failed.job?.id)
  // Waiting, it ends at once; running, once its worker stops.
  assert.deepEqual(await source.cancelHoldOut(second.holdOut.job!.id), { status: 'cancelled', cancelRequested: false })
  const third = await source.openHoldOut(id, 'v001', HOLDOUT_PRICE)
  assert.ok(third.outcome === 'asked')
  clock.at += 3_000
  assert.deepEqual(await source.cancelHoldOut((await source.holdOut(id)).job!.id), { status: 'running', cancelRequested: true })
  clock.at += 2_000
  assert.equal((await source.holdOut(id)).job?.status, 'cancelled')
  assert.equal((await source.viewer()).quota.remaining, before)
  await assert.rejects(source.cancelHoldOut(RUN), (e: unknown) => e instanceof ModelLabError && e.code === 'not-found')
})

test('fixtures: a run that paid inside its main test has the line on its receipt, and one that did not has none', async () => {
  for (const [holdout, lines] of [['missing', 1], ['unpaid', 0], ['kept', 0]] as const) {
    const { source } = fixture({ holdoutStep: 'ask', holdout })
    const r = await source.getTestResults(await single(source))
    assert.equal(r.receipt!.lines.filter((l) => l.key === 'holdout').length, lines, holdout)
    assert.ok(Math.abs(r.receipt!.lines.reduce((sum, l) => sum + l.amount, 0) - r.receipt!.total) < 0.051, holdout)
    assert.equal(/charged/.test(noNumbersText(r.holdOut, 'v001', paidInRun(r.receipt)) ?? ''), lines === 1, holdout)
  }
})

test('fixtures: another run opened the same months, and this one still opens its own', async () => {
  const { source } = fixture({ holdoutStep: 'looked' })
  const id = await single(source)
  const h = (await source.getTestResults(id)).holdOut
  assert.deepEqual([h.status, h.looks, h.seenBefore, h.ask?.variantId], ['sealed', 2, true, 'v001'])
  assert.equal((await source.openHoldOut(id, 'v001', HOLDOUT_PRICE)).outcome, 'asked')
})

test('fixtures: a variant kept later opens its own on the same months, and the first one stays', async () => {
  const { source, clock } = fixture({ holdoutStep: 'sibling', detail: 'v2' })
  const set = resultsId('set-three')
  const before = (await source.getTestResults(set)).holdOut
  assert.deepEqual([before.opened?.variantId, before.results?.variantId, before.looks, before.others, before.ask?.variantId], ['v001', 'v001', 1, [], 'v002'])
  assert.equal((await source.openHoldOut(set, 'v002', HOLDOUT_PRICE)).outcome, 'asked')
  clock.at += 7_000
  const both = (await source.getTestResults(set)).holdOut
  assert.deepEqual([both.opened?.variantId, both.results?.variantId, both.looks, both.ask, both.askUnavailable], ['v002', 'v002', 2, null, null])
  assert.deepEqual(both.others?.map((o) => [o.opened.variantId, o.results?.variantId]), [['v001', 'v001']])
})

test('fixtures: a run that never asked, and its results went: only the reason is left to say', async () => {
  const { source } = fixture({ holdoutStep: 'gone' })
  const id = await single(source)
  const refused = await source.openHoldOut(id, 'v001', HOLDOUT_PRICE)
  assert.ok(refused.outcome === 'refused' && refused.reason === 'results_expired')
  const results = await source.getTestResults(id)
  assert.deepEqual([results.status, results.holdOut.job, results.holdOut.askUnavailable], ['expired', null, 'results_expired'])
  assert.equal(holdOutStep(results.holdOut, { runId: id, variantId: 'v001', set: false, unit: COINS })!.next, 'The data of this test no longer exists. Run the test again.')
})

test('fixtures: what stops the ask, in the platform’s order, and a price that changed', async () => {
  const why = async (state: Partial<FixtureState>, id?: string) => {
    const { source } = fixture({ holdoutStep: 'ask', ...state })
    const h = (await source.getTestResults(id ?? (await single(source)))).holdOut
    return [h.ask?.variantId ?? null, h.askUnavailable]
  }
  assert.deepEqual(await why({}), ['v001', null])
  assert.deepEqual(await why({ plan: 'pro' }), [null, 'internal_plan_required'])
  assert.deepEqual(await why({ holdout: 'other' }), [null, 'variant_not_kept'])
  assert.deepEqual(await why({ holdoutStep: 'running', plan: 'pro' }), [null, 'holdout_running'])
  assert.deepEqual(await why({}, resultsId('set-expired')), [null, 'results_expired'])
  const { source } = fixture({ holdoutStep: 'price' })
  const id = await single(source)
  const moved = await source.openHoldOut(id, 'v001', HOLDOUT_PRICE)
  assert.ok(moved.outcome === 'refused' && moved.reason === 'price_not_confirmed' && moved.cost === 1.4)
  assert.equal((await source.getTestResults(id)).holdOut.ask?.cost, 1.4)
  assert.equal((await source.openHoldOut(id, 'v001', 1.4)).outcome, 'asked')
  // Used up: refused as a run is.
  const spent = fixture({ holdoutStep: 'ask', credits: 'none' }).source
  await assert.rejects(spent.openHoldOut(await single(spent), 'v001', HOLDOUT_PRICE), (e: unknown) => e instanceof ModelLabError && e.code === 'quota' && e.reason === 'quota_exhausted')
})

test('fixtures: keeping another variant leaves the hold-out that runs with the first, and stored numbers open free', async () => {
  const { source } = fixture({ holdoutStep: 'running', detail: 'v2' })
  const set = resultsId('set-1')
  const before = await source.getTestResults(set)
  const running = before.holdOut.job!.variantId
  const next = before.variants.find((v) => v.id !== running && v.checks?.guards?.every((g) => g.state === 'holds'))!
  assert.equal((await source.keepVariant(set, next.id)).outcome, 'kept')
  const after = await source.getTestResults(set)
  assert.deepEqual([after.kept?.variantId, after.holdOut.job?.variantId], [next.id, running])
  const refused = await source.openHoldOut(set, next.id, HOLDOUT_PRICE)
  assert.ok(refused.outcome === 'refused' && refused.reason === 'holdout_running')
  const stored = fixture({ holdoutStep: 'stored' }).source
  const id = await single(stored)
  const opened = await stored.openHoldOut(id, 'v001')
  assert.ok(opened.outcome === 'opened' && opened.created && opened.holdOut.job === null)
  assert.equal(opened.holdOut.results?.enginesChanged, null)
})

test('fixtures: a run whose content expired keeps what was opened, and a job that goes on', async () => {
  const of = async (holdoutStep: HoldOutStepFixture) => (await fixture({ holdoutStep }).source.getTestResults(resultsId('set-expired'))).holdOut
  const running = await of('running')
  assert.deepEqual([running.job?.status, running.askUnavailable, outlivesResults(running)], ['running', 'holdout_running', true])
  const opened = await of('opened')
  assert.deepEqual([opened.status, opened.results?.tradingDays, outlivesResults(opened)], ['opened', 251, true])
  assert.equal(outlivesResults(await of('ask')), false)
  assert.equal(outlivesResults(await of('absent')), false)
})

test('fixtures: the price of a run leaves the hold-out out, by exactly its line', () => {
  const draft: SearchDraft = {
    sentence: DEFAULT_SENTENCE, assets: ['AAPL', 'MSFT', 'NVDA', 'COST', 'V'], rigor: 'standard', values: { ...defaultValues(), train: [504], test: [63], history: [4] }, families: ['Momentum'],
    diagnostics: { scout: false, decay: false, robust: false, lookahead: false }, holdout: { months: 12 }, reuseTestId: null, thesisId: null, registerCandidate: false,
  }
  const today = quoteDraft(draft, 1000, 'ok', 'Jan 1')
  const apart = quoteDraft(draft, 1000, 'ok', 'Jan 1', true)
  const line = today.lines.find((l) => l.key === 'holdout')!
  assert.equal('holdout' in today, false)
  assert.equal(apart.lines.some((l) => l.key === 'holdout'), false)
  assert.ok(Math.abs(today.total - line.amount - apart.total) < 1e-9)
  assert.deepEqual(Object.keys(apart.holdout!).sort(), ['from', 'least', 'months', 'most', 'seconds', 'to'])
  assert.equal(holdOutNotKept(apart), false)
  const short = quoteDraft({ ...draft, values: { ...draft.values, history: [3] } }, 1000, 'ok', 'Jan 1', true)
  assert.deepEqual([short.holdout, holdOutNotKept(short)], [null, true])
})
