import assert from 'node:assert/strict'
import test from 'node:test'
import { BackendSource, holdOutRefusal, keepRefusal, toModelLabError } from '../lib/model-lab/backend-source'
import { handleModelLabRequest } from '../lib/model-lab/bff'
import { labFetch } from '../lib/model-lab/client'
import { quoteStateId, refusalAction, refusalStateId } from '../lib/model-lab/composer-view'
import { ModelLabError } from '../lib/model-lab/contract'
import { CAPABILITIES_RICH } from '../lib/model-lab/fixtures/capabilities-rich'
import { CAPABILITIES_V1 } from '../lib/model-lab/fixtures/capabilities-v1'
import { DEFAULT_FIXTURE_STATE, FixtureSource } from '../lib/model-lab/fixtures/source'
import { LINK_REFUSALS } from '../lib/model-lab/draft-link'
import { KEEP_REFUSED } from '../lib/model-lab/guards'
import { HOLDOUT_REFUSED } from '../lib/model-lab/holdout'
import { PROPOSE_REFUSED, WITHDRAW_REFUSED } from '../lib/model-lab/models'
import { REMOVAL_REFUSED } from '../lib/model-lab/removals'
import { reasonText, reasonWord } from '../lib/model-lab/results'
import { REFUSED_STATE } from '../lib/model-lab/run-view'
import { RUN_SETTINGS_REFUSAL } from '../lib/model-lab/run-settings'
import { WHY } from '../lib/model-lab/test-periods'
import { DROPPED_REASON } from '../lib/model-lab/universes'
import { AUDIT_REASON_WORDS } from '../lib/model-lab/why-data'
import { PlatformError, createPlatformClient } from '../lib/platform-client'
import { stateCopy, type StateId } from '../lib/state-copy'

/*
 * finance-backend sends a closed code for every missing value and every refusal, and this site has the
 * words. The whole list is `vocabulary.reasons` of the capabilities (its `app/model_lab_reasons.py`),
 * copied here with the rest of the catalogue: a new code without words fails this file.
 */
const served = (caps: unknown) => (caps as { vocabulary: { reasons: Record<string, string[]> } }).vocabulary.reasons
const REASONS = served(CAPABILITIES_V1)

/** What a refused Run opens, per served code: its own entry, or the general one where that says all there is to say. */
const RUN: Readonly<Record<string, readonly [402 | 403 | 422, StateId]>> = {
  quota_exhausted: [402, 'lab.composer.refused.quota'],
  internal_cap_exhausted: [402, 'lab.composer.refused.internal_cap_exhausted'],
  storage_quota_exhausted: [402, 'lab.composer.refused.storage_quota_exhausted'],
  storage_held_by_runs: [402, 'lab.composer.refused.storage_held_by_runs'],
  run_exceeds_storage: [402, 'lab.composer.refused.run_exceeds_storage'],
  internal_research_permission_required: [403, 'lab.composer.refused.internal_research_permission_required'],
  research_plan_required: [403, 'lab.composer.refused.research_plan_required'],
  draft_invalid: [422, 'lab.composer.refused.invalid'],
  draft_blocked: [422, 'lab.composer.refused.invalid'],
  too_many_variants: [422, 'lab.composer.refused.too_many_variants'],
  duplicate_variants: [422, 'lab.composer.refused.duplicate_variants'],
}

/** Codes that say only that the reason is not known: the page says "The reason was not recorded." */
const NO_REASON = ['not_recorded', 'unknown']

/** Where each group's words are. A group this file does not name fails, like a code. */
const WORDS: Readonly<Record<string, (code: string) => boolean>> = {
  missing: (code) => reasonText(code) !== reasonText('a_code_nobody_sends'),
  audit: (code) => Object.hasOwn(AUDIT_REASON_WORDS, code),
  stopped: (code) => Object.hasOwn(WHY, code) || NO_REASON.includes(code),
  dropped: (code) => Object.hasOwn(DROPPED_REASON, code),
  refused_run: (code) => Object.hasOwn(RUN, code),
  refused_again: (code) => code === RUN_SETTINGS_REFUSAL,
  refused_view: (code) => Object.hasOwn(REFUSED_STATE, code),
  refused_link: (code) => LINK_REFUSALS.some((reason) => reason === code),
  refused_keep: (code) => Object.hasOwn(KEEP_REFUSED, code),
  refused_hold_out: (code) => Object.hasOwn(HOLDOUT_REFUSED, code),
  refused_proposal: (code) => Object.hasOwn(PROPOSE_REFUSED, code) || Object.hasOwn(WITHDRAW_REFUSED, code),
  refused_deletion: (code) => Object.hasOwn(REMOVAL_REFUSED, code),
}

test('every reason code the backend can send has words on this site', () => {
  assert.deepEqual(served(CAPABILITIES_RICH), REASONS)
  assert.deepEqual(Object.keys(REASONS).sort(), Object.keys(WORDS).sort())
  const without = Object.entries(REASONS).flatMap(([group, codes]) => codes.filter((code) => !WORDS[group](code)).map((code) => `${group}: ${code}`))
  assert.deepEqual(without, [])
  assert.ok(REASONS.missing.length > 150)
})

test('a reason is a few words and one sentence, never its code', () => {
  for (const code of REASONS.missing) {
    assert.ok(reasonWord(code).split(/\s+/).length <= 4, `${code}: ${reasonWord(code)}`)
    assert.match(reasonText(code), /^[A-Z0-9].*[.?]$/, code)
    assert.doesNotMatch(`${reasonWord(code)} ${reasonText(code)}`, /_/, code)
  }
  assert.deepEqual([reasonWord('too_many_predictions'), reasonText('too_many_predictions')], ['Not calculated', 'This run has too many predictions to compare with chance here.'])
})

/** A platform that answers one status and body, as `fetch` gives it. */
const answering = (status: number, body: unknown) => createPlatformClient({
  baseUrl: 'https://api.example.com', getToken: async () => 'fixture', fetcher: async () => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }),
})
const refusedRun = async (status: number, body: unknown): Promise<ModelLabError> => {
  try {
    await answering(status, body)('/model-lab/runs', { method: 'POST', body: {}, idempotencyKey: 'run-fixture-1' })
  } catch (error) {
    assert.ok(error instanceof PlatformError)
    return toModelLabError(error)
  }
  return assert.fail('not refused')
}

test('a refused Run says its own reason, from the answer of the platform to the words of the dialog', async () => {
  for (const [reason, [status, state]] of Object.entries(RUN)) {
    const error = await refusedRun(status, { detail: { reason } })
    assert.deepEqual([error.code, error.reason], [{ 402: 'quota', 403: 'forbidden', 422: 'invalid' }[status], reason])
    assert.equal(refusalStateId(error, null), state, reason)
    assert.match(stateCopy(state).description ?? '', /^Nothing was charged/)
  }
  // Storage is not an allowance: no plan and no date gives the space back, a deleted run or the end of one does.
  const full = await refusedRun(402, { detail: { reason: 'storage_quota_exhausted' } })
  assert.equal(refusalStateId(full, 'Dec 31'), 'lab.composer.refused.storage_quota_exhausted')
  assert.deepEqual(['storage_quota_exhausted', 'storage_held_by_runs', 'run_exceeds_storage', 'internal_cap_exhausted', 'quota_exhausted'].map((reason) => refusalAction({ code: 'quota', reason })), ['runs', 'runs', 'review', 'review', 'plans'])
  assert.equal(refusalStateId({ code: 'quota', reason: 'quota_exhausted' }, 'Dec 31'), 'lab.composer.refused.quota.dated')
  // A role is not a plan: only the reader without one is sent to the plans.
  assert.deepEqual(['internal_research_permission_required', 'research_plan_required', null].map((reason) => refusalAction({ code: 'forbidden', reason })), ['runs', 'plans', 'plan'])
  // Less than this run needs is not nothing: no title says that all is used, and only what stored runs hold asks for a deletion.
  const words = (state: StateId) => { const { title, description } = stateCopy(state, { wait: 'on Dec 31' }); return `${title} ${description}` }
  for (const [status, state] of [...Object.values(RUN), [402, 'lab.composer.refused.quota.dated']] as const) {
    if (status === 402) assert.doesNotMatch(words(state), /used up|is full/, state)
    assert.equal(/delete/.test(words(state)), state === 'lab.composer.refused.storage_quota_exhausted', state)
  }
})

test('a member who only reads is told so, wherever the platform refuses the write', async () => {
  const detail = { reason: 'read_only_role' }
  assert.deepEqual(keepRefusal(detail), { outcome: 'refused', reason: 'read_only_role', guards: [] })
  assert.equal(holdOutRefusal(detail)?.outcome, 'refused')
  // A guard refusal without its guards is still not one this page can explain.
  assert.equal(keepRefusal({ reason: 'guard_does_not_hold' }), null)
  const session = { request: answering(403, { detail }), account: { id: '7c9e6679-7425-40de-944b-e07fc1f90ae7' } }
  const source = BackendSource.open(session as unknown as Parameters<typeof BackendSource.open>[0])
  const model = '3f2b8c1e-6d4a-4b7e-9c10-2a5d7e8f9b01-v002'
  assert.deepEqual(await source.proposeModel(model, { consentTextVersion: 'propose-v1', consentTextSha256: 'a'.repeat(64) }), { outcome: 'refused', reason: 'read_only_role' })
  assert.deepEqual(await source.withdrawModel(model), { outcome: 'refused', reason: 'read_only_role' })
  assert.deepEqual([KEEP_REFUSED, HOLDOUT_REFUSED, PROPOSE_REFUSED, WITHDRAW_REFUSED, REMOVAL_REFUSED].map((words) => (words as Record<string, string>).read_only_role), Array(5).fill('Your role can only read.'))
})

test('an older backend sends a sentence where the reason goes: the status alone decides, as before', async () => {
  for (const [status, detail, code] of [[402, 'Research allowance exhausted', 'quota'], [403, 'entitlement_required', 'forbidden'], [422, 'Invalid Model Lab draft', 'invalid'], [422, [{ loc: ['body'], msg: 'x' }], 'invalid']] as const) {
    const error = await refusedRun(status, { detail })
    assert.deepEqual([error.code, error.reason], [code, null])
    assert.equal(refusalStateId(error, null), `lab.composer.refused.${code}`)
  }
  // A code this site has no entry for reads as the status does, and nothing else in the body is taken for a code.
  assert.equal(refusalStateId(await refusedRun(402, { detail: { reason: 'something_new' } }), null), 'lab.composer.refused.quota')
  for (const reason of ['Not a code', 7, null, 'x'.repeat(65)]) assert.equal((await refusedRun(402, { detail: { reason } })).reason, null)
})

test('the reason crosses this site to the browser, and only when there is one', async () => {
  const answer = async (thrown: ModelLabError) => {
    const source = new FixtureSource(DEFAULT_FIXTURE_STATE)
    source.capabilities = async () => { throw thrown }
    return handleModelLabRequest(source, { method: 'GET', parts: ['capabilities'], body: undefined, idempotencyKey: null })
  }
  const refused = await answer(new ModelLabError('quota', null, 'storage_quota_exhausted'))
  assert.deepEqual([refused.status, (refused.body as { reason?: string }).reason], [402, 'storage_quota_exhausted'])
  assert.equal('reason' in ((await answer(new ModelLabError('quota'))).body as object), false)

  const real = globalThis.fetch
  const read = async (body: unknown): Promise<unknown> => {
    globalThis.fetch = async () => new Response(JSON.stringify(body), { status: 402 })
    try { return await labFetch('runs', { method: 'POST', body: {} }) } catch (error) { return error } finally { globalThis.fetch = real }
  }
  const error = (await read(refused.body)) as ModelLabError
  assert.ok(error instanceof ModelLabError)
  assert.deepEqual([error.code, error.reason], ['quota', 'storage_quota_exhausted'])
  assert.equal(((await read({ error: 'quota' })) as ModelLabError).reason, null)
})

test('a quote the draft itself is refused for offers no second try; any other failure does', () => {
  assert.equal(quoteStateId({ code: 'invalid', reason: 'too_many_variants' }), 'lab.composer.quote.refused.too_many_variants')
  for (const reason of ['draft_invalid', null, undefined]) assert.equal(quoteStateId({ code: 'invalid', reason }), 'lab.composer.quote.refused')
  for (const code of ['upstream', 'unavailable', 'rate-limited'] as const) assert.equal(quoteStateId({ code }), 'lab.composer.quote.failed')
  assert.deepEqual((['lab.composer.quote.refused', 'lab.composer.quote.refused.too_many_variants', 'lab.composer.quote.failed'] as const).map((id) => stateCopy(id).primary),
    ['See your choices', 'Change values', 'Try again'])
})
