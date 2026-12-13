import { ModelLabError } from './contract'
import type { Job } from './jobs'
import type { RunsQuery } from './read-models'
import type { RunIndexItem, RunIndexPage } from './run-index'
import type { TestResults } from './contract'

/*
 * Composer6 "Rules on confidence" draws the reader's own last run of the same job (ENG-365):
 * one stock's daily calls, as finance-backend serves them from the run's stored predictions
 * (`GET /v1/model-lab/tests/{id}/variants/{variant}/predictions`, `app/model_lab_prediction_series.py`).
 * Nothing is made up: a job with no completed run, or a run whose series is not served, says so.
 */

/** One stock's stored daily calls, as served (`kind: "tested"` today; live calls later). */
export type PredictionSeries = Readonly<{
  testId: string
  variantId: string
  status: 'completed' | 'expired'
  symbol: string | null
  symbols: readonly string[] | null
  rows: readonly Readonly<{ date: string; probability: number; fold: number | null; kind: string }>[] | null
  /** The reason `rows` is null, as served. */
  reason: string | null
}>

/** What the block draws for one job. JSON as it is: the BFF serves it to the composer as read. */
export type ConfidenceRead =
  /** `daily` in percent (the served probability × 100), one value per date. */
  | Readonly<{ state: 'series'; symbol: string; dates: readonly string[]; daily: readonly number[]; runAt: string }>
  /** The reader has no completed run of this job (the run index read to its end). */
  | Readonly<{ state: 'no-run' }>
  /** The newest finished run's results expired (they last 30 days). */
  | Readonly<{ state: 'expired'; runAt: string }>
  /** The run has no series to draw; the reason as served or as the read answered. */
  | Readonly<{ state: 'no-series'; reason: string; runAt: string | null }>
  /** The platform does not serve the route (an older backend answers 404): Being built, as before. */
  | Readonly<{ state: 'not-served' }>
  /** The read failed; trying again may help. */
  | Readonly<{ state: 'failed' }>

type Json = Record<string, unknown>
const isRecord = (value: unknown): value is Json => !!value && typeof value === 'object' && !Array.isArray(value)
const fail = (): never => {
  throw new ModelLabError('upstream')
}
const DAY = /^\d{4}-\d{2}-\d{2}$/
const text = (value: unknown): string => (typeof value === 'string' && value.length > 0 ? value : fail())

function row(value: unknown): Readonly<{ date: string; probability: number; fold: number | null; kind: string }> {
  if (!isRecord(value)) return fail()
  const { date, probability, fold, kind } = value
  if (typeof probability !== 'number' || !Number.isFinite(probability) || probability < 0 || probability > 1) fail()
  if (typeof date !== 'string' || !DAY.test(date)) fail()
  if (fold !== null && !Number.isInteger(fold)) fail()
  return { date: date as string, probability: probability as number, fold: fold as number | null, kind: text(kind) }
}

/** The route's body, read strictly (raw, snake_case). A shape that does not fit is `upstream`. */
export function parsePredictionSeries(raw: unknown): PredictionSeries {
  if (!isRecord(raw) || raw.version !== 1) return fail()
  const { status, unavailable, symbols, rows } = raw
  if (status !== 'completed' && status !== 'expired') fail()
  if (!isRecord(unavailable)) fail()
  const served = rows === null ? null : Array.isArray(rows) ? rows.map(row) : fail()
  return {
    testId: text(raw.id),
    variantId: text(raw.variant_id),
    status: status as 'completed' | 'expired',
    symbol: raw.symbol === null ? null : text(raw.symbol),
    symbols: symbols === null ? null : Array.isArray(symbols) ? symbols.map(text) : fail(),
    rows: served,
    // A missing series always says why.
    reason: served === null ? text((unavailable as Json).rows) : null,
  }
}

/** The base variant of a run: the first of its set, the one a single run has. */
export const BASE_VARIANT = 'v001'
/** Pages of the run index read before giving up on finding a completed run (newest first). */
export const MAX_INDEX_PAGES = 5
const PAGE = 20

type Reader = Readonly<{
  listRuns(query: RunsQuery): Promise<RunIndexPage>
  getTestResults(testId: string): Promise<TestResults>
  predictionSeries(testId: string, variantId: string, symbol?: string | null): Promise<PredictionSeries>
}>

/** The read for one variant, or the state that says why there is nothing to draw. */
async function seriesOf(source: Reader, testId: string, variantId: string, runAt: string): Promise<ConfidenceRead | 'variant-failed'> {
  try {
    const read = await source.predictionSeries(testId, variantId)
    if (read.status === 'expired') return { state: 'expired', runAt }
    if (read.rows === null || read.rows.length === 0 || read.symbol === null) return { state: 'no-series', reason: read.reason ?? 'not_exported', runAt }
    return { state: 'series', symbol: read.symbol, dates: read.rows.map((r) => r.date), daily: read.rows.map((r) => r.probability * 100), runAt }
  } catch (error) {
    if (!(error instanceof ModelLabError)) return { state: 'failed' }
    if (error.code === 'not-found') return { state: 'not-served' }
    // That variant of the set failed (409).
    if (error.code === 'conflict') return 'variant-failed'
    // No permission for that run's results, results that failed verification, or a request the
    // platform refuses: nothing to draw, and trying again does not help.
    if (error.code === 'forbidden' || error.code === 'failed-verification' || error.code === 'invalid') return { state: 'no-series', reason: error.code, runAt }
    return { state: 'failed' }
  }
}

/**
 * The block for one job: the reader's newest completed run of it (the index is newest first,
 * read up to `MAX_INDEX_PAGES` pages), its base variant, or the first variant of the set that
 * completed when the base failed.
 */
export async function lastRunConfidence(source: Reader, job: Job): Promise<ConfidenceRead> {
  let cursor: string | undefined
  let expired: string | null = null
  let exhausted = false
  let run: RunIndexItem | undefined
  try {
    for (let pages = 0; pages < MAX_INDEX_PAGES && !run; pages += 1) {
      const page = await source.listRuns({ job, limit: PAGE, ...(cursor ? { cursor } : {}) })
      run = page.items.find((item) => item.status === 'completed')
      // A finished run whose results are gone, newer than any completed one.
      expired ??= run ? null : page.items.find((item) => item.status === 'expired')?.finishedAt ?? page.items.find((item) => item.status === 'expired')?.at ?? null
      if (!page.nextCursor) {
        exhausted = true
        break
      }
      cursor = page.nextCursor
    }
  } catch (error) {
    // An older platform without the run index has nothing to draw from either.
    if (error instanceof ModelLabError && error.code === 'not-found') return { state: 'not-served' }
    return { state: 'failed' }
  }
  if (!run) {
    if (expired) return { state: 'expired', runAt: expired }
    return exhausted ? { state: 'no-run' } : { state: 'no-series', reason: 'no_recent_completed_run', runAt: null }
  }
  const runAt = run.finishedAt ?? run.at
  const base = await seriesOf(source, run.testId, BASE_VARIANT, runAt)
  if (base !== 'variant-failed') return base
  try {
    const results = await source.getTestResults(run.testId)
    const other = results.variants.find((v) => v.id !== BASE_VARIANT)
    if (!other) return { state: 'no-series', reason: 'variant_failed', runAt }
    const read = await seriesOf(source, run.testId, other.id, runAt)
    return read === 'variant-failed' ? { state: 'no-series', reason: 'variant_failed', runAt } : read
  } catch (error) {
    // Only a read that may answer next time is worth "Try again"; a missing or refused set says so.
    if (error instanceof ModelLabError && (error.code === 'not-found' || error.code === 'forbidden' || error.code === 'invalid')) {
      return { state: 'no-series', reason: error.code === 'not-found' ? 'variant_failed' : error.code, runAt }
    }
    return { state: 'failed' }
  }
}

/* ---------- the engine's rules, drawn on the served calls ---------- */

/**
 * `ridge`: the engine trades a ridge run on its regression threshold, not on `conf` (finance-backend
 * `model_lab_compiler.py`), so no buy line or held days are drawn. `barrier` adds the engine's
 * neutral-probability limit, `regime` calm/volatile its market-condition overlay; neither is drawn.
 */
export type ConfidenceRuleSettings = Readonly<{ minHold: number; cooldown: number; probability: boolean; ridge: boolean; barrier: boolean; decay: string; regime: string }>

/** The engine rules this chart leaves out, named under it. */
export function rulesNotDrawn(rules: ConfidenceRuleSettings): string[] {
  const out: string[] = []
  if (rules.ridge) out.push('buy line (ridge uses its own threshold)')
  if (rules.barrier) out.push('neutral limit')
  if (rules.decay !== 'ignore') out.push('decay rule')
  if (rules.regime === 'calm' || rules.regime === 'volatile') out.push('market condition')
  return out
}


/**
 * The settings the engine trades a probability on (finance-backend `model_lab_compiler.py`:
 * `conf` → enter, `exitgap` → exit, `smooth` → EMA span, `minhold`, `cool`). `hysteresis` is
 * on only when the exit is below the entry and the model gives a probability (not ridge, not a
 * barrier label); off, the engine holds exactly while the smoothed call is at or above the entry.
 */
export type HoldRules = Readonly<{ enter: number; exit: number; hysteresis: boolean; minHold: number; cooldown: number }>

/** The smoothed calls as finance-strategy-lab draws them: `ewm(span, adjust=False, min_periods=1)`; a span of 1 or less is no smoothing. */
export function emaSmooth(series: readonly number[], span: number): number[] {
  const n = Math.round(span)
  if (!(n > 1)) return [...series]
  const alpha = 2 / (n + 1)
  const out: number[] = []
  series.forEach((v, i) => out.push(i === 0 ? v : alpha * v + (1 - alpha) * out[i - 1]!))
  return out
}

/**
 * Which days the engine holds, from the smoothed calls (finance-strategy-lab `signals/gates.py`
 * `apply_signal_gate`/`apply_hysteresis`, then `intent_controls.py` `apply_state_guards`): in at
 * or above `enter`; with hysteresis, out at or below `exit`; a position held fewer than `minHold`
 * days is kept; after an exit, `cooldown` days block a new entry. The decay rule is not drawn.
 */
export function heldDays(smoothed: readonly number[], rules: HoldRules): boolean[] {
  let gate = 0
  const proposed = smoothed.map((v) => {
    if (!rules.hysteresis) return v >= rules.enter ? 1 : 0
    if (gate === 0 && v >= rules.enter) gate = 1
    else if (gate === 1 && v <= rules.exit) gate = 0
    return gate
  })
  const minHold = Math.max(0, Math.round(rules.minHold))
  const cooldown = Math.max(0, Math.round(rules.cooldown))
  let state = 0
  let hold = 0
  let wait = 0
  return proposed.map((signal) => {
    const blocked = wait > 0
    let held = signal === 1
    let exited = false
    if (state === 1) {
      if (signal === 1) hold += 1
      else if (hold < minHold) {
        held = true
        hold += 1
      } else {
        state = 0
        hold = 0
        wait = cooldown
        exited = true
      }
    } else if (signal === 1) {
      if (blocked) held = false
      else {
        state = 1
        hold = 1
      }
    }
    if (state === 0 && wait > 0 && !exited) wait -= 1
    return held
  })
}

/** Held days as spans `[first held day, the day it ends]`, the end drawn to the exit day (or the last day). */
export function heldSpans(held: readonly boolean[]): [number, number][] {
  const spans: [number, number][] = []
  let start: number | null = null
  held.forEach((h, i) => {
    if (h && start === null) start = i
    else if (!h && start !== null) {
      spans.push([start, i])
      start = null
    }
  })
  if (start !== null) spans.push([start, held.length - 1])
  return spans
}

/**
 * The plot's range in percent: the calls and the rule lines with 5 points of room around them,
 * on round fives, at least 20 points tall, inside 0–100. Ticks every 10 (20 on a tall range).
 */
export function confidenceScale(values: readonly number[]): Readonly<{ lo: number; hi: number; ticks: readonly number[] }> {
  const finite = values.filter((v) => Number.isFinite(v))
  if (finite.length === 0) return { lo: 0, hi: 100, ticks: [20, 40, 60, 80] }
  let lo = Math.max(0, Math.floor((Math.min(...finite) - 5) / 5) * 5)
  let hi = Math.min(100, Math.ceil((Math.max(...finite) + 5) / 5) * 5)
  while (hi - lo < 20) {
    if (hi < 100) hi += 5
    else lo -= 5
  }
  const step = hi - lo > 50 ? 20 : 10
  const ticks: number[] = []
  for (let t = Math.ceil(lo / step) * step; t < hi; t += step) if (t > lo) ticks.push(t)
  return { lo, hi, ticks }
}
