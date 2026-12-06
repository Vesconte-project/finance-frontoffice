import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { camelizeKeys } from '../lib/model-lab/case'
import { differenceReasonText, differenceReasonWord, parseComparison } from '../lib/model-lab/compare'
import type { TestResults, Variant, VariantDetail } from '../lib/model-lab/contract'
import { parseTestResults, parseVariantDetail, reasonText, reasonWord } from '../lib/model-lab/results'
import { LOCKED_REASONS, resolveBlock, type BlockData } from '../lib/model-lab/run-report'
import { parseThesisSummary } from '../lib/model-lab/theses'

/*
 * Reader first for `PLAN_REASONS_ENABLED` (finance-backend `app/model_lab_plan_gate.py`, 40a2bf7).
 * With the flag on, a block the plan withholds reads `<minimum plan>_plan_required` instead of
 * `internal_plan_required`. The bodies in tests/fixtures/plan-reasons/ are what the backend's own
 * route code sent with the flag on (the PostgreSQL route tests of tests/test_model_lab_plan_gate.py,
 * flag monkeypatched on, Free and Pro viewers; signal results from `signal_results(allowed=False)`),
 * stored compact. Every surface that carries a plan reason is read here, and the words checked.
 *
 * Reasons the backend can send, from `MINIMUM_PLAN` through the call sites of `reason(block)`:
 *   pro_plan_required       envelope, checks, intervals, robustness, set_results, compare_difference
 *   internal_plan_required  luck (chance_line, the luck checks, the set's luck fields)
 *   premium_plan_required   no block today; the table allows it
 */

const body = (name: string): Record<string, unknown> =>
  JSON.parse(fs.readFileSync(path.join(process.cwd(), 'tests/fixtures/plan-reasons', `${name}.json`), 'utf8'))
const results = (name: string): TestResults => parseTestResults(camelizeKeys(body(name)))
const detail = (name: string): VariantDetail => parseVariantDetail(camelizeKeys(body(name)))

const LOCKED = 'Locked · plan'
const PRO = 'Shown on the Pro plan and above.'
const PREMIUM = 'Shown on the Premium plan and above.'
const INTERNAL = 'Not shown on your plan.'

test('every plan reason the backend can send is a locked reason with its own line', () => {
  for (const [code, line] of [['pro_plan_required', PRO], ['premium_plan_required', PREMIUM], ['internal_plan_required', INTERNAL]] as const) {
    assert.ok(LOCKED_REASONS.has(code), code)
    assert.equal(reasonWord(code), LOCKED, code)
    assert.equal(reasonText(code), line, code)
    assert.equal(differenceReasonWord(code), LOCKED, code)
    assert.equal(differenceReasonText(code), line, code)
  }
})

test('results, Free viewer: envelope, set results and each variant\'s guards and ranges say Pro; the chance line says its own', () => {
  const free = results('results.free')
  assert.equal(free.envelope, null)
  assert.deepEqual(free.unavailable.envelope, 'pro_plan_required')
  assert.equal(free.unavailable.setResults, 'pro_plan_required')
  assert.equal(free.unavailable.chanceLine, 'internal_plan_required')
  assert.equal(free.chanceLine, null)
  assert.equal(free.setResults, null)
  assert.ok(free.variants.length > 1)
  for (const v of free.variants) {
    assert.equal(v.envelope, null)
    assert.equal(v.checks, null)
    assert.equal(v.intervals, null)
    for (const key of ['envelope', 'checks', 'intervals'] as const) {
      assert.equal(v.unavailable[key], 'pro_plan_required', `${v.id}.${key}`)
      assert.equal(reasonWord(v.unavailable[key]), LOCKED)
      assert.equal(reasonText(v.unavailable[key]), PRO)
    }
  }
})

const blockData = (r: TestResults, variant: Variant, d: VariantDetail | null): BlockData => ({ results: r, variant, detail: d, detailMissing: null })
const blockOf = (id: string) => ({ id, title: id, place: 'checks' as const, known: true, capability: null })

test('report blocks, Free viewer: each withheld block is locked with the plan\'s words, never "No reason given" or "not recorded"', () => {
  const r = results('results.free')
  const d = detail('detail.free')
  const data = blockData(r, r.variants[0], d)
  const lines: Record<string, string> = {
    'honesty.checks': PRO, 'honesty.intervals': PRO, 'honesty.set_results': PRO,
    'honesty.check_families': PRO, 'honesty.chance_line': INTERNAL,
  }
  for (const [id, line] of Object.entries(lines)) {
    const resolved = resolveBlock(blockOf(id), data, 'free')
    assert.equal(resolved.state, 'locked', id)
    assert.equal(resolved.reason, line, id)
  }
  // The block that also holds the receipt stays open: it draws what it has and names what is missing.
  assert.equal(resolveBlock(blockOf('honesty.envelope'), data, 'free').state, 'ok')
  assert.equal(d.checkFamilies, null)
  assert.equal(d.unavailable.checkFamilies, 'pro_plan_required')
  assert.equal(d.unavailable.intervals, 'pro_plan_required')
  assert.equal(d.unavailable.chanceLine, 'internal_plan_required')
})

test('results and detail, Pro viewer: the luck parts are withheld as internal, the rest is served', () => {
  const r = results('results.pro')
  assert.ok(r.envelope)
  assert.equal(r.chanceLine, null)
  assert.equal(r.unavailable.chanceLine, 'internal_plan_required')
  assert.ok(r.setResults)
  const set = r.setResults!
  for (const key of ['pickedForward', 'overfitProbability', 'jointBar'] as const) {
    assert.equal(set[key], null, key)
    assert.equal(set.unavailable[key], 'internal_plan_required', key)
  }
  const d = detail('detail.pro')
  assert.ok(d.checkFamilies)
  assert.equal(d.unavailable.chanceLine, 'internal_plan_required')
  const families = d.checkFamilies!
  for (const key of ['claim.sharpeAboveChance', 'claim.deflatedSharpe', 'stress.otherSeedsAgree']) {
    assert.equal(families.unavailable[key], 'internal_plan_required', key)
    assert.equal(reasonWord(families.unavailable[key]), LOCKED, key)
  }
  const data = blockData(r, r.variants[0], d)
  assert.equal(resolveBlock(blockOf('honesty.chance_line'), data, 'pro').state, 'locked')
  for (const id of ['honesty.checks', 'honesty.intervals', 'honesty.set_results', 'honesty.check_families', 'honesty.envelope']) assert.equal(resolveBlock(blockOf(id), data, 'pro').state, 'ok', id)
})

test('compare, Free viewer: the difference is withheld with pro_plan_required, locked and in the plan\'s words', () => {
  const c = parseComparison(camelizeKeys(body('compare.free')))
  assert.equal(c.difference, null)
  assert.equal(c.unavailable.difference, 'pro_plan_required')
  assert.ok(LOCKED_REASONS.has(c.unavailable.difference))
  assert.equal(differenceReasonWord(c.unavailable.difference), LOCKED)
  assert.equal(differenceReasonText(c.unavailable.difference), PRO)
  const pro = parseComparison(camelizeKeys(body('compare.pro')))
  assert.ok(pro.difference)
  assert.equal(pro.unavailable.difference, undefined)
})

test('thesis line and detail, Free viewer: the 90% range is withheld with pro_plan_required and the line still reads', () => {
  const line = parseThesisSummary(body('thesis-line.free'))
  assert.equal(line.excessPointsInterval90, null)
  assert.equal(line.unavailable.excessPointsInterval90, 'pro_plan_required')
  assert.equal(reasonWord(line.unavailable.excessPointsInterval90), LOCKED)
  assert.equal(reasonText(line.unavailable.excessPointsInterval90), PRO)
  assert.notEqual(line.excessPoints, null)
  const wrapped = parseThesisSummary(body('thesis-detail.free').summary)
  assert.equal(wrapped.unavailable.excessPointsInterval90, 'pro_plan_required')
  const pro = parseThesisSummary(body('thesis-line.pro'))
  assert.ok(pro.excessPointsInterval90)
  assert.equal(pro.unavailable.excessPointsInterval90, undefined)
})

test('signal test results, Free viewer: no envelope, with pro_plan_required on the results and on the variant', () => {
  const signal = results('signal-results.free')
  assert.equal(signal.envelope, null)
  assert.equal(signal.unavailable.envelope, 'pro_plan_required')
  const [v] = signal.variants
  assert.equal(v.envelope, null)
  assert.equal(v.unavailable.envelope, 'pro_plan_required')
  assert.equal(reasonText(v.unavailable.envelope), PRO)
})
