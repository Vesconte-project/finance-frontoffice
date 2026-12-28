import assert from 'node:assert/strict'
import test from 'node:test'
import { BackendSource } from '../lib/model-lab/backend-source'
import { handleModelLabRequest, type BffRequest } from '../lib/model-lab/bff'
import { camelizeKeys } from '../lib/model-lab/case'
import { holdOutNotKept } from '../lib/model-lab/composer-board'
import { holdOutLater } from '../lib/model-lab/composer-view'
import { HOLDOUT_REFUSALS, ModelLabError, type HoldOut, type HoldOutOutcome } from '../lib/model-lab/contract'
import { resultsId } from '../lib/model-lab/fixtures/sets'
import { HOLDOUT_PRICE, HOLDOUT_STEPS, type HoldOutStepFixture } from '../lib/model-lab/fixtures/holdout-step'
import { quoteDraft } from '../lib/model-lab/fixtures/quote'
import { DEFAULT_FIXTURE_STATE, FixtureSource, worldNamed, type FixtureState } from '../lib/model-lab/fixtures/source'
import { specId } from '../lib/model-lab/fixtures/theses'
import { noNumbersText, ownOpening } from '../lib/model-lab/holdout'
import { aboutTime, askFacts, askFailed, askPrice, askRefused, exactPrice, holdOutLine, holdOutStep, keepMeanwhile, openedCost, outlivesResults, quoteHoldOut, servesStep, stepMark } from '../lib/model-lab/holdout-step'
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
const ASK = { variant_id: 'v003', stored: false, cost: 1.3, estimated_seconds: 1210, may_not_finish: false, until: '2027-01-03T10:00:00+00:00' }
const STEP = { ...TODAY, ask: ASK, ask_unavailable: null, job: null }
const STORED = { ...STEP, ask: { ...ASK, stored: true, cost: null, estimated_seconds: null, may_not_finish: null } }
const TIMEOUT = { variant_id: 'v003', failure_code: 'timeout', failure_stage: 'ml_run', failure_reason: null, unavailable: { failure_reason: 'not_a_training_failure' } }
const JOB = { id: JOB_ID, variant_id: 'v003', status: 'running', asked_at: '2026-12-28T09:12:44.120000+00:00', cancel_requested: false, cost: 1.3, failure: null }
const withJob = (patch: Record<string, unknown>) => ({ ...STEP, ask: null, ask_unavailable: 'holdout_running', job: { ...JOB, ...patch } })
const ended = (patch: Record<string, unknown>) => ({ ...STEP, job: { ...JOB, cost: 0, ...patch } })
const OPENING = { test_id: RUN, variant_id: 'v003', keep_index: 1, opened_by: ACCOUNT, opened_at: '2026-12-28T09:33:00+00:00', from: '2025-12-25', to: '2026-12-24', configurations_seen: 3, seen_before: false }
const NUMBERS = { variant_id: 'v003', trading_days: 250, metrics: { net_return: 4.1, sharpe: 0.8 }, engines_changed: false }
const OPENED = { ...STEP, status: 'opened', reason: 'opened_once', opened: OPENING, results: NUMBERS, ask: null, job: { ...JOB, status: 'completed' } }

const read = (body: unknown): HoldOut => parseHoldOut(camelizeKeys(body))
const step = (body: unknown, variantId: string | null = 'v003', set = true) => holdOutStep(read(body), { runId: RUN, variantId, set, unit: COINS })

/* ---------- reading ---------- */

test('the new fields are read as served, on their own and in the results', () => {
  const h = read(STEP)
  assert.deepEqual(h.ask, { variantId: 'v003', stored: false, cost: 1.3, estimatedSeconds: 1210, mayNotFinish: false, until: '2027-01-03T10:00:00+00:00' })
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
  assert.equal(holdOutLine(h, 'v003'), '12 months kept apart · not opened')
  assert.equal(holdOutLine(opened, 'v003'), 'Opened')
  assert.equal(holdOutLine(read({ status: 'not_available', reason: 'not_requested', applied: false }), 'v003'), 'No hold-out in this run')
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
})

/* ---------- what each state says ---------- */

test('before it is asked: the months, what it costs and until when, and no line for what is not known', () => {
  const s = step(STEP)!
  assert.equal(s.said, 'Kept apart. This test has shown no numbers on these months.')
  assert.equal(s.next, 'It takes about 20 minutes. You can ask until Jan 3, 2027, 10:00 UTC.')
  assert.deepEqual([s.ask?.cost, s.again, s.job, s.elsewhere], [1.3, false, null, null])
  assert.equal(step({ ...STEP, ask: { ...ASK, until: null } })!.next, 'It takes about 20 minutes.')
  assert.equal(step({ ...STEP, ask: { ...ASK, until: null, estimated_seconds: null, may_not_finish: null } })!.next, null)
  assert.equal(step({ ...STEP, ask: { ...ASK, until: null, estimated_seconds: null, may_not_finish: true } })!.next, 'It may reach the time limit first; then it gives no numbers and costs nothing.')
  // Another run showed these dates: read before paying, on the page as in the dialog.
  assert.equal(step({ ...STEP, seen_before: true })!.said, 'Kept apart. Seen before: these dates were shown for the same stocks and rule.')
  // Another variant of the set is the kept one: its page has the button.
  const other = step(STEP, 'v001')!
  assert.deepEqual([other.ask, other.elsewhere, other.next], [null, 'v003', 'Only the kept variant, v3, can run it.'])
})

test('numbers an older run stored open free, and are never called unseen for sure', () => {
  const s = step(STORED)!
  assert.equal(s.said, 'Kept apart. Its numbers on these months are stored and not shown yet.')
  assert.equal(s.next, 'Opening them costs nothing. You can open them until Jan 3, 2027, 10:00 UTC.')
  assert.equal(s.ask?.stored, true)
  assert.equal(step({ ...STORED, seen_before: true })!.said, 'Kept apart. Its numbers on these months are stored and not shown yet. Seen before: these dates were shown for the same stocks and rule.')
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

test('opened: the numbers, what they cost, and that the months count as seen', () => {
  const h = read(OPENED)
  assert.equal(step(OPENED)!.said, 'The hold-out gave its numbers. These months now count as seen.')
  assert.equal(step(OPENED)!.next, null)
  assert.equal(openedCost(h, COINS), '1.3 coins')
  assert.equal(holdOutLine(h, 'v003'), 'Opened')
  // Stored numbers opened free: no job, no cost, and nothing more to ask.
  const free = { ...OPENED, job: null }
  assert.deepEqual([openedCost(read(free), COINS), step(free)!.said, step(free)!.ask], [null, null, null])
  // The numbers are of one variant of the run: a sibling, or another run, never reads them as its own.
  assert.deepEqual([ownOpening(h, RUN, 'v003'), ownOpening(h, RUN, 'v001'), ownOpening(h, OTHER_RUN, 'v003')], [true, false, false])
  // Expired since: the numbers stay, and "run it again" is not said under them.
  for (const variant of ['v003', null]) assert.equal(step({ ...OPENED, ask_unavailable: 'results_expired' }, variant)!.next, null)
  assert.equal(ownOpening(h, RUN, null), true)
})

test('every reason that stops the ask has its words, and one this page does not know is said as such', () => {
  const why = (reason: string, set = true) => step({ ...STEP, ask: null, ask_unavailable: reason }, 'v003', set)!.next
  const said: Record<string, string> = {
    read_only_role: 'Your role can only read.',
    results_expired: 'The data of this test no longer exists. Run the test again.',
    run_not_completed: 'The run has not finished.',
    internal_plan_required: 'The hold-out needs the internal plan.',
    holdout_already_opened: 'It was already opened for these stocks, rule and dates.',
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
  assert.equal(noNumbersText(read({ ...TODAY, not_scored: [paid] }), 'v003'), 'The time limit was reached before the work was done. The main results are complete. The hold-out was still charged.')
  assert.equal(noNumbersText(read(STEP), 'v003'), null)
  assert.equal(noNumbersText(read(ended({ status: 'failed', failure: TIMEOUT })), 'v003'), null)
  assert.doesNotMatch(step(ended({ status: 'failed', failure: TIMEOUT }))!.said!, /still/)
  // It can be asked for at the new price; the block keeps the old charge and says nothing twice.
  const again = { ...STEP, not_scored: [paid] }
  assert.match(noNumbersText(read(again), 'v003')!, /still charged/)
  assert.deepEqual([step(again)!.said, step(again)!.ask?.cost], [null, 1.3])
  assert.equal(holdOutLine(read(again), 'v003'), 'No hold-out numbers')
  const asked = { ...withJob({}), not_scored: [paid] }
  assert.equal(noNumbersText(read(asked), 'v003'), 'An earlier hold-out, inside the main test, gave no numbers and was charged.')
  assert.equal(holdOutLine(read(asked), 'v003'), 'Running')
  assert.equal(holdOutLine(read({ ...OPENED, not_scored: [paid] }), 'v003'), 'Opened')
})

test('the phone line, and the line beside "Keep this variant", say what runs', () => {
  assert.equal(holdOutLine(read(withJob({ status: 'queued' })), 'v003'), 'Waiting to start')
  assert.equal(holdOutLine(read(withJob({})), 'v003'), 'Running')
  assert.equal(keepMeanwhile(read(withJob({})), 'v001'), 'The hold-out of v3 is running and stays with v3. The variant you keep now can have its own only after it ends.')
  assert.equal(keepMeanwhile(read(withJob({ status: 'queued' })), 'v001'), 'The hold-out of v3 is waiting to start and stays with v3. The variant you keep now can have its own only after it ends.')
  assert.equal(keepMeanwhile(read(withJob({ cancel_requested: true })), 'v001'), 'The hold-out of v3 is being cancelled and stays with v3. The variant you keep now can have its own only after it ends.')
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
  assert.equal(askPrice(1.3, 1210, COINS), '1.3 coins and takes about 20 minutes')
  assert.equal(askPrice(1.3, null, COINS), '1.3 coins')
})

test('before paying, the person reads the months, that numbers show at the end, the newest program and that none cost nothing', () => {
  const facts = (body: unknown) => askFacts(read(body), read(body).ask!)
  assert.deepEqual(facts(STEP), [
    'Months kept apart: Dec 25, 2025 – Dec 24, 2026.',
    'The numbers show when it ends, and these months then count as seen.',
    'It uses the newest version of the program, which may not be the one your test used.',
    'If it gives no numbers, you are not charged and can ask again.',
  ])
  assert.equal(facts({ ...STEP, seen_before: true })[1], 'Seen before: these dates were shown for the same stocks and rule.')
  assert.ok(facts({ ...STEP, ask: { ...ASK, may_not_finish: true } }).includes('It may reach the time limit first; then it gives no numbers and costs nothing.'))
  assert.doesNotMatch(facts(STEP).join(' '), /once only|only once|opens once/i)
})

test('every refusal says that nothing was charged, and only a changed price can be pressed again', () => {
  const refused = (reason: string, cost: number | null = null) => askRefused({ outcome: 'refused', reason: reason as never, opened: null, cost }, COINS)
  assert.deepEqual(refused('price_not_confirmed', 1.4), { text: 'The price is now 1.4 coins. You were not charged.', again: true, cost: 1.4 })
  assert.equal(refused('price_not_confirmed').again, false)
  for (const reason of HOLDOUT_REFUSALS) {
    const said = refused(reason, reason === 'price_not_confirmed' ? 1.4 : null)
    assert.match(said.text, /You were not charged\.$/, reason)
    assert.equal(said.again, reason === 'price_not_confirmed', reason)
  }
  assert.equal(refused('holdout_running').text, 'Another hold-out of this test is running. You were not charged.')
  assert.deepEqual(askFailed({ code: 'quota', reason: 'quota_exhausted' }), { text: 'Not enough allowance left. You were not charged.', again: false })
  assert.equal(askFailed({ code: 'quota', reason: 'storage_held_by_runs' }).text, 'Runs in progress hold the storage. You were not charged.')
  assert.equal(askFailed({ code: 'quota', reason: null }).text, 'Not enough allowance left. You were not charged.')
  assert.deepEqual(askFailed({ code: 'upstream', reason: null }), { text: 'No answer came back. Asking again never charges twice.', again: true })
  for (const code of ['forbidden', 'rate-limited', 'unavailable', 'invalid'] as const) assert.match(askFailed({ code, reason: null }).text, /not charged/, code)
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
  const refuse = async (detail: Record<string, unknown>) => (await bff(backend(() => [409, { detail: { opened: null, not_scored: null, cost: null, ...detail } }]).src, { method: 'POST', parts: OPEN, body: { cost: 1.3 } })).body
  assert.deepEqual(await refuse({ reason: 'price_not_confirmed', cost: 1.4 }), { outcome: 'refused', reason: 'price_not_confirmed', opened: null, notScored: null, cost: 1.4 })
  for (const reason of ['holdout_running', 'run_not_repeatable']) assert.deepEqual(await refuse({ reason }), { outcome: 'refused', reason, opened: null, notScored: null })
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
    months: 'Months kept apart: Dec 25, 2025 – Dec 24, 2026. This test never reads them.',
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
const KEYS = { ask: Object.keys(camelizeKeys(ASK) as object).sort(), job: Object.keys(camelizeKeys(JOB) as object).sort(), holdOut: Object.keys(camelizeKeys(STEP) as object).sort() }

test('fixtures: each state has the platform’s own fields, and one the page can read', async () => {
  for (const holdoutStep of HOLDOUT_STEPS) {
    const { source } = fixture({ holdoutStep })
    const h = (await source.getTestResults(await single(source))).holdOut
    // Read again as an answer would be, so a shape the page refuses fails here.
    assert.doesNotThrow(() => parseHoldOut(h), holdoutStep)
    assert.deepEqual(parseHoldOut(h), h, holdoutStep)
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
