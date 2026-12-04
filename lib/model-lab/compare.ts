import {
  ModelLabError,
  type CompareFact,
  type CompareFactName,
  type CompareRef,
  type RunComparison,
} from './contract'
import { MISSING_REASON } from '../missing-value'
import { reasonText, reasonWord } from './results'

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

export const FACTS: readonly CompareFactName[] = ['period', 'snapshot', 'benchmark', 'costs']
const STATES = new Set(['same', 'differs', 'unknown'])

const VALUE_CHECKS: Readonly<Record<CompareFactName, (v: unknown) => boolean>> = {
  period: (v) => isRecord(v) && dayOrNull(v.start) && dayOrNull(v.end),
  snapshot: (v) => isRecord(v) && textOrNull(v.datasetSha256),
  benchmark: (v) => isRecord(v) && textOrNull(v.symbol)
    && (v.type === null || v.type === 'price' || v.type === 'total_return' || v.type === 'cash')
    && (v.returnBasis === null || v.returnBasis === 'price_return' || v.returnBasis === 'total_return'),
  costs: (v) => isRecord(v) && (v.costsEnabled === null || typeof v.costsEnabled === 'boolean') && numOrNull(v.transactionCostBps) && numOrNull(v.slippageBps),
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

const factRow = (row: unknown, at: number) => isRecord(row) && row.fact === FACTS[at] && isText(row.state) && STATES.has(row.state)
  && VALUE_CHECKS[row.fact as CompareFactName](row.a) && VALUE_CHECKS[row.fact as CompareFactName](row.b)

const year = (row: unknown) => isRecord(row) && isInt(row.year) && numOrNull(row.aReturn) && numOrNull(row.bReturn) && numOrNull(row.differencePoints)
  && isCount(row.days) && isDay(row.firstDate) && isDay(row.lastDate)

const names = (value: unknown) => Array.isArray(value) && value.every((f) => FACTS.includes(f as CompareFactName))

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
  if (value.facts !== null && !(Array.isArray(value.facts) && value.facts.length === FACTS.length && value.facts.every(factRow))) fail()
  if (value.configDiff !== null && !(Array.isArray(value.configDiff)
    && value.configDiff.every((row) => isRecord(row) && isText(row.key) && isText(row.label) && textOrNull(row.a) && textOrNull(row.b)))) fail()
  checkDifference(value.difference)
  const facts = value.facts as CompareFact[] | null
  // Comparable means four `same`, and only then is there a difference figure: never re-based to fit.
  if (value.comparable !== (facts !== null && facts.every((f) => f.state === 'same'))) fail()
  if (value.difference !== null && !value.comparable) fail()
  return value as unknown as RunComparison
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

export const refText = (ref: CompareRef): string => (ref.variantId ? `${ref.testId}:${ref.variantId}` : ref.testId)

/* ---------- words ---------- */

export const FACT_LABEL: Readonly<Record<CompareFactName, string>> = { period: 'Period', snapshot: 'Data snapshot', benchmark: 'Benchmark', costs: 'Costs' }
export const STATE_LABEL: Readonly<Record<CompareFact['state'], string>> = { same: 'Same', differs: 'Differs', unknown: 'Not recorded' }

/** Why no difference figure is shown, short. Other codes fall back to the shared reason words. */
const DIFFERENCE_REASONS: Readonly<Record<string, Readonly<{ word: string; detail: string }>>> = {
  not_comparable: { word: MISSING_REASON.notCalculated, detail: 'The runs differ on a fact above.' },
  comparability_not_recorded: { word: MISSING_REASON.notRecorded, detail: 'A fact above was not recorded for one run.' },
  no_shared_dates: { word: MISSING_REASON.notCalculated, detail: 'The runs share no dates.' },
}

export const differenceReasonWord = (code: string | undefined): string => (code && DIFFERENCE_REASONS[code]?.word) || reasonWord(code)
export const differenceReasonText = (code: string | undefined): string => (code && DIFFERENCE_REASONS[code]?.detail) || reasonText(code)
