import type { GuardChecks } from '../contract'
import type { Candidate, CardLine, LineReason, ModelCard, ModelHoldOut, ModelSummary, SharedThesis } from '../models'
import { fixtureId, hash, hex } from './random'
import { resultsId } from './sets'
import { MODELS_BOARD_SPECS, specId, testId, THESIS_SPECS } from './theses'
import { daysAgoIso } from './world'

/**
 * Synthetic models for design review and browser QA (F5.1), shaped exactly as
 * finance-backend serves them (`app/model_lab_models.py`). Three of the viewer's own:
 * one ready to propose, one with its hold-out still sealed, one without a hold-out or a
 * durable record. Two other admins' models stand proposed. Nothing here is market data.
 */

export const CONSENT = {
  version: 'propose-v1',
  // The served wording and its SHA-256, verbatim (finance-backend `CONSENT_TEXT`, `CONSENT_TEXT_SHA256`).
  text: 'I ask Vesconte to review this model for production. Vesconte admins may read its card, its trial ledger, its hold-out opening and the sealed hold-out numbers. Nothing is copied to production without a review and an approval. I can withdraw this request until a decision is made.',
  sha256: '0bf56d4bf38f5675d9f13d36188cf32f616dfe20e1c37815dccaedc0b0dcf9cf',
} as const

const VIEWER = 'user_fixture_viewer'

type Spec = Readonly<{
  key: string
  test: string
  variant: string
  thesis: string
  statement: string
  assets: readonly string[]
  owner: 'viewer' | 'other'
  standing: boolean
  keptDaysAgo: number
  holdOut: 'opened' | 'sealed' | 'none'
  durable: boolean
  net: number
  /** The model's job (N-decisions §1); null while the backend has not derived it, as for a fall-less sentence. */
  job: string | null
}>

const [winners, , cheap] = THESIS_SPECS
const OWN: readonly Spec[] = [
  { key: 'winners-set', test: resultsId('set-1'), variant: 'v002', thesis: specId(winners.key), statement: winners.statement, assets: winners.assets, owner: 'viewer', standing: true, keptDaysAgo: 2, holdOut: 'opened', durable: true, net: 0.214, job: 'beat' },
  { key: 'winners-one', test: testId('one-1'), variant: 'v001', thesis: specId(winners.key), statement: winners.statement, assets: winners.assets, owner: 'viewer', standing: false, keptDaysAgo: 20, holdOut: 'sealed', durable: true, net: 0.118, job: 'beat' },
  { key: 'cheap-one', test: testId('one-3'), variant: 'v001', thesis: specId(cheap.key), statement: cheap.statement, assets: cheap.assets, owner: 'viewer', standing: true, keptDaysAgo: 19, holdOut: 'none', durable: false, net: -0.016, job: 'rise' },
]

/** The Models board's two jobs (`lineup=board`): each model is its thesis's own single run. */
const BOARD_OWN: readonly Spec[] = MODELS_BOARD_SPECS.map((t, i) => ({
  key: t.key, test: testId(`${t.key}-1`), variant: 'v001', thesis: specId(t.key), statement: t.statement, assets: t.assets,
  owner: 'viewer', standing: true, keptDaysAgo: 1 + i * 2, holdOut: 'none', durable: false, net: 0.1, job: t.sentence.does === 'barrier' ? 'barrier' : 'beat',
}))

/** Other admins' models, proposed by their owners and shared with the admins. */
const OTHERS: readonly Spec[] = [
  { key: 'gbm-v7', test: fixtureId('test:shared:gbm-v7'), variant: 'v003', thesis: fixtureId('shared:gbm-v7'), statement: 'Momentum and quality leaders beat the market over 10 days, after costs', assets: ['AAPL', 'MSFT', 'NVDA', 'AVGO'], owner: 'other', standing: true, keptDaysAgo: 5, holdOut: 'opened', durable: true, net: 0.142, job: 'beat' },
  { key: 'vol-regime-v3', test: fixtureId('test:shared:vol-regime-v3'), variant: 'v001', thesis: fixtureId('shared:vol-regime-v3'), statement: 'Low-volatility stocks fall less than the market when it is falling', assets: ['KO', 'PG', 'JNJ', 'PEP'], owner: 'other', standing: true, keptDaysAgo: 14, holdOut: 'opened', durable: true, net: 0.061, job: null },
]
const SHARED_ONLY = { thesis: fixtureId('shared:margin-rebound-v2'), statement: 'Cheap stocks with improving margins catch up with their sector within a quarter' }

/**
 * A long job for the per-job cap (`lineup=many`): five more kept variants of the winners set, so
 * "Beat a benchmark" holds seven models. Synthetic.
 */
const MANY_OWN: readonly Spec[] = ['v001', 'v003', 'v004', 'v005', 'v006'].map((variant, i) => ({ ...OWN[0], key: `winners-set-${variant}`, variant, keptDaysAgo: 5 + i }))

/** Which of the viewer's models the fixtures list: `standard`, the Models board's (`board`), or the board's plus a long job (`many`). */
export type Lineup = 'standard' | 'board' | 'many'

/** The Models board's lineup: its two jobs' own-run models beside one kept beat model whose result is not served. */
const lineup = (which: Lineup): readonly Spec[] => (which === 'standard' ? OWN : which === 'board' ? [OWN[0], ...BOARD_OWN] : [OWN[0], ...BOARD_OWN, ...MANY_OWN])

const modelIdOf = (s: Spec) => `${s.test}-${s.variant}`
export const fixtureModelId = (key: string): string => modelIdOf([...OWN, ...BOARD_OWN, ...MANY_OWN, ...OTHERS].find((s) => s.key === key)!)

function specOf(modelId: string): Spec | null {
  return [...OWN, ...BOARD_OWN, ...MANY_OWN, ...OTHERS].find((s) => modelIdOf(s) === modelId) ?? null
}

function summaryOf(s: Spec): ModelSummary {
  return {
    id: modelIdOf(s), thesisId: s.thesis, testId: s.test, variantId: s.variant, statement: s.statement,
    mine: s.owner === 'viewer', standing: s.standing, job: s.job,
    kept: { keepIndex: s.standing ? 2 : 1, keptBy: s.owner === 'viewer' ? VIEWER : `user_${s.key}`, keptAt: daysAgoIso(s.keptDaysAgo) },
  }
}

/** The viewer's own models, by lineup (`lineup=standard|board|many`). */
export function ownModels(which: Lineup = 'standard'): readonly ModelSummary[] {
  return lineup(which).map(summaryOf).sort((a, b) => b.kept.keptAt.localeCompare(a.kept.keptAt))
}

const line = <T,>(value: T | null, source: string, reason: LineReason = 'not_recorded'): CardLine<T> =>
  value === null ? { value: null, source, reason } : { value, source, reason: null }

const nil = (source: string, reason: LineReason): CardLine<never> => ({ value: null, source, reason })

const GUARDS: GuardChecks = {
  version: 1,
  guards: [
    { id: 'inputs_known_before_use', family: 'guard', state: 'holds', value: 0, threshold: 0, comparison: 'eq', scale: 'audit_failures', sampleSize: 24, evidence: 'look-ahead audits', reason: null },
    { id: 'traded_after_signal', family: 'guard', state: 'holds', value: 0, threshold: 0, comparison: 'eq', scale: 'trades', sampleSize: 412, evidence: 'signal and trade times', reason: null },
    { id: 'costs_charged', family: 'guard', state: 'holds', value: 0, threshold: 0, comparison: 'eq', scale: 'days', sampleSize: 1190, evidence: 'daily costs', reason: null },
    { id: 'benchmark_priced_every_day', family: 'guard', state: 'holds', value: 0, threshold: 0, comparison: 'eq', scale: 'days', sampleSize: 1190, evidence: 'benchmark prices', reason: null },
    { id: 'period_used_vs_asked', family: 'guard', state: 'holds', value: 1190, threshold: 1190, comparison: 'gte', scale: 'sessions', sampleSize: 1190, evidence: 'period asked and used', reason: null },
    { id: 'snapshot_by_content_hash', family: 'guard', state: 'holds', value: 1, threshold: 1, comparison: 'gte', scale: 'hashes', sampleSize: null, evidence: 'dataset hash', reason: null },
  ],
}

function holdOutOf(s: Spec): ModelHoldOut | null {
  if (s.holdOut === 'none') return null
  const from = '2025-09-30'
  const to = '2026-09-29'
  if (s.holdOut === 'sealed') return { from, to, status: 'sealed', opened: null, results: null, claims: null }
  const sharpe = 0.6 + (hash(s.key) % 90) / 100
  const excess = s.key === 'winners-set' ? -0.8 : 2.4
  return {
    from, to, status: 'opened',
    opened: { openedBy: s.owner === 'viewer' ? VIEWER : `user_${s.key}`, openedAt: daysAgoIso(Math.max(1, s.keptDaysAgo - 1)), configurationsSeen: 3, seenBefore: false },
    results: { tradingDays: 250, metrics: { sharpe, excessPoints: excess, totalReturn: 0.041 } },
    claims: [
      { id: 'excess_after_costs', metric: 'excess_points', value: excess, threshold: 0, comparison: 'gt', state: excess > 0 ? 'holds' : 'does_not_hold', reason: null },
      { id: 'sharpe_above_chance', metric: 'sharpe', value: sharpe, threshold: 0.5, comparison: 'gt', state: sharpe > 0.5 ? 'holds' : 'does_not_hold', reason: null },
      { id: 'deflated_sharpe', metric: null, value: null, threshold: 0.95, comparison: 'gt', state: 'not_evaluated', reason: 'not_judged_on_hold_out' },
    ],
  }
}

/** A proposal as the backend records it; `withdrawnAt` set once the owner withdrew it. */
export function candidateOf(s: Spec, at: string, withdrawnAt: string | null = null): Candidate {
  const holdOut = holdOutOf(s)
  if (!holdOut) throw new Error('a candidate needs an opened hold-out')
  const by = s.owner === 'viewer' ? VIEWER : `user_${s.key}`
  return {
    id: fixtureId(`candidate:${s.key}`), modelId: modelIdOf(s), thesisId: s.thesis, testId: s.test, variantId: s.variant, name: s.statement,
    putForwardBy: by, putForwardAt: at,
    ledger: { trialIndexInThesis: 3, setSize: s.variant === 'v001' ? 1 : 4, thesis: { completed: 4, failed: 0 }, family: { completed: 6, failed: 1 } },
    holdOut, platformModelsKept: 7,
    consent: { textVersion: CONSENT.version, textSha256: CONSENT.sha256, reportId: reportOf(s).id },
    status: withdrawnAt ? 'withdrawn' : 'proposed', withdrawn: withdrawnAt ? { withdrawnBy: by, withdrawnAt } : null,
    review: 'waiting', decision: null, unavailable: { decision: 'backoffice_decision_not_built' },
  }
}

function reportOf(s: Spec) {
  const sha = Array.from({ length: 8 }, (_, i) => hex(hash(`${s.key}:report:${i}`))).join('')
  return { id: `model-lab:${modelIdOf(s)}:sha256:${sha}`, sha256: sha, lineage: { reportVersion: 1, modelId: modelIdOf(s) } }
}

export function cardOf(modelId: string, candidate: Candidate | null): ModelCard | null {
  const s = specOf(modelId)
  if (!s) return null
  const record = 'model_lab_variant_results'
  const run = `GET /v1/model-lab/tests/${s.test}/variants/${s.variant}`
  const durable = <T,>(value: T) => (s.durable ? value : null)
  const why: LineReason = 'durable_record_missing'
  return {
    ...summaryOf(s),
    unavailable: s.durable ? { 'durable.benchmarkTotal': 'not_reported' } : {},
    lines: {
      predicts: line({ statement: s.statement, assets: s.assets, label: 'outperform' }, 'model_lab_thesis_versions.statement, model_lab_tests.draft.sentence, model_lab_tests.family_*'),
      settings: line(s.durable ? { model: 'gbm', conf: 55, horizon: 10 } : null, 'jobs.execution_json variants[].metadata.model_lab_choice', 'job_purged'),
      intendedUse: nil('none', 'not_recorded'),
      period: line(durable({ effectiveStart: '2021-01-04', effectiveEnd: '2025-09-29', tradingDays: 1190, entities: s.assets.length }), `${record}.effective_*`, why),
      snapshot: line(durable({ datasetSha256: hex(hash(`${s.key}:data`)) + hex(hash(`${s.key}:data2`)), datasetCutoff: '2026-11-11', lifecycleRevision: 'r14', eventDataCutoff: null }), `${record}.dataset_*`, why),
      outOfSample: line(durable({ netTotal: s.net, grossTotal: s.net + 0.031, costTotal: 0.031, benchmarkTotal: null, maxDrawdown: -0.12, meanExposure: 0.55, turnoverTotal: 41.2 }), `${record} (fractions)`, why),
      intervals: nil(run, 'served_by_run_route'),
      weakPeriods: nil(run, 'served_by_run_route'),
      drivers: nil(run, 'served_by_run_route'),
      trials: line({ trialIndexInThesis: 3, setSize: s.variant === 'v001' ? 1 : 4, thesis: { completed: 4, failed: 0 }, family: { completed: 6, failed: 1 }, unavailable: {} }, 'model_lab_keeps (ledger at the first keep)'),
      guards: line(GUARDS, 'model_lab_keeps.guards (at the first keep)'),
      holdOut: line(holdOutOf(s), 'model_lab_tests.holdout_*, model_lab_holdout_reveals, model_lab_holdout_results', 'holdout_not_kept'),
      provenance: line(durable({ configHash: hex(hash(`${s.key}:cfg`)), definitionHash: hex(hash(`${s.key}:def`)), seed: 42, barFrequency: '1d' }), record, why),
      lineage: line({ thesisVersion: 2, currentVersion: 2 }, 'model_lab_tests.thesis_version, model_lab_theses.current_version'),
      candidate: line(candidate, 'model_lab_candidates', 'not_put_forward'),
      report: line(s.durable ? reportOf(s) : null, 'model_lab_tests, model_lab_keeps, model_lab_variant_results, model_lab_holdout_reveals', why),
      registry: nil('registry.model_versions', 'submit_to_live_not_built'),
      triggers: nil('none', 'not_built'),
      panels: nil('none', 'not_built'),
    },
  }
}

/** The spec behind a model id, for the fixture source's proposal rules. */
export function fixtureSpec(modelId: string): Spec | null {
  return specOf(modelId)
}

/** Other admins' proposals, as the admins' list shows them before the viewer proposes anything. */
export function othersCandidates(): Candidate[] {
  return OTHERS.map((s, i) => candidateOf(s, daysAgoIso(2 + i * 7)))
}

/** Shared theses with the model that stands for each (null when nothing is kept); returns in percent. */
export function othersShared(): SharedThesis[] {
  return [
    ...OTHERS.map((s, i): SharedThesis => ({ thesisId: s.thesis, statement: s.statement, sharedBy: `user_${s.key}`, mine: false, sharedAt: daysAgoIso(3 + i * 9), modelId: modelIdOf(s), returnAfterCosts: s.net * 100, benchmarkReturn: 9.8, unavailable: {} })),
    { thesisId: SHARED_ONLY.thesis, statement: SHARED_ONLY.statement, sharedBy: 'user_research', mine: false, sharedAt: daysAgoIso(20), modelId: null, returnAfterCosts: null, benchmarkReturn: null, unavailable: { modelId: 'nothing_kept', returnAfterCosts: 'nothing_kept', benchmarkReturn: 'nothing_kept' } },
  ]
}


/**
 * The viewer's own models with the facts BE-42 reads from each kept run's draft (stocks and
 * horizon), for the who-can-join fixture (`fixtures/panel-join.ts`). The horizon is the
 * kept run's own (the same choice the thesis line reads), else the sentence's first one.
 */
export function ownModelFacts(
  which: Lineup = 'standard',
  /** The kept run's own horizon, as BE-42 reads it from the run's draft; the sentence's first one when not given. */
  horizonOf?: (testId: string, variantId: string) => number | null,
): readonly Readonly<{ summary: ModelSummary; assets: readonly string[]; horizonDays: number | null }>[] {
  return lineup(which).map((s) => {
    const thesis = [...THESIS_SPECS, ...MODELS_BOARD_SPECS].find((t) => specId(t.key) === s.thesis)
    const horizonDays = horizonOf ? horizonOf(s.test, s.variant) : thesis?.sentence.horizons[0] ?? null
    return { summary: summaryOf(s), assets: s.assets, horizonDays }
  }).sort((a, b) => b.summary.kept.keptAt.localeCompare(a.summary.kept.keptAt))
}
