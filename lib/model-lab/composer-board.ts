import type { BenchmarkRole, CapabilityAvailability, CapabilityBlock, CapabilityJob, Conditions, FeatureEntry, FeatureFamily, Scalar } from './capabilities'
import type { Quote } from './contract'
import { inputWords } from './input-words'
import { reasonText, reasonWord } from './results'
import { REPORT_BLOCKS } from './run-report'
import { MISSING_REASON } from '../missing-value'

/*
 * The pure part of the round-3 composer boards (Composer1..7) that `composer-steps.ts` does
 * not hold: which result blocks a job's report shows, the catalogue bars of the Features step,
 * the selected-features rows, and the walk-forward schedule drawn from the served settings.
 * Everything here reads served fields; where the platform serves nothing the caller draws
 * "Being built" in place.
 */

/* ---------- Job: what it is judged on, its classes, the benchmark's part ---------- */

/** One served job fact as the board draws it: Being built (an older backend), a value, or a missing value with its reason. */
export type JobFactCell =
  | Readonly<{ kind: 'being-built' }>
  | Readonly<{ kind: 'value'; text: string }>
  | Readonly<{ kind: 'missing'; word: string; detail: string }>

/** What the benchmark does in a job (`benchmark_role`), in the board's words. */
export const BENCHMARK_ROLE_WORDS: Readonly<Record<BenchmarkRole, string>> = {
  defines_target: 'Sets the target',
  judges: 'Judges the result',
  none: 'Not used',
}

/** Why a job fact is null (`jobs[].unavailable`). A job that trains no model says so of itself; on a run's page the same code speaks of the run. */
const jobFactReason = (code: string | undefined): Readonly<{ word: string; detail: string }> =>
  code === 'no_model_trained' ? { word: MISSING_REASON.noModel, detail: 'A signal test trains no model.' } : { word: reasonWord(code), detail: reasonText(code) }

/** The words a count of classes reads as; null when the count has none of its own. */
export function classesGloss(job: CapabilityJob, classes: number): string | null {
  if (classes === 2) return 'Yes or no'
  if (classes === 3 && job.derivedFrom?.field === 'sentence.does' && job.derivedFrom.value === 'barrier') return 'Gain, loss or neither'
  return null
}

/** The job's `measure`, `classes` or `benchmark_role` cell, from the served facts only. */
export function jobFactCell(job: CapabilityJob, field: 'measure' | 'classes' | 'benchmark_role'): JobFactCell {
  const facts = job.facts
  if (!facts) return { kind: 'being-built' }
  const value = field === 'measure' ? facts.measure?.name ?? null
    : field === 'classes' ? (facts.classes === null ? null : String(facts.classes))
    : facts.benchmarkRole === null ? null : BENCHMARK_ROLE_WORDS[facts.benchmarkRole]
  if (value !== null) return { kind: 'value', text: value }
  return { kind: 'missing', ...jobFactReason(facts.unavailable[field]) }
}


/* ---------- Job: the report a job shows ---------- */

/** Report blocks the board's chips name, in report order; every `honesty.*` block folds into one "Checks" chip. */
const CHIP_BLOCKS = [
  'outcome.headline',
  'outcome.equity',
  'outcome.wins_losses',
  'outcome.time_to_outcome',
  'outcome.drawdowns',
  'tradability.costs',
  'prediction.predicted_vs_actual',
  'prediction.error_by_size',
  'risk_event.falls_caught',
  'risk_event.false_alarms',
  'risk_event.warning_time',
  'risk_event.calibration',
  'ranking.top_vs_bottom',
  'ranking.rank_ic',
  'ranking.turnover',
] as const

export type ReportChip = Readonly<{ id: string; title: string; availability: CapabilityAvailability | null }>

/**
 * "Report shows" (Composer1 table, Composer7 chips): the job's served `result_blocks` that the
 * board names, with each block's served availability, then one "Checks" chip when the job's
 * report holds any check block. `rest` counts the served blocks the chips leave out.
 */
export function reportChips(job: CapabilityJob, blocks: readonly CapabilityBlock[]): Readonly<{ chips: readonly ReportChip[]; rest: number }> {
  const byId = new Map(blocks.map((b) => [b.id, b] as const))
  const named = CHIP_BLOCKS.filter((id) => job.resultBlocks.includes(id))
  const chips: ReportChip[] = named.map((id) => ({ id, title: chipTitle(job, id), availability: byId.get(id)?.availability ?? null }))
  const checks = job.resultBlocks.filter((id) => id.startsWith('honesty.'))
  if (checks.length > 0) chips.push({ id: 'checks', title: 'Checks', availability: null })
  return { chips, rest: job.resultBlocks.length - named.length - checks.length }
}

function chipTitle(job: CapabilityJob, id: string): string {
  // The headline names what the job measures (Composer1: "Ahead of benchmark" for Beat).
  if (id === 'outcome.headline') return job.id === 'beat' ? 'Ahead of benchmark' : job.id === 'rise' ? 'Hit rate' : 'Headline'
  return REPORT_BLOCKS[id]?.title ?? id
}

/* ---------- Features: the catalogue bars ---------- */

/** The board's names for the catalogue's served sources (BE-40 `source`); an unknown source keeps its id, spaced. */
const SOURCE_WORDS: Readonly<Record<string, string>> = {
  technical: 'Technical',
  cross_sectional: 'Ranks across stocks',
  macro: 'Market and macro',
  return_metric: 'Return measures',
  entity_attribute: 'Company facts',
  composite: 'Composites',
  contextual: 'Context',
}

export type CatalogueRow = Readonly<{
  source: string
  label: string
  /** One tick per feature, in served order: `used` when this draft reads it, `open` when it can be chosen. */
  ticks: readonly Readonly<{ id: string; used: boolean; available: boolean }>[]
  available: number
  notYet: number
}>

/**
 * Composer4 "Catalogue": one row per served source, one tick per feature. "In this run" is
 * the composer's own choice (the base columns plus the chosen families' columns), never the
 * served `in_runs`, which says whether a run can take the column today (it is in
 * `runnable_columns`), not whether this run takes it.
 */
export function catalogueRows(catalogue: readonly FeatureEntry[], inRun: ReadonlySet<string>): readonly CatalogueRow[] {
  const order: string[] = []
  const bySource = new Map<string, FeatureEntry[]>()
  for (const entry of catalogue) {
    const source = entry.source ?? 'other'
    if (!bySource.has(source)) {
      bySource.set(source, [])
      order.push(source)
    }
    bySource.get(source)!.push(entry)
  }
  return order.map((source) => {
    const entries = bySource.get(source)!
    const available = entries.filter((e) => e.availability.state === 'available').length
    return {
      source,
      label: SOURCE_WORDS[source] ?? source.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase()),
      ticks: entries.map((e) => ({ id: e.id, used: inRun.has(e.id), available: e.availability.state === 'available' })),
      available,
      notYet: entries.length - available,
    }
  })
}

/* ---------- Features: the selected rows ---------- */

export type SelectedFeature = Readonly<{
  id: string
  /** The family the column comes from; null for the base columns every run reads ("Always in"). */
  family: string | null
  /** What it measures in plain words, or the served description for an input without them, once the catalogue is served; null otherwise (the cell is Being built). */
  measures: string | null
}>

/** Composer4 "Selected features": the base columns, then each chosen family's served columns, with what each measures once the catalogue is served. */
export function selectedFeatures(baseColumns: readonly string[], families: readonly FeatureFamily[], chosen: readonly string[], catalogue: readonly FeatureEntry[] | null): readonly SelectedFeature[] {
  const described = new Map((catalogue ?? []).map((e) => [e.id, e.description === null ? null : inputWords(e.id) ?? e.description] as const))
  const rows: SelectedFeature[] = baseColumns.map((id) => ({ id, family: null, measures: described.get(id) ?? null }))
  for (const family of families) {
    if (!chosen.includes(family.id)) continue
    for (const id of family.columns) rows.push({ id, family: family.id, measures: described.get(id) ?? null })
  }
  return rows
}

/* ---------- Model: how it is tested ---------- */

export type WalkStep = Readonly<{ learnFrom: number; learnTo: number; testTo: number }>

export type WalkSchedule = Readonly<{
  /** Calendar days on the axis: the history asked for, less the sealed months when kept apart. */
  days: number
  /** Calendar days sealed at the end (the hold-out), 0 when none. */
  sealed: number
  steps: readonly WalkStep[]
  /** Every step the settings make; `steps` keeps the newest `cap` of them. */
  count: number
  /** Calendar days each step learns on, and is tested on. */
  learn: number
  test: number
  /** The last trading days of the learning window, not used to learn. */
  embargo: number
  /** Each step learns from the first day ("All history"), not only its last `learn` days. */
  expanding: boolean
}>

/** Calendar days in a year. History, learning window, test length and hold-out are all calendar time on the platform (`train` 365 = 1 year). */
export const CALENDAR_DAYS_PER_YEAR = 365

/**
 * Composer5 "How it is tested": the walk-forward windows the served settings describe
 * (history years, learning window, test length, hold-out months), in calendar days, as the
 * platform counts them. This is the schedule those settings define, drawn before the run; the
 * run's own folds are served after it (`data.folds`). Each test starts where its learning window
 * ends: the gap (`embargo`, in trading days) is taken from the end of that window, so it moves no
 * test. `expanding` (served `window`): the same steps, each learning from the first day, as
 * finance-backend compiles it. At most `cap` steps drawn.
 */
export function walkSchedule(args: Readonly<{ historyYears: number; train: number; test: number; embargo: number; holdoutMonths: number | null; expanding?: boolean; cap?: number }>): WalkSchedule | null {
  const { historyYears, train, test, embargo, holdoutMonths, expanding = false, cap = 24 } = args
  if (![historyYears, train, test, embargo].every((n) => Number.isFinite(n) && n >= 0) || test <= 0 || train <= 0) return null
  const total = Math.round(historyYears * CALENDAR_DAYS_PER_YEAR)
  const sealed = holdoutMonths ? Math.round((holdoutMonths / 12) * CALENDAR_DAYS_PER_YEAR) : 0
  const days = total - sealed
  const steps: WalkStep[] = []
  for (let start = 0; start + train + test <= days; start += test) {
    steps.push({ learnFrom: expanding ? 0 : start, learnTo: start + train, testTo: start + train + test })
  }
  if (steps.length === 0) return { days, sealed, steps, count: 0, learn: train, test, embargo, expanding }
  // Too many to read: keep the last `cap`, which end at the newest data.
  return { days, sealed, steps: steps.slice(-cap), count: steps.length, learn: train, test, embargo, expanding }
}

const daysText = (n: number, kind: 'calendar' | 'trading') => `${n} ${kind} ${n === 1 ? 'day' : 'days'}`

/** "About 9 tests, one after the other.": the real dates can make one more or one fewer. */
export const aboutTests = (count: number): string => (count === 1 ? 'About 1 test.' : `About ${count} tests, one after the other.`)
export const learnsText = (plan: Pick<WalkSchedule, 'learn' | 'expanding'>): string => (plan.expanding ? 'Learns from the first day' : `Learns from ${daysText(plan.learn, 'calendar')}`)
export const testsText = (plan: Pick<WalkSchedule, 'test'>): string => `Tests on ${daysText(plan.test, 'calendar')}`
/** The gap in its own unit: it is trading days, the rest of the drawing is calendar days. */
export const gapText = (embargo: number): string => (embargo ? `Gap of ${daysText(embargo, 'trading')} before each test` : 'No gap before each test')

/**
 * Whether a quote says that the final months asked for are not kept apart. The platform says so with a null
 * `holdout` (ENG-504), unless the draft could not be worked out at all. One that runs the hold-out inside the
 * main test prices it on a line of its own (`holdout`) and leaves that line out when no variant keeps one
 * (ENG-554), with the reason among its findings. A quote of an older backend names no line, so it says nothing.
 */
export function holdOutNotKept(quote: Pick<Quote, 'lines' | 'holdout' | 'stageCountsUnavailable'> | null): boolean {
  if (quote?.holdout !== undefined) return quote.holdout === null && !quote.stageCountsUnavailable
  return !!quote && quote.lines.some((line) => line.key) && !quote.lines.some((line) => line.key === 'holdout')
}

/* ---------- the boards' words for served settings (Composer5..7) ---------- */

/**
 * A served setting as its board names it: a short label, a one-line hint and short option words.
 * The served label stays the accessible description (`title`); the value sent is unchanged.
 */
export type BoardWords = Readonly<{ label?: string; hint: string; options?: Readonly<Record<string, string>> }>

export const BOARD_WORDS: Readonly<Record<string, BoardWords>> = {
  // Composer2 · Stocks
  history: { label: 'History', hint: 'Years of prices it learns and tests on.' },
  horizon: { label: 'Trading days ahead', hint: 'How far ahead each answer looks.' },
  benchmark_symbol: { label: 'Ticker', hint: 'Must be in the research dataset.' },
  margin: { label: 'Beats by at least', hint: 'Smaller wins count as misses.' },
  lag: { label: 'Features delayed by', hint: 'Reads features this old.' },
  // Composer5 · Model
  train: { label: 'Learns from', hint: 'Calendar days each step learns on.' },
  test: { label: 'Tests on', hint: 'Calendar days each step is tested on.' },
  embargo: { label: 'Gap (embargo)', hint: 'Last trading days before each test, not used to learn.' },
  window: { label: 'Window', hint: 'Rolling forgets old years.' },
  // Composer6 · Rules
  conf: { label: 'Buy at', hint: 'Enters when at least this sure.' },
  exitgap: { label: 'Sell below', hint: 'Goes to cash below this.' },
  smooth: { label: 'Smooth over', hint: 'Signals flip less.' },
  minhold: { label: 'Hold at least', hint: 'Stops very short trades.' },
  cool: { label: 'Wait after selling', hint: 'Before buying it again.' },
  decay: { label: 'If the model fades', hint: 'When recent accuracy drops.', options: { ignore: 'Ignore', reduce: 'Halve', suppress: 'Stand aside' } },
  direction: { label: 'Direction', hint: 'What a sell means.' },
  portfolio: { label: 'Portfolio', hint: 'Which signals become positions.' },
  topn: { label: 'How many to hold', hint: 'Stocks held at once.' },
  sizing: { label: 'Size', hint: 'How much each buy gets.', options: { constant: 'Same each time', conviction: 'Bigger when surer' } },
  pmode: { label: 'Split money', hint: 'Between stocks held together.', options: { target: 'By signal', equal: 'Equal' } },
  // The served label ("Maximum gross exposure", ENG-1000) names it; the cap counts shorts too.
  maxexp: { hint: 'Cap on longs plus shorts.' },
  regime: {
    label: 'Market condition',
    hint: 'Holds only on matching days.',
    options: { any: 'Any', calm: 'Calm', volatile: 'Volatile', falling: 'Falling', rising: 'Rising', pullback: 'Pullback' },
  },
  // Composer7 · Review
  cost: { label: 'Trading cost', hint: 'Each buy and sell.' },
  slip: { label: 'Slippage', hint: 'Price moving as you trade.' },
  exec: { label: 'Trades at', hint: 'After the signal.' },
}

/** Numbers the boards draw as a line with its box (Composer0 "Track and box": buy at, history); the rest are a box and its range. */
export const TRACK_SETTINGS: ReadonlySet<string> = new Set(['conf', 'exitgap', 'history'])

/**
 * Composer6: the rules on confidence, in board order; the Positions group in board order (`topn`
 * is drawn inside Portfolio's "The best few", ENG-890); Composer7's costs.
 */
export const RULE_SETTINGS = ['conf', 'exitgap', 'smooth', 'minhold', 'cool', 'decay'] as const
export const POSITION_SETTINGS = ['direction', 'sizing', 'portfolio', 'topn', 'pmode', 'maxexp', 'regime'] as const

/** The model as the rail says it (Composer1..7: "Boosting · sealed year"). */
export const MODEL_SHORT: Readonly<Record<string, string>> = {
  logit: 'Logistic',
  ridge: 'Ridge',
  knn: 'Neighbours',
  svm: 'Support vector',
  forest: 'Forest',
  gbm: 'Boosting',
}

/**
 * Composer0 "Off for this setup": why a served setting does not apply now, from its served
 * `applies_when` and the served labels of the settings it names ("Only with Gains before it
 * loses"). Null when a named setting or value has no served label: the caller says it plainly.
 */
export function offReason(when: Conditions, labelOf: (setting: string, value: Scalar) => string | null): string | null {
  const alternatives: string[] = []
  for (const alt of when) {
    const parts: string[] = []
    for (const [key, allowed] of Object.entries(alt)) {
      const words = allowed.map((v) => labelOf(key, v))
      if (words.length === 0 || words.some((w) => w === null)) return null
      parts.push((words as string[]).join(' or '))
    }
    if (parts.length === 0) return null
    alternatives.push(parts.join(' and '))
  }
  return alternatives.length > 0 ? `Only with ${alternatives.join(', or ')}` : null
}

/** When `offReason` cannot name the choices: the plain reason, never an id. */
export const OFF_REASON_FALLBACK = 'Not used with these choices.'

/** The benchmark cards' names; the benchmark's own label and hint come from its role (`benchmarkBlock`). */
const BENCH_OPTIONS = { market: 'SPY', 'big-tech': 'QQQ', 'total-market': 'VTI', 'small-caps': 'IWM', peers: 'My other stocks' } as const

/**
 * Composer3: where the benchmark sits and what it is called, from the job's served
 * `benchmark_role` only. `defines_target`: inside "What is a hit" ("Beat"). `judges`: its own
 * quieter block after Hit means ("Compared with"). `none`, or no role served: no benchmark block.
 */
export type BenchmarkBlock = Readonly<{ role: 'defines_target' | 'judges'; place: 'hit' | 'after'; words: BoardWords }>

export function benchmarkBlock(job: CapabilityJob | null): BenchmarkBlock | null {
  const role = job?.facts?.benchmarkRole ?? null
  if (role === 'defines_target') return { role, place: 'hit', words: { label: 'Beat', hint: 'Sets what counts as a hit.', options: { ...BENCH_OPTIONS, cash: 'None' } } }
  if (role === 'judges') return { role, place: 'after', words: { label: 'Compared with', hint: 'For the report. A hit stays the same.', options: { ...BENCH_OPTIONS, cash: 'Nothing' } } }
  return null
}

/**
 * A setting whose served `applies_when` names only the job (`label`) belongs to another job's
 * composer: it is not drawn, not even as "Off for this setup" (ENG-890).
 */
export function onlyForOtherJob(when: Conditions | null): boolean {
  return when !== null && when.length > 0 && when.every((alt) => Object.keys(alt).length > 0 && Object.keys(alt).every((key) => key === 'label'))
}

/** Composer3 benchmark cards: each card's line under its ticker (board words). */
export const BENCH_SUB: Readonly<Record<string, string>> = {
  market: 'US market',
  'big-tech': 'Big tech',
  'total-market': 'Total market',
  'small-caps': 'Small caps',
  peers: 'An average of peers',
  cash: 'Results stand alone',
}

/**
 * Composer3 "Hit means": the rule a job is compiled to (finance-backend `model_lab_compiler`:
 * `binary_forward_return` above 0; `outperform` measures it as the stock's return minus the
 * benchmark's, above the margin when one above 0 is set; `barrier` reaches the gain before the
 * loss). `margin`: one value, or every compared one ("above 0.5% or 1%"). Null for a job without a known rule.
 */
export function hitRule(does: string, benchmark: string | null, gain: number | null, loss: number | null, margin: number | readonly number[] | null = null): string | null {
  if (does === 'outperform') {
    if (!benchmark) return null
    const margins = [...new Set((margin === null ? [] : typeof margin === 'number' ? [margin] : margin).filter(Number.isFinite).map((m) => (m > 0 ? m : 0)))]
    return `Return minus ${benchmark}’s is above ${(margins.length > 0 ? margins : [0]).map((m) => `${m}%`).join(' or ')}`
  }
  if (does === 'rise') return 'Return over the hold is above 0%'
  if (does === 'barrier' && gain !== null && loss !== null) return `Gains ${gain}% before it loses ${loss}%`
  return null
}

/** Composer3: a number setting's quick values beside its box (board words: a week, two weeks, a month, a quarter). */
export const SETTING_PICKS: Readonly<Record<string, readonly number[]>> = { horizon: [5, 10, 21, 63] }

/**
 * Composer7's check words (board). The run pages keep their own (`check-policy.ts` CHECK_WORDS);
 * the composer reads them as questions before a run, without statistics' names or hashes.
 */
export const CHECK_BOARD_WORDS: Readonly<Record<string, string>> = {
  excess_after_costs: 'Beats the benchmark after costs',
  sharpe_above_chance: 'Sharpe above the luck line',
  deflated_sharpe: 'Sharpe after counting tries',
  skill_above_base_rate: 'Better than the base rate',
  calibrated: 'Confidence means what it says',
  costs_x2: 'Costs doubled',
  one_day_late: 'Trades one day late',
  break_even_cost: 'Break-even cost',
  each_sub_period: 'Each third of the period',
  skill_positive_per_fold: 'Positive in each test step',
  other_seeds_agree: 'Other seeds agree',
  placebo: 'Shuffled answers find nothing',
}

/** Composer7's matrix rows, in the board's order; a row the quote's policy does not price is Being built. */
export const BOARD_CLAIM_ROWS = ['excess_after_costs', 'sharpe_above_chance', 'deflated_sharpe', 'skill_above_base_rate', 'calibrated'] as const
export const BOARD_STRESS_ROWS = ['costs_x2', 'one_day_late', 'break_even_cost', 'each_sub_period', 'skill_positive_per_fold', 'other_seeds_agree'] as const

/**
 * The matrix rows whose results are the luck block (`honesty.chance_line`): the same rows the run
 * report keeps for it (`LOCKED_STRUCTURE`: Sharpe above chance, Deflated Sharpe, Other seeds,
 * Placebo). When that block is served `locked_plan` to the viewer, these rows run but their
 * results show on its plan only (Composer7 "Locked · plan").
 */
export const LUCK_BLOCK = 'honesty.chance_line'
export const LUCK_ROWS: readonly string[] = ['sharpe_above_chance', 'deflated_sharpe', 'other_seeds_agree', 'placebo']
