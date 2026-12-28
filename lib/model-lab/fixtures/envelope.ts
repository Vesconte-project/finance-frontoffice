import type { GuardCheck, TestEnvelope, TestResults, TestSummary, Variant, VariantEnvelope } from '../contract'
import { DATES, N, SNAPSHOT } from './world'
import { hash, hex } from './random'
import { chanceLineOf, intervalsOf } from './intervals'

/*
 * The run envelope and guards v1 as finance-backend #145 serves them
 * (`app/model_lab_envelope.py`), camelized. Every field here is one the route sends;
 * the values are synthetic and derived from the fixture run itself, the way the
 * backend derives them from the stored run: the period from its dates, the benchmark
 * guard from its day counts, the period guard from the period asked and used.
 */

/** `width` hex characters, stable for a name. */
export function digest(name: string, width: number): string {
  let out = ''
  for (let i = 0; out.length < width; i++) out += hex(hash(`${name}:${i}`))
  return out.slice(0, width)
}

/** What a worker records as having calculated a run: its three engines and itself, whatever the run used of them. */
export const RECORDED_ENGINES: Readonly<Record<string, string>> = {
  'finance-ml-lab': digest('engine:ml-lab', 40),
  'finance-strategy-lab': digest('engine:strategy-lab', 40),
  'finance-backtest': digest('engine:backtest', 40),
  'finance-research-orchestrator': digest('engine:worker', 40),
}

/** The dataset hash of a thesis's runs; the evidence's snapshot reads the same one. */
export function datasetShaFor(thesisId: string): string {
  return `${SNAPSHOT.hash}${digest(`dataset:${thesisId}`, 52)}`
}

const yearsBefore = (day: string, years: number) => `${Number(day.slice(0, 4)) - years}${day.slice(4)}`

function guard(id: GuardCheck['id'], scale: GuardCheck['scale'], evidence: string, at: { value?: number; sampleSize?: number | null; reason?: string; threshold?: number; comparison?: 'eq' | 'gte' }): GuardCheck {
  const threshold = at.threshold ?? 0
  const comparison = at.comparison ?? 'eq'
  const value = at.reason ? null : at.value ?? 0
  const state = at.reason ? 'not_evaluated' : (comparison === 'eq' ? value === threshold : value! >= threshold) ? 'holds' : 'does_not_hold'
  return { id, family: 'guard', state, value, threshold, comparison, scale, sampleSize: at.reason ? null : at.sampleSize ?? null, evidence, reason: at.reason ?? null }
}

function variantEnvelope(results: TestResults, v: Variant, entities: number | null): VariantEnvelope {
  const dates = v.dates ?? results.dates ?? []
  const cutoff = DATES[N - 1]
  const history = typeof v.values.history === 'number' ? v.values.history : null
  const cash = v.values.bench === 'cash'
  const unavailable: Record<string, string> = {}
  if (cash) unavailable['assumptions.benchmarkSymbol'] = 'benchmark_is_cash'
  if (entities === null) {
    unavailable['effectivePeriod.entities'] = 'not_recorded'
    unavailable.panelShape = 'entities_not_recorded'
  }
  const seed = `${results.id}:${v.id}`
  return {
    kind: 'strategy_backtest',
    layers: ['data', 'prediction', 'signal', 'portfolio'],
    panelShape: entities === null ? null : entities === 1 ? 'single_asset_timing' : 'basket',
    assumptions: {
      benchmarkSymbol: cash ? null : v.benchmarkSymbol,
      benchmarkType: cash ? 'cash' : v.returnBasis === 'total_return' ? 'total_return' : 'price',
      costsEnabled: true,
      transactionCostBps: typeof v.values.cost === 'number' ? v.values.cost : null,
      slippageBps: typeof v.values.slip === 'number' ? v.values.slip : null,
      executionMode: typeof v.values.exec === 'string' ? v.values.exec : null,
      cashRate: 0,
    },
    requestedPeriod: { start: history ? yearsBefore(cutoff, history) : null, end: cutoff },
    effectivePeriod: { start: dates[0] ?? null, end: dates[dates.length - 1] ?? null, tradingDays: dates.length || null, entities },
    returnBasis: v.returnBasis ?? 'price_return',
    receipt: {
      configHash: digest(`config:${seed}`, 64),
      definitionHash: digest(`definition:${results.id}`, 64),
      executionConfigHash: digest(`execution:${seed}`, 64),
      datasetSha256: datasetShaFor(results.thesisId),
      datasetCutoff: cutoff,
      lifecycleRevision: digest(`lifecycle:${cutoff}`, 64),
      engineShas: RECORDED_ENGINES,
      backendCodeSha: digest('backend', 40),
      seed: 42,
    },
    unavailable: history ? unavailable : { ...unavailable, 'requestedPeriod.start': 'not_recorded' },
  }
}

function guards(env: VariantEnvelope, v: Variant, signalExecution: boolean): GuardCheck[] {
  const days = env.effectivePeriod.tradingDays
  const { requestedPeriod: asked, effectivePeriod: used } = env
  const bench = env.assumptions.benchmarkType === 'cash'
    ? { reason: 'benchmark_is_cash' }
    : v.benchmarkDaysMissing === null
      ? { reason: 'benchmark_completeness_unknown' }
      : { value: v.benchmarkDaysMissing, sampleSize: v.benchmarkDaysTotal }
  const period = asked.start && asked.end && used.start && used.end
    ? { value: Number(asked.start !== used.start) + Number(asked.end !== used.end), sampleSize: 2 }
    : { reason: 'period_boundaries_not_recorded' }
  return [
    guard('inputs_known_before_use', 'audit_failures', 'audit_counts', { value: 0, sampleSize: 2 }),
    guard('traded_after_signal', 'trades', 'signal_to_execution_audit', signalExecution && days ? { value: 0, sampleSize: Math.round(days / 3) } : { reason: 'signal_execution_timestamps_not_exported' }),
    guard('costs_charged', 'days', 'backtest_daily', days ? { value: 0, sampleSize: days } : { reason: 'daily_cost_reconciliation_not_exported' }),
    guard('benchmark_priced_every_day', 'days', 'benchmark_observations', bench),
    // A newer backend (the v2 bundles here) judges the period in sessions covered (finance-backend #147, definition 2).
    signalExecution && days
      ? guard('period_used_vs_asked', 'sessions', 'requested_and_effective_sessions', { value: days, sampleSize: days, threshold: days })
      : guard('period_used_vs_asked', 'boundaries', 'requested_and_effective_periods', period),
    guard('snapshot_by_content_hash', 'hashes', 'dataset_sha256', { value: 1, sampleSize: 1, threshold: 1, comparison: 'gte' }),
  ]
}

/**
 * The ledger as the backend counts it: the run's admission index on its thesis (tests,
 * oldest first) and the variants of the thesis's settled tests. The fixture's runs
 * share their thesis's stocks and rule, so the family counts are the thesis's, plus
 * `familyExtra` completed trials other theses ran on them (the `family` checks state).
 */
function ledgerOf(results: TestResults, tests: readonly TestSummary[], familyExtra = 0): TestEnvelope {
  const oldestFirst = [...tests].reverse()
  const at = oldestFirst.findIndex((t) => t.id === results.id)
  const settled = tests.filter((t) => t.status === 'completed' || t.status === 'expired').reduce((sum, t) => sum + t.variants, 0)
  const failed = tests.filter((t) => t.status === 'failed').reduce((sum, t) => sum + t.variants, 0)
  const counts = { completed: settled, failed }
  return {
    operator: results.variants.length > 1 || results.dimensions.length ? 'sweep' : 'single',
    ledger: { trialIndexInThesis: at >= 0 ? at + 1 : null, setSize: results.variants.length, thesis: counts, family: familyExtra ? { ...counts, completed: settled + familyExtra } : counts },
    unavailable: at >= 0 ? {} : { 'ledger.trialIndexInThesis': 'trial_index_not_recorded' },
  }
}

/** The results with the fields of finance-backend #145 and #148; an expired test gets null with `results_expired`. */
export function withEnvelope(results: TestResults, tests: readonly TestSummary[], entities: number | null, opts: { signalExecution?: boolean; familyExtra?: number } = {}): TestResults {
  if (results.status === 'expired') return { ...results, envelope: null, chanceLine: null, unavailable: { ...results.unavailable, envelope: 'results_expired', chanceLine: 'results_expired' } }
  const envelope = ledgerOf(results, tests, opts.familyExtra)
  const withVariants: TestResults = {
    ...results,
    envelope,
    variants: results.variants.map((v) => {
      const own = variantEnvelope(results, v, entities)
      const horizon = typeof v.values.horizon === 'number' ? v.values.horizon : null
      return { ...v, envelope: own, checks: { version: 1, guards: guards(own, v, opts.signalExecution ?? false) }, intervals: intervalsOf(results, v, horizon) }
    }),
  }
  // Intervals and the chance line (finance-backend #148) are read with the envelope.
  return { ...withVariants, chanceLine: chanceLineOf(withVariants, envelope) }
}
