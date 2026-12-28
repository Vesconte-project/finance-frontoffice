import type { VariantDetail } from '../contract'
import type { DetailFixture } from './detail'
import { gauss, hash, rng, round } from './random'

/*
 * The fixture side of the six run context blocks on variant detail (FO-4), built the way
 * finance-backend builds them (`app/model_lab_regimes.py`, `_episodes.py`, `_seed_variance.py`,
 * `_benchmarks.py`, `_outcome.py`) and served raw in camelCase, so the page reads them through
 * the same parser (`run-context.ts`). Bundle v1 exports none of them: each is null with
 * `not_exported` (seed variance: `seed_variance_off`, the reason a run that never asked for it
 * gets; what came first: `oof_predictions_not_exported`, for it is read from the predictions).
 * Nothing here is market data: the episode list is the backend's own fixed list; the run's
 * coverage of it is computed from the fixture's dates.
 */

/** finance-backend `app/model_lab_episodes.json`, version `named_episodes.v1` (spans only). */
const EPISODES = [
  ['global_financial_crisis', 'Global financial crisis', '2007-10-09', '2009-03-09'],
  ['covid_crash', 'COVID-19 crash', '2020-02-19', '2020-03-23'],
  ['rate_shock_2022', 'Rate shock, 2022', '2022-01-03', '2022-10-12'],
  ['carry_unwind_2024', 'Yen carry unwind, 2024', '2024-07-16', '2024-08-05'],
  ['tariff_shock_2025', 'Tariff shock, 2025', '2025-02-19', '2025-04-08'],
] as const
const EPISODE_DEFINITION = 'Each span runs from an S&P 500 closing high to the closing low that followed it.'

/** The other benchmark ETFs the backend prices with a `rise` or `barrier` run (`app/model_lab_benchmarks.CHOICES`). */
const OTHER_BENCHMARKS = [['QQQ', 'big-tech'], ['VTI', 'total-market'], ['IWM', 'small-caps']] as const

type Raw = Record<string, unknown>

function compound(levels: readonly number[], dates: readonly string[], chosen: ReadonlySet<string>): number | null {
  let total = 1
  let previous = 1
  for (let i = 0; i < dates.length; i++) {
    if (chosen.has(dates[i])) total *= levels[i] / previous
    previous = levels[i]
  }
  return round((total - 1) * 100, 4)
}

function regimesOf(dates: readonly string[], net: readonly number[], bench: readonly number[] | null, seed: number): Raw {
  // A market flag in spells of a few weeks; the warm-up leaves the first days unlabelled.
  const r = rng(seed)
  let high = false
  const labels = dates.map((date, i) => {
    if (i < 5) return { date, regime: null }
    if (r() < 0.06) high = !high
    return { date, regime: high ? 'high' : 'low' }
  })
  const spells: { regime: string; firstDate: string; lastDate: string; days: number }[] = []
  for (const l of labels) {
    const regime = l.regime ?? 'missing'
    const last = spells[spells.length - 1]
    if (last && last.regime === regime) {
      last.lastDate = l.date
      last.days += 1
    } else spells.push({ regime, firstDate: l.date, lastDate: l.date, days: 1 })
  }
  const regimes = (['high', 'low', 'missing'] as const).map((regime) => {
    const chosen = new Set(labels.filter((l) => (l.regime ?? 'missing') === regime).map((l) => l.date))
    const rows = chosen.size * 8
    return {
      regime,
      days: chosen.size,
      spells: spells.filter((s) => s.regime === regime).length,
      rows,
      suppressedRows: regime === 'high' ? Math.round(rows * 0.2) : 0,
      reducedRows: 0,
      seriesDays: chosen.size,
      netReturn: chosen.size ? compound(net, dates, chosen) : null,
      benchmarkReturn: chosen.size && bench ? compound(bench, dates, chosen) : null,
    }
  })
  return { version: 1, column: 'vix_regime_high', threshold: 0.5, featureLagSessions: 1, labels, regimes, spells }
}

function episodesOf(dates: readonly string[]): Raw {
  const first = dates[0]
  const last = dates[dates.length - 1]
  // None of the fixed spans falls inside a fixture run (they cover the last year), so none has numbers.
  const episodes = EPISODES.map(([id, name, start, end]) => ({
    id, name, start, end, description: EPISODE_DEFINITION,
    coverage: end < first || start > last ? 'not_covered' : start < first || end > last ? 'partly_covered' : 'covered',
    firstDate: null, lastDate: null, sessions: null, strategyReturn: null, benchmarkReturn: null, excessPoints: null, averageGrossExposure: null,
  }))
  return { version: 'named_episodes.v1', contentSha256: hash('named_episodes.v1').toString(16).padStart(64, '0'), definition: EPISODE_DEFINITION, firstDate: first, lastDate: last, covered: episodes.filter((e) => e.coverage === 'covered').length, episodes }
}

function seedsOf(seed: number, netReturn: number | null): Raw {
  const r = rng(seed + 7)
  const runs = [1701, 1702, 1703, 1704].map((s, i) => {
    const auc = round(0.55 + gauss(r) * 0.012, 4)
    const skipped = i === 3
    return {
      seed: s,
      runSeed: i === 0,
      status: skipped ? 'skipped' : 'ok',
      reason: skipped ? 'time_budget' : null,
      foldCount: skipped ? 0 : 5,
      metrics: skipped ? [] : [{ metricName: 'roc_auc', value: auc }],
      netReturn: skipped || netReturn === null ? null : round(netReturn + gauss(r) * 1.5, 4),
      excessReturn: null,
    }
  })
  const done = runs.filter((x) => x.status === 'ok')
  const aucs = done.map((x) => x.metrics[0].value as number).sort((a, b) => a - b)
  return {
    seedParameter: 'random_state',
    runSeed: 1701,
    n: runs.length,
    completed: done.length,
    seeds: runs,
    summary: [{ metricName: 'roc_auc', n: aucs.length, runValue: runs[0].metrics[0].value, min: aucs[0], median: aucs[Math.floor(aucs.length / 2)], max: aucs[aucs.length - 1] }],
  }
}

function benchmarksOf(net: readonly number[], bench: readonly number[], declared: string, seed: number): Raw {
  const r = rng(seed + 11)
  const netTotal = (net[net.length - 1] - 1) * 100
  const line = (symbol: string, choice: string | null, equity: readonly number[], isDeclared: boolean) => {
    const total = (equity[equity.length - 1] - 1) * 100
    return { symbol, choice, declared: isDeclared, equity, totalReturn: round(total, 4), excessPoints: round(netTotal - total, 4), daysMissing: 0 }
  }
  const others = OTHER_BENCHMARKS.filter(([s]) => s !== declared).map(([symbol, choice]) => {
    let level = 1
    const drift = gauss(r) * 0.0003
    const equity = bench.map((x, i) => (level = i ? level * (x / bench[i - 1]) * (1 + drift + gauss(r) * 0.003) : x))
    return line(symbol, choice, equity.map((x) => round(x, 6)), false)
  })
  const choice = declared === 'SPY' ? 'market' : (OTHER_BENCHMARKS.find(([s]) => s === declared)?.[1] ?? null)
  return { version: 1, declared, basis: 'price', countedAsTrials: false, series: [line(declared, choice, bench, true), ...others] }
}

/** The most parts the backend cuts the days given in (`app/model_lab_outcome.MOST_BINS`). */
const MOST_BINS = 10

/** Made-up closes from each test day on, until the gain, the loss or the last of the days given; the last few rows still wait. */
function outcomesOf(rows: number, seed: number, setting: (id: string, otherwise: number) => number): { winsLosses: Raw; timeToOutcome: Raw } {
  const r = rng(seed + 13)
  const horizon = setting('horizon', 10), gain = setting('gain', 5), loss = setting('loss', 3)
  const waiting = Math.min(rows - 1, horizon * 3)
  const taken: Record<'gainFirst' | 'lossFirst' | 'neither', number[]> = { gainFirst: [], lossFirst: [], neither: [] }
  for (let i = 0; i < rows - waiting; i++) {
    let level = 0, day = 0
    while (day < horizon && level < gain && level > -loss) { level += 0.06 + gauss(r) * 1.5; day += 1 }
    taken[level >= gain ? 'gainFirst' : level <= -loss ? 'lossFirst' : 'neither'].push(day)
  }
  const each = <T,>(of: (days: readonly number[]) => T) => ({ gainFirst: of(taken.gainFirst), lossFirst: of(taken.lossFirst), neither: of(taken.neither) })
  const median = (days: readonly number[]) => {
    const sorted = [...days].sort((a, b) => a - b), half = Math.floor(sorted.length / 2)
    return sorted.length === 0 ? null : sorted.length % 2 ? sorted[half] : (sorted[half - 1] + sorted[half]) / 2
  }
  const width = Math.ceil(horizon / MOST_BINS)
  const bins = Array.from({ length: Math.ceil(horizon / width) }, (_, i) => [i * width + 1, Math.min((i + 1) * width, horizon)] as const)
  return {
    winsLosses: { version: 1, rows, rowsWithOutcome: rows - waiting, rowsWithoutOutcome: waiting, ...each((days) => ({ rows: days.length, share: days.length / (rows - waiting) })) },
    timeToOutcome: {
      version: 1, horizonSessions: horizon, calendars: ['XNAS'], ...each((days) => ({ rows: days.length, medianSessions: median(days) })),
      bins: bins.map(([from, to]) => ({ fromSessions: from, toSessions: to, ...each((days) => days.filter((day) => day >= from && day <= to).length) })),
    },
  }
}

/** The two blocks of a "Gain before loss" run, raw; a run of another job has neither, with why. */
function outcomeBlocks(detail: VariantDetail, job: string | null, seed: number): { blocks: Raw; unavailable: Record<string, string> } {
  const rows = detail.trainingRows?.testRows ?? 0
  const why = job !== 'barrier' ? 'not_this_job' : rows < 2 ? 'oof_predictions_not_exported' : null
  if (why) return { blocks: { winsLosses: null, timeToOutcome: null }, unavailable: { winsLosses: why, timeToOutcome: why } }
  return { blocks: outcomesOf(rows, seed, (id, otherwise) => (typeof detail.values?.[id] === 'number' ? (detail.values[id] as number) : otherwise)), unavailable: {} }
}

/**
 * The six blocks for one variant detail, raw. `job` decides the benchmarks block: a `beat`
 * run's benchmark is part of its question (`benchmark_is_hypothesis`); no benchmark line is cash.
 */
export function runContextOf(detail: VariantDetail, opts: { bundle: DetailFixture; job: string | null; netReturn: number | null }): { blocks: Raw; unavailable: Record<string, string> } {
  const dates = detail.dates
  const net = detail.series?.netEquity ?? null
  const bench = detail.series?.benchmarkEquity ?? null
  const unavailable: Record<string, string> = {}
  if (!dates || !net) {
    const why = detail.unavailable['series.netEquity'] ?? 'daily_series_not_exported'
    for (const key of ['regimes', 'namedEpisodes', 'seedVariance', 'benchmarks', 'winsLosses', 'timeToOutcome']) unavailable[key] = why
    return { blocks: { regimes: null, namedEpisodes: null, seedVariance: null, benchmarks: null, winsLosses: null, timeToOutcome: null }, unavailable }
  }
  const seed = hash(`${detail.id}:${detail.variantId}`)
  // Named episodes are sliced from the served series by the backend itself: every bundle has them.
  const outcomes = outcomeBlocks(detail, opts.job, seed)
  const blocks: Raw = { namedEpisodes: episodesOf(dates), ...outcomes.blocks }
  Object.assign(unavailable, outcomes.unavailable)
  if (opts.bundle === 'v1') {
    Object.assign(blocks, { regimes: null, seedVariance: null, benchmarks: null })
    Object.assign(unavailable, { regimes: 'not_exported', seedVariance: 'seed_variance_off', benchmarks: 'not_in_run' })
  } else {
    blocks.regimes = regimesOf(dates, net, bench, seed)
    if (opts.bundle === 'audit') blocks.seedVariance = seedsOf(seed, opts.netReturn)
    else {
      blocks.seedVariance = null
      unavailable.seedVariance = 'seed_variance_off'
    }
    blocks.benchmarks = null
    if (opts.job === 'beat') unavailable.benchmarks = 'benchmark_is_hypothesis'
    else if (!bench || !detail.benchmarkSymbol) unavailable.benchmarks = 'benchmark_is_cash'
    else blocks.benchmarks = benchmarksOf(net, bench, detail.benchmarkSymbol, seed)
  }
  return { blocks, unavailable }
}
