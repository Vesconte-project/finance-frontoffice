import type { BenchmarkBlock, BenchmarkLine, NamedEpisode, NamedEpisodes, OutcomeBin, OutcomeKey, OutcomeRows, OutcomeTime, RegimeBlock, RegimeSpell, RegimeSummary, SeedMetricSpread, SeedRun, SeedVariance, TimeToOutcome, WinsLosses } from './contract'

/*
 * Six blocks finance-backend serves on variant detail that the run report reads (FO-4):
 * `regimes` (B2.8, the market label known each day), `namedEpisodes` (B4.4, fixed market
 * spans), `seedVariance` (B4.4, the run refitted with other seeds), `benchmarks`
 * (R5 D2, every benchmark ETF drawn together), and `winsLosses` and `timeToOutcome`
 * (ENG-1061, what came first in a "Gain before loss" run and after how long). Their response
 * models are `extra='forbid'` in the backend (`app/model_lab_regimes.py`, `_episodes.py`,
 * `_seed_variance.py`, `_benchmarks.py`, `_outcome.py`); keys arrive camelized.
 *
 * Strict but tolerant of absence, as the Phase 4 members (`results.ts`): a key that is
 * absent is an older backend and stays absent; null stays null with the backend's reason;
 * a block whose shape does not fit becomes null with `detail_part_unreadable`, and the rest
 * of the run still shows. A new field inside a block is ignored (never shown), a value
 * outside a closed set is unreadable (never labelled with a guess).
 */

type Json = Record<string, unknown>

class Unreadable extends Error {}
function no(): never {
  throw new Unreadable()
}
const need = (ok: boolean) => (ok ? undefined : no())
const isRecord = (value: unknown): value is Json => !!value && typeof value === 'object' && !Array.isArray(value)
const isText = (value: unknown): value is string => typeof value === 'string' && value.length > 0
const isNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value)
const isCount = (value: unknown): value is number => isNumber(value) && Number.isInteger(value) && value >= 0
const DAY = /^\d{4}-\d{2}-\d{2}/
const isDay = (value: unknown): value is string => typeof value === 'string' && DAY.test(value)
const numOrNull = (value: unknown): number | null => (value === null ? null : isNumber(value) ? value : no())
const countOrNull = (value: unknown): number | null => (value === null ? null : isCount(value) ? value : no())
const dayOrNull = (value: unknown): string | null => (value === null ? null : isDay(value) ? value : no())
const text = (value: unknown): string => (isText(value) ? value : no())
const count = (value: unknown): number => (isCount(value) ? value : no())
const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : no())
const oneOf = <T extends string>(set: readonly T[], value: unknown): T => (typeof value === 'string' && (set as readonly string[]).includes(value) ? (value as T) : no())

/* ---------- regimes ---------- */

const REGIMES = ['high', 'low', 'missing'] as const

function readRegimeSummary(raw: unknown): RegimeSummary {
  if (!isRecord(raw)) no()
  return {
    regime: oneOf(REGIMES, raw.regime),
    days: count(raw.days),
    spells: count(raw.spells),
    rows: count(raw.rows),
    suppressedRows: count(raw.suppressedRows),
    reducedRows: count(raw.reducedRows),
    seriesDays: count(raw.seriesDays),
    netReturn: numOrNull(raw.netReturn),
    benchmarkReturn: numOrNull(raw.benchmarkReturn),
  }
}

function readSpell(raw: unknown): RegimeSpell {
  if (!isRecord(raw) || !isDay(raw.firstDate) || !isDay(raw.lastDate)) no()
  return { regime: oneOf(REGIMES, raw.regime), firstDate: raw.firstDate, lastDate: raw.lastDate, days: count(raw.days) }
}

export function readRegimes(value: unknown): RegimeBlock {
  if (!isRecord(value) || value.version !== 1 || value.column !== 'vix_regime_high' || !isNumber(value.threshold)) no()
  const labels = list(value.labels).map((row) => {
    if (!isRecord(row) || !isDay(row.date)) no()
    need(row.regime === null || row.regime === 'high' || row.regime === 'low')
    return { date: row.date, regime: row.regime as 'high' | 'low' | null }
  })
  const regimes = list(value.regimes).map(readRegimeSummary)
  need(new Set(regimes.map((r) => r.regime)).size === regimes.length)
  return { version: 1, column: 'vix_regime_high', threshold: value.threshold, featureLagSessions: countOrNull(value.featureLagSessions), labels, regimes, spells: list(value.spells).map(readSpell) }
}

/* ---------- named episodes ---------- */

const COVERAGE = ['covered', 'partly_covered', 'not_covered'] as const

function readEpisode(raw: unknown): NamedEpisode {
  if (!isRecord(raw) || !isDay(raw.start) || !isDay(raw.end) || raw.start >= raw.end) no()
  const coverage = oneOf(COVERAGE, raw.coverage)
  const row: NamedEpisode = {
    id: text(raw.id),
    name: text(raw.name),
    start: raw.start,
    end: raw.end,
    description: text(raw.description),
    coverage,
    firstDate: dayOrNull(raw.firstDate),
    lastDate: dayOrNull(raw.lastDate),
    sessions: countOrNull(raw.sessions),
    strategyReturn: numOrNull(raw.strategyReturn),
    benchmarkReturn: numOrNull(raw.benchmarkReturn),
    excessPoints: numOrNull(raw.excessPoints),
    averageGrossExposure: numOrNull(raw.averageGrossExposure),
  }
  // An episode the run does not cover whole has no numbers (the backend's own rule).
  if (coverage !== 'covered') need(row.sessions === null && row.strategyReturn === null && row.benchmarkReturn === null && row.excessPoints === null)
  return row
}

export function readNamedEpisodes(value: unknown): NamedEpisodes {
  if (!isRecord(value) || !isText(value.version) || !isText(value.contentSha256) || !isText(value.definition) || !isDay(value.firstDate) || !isDay(value.lastDate)) no()
  const episodes = list(value.episodes).map(readEpisode)
  const covered = count(value.covered)
  need(covered === episodes.filter((e) => e.coverage === 'covered').length)
  need(new Set(episodes.map((e) => e.id)).size === episodes.length)
  return { version: value.version, contentSha256: value.contentSha256, definition: value.definition, firstDate: value.firstDate, lastDate: value.lastDate, covered, episodes }
}

/* ---------- seed variance ---------- */

function readSeedRun(raw: unknown): SeedRun {
  if (!isRecord(raw) || typeof raw.runSeed !== 'boolean') no()
  const status = oneOf(['ok', 'failed', 'skipped'] as const, raw.status)
  need(raw.reason === null || (raw.reason === 'time_budget' && status === 'skipped'))
  need(raw.seed === null ? raw.runSeed === true : Number.isInteger(raw.seed))
  const metrics = list(raw.metrics).map((m) => {
    if (!isRecord(m)) no()
    return { metricName: text(m.metricName), value: numOrNull(m.value) }
  })
  return { seed: raw.seed as number | null, runSeed: raw.runSeed, status, reason: raw.reason as 'time_budget' | null, foldCount: count(raw.foldCount), metrics, netReturn: numOrNull(raw.netReturn), excessReturn: numOrNull(raw.excessReturn) }
}

function readSpread(raw: unknown): SeedMetricSpread {
  if (!isRecord(raw)) no()
  return { metricName: text(raw.metricName), n: count(raw.n), runValue: numOrNull(raw.runValue), min: numOrNull(raw.min), median: numOrNull(raw.median), max: numOrNull(raw.max) }
}

export function readSeedVariance(value: unknown): SeedVariance {
  if (!isRecord(value)) no()
  const seeds = list(value.seeds).map(readSeedRun)
  const n = count(value.n)
  const completed = count(value.completed)
  need(n === seeds.length && completed <= n && seeds.filter((s) => s.runSeed).length <= 1)
  need(value.runSeed === null || Number.isInteger(value.runSeed))
  return { seedParameter: text(value.seedParameter), runSeed: value.runSeed as number | null, n, completed, seeds, summary: list(value.summary).map(readSpread) }
}

/* ---------- every benchmark ---------- */

const CHOICES = ['market', 'big-tech', 'total-market', 'small-caps'] as const

function readLine(raw: unknown): BenchmarkLine {
  if (!isRecord(raw) || typeof raw.declared !== 'boolean' || !isNumber(raw.totalReturn)) no()
  const equity = list(raw.equity)
  need(equity.every(isNumber))
  return {
    symbol: text(raw.symbol),
    choice: raw.choice === null ? null : oneOf(CHOICES, raw.choice),
    declared: raw.declared,
    equity: equity as number[],
    totalReturn: raw.totalReturn,
    excessPoints: numOrNull(raw.excessPoints),
    daysMissing: count(raw.daysMissing),
  }
}

export function readBenchmarks(value: unknown): BenchmarkBlock {
  if (!isRecord(value) || value.version !== 1 || !isText(value.declared) || value.countedAsTrials !== false) no()
  need(value.basis === null || value.basis === 'price' || value.basis === 'total_return')
  const series = list(value.series).map(readLine)
  // Exactly one line is the declared benchmark, and it is the one named.
  need(series.filter((s) => s.declared).length === 1 && series.find((s) => s.declared)!.symbol === value.declared)
  need(new Set(series.map((s) => s.equity.length)).size <= 1)
  return { version: 1, declared: value.declared, basis: value.basis as BenchmarkBlock['basis'], countedAsTrials: false, series }
}

/* ---------- gain first, loss first or neither ---------- */

const OUTCOMES: readonly OutcomeKey[] = ['gainFirst', 'lossFirst', 'neither']

function perOutcome<T>(raw: Json, read: (value: unknown) => T): Record<OutcomeKey, T> {
  return { gainFirst: read(raw.gainFirst), lossFirst: read(raw.lossFirst), neither: read(raw.neither) }
}

function readOutcomeRows(raw: unknown): OutcomeRows {
  if (!isRecord(raw) || !isNumber(raw.share) || raw.share < 0 || raw.share > 1) no()
  return { rows: count(raw.rows), share: raw.share }
}

export function readWinsLosses(value: unknown): WinsLosses {
  if (!isRecord(value) || value.version !== 1) no()
  const out: WinsLosses = { version: 1, rows: count(value.rows), rowsWithOutcome: count(value.rowsWithOutcome), rowsWithoutOutcome: count(value.rowsWithoutOutcome), ...perOutcome(value, readOutcomeRows) }
  // Every row is in one of the four counts, and the block is served only with an answer in it.
  need(out.rowsWithOutcome > 0 && out.rowsWithOutcome + out.rowsWithoutOutcome === out.rows)
  need(OUTCOMES.reduce((sum, key) => sum + out[key].rows, 0) === out.rowsWithOutcome)
  return out
}

function readOutcomeTime(raw: unknown): OutcomeTime {
  if (!isRecord(raw)) no()
  const out = { rows: count(raw.rows), medianSessions: numOrNull(raw.medianSessions) }
  need((out.rows === 0) === (out.medianSessions === null))
  return out
}

function readOutcomeBin(raw: unknown): OutcomeBin {
  if (!isRecord(raw)) no()
  const out = { fromSessions: count(raw.fromSessions), toSessions: countOrNull(raw.toSessions), ...perOutcome(raw, count) }
  need(out.fromSessions >= 1 && (out.toSessions === null || out.toSessions >= out.fromSessions))
  return out
}

export function readTimeToOutcome(value: unknown): TimeToOutcome {
  if (!isRecord(value) || value.version !== 1) no()
  const out: TimeToOutcome = { version: 1, horizonSessions: count(value.horizonSessions), calendars: list(value.calendars).map(text), bins: list(value.bins).map(readOutcomeBin), ...perOutcome(value, readOutcomeTime) }
  // The parts follow each other, only the last may be open, and they hold every answer.
  need(out.bins.length > 0 && out.bins.every((bin, i) => (i === 0 ? bin.fromSessions === 1 : bin.fromSessions === (out.bins[i - 1].toSessions ?? NaN) + 1)))
  need(OUTCOMES.every((key) => out.bins.reduce((sum, bin) => sum + bin[key], 0) === out[key].rows))
  return out
}

/* ---------- the six, on a variant detail ---------- */

export const RUN_CONTEXT = [
  ['regimes', readRegimes],
  ['namedEpisodes', readNamedEpisodes],
  ['seedVariance', readSeedVariance],
  ['benchmarks', readBenchmarks],
  ['winsLosses', readWinsLosses],
  ['timeToOutcome', readTimeToOutcome],
] as const

/**
 * The detail with its six context blocks read: absent stays absent, null stays null, a block
 * that does not fit is null with `unavailable[key] = 'detail_part_unreadable'`.
 */
export function withRunContext<T extends Json>(value: T): T {
  const out: Json = { ...value }
  const unavailable: Record<string, string> = isRecord(value.unavailable) ? { ...(value.unavailable as Record<string, string>) } : {}
  for (const [key, read] of RUN_CONTEXT) {
    if (!(key in value) || value[key] === undefined || value[key] === null) continue
    try {
      out[key] = read(value[key])
    } catch (error) {
      if (!(error instanceof Unreadable)) throw error
      out[key] = null
      unavailable[key] = 'detail_part_unreadable'
    }
  }
  out.unavailable = unavailable
  return out as T
}
