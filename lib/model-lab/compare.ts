import {
  ModelLabError,
  type CompareFact,
  type CompareFactState,
  type CompareFactName,
  type CompareRef,
  type JobFact,
  type PairedDifference,
  type RunComparison,
  type VariantDetail,
} from './contract'
import { servedSettingText } from './calendar-days'
import { readJob } from './jobs'
import { reasonText } from './results'
import { LOCKED_REASONS } from './run-report'
import type { RunIndexItem } from './run-index'
import { withTestPeriods } from './test-periods'

/*
 * Compare two runs (finance-backend #156, `app/model_lab_compare.py`): the check made
 * where the answer enters the frontoffice, the address of a comparison, and the words
 * for the facts. Same rule as the results parser (README rule 3): strict on the values
 * it reads, new fields ignored, a missing number stays missing.
 */

type Json = Record<string, unknown>

function fail(): never {
  throw new ModelLabError('upstream')
}

const isRecord = (value: unknown): value is Json => !!value && typeof value === 'object' && !Array.isArray(value)
const isText = (value: unknown): value is string => typeof value === 'string'
const isNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value)
const isInt = (value: unknown): value is number => isNumber(value) && Number.isInteger(value)
const isCount = (value: unknown): value is number => isInt(value) && value >= 0
const textOrNull = (value: unknown) => value === null || isText(value)
const numOrNull = (value: unknown) => value === null || isNumber(value)
const isDay = (value: unknown) => isText(value) && /^\d{4}-\d{2}-\d{2}$/.test(value)
const dayOrNull = (value: unknown) => value === null || isDay(value)

/** The four strict facts, in the served order. */
export const FACTS: readonly CompareFactName[] = ['period', 'snapshot', 'benchmark', 'costs']
/**
 * The job guard (N-decisions §1). finance-backend (BE-2) serves it as a fifth row of `facts`
 * and again as the separate `job_fact`; an older backend serves `job_fact` alone, or
 * `job_comparison`, an earlier name. All are read; the four facts stay strict either way.
 */
export const JOB_FACT = 'job' satisfies CompareFactName
const ALL_FACTS: readonly CompareFactName[] = [...FACTS, JOB_FACT]
const STATES = new Set(['same', 'differs', 'unknown'])

const VALUE_CHECKS: Readonly<Record<CompareFactName, (v: unknown) => boolean>> = {
  period: (v) => isRecord(v) && dayOrNull(v.start) && dayOrNull(v.end),
  snapshot: (v) => isRecord(v) && textOrNull(v.datasetSha256),
  benchmark: (v) => isRecord(v) && textOrNull(v.symbol)
    && (v.type === null || v.type === 'price' || v.type === 'total_return' || v.type === 'cash')
    && (v.returnBasis === null || v.returnBasis === 'price_return' || v.returnBasis === 'total_return'),
  costs: (v) => isRecord(v) && (v.costsEnabled === null || typeof v.costsEnabled === 'boolean') && numOrNull(v.transactionCostBps) && numOrNull(v.slippageBps),
  job: (v) => isRecord(v) && (v.job === null || readJob(v.job) !== null),
}

/** A served number, or null with its reason; an interval only around a point, lower first (B2.1 shape). */
const estimate = (e: unknown) => {
  if (!isRecord(e) || !numOrNull(e.point) || !textOrNull(e.pointUnavailable) || !textOrNull(e.intervalUnavailable)) return false
  if ((e.point === null) !== isText(e.pointUnavailable)) return false
  if (e.interval90 === null) return isText(e.intervalUnavailable)
  return e.point !== null && e.intervalUnavailable === null && Array.isArray(e.interval90) && e.interval90.length === 2
    && isNumber(e.interval90[0]) && isNumber(e.interval90[1]) && e.interval90[0] <= e.interval90[1]
}

const side = (s: unknown) => isRecord(s) && isText(s.testId) && isText(s.thesisId) && textOrNull(s.variantId)
  && (s.status === 'completed' || s.status === 'expired')

const factRow = (row: unknown, at: number) => isRecord(row) && row.fact === ALL_FACTS[at] && isText(row.state) && STATES.has(row.state)
  && VALUE_CHECKS[row.fact as CompareFactName](row.a) && VALUE_CHECKS[row.fact as CompareFactName](row.b)

const YEAR_FIGURES = ['aReturn', 'bReturn', 'differencePoints'] as const
/** ENG-373, additive: absent on an older backend; served, each null figure of the year names its reason. */
const yearReasons = (row: Record<string, unknown>) => row.unavailable === undefined
  || (isRecord(row.unavailable) && Object.values(row.unavailable).every(isText)
    && YEAR_FIGURES.every((key) => row[key] !== null || isText((row.unavailable as Record<string, unknown>)[key])))
const year = (row: unknown) => isRecord(row) && isInt(row.year) && numOrNull(row.aReturn) && numOrNull(row.bReturn) && numOrNull(row.differencePoints)
  && isCount(row.days) && isDay(row.firstDate) && isDay(row.lastDate) && yearReasons(row)

const names = (value: unknown) => Array.isArray(value) && value.every((f) => ALL_FACTS.includes(f as CompareFactName))
const jobRow = (row: unknown) => isRecord(row) && (row.fact === undefined || row.fact === JOB_FACT) && isText(row.state) && STATES.has(row.state)
  && VALUE_CHECKS.job(row.a) && VALUE_CHECKS.job(row.b)

/** v2 (finance-backend, ENG-346 coverage): B2.1's expanded percentile, a tail below 5% from 2 to 12 blocks. */
const expandedPercentile = (d: Record<string, unknown>) => d.intervalRule === 'expanded_percentile'
  && (d.independentBlocks === null || (isNumber(d.independentBlocks) && d.independentBlocks >= 2 && d.independentBlocks <= 12))
  && (d.intervalTail === null || (isNumber(d.intervalTail) && d.intervalTail > 0 && d.intervalTail <= 0.05))
  && (d.labelHorizonDays === null || isCount(d.labelHorizonDays))

function checkDifference(d: unknown): void {
  if (d === null) return
  if (!isRecord(d) || (d.version !== 1 && d.version !== 2) || d.method !== 'stationary_block_bootstrap' || d.meanBlockLengthRule !== 'ceil_cube_root_trading_days') fail()
  if (d.version === 2 && !expandedPercentile(d)) fail()
  if (!isInt(d.seed) || !isCount(d.resamples) || !(d.meanBlockLengthDays === null || isCount(d.meanBlockLengthDays))) fail()
  if (!isCount(d.sharedDays) || !isCount(d.aOnlyDays) || !isCount(d.bOnlyDays)) fail()
  if (!Array.isArray(d.dates) || !d.dates.every(isDay) || !Array.isArray(d.daily) || !d.daily.every(isNumber)) fail()
  // One difference per shared date.
  if (d.dates.length !== d.daily.length || d.dates.length !== d.sharedDays) fail()
  if (!estimate(d.totalPoints) || !estimate(d.annualizedMeanPoints)) fail()
  if (!Array.isArray(d.calendarYears) || !d.calendarYears.every(year)) fail()
}

/** The platform's answer, already in camelCase. A shape that does not fit is `upstream`. */
export function parseComparison(value: unknown): RunComparison {
  if (!isRecord(value) || value.version !== 1 || !side(value.a) || !side(value.b) || typeof value.comparable !== 'boolean') fail()
  if (!isRecord(value.unavailable) || !Object.values(value.unavailable).every(isText)) fail()
  if (!names(value.factsDiffer) || !names(value.factsUnknown)) fail()
  // Four facts today; five once the job is served as a fact row.
  if (value.facts !== null && !(Array.isArray(value.facts) && (value.facts.length === FACTS.length || value.facts.length === ALL_FACTS.length) && value.facts.every(factRow))) fail()
  // The separate shape: absent from older backends; when served it must read, like a fact row.
  const separate = value.jobFact ?? value.jobComparison ?? null
  if (separate !== null && !jobRow(separate)) fail()
  if (value.configDiff !== null && !(Array.isArray(value.configDiff)
    && value.configDiff.every((row) => isRecord(row) && isText(row.key) && isText(row.label) && textOrNull(row.a) && textOrNull(row.b)))) fail()
  checkDifference(value.difference)
  const facts = value.facts as CompareFact[] | null
  // Comparable means every served fact `same`, and only then is there a difference figure: never re-based to fit.
  if (value.comparable !== (facts !== null && facts.every((f) => f.state === 'same'))) fail()
  if (value.difference !== null && !value.comparable) fail()
  // The lengths in calendar days in the site's words, as on the run's own page.
  const words = (row: Json, shown: unknown) => (isText(shown) ? servedSettingText(row.key as string, shown) : null)
  return {
    ...value,
    a: withTestPeriods(value.a as Json),
    b: withTestPeriods(value.b as Json),
    configDiff: (value.configDiff as Json[] | null)?.map((row) => ({ ...row, a: words(row, row.a), b: words(row, row.b) })) ?? null,
    jobFact: jobFactOf(facts, separate),
  } as unknown as RunComparison
}

/** The job guard from either shape, or null while neither is served. */
function jobFactOf(facts: readonly CompareFact[] | null, separate: unknown): JobFact | null {
  const row = facts?.find((f): f is JobFact => f.fact === JOB_FACT)
  if (row) return row
  if (!isRecord(separate)) return null
  return { fact: 'job', state: separate.state as JobFact['state'], a: { job: readJob((separate.a as Json).job) }, b: { job: readJob((separate.b as Json).job) } }
}

/* ---------- the address: `/lab/compare?runs=<id>[:v003],<id>[:v001]` (IA 2.3) ---------- */

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/
const VARIANT = /^v[0-9]{3}$/

/** Up to two sides from `runs`; anything malformed is dropped, never guessed. */
export function parseRunsParam(raw: string | string[] | undefined): CompareRef[] {
  const text = Array.isArray(raw) ? raw[0] : raw
  if (!text) return []
  const out: CompareRef[] = []
  for (const part of text.split(',').slice(0, 2)) {
    const [testId, variantId, extra] = part.trim().split(':')
    if (extra !== undefined || !UUID.test(testId ?? '') || (variantId !== undefined && !VARIANT.test(variantId))) return out
    out.push({ testId, variantId: variantId ?? null })
  }
  return out
}

/**
 * The address read strictly: `valid` is false when the parameter is present but any
 * part of it is malformed, so the page can say how to pick two runs instead of
 * guessing from the part that read.
 */
export function readRunsParam(raw: string | string[] | undefined): Readonly<{ refs: CompareRef[]; valid: boolean }> {
  const text = Array.isArray(raw) ? raw[0] : raw
  if (!text) return { refs: [], valid: false }
  const parts = text.split(',')
  const refs = parseRunsParam(text)
  return { refs, valid: refs.length > 0 && refs.length === parts.length && parts.length <= 2 }
}

export const refText = (ref: CompareRef): string => (ref.variantId ? `${ref.testId}:${ref.variantId}` : ref.testId)

/* ---------- the facts shown ---------- */

/** A job word in the reader's words: "beat" reads "Beat", "fair_value" reads "Fair value". */
export function jobName(job: string): string {
  const words = job.replace(/_/g, ' ')
  return words.charAt(0).toUpperCase() + words.slice(1)
}

/**
 * The fact rows to draw: the served rows, and the job once. It is a row of `facts`, or the
 * separate `jobFact` from an older backend; never both.
 */
export function factRows(comparison: RunComparison): readonly CompareFact[] | null {
  const rows = comparison.facts
  if (!rows) return null
  const job = comparison.jobFact
  return job && !rows.some((r) => r.fact === JOB_FACT) ? [...rows, job] : rows
}

/**
 * The header's claim. Only when every drawn fact is the same; a job that differs or is
 * not recorded withdraws it, even while `comparable` holds on the four facts.
 */
export function factsClaim(comparison: RunComparison): string | null {
  const rows = factRows(comparison)
  if (!rows || !comparison.comparable || !rows.every((r) => r.state === 'same')) return null
  return rows.length === 5 ? 'All five the same' : 'All four the same'
}

/* ---------- the job guard (N-decisions §1, FO-6) ---------- */

export type JobGuard = Readonly<{
  /** `same`: both jobs recorded and equal. Anything else withholds the comparison. */
  state: CompareFactState
  a: string | null
  b: string | null
  /** The one honest line, with its reason; null when the jobs are the same. */
  line: Readonly<{ lead: string; reason: string }> | null
}>

/**
 * Whether two runs may be compared. Only a served `same` with both jobs recorded passes;
 * a job the backend does not serve at all reads as not recorded, never as the same.
 * No job is ever inferred here (AGENTS.md: never derive).
 */
export function jobGuard(comparison: RunComparison): JobGuard {
  const fact = comparison.jobFact ?? null
  const a = fact?.a.job ?? null
  const b = fact?.b.job ?? null
  // Served as the answer, but never trusted past the two job words it carries.
  const state: CompareFactState = !fact || a === null || b === null ? 'unknown' : a !== b ? 'differs' : fact.state
  if (state === 'same') return { state, a, b, line: null }
  if (state === 'differs') {
    const names = a && b ? `A does ${jobName(a).toLowerCase()}, B does ${jobName(b).toLowerCase()}. ` : ''
    return { state, a, b, line: { lead: 'These runs do different jobs.', reason: `${names}Their results are not compared.` } }
  }
  return { state, a, b, line: { lead: 'These runs may do different jobs.', reason: 'A job is not recorded for one of them, so their results are not compared.' } }
}

/* ---------- words ---------- */

export const FACT_LABEL: Readonly<Record<CompareFactName, string>> = { period: 'Period', snapshot: 'Data snapshot', benchmark: 'Benchmark', costs: 'Costs', job: 'Job' }
export const STATE_LABEL: Readonly<Record<CompareFact['state'], string>> = { same: 'Same', differs: 'Differs', unknown: 'Not recorded' }

/**
 * How the page draws the difference, read from what the backend served (finance-backend
 * `compare` and the plan gate `compare_difference`): served, it is drawn; withheld with a plan
 * reason (`pro_plan_required`; `internal_plan_required` from an older backend), it is
 * locked in that reason's words; any other reason is not evaluated in its own words. The backend
 * sets the plan reason only when the difference would otherwise have been worked out, so a Free
 * reader of two runs that differ reads why they differ, never a plan lock.
 */
export function differenceView(c: Pick<RunComparison, 'difference' | 'unavailable'>): Readonly<{ state: 'ok' | 'locked' | 'not_evaluated'; reason: string | null }> {
  if (c.difference) return { state: 'ok', reason: null }
  const code = c.unavailable.difference
  if (code && LOCKED_REASONS.has(code)) return { state: 'locked', reason: reasonText(code) }
  return { state: 'not_evaluated', reason: reasonText(code) }
}

/* ---------- two runs on one axis, and in the same years ---------- */

type Dated = Pick<VariantDetail, 'dates' | 'series' | 'datedBy'>

/** The days both curves are drawn on, and why they are not the runs' own dates; null when they are. */
export type SharedAxis = Readonly<{ dates: readonly string[]; note: string | null }>

const endsRecorded = (run: Pick<VariantDetail, 'datedBy'> | null) => run?.datedBy === 'return_end'

/**
 * One axis for two runs, or null when each keeps its own chart. The day of the signal joins two runs
 * (finance-backend `difference.dates` and its `a_only_days`, `b_only_days`), and only when they share every
 * day: never re-based to fit. The dates each run serves cannot join them (ENG-1723): the same day of
 * signal is dated by the end of its return in one run, and by the signal in a run that did not record the
 * end, or ends later in a run that trades at another moment. Served alike, those dates stay the axis.
 */
export function sharedAxis(a: Dated | null, b: Dated | null, difference: PairedDifference | null): SharedAxis | null {
  if (!a?.dates || !b?.dates || !a.series?.netEquity || !b.series?.netEquity) return null
  const alike = a.dates.length === b.dates.length && a.dates.every((day, i) => day === b.dates![i])
  // No difference was served (a plan withholds it): only the same dates, meaning the same thing, are known to join.
  if (!difference) return alike && endsRecorded(a) === endsRecorded(b) ? { dates: a.dates, note: null } : null
  const days = difference.dates.length
  if (difference.aOnlyDays || difference.bOnlyDays || a.dates.length !== days || b.dates.length !== days) return null
  if (alike) return { dates: a.dates, note: null }
  const silent = !endsRecorded(a) ? 'A' : !endsRecorded(b) ? 'B' : null
  return { dates: difference.dates, note: `By the day of each signal: ${silent ? `run ${silent} did not record when its returns end` : 'the returns of A and B end on different days'}.` }
}

/**
 * What a year of the comparison counts, when a run's own page counts its years another way; null when they
 * agree. The comparison dates its years by the signal, and a run that recorded when its returns end dates
 * them by that. Read from the days served, so it goes when the comparison dates its years by the returns too.
 */
export function comparedYears(a: Pick<VariantDetail, 'datedBy'> | null, b: Pick<VariantDetail, 'datedBy'> | null, difference: PairedDifference | null): string | null {
  const first = difference?.calendarYears[0]?.firstDate
  if (!first || first !== difference?.dates[0]) return null
  const [inA, inB] = [endsRecorded(a), endsRecorded(b)]
  if (!inA && !inB) return null
  const page = inA && inB ? 'The page of each run' : `The page of run ${inA ? 'A' : 'B'}`
  return `Here a year counts the returns of the signals given in it. ${page} counts the returns that end in it, so there the signals of the last one or two trading days of a year count in the next one.`
}

/**
 * The runs the compare picker lists from one run-index page: finished runs only; while B is still
 * to be picked, A's own run only when it is a set (another of its variants can be B). A run already
 * listed from an earlier page is not listed twice.
 */
export function pickableRuns(items: readonly RunIndexItem[], opts: Readonly<{ aId: string; picking: 'b' | 'both'; listed?: ReadonlySet<string> }>): RunIndexItem[] {
  return items.filter((i) => i.status === 'completed' && !opts.listed?.has(i.testId) && (opts.picking === 'both' || i.testId !== opts.aId || i.variants > 1))
}
