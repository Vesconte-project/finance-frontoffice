import type {
  CompareFact,
  CompareFactName,
  CompareSide,
  ConfigDifference,
  DifferenceYear,
  IntervalEstimate,
  PairedDifference,
  RunComparison,
  TestResults,
  Variant,
  VariantDetail,
} from '../contract'
import { PARAM_IDS, formatParam, paramById } from '../params'
import { FACTS } from '../compare'
import { hash, rng } from './random'

/*
 * The fixture side of `GET /v1/model-lab/compare` (finance-backend #156,
 * `app/model_lab_compare.py`), camelized. It plays the backend: the facts are read
 * from each variant's envelope, the config diff lists only differing settings in the
 * composer's order, and the paired difference is A − B of the daily net returns on
 * shared days, joined by the day of the signal whatever each detail is dated by, with
 * the same block bootstrap rule (seed 259, 512 resamples, mean block length the cube
 * root of the days, 30 to 4,096 days).
 */

const SEED = 259
const RESAMPLES = 512
const MIN_DAYS = 30
const MAX_DAYS = 4096

/** `signals` is the day of each signal, one per day of the detail. */
export type FixtureSide = Readonly<{ results: TestResults; variant: Variant; detail: VariantDetail; signals: readonly string[] | null; assets: readonly string[] }>

/** The four facts the fixtures serve; the job fact is not served by them yet. */
type Values = Readonly<Record<Exclude<CompareFactName, 'job'>, Record<string, unknown>>>

function factValues(v: Variant): Values {
  const env = v.envelope
  return {
    period: { start: env?.effectivePeriod.start ?? null, end: env?.effectivePeriod.end ?? null },
    snapshot: { datasetSha256: env?.receipt?.datasetSha256 ?? null },
    benchmark: { symbol: env?.assumptions.benchmarkSymbol ?? null, type: env?.assumptions.benchmarkType ?? null, returnBasis: env?.returnBasis ?? null },
    costs: { costsEnabled: env?.assumptions.costsEnabled ?? null, transactionCostBps: env?.assumptions.transactionCostBps ?? null, slippageBps: env?.assumptions.slippageBps ?? null },
  }
}

function recorded(fact: CompareFactName, values: Record<string, unknown>): boolean {
  // Cash has no symbol by definition.
  if (fact === 'benchmark' && values.type === 'cash') return values.returnBasis !== null
  return Object.values(values).every((x) => x !== null)
}

const same = (a: Record<string, unknown>, b: Record<string, unknown>) => Object.keys(a).every((k) => a[k] === b[k])

function configDiff(a: FixtureSide, b: FixtureSide): ConfigDifference[] {
  const left = a.variant.values
  const right = b.variant.values
  const keys = [...PARAM_IDS.filter((k) => k in left || k in right), ...[...new Set([...Object.keys(left), ...Object.keys(right)])].filter((k) => !PARAM_IDS.includes(k)).sort()]
  const shown = (key: string, value: Variant['values'][string] | undefined) => {
    if (value === undefined) return null
    return PARAM_IDS.includes(key) ? formatParam(key, value) : String(value)
  }
  const rows: ConfigDifference[] = []
  for (const key of keys) {
    if (left[key] === right[key]) continue
    const dimension = a.results.dimensions.find((d) => d.id === key) ?? b.results.dimensions.find((d) => d.id === key)
    rows.push({ key, label: dimension?.label ?? (PARAM_IDS.includes(key) ? labelOf(key) : key), a: shown(key, left[key]), b: shown(key, right[key]) })
  }
  const assets = [[...a.assets].sort(), [...b.assets].sort()]
  if (assets[0].join() !== assets[1].join()) rows.push({ key: 'assets', label: 'Assets', a: assets[0].join(', ') || null, b: assets[1].join(', ') || null })
  return rows
}

/** The composer's own label for a parameter. */
const labelOf = (key: string): string => paramById(key).label

/** {day of the signal: daily net return} from the stored equity, as the bundle keeps it. */
function netReturns({ detail, signals }: FixtureSide): Map<string, number> | null {
  const equity = detail.series?.netEquity
  if (!equity || !signals) return null
  return new Map(signals.map((day, i) => [day, equity[i] / (i ? equity[i - 1] : 1) - 1]))
}

const compound = (values: readonly number[]) => 100 * (values.reduce((acc, r) => acc * (1 + r), 1) - 1)

function quantiles(samples: number[]): readonly [number, number] {
  const sorted = [...samples].sort((x, y) => x - y)
  const at = (q: number) => {
    const rank = q * (sorted.length - 1)
    const lo = Math.floor(rank)
    const hi = Math.ceil(rank)
    return sorted[lo] + (rank - lo) * (sorted[hi] - sorted[lo])
  }
  return [at(0.05), at(0.95)]
}

const estimate = (point: number, interval: readonly [number, number] | null, reason: string | null): IntervalEstimate =>
  ({ point, interval90: interval, pointUnavailable: null, intervalUnavailable: interval ? null : reason })

function paired(a: Map<string, number>, b: Map<string, number>): PairedDifference {
  const dates = [...a.keys()].filter((d) => b.has(d)).sort()
  const left = dates.map((d) => a.get(d)!)
  const right = dates.map((d) => b.get(d)!)
  const daily = left.map((x, i) => x - right[i])
  const days = dates.length
  const base = {
    version: 1 as const, method: 'stationary_block_bootstrap' as const, seed: SEED, resamples: 0, meanBlockLengthDays: null as number | null,
    meanBlockLengthRule: 'ceil_cube_root_trading_days' as const, sharedDays: days,
    aOnlyDays: [...a.keys()].filter((d) => !b.has(d)).length, bOnlyDays: [...b.keys()].filter((d) => !a.has(d)).length, dates, daily,
  }
  if (!days) {
    const none: IntervalEstimate = { point: null, interval90: null, pointUnavailable: 'no_shared_dates', intervalUnavailable: 'no_shared_dates' }
    return { ...base, totalPoints: none, annualizedMeanPoints: none, calendarYears: [] }
  }
  const total = compound(left) - compound(right)
  const mean = (daily.reduce((s, x) => s + x, 0) / days) * 252 * 100
  const eligibility = days < MIN_DAYS ? 'too_few_trading_days' : days > MAX_DAYS ? 'trading_day_limit_exceeded' : null
  let totals: readonly [number, number] | null = null
  let means: readonly [number, number] | null = null
  let block: number | null = null
  if (!eligibility) {
    // The same blocks drawn from both sides at once keep the pairing by date.
    block = Math.ceil(Math.cbrt(days))
    const r = rng(SEED + hash(dates[0]))
    const t: number[] = []
    const m: number[] = []
    for (let k = 0; k < RESAMPLES; k++) {
      const pa: number[] = []
      const pb: number[] = []
      let i = Math.floor(r() * days)
      while (pa.length < days) {
        pa.push(left[i % days])
        pb.push(right[i % days])
        i = r() < 1 / block ? Math.floor(r() * days) : i + 1
      }
      t.push(compound(pa) - compound(pb))
      m.push((pa.reduce((s, x, j) => s + x - pb[j], 0) / days) * 252 * 100)
    }
    totals = quantiles(t)
    means = quantiles(m)
  }
  const years = new Map<number, { a: number[]; b: number[]; first: string; last: string }>()
  dates.forEach((d, i) => {
    const y = Number(d.slice(0, 4))
    const row = years.get(y) ?? { a: [], b: [], first: d, last: d }
    row.a.push(left[i])
    row.b.push(right[i])
    row.last = d
    years.set(y, row)
  })
  const calendarYears: DifferenceYear[] = [...years].map(([year, row]) => {
    const aReturn = compound(row.a)
    const bReturn = compound(row.b)
    return { year, aReturn, bReturn, differencePoints: aReturn - bReturn, days: row.a.length, firstDate: row.first, lastDate: row.last, unavailable: {} }
  })
  return {
    ...base,
    resamples: eligibility ? 0 : RESAMPLES,
    meanBlockLengthDays: block,
    totalPoints: estimate(total, totals, eligibility),
    annualizedMeanPoints: estimate(mean, means, eligibility),
    calendarYears,
  }
}

/**
 * ENG-373 as the backend serves it when a year's compounded return is too large for a float: that
 * side and the difference null with `nonfinite_estimate` (fixture state `data: partial`, on the first year).
 */
export function withNonfiniteYear(comparison: RunComparison): RunComparison {
  const d = comparison.difference
  if (!d || d.calendarYears.length === 0) return comparison
  const [first, ...rest] = d.calendarYears
  const reason = 'nonfinite_estimate'
  return { ...comparison, difference: { ...d, calendarYears: [{ ...first, aReturn: null, differencePoints: null, unavailable: { aReturn: reason, differencePoints: reason } }, ...rest] } }
}

/** The model inputs of finance-backend's two family tables (`app/model_lab_compiler.py` `FAMILY_TABLES`), all three families, after the two returns. */
const TABLE_1 = ['daily_return', 'log_return', 'ret_5d', 'ret_10d', 'ret_20d', 'dist_sma_200', 'slope_sma_200_20', 'rsi_14', 'rolling_vol_20', 'rolling_vol_60', 'atr_norm_14', 'bb_width_20_2', 'relative_volume_20', 'adv_20']
const TABLE_2 = TABLE_1.map((id) => ({ slope_sma_200_20: 'slope_sma_200_20_pct', adv_20: 'cs_rank_traded_value_20' })[id] ?? id)
/** The two returns and Momentum: the first eight of table 1. */
const MOMENTUM_ONLY = TABLE_1.slice(0, 8)

/**
 * Two runs with other model inputs, as finance-backend's `config_diff` names them (ENG-623): the
 * columns only one side has, in that run's order. `tables`: A ran before the change of inputs, B
 * after it. `families`: A chose Momentum alone, B every family.
 */
export function withChangedInputs(comparison: RunComparison, how: 'tables' | 'families'): RunComparison {
  if (comparison.configDiff === null) return comparison
  const [a, b] = how === 'tables' ? [TABLE_1, TABLE_2] : [MOMENTUM_ONLY, TABLE_1]
  const only = (own: readonly string[], other: readonly string[]) => own.filter((id) => !other.includes(id)).join(', ') || 'No other inputs'
  return { ...comparison, configDiff: [...comparison.configDiff, { key: 'inputs', label: 'Inputs', a: only(a, b), b: only(b, a) }] }
}

/**
 * The engines that calculated two runs, as finance-backend's `config_diff` names them (ENG-1567):
 * only the ones that differ, by name, each with the first 12 characters of its commit. A worker
 * records itself beside its three engines. `differ`: a release moved two engines, and the worker
 * with them. `not-recorded`: A recorded none, so B names every one.
 */
export function withChangedEngines(comparison: RunComparison, how: 'differ' | 'not-recorded'): RunComparison {
  if (comparison.configDiff === null) return comparison
  const [a, b] = how === 'differ'
    ? ['finance-backtest 8a703b6a4df0, finance-ml-lab 067f1a29f439, finance-research-orchestrator 9478cc07ab31', 'finance-backtest 1c2d9e07b5a4, finance-ml-lab 5407845c12de, finance-research-orchestrator 3e61f0a8d275']
    : [null, 'finance-backtest 1c2d9e07b5a4, finance-ml-lab 5407845c12de, finance-research-orchestrator 3e61f0a8d275, finance-strategy-lab 915253c602b5']
  return { ...comparison, configDiff: [...comparison.configDiff, { key: 'engines', label: 'Calculation engines', a, b }] }
}

/** Both sides completed; `internal` is whether the account's plan may see the difference. */
export function comparisonOf(a: FixtureSide, b: FixtureSide, internal: boolean): RunComparison {
  const va = factValues(a.variant)
  const vb = factValues(b.variant)
  const facts = (FACTS as readonly (keyof Values)[]).map((fact) => ({
    fact,
    state: !(recorded(fact, va[fact]) && recorded(fact, vb[fact])) ? 'unknown' : same(va[fact], vb[fact]) ? 'same' : 'differs',
    a: va[fact],
    b: vb[fact],
  })) as unknown as CompareFact[]
  const factsDiffer = facts.filter((f) => f.state === 'differs').map((f) => f.fact)
  const factsUnknown = facts.filter((f) => f.state === 'unknown').map((f) => f.fact)
  const unavailable: Record<string, string> = {}
  let difference: PairedDifference | null = null
  const na = netReturns(a)
  const nb = netReturns(b)
  if (factsDiffer.length) unavailable.difference = 'not_comparable'
  else if (factsUnknown.length) unavailable.difference = 'comparability_not_recorded'
  else if (!na || !nb) unavailable.difference = 'daily_returns_unavailable'
  else if (!internal) unavailable.difference = 'internal_plan_required'
  else difference = paired(na, nb)
  // ENG-1570: each side's test periods, the ones its own run serves; an older backend sends none.
  const sideOf = ({ results, variant }: FixtureSide): CompareSide => {
    const { testPeriods, unavailable } = variant
    const why = unavailable.testPeriods
    return { testId: results.id, thesisId: results.thesisId, variantId: variant.id, status: 'completed', ...(testPeriods === undefined ? {} : { testPeriods, unavailable: why ? { testPeriods: why } : {} }) }
  }
  return {
    version: 1,
    a: sideOf(a),
    b: sideOf(b),
    comparable: !factsDiffer.length && !factsUnknown.length,
    facts,
    factsDiffer,
    factsUnknown,
    configDiff: configDiff(a, b),
    difference,
    unavailable,
  }
}
