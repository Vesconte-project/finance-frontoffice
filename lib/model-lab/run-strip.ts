import { BENCHMARK_OPTIONS, type ThesisSentence } from './thesis-sentence'
import type { Job } from './jobs'
import type { RunIndexItem, RunIndexPage } from './run-index'
import type { ServedBenchmark, ThesisSummary } from './contract'

/*
 * The run strip (round-3 Home, HomePhone and Runs boards): each run of a thesis as a mark on one
 * shared axis, in the job's own measure. Plain data, so the page and the tests read the same rules.
 *
 * UNITS (finance-backend `app/model_lab_run_index.py` `RunNumbers`, `app/model_lab_evidence.py`
 * `ThesisLine`, docs/model-lab-api.md "Índice de runs" and "Linha de uma tese"):
 * - `excess_points` is in percentage POINTS ahead of the benchmark after costs ("+11.7");
 * - `return_after_costs` is in PERCENT ("+25.1%"), never a fraction.
 * A value the backend does not send is never drawn, never at 0: a set has no single number
 * (`test_is_a_set`), and the 90% range is not in the run index (`not_in_durable_record`).
 * The thesis line serves the range for its own run only (`excess_points_interval_90`, Pro and
 * above, computed live by `summary_performance`): the strip draws it on that run's mark alone.
 */

/** The job whose measure is points ahead of its benchmark (round-3 Home "Beat a benchmark"). */
export const POINTS_JOB: Job = 'beat'

/** finance-backend `app/model_lab_compiler.py` `BENCHMARK_SYMBOLS`: the stored benchmark choice to its symbol. */
export const BENCHMARK_SYMBOL: Readonly<Record<string, string>> = { market: 'SPY', 'big-tech': 'QQQ', 'total-market': 'VTI', 'small-caps': 'IWM' }

/** "SPY" for a thesis judged against SPY; null against its own list, cash or a choice this site does not know. */
export function benchmarkSymbol(sentence: Pick<ThesisSentence, 'benchmark'> | null | undefined): string | null {
  return BENCHMARK_SYMBOL[String(sentence?.benchmark ?? '')] ?? null
}

/** The stored choice two theses can share without a symbol: cash. Every other choice without one is the thesis's own (`peers`, or a choice this site does not know). */
const SHARED_WITHOUT_SYMBOL = 'cash'

/** The words of a stored choice ("the rest of my list"); null for a choice this site does not know. */
const choiceWords = (kind: string): string | null => BENCHMARK_OPTIONS.find((o) => o.key === kind)?.text ?? null

/**
 * What a result is judged against, as far as the served data says. Results share one scale only
 * when their keys are equal (FV, 2026-12-08: points ahead of SPY and of QQQ never share one).
 */
export type BenchmarkIdentity = Readonly<{
  /** `<kind>:<symbol>`; `cash`; or `<kind>:<thesis or run id>` for a benchmark of its own (`peers`, an unknown choice, one not recorded). */
  key: string
  /** "SPY", "AAPL"; null for cash, a list, or one not known. */
  symbol: string | null
  /** "AAPL", or the choice in the sentence's words ("the rest of my list"); null when not known. */
  label: string | null
  /** Why the label is null, in `MissingValue`'s words ("Not recorded", "No positions"); null with a label. */
  missing: string | null
}>

/**
 * Why a run has no benchmark, in the reader's words (`lib/missing-value.ts` terms; finance-backend
 * #289 `BENCHMARK_REASONS`). A reason this site does not know is "Not known".
 */
export const MISSING_BENCHMARK: Readonly<Record<string, string>> = {
  not_recorded: 'Not recorded',
  // `runs-view.ts` `missingReason`: the run index's word for a signal test.
  no_positions_simulated: 'No positions',
  // Defensive in the backend: no admitted draft compares two, and which one applies is not known.
  several_benchmarks_compared: 'Not known',
}
const NOT_KNOWN = 'Not known'

/**
 * A served benchmark (finance-backend #289): kind and symbol together, as the backend compares
 * them. `peers` is the rest of each thesis's own list, so it is that thesis's (or, given `own`,
 * that run's) alone.
 */
export function servedIdentity(b: ServedBenchmark, own: string): BenchmarkIdentity {
  if (b.symbol) return { key: `${b.kind}:${b.symbol}`, symbol: b.symbol, label: b.symbol, missing: null }
  if (b.kind === SHARED_WITHOUT_SYMBOL) return { key: b.kind, symbol: null, label: choiceWords(b.kind) ?? b.kind, missing: null }
  return { key: `${b.kind}:${own}`, symbol: null, label: choiceWords(b.kind) ?? 'its benchmark', missing: null }
}

/**
 * The sentence's benchmark, for a backend that serves none (before finance-backend #289; ENG-956):
 * a catalogue choice keys by its symbol, cash is shared, and every other choice is the thesis's
 * own: a `ticker` thesis's symbol is in its draft only, so none is guessed.
 */
export function sentenceIdentity(sentence: Pick<ThesisSentence, 'benchmark'> | null | undefined, thesisId: string): BenchmarkIdentity {
  const choice = String(sentence?.benchmark ?? '')
  const symbol = benchmarkSymbol(sentence)
  if (symbol) return { key: `${choice}:${symbol}`, symbol, label: symbol, missing: null }
  if (choice === SHARED_WITHOUT_SYMBOL) return { key: choice, symbol: null, label: choiceWords(choice) ?? choice, missing: null }
  return { key: `${choice}:${thesisId}`, symbol: null, label: choiceWords(choice) ?? 'its benchmark', missing: null }
}

/** `NOT_SERVED` (`run-index.ts`, `theses.ts`): a field an older backend does not send. Kept here so this module stays types-only on its imports. */
const NOT_SERVED = 'not_served'

type LineOf = Pick<ThesisSummary, 'id' | 'sentence' | 'testId' | 'benchmark' | 'benchmarksMixed' | 'unavailable'>

/** Whether the backend serves the thesis line's benchmark fields at all (absent, or `not_served`: fall back to the sentence). */
const lineServes = (t: LineOf): boolean => t.benchmarksMixed !== undefined && t.unavailable?.benchmarksMixed !== NOT_SERVED

/**
 * A run's benchmark: served (#289), or the sentence of its thesis on an older backend, or its
 * thesis's own "not recorded" when the draft does not say. `thesis` is the run's thesis line, when read.
 */
export function runIdentity(item: RunIndexItem, thesis: LineOf | null | undefined): BenchmarkIdentity {
  if (item.benchmark) {
    // Two lists of one thesis are two benchmarks: `peers` runs share a key only within a thesis read as unmixed.
    const own = item.benchmark.kind === 'peers' && thesis?.benchmarksMixed !== false ? item.testId : item.thesisId
    return servedIdentity(item.benchmark, own)
  }
  if (item.unavailable.benchmark === NOT_SERVED && thesis) return sentenceIdentity(thesis.sentence, item.thesisId)
  // Not known for this run: on a scale with no other run, not even another unknown one, with the served reason.
  const why = item.unavailable.benchmark
  return { key: `unknown:${item.testId}`, symbol: null, label: null, missing: (why && MISSING_BENCHMARK[why]) || NOT_KNOWN }
}

/** A thesis line's benchmark, and which of its runs its strip may draw. */
export type LineBenchmark = BenchmarkIdentity &
  Readonly<{
    /** May share a band and scale with other theses: the served `benchmarks_mixed` is false, or the backend serves none (the sentence's). */
    shared: boolean
    /** The key of the runs its strip draws; null: every run of the thesis. */
    runs: string | null
    /** The benchmark is the one the line's own number (`testId`) is against. */
    sure: boolean
  }>

/**
 * The benchmark a thesis line is judged against (finance-backend #289, ENG-967). Only a line whose
 * runs all used one benchmark (`benchmarks_mixed === false`) shares a scale. A line whose runs
 * did not, or whose runs are not all recorded, stands alone, and its strip draws only the runs
 * against the benchmark of its own run (`testId`, read from `page`), never the others on its scale.
 */
export function lineBenchmark(t: LineOf, page: RunIndexPage | null): LineBenchmark {
  if (!lineServes(t)) return { ...sentenceIdentity(t.sentence, t.id), shared: true, runs: null, sure: true }
  if (t.benchmarksMixed === false) {
    // No run yet (or only signal tests): nothing is drawn, the sentence says what it will be judged against.
    const id = t.benchmark ? servedIdentity(t.benchmark, t.id) : sentenceIdentity(t.sentence, t.id)
    return { ...id, shared: true, runs: null, sure: true }
  }
  // Only the line's own run says what its number is against; without it in the read, nothing is named or drawn.
  const own = page?.items.find((i) => i.thesisId === t.id && i.testId === t.testId) ?? null
  const anchor = own ? runIdentity(own, t) : null
  return {
    key: `own:${t.id}`,
    symbol: anchor?.symbol ?? null,
    label: anchor?.label ?? null,
    missing: anchor ? anchor.missing : NOT_KNOWN,
    shared: false,
    runs: anchor?.key ?? `none:${t.id}`,
    sure: anchor !== null && anchor.label !== null,
  }
}

export type BenchmarkGroup<L> = Readonly<{
  /** The benchmark's key (`BenchmarkIdentity.key`), or `own:<thesis id>` for a thesis that cannot share one. */
  key: string
  /** "SPY" when the benchmark is a ticker; null otherwise. */
  symbol: string | null
  /** "SPY", or the choice in the sentence's words ("the rest of my list"); null when not known. */
  label: string | null
  /** Why the label is null, in `MissingValue`'s words. */
  missing: string | null
  /** The group's lines, each with its place in the list it came from. */
  lines: readonly Readonly<{ line: L; rank: number }>[]
}>

/**
 * A points group's theses by the benchmark each is judged against, in the order a benchmark first
 * appears; a line keeps its place in the original list as `rank`. Points ahead of SPY and points
 * ahead of QQQ are different measures, so they never share one scale (FV, 2026-12-08). The served
 * benchmark decides (`lineBenchmark`); a backend without it falls back to the sentence (ENG-956).
 */
export function benchmarkGroups<L extends Readonly<{ thesis: LineOf }>>(lines: readonly L[], page: RunIndexPage | null = null): readonly BenchmarkGroup<L>[] {
  const groups = new Map<string, { key: string; symbol: string | null; label: string | null; missing: string | null; lines: { line: L; rank: number }[] }>()
  lines.forEach((line, rank) => {
    const b = lineBenchmark(line.thesis, page)
    const group = groups.get(b.key) ?? { key: b.key, symbol: b.symbol, label: b.label, missing: b.missing, lines: [] }
    group.lines.push({ line, rank })
    groups.set(b.key, group)
  })
  return [...groups.values()]
}

/**
 * One page of runs by the benchmark each is judged against, in the order a benchmark first
 * appears (newest first, as served): each part gets its own scale (ENG-966). `thesisOf` gives a
 * run's thesis line, for the sentence on an older backend.
 */
export function runsByBenchmark(items: readonly RunIndexItem[], thesisOf: (thesisId: string) => LineOf | null | undefined): readonly Readonly<BenchmarkIdentity & { items: readonly RunIndexItem[]; scaled: boolean }>[] {
  const parts = new Map<string, BenchmarkIdentity & { items: RunIndexItem[]; scaled: boolean }>()
  for (const item of items) {
    const b = runIdentity(item, thesisOf(item.thesisId))
    // Runs whose benchmark is not known are listed together by reason, with their numbers but on no scale: none is comparable with another.
    const key = b.label === null ? `unknown:${b.missing}` : b.key
    const part = parts.get(key) ?? { ...b, key, scaled: b.label !== null, items: [] }
    part.items.push(item)
    parts.set(key, part)
  }
  return [...parts.values()]
}

export type Measure = Readonly<{
  kind: 'points' | 'return'
  /** "Points ahead of SPY, after costs" / "Return after costs". */
  title: string
  /** The strip's domain, ticks included. */
  min: number
  max: number
  ticks: readonly number[]
}>

/**
 * A job's measure and a shared scale for a group: the board's (−15…+15 points, −10%…+40%),
 * widened until every value it is given fits, so no mark and no range is ever cut at the scale.
 * One scale per group, so rows compare. The tick step is "nice" (1, 2 or 5 × 10ⁿ, from the
 * board's 5 points or 10%), and the smallest one whose labels fit the strip is taken (`fitsStrip`),
 * so a wide range redraws the axis in fewer, larger steps, never in dozens of labels. 0 is always
 * a tick: points stay symmetric, and a return's ends are whole steps on either side of 0.
 */
export function measureFor(job: Job | null, symbols: readonly (string | null)[], values: readonly number[]): Measure {
  const finite = values.filter((v) => Number.isFinite(v))
  if (job === POINTS_JOB) {
    const known = [...new Set(symbols)]
    const against = known.length === 1 && known[0] ? known[0] : 'benchmark'
    const far = Math.max(15, ...finite.map((v) => Math.abs(v)))
    const scale = niceScale((step) => {
      const reach = Math.ceil(far / step - 1e-9) * step
      return [-reach, reach]
    }, 5, 'points')
    return { kind: 'points', title: `Points ahead of ${against}, after costs`, ...scale }
  }
  const low = Math.min(-10, ...finite)
  const high = Math.max(40, ...finite)
  const scale = niceScale((step) => [Math.floor(low / step + 1e-9) * step, Math.ceil(high / step - 1e-9) * step], 10, 'return')
  return { kind: 'return', title: 'Return after costs', ...scale }
}

/** The strip's width from 640 px (13rem; phones draw only the ends and 0), and its labels' type: 12 px mono, about 7.2 px a character. */
const STRIP_PX = 208
const LABEL_CHAR_PX = 7.2
/** The least clear space between two labels, and the most labels a strip carries (the board's −15…+15 by 5). */
const LABEL_GAP_PX = 8
const MAX_TICKS = 7

/** Whether ticks from `min` to `max` by `step` fit the strip: at most seven, each label clear of the next. */
function fitsStrip(min: number, max: number, step: number, kind: Measure['kind']): boolean {
  const count = Math.round((max - min) / step) + 1
  if (count > MAX_TICKS) return false
  const widest = Math.max(...[min, max].map((v) => tickLabel(v, kind).length)) * LABEL_CHAR_PX
  return STRIP_PX / (count - 1) >= widest + LABEL_GAP_PX
}

/** The first nice step from `from` up (1, 2, 5 × 10ⁿ) whose scale fits the strip, with its ticks. */
function niceScale(ends: (step: number) => readonly [number, number], from: number, kind: Measure['kind']): Pick<Measure, 'min' | 'max' | 'ticks'> {
  let step = from
  let [min, max] = ends(step)
  for (let guard = 0; guard < 60 && !fitsStrip(min, max, step, kind); guard += 1) {
    const power = 10 ** Math.floor(Math.log10(step) + 1e-9)
    const lead = Math.round(step / power)
    step = (lead === 1 ? 2 : lead === 2 ? 5 : 10) * power
    ;[min, max] = ends(step)
  }
  const ticks: number[] = []
  for (let i = 0; min + i * step <= max + 1e-9; i += 1) ticks.push(min + i * step)
  return { min, max, ticks }
}

/** A run's value in the measure, or null (never 0) with the served reason. */
export function runValue(item: RunIndexItem, measure: Pick<Measure, 'kind'>): Readonly<{ value: number | null; reason: string | undefined }> {
  return measure.kind === 'points'
    ? { value: item.numbers.excessPoints, reason: item.numbers.unavailable.excessPoints }
    : { value: item.numbers.returnAfterCosts, reason: item.numbers.unavailable.returnAfterCosts }
}

/** The thesis line's latest value in the measure, or null with the served reason. */
export function lineValue(t: ThesisSummary, measure: Pick<Measure, 'kind'>): Readonly<{ value: number | null; reason: string | undefined }> {
  return measure.kind === 'points'
    ? { value: t.excessPoints ?? null, reason: t.unavailable?.excessPoints }
    : { value: t.returnAfterCosts, reason: t.unavailable?.returnAfterCosts }
}

/** Where a value sits on the scale, 0 to 1. */
export const position = (value: number, measure: Pick<Measure, 'min' | 'max'>): number => Math.max(0, Math.min(1, (value - measure.min) / (measure.max - measure.min)))

/** "+11.7" (points) or "+25.1%" (percent), with U+2212 for a loss. */
export function formatMeasure(value: number, kind: Measure['kind']): string {
  const text = Math.abs(value).toFixed(1)
  const sign = value < 0 && Number(text) !== 0 ? '−' : '+'
  return `${sign}${text}${kind === 'return' ? '%' : ''}`
}

/** A tick's label: "−15", "0", "+10%". */
export function tickLabel(value: number, kind: Measure['kind']): string {
  if (value === 0) return '0'
  return `${value < 0 ? '−' : '+'}${Math.abs(value)}${kind === 'return' ? '%' : ''}`
}

export type StripMark = Readonly<{ testId: string; at: string; value: number; latest: boolean; kept: boolean }>

export type ThesisRuns = Readonly<{
  /** The runs of the thesis in the read that its strip may draw, newest first. */
  runs: readonly RunIndexItem[]
  /** The marks a strip draws: the runs with a value in the measure, oldest first; the newest is `latest`. */
  marks: readonly StripMark[]
  /** How many runs the thesis has, or null when the read is one page of more and the count is not known. */
  count: number | null
  /** Runs of the thesis in the read left off the strip: judged against another benchmark, or one not recorded (ENG-967). */
  others: number
}>

/**
 * A thesis's runs from its job's read of the run index (one read per job, never one per
 * thesis). The count is exact only when the read holds every run of the job (no next page):
 * a count over one page of many would read as fewer runs than there are. Given the line,
 * the strip keeps only the runs against the line's own benchmark (`lineBenchmark`).
 */
export function thesisRuns(page: RunIndexPage | null, thesisId: string, measure: Pick<Measure, 'kind'>, line?: LineOf): ThesisRuns | null {
  if (!page) return null
  const all = page.items.filter((i) => i.thesisId === thesisId)
  const only = line ? lineBenchmark(line, page).runs : null
  const runs = only === null ? all : all.filter((r) => runIdentity(r, line).key === only)
  const withValue = runs.flatMap((r) => {
    const { value } = runValue(r, measure)
    return value === null ? [] : [{ testId: r.testId, at: r.at, value, kept: r.kept }]
  })
  const marks = withValue.map((m, i) => ({ ...m, latest: i === 0 })).reverse()
  return { runs, marks, count: page.nextCursor === null ? all.length : null, others: all.length - runs.length }
}

/** The jobs the home reads the run index for: the jobs of its tested theses, in group order, at most `max`. */
export function jobsToRead(groups: readonly Readonly<{ job: Job | null; theses: readonly Readonly<{ thesis: ThesisSummary }>[] }>[], max = 4): readonly Job[] {
  return groups.filter((g) => g.job !== null && g.theses.some((l) => l.thesis.status !== 'draft')).map((g) => g.job as Job).slice(0, max)
}

/**
 * The 90% range of points ahead the thesis line serves for its run, to draw on the strip's latest
 * mark: only in the points measure, and only when the line's run (`testId`) is the mark's run, so
 * a range is never put on another run. Null otherwise; nothing is derived here.
 */
export function lineBand(t: ThesisSummary, marks: readonly StripMark[], measure: Pick<Measure, 'kind'>): readonly [number, number] | null {
  const range = t.excessPointsInterval90 ?? null
  if (measure.kind !== 'points' || t.status === 'draft' || !range || !t.testId) return null
  if (!Number.isFinite(range[0]) || !Number.isFinite(range[1]) || range[0] > range[1]) return null
  const latest = marks.find((m) => m.latest)
  return latest && latest.testId === t.testId ? range : null
}

/**
 * Whether the home's legend carries a "Chance range" key item, and in which form. A legend keys
 * marks; it does not carry one run's state (the rows say "Per variant" and the like):
 * - `drawn`: a strip draws the range its thesis line serves: the hatch and "Chance range";
 * - `locked`: none does, and the plan withholds a range a line has a point for ("Locked · plan");
 * - `not-served`: there are rows, and every line's range is `not_served` or `not_in_durable_record`:
 *   "Being built", as before the range was served (FV-36);
 * - `none`: any other case: no row at all (every tested thesis is in a return job like "Go up",
 *   whose strips never draw a range (ENG-826); the points job's runs could not be read, and its
 *   strips say so; or its only theses are drafts), a set, results expired, too few days, or a
 *   served range that is not on its strip's latest mark: no key item at all.
 */
export type RangeKey = Readonly<{ state: 'drawn' | 'not-served' | 'none' } | { state: 'locked'; reason: string }>

/** finance-backend `plan_gate.reason()`: `<plan>_plan_required` (`internal_plan_required` with the per-plan words off); `locked_plan` in capabilities. */
const PLAN_REASON = /^([a-z]+_plan_required|locked_plan)$/

/** Reasons that mean the field is not served at all: absent on an older backend, or not stored (the run index's). */
const RANGE_NOT_SERVED: ReadonlySet<string> = new Set(['not_served', 'not_in_durable_record'])

/** The rows the key speaks for: each tested thesis of a points group whose job's runs were read, with its strip's marks. */
export function rangeRows(
  groups: readonly Readonly<{ job: Job | null; theses: readonly Readonly<{ thesis: ThesisSummary }>[] }>[],
  pageOf: (job: Job | null) => RunIndexPage | null,
): readonly Readonly<{ thesis: ThesisSummary; marks: readonly StripMark[] }>[] {
  return groups.flatMap((g) => {
    const page = pageOf(g.job)
    if (!page || measureFor(g.job, [], []).kind !== 'points') return []
    return g.theses.flatMap((l) => (l.thesis.status === 'draft' ? [] : [{ thesis: l.thesis, marks: thesisRuns(page, l.thesis.id, { kind: 'points' }, l.thesis)?.marks ?? [] }]))
  })
}

export function rangeKey(rows: readonly Readonly<{ thesis: ThesisSummary; marks: readonly StripMark[] }>[]): RangeKey {
  // No points row: no strip on the page can draw a range, so there is nothing to key or build.
  if (rows.length === 0) return { state: 'none' }
  if (rows.some((r) => lineBand(r.thesis, r.marks, { kind: 'points' }) !== null)) return { state: 'drawn' }
  const why = (t: ThesisSummary) => (t.excessPointsInterval90 ? null : t.unavailable?.excessPointsInterval90 ?? null)
  const locked = rows.map((r) => r.thesis).find((t) => lineValue(t, { kind: 'points' }).value !== null && PLAN_REASON.test(why(t) ?? ''))
  if (locked) return { state: 'locked', reason: why(locked)! }
  const served = rows.some((r) => {
    const reason = why(r.thesis)
    return r.thesis.excessPointsInterval90 || (reason !== null && !RANGE_NOT_SERVED.has(reason))
  })
  return served ? { state: 'none' } : { state: 'not-served' }
}

/**
 * The measure a job group's strips, latest values and kept models read, scaled to every value the
 * group shows: each run in its job's read, each thesis line's latest value, and both ends of each
 * range a strip draws (`lineBand`), so a range is never cut at the scale.
 */
export function groupMeasure(group: Readonly<{ job: Job | null; theses: readonly Readonly<{ thesis: ThesisSummary }>[] }>, page: RunIndexPage | null): Measure {
  const symbols = group.theses.map((l) => lineBenchmark(l.thesis, page).symbol)
  const kind = measureFor(group.job, symbols, []).kind
  // Each line's strip as drawn: only its own runs against its own benchmark (ENG-967).
  const strips = page ? group.theses.map((l) => ({ thesis: l.thesis, marks: thesisRuns(page, l.thesis.id, { kind }, l.thesis)?.marks ?? [] })) : []
  const values = [
    ...strips.flatMap((s) => s.marks.map((m) => m.value)),
    ...group.theses.map((l) => lineValue(l.thesis, { kind }).value),
    ...strips.flatMap((s) => lineBand(s.thesis, s.marks, { kind }) ?? []),
  ].filter((v): v is number => v !== null)
  return measureFor(group.job, symbols, values)
}

/** All runs across every job, from any one read's served counts: `by_job` covers every job under the same filters. */
export function totalRuns(page: RunIndexPage): number {
  return Object.values(page.counts.byJob).reduce((n, c) => n + c, 0) + page.counts.jobNotRecorded
}

/** The model word as the Runs board writes it. */
export const MODEL_SHORT: Readonly<Record<string, string>> = { logit: 'Logistic', ridge: 'Ridge', knn: 'Neighbours', svm: 'SVM', forest: 'Forest', gbm: 'Boosting' }
export const modelShort = (word: string): string => MODEL_SHORT[word] ?? word

/** A page's measure: the job's, scaled to every value the page shows in it. */
export function pageMeasure(job: Job | null, items: readonly RunIndexItem[], symbols: readonly (string | null)[]): Measure {
  const kind = measureFor(job, symbols, []).kind
  return measureFor(job, symbols, items.flatMap((i) => {
    const v = runValue(i, { kind }).value
    return v === null ? [] : [v]
  }))
}

/** A thesis's newest two finished single runs on the page, for its "Compare" (A the older, B the newer); null without two. */
export function latestPair(runs: readonly RunIndexItem[]): Readonly<{ a: RunIndexItem; b: RunIndexItem }> | null {
  const singles = runs.filter((r) => r.status === 'completed' && r.variants === 1)
  return singles.length >= 2 ? { a: singles[1], b: singles[0] } : null
}
