import type { CheckFamilies, FamilyCheck, FamilyCheckId, GuardState, ParamValue, PredictionReliability, ResultDimension, StressBlock, TestPeriods, TestResults, UnscoredTail, Variant, VariantDetail } from './contract'
import { formatFullDay } from '../format-date'
import { formatParam, paramById } from './params'
import { reasonText, reasonWord } from './results'
import { NOT_SERVED, type RunIndexItem } from './run-index'
import { failedRun } from './runs-view'
import { periodLeftOut, periodNotScored, variantFailedWhy } from './test-periods'

/*
 * What the round-3 result boards read (RunReport, RunReport-Checks, RunSet, Compare), as plain
 * functions of the served data so the pages, their tests and the fixtures read the same rules.
 *
 * Units, from finance-backend main (docs/model-lab-api.md, app/model_lab_stress.py):
 * - `variants[].net_return`, `stress.scenarios[].net_return | benchmark_return | max_drawdown`,
 *   `drawdown_episodes[].depth`, run index `numbers.*_return`: PERCENT (35.7 is +35.7%);
 * - `excess_points`, `sub_periods[].excess_points`, compare `difference_points`: percentage POINTS;
 * - `break_even.*_bps`: basis points.
 * Nothing here takes a fraction: format with `percentText`/`pointsText`, never `pct()` (ui.tsx).
 * Nothing here derives a value the backend does not serve: a part it does not serve is `null`
 * and the page draws "Being built" in its place.
 */

const MINUS = '−'

/** A served PERCENT, signed, one decimal: 35.7 → "+35.7%". */
export function percentText(value: number, digits = 1): string {
  const text = Math.abs(value).toFixed(digits)
  return `${value < 0 && Number(text) !== 0 ? MINUS : '+'}${text}%`
}

/** A served fall in PERCENT, always drawn as a loss: 18.8 or −18.8 → "−18.8%". */
export function fallText(value: number, digits = 1): string {
  return `${MINUS}${Math.abs(value).toFixed(digits)}%`
}

/** Served percentage POINTS, signed: 11.7 → "+11.7 pts". */
export function pointsText(value: number, digits = 1): string {
  const text = Math.abs(value).toFixed(digits)
  return `${value < 0 && Number(text) !== 0 ? MINUS : '+'}${text} pts`
}

/** The tone of a signed served number: green above zero, red below, ink at zero (red only for a loss). */
export const signTone = (value: number | null | undefined): 'up' | 'down' | 'flat' => (value == null || Math.abs(value) < 0.05 ? 'flat' : value > 0 ? 'up' : 'down')

/* ---------- the run's setting values, in the reader's words ---------- */

/** A served setting value in the composer's words ("Gradient boosting", "10 days"); null when absent. */
export function settingText(values: Readonly<Record<string, ParamValue>> | null | undefined, id: string): string | null {
  const v = values?.[id]
  if (v === undefined || v === null) return null
  try {
    paramById(id)
    return formatParam(id, v)
  } catch {
    return String(v)
  }
}

/** A dimension value's label, as the set serves it. */
export function dimensionLabel(dim: ResultDimension, value: ParamValue | undefined): string {
  const at = dim.values.findIndex((x) => x === value)
  return at >= 0 ? dim.labels[at] ?? String(value) : String(value ?? '')
}

/* ---------- headline, worst fall, costs (Overview cards) ---------- */

/** The as-run stress row (`scenario: base`): the variant's own run, served on the variant detail. */
export function baseScenario(stress: StressBlock | null | undefined) {
  return stress?.scenarios.find((s) => s.scenario === 'base') ?? null
}

export type HeadlineBars = Readonly<{ run: number | null; benchmark: number | null }>

/**
 * The headline's two bars, in PERCENT: the run's return after costs (`variants[].net_return`)
 * and its benchmark's over the same days, from the as-run stress row or, failing that, the run
 * index row of this run (both served, both percent). Null where neither is served.
 */
export function headlineBars(v: Variant, detail: VariantDetail | null, indexBenchmark: number | null | undefined): HeadlineBars {
  return { run: v.netReturn, benchmark: servedBenchmarkReturn(detail, indexBenchmark) }
}

/**
 * The benchmark's total return in PERCENT, as served, in this order: the as-run stress row's
 * benchmark return; the declared line of `benchmarks.series` (R5 D2, `total_return`); the run
 * index row's `numbers.benchmark_return` (a single run's own row). With none of them served the
 * bar stands as "Being built": a total is never worked out here from the benchmark equity (FV-37). Null when none is served: never estimated.
 */
export function servedBenchmarkReturn(detail: VariantDetail | null, indexBenchmark: number | null | undefined): number | null {
  const base = baseScenario(detail?.stress)?.benchmarkReturn
  if (base != null) return base
  const declared = detail?.benchmarks?.series.find((line) => line.declared)?.totalReturn
  if (declared != null && Number.isFinite(declared)) return declared
  return indexBenchmark ?? null
}

/** A served share (0 to 1) in PERCENT, unsigned, one decimal: 0.532 → "53.2%". */
export const shareText = (value: number): string => `${(value * 100).toFixed(1)}%`

/**
 * The base-rate line under "Does it hold up?": how often the target was hit over all test days
 * (`prediction.reliability.base_rate`), and on each step's test days (`folds[].base_rate_out_of_sample`).
 * `being-built` only where the prediction block is not served at all (a backend before #153);
 * served but null, it says the served reason.
 */
export type BaseRateFold = Readonly<{ step: number; value: number | null; missing: Why | null }>
export type BaseRateView =
  | Readonly<{ kind: 'being-built' }>
  | Readonly<{ kind: 'missing'; why: Why }>
  | Readonly<{ kind: 'value'; all: number; folds: readonly BaseRateFold[] }>
/**
 * The reliability rows left out of the bins, each under its own name, zero counts hidden (ENG-664).
 * An older backend serves only their sum, which is neither, so nothing is shown.
 */
export function reliabilityCounts(r: PredictionReliability): Array<[string, number]> {
  const rows: Array<[string, number]> = [['Without a probability', r.rowsWithoutProbability ?? 0], ['No label yet', r.rowsWithoutLabel ?? 0]]
  return rows.filter(([, n]) => n > 0)
}

/**
 * The run's last sessions left without a return, a label or a prediction, and why (ENG-667,
 * ENG-616), for the run panel. The data ends at the run's end when the backend serves it; the
 * last scored session stands in for it on an older backend. Nothing when no session is left
 * out, the block is unavailable, or the backend is older.
 */
export function unscoredTailLine(tail: UnscoredTail | null | undefined): Readonly<{ value: string; why: string }> | null {
  if (!tail) return null
  const unpredicted = tail.sessionsWithoutPrediction ?? 0
  const parts = [
    tail.reason !== null && tail.sessionsWithoutReturn ? `${tail.sessionsWithoutReturn} without a return` : null,
    tail.reason !== null && tail.sessionsWithoutLabel ? `${tail.sessionsWithoutLabel} without a label` : null,
    unpredicted ? `${unpredicted} without a prediction` : null,
  ].filter((p): p is string => p !== null)
  if (!parts.length) return null
  const day = formatFullDay(tail.runEndSession ?? tail.lastSession)
  const end = tail.reason === 'hold_out_cut' ? `Hold-out kept apart after ${day}` : tail.reason === 'data_end' ? `Data ends ${day}` : `Run ends ${day}`
  const past = unpredicted && tail.withoutPredictionReason === 'test_window_past_run_end' ? ' · next test window runs past it' : ''
  return { value: parts.join(' · '), why: `${end}${past}` }
}

/** How many of the test periods were scored, or why that is not known; null where an older backend serves no count. */
export type PeriodsView = Readonly<{ kind: 'value'; periods: TestPeriods }> | Readonly<{ kind: 'missing'; why: Why }>
export function periodsView(of: Readonly<{ testPeriods?: TestPeriods | null; unavailable?: Readonly<Partial<Record<string, string>>> }> | null | undefined): PeriodsView | null {
  if (!of || of.testPeriods === undefined) return null
  return of.testPeriods ? { kind: 'value', periods: of.testPeriods } : { kind: 'missing', why: why(of.unavailable?.testPeriods, reasonWord(undefined)) }
}

export function baseRateView(detail: VariantDetail | null): BaseRateView {
  if (!detail || detail.prediction === undefined) return { kind: 'being-built' }
  const reliability = detail.prediction?.reliability
  if (!reliability) return { kind: 'missing', why: why(detail.unavailable['prediction.reliability'] ?? detail.unavailable.prediction, reasonWord(undefined)) }
  const foldReason = detail.unavailable['prediction.folds']
  const folds = (detail.prediction?.folds ?? []).map((f, i) => {
    const value = periodLeftOut(f) ? null : f.baseRateOutOfSample
    return { step: i + 1, value, missing: value === null ? periodNotScored(f) ?? why(foldReason, reasonWord(undefined)) : null }
  })
  return { kind: 'value', all: reliability.baseRate, folds }
}

/**
 * A variant's worst fall as finance-backend serves it on the results (`variants[].worst_fall`,
 * ENG-374): the value in PERCENT (0 or below), or the served reason, or `being-built` when an
 * older backend sends no field. Read, never derived from the detail's episodes or stress rows.
 */
export type ServedFall =
  | Readonly<{ kind: 'value'; value: number }>
  | Readonly<{ kind: 'missing'; word: string; detail: string }>
  | Readonly<{ kind: 'being-built' }>

export function servedFall(v: Pick<Variant, 'worstFall' | 'unavailable'>): ServedFall {
  if (v.worstFall === undefined) return { kind: 'being-built' }
  if (v.worstFall === null) return { kind: 'missing', word: reasonWord(v.unavailable.worstFall), detail: reasonText(v.unavailable.worstFall) }
  return { kind: 'value', value: v.worstFall }
}

/** The run's worst fall in PERCENT: the as-run stress row's max drawdown, else its deepest fall episode. */
export function worstFall(detail: VariantDetail | null): number | null {
  const base = baseScenario(detail?.stress)
  if (base?.maxDrawdown != null) return -Math.abs(base.maxDrawdown)
  const deepest = detail?.drawdownEpisodes?.[0]?.depth
  return deepest == null ? null : -Math.abs(deepest)
}

export type CostBar = Readonly<{ breakEven: number; charged: number; max: number }>

/** Break-even cost per trade (bps of turnover), what was charged and the grid's end, as `stress.break_even` serves them. */
export function costBar(stress: StressBlock | null | undefined): CostBar | null {
  const b = stress?.breakEven
  if (!b || b.costBps === null) return null
  return { breakEven: b.costBps, charged: b.assumedCostBps, max: Math.max(b.gridMaxCostBps, b.costBps, b.assumedCostBps) }
}

/* ---------- checks: the board's rows, glyphs and words ---------- */

/** The board's four marks (RunReport-Checks key): ✓ holds, a short rule for unclear (drawn, not a dash character), × does not hold, ○ not run. */
export type Glyph = 'holds' | 'unclear' | 'does_not_hold' | 'not_run' | 'measured' | 'does_not_apply'
/**
 * `measured`: a served measure with no served verdict (the fluke chance); `does_not_apply`: a guard
 * this run has no use for (no benchmark). Both are a quiet dot, never a ✓ or ×; the word tells them apart.
 */
export const GLYPH_WORD: Readonly<Record<Glyph, string>> = { holds: 'Holds', unclear: 'Unclear', does_not_hold: 'Does not hold', not_run: 'Not run', measured: 'Measured', does_not_apply: 'Does not apply' }
export const GLYPH_CHAR: Readonly<Record<Glyph, string>> = { holds: '✓', unclear: '', does_not_hold: '×', not_run: '○', measured: '·', does_not_apply: '·' }

/** The mark of one guard, by its served state. */
export const GUARD_GLYPH: Readonly<Record<GuardState, Glyph>> = { holds: 'holds', does_not_hold: 'does_not_hold', not_evaluated: 'not_run', not_applicable: 'does_not_apply' }

/** Each check's row name on the board (four words at most). */
export const BOARD_CHECK_NAME: Readonly<Record<FamilyCheckId, string>> = {
  excess_after_costs: 'Ahead after costs',
  skill_above_base_rate: 'Beats base rate',
  calibrated: 'Calibrated',
  costs_x2: 'Costs ×2',
  one_day_late: 'One day late',
  break_even_cost: 'Break-even cost',
  each_sub_period: 'Each third ahead',
  skill_positive_per_fold: 'Each step ahead',
  sharpe_above_chance: 'Sharpe above chance',
  deflated_sharpe: 'Deflated Sharpe',
  other_seeds_agree: 'Other seeds',
}

/** "Does it hold up?": the board's row order. The luck rows are the other block. */
export const HOLD_UP_ORDER: readonly FamilyCheckId[] = ['excess_after_costs', 'skill_above_base_rate', 'calibrated', 'costs_x2', 'one_day_late', 'break_even_cost', 'each_sub_period', 'skill_positive_per_fold']
/** finance-backend `LUCK_CHECKS`: "Could it be luck?" holds them, with the fluke chance and the placebo. */
export const LUCK_CHECKS: readonly FamilyCheckId[] = ['sharpe_above_chance', 'deflated_sharpe', 'other_seeds_agree']

/** finance-backend `is_luck_row`: a luck check, or a row whose bar the chance line raised. */
export const isLuckRow = (c: Pick<FamilyCheck, 'id' | 'hurdleSource' | 'why'>): boolean =>
  LUCK_CHECKS.includes(c.id) || c.hurdleSource === 'best_of_n_by_chance' || c.why === 'hurdle_rose_with_trials'

export const glyphOf = (state: FamilyCheck['state']): Glyph => (state === 'not_evaluated' ? 'not_run' : state)

const fixed = (x: number, digits: number) => `${x < 0 ? MINUS : ''}${Math.abs(x).toFixed(digits)}`

/** A check's value as the board writes it: "+11.7 pts", "AUC 0.56", "gap 2.1 pp", "31 bps", "1.14 vs 0.71". */
export function checkValueText(c: FamilyCheck, stress?: StressBlock | null): string | null {
  if (c.value === null) return null
  switch (c.scale) {
    case 'points': return pointsText(c.value)
    case 'roc_auc': return `AUC ${c.value.toFixed(2)}`
    case 'probability_gap': return `gap ${(c.value * 100).toFixed(1)} pp`
    case 'cost_multiple': {
      // The break-even cost itself, in bps, is served beside the check (`stress.break_even.cost_bps`).
      const bps = stress?.breakEven.costBps
      return bps != null ? `${Math.round(bps)} bps` : `${c.value.toFixed(1)}×`
    }
    case 'periods': return `${Math.round(c.value)} of 3`
    case 'share_of_folds': return c.sampleSize ? `${Math.round(c.value * c.sampleSize)} of ${c.sampleSize} steps` : `${Math.round(c.value * 100)}% of steps`
    case 'sharpe': return c.hurdleSource === 'best_of_n_by_chance' || c.id === 'sharpe_above_chance' ? `${c.value.toFixed(2)} vs ${c.hurdle.toFixed(2)}` : c.value.toFixed(2)
    case 'probability': return c.value.toFixed(2)
    case 'skill_score': return `${fixed(c.value * 100, 1)}%`
  }
}

export type CheckLine = Readonly<{
  id: FamilyCheckId | 'fluke' | 'placebo'
  /** The served family of a check row; null for the fluke chance and placebo lines. */
  family?: string | null
  /** The served state of a check row, as finance-backend words it; null for a line with no served check. */
  state?: FamilyCheck['state'] | null
  name: string
  glyph: Glyph
  /** The served value in the board's words, or null. */
  value: string | null
  /** Why there is no value, in the reader's word ("Not run", "Not reported"); null when there is one. */
  missing: string | null
  /** The served reason's detail for the tip, when the backend gave one. */
  missingDetail?: string | null
}>

/**
 * Why a value is missing, in the reader's words: the served reason's word and detail when the
 * backend gave one, else `fallback`, which must be true without a reason (FV-19). Never a generic
 * word in place of a served reason.
 */
export type Why = Readonly<{ word: string; detail?: string }>
export function why(reason: string | null | undefined, fallback: string): Why {
  return reason ? { word: reasonWord(reason), detail: reasonText(reason) } : { word: fallback }
}

function line(c: FamilyCheck, stress: StressBlock | null | undefined): CheckLine {
  const value = checkValueText(c, stress)
  // A served reason is said in its own words; "Not run" only for a check not evaluated with none.
  const w = value === null ? why(c.reason, c.state === 'not_evaluated' ? 'Not run' : reasonWord(undefined)) : null
  return { id: c.id, family: c.family, state: c.state, name: BOARD_CHECK_NAME[c.id], glyph: glyphOf(c.state), value, missing: w?.word ?? null, missingDetail: w?.detail ?? null }
}

/**
 * "Does it hold up?": every served claim and stress row that is not a luck row, in the board's
 * order (a row the board does not name goes last), each with its mark and value. Rows the plan
 * withholds are not served, so they are not here: the count is over what is served.
 */
export function holdUpLines(families: CheckFamilies | null | undefined, stress?: StressBlock | null): readonly CheckLine[] {
  if (!families) return []
  const rows = [...families.claim.checks, ...families.stress.checks].filter((c) => !isLuckRow(c))
  const at = (id: FamilyCheckId) => (HOLD_UP_ORDER.includes(id) ? HOLD_UP_ORDER.indexOf(id) : HOLD_UP_ORDER.length)
  return [...rows].sort((a, b) => at(a.id) - at(b.id)).map((c) => line(c, stress))
}

/**
 * "Could it be luck?" on the internal plan: Sharpe above chance and deflated Sharpe from the
 * claim family, the fluke chance (the set's `overfit_probability`, a set only), other seeds from
 * the stress family, and the placebo family (not built: `placebo` null). A row the platform did
 * not serve reads "Not run" with no value, never a pass.
 */
export function luckLines(families: CheckFamilies | null | undefined, results: Pick<TestResults, 'setResults'> & Readonly<{ unavailable?: Readonly<{ setResults?: string | null }> }>, stress?: StressBlock | null): readonly CheckLine[] {
  const find = (id: FamilyCheckId) => [...(families?.claim.checks ?? []), ...(families?.stress.checks ?? [])].find((c) => c.id === id) ?? null
  const notRun = (id: CheckLine['id'], name: string, reason?: string | null): CheckLine => {
    const w = why(reason, 'Not run')
    return { id, name, glyph: 'not_run', value: null, missing: w.word, missingDetail: w.detail ?? null }
  }
  // A row not served says why in the backend's words: not asked for on this rigor (`not_requested`), or its
  // `does_not_apply` reason. "Not run" only when the families say nothing about it.
  const servedWhy = (id: FamilyCheckId): string | null => {
    const fams = [families?.claim, families?.stress]
    if (fams.some((f) => f?.notRequested.includes(id))) return 'not_requested'
    return fams.flatMap((f) => f?.doesNotApply ?? []).find((r) => r.id === id)?.reason ?? null
  }
  const row = (id: FamilyCheckId): CheckLine => {
    const c = find(id)
    return c ? line(c, stress) : notRun(id, BOARD_CHECK_NAME[id], servedWhy(id))
  }
  const fluke = results.setResults?.overfitProbability ?? null
  const flukeLine: CheckLine = fluke
    // CSCV's share of splits where the best ranked at or below the median. No verdict is served for it, so none is drawn.
    ? { id: 'fluke', name: 'Fluke chance', glyph: 'measured', value: `${Math.round(fluke.probability * 100)}%`, missing: null }
    // The set's own reason, else the whole set results' reason (as "Could the pick be luck?" reads it).
    : notRun('fluke', 'Fluke chance', results.setResults ? results.setResults.unavailable.overfitProbability : results.unavailable?.setResults)
  const placebo = families?.placebo ?? null
  const placeboLine: CheckLine = placebo && placebo.checks.length
    ? { id: 'placebo', name: 'Placebo', glyph: placebo.counts.holds === placebo.counts.checks ? 'holds' : placebo.counts.doesNotHold ? 'does_not_hold' : 'unclear', value: `${placebo.counts.holds} of ${placebo.counts.checks}`, missing: null }
    : notRun('placebo', 'Placebo', families?.unavailable.placebo)
  // Any other served row the luck rule claims (a prediction check whose hurdle rose with trials, say) is drawn here too:
  // "Does it hold up?" leaves it out, so it must not vanish from both.
  const named: readonly FamilyCheckId[] = ['sharpe_above_chance', 'deflated_sharpe', 'other_seeds_agree']
  const extra = [...(families?.claim.checks ?? []), ...(families?.stress.checks ?? [])].filter((c) => isLuckRow(c) && !named.includes(c.id)).map((c) => line(c, stress))
  return [row('sharpe_above_chance'), row('deflated_sharpe'), flukeLine, row('other_seeds_agree'), ...extra, placeboLine]
}

/**
 * Whether a served 90% range leaves room for no difference: an end at zero counts, so [0, 0] (two identical
 * series) or [0, 2.1] is never "clear of zero".
 */
export function rangeHoldsZero(range: readonly [number, number]): boolean {
  return range[0] <= 0 && range[1] >= 0
}

/* ---------- under stress ---------- */

/** `missing`: the served reason for a row with no points, or "Not run" for a row the block does not hold. */
export type StressBar = Readonly<{ key: string; name: string; points: number | null; missing: Why | null }>

/**
 * "Under stress", in points ahead of the benchmark: as run, costs ×2, one day late, then each
 * third of the test days, as `stress.scenarios` and `stress.sub_periods` serve them.
 */
export function stressBars(stress: StressBlock | null | undefined): readonly StressBar[] | null {
  if (!stress) return null
  const bar = (key: string, name: string, row: Readonly<{ excessPoints: number | null; reason: string | null }> | undefined): StressBar => ({
    key, name, points: row?.excessPoints ?? null,
    missing: row?.excessPoints != null ? null : row ? why(row.reason, reasonWord(undefined)) : { word: 'Not run' },
  })
  const s = (key: 'base' | 'costs_x2' | 'delay_1d', name: string) => bar(key, name, stress.scenarios.find((x) => x.scenario === key))
  const third = (n: number, name: string) => bar(`third-${n}`, name, stress.subPeriods.find((p) => p.period === n))
  return [s('base', 'As run'), s('costs_x2', 'Costs ×2'), s('delay_1d', 'One day late'), third(1, 'First third'), third(2, 'Second third'), third(3, 'Last third')]
}

/** A symmetric scale around zero that holds every value: the largest size rounded up to an even step. */
export function symmetricScale(values: readonly (number | null)[], step = 2): number {
  const top = Math.max(0, ...values.map((v) => Math.abs(v ?? 0)))
  return Math.max(step, Math.ceil(top / step) * step)
}

/* ---------- a set: the grid by setting ---------- */

/** `why`: the reason in words when every failed variant of the set gives the same one (their ids name no cell). */
export type GridCell = Readonly<{ key: string; variant: Variant | null; failed: boolean; why?: string | null }>
export type SettingGrid = Readonly<{
  /** The first compared setting: one row per value. */
  rows: Readonly<{ dim: ResultDimension; labels: readonly string[] }>
  /** Every combination of the other compared settings, one column each (one column when none). */
  columns: readonly Readonly<{ key: string; lines: readonly string[]; values: Readonly<Record<string, ParamValue>> }>[]
  cells: readonly (readonly GridCell[])[]
}>

/**
 * The board's "By setting" grid: rows are the first compared setting's values, columns every
 * combination of the others; each cell is the variant served for that combination, or a variant
 * that did not finish (`failed_variants`), or nothing when no variant was asked for there.
 */
export function settingGrid(results: Pick<TestResults, 'dimensions' | 'variants' | 'failedVariants'>): SettingGrid | null {
  const [first, ...rest] = results.dimensions
  if (!first) return null
  let combos: { key: string; lines: string[]; values: Record<string, ParamValue> }[] = [{ key: '', lines: [], values: {} }]
  for (const dim of rest) {
    combos = combos.flatMap((c) => dim.values.map((value, i) => ({ key: `${c.key}|${dim.id}=${String(value)}`, lines: [...c.lines, `${dim.label} ${dim.labels[i] ?? String(value)}`], values: { ...c.values, [dim.id]: value } })))
  }
  const matches = (v: Variant, values: Readonly<Record<string, ParamValue>>) => Object.entries(values).every(([k, x]) => v.values[k] === x)
  const cells = first.values.map((rowValue) =>
    combos.map((c) => {
      const want = { ...c.values, [first.id]: rowValue }
      const variant = results.variants.find((v) => matches(v, want)) ?? null
      return { key: `${first.id}=${String(rowValue)}${c.key}`, variant, failed: false }
    }),
  )
  // A set serves its failed variants by id only; one fills the one empty cell left, if exactly one is left.
  const failed = results.failedVariants ?? []
  const empty = cells.flat().filter((c) => !c.variant)
  const filled = failed.length > 0 && empty.length === failed.length
  const reasons = [...new Set(failed.map((f) => variantFailedWhy(f)))]
  const why = reasons.length === 1 ? reasons[0] : null
  return {
    rows: { dim: first, labels: first.labels },
    columns: combos.map((c) => ({ key: c.key, lines: c.lines, values: c.values })),
    cells: filled ? cells.map((row) => row.map((c) => (c.variant ? c : { ...c, failed: true, why }))) : cells,
  }
}

/** The points every variant reached, with each one's setting value, for one compared setting. */
export function pointsBySetting(results: Pick<TestResults, 'dimensions' | 'variants'>): readonly Readonly<{ dim: ResultDimension; values: readonly Readonly<{ label: string; points: readonly number[] }>[] }>[] {
  return results.dimensions.map((dim) => ({
    dim,
    values: dim.values.map((value, i) => ({
      label: dim.labels[i] ?? String(value),
      points: results.variants.filter((v) => v.values[dim.id] === value && v.excessPoints !== null).map((v) => v.excessPoints as number),
    })),
  }))
}

/* ---------- compare: B against A ---------- */

/**
 * finance-backend serves the compare difference as A minus B (`model_lab_compare.py`). The board
 * reads "B ahead of A": the same served number with its sign turned, and its 90% range turned
 * end for end. No other arithmetic.
 */
export function bAhead(point: number | null, interval: readonly [number, number] | null): Readonly<{ point: number | null; interval: readonly [number, number] | null }> {
  return { point: point === null ? null : -point || 0, interval: interval ? [-interval[1] || 0, -interval[0] || 0] : null }
}

/**
 * A run-index row's points ahead as a cell draws it: the number; "Being built" when the backend
 * does not serve the field yet (`not_served`); why a failed run failed; otherwise the served reason
 * in its own words (a set of variants has no single figure). One rule for the run rail and the
 * compare picker.
 */
export type PointsCell = Readonly<{ kind: 'value'; value: number } | { kind: 'being-built' } | { kind: 'missing'; word: string; detail: string }>
export function pointsCell(item: RunIndexItem): PointsCell {
  const p = item.numbers.excessPoints
  if (p !== null) return { kind: 'value', value: p }
  const reason = item.numbers.unavailable.excessPoints
  if (reason === NOT_SERVED) return { kind: 'being-built' }
  return { kind: 'missing', ...(failedRun(item) ?? { word: reasonWord(reason), detail: reasonText(reason) }) }
}

/* ---------- a set: every variant, points ahead against worst fall (RunSet "Every variant") ---------- */

/**
 * A tick range of about `count` steps that holds every value; the step is 1, 2 or 5 times a power
 * of ten. With a `ceiling` (0 for worst falls, which are never above it) no tick goes past it.
 */
export function niceTicks(values: readonly number[], count = 4, ceiling?: number): readonly number[] {
  const finite = values.filter((v) => Number.isFinite(v))
  if (finite.length === 0) return [ceiling ?? 0]
  let lo = Math.min(...finite)
  let hi = ceiling === undefined ? Math.max(...finite) : Math.min(Math.max(...finite), ceiling)
  // Bounds that differ only by floating-point noise are the same value: a step that small could
  // never advance the ticks past the highest value.
  if (hi - lo <= 1e-9 * Math.max(1, Math.abs(lo), Math.abs(hi))) {
    hi = Math.max(lo, hi)
    lo = hi
    // One value (or all equal): a unit around it, below the ceiling when it sits there.
    if (ceiling !== undefined && hi >= ceiling) {
      hi = ceiling
      lo = hi - 1
    } else {
      lo -= 1
      hi = ceiling === undefined ? hi + 1 : Math.min(hi + 1, ceiling)
    }
  }
  const raw = (hi - lo) / count
  const power = 10 ** Math.floor(Math.log10(raw))
  const step = [1, 2, 5, 10].map((m) => m * power).find((s) => s >= raw) ?? 10 * power
  const start = Math.floor(lo / step) * step
  const ticks: number[] = []
  // Up to the first tick at or above the highest value, so every value sits inside the axis. The
  // ceiling is a multiple of every step (0), so that tick never passes it.
  // Each tick is computed from its index (no running sum), and the count is bounded: the step is at
  // least a count-th of the range, so count + 2 ticks always reach the top.
  for (let i = 0; i <= count + 2; i += 1) {
    const t = start + i * step
    ticks.push(Number(t.toFixed(10)) || 0)
    if (i >= 1 && t >= hi - step * 1e-9) break
  }
  return ticks
}

/** The decimals a tick label needs so that no two ticks read the same (0 for a step of 1 or more). */
export function tickDigits(ticks: readonly number[]): number {
  if (ticks.length < 2) return 0
  const step = Math.abs(ticks[1] - ticks[0])
  return Math.max(0, -Math.floor(Math.log10(step) + 1e-9))
}

export type ScatterDot = Readonly<{ variant: Variant; points: number; fall: number; x: number; y: number }>
export type ScatterMissing = Readonly<{ variant: Variant; part: 'points' | 'fall'; word: string; detail: string }>
export type VariantScatter = Readonly<{
  dots: readonly ScatterDot[]
  /** Variants with no point to place, each with the served reason of the part it lacks. */
  missing: readonly ScatterMissing[]
  /** Worst fall ticks in PERCENT, deepest first (left), never above 0; points ticks low to high. */
  fallTicks: readonly number[]
  /** Decimals for the worst fall tick labels, from the step. */
  fallDigits: number
  pointsTicks: readonly number[]
  /** Every variant's worst fall is absent (an older backend): the chart is Being built. */
  notServed: boolean
}>

/**
 * The scatter's marks: x is the served worst fall (left deeper, right milder), y the served
 * points ahead, both shares of the plot from 0 to 1. A variant without either served value is
 * kept off the plot and listed with its reason (FV-19), never placed at 0.
 */
export function variantScatter(results: Pick<TestResults, 'variants'>): VariantScatter {
  const notServed = results.variants.every((v) => v.worstFall === undefined)
  const placed: { variant: Variant; points: number; fall: number }[] = []
  const missing: ScatterMissing[] = []
  for (const v of results.variants) {
    const fall = servedFall(v)
    if (v.excessPoints === null) missing.push({ variant: v, part: 'points', word: reasonWord(v.unavailable.excessPoints), detail: reasonText(v.unavailable.excessPoints) })
    else if (fall.kind === 'missing') missing.push({ variant: v, part: 'fall', word: fall.word, detail: fall.detail })
    else if (fall.kind === 'being-built') missing.push({ variant: v, part: 'fall', word: reasonWord('not_built'), detail: reasonText('not_built') })
    else placed.push({ variant: v, points: v.excessPoints, fall: fall.value })
  }
  const fallTicks = niceTicks(placed.map((d) => d.fall), 4, 0)
  const pointsTicks = niceTicks([0, ...placed.map((d) => d.points)])
  const [f0, f1] = [fallTicks[0], fallTicks[fallTicks.length - 1]]
  const [p0, p1] = [pointsTicks[0], pointsTicks[pointsTicks.length - 1]]
  const dots = placed.map((d) => ({ ...d, x: (d.fall - f0) / (f1 - f0), y: (d.points - p0) / (p1 - p0) }))
  return { dots, missing, fallTicks, fallDigits: tickDigits(fallTicks), pointsTicks, notServed }
}
