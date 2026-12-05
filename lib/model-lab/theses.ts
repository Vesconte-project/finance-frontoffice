import { camelKey, camelizeKeys } from './case'
import { ModelLabError, type Sparkline, type ThesisStatus, type ThesisSummary } from './contract'
import { readJob } from './jobs'
import type { ThesisSentence } from './thesis-sentence'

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
  return {
    excessPoints,
    excessPointsInterval90: interval ? [interval[0], interval[1]] : null,
    models,
    horizons,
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
