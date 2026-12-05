import { camelKey } from './case'
import { ModelLabError } from './contract'
import { readJob, type Job } from './jobs'
import { UNIVERSE_KINDS, type UniverseKind } from './read-models'

/*
 * The run index (finance-backend `GET /v1/model-lab/runs`, unit BE-4, `app/model_lab_run_index.py`
 * `RunIndexResponse`): one job's runs, newest first, paged by a keyset cursor. Sorted by date
 * only, never by a result; the client groups the items by thesis.
 *
 * Read raw: `counts.by_job` is keyed by job words, which `camelizeKeys` would change. Strict on
 * what it reads (README rule 3); a number is a number or null with its closed reason. A run
 * status or a universe kind this site does not know degrades (`unknown`, null) instead of
 * failing the page.
 */

export const RUN_STATUSES = ['running', 'completed', 'failed', 'cancelled', 'expired'] as const
export type RunIndexStatus = (typeof RUN_STATUSES)[number] | 'unknown'

/** Percent, from the durable record. Null with its reason in `unavailable` (camelCase keys), never zero. */
export type RunNumbers = Readonly<{
  returnAfterCosts: number | null
  benchmarkReturn: number | null
  worstFall: number | null
  /**
   * POINTS ahead of the benchmark (BE-38, `numbers.excess_points`): `return_after_costs −
   * benchmark_return` of the same durable record. Absent (undefined) from a backend before BE-38;
   * null with its reason in `unavailable.excessPoints`.
   */
  excessPoints?: number | null
  unavailable: Readonly<Record<string, string>>
}>

export type RunIndexItem = Readonly<{
  /** The run's test: results at `/tests/{testId}/results`. */
  testId: string
  /** The run (job) id for `/runs/{runId}`; null once the job is purged. */
  runId: string | null
  thesisId: string
  /** The thesis's current statement. */
  thesisTitle: string
  /** The sentence this run ran on. */
  statement: string
  job: Job | null
  /**
   * `one` (exactly one asset) or `list` (more than one) for every stored run today. Kind null:
   * a run with no assets (`count` 0, `unavailable.universe = "no_assets"`), or a kind this site
   * does not know. Null as a whole when the asset count is not recorded.
   */
  universe: Readonly<{ kind: UniverseKind | null; count: number }> | null
  at: string
  finishedAt: string | null
  status: RunIndexStatus
  failureCode: string | null
  variants: number
  kept: boolean
  /** Null when what was charged is not recorded. Never read it as free. */
  cost: number | null
  numbers: RunNumbers
  unavailable: Readonly<Record<string, string>>
}>

export type RunIndexPage = Readonly<{
  job: Job
  items: readonly RunIndexItem[]
  nextCursor: string | null
  counts: Readonly<{
    /** Runs of this job under the same filters, all pages. */
    total: number
    /** Every job, under the same non-job filters; keys are job words as served. */
    byJob: Readonly<Record<string, number>>
    /** Runs under the same filters whose job cannot be derived. */
    jobNotRecorded: number
  }>
}>

type Json = Record<string, unknown>

function fail(): never {
  throw new ModelLabError('upstream')
}

const isRecord = (value: unknown): value is Json => !!value && typeof value === 'object' && !Array.isArray(value)
const isText = (value: unknown): value is string => typeof value === 'string' && value.length > 0
const isNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value)
const isCount = (value: unknown): value is number => isNumber(value) && Number.isInteger(value) && value >= 0
const isInstant = (value: unknown): value is string => isText(value) && !Number.isNaN(Date.parse(value))
const text = (value: unknown): string => (isText(value) ? value : fail())
const textOrNull = (value: unknown): string | null => (value === null ? null : text(value))
const count = (value: unknown): number => (isCount(value) ? value : fail())

/** A reason map, keys camelized like every other `unavailable` map on the page. */
function reasons(value: unknown): Record<string, string> {
  if (!isRecord(value)) fail()
  return Object.fromEntries(Object.entries(value).map(([key, reason]) => [camelKey(key), text(reason)]))
}

const HEADLINE = [['return_after_costs', 'returnAfterCosts'], ['benchmark_return', 'benchmarkReturn'], ['worst_fall', 'worstFall']] as const

function numbers(value: unknown): RunNumbers {
  if (!isRecord(value)) fail()
  const unavailable = reasons(value.unavailable)
  const out: Record<string, number | null> = {}
  for (const [served, key] of HEADLINE) {
    const n = value[served]
    if (n !== null && !isNumber(n)) fail()
    // A missing number always says why.
    if (n === null && !unavailable[key]) fail()
    out[key] = n as number | null
  }
  // BE-38: read when served; a backend before it sends no key, and the page draws "Being built".
  let excess: number | null | undefined
  if ('excess_points' in value) {
    const n = value.excess_points
    if (n !== null && !isNumber(n)) fail()
    if (n === null && !unavailable.excessPoints) fail()
    excess = n as number | null
  }
  return { returnAfterCosts: out.returnAfterCosts, benchmarkReturn: out.benchmarkReturn, worstFall: out.worstFall, ...(excess !== undefined ? { excessPoints: excess } : {}), unavailable }
}

function item(raw: unknown): RunIndexItem {
  if (!isRecord(raw)) fail()
  const universe = raw.universe
  if (universe !== null && !(isRecord(universe) && (universe.kind === null || isText(universe.kind)) && isCount(universe.count))) fail()
  if (raw.job !== null && readJob(raw.job) === null) fail()
  if (!isInstant(raw.at) || (raw.finished_at !== null && !isInstant(raw.finished_at))) fail()
  if (raw.cost !== null && !(isNumber(raw.cost) && raw.cost >= 0)) fail()
  if (typeof raw.kept !== 'boolean') fail()
  const status = (RUN_STATUSES as readonly unknown[]).includes(raw.status) ? (raw.status as RunIndexStatus) : isText(raw.status) ? 'unknown' : fail()
  const variants = count(raw.variants)
  return {
    testId: text(raw.test_id),
    runId: textOrNull(raw.run_id),
    thesisId: text(raw.thesis_id),
    thesisTitle: text(raw.thesis_title),
    statement: text(raw.statement),
    job: raw.job === null ? null : readJob(raw.job),
    universe: isRecord(universe)
      ? { kind: (UNIVERSE_KINDS as readonly unknown[]).includes(universe.kind) ? (universe.kind as UniverseKind) : null, count: universe.count as number }
      : null,
    at: raw.at as string,
    finishedAt: raw.finished_at as string | null,
    status,
    failureCode: textOrNull(raw.failure_code ?? null),
    variants,
    kept: raw.kept,
    cost: raw.cost as number | null,
    numbers: numbers(raw.numbers),
    unavailable: reasons(raw.unavailable),
  }
}

/** One page as the platform sends it (snake_case). A shape that does not fit is `upstream`. */
export function parseRunIndex(body: unknown): RunIndexPage {
  if (!isRecord(body) || !isRecord(body.counts) || !Array.isArray(body.items)) fail()
  const job = readJob(body.job) ?? fail()
  const byJob = body.counts.by_job
  if (!isRecord(byJob) || !Object.entries(byJob).every(([k, n]) => readJob(k) !== null && isCount(n))) fail()
  const items = body.items.map(item)
  // One job per page: the index never mixes jobs.
  if (items.some((i) => i.job !== job)) fail()
  const nextCursor = textOrNull(body.next_cursor)
  const total = count(body.counts.total)
  if (items.length > total) fail()
  return {
    job,
    items,
    nextCursor,
    counts: {
      total,
      byJob: byJob as Record<string, number>,
      jobNotRecorded: body.counts.job_not_recorded === undefined ? 0 : count(body.counts.job_not_recorded),
    },
  }
}
