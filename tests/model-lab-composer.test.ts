import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import type { ModelLabErrorCode, Quota, Quote } from '../lib/model-lab/contract'
import {
  STAGE_DOTS_MAX,
  allowanceFigure,
  allowanceMeter,
  amountFigure,
  amountText,
  duplicateRefusal,
  findingCounts,
  listedFindings,
  priceRows,
  refusalAction,
  refusalStateId,
  showsReuse,
  sortedFindings,
  stageEncoding,
  stageRows,
  SENT_BEFORE,
  submissionAfter,
} from '../lib/model-lab/composer-view'
import { STATE_COPY, stateCopy, type StateCopy } from '../lib/state-copy'
import { PREVIEW_QUOTA, PREVIEW_QUOTE, PREVIEW_UNIT } from '../lib/model-lab/run-preview'
import { stageCountsText } from '../lib/model-lab/set-honesty'

/*
 * The composer's "Your run" block (components/model-lab/Composer.tsx): what it
 * draws from the quote and the viewer, and which catalog entry a refused Run
 * shows. Nothing here may print an amount the platform did not send.
 */

const UNIT = { one: 'coin', many: 'coins' }
const quota = (patch: Partial<Quota> = {}): Quota => ({ kind: 'credits', unit: UNIT, remaining: 78, limit: 100, periodEndsAt: '2026-12-03T00:00:00.000Z', status: 'available', reason: null, ...patch })
const quote = (patch: Partial<Quote> = {}): Quote => ({
  unit: UNIT,
  lines: [
    { label: 'Data', amount: 0, note: 'Today’s snapshot' },
    { label: 'Training · 3 models', amount: 9, note: null },
    { label: 'Rules · 3 sets', amount: 0.15, note: null },
  ],
  total: 9.3,
  naiveTotal: 9.3,
  variants: 3,
  trainings: 3,
  ruleSets: 3,
  simulations: 3,
  findings: [],
  ...patch,
})

const CODES: readonly ModelLabErrorCode[] = ['unauthenticated', 'forbidden', 'not-found', 'conflict', 'invalid', 'quota', 'rate-limited', 'unavailable', 'failed-verification', 'upstream']

test('every refused Run code has a dialog entry from the catalog, and an unknown one reads as no answer', () => {
  for (const code of CODES) {
    const id = refusalStateId({ code }, null)
    const entry = STATE_COPY[id] as StateCopy
    assert.equal(entry.surface, 'dialog', `${code} → ${id}`)
    assert.ok(id.startsWith('lab.composer.refused.'), id)
  }
  assert.equal(refusalStateId({ code: 'failed-verification' }, null), 'lab.composer.refused.upstream')
  assert.equal(refusalStateId({ code: 'quota' }, null), 'lab.composer.refused.quota')
  assert.equal(refusalStateId({ code: 'quota' }, 'Dec 3'), 'lab.composer.refused.quota.dated')
  assert.equal(stateCopy('lab.composer.refused.quota.dated', { wait: 'on Dec 3' }).description, 'Nothing was charged; a smaller run may fit, and your allowance renews on Dec 3.')
})

test('a closed refusal reason slots in only when the catalog has its entry; otherwise the code decides', () => {
  // The unpublished ENG-259 branch names reasons such as plan-required; main has no entry for them yet.
  assert.equal(refusalStateId({ code: 'forbidden', reason: 'plan-required' }, null), 'lab.composer.refused.forbidden')
  assert.equal(refusalStateId({ code: 'unavailable', reason: null }, null), 'lab.composer.refused.unavailable')
  // A reason that matches an existing entry wins over the code.
  assert.equal(refusalStateId({ code: 'upstream', reason: 'quota' }, null), 'lab.composer.refused.quota')
})

test('each refusal leads somewhere: plans, the plan, the list, sign-in or a retry with the same key', () => {
  assert.equal(refusalAction({ code: 'quota' }), 'plans')
  assert.equal(refusalAction({ code: 'forbidden' }), 'plan')
  assert.equal(refusalAction({ code: 'invalid' }), 'review')
  assert.equal(refusalAction({ code: 'not-found' }), 'theses')
  // A prepared test chooses its thesis on the page behind the dialog; nothing else changes for it.
  assert.equal(refusalAction({ code: 'not-found' }, true), 'thesis')
  assert.equal(refusalStateId({ code: 'not-found' }, null, true), 'lab.composer.refused.not-found.prepared')
  assert.equal(refusalAction({ code: 'invalid' }, true), 'review')
  assert.equal(refusalAction({ code: 'unauthenticated' }), 'sign-in')
  // A run not found after a lost answer may have started: the runs say, for any test.
  for (const prepared of [false, true]) {
    assert.equal(refusalAction({ code: 'not-found', reason: SENT_BEFORE }, prepared), 'runs')
    assert.equal(refusalStateId({ code: 'not-found', reason: SENT_BEFORE }, null, prepared), 'lab.composer.refused.sent-before')
  }
  for (const code of ['upstream', 'unavailable', 'rate-limited', 'conflict'] as const) assert.equal(refusalAction({ code }), 'retry')
  // A lost answer is sent again with the same key, so it cannot charge twice; every definite refusal needs a new one.
  const sent = { draft: '{}', key: 'lab-1', lost: false }
  const lost = submissionAfter(sent, 'upstream')
  assert.deepEqual(lost, { ...sent, lost: true })
  for (const code of ['conflict', 'quota', 'forbidden', 'invalid', 'not-found', 'unauthenticated', 'unavailable', 'rate-limited'] as const) {
    assert.equal(submissionAfter(sent, code), null, code)
    // After a lost answer the key stays, whatever is answered next.
    assert.deepEqual(submissionAfter(lost!, code), lost, code)
  }
})

test('the composer states are inline in their block, the Pro gate an overlay on a made-up run block', () => {
  for (const id of ['lab.composer.no-stocks', 'lab.composer.stocks.failed', 'lab.composer.quote.failed'] as const) {
    assert.equal(STATE_COPY[id].surface, 'inline', id)
  }
  assert.equal(STATE_COPY['lab.composer.pro'].surface, 'overlay')
  assert.equal(STATE_COPY['lab.composer.pro'].status, 'locked')
  assert.equal(STATE_COPY['lab.composer.no-stocks'].status, 'empty')
})

test('the allowance meter places the cost inside what is left, past it when it does not fit, and is absent when unknown', () => {
  const fits = allowanceMeter(quota(), 9.3)!
  assert.equal(fits.left, 0.78)
  assert.ok(Math.abs(fits.costFrom - 0.687) < 1e-9 && fits.costTo === 0.78 && fits.over === 0)
  const over = allowanceMeter(quota({ remaining: 2.4 }), 9.3)!
  const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-9, `${a} ≠ ${b}`)
  near(over.costFrom, 0)
  near(over.costTo, 0.024)
  near(over.over, 0.069)
  const empty = allowanceMeter(quota({ remaining: 0 }), 3)!
  near(empty.left, 0)
  near(empty.over, 0.03)
  // A balance the platform cannot read is never drawn as zero.
  assert.equal(allowanceMeter(quota({ remaining: null }), 3), null)
  assert.equal(allowanceMeter(quota({ limit: null }), 3), null)
  assert.equal(allowanceMeter(quota({ limit: 0 }), 3), null)
})

test('the price bars are shares of the served total, starting at zero; reuse shows only when the quote says it saves', () => {
  const rows = priceRows(quote())
  assert.deepEqual(rows.map((r) => r.line.label), ['Data', 'Training · 3 models', 'Rules · 3 sets'])
  assert.equal(rows[0].share, 0)
  assert.ok(rows[1].share > 0.96 && rows[1].share <= 1)
  assert.equal(showsReuse(quote()), false)
  assert.equal(showsReuse(quote({ naiveTotal: 20.1 })), true)
  assert.deepEqual(priceRows(quote({ total: 0, lines: [{ label: 'Data', amount: 0, note: null }] })).map((r) => r.share), [0])
})

test('what runs is counted by the quote: dots while every stage fits, bars on one scale past that', () => {
  const rows = stageRows(quote())
  assert.deepEqual(rows.map((r) => r.count), [3, 3, 3])
  assert.equal(stageEncoding(rows), 'dots')
  assert.equal(stageEncoding(stageRows(quote({ trainings: 3, ruleSets: 9, simulations: STAGE_DOTS_MAX + 1 }))), 'bars')
})

test('findings: blocking ones first, counted as the quote lists them', () => {
  const findings = [
    { severity: 'warn', title: 'Only 3 stocks', detail: 'x', fix: null },
    { severity: 'block', title: 'Not enough credit', detail: 'y', fix: { key: 'quick', label: 'Switch to Quick' } },
  ] as const
  assert.deepEqual(sortedFindings(findings).map((f) => f.severity), ['block', 'warn'])
  assert.deepEqual(findingCounts(findings), { block: 1, warn: 1 })
})

test('amounts read as sent: a small charge is never 0.0, the allowance keeps one decimal', () => {
  assert.equal(amountFigure(0), '0')
  assert.equal(amountFigure(0.02), '0.02')
  assert.equal(amountFigure(3.14), '3.1')
  assert.equal(amountFigure(22.2), '22')
  assert.equal(amountText(1, UNIT), '1.0 coin')
  assert.equal(amountText(9.3, UNIT), '9.3 coins')
  assert.equal(allowanceFigure(74.94), '74.9')
  assert.equal(allowanceFigure(100), '100')
})

const readRepoFile = (relativePath: string) => fs.readFileSync(path.join(process.cwd(), relativePath), 'utf8')

test('the run block behind the Pro gate is made up: fixed constants, placeholder words, a unit no plan uses', () => {
  assert.deepEqual(PREVIEW_UNIT, { one: 'lorem', many: 'lorems' })
  assert.equal(PREVIEW_QUOTE.unit, PREVIEW_UNIT)
  assert.equal(PREVIEW_QUOTA.unit, PREVIEW_UNIT)
  for (const line of PREVIEW_QUOTE.lines) assert.match(line.label, /^(Lorem|Dolor|Amet|Sed)\b/)
  for (const finding of PREVIEW_QUOTE.findings) {
    assert.match(finding.title, /^Lorem\b/)
    assert.equal(finding.fix, null)
  }
  // The same picture as the real block would draw: the lines add up to the total.
  assert.equal(Math.round(PREVIEW_QUOTE.lines.reduce((sum, line) => sum + line.amount, 0) * 10) / 10, PREVIEW_QUOTE.total)
  assert.equal(PREVIEW_QUOTA.periodEndsAt, null)
})

test('the run preview is built in the browser from constants alone, never from a request', () => {
  const generator = readRepoFile('lib/model-lab/run-preview.ts')
  const generatorImports = [...generator.matchAll(/^import .*$/gm)].map((match) => match[0])
  assert.deepEqual(generatorImports, ["import type { Quota, Quote } from './contract'"], 'the constants import types only')
  assert.doesNotMatch(generator, /fetch\(|XMLHttpRequest|process\.env/)

  const component = readRepoFile('components/model-lab/composer/RunPreview.tsx')
  assert.match(component, /^'use client'/)
  const imports = [...component.matchAll(/^import .* from '([^']+)'/gm)].map((match) => match[1])
  assert.deepEqual(imports.sort(), ['./TestQuote', '@/components/ui/Button', '@/lib/model-lab/composer-view', '@/lib/model-lab/run-preview', '@/lib/utils', 'react'])
  assert.doesNotMatch(component, /fetch\(|labFetch|useEffect|\/api\//)
  // Nothing in the server's HTML: the picture exists only once the browser has hydrated.
  assert.match(component, /useSyncExternalStore\(subscribe, \(\) => true, \(\) => false\)/)
  assert.match(component, /if \(!inBrowser\) return null/)

  // The composer hands the overlay this picture and nothing read for the reader.
  const composer = readRepoFile('components/model-lab/Composer.tsx')
  const previews = [...composer.matchAll(/preview=\{(.*)\}/g)].map((match) => match[1])
  assert.deepEqual(previews, ['<RunPreview />'])
})

/* ---------- Checks section (F2.3): the quote's check_policy (finance-backend B2.5) ---------- */

import { camelizeKeys } from '../lib/model-lab/case'
import { POLICY_FALLBACK, RIGORS, claimsFor, levelPolicy, parseCheckPolicy, stressFor, thresholdText, type LevelPolicies } from '../lib/model-lab/check-policy'
import { fixturePolicy } from '../lib/model-lab/fixtures/quote'

/** finance-backend's `check_policy(rigor)` for each level (policy v2), snake_case as the quote serves it. */
type ServedPolicy = { version: number; rigor: string; claim_checks: string[]; stress_checks: string[]; thresholds: Record<string, number> }
const BACKEND_V2 = JSON.parse(readRepoFile('tests/fixtures/check-policy-v2.json')) as { version: number; levels: Record<'quick' | 'standard' | 'thorough', ServedPolicy> }

/** As `POST /v1/model-lab/quotes` serves it (app/model_lab_checks.py, v2), before the edge camelizes keys. */
const served = { ...BACKEND_V2.levels.standard, seed_metric: 'mean_fold_roc_auc', seed_minimum: 4, sha256: 'ab'.repeat(32) }
const none: LevelPolicies = { quick: null, standard: null, thorough: null }

test('the declared fallback is the backend policy v2: same claims, same stress list per level, same thresholds (ENG-1058)', () => {
  assert.equal(POLICY_FALLBACK.version, BACKEND_V2.version)
  for (const rigor of RIGORS) {
    const backend = BACKEND_V2.levels[rigor]
    assert.deepEqual(POLICY_FALLBACK.claimChecks, backend.claim_checks, rigor)
    assert.deepEqual(POLICY_FALLBACK.stress[rigor], backend.stress_checks, rigor)
    assert.deepEqual(POLICY_FALLBACK.thresholds, backend.thresholds, rigor)
  }
  // Standard runs five stress tests, Thorough six (the founder's screenshot read "Adds 4").
  assert.equal(stressFor('standard', none).length, 5)
  assert.equal(stressFor('thorough', none).length, 6)
})

test('the served policy reads back with every id, its thresholds and hash', () => {
  const policy = parseCheckPolicy(camelizeKeys(served))
  assert.ok(policy)
  assert.equal(policy.rigor, 'standard')
  assert.deepEqual(policy.claimChecks, BACKEND_V2.levels.standard.claim_checks)
  assert.deepEqual(policy.stressChecks, BACKEND_V2.levels.standard.stress_checks)
  assert.equal(policy.thresholds.deflated_sharpe, 0.95)
  assert.equal(policy.thresholds.calibrated, 0.05)
  assert.equal(policy.thresholds.skill_positive_per_fold, 0.75)
  assert.equal(policy.version, 2)
  assert.equal(policy.sha256, 'ab'.repeat(32))
  assert.equal(parseCheckPolicy(camelizeKeys({ ...served, version: 1 }))?.version, 1)
})

test('thresholds print as numbers with their scale, never as a verdict', () => {
  const policy = parseCheckPolicy(camelizeKeys(served))
  assert.equal(thresholdText('excess_after_costs', policy), '> 0 points')
  // The luck hurdles rise with the trials: the bar is never the number alone (review of ENG-1058).
  assert.equal(thresholdText('sharpe_above_chance', policy), '> 0 Sharpe, and above what the best of all trials reaches by chance')
  assert.equal(thresholdText('deflated_sharpe', policy), '≥ 0.95 probability')
  assert.equal(thresholdText('break_even_cost', policy), '≥ 3 × the assumed cost')
  assert.equal(thresholdText('each_sub_period', policy), '3 of 3 thirds')
  assert.equal(thresholdText('other_seeds_agree', policy), '> 0.5 ROC AUC, every seed, forest and SVM only')
  assert.equal(thresholdText('skill_above_base_rate', policy), '> 0 skill score, and above what the best of all trials reaches by chance')
  // The backend judges calibration as a gap below its threshold ('lt').
  assert.equal(thresholdText('calibrated', policy), '< 0.05 probability gap')
  assert.equal(thresholdText('skill_positive_per_fold', policy), '≥ 0.75 share of folds')
  // No quote: the fallback's threshold; a served policy without the threshold: none, never the fallback's.
  assert.equal(thresholdText('costs_x2', null), '> 0 points')
  assert.equal(thresholdText('costs_x2', parseCheckPolicy(camelizeKeys({ ...served, thresholds: {} }))), null)
  assert.equal(thresholdText('placebo', policy), null)
  assert.equal(thresholdText('constructor', null), null)
})

test('the policy parser is tolerant: a bad policy is null; unknown ids are kept, repeats and non-strings dropped', () => {
  assert.equal(parseCheckPolicy(undefined), null)
  assert.equal(parseCheckPolicy(camelizeKeys({ ...served, version: 3 })), null)
  assert.equal(parseCheckPolicy(camelizeKeys({ ...served, sha256: 'short' })), null)
  assert.equal(parseCheckPolicy(camelizeKeys({ ...served, rigor: 'extreme' })), null)
  const loose = parseCheckPolicy(camelizeKeys({ ...served, stress_checks: [...served.stress_checks, 'placebo_shift', 'costs_x2', 7], thresholds: { ...served.thresholds, placebo_shift: 1, deflated_sharpe: 'x', constructor: 1 }, extra: true }))
  assert.ok(loose)
  // A check the backend runs is never hidden: the unknown id stays, its threshold does not.
  assert.deepEqual(loose.stressChecks, [...BACKEND_V2.levels.standard.stress_checks, 'placebo_shift'])
  assert.equal(loose.thresholds.deflated_sharpe, undefined)
  assert.equal(Object.hasOwn(loose.thresholds, 'placebo_shift'), false)
  assert.equal(Object.hasOwn(loose.thresholds, 'constructor'), false)
})

test('each level reads its own served list; a level with no served policy reads the fallback', () => {
  const standard = parseCheckPolicy(camelizeKeys({ ...served, stress_checks: ['costs_x2'] }))
  const policies: LevelPolicies = { quick: null, standard, thorough: null }
  assert.deepEqual(stressFor('standard', policies), ['costs_x2'])
  assert.deepEqual(stressFor('quick', policies), [])
  assert.deepEqual(stressFor('thorough', policies), BACKEND_V2.levels.thorough.stress_checks)
  // Claims: the chosen level's, then any served level's, then the fallback.
  const older = parseCheckPolicy(camelizeKeys({ ...served, version: 1, claim_checks: ['excess_after_costs'] }))
  assert.deepEqual(claimsFor('quick', { quick: null, standard: older, thorough: null }), ['excess_after_costs'])
  assert.deepEqual(claimsFor('quick', none), BACKEND_V2.levels.quick.claim_checks)
  // A level's quote counts only for its own level, and a failed or missing quote for none.
  const q = quote({ checkPolicy: fixturePolicy('thorough') })
  assert.equal(levelPolicy('thorough', q)?.rigor, 'thorough')
  assert.equal(levelPolicy('standard', q), null)
  assert.equal(levelPolicy('quick', 'failed'), null)
  assert.equal(levelPolicy('quick', null), null)
})

test('the fixture quote carries a policy the parser accepts', () => {
  for (const rigor of ['quick', 'standard', 'thorough'] as const) {
    const policy = parseCheckPolicy(fixturePolicy(rigor))
    assert.ok(policy)
    assert.deepEqual(policy.stressChecks, BACKEND_V2.levels[rigor].stress_checks)
    assert.deepEqual(policy.claimChecks, BACKEND_V2.levels[rigor].claim_checks)
  }
})

test('the stage counts drive what runs, and the copies refusal is drawn by its own panel (R5 D5)', () => {
  const stageCounts = { version: 1 as const, variants: 27, data: 1, features: 1, labels: 1, trainings: 3, predictions: 3, ruleSets: 9, simulations: 27, evaluations: 27, distinctVariants: 25, duplicates: [['v001', 'v002', 'v003']] }
  const distinct = quote({ trainings: 27, ruleSets: 27, simulations: 27, stageCounts })
  assert.deepEqual(stageRows(distinct).map((r) => r.count), [3, 9, 27])
  assert.equal(stageCountsText(stageCounts), '27 variants · 3 trainings · 9 rule sets')
  const finding = { severity: 'block' as const, title: 'Some tests repeat each other', detail: 'x', fix: null, code: 'duplicate_variants' }
  const refused = quote({ stageCounts, refusal: { reason: 'duplicate_variants', groups: [['v001', 'v002', 'v003']] }, findings: [finding] })
  assert.deepEqual(duplicateRefusal(refused), { copies: 2, variants: 27, list: 'v001 = v002 = v003', groups: [['v001', 'v002', 'v003']] })
  assert.equal(listedFindings(refused).length, 0)
  // Without the refusal the finding stays in the list; an unknown shape is no refusal.
  assert.equal(listedFindings(quote({ findings: [finding] })).length, 1)
  assert.equal(duplicateRefusal(quote({ refusal: { reason: 'duplicate_variants', groups: 'v001' } as never })), null)
  const copy = stateCopy('lab.composer.duplicates', { count: '2 of 27', list: 'v001 = v002 = v003' })
  assert.equal(copy.description, '2 of 27 copy another exactly: v001 = v002 = v003.')
})
