import { camelKey, camelizeKeys } from './case'
import { ModelLabError, type Sparkline, type ThesisStatus, type ThesisSummary } from './contract'
import { readJob } from './jobs'
import type { ThesisSentence } from './thesis-sentence'
import { isServedBenchmark, numbers as runNumbers, type RunNumbers } from './run-index'

/*
 * The thesis line, as finance-backend serves it in `GET /v1/model-lab/theses` (`theses[]`),
 * `GET /theses/{id}` (`summary`) and `POST /theses/{id}/share` (`app/model_lab_api.py`
 * `_summary`, numbers from `app/model_lab_evidence.py` `summary_performance`;
 * `docs/model-lab-api.md`, "Linha de uma tese").
 *
 * UNITS. `return_after_costs` and `benchmark_return` are served in PERCENT: the results'
 * `net_return` (the engine's total × 100) and `benchmark_total_return × 100`. 51.125 is
 * +51.1%, never 0.51125. The frontoffice keeps them in percent, like every other Model Lab
 * return it reads (the run index `numbers`, the evidence `stats`, the shared theses), so
 * the thesis row and Recent runs print the same figure for the same run with the same
 * formatter (`percent` in `runs-view.ts`). Never format them with `pct` from
 * `components/model-lab/ui.tsx`, which takes a fraction and multiplies by 100.
 * `sparkline` values are equity rebased to 1 (base 1), not returns.
 *
 * Read raw (snake_case) and strict, like `run-index.ts`: a shape that does not fit is
 * `upstream`, never a row drawn from guessed fields. A null number always carries its
 * reason in `unavailable`, as the backend guarantees.
 */

type Json = Record<string, unknown>

function fail(): never {
  throw new ModelLabError('upstream')
}

const STATUSES: readonly ThesisStatus[] = ['watching', 'tested', 'draft']

const isRecord = (value: unknown): value is Json => !!value && typeof value === 'object' && !Array.isArray(value)
const isText = (value: unknown): value is string => typeof value === 'string' && value.length > 0
const isNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value)
const isCount = (value: unknown): value is number => isNumber(value) && Number.isInteger(value) && value >= 0
const isInstant = (value: unknown): value is string => isText(value) && !Number.isNaN(Date.parse(value))

const instantOrNull = (value: unknown): string | null => (value === null || value === undefined ? null : isInstant(value) ? value : fail())
const numberOrNull = (value: unknown): number | null => (value === null ? null : isNumber(value) ? value : fail())
const numbers = (value: unknown): readonly number[] => (Array.isArray(value) && value.every(isNumber) ? (value as number[]) : fail())

/** A reason map, keys camelized like every other `unavailable` map the pages read. */
function reasons(value: unknown): Record<string, string> {
  if (!isRecord(value)) fail()
  return Object.fromEntries(Object.entries(value).map(([key, reason]) => [camelKey(key), isText(reason) ? reason : fail()]))
}

function sparkline(value: unknown): Sparkline | null {
  if (value === null) return null
  if (!isRecord(value)) fail()
  return { thesis: numbers(value.thesis), benchmark: numbers(value.benchmark) }
}

/** The reason a field an older backend does not send carries: the page draws it "Being built". */
export const LINE_NOT_SERVED = 'not_served'

const isRange = (x: unknown): x is [number, number] => Array.isArray(x) && x.length === 2 && isNumber(x[0]) && isNumber(x[1]) && x[0] <= x[1]

/** A BE-38 field: its value, or null with its reason (a null without one fails); absent is not served. */
function served<T>(value: unknown, key: string, unavailable: Record<string, string>, ok: (x: unknown) => x is T): T | null {
  if (value === undefined) {
    unavailable[key] ??= LINE_NOT_SERVED
    return null
  }
  if (value === null) return unavailable[key] ? null : fail()
  return ok(value) ? value : fail()
}

/** One thesis line as the platform sends it. Returns stay in percent, as served. */
export function parseThesisSummary(raw: unknown): ThesisSummary {
  if (!isRecord(raw)) fail()
  if (!isText(raw.id) || typeof raw.statement !== 'string' || !isRecord(raw.sentence)) fail()
  if (!Array.isArray(raw.assets) || !raw.assets.every(isText)) fail()
  if (!(STATUSES as readonly unknown[]).includes(raw.status)) fail()
  if (!isCount(raw.checks_holding) || !isCount(raw.checks_total)) fail()
  // An older backend has no job; a job word this site does not know reads as not recorded.
  if (!(raw.job === undefined || raw.job === null || typeof raw.job === 'string')) fail()
  if (!(raw.test_id === undefined || raw.test_id === null || isText(raw.test_id))) fail()
  const unavailable = reasons(raw.unavailable)
  const returnAfterCosts = numberOrNull(raw.return_after_costs)
  const benchmarkReturn = numberOrNull(raw.benchmark_return)
  const line = sparkline(raw.sparkline)
  // A missing number always says why.
  if (returnAfterCosts === null && !unavailable.returnAfterCosts) fail()
  if (benchmarkReturn === null && !unavailable.benchmarkReturn) fail()
  if (line === null && !unavailable.sparkline) fail()
  // BE-38, additive: absent on an older backend, read as not served (never zero).
  const excessPoints = served(raw.excess_points, 'excessPoints', unavailable, isNumber)
  const interval = served(raw.excess_points_interval_90, 'excessPointsInterval90', unavailable, isRange)
  const models = served(raw.models, 'models', unavailable, (x): x is string[] => Array.isArray(x) && x.length > 0 && x.every(isText))
  const horizons = served(raw.horizons, 'horizons', unavailable, (x): x is number[] => Array.isArray(x) && x.length > 0 && x.every((h) => isCount(h) && h > 0))
  // finance-backend #289, additive: absent on an older backend, read as not served (the pages fall back to the sentence).
  const benchmark = served(raw.benchmark, 'benchmark', unavailable, isServedBenchmark)
  const benchmarksMixed = served(raw.benchmarks_mixed, 'benchmarksMixed', unavailable, (x): x is boolean => typeof x === 'boolean')
  return {
    excessPoints,
    excessPointsInterval90: interval ? [interval[0], interval[1]] : null,
    models,
    horizons,
    benchmark: benchmark ? { kind: benchmark.kind, symbol: benchmark.symbol } : null,
    benchmarksMixed,
    id: raw.id,
    statement: raw.statement,
    sentence: camelizeKeys<ThesisSentence>(raw.sentence),
    assets: raw.assets as string[],
    status: raw.status as ThesisStatus,
    checksHolding: raw.checks_holding,
    checksTotal: raw.checks_total,
    testedAt: instantOrNull(raw.tested_at),
    returnAfterCosts,
    benchmarkReturn,
    sparkline: line,
    sharedAt: instantOrNull(raw.shared_at),
    job: readJob(raw.job),
    testId: (raw.test_id as string | null | undefined) ?? null,
    unavailable,
  }
}

/** `GET /theses` as the platform sends it: `{theses: [...]}`. One malformed line fails the read. */
export function parseTheses(body: unknown): readonly ThesisSummary[] {
  if (!isRecord(body) || !Array.isArray(body.theses)) fail()
  return body.theses.map(parseThesisSummary)
}

/* ---------- what was tried on a thesis (`GET /theses/{id}` `context`, REQ-051, ENG-367) ---------- */

/** The thesis scope of the trial ledger; the number to show is `countedTrials`. */
export type VariantsTried = Readonly<{
  completed: number
  failed: number
  distinctServedResults: number
  unservedCompletedSlots: number
  /** ENG-828: configurations tried by "Search settings for me", (budget − 1) per searched variant; 0 from an older backend. */
  searchTrials: number
  countedTrials: number
}>

/**
 * `context` on `GET /v1/model-lab/theses/{id}` (finance-backend `ThesisContext`): where the next
 * run lands and what was tried. A null field names its reason in `unavailable` (camelCase keys):
 * `variantsTried` the plan's (`pro_plan_required`) or `historical_outcome_not_recorded`;
 * `lastRun` `no_runs`. `lastRunNumbers` is the last run's own `numbers`, read from `tests[]`.
 *
 * Fail-open by part: an older backend sends no `context` (every field null, `not_served`: the
 * composer draws "Being built"); a part that does not fit the contract is null with
 * `detail_part_unreadable` and the other parts stay readable; a `context` that is not an object,
 * or whose `unavailable` is not a map of words, leaves every part so. The thesis still opens.
 */
export type ThesisContext = Readonly<{
  variantsTried: VariantsTried | null
  runs: number | null
  nextRunNumber: number | null
  /** `failureCode` only when that run failed and its test says what stopped it (null: the code is not known). */
  lastRun: Readonly<{ testId: string; at: string; failureCode?: string | null }> | null
  lastRunNumbers: RunNumbers | null
  unavailable: Readonly<Record<string, string>>
}>

const CONTEXT_FIELDS = ['variantsTried', 'runs', 'nextRunNumber', 'lastRun', 'lastRunNumbers'] as const

function emptyContext(reason: string): ThesisContext {
  return { variantsTried: null, runs: null, nextRunNumber: null, lastRun: null, lastRunNumbers: null, unavailable: Object.fromEntries(CONTEXT_FIELDS.map((k) => [k, reason])) }
}

function variantsTried(value: unknown): VariantsTried {
  if (!isRecord(value)) fail()
  const keys = ['completed', 'failed', 'distinct_served_results', 'unserved_completed_slots', 'counted_trials'] as const
  if (!keys.every((k) => isCount(value[k]))) fail()
  const n = value as Record<(typeof keys)[number], number>
  // ENG-828: absent from a backend before the search, which counted none.
  if (value.search_trials !== undefined && !isCount(value.search_trials)) fail()
  const search = (value.search_trials as number | undefined) ?? 0
  // The contract's sum: distinct results served, completed slots never served and the search's configurations.
  if (n.counted_trials !== n.distinct_served_results + n.unserved_completed_slots + search) fail()
  return { completed: n.completed, failed: n.failed, distinctServedResults: n.distinct_served_results, unservedCompletedSlots: n.unserved_completed_slots, searchTrials: search, countedTrials: n.counted_trials }
}

const UNREADABLE = 'detail_part_unreadable'

function strictContext(raw: unknown, tests: unknown): ThesisContext {
  if (!isRecord(raw)) fail()
  const unavailable = reasons(raw.unavailable)
  /** One part: its value, null with its served reason, or null `detail_part_unreadable` when it breaks the contract. */
  function partOf<T>(value: unknown, key: string, read: (x: unknown) => T): T | null {
    try {
      // A null always names its reason (the backend's model refuses one without).
      if (value === null) return unavailable[key] ? null : fail()
      return read(value)
    } catch {
      unavailable[key] = UNREADABLE
      return null
    }
  }
  const unreadable = (...keys: string[]) => keys.forEach((k) => (unavailable[k] = UNREADABLE))
  const tried = partOf(raw.variants_tried, 'variantsTried', variantsTried)
  let runs = partOf(raw.runs, 'runs', (x) => (isCount(x) ? x : fail()))
  let next = partOf(raw.next_run_number, 'nextRunNumber', (x) => (isCount(x) && x >= 1 ? x : fail()))
  let last: ThesisContext['lastRun'] = partOf(raw.last_run, 'lastRun', (x) => (isRecord(x) && isText(x.test_id) && isInstant(x.at) ? { testId: x.test_id, at: x.at } : fail()))
  // Admission numbers past every run the thesis has had, so the next is above the count. Which
  // of the two is wrong is not known: both are unreadable, the other parts stay.
  if (runs !== null && next !== null && next <= runs) {
    unreadable('runs', 'nextRunNumber')
    runs = next = null
  }
  // A last run and the count must agree (`no_runs` only with 0 runs, a last run only with some).
  const noRuns = last === null && unavailable.lastRun === 'no_runs'
  if (runs !== null && ((noRuns && runs !== 0) || (last !== null && runs === 0))) {
    unreadable('runs', 'lastRun')
    runs = last = null
  }
  let lastRunNumbers: RunNumbers | null = null
  if (last) {
    // The last run is the newest of `tests[]`; its numbers are served there, as on the run index.
    const test = Array.isArray(tests) ? tests.find((t) => isRecord(t) && t.id === last!.testId) : undefined
    if (isRecord(test) && test.numbers === undefined) unavailable.lastRunNumbers = LINE_NOT_SERVED
    else lastRunNumbers = partOf(isRecord(test) ? test.numbers : undefined, 'lastRunNumbers', (x) => (x === undefined ? fail() : runNumbers(x)))
    if (isRecord(test) && test.status === 'failed' && test.failure_code !== undefined) last = { ...last, failureCode: isText(test.failure_code) ? test.failure_code : null }
  } else unavailable.lastRunNumbers ??= unavailable.lastRun ?? LINE_NOT_SERVED
  return { variantsTried: tried, runs, nextRunNumber: next, lastRun: last, lastRunNumbers, unavailable }
}

/** The context of a thesis whose read failed: every part "Not loaded", never Being built or zero. */
export const unreadContext = (): ThesisContext => emptyContext('thesis_unread')

/** `context` and `tests[]` as `GET /theses/{id}` serves them (snake_case). Never throws. */
export function parseThesisContext(raw: unknown, tests: unknown): ThesisContext {
  if (raw === undefined) return emptyContext(LINE_NOT_SERVED)
  try {
    return strictContext(raw, tests)
  } catch {
    return emptyContext('detail_part_unreadable')
  }
}
