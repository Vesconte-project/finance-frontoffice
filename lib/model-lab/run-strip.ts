import type { ThesisSentence } from './thesis-sentence'
import type { Job } from './jobs'
import type { RunIndexItem, RunIndexPage } from './run-index'
import type { ThesisSummary } from './contract'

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
 */

/** The job whose measure is points ahead of its benchmark (round-3 Home "Beat a benchmark"). */
export const POINTS_JOB: Job = 'beat'

/** finance-backend `app/model_lab_compiler.py` `BENCHMARK_SYMBOLS`: the stored benchmark choice to its symbol. */
export const BENCHMARK_SYMBOL: Readonly<Record<string, string>> = { market: 'SPY', 'big-tech': 'QQQ', 'total-market': 'VTI', 'small-caps': 'IWM' }

/** "SPY" for a thesis judged against SPY; null against its own list, cash or a choice this site does not know. */
export function benchmarkSymbol(sentence: Pick<ThesisSentence, 'benchmark'> | null | undefined): string | null {
  return BENCHMARK_SYMBOL[String(sentence?.benchmark ?? '')] ?? null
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
 * widened by whole steps until every served value fits. One scale per group, so rows compare.
 */
export function measureFor(job: Job | null, symbols: readonly (string | null)[], values: readonly number[]): Measure {
  if (job === POINTS_JOB) {
    const known = [...new Set(symbols)]
    const against = known.length === 1 && known[0] ? known[0] : 'benchmark'
    const reach = Math.max(15, ...values.map((v) => Math.ceil(Math.abs(v) / 5) * 5))
    const ticks: number[] = []
    const step = reach > 30 ? 10 : 5
    for (let t = -reach; t <= reach + 1e-9; t += step) ticks.push(t)
    return { kind: 'points', title: `Points ahead of ${against}, after costs`, min: -reach, max: reach, ticks }
  }
  const lo = Math.min(-10, ...values.map((v) => Math.floor(v / 10) * 10))
  const hi = Math.max(40, ...values.map((v) => Math.ceil(v / 10) * 10))
  const ticks: number[] = []
  const step = hi - lo > 80 ? 20 : 10
  for (let t = lo; t <= hi + 1e-9; t += step) ticks.push(t)
  return { kind: 'return', title: 'Return after costs', min: lo, max: hi, ticks }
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
  /** The runs of the thesis in the read, newest first. */
  runs: readonly RunIndexItem[]
  /** The marks a strip draws: the runs with a value in the measure, oldest first; the newest is `latest`. */
  marks: readonly StripMark[]
  /** How many runs the thesis has, or null when the read is one page of more and the count is not known. */
  count: number | null
}>

/**
 * A thesis's runs from its job's read of the run index (one read per job, never one per
 * thesis). The count is exact only when the read holds every run of the job (no next page):
 * a count over one page of many would read as fewer runs than there are.
 */
export function thesisRuns(page: RunIndexPage | null, thesisId: string, measure: Pick<Measure, 'kind'>): ThesisRuns | null {
  if (!page) return null
  const runs = page.items.filter((i) => i.thesisId === thesisId)
  const withValue = runs.flatMap((r) => {
    const { value } = runValue(r, measure)
    return value === null ? [] : [{ testId: r.testId, at: r.at, value, kept: r.kept }]
  })
  const marks = withValue.map((m, i) => ({ ...m, latest: i === 0 })).reverse()
  return { runs, marks, count: page.nextCursor === null ? runs.length : null }
}

/** The jobs the home reads the run index for: the jobs of its tested theses, in group order, at most `max`. */
export function jobsToRead(groups: readonly Readonly<{ job: Job | null; theses: readonly Readonly<{ thesis: ThesisSummary }>[] }>[], max = 4): readonly Job[] {
  return groups.filter((g) => g.job !== null && g.theses.some((l) => l.thesis.status !== 'draft')).map((g) => g.job as Job).slice(0, max)
}

/** All runs across every job, from any one read's served counts: `by_job` covers every job under the same filters. */
export function totalRuns(page: RunIndexPage): number {
  return Object.values(page.counts.byJob).reduce((n, c) => n + c, 0) + page.counts.jobNotRecorded
}

/** The model word as the Runs board writes it. */
export const MODEL_SHORT: Readonly<Record<string, string>> = { logit: 'Logistic', ridge: 'Ridge', knn: 'Neighbours', svm: 'SVM', forest: 'Forest', gbm: 'Boosting' }
export const modelShort = (word: string): string => MODEL_SHORT[word] ?? word

/**
 * Two runs of one thesis worth a look side by side (round-3 Home "Worth comparing"): the newest
 * two finished single runs of the same thesis with a value in their job's own measure (points for
 * beat, return for the others), picked from the reads the home already made; A is the older, B
 * the newer. `job` is the read's job, whose measure the card draws. Null when no thesis has two.
 */
export function worthComparing(pages: readonly RunIndexPage[]): Readonly<{ a: RunIndexItem; b: RunIndexItem; job: Job }> | null {
  for (const page of pages) {
    const kind = measureFor(page.job, [], []).kind
    const seen = new Map<string, RunIndexItem>()
    for (const item of page.items) {
      if (item.status !== 'completed' || item.variants !== 1 || runValue(item, { kind }).value === null) continue
      const newer = seen.get(item.thesisId)
      if (newer) return { a: item, b: newer, job: page.job }
      seen.set(item.thesisId, item)
    }
  }
  return null
}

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
