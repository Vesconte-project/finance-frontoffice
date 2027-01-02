import assert from 'node:assert/strict'
import test, { beforeEach } from 'node:test'
import { handleModelLabRequest, type BffRequest } from '../lib/model-lab/bff'
import { camelizeKeys } from '../lib/model-lab/case'
import { ModelLabError } from '../lib/model-lab/contract'
import { CONSENT, fixtureModelId } from '../lib/model-lab/fixtures/models'
import { DEFAULT_FIXTURE_STATE, FixtureSource, resetFixtureWorld } from '../lib/model-lab/fixtures/source'
import {
  PROPOSE_REFUSALS,
  PROPOSE_REFUSED,
  isModelId,
  parseCandidateReview,
  parseCandidates,
  parseConsent,
  parseModelCard,
  parseModels,
  parseProposeBody,
  parseShared,
  proposalState,
  proposeRefusal,
  withdrawRefusal,
  type Candidate,
  type CandidateList,
  type ConsentText,
  type ModelCard,
  type ProposeOutcome,
  type WithdrawOutcome,
} from '../lib/model-lab/models'

/*
 * F5.1: the frontoffice reads finance-backend's Phase 5 contract (`app/model_lab_models.py`,
 * #178, #183, #187) strictly. The wire samples below are snake_case, as the platform sends
 * them; the edge camelizes before parsing, exactly as `BackendSource.read` does.
 */

const TEST = '6f1c2a3b-4d5e-4f60-8a7b-9c0d1e2f3a4b'
const THESIS = '0a1b2c3d-4e5f-4a6b-8c7d-8e9f0a1b2c3d'
const CAND = '11111111-2222-4333-8444-555555555555'
const SHA = 'a'.repeat(64)
const wire = (value: unknown) => camelizeKeys(value)

const summaryWire = () => ({
  id: `${TEST}-v002`, thesis_id: THESIS, test_id: TEST, variant_id: 'v002',
  statement: 'Recent winners among my stocks keep rising over two weeks', mine: true,
  kept: { keep_index: 1, kept_by: 'user_1', kept_at: '2026-12-04T14:38:00Z' }, standing: true,
})

const holdOutWire = () => ({
  from: '2025-09-30', to: '2026-09-29', status: 'opened',
  opened: { test_id: TEST, variant_id: 'v002', keep_index: 1, opened_by: 'user_1', opened_at: '2026-12-04T15:00:00+00:00', from: '2025-09-30', to: '2026-09-29', configurations_seen: 2, seen_before: false },
  results: { trading_days: 250, metrics: { sharpe: 1.5, total_return: 0.04 } },
  claims: [
    { id: 'excess_after_costs', metric: 'excess_points', value: null, threshold: 0.0, comparison: 'gt', state: 'not_evaluated', reason: 'not_in_sealed_numbers' },
    { id: 'sharpe_above_chance', metric: 'sharpe', value: 1.5, threshold: 0.0, comparison: 'gt', state: 'holds', reason: null },
    { id: 'deflated_sharpe', metric: null, value: null, threshold: 0.95, comparison: 'gt', state: 'not_evaluated', reason: 'not_judged_on_hold_out' },
  ],
})

const candidateWire = (patch: Record<string, unknown> = {}) => ({
  id: CAND, model_id: `${TEST}-v002`, thesis_id: THESIS, test_id: TEST, variant_id: 'v002', name: 'Recent winners…',
  put_forward_by: 'user_1', put_forward_at: '2026-12-04T15:10:00Z',
  ledger: { trial_index_in_thesis: 3, set_size: 2, thesis: { completed: 4, failed: 0, counted_trials: 4 }, family: { completed: 6, failed: 1 } },
  hold_out: holdOutWire(), platform_models_kept: 7,
  consent: { text_version: 'propose-v1', text_sha256: SHA, report_id: `model-lab:${TEST}-v002:sha256:${SHA}` },
  status: 'proposed', withdrawn: null, review: 'waiting', decision: null, unavailable: { decision: 'backoffice_decision_not_built' },
  ...patch,
})

const nil = (source: string, reason: string) => ({ value: null, source, reason })
const run = `GET /v1/model-lab/tests/${TEST}/variants/v002`
const cardWire = (lines: Record<string, unknown> = {}) => ({
  ...summaryWire(),
  unavailable: { 'durable.benchmark_total': 'not_reported' },
  lines: {
    predicts: { value: { statement: 'x', sentence: { benchmark: 'market' }, assets: ['AAPL', 'MSFT'], label: 'outperform', rules: 'r' }, source: 's', reason: null },
    settings: { value: { model: 'gbm', conf: 55 }, source: 's', reason: null },
    intended_use: nil('none', 'not_recorded'),
    period: { value: { effective_start: '2021-01-04', effective_end: '2025-09-29', trading_days: 1190, entities: 2 }, source: 's', reason: null },
    snapshot: { value: { dataset_sha256: 'abc', dataset_cutoff: '2026-11-11', lifecycle_revision: 'r', event_data_cutoff: null }, source: 's', reason: null },
    out_of_sample: { value: { net_total: 0.21, gross_total: 0.24, cost_total: 0.03, benchmark_total: null, max_drawdown: -0.12, mean_exposure: 0.55, turnover_total: 41.2 }, source: 's', reason: null },
    intervals: nil(run, 'served_by_run_route'),
    weak_periods: nil(run, 'served_by_run_route'),
    drivers: nil(run, 'served_by_run_route'),
    trials: { value: { trial_index_in_thesis: 3, set_size: 2, thesis: { completed: 4, failed: 0 }, family: { completed: 6, failed: 1 }, unavailable: {} }, source: 's', reason: null },
    guards: { value: { version: 1, guards: [{ id: 'costs_charged', family: 'guard', state: 'holds', value: 0, threshold: 0, comparison: 'eq', scale: 'days', sample_size: 10, evidence: 'e', reason: null }] }, source: 's', reason: null },
    hold_out: { value: holdOutWire(), source: 's', reason: null },
    provenance: { value: { config_hash: 'c', seed: 42, engine_shas: { orchestrator: 'e' } }, source: 's', reason: null },
    lineage: { value: { thesis_version: 2, current_version: 3 }, source: 's', reason: null },
    candidate: nil('model_lab_candidates', 'not_put_forward'),
    report: { value: { id: `model-lab:${TEST}-v002:sha256:${SHA}`, sha256: SHA, lineage: { report_version: 1 } }, source: 's', reason: null },
    registry: nil('registry.model_versions', 'submit_to_live_not_built'),
    triggers: nil('none', 'not_built'),
    panels: nil('none', 'not_built'),
    ...lines,
  },
})

const refuses = (read: () => unknown) => assert.throws(read, (e: unknown) => e instanceof ModelLabError && e.code === 'upstream')

test('a model id is <test uuid>-vNNN, nothing else', () => {
  assert.ok(isModelId(`${TEST}-v002`))
  for (const bad of [TEST, `${TEST}-v2`, `${TEST}-v0002`, `${TEST.toUpperCase()}-v002`, `${TEST}-v002/propose`, `../${TEST}-v002`]) assert.equal(isModelId(bad), false, bad)
})

test('the models list reads the served rows and refuses a row whose id is not its test and variant', () => {
  const [m] = parseModels(wire({ models: [summaryWire()] }))
  assert.equal(m.id, `${TEST}-v002`)
  assert.equal(m.kept.keepIndex, 1)
  assert.equal(m.standing, true)
  refuses(() => parseModels(wire({ models: [{ ...summaryWire(), id: `${TEST}-v003` }] })))
  refuses(() => parseModels(wire({ models: [{ ...summaryWire(), standing: 'yes' }] })))
  refuses(() => parseModels(wire({ rows: [] })))
})

test('the card reads every line in the backend example, with no score', () => {
  const card = parseModelCard(wire(cardWire()))
  assert.equal(card.lines.outOfSample.value?.netTotal, 0.21)
  assert.equal(card.lines.period.value?.tradingDays, 1190)
  assert.equal(card.lines.holdOut.value?.status, 'opened')
  assert.equal(card.lines.holdOut.value?.opened?.configurationsSeen, 2)
  assert.deepEqual(card.lines.holdOut.value?.claims?.map((c) => c.state), ['not_evaluated', 'holds', 'not_evaluated'])
  assert.equal(card.lines.intervals.reason, 'served_by_run_route')
  assert.equal(card.lines.candidate.reason, 'not_put_forward')
  assert.equal(card.lines.report.value?.sha256, SHA)
  assert.equal(card.lines.guards.value?.guards[0].sampleSize, 10)
  assert.equal('score' in card, false)
})

test('the card is strict: a missing line without a reason, a value on a line not built, or a missing line refuses it', () => {
  refuses(() => parseModelCard(wire(cardWire({ intended_use: nil('none', '') }))))
  // A reason this site has no words for yet is still the line's reason: the page says "Not known", it does not break.
  assert.equal(parseModelCard(wire(cardWire({ intended_use: nil('none', 'brand_new_reason') }))).lines.intendedUse.reason, 'brand_new_reason')
  refuses(() => parseModelCard(wire(cardWire({ registry: { value: { version: 1 }, source: 's', reason: null } }))))
  refuses(() => parseModelCard(wire(cardWire({ period: { value: { effective_start: '2021-01-04' }, source: 's', reason: 'not_recorded' } }))))
  refuses(() => parseModelCard(wire(cardWire({ hold_out: { value: { ...holdOutWire(), status: 'peeked' }, source: 's', reason: null } }))))
  refuses(() => parseModelCard(wire(cardWire({ hold_out: { value: { ...holdOutWire(), status: 'sealed' }, source: 's', reason: null } }))))
  const lines = cardWire().lines as Record<string, unknown>
  delete lines.panels
  refuses(() => parseModelCard(wire({ ...cardWire(), lines })))
  refuses(() => parseModelCard(wire(cardWire({ extra: nil('x', 'not_built') }))))
})

test('every closed refusal of a proposal has a short sentence', () => {
  for (const reason of PROPOSE_REFUSALS) assert.ok(PROPOSE_REFUSED[reason].split(/\s+/).length <= 14, reason)
})

test('a candidate reads the owner proposal, consent and withdrawal; old put-forward fields are refused', () => {
  const { candidates, platform } = parseCandidates(wire({ candidates: [candidateWire()], platform: { models_kept: 7, candidates: 1 } }))
  assert.equal(candidates[0].putForwardAt, '2026-12-04T15:10:00Z')
  assert.equal(candidates[0].consent.textVersion, 'propose-v1')
  assert.equal(candidates[0].ledger.thesis?.completed, 4)
  assert.deepEqual(platform, { modelsKept: 7, candidates: 1 })
  const gone = parseCandidates(wire({ candidates: [candidateWire({ status: 'withdrawn', withdrawn: { withdrawn_by: 'user_1', withdrawn_at: '2026-12-05T10:00:00Z' } })], platform: { models_kept: 7, candidates: 0 } }))
  assert.equal(gone.candidates[0].withdrawn?.withdrawnAt, '2026-12-05T10:00:00Z')
  refuses(() => parseCandidates(wire({ candidates: [candidateWire({ status: 'withdrawn' })], platform: { models_kept: 7, candidates: 0 } })))
  refuses(() => parseCandidates(wire({ candidates: [candidateWire({ review: 'pending' })], platform: { models_kept: 7, candidates: 1 } })))
  refuses(() => parseCandidates(wire({ candidates: [{ id: CAND, thesis_id: THESIS, name: 'x', selected_by: 'You', selected_at: '2026-12-04T15:10:00Z', review: 'waiting', checks: [] }], platform: { models_kept: 7, candidates: 1 } })))
})

test('the review read carries the candidate, its card and a dashed difference against the active model', () => {
  const review = parseCandidateReview(wire({ candidate: candidateWire(), model: cardWire(), vs_active: nil('registry.deployment_heads', 'no_active_model'), platform: { models_kept: 7, candidates: 1 } }))
  assert.equal(review.vsActive.reason, 'no_active_model')
  assert.equal(review.model.id, review.candidate.modelId)
})

test('shared theses carry their standing model in percent, or null with a reason', () => {
  const [one, none] = parseShared(wire({ models: [
    { thesis_id: THESIS, statement: 's', shared_by: 'user_2', mine: false, shared_at: '2026-12-04T10:00:00Z', model_id: `${TEST}-v002`, return_after_costs: 21.0, benchmark_return: 18.0, unavailable: {} },
    { thesis_id: THESIS, statement: 's', shared_by: 'user_2', mine: false, shared_at: '2026-12-04T10:00:00Z', model_id: null, return_after_costs: null, benchmark_return: null, unavailable: { model_id: 'nothing_kept' } },
  ] }))
  assert.equal(one.returnAfterCosts, 21)
  assert.equal(none.modelId, null)
  refuses(() => parseShared(wire({ models: [{ thesis_id: THESIS, statement: 's', shared_by: 'u', mine: false, shared_at: 'x', model_id: null, return_after_costs: null, benchmark_return: null, unavailable: {} }] })))
})

test('the consent text, the propose body and the 409 reasons are closed', () => {
  assert.deepEqual(parseConsent({ version: 'propose-v1', text: 'I ask…', sha256: SHA }), { version: 'propose-v1', text: 'I ask…', sha256: SHA })
  refuses(() => parseConsent({ version: 'propose-v1', text: '', sha256: SHA }))
  refuses(() => parseConsent({ version: 'propose-v1', text: 'x', sha256: 'abc' }))
  assert.deepEqual(parseProposeBody({ consentTextVersion: 'propose-v1', consentTextSha256: SHA }), { consentTextVersion: 'propose-v1', consentTextSha256: SHA })
  for (const bad of [{}, { consentTextVersion: 'propose-v1' }, { consentTextVersion: 'propose-v1', consentTextSha256: 'x' }, { consentTextVersion: 'propose-v1', consentTextSha256: SHA, accountId: 'other' }])
    assert.throws(() => parseProposeBody(bad), (e: unknown) => e instanceof ModelLabError && e.code === 'invalid')
  assert.equal(proposeRefusal({ reason: 'consent_text_outdated' }), 'consent_text_outdated')
  assert.equal(proposeRefusal({ reason: 'owner_must_propose' }), null)
  assert.equal(proposeRefusal('holdout_not_opened'), null)
  assert.equal(withdrawRefusal({ reason: 'not_proposed' }), 'not_proposed')
  // The reader's role is a refusal of its own (403), never "try again".
  assert.deepEqual([proposeRefusal({ reason: 'read_only_role' }), withdrawRefusal({ reason: 'read_only_role' })], ['read_only_role', 'read_only_role'])
  assert.equal(withdrawRefusal({ reason: 'proposal_withdrawn' }), null)
})

test('only the owner of a model with a judged claim on its opened hold-out is offered Propose', () => {
  const card = parseModelCard(wire(cardWire()))
  assert.equal(proposalState(card), 'propose')
  assert.equal(proposalState({ ...card, mine: false }), 'not-owner')
  // An older backend names the opening of another model of the same months: this one has not opened its own.
  const older = parseModelCard(wire(cardWire({ hold_out: { value: { ...holdOutWire(), status: 'opened_by_another_model', results: null, claims: null }, source: 's', reason: null } })))
  assert.deepEqual([older.lines.holdOut.value?.status, older.lines.holdOut.value?.opened, proposalState(older)], ['sealed', null, 'not-ready'])
  const sealed = parseModelCard(wire(cardWire({ hold_out: { value: { from: '2025-09-30', to: '2026-09-29', status: 'sealed', opened: null, results: null, claims: null }, source: 's', reason: null } })))
  assert.equal(proposalState(sealed), 'not-ready')
  const proposed = parseModelCard(wire(cardWire({ candidate: { value: candidateWire(), source: 'model_lab_candidates', reason: null } })))
  assert.equal(proposalState(proposed), 'proposed')
})

/* ---------- the flow through the BFF, on the fixture source ---------- */

beforeEach(() => resetFixtureWorld())
const as = (role: 'investor' | 'admin') => new FixtureSource({ ...DEFAULT_FIXTURE_STATE, role })
const call = (source: FixtureSource, request: Partial<BffRequest> & Pick<BffRequest, 'method' | 'parts'>) =>
  handleModelLabRequest(source, { body: undefined, idempotencyKey: null, ...request })

test('the owner proposes with the consent shown, sees it on the card, then withdraws once and for good', async () => {
  const owner = as('investor')
  const id = fixtureModelId('winners-set')
  const consent = (await call(owner, { method: 'GET', parts: ['consents', 'propose'] })).body as ConsentText
  assert.equal(consent.text, CONSENT.text)

  const stale = await call(owner, { method: 'POST', parts: ['models', id, 'propose'], body: { consentTextVersion: consent.version, consentTextSha256: 'b'.repeat(64) } })
  assert.deepEqual(stale.body, { outcome: 'refused', reason: 'consent_text_outdated' })

  const body = { consentTextVersion: consent.version, consentTextSha256: consent.sha256 }
  const first = (await call(owner, { method: 'POST', parts: ['models', id, 'propose'], body })).body as ProposeOutcome
  assert.equal(first.outcome, 'proposed')
  assert.ok(first.outcome === 'proposed' && first.created && first.candidate.review === 'waiting' && first.candidate.consent.textSha256 === consent.sha256)
  const again = (await call(owner, { method: 'POST', parts: ['models', id, 'propose'], body })).body as ProposeOutcome
  assert.ok(again.outcome === 'proposed' && !again.created)

  const card = (await call(owner, { method: 'GET', parts: ['models', id] })).body as ModelCard
  assert.equal(proposalState(card), 'proposed')

  // Admins see it in their read-only list and can open it.
  const admin = as('admin')
  const list = (await call(admin, { method: 'GET', parts: ['admin', 'candidates'] })).body as CandidateList
  const mine = list.candidates.find((c: Candidate) => c.modelId === id)
  assert.ok(mine)
  assert.equal((await call(admin, { method: 'GET', parts: ['admin', 'candidates', mine.id] })).status, 200)

  const out = (await call(owner, { method: 'POST', parts: ['models', id, 'withdraw'], body: {} })).body as WithdrawOutcome
  assert.ok(out.outcome === 'withdrawn' && out.created && out.candidate.status === 'withdrawn')
  const after = (await call(admin, { method: 'GET', parts: ['admin', 'candidates'] })).body as CandidateList
  assert.equal(after.candidates.some((c: Candidate) => c.modelId === id), false)
  assert.equal((await call(admin, { method: 'GET', parts: ['admin', 'candidates', mine.id] })).status, 404)
  const never = (await call(owner, { method: 'POST', parts: ['models', id, 'propose'], body })).body as ProposeOutcome
  assert.deepEqual(never, { outcome: 'refused', reason: 'proposal_withdrawn' })
})

test('a proposal needs the hold-out opened on the model; a withdrawal needs a proposal', async () => {
  const owner = as('investor')
  const body = { consentTextVersion: CONSENT.version, consentTextSha256: CONSENT.sha256 }
  assert.deepEqual((await call(owner, { method: 'POST', parts: ['models', fixtureModelId('winners-one'), 'propose'], body })).body, { outcome: 'refused', reason: 'holdout_not_opened' })
  assert.deepEqual((await call(owner, { method: 'POST', parts: ['models', fixtureModelId('cheap-one'), 'propose'], body })).body, { outcome: 'refused', reason: 'holdout_not_kept' })
  assert.deepEqual((await call(owner, { method: 'POST', parts: ['models', fixtureModelId('winners-set'), 'withdraw'], body: {} })).body, { outcome: 'refused', reason: 'not_proposed' })
})

test('model routes refuse bad ids, other owners and the retired admin put-forward', async () => {
  const owner = as('investor')
  assert.equal((await call(owner, { method: 'GET', parts: ['models', TEST] })).status, 404)
  assert.equal((await call(owner, { method: 'GET', parts: ['models', `${TEST}-v002`] })).status, 404)
  // Another admin's model: hidden from a reader, readable by an admin, never proposable by them.
  const other = fixtureModelId('gbm-v7')
  assert.equal((await call(owner, { method: 'GET', parts: ['models', other] })).status, 404)
  const admin = as('admin')
  assert.equal((await call(admin, { method: 'GET', parts: ['models', other] })).status, 200)
  const body = { consentTextVersion: CONSENT.version, consentTextSha256: CONSENT.sha256 }
  assert.equal((await call(admin, { method: 'POST', parts: ['models', other, 'propose'], body })).status, 404)
  assert.equal((await call(owner, { method: 'POST', parts: ['models', fixtureModelId('winners-set'), 'propose'], body: { ...body, extra: 1 } })).status, 422)
  assert.equal((await call(admin, { method: 'POST', parts: ['admin', 'candidates'], body: { modelId: other } })).status, 404)
  // Every fixture card parses with the strict reader, so the fixtures cannot drift from the contract.
  for (const key of ['winners-set', 'winners-one', 'cheap-one', 'gbm-v7', 'vol-regime-v3']) {
    const reader = key === 'gbm-v7' || key === 'vol-regime-v3' ? admin : owner
    const card = (await call(reader, { method: 'GET', parts: ['models', fixtureModelId(key)] })).body
    parseModelCard(JSON.parse(JSON.stringify(card)))
  }
})
