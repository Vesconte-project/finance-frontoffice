import type { Draft, PreflightFinding, Quote, QuoteLine, Unit } from '../contract'
import { PARAMS, isSetOfTests, type Layer } from '../params'
import { POLICY_FALLBACK } from '../check-policy'
import { CALENDAR_DAYS_PER_YEAR } from '../composer-board'
import { hyperCombinations } from '../settings'
import { draftSearch, isSearchable, parseSearchCapability, type SearchDraft } from '../search'
import { CAPABILITIES_V1 } from './capabilities-v1'
import { daysAgoIso } from './world'

export const CREDIT_UNIT: Unit = { one: 'coin', many: 'coins' }

/**
 * Fixture review only: a long list of chosen stocks for the composer ("States" →
 * Composer → Long list). The symbols are the e2e stub's own synthetic tickers,
 * which no exchange lists; the composer shows no value beside them.
 */
export const LONG_STOCK_LIST: readonly string[] = [
  ...['A', 'B', 'C'].flatMap((g) => [1, 2, 3, 4, 5, 6].map((n) => `FX${g}${n}`)),
  'QAS', 'QAM', 'QAL', 'QAK', 'QANEW', 'QAB', 'QAC', 'QAD', 'QAE', 'QAG', 'QAH', 'QAN',
]

const MODEL_BASE: Readonly<Record<string, number>> = { logit: 1, ridge: 1, knn: 1.5, svm: 2, forest: 2.5, gbm: 3 }
const RIGOR_FACTOR = { quick: 0.5, standard: 1, thorough: 2 } as const
const CHECK_COST = { quick: 0, standard: 0.03, thorough: 0.08 } as const
const HOLDOUT_FACTOR = 1
/** finance-backend `SEARCH_TRAINING_SHARE`: the share of each window the inner validation trains on (ENG-828). */
const SEARCH_TRAINING_SHARE = 0.8
const SEARCH = parseSearchCapability((CAPABILITIES_V1 as { search?: unknown }).search)

/**
 * The quote's `check_policy` as the platform serves it after the edge camelizes its
 * keys (policy v2, B2.12). The hash is a fixed stand-in per level, not a real digest.
 */
export function fixturePolicy(rigor: Draft['rigor']): Record<string, unknown> {
  return {
    version: 2,
    rigor,
    claimChecks: [...POLICY_FALLBACK.claimChecks],
    stressChecks: [...POLICY_FALLBACK.stress[rigor]],
    thresholds: Object.fromEntries(Object.entries(POLICY_FALLBACK.thresholds).map(([id, value]) => [id.replace(/_([a-z0-9])/g, (_, c: string) => c.toUpperCase()), value])),
    seedMetric: 'mean_fold_roc_auc',
    seedMinimum: 4,
    sha256: { quick: '1a'.repeat(32), standard: '2b'.repeat(32), thorough: '3c'.repeat(32) }[rigor],
  }
}

const ASSETS_BY_UNIVERSE: Readonly<Record<string, number>> = { watchlist: 14, covered: 686, us: 300, eu: 150, apac: 120 }

export function assetCount(draft: Draft): number {
  return draft.sentence.universe === 'picks' ? draft.assets.length : ASSETS_BY_UNIVERSE[draft.sentence.universe] ?? 14
}

function layerCount(values: Draft['values'], layer: Layer, skip?: string): number {
  let count = 1
  for (const p of PARAMS) {
    if (p.layer !== layer || p.id === skip) continue
    if ((p.id === 'gain' || p.id === 'loss') && !(values.label ?? []).includes('barrier')) continue
    count *= Math.max(1, (values[p.id] ?? []).length)
  }
  return count
}

/** The months kept apart, up to the last day the fixtures know. */
function lastMonths(months: number): Readonly<{ from: string; to: string; months: number }> {
  const to = new Date(daysAgoIso(1))
  const from = new Date(to)
  from.setUTCMonth(from.getUTCMonth() - months)
  return { from: from.toISOString().slice(0, 10), to: to.toISOString().slice(0, 10), months }
}

/** The synthetic price list. A real quote comes from the platform. `ownStep`: the hold-out is asked for and paid later (ENG-504), so it leaves the price of the run. */
export function quoteDraft(draft: SearchDraft, remaining: number, data: 'ok' | 'stale' | 'partial', resetsOn: string, ownStep = false): Quote {
  const v = draft.values
  const assets = assetCount(draft)
  const reuse = draft.reuseTestId !== null
  const rf = RIGOR_FACTOR[draft.rigor]
  const sf = assets <= 10 ? 1 : assets <= 50 ? 1.5 : 2
  const chk = CHECK_COST[draft.rigor]
  // B4.8: each compared model setting is a training of its own.
  const modelCombos = layerCount(v, 'model', 'model') * hyperCombinations(draft.hyper)
  const signalCombos = layerCount(v, 'signal')
  const tradeCombos = layerCount(v, 'backtest')
  const models = (v.model ?? ['gbm']).map(String)
  const baseSum = models.reduce((a, m) => a + (MODEL_BASE[m] ?? 2), 0)
  const trainings = reuse ? 0 : models.length * modelCombos
  const runs = reuse ? 1 : trainings
  const train = reuse ? 0 : baseSum * modelCombos * rf * sf
  const builds = runs * signalCombos
  const sims = builds * tradeCombos
  const rules = builds * 0.05
  const trade = sims * 0.02
  const checks = sims * chk
  // ENG-828: the search is part of the training, priced at budget × 0.8 × the training charged.
  const searched = draftSearch(draft)
  const budget = searched && !reuse ? searched.budget : 0
  const search = budget * SEARCH_TRAINING_SHARE * train
  const hist = Number((v.history ?? [3])[0])
  const trains = (v.train ?? [504]).map(Number)
  const tests = (v.test ?? [63]).map(Number)
  // As the platform compiles it (`holdout_window`): a hold-out is never shrunk, so one that leaves too little before it is not kept, and not priced (ENG-554).
  const before = Math.max(0, hist - (draft.holdout?.months ?? 0) / 12) * CALENDAR_DAYS_PER_YEAR
  const kept = !!draft.holdout && Math.min(...trains) + Math.min(...tests) <= (before * 252) / 365
  const inRun = kept && !ownStep
  const sealed = inRun ? HOLDOUT_FACTOR * (train + search + rules + trade) : 0
  const total = Math.max(0.1, train + search + rules + trade + checks + sealed)
  const naive = Math.max(total, sims * ((baseSum / models.length) * rf * sf + 0.07 + chk))

  const lines: QuoteLine[] = [
    { key: 'data', label: 'Data', amount: 0, note: 'Today’s snapshot' },
    { key: 'training', label: trainings === 1 ? 'Training · 1 model' : `Training · ${trainings} models`, amount: train, note: reuse ? 'Reused, not charged' : null },
    ...(budget ? [{ key: 'search', label: `Search · ${budget} settings per window`, amount: search, note: 'Each configuration tried counts as a trial' }] : []),
    { key: 'rules', label: `Rules · ${builds} ${builds === 1 ? 'set' : 'sets'}`, amount: rules, note: null },
    { key: 'simulations', label: `Simulations · ${sims}`, amount: trade, note: null },
    { key: 'checks', label: 'Checks', amount: checks, note: draft.rigor === 'quick' ? 'Quick runs skip the extra checks' : null },
  ]
  if (inRun) lines.push({ key: 'holdout', label: 'Hold-out · sealed pass', amount: sealed, note: 'Kept apart until opened once' })

  const findings: PreflightFinding[] = []
  const train_ = Math.max(...trains)
  const folds = Math.floor((hist * CALENDAR_DAYS_PER_YEAR - train_) / tests[0])
  if (draft.holdout && !kept) {
    findings.push({ severity: 'warn', title: 'Adjusted to what the data allows', detail: `The history is too short to keep ${draft.holdout.months} months apart and still learn and test before them; this run keeps no hold-out.`, fix: null })
  }
  // ENG-828: a searched setting also compared with several values is refused with the served reason (`invalid`).
  if (searched && SEARCH && Object.entries(draft.hyper?.values ?? {}).some(([key, list]) => list.length > 1 && isSearchable(SEARCH, key.split('.')[0], key.split('.')[1]))) {
    findings.push({ severity: 'block', title: 'Check this choice', detail: SEARCH.conflict, fix: null })
  }
  if (data === 'partial' && draft.families.includes('Growth')) {
    findings.push({ severity: 'block', title: 'Growth signals are out of date', detail: 'The latest Growth data is 4 days old; a run needs the last 3 days.', fix: { key: 'dropGrowth', label: 'Leave Growth out' } })
  }
  if (data === 'stale') findings.push({ severity: 'warn', title: 'Prices are 2 days old', detail: 'Results use prices up to Oct 12. Run again tomorrow for the latest.', fix: null })
  if (folds < 4) {
    findings.push({ severity: 'block', title: 'Not enough history for four test periods', detail: `With ${hist} ${hist === 1 ? 'year' : 'years'} of history and a ${train_}-day learning window there are ${Math.max(0, folds)} separate test periods. Four is the minimum.`, fix: { key: 'moreHistory', label: 'Use 5 years of history' } })
  }
  if (draft.sentence.universe === 'picks' && assets >= 2 && assets < 5) {
    findings.push({ severity: 'warn', title: `Only ${assets} stocks`, detail: 'With so few stocks, one name can drive the whole result. Five or more is steadier.', fix: null })
  }
  if (draft.sentence.universe === 'picks' && assets < 2) {
    findings.push({ severity: 'block', title: 'Choose at least two stocks', detail: 'A run needs a few stocks to compare.', fix: null })
  }
  if ((draft.sentence.universe === 'eu' || draft.sentence.universe === 'apac') && (v.bench ?? []).includes('market') && ((v.label ?? []).includes('outperform') || (v.label ?? []).includes('fall-less'))) {
    findings.push({ severity: 'warn', title: 'US benchmark for non-US stocks', detail: 'Currency and market hours differ, so the comparison may mislead.', fix: null })
  }
  if (sims > 60) findings.push({ severity: 'warn', title: `${sims} variants is a lot`, detail: 'Large sets are easy to over-read. The best of many will often be luck.', fix: null })
  if (draft.sentence.universe === 'covered' && isSetOfTests(v)) {
    findings.push({ severity: 'warn', title: 'A set across every covered stock is expensive', detail: 'Try it on a smaller list first, then widen.', fix: null })
  }
  if (total > remaining) {
    findings.push({ severity: 'block', title: 'Not enough credit', detail: `This needs ${total.toFixed(1)} and ${remaining.toFixed(1)} is left. Your allowance renews on ${resetsOn}.`, fix: { key: 'quick', label: 'Switch to Quick' } })
  }
  // Distinct work by stage (finance-backend #164): the fixture's counts are already distinct.
  const stageCounts = { version: 1 as const, variants: sims, data: 1, features: 1, labels: 1, trainings, predictions: trainings, ruleSets: builds, simulations: sims, evaluations: sims, distinctVariants: sims, duplicates: [] }
  // ENG-892: one variant of each model, priced by the same formula as a one-model, one-variant draft.
  const perModel = Object.keys(MODEL_BASE).map((model) => {
    // finance-backend preflight blocks ridge with a gain-before-loss label: it cannot run, so no price.
    if (model === 'ridge' && (v.label ?? []).includes('barrier')) return { model, amount: null, reason: 'not_for_this_draft' }
    const one = (reuse ? 0 : MODEL_BASE[model] * rf * sf) + 0.05 + 0.02 + chk
    return { model, amount: Math.max(0.1, one + (inRun ? HOLDOUT_FACTOR * (one - chk) : 0)), reason: null }
  })
  // The hold-out of one variant learns, decides and trades once more, without the checks.
  const later = models.map((m) => Math.round(Math.max(0.1, (MODEL_BASE[m] ?? 2) * rf * sf + 0.07) * 1000) / 1000)
  const ofOne = ownStep ? { holdout: kept ? { ...lastMonths(draft.holdout!.months), least: Math.min(...later), most: Math.max(...later), seconds: 1210 } : null } : {}
  return { ...ofOne, unit: CREDIT_UNIT, lines, total, naiveTotal: naive, variants: sims, trainings, ruleSets: builds, simulations: sims, findings, checkPolicy: fixturePolicy(draft.rigor), stageCounts, stageCountsUnavailable: null, refusal: null, perModel, perModelUnavailable: null }
}
