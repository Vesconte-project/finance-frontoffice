import type { ChanceLine, ChanceScope, IntervalEstimate, PerformanceIntervals, TestEnvelope, TestResults, Variant } from '../contract'
import { rng } from './random'

/*
 * Intervals and the chance line v1 as finance-backend #148 serves them
 * (`app/model_lab_statistics.py`), camelized. Computed from the fixture run's own
 * daily series the way the backend computes them from the stored run: a stationary
 * block bootstrap of 512 resamples with mean block ⌈n^(1/3)⌉, the 5th and 95th
 * percentiles, and Bailey and López de Prado's expected best of N independent Sharpes.
 * The numbers are synthetic; only the fields and the rules are the platform's.
 */

const RESAMPLES = 512
const SEED = 259
const MIN_DAYS = 30
const MAX_DAYS = 4096
const ANNUALIZE = Math.sqrt(252)
const EULER_GAMMA = 0.5772156649015329

/** Acklam's inverse of the standard normal distribution (relative error below 1.2e-9). */
function invNorm(p: number): number {
  const a = [-39.69683028665376, 220.9460984245205, -275.9285104469687, 138.357751867269, -30.66479806614716, 2.506628277459239]
  const b = [-54.47609879822406, 161.5858368580409, -155.6989798598866, 66.80131188771972, -13.28068155288572]
  const c = [-0.007784894002430293, -0.3223964580411365, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783]
  const d = [0.007784695709041462, 0.3224671290700398, 2.445134137142996, 3.754408661907416]
  const low = 0.02425
  if (p < low) {
    const q = Math.sqrt(-2 * Math.log(p))
    return (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1)
  }
  if (p > 1 - low) return -invNorm(1 - p)
  const q = p - 0.5
  const r = q * q
  return (((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1)
}

/** The standard normal distribution function (Zelen and Severo, 7.1.26; error below 7.5e-8). */
function norm(x: number): number {
  const t = 1 / (1 + 0.2316419 * Math.abs(x))
  const y = 0.3989422804014327 * Math.exp(-x * x / 2) * t * (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))))
  return x >= 0 ? 1 - y : y
}

const returnsOf = (series: readonly number[]) => series.slice(1).map((value, i) => value / series[i] - 1)
const compound = (daily: readonly number[]) => 100 * (daily.reduce((acc, r) => acc * (1 + r), 1) - 1)

function sharpeOf(daily: readonly number[]): number | null {
  const mean = daily.reduce((s, r) => s + r, 0) / daily.length
  const sd = Math.sqrt(daily.reduce((s, r) => s + (r - mean) ** 2, 0) / daily.length)
  return sd > 0 ? (mean / sd) * ANNUALIZE : null
}

function percentile(sorted: readonly number[], q: number): number {
  const at = (sorted.length - 1) * q
  const lo = Math.floor(at)
  return sorted[lo] + (sorted[Math.min(lo + 1, sorted.length - 1)] - sorted[lo]) * (at - lo)
}

const round = (x: number, digits: number) => Number(x.toFixed(digits))

/**
 * The fixture's headline figures are drawn apart from its daily path, so the resampled
 * spread is centred on the headline `point` (shifted by the path's own `centre`). The
 * platform computes both from one series and needs no shift.
 */
function interval(point: number | null, why: string | undefined, samples: readonly number[], centre: number | null, reason: string, digits: number): IntervalEstimate {
  if (point === null) return { point: null, interval90: null, pointUnavailable: why ?? reason, intervalUnavailable: why ?? reason }
  if (samples.length !== RESAMPLES || centre === null) return { point, interval90: null, pointUnavailable: null, intervalUnavailable: reason }
  const sorted = [...samples].sort((x, y) => x - y)
  const shift = point - centre
  const lower = Math.min(point, round(percentile(sorted, 0.05) + shift, digits))
  const upper = Math.max(point, round(percentile(sorted, 0.95) + shift, digits))
  return { point, interval90: [lower, upper], pointUnavailable: null, intervalUnavailable: null }
}

/** What the resamples give: the net return, the excess over the benchmark and the Sharpe of each. */
type Samples = readonly [net: readonly number[], excess: readonly number[], sharpe: readonly number[]]
const NO_SAMPLES: Samples = [[], [], []]

/**
 * The resamples of each daily line with its benchmark, drawn once: the seed is fixed and a run's lines do not change, and a set of
 * variants drew them again at every page, for longer than all the rest of the page took.
 */
const DRAWN = new WeakMap<readonly number[], Map<readonly number[] | null, Samples>>()

function resampled(net: readonly number[], bench: readonly number[] | null, line: readonly number[], benchLine: readonly number[] | null | undefined, block: number): Samples {
  const ofLine = DRAWN.get(line) ?? new Map<readonly number[] | null, Samples>()
  DRAWN.set(line, ofLine)
  const beside = bench && benchLine ? benchLine : null
  const drawn = ofLine.get(beside)
  if (drawn) return drawn
  const samples: [number[], number[], number[]] = [[], [], []]
  const r = rng(SEED)
  const n = net.length
  for (let k = 0; k < RESAMPLES; k++) {
    const a: number[] = []
    const b: number[] = []
    let at = Math.floor(r() * n)
    for (let i = 0; i < n; i++) {
      // A new block starts with probability 1/block; blocks wrap around the end.
      if (i > 0 && r() < 1 / block) at = Math.floor(r() * n)
      else if (i > 0) at = (at + 1) % n
      a.push(net[at])
      if (bench) b.push(bench[at])
    }
    samples[0].push(compound(a))
    if (bench) samples[1].push(compound(a) - compound(b))
    const s = sharpeOf(a)
    if (s !== null) samples[2].push(s)
  }
  ofLine.set(beside, samples)
  return samples
}

/** One variant's intervals; `horizon` is the label horizon in days, when the run recorded it. */
export function intervalsOf(results: TestResults, v: Variant, horizon: number | null): PerformanceIntervals {
  const net = v.series ? returnsOf(v.series) : null
  const benchLine = v.benchmarkSeries ?? results.benchmarkSeries
  const bench = benchLine && net && benchLine.length - 1 === net.length ? returnsOf(benchLine) : null
  const days = net ? net.length : null
  const effectiveN = {
    tradingDays: days,
    labelHorizonDays: horizon,
    independentHorizonWindows: days !== null && horizon ? Math.floor(days / horizon) : null,
    unavailable: {
      ...(days === null ? { tradingDays: 'trading_days_not_recorded', independentHorizonWindows: 'days_or_horizon_not_recorded' } : {}),
      ...(horizon ? {} : { labelHorizonDays: 'label_horizon_not_recorded', independentHorizonWindows: 'days_or_horizon_not_recorded' }),
    },
  }
  const eligibility = !net ? (v.unavailable.series ?? 'daily_series_not_exported') : net.length < MIN_DAYS ? 'too_few_trading_days' : net.length > MAX_DAYS ? 'trading_day_limit_exceeded' : null
  const block = net ? Math.ceil(Math.cbrt(net.length)) : null
  const samples = net && !eligibility && block ? resampled(net, bench, v.series!, benchLine, block) : NO_SAMPLES
  const netCentre = net ? compound(net) : null
  const excessCentre = net && bench ? compound(net) - compound(bench) : null
  const sharpeCentre = net ? sharpeOf(net) : null
  const reason = eligibility ?? 'undefined_bootstrap_resamples'
  return {
    version: 1,
    method: 'stationary_block_bootstrap',
    seed: SEED,
    resamples: eligibility ? 0 : RESAMPLES,
    meanBlockLengthDays: eligibility ? null : block,
    meanBlockLengthRule: 'ceil_cube_root_trading_days',
    effectiveN,
    netReturn: interval(v.netReturn, v.unavailable.netReturn, samples[0], netCentre, reason, 2),
    excessPoints: interval(v.excessPoints, v.unavailable.excessPoints, samples[1], excessCentre, bench ? reason : (v.unavailable.benchmarkSeries ?? 'benchmark_series_unavailable'), 2),
    sharpe: interval(v.sharpe, v.unavailable.sharpe, samples[2], sharpeCentre, reason, 3),
  }
}

/** Equation 1 of Bailey and López de Prado (2014): the expected best of N independent Sharpes under a zero mean. */
export function expectedBestSharpe(trials: number, variance: number): number {
  if (trials === 1) return 0
  return -Math.sqrt(variance) * ((1 - EULER_GAMMA) * invNorm(1 / trials) + EULER_GAMMA * invNorm(1 / (trials * Math.E)))
}

/** Equation 2, on daily Sharpe and raw kurtosis, as the backend computes it for a single variant. */
function deflated(daily: readonly number[], sharpe: number, hurdle: number): number | null {
  const n = daily.length
  const mean = daily.reduce((s, r) => s + r, 0) / n
  const sd = Math.sqrt(daily.reduce((s, r) => s + (r - mean) ** 2, 0) / n)
  const z = daily.map((r) => (r - mean) / sd)
  const skew = z.reduce((s, x) => s + x ** 3, 0) / n
  const kurt = z.reduce((s, x) => s + x ** 4, 0) / n
  const d = sharpe / ANNUALIZE
  const variance = 1 - skew * d + ((kurt - 1) * d ** 2) / 4
  if (!(variance > 0)) return null
  return norm(((d - hurdle / ANNUALIZE) * Math.sqrt(n - 1)) / Math.sqrt(variance))
}

/**
 * The chance line for a run. The trial variance is the spread of this run's own
 * variant Sharpes stretched by the ledger, the way the platform reads earlier completed
 * trials of the same thesis; a single variant has no spread of its own, so a fixed
 * synthetic one stands for its thesis's history.
 */
export function chanceLineOf(results: TestResults, envelope: TestEnvelope): ChanceLine {
  const sharpes = (results.variants.map((v) => v.intervals?.sharpe.point ?? v.sharpe).filter((s) => s !== null) as number[])
  const mean = sharpes.reduce((s, x) => s + x, 0) / (sharpes.length || 1)
  const spread = sharpes.length > 1 ? sharpes.reduce((s, x) => s + (x - mean) ** 2, 0) / (sharpes.length - 1) : 0.09
  const only = envelope.operator === 'single' ? results.variants[0] : null
  const scope = (completed: number | null): ChanceScope => {
    const observations = completed ?? 0
    let expected: number | null = null
    let reason: string | null = null
    if (!completed) reason = 'completed_trial_count_unknown'
    else if (completed === 1) {
      expected = 0
      reason = 'one_trial_null'
    } else expected = round(expectedBestSharpe(completed, spread), 3)
    let probability: number | null = null
    let why: string | null = null
    if (!only) why = 'no_kept_variant'
    else if (expected === null) why = reason
    else if (!only.series) why = 'daily_returns_unavailable'
    else {
      // The served Sharpe point, with the moments of the daily path.
      const daily = returnsOf(only.series)
      const sharpe = only.intervals?.sharpe.point ?? null
      probability = sharpe === null || sharpeOf(daily) === null ? null : deflated(daily, sharpe, expected)
      if (probability === null) why = sharpe === null ? (only.intervals?.sharpe.pointUnavailable ?? 'undefined_no_volatility') : 'deflated_sharpe_variance_undefined'
      else probability = round(probability, 4)
    }
    return {
      completedTrials: completed,
      trialSharpeObservations: observations,
      trialSharpeVariance: completed && completed > 1 ? round(spread, 4) : null,
      expectedBestSharpe: expected,
      reason,
      deflatedSharpeProbability: probability,
      probabilityUnavailable: why,
    }
  }
  return {
    version: 1,
    assumption: 'assuming independent trials',
    nullSharpe: 0,
    thesis: scope(envelope.ledger.thesis?.completed ?? null),
    family: scope(envelope.ledger.family?.completed ?? null),
  }
}
