import type { TestResults, TestSummary, ThesisEvidence, ThesisSummary, WatchSettings } from '../contract'
import { describeThesis, type ThesisSentence } from '../thesis-sentence'
import { BENCH, BENCH_STATS, DATES, N, daysAgoIso, downsample, shaped, stats } from './world'
import { fixtureId, gauss, hash, hex, rng, round } from './random'
import { datasetShaFor } from './envelope'

export type ThesisSpec = Readonly<{
  key: string
  sentence: ThesisSentence
  statement: string
  assets: readonly string[]
  status: ThesisSummary['status']
  seed: number
  /** Points ahead of the benchmark over the year. */
  ex: number
  checks: readonly ['ok' | 'warn' | 'bad', 'ok' | 'warn' | 'bad', 'ok' | 'warn' | 'bad', 'ok' | 'warn' | 'bad', 'ok' | 'warn' | 'bad']
  robust: number
  turnover: number
  fading: boolean
  testedDaysAgo: number
  /** List-level gaps for the `many` account: a field the summary does not carry (home unit). */
  missing?: Readonly<{ returns?: boolean; sparkline?: boolean; tested?: boolean }>
  /** The summary's benchmark figure, in percent, when the test ran on another period (home unit: two figures on one list). */
  benchmarkFigure?: number
}>


export const THESIS_SPECS: readonly ThesisSpec[] = [
  {
    key: 'winners',
    sentence: { who: 'momentum', universe: 'picks', does: 'outperform', benchmark: 'market', condition: 'any', horizons: [10], gains: [5], losses: [3] },
    statement: 'Recent strong performers among my quality stocks keep outperforming over two weeks',
    assets: ['AAPL', 'MSFT', 'NVDA', 'COST', 'V', 'LLY'],
    status: 'tested',
    seed: 21,
    ex: 3.4,
    checks: ['ok', 'warn', 'warn', 'warn', 'warn'],
    robust: 13,
    turnover: 24,
    fading: false,
    testedDaysAgo: 2,
  },
  {
    key: 'quiet',
    sentence: { who: 'lowvol', universe: 'picks', does: 'fall-less', benchmark: 'market', condition: 'any', horizons: [20], gains: [5], losses: [3] },
    statement: 'Quiet, low-volatility stocks hold up better when the market falls, over a month',
    assets: ['KO', 'PG', 'JNJ', 'PEP'],
    status: 'tested',
    seed: 33,
    ex: 5.1,
    checks: ['ok', 'ok', 'ok', 'warn', 'ok'],
    robust: 17,
    turnover: 11,
    fading: true,
    testedDaysAgo: 1,
  },
  {
    key: 'cheap',
    sentence: { who: 'value', universe: 'picks', does: 'rise', benchmark: 'market', condition: 'pullback', horizons: [5], gains: [5], losses: [3] },
    statement: 'Cheap, profitable companies recover after a dip within a week',
    assets: ['INTC', 'PFE', 'VZ'],
    status: 'tested',
    seed: 58,
    ex: -2.3,
    checks: ['bad', 'bad', 'warn', 'warn', 'bad'],
    robust: 6,
    turnover: 38,
    fading: false,
    testedDaysAgo: 21,
  },
]

/* ---------- the `many` account: list-level data, home unit (2026-12-01) ---------- */

const many = (
  key: string,
  statement: string,
  assets: readonly string[],
  sentence: ThesisSentence,
  rest: Omit<ThesisSpec, 'key' | 'statement' | 'assets' | 'sentence' | 'robust' | 'turnover' | 'fading'> & Partial<Pick<ThesisSpec, 'fading'>>,
): ThesisSpec => ({ key, statement, assets, sentence, robust: 9, turnover: 18, fading: false, ...rest })

const S = { universe: 'picks', benchmark: 'market', condition: 'any', gains: [5], losses: [3] } as const

/**
 * Nine more theses for the `many` account, on top of the winners and cheap theses: eleven in
 * all, with a long statement, a long stock list, four drafts never run and two tested theses
 * whose summary lacks its returns or its path. The two `fall-less` theses are drafts: the
 * backend derives no job for `fall-less` and its preflight blocks such a run, so none can have
 * run results (finance-backend `job_of`). Synthetic; no market data.
 */
export const MANY_THESIS_SPECS: readonly ThesisSpec[] = [
  many('m-quality', 'High-quality companies with strong balance sheets outperform the market over a month', ['MSFT', 'JNJ', 'PG', 'KO', 'PEP', 'COST', 'V', 'MA', 'ADP', 'ITW', 'MMM', 'HD'], { ...S, who: 'quality', does: 'outperform', horizons: [20] }, { status: 'tested', seed: 71, ex: 2.1, checks: ['ok', 'ok', 'warn', 'ok', 'warn'], testedDaysAgo: 4 }),
  many('m-growth', 'Fast growers rise over two weeks', ['NVDA', 'AMD', 'AVGO', 'NOW'], { ...S, who: 'growth', does: 'rise', horizons: [10] }, { status: 'tested', seed: 82, ex: 6.4, checks: ['ok', 'ok', 'ok', 'ok', 'ok'], testedDaysAgo: 9 }),
  many('m-liquid', 'Heavily traded stocks fall less than the market when volatility is high, over a week, after costs and slippage on every position change', ['SPY', 'AAPL', 'TSLA', 'AMZN', 'META'], { ...S, who: 'liquid', does: 'fall-less', condition: 'volatile', horizons: [5] }, { status: 'draft', seed: 93, ex: 0, checks: ['bad', 'bad', 'bad', 'bad', 'bad'], testedDaysAgo: 0 }),
  many('m-earnings', 'Companies just after earnings keep drifting the way the report pushed them', ['AAPL', 'MSFT', 'GOOGL'], { ...S, who: 'earnings', does: 'outperform', horizons: [10] }, { benchmarkFigure: 6.1, status: 'tested', seed: 104, ex: 0.6, checks: ['warn', 'warn', 'bad', 'warn', 'warn'], testedDaysAgo: 48 }),
  many('m-calm', 'Quiet stocks rise in calm markets over a month', ['KO', 'PG', 'CL'], { ...S, who: 'lowvol', does: 'rise', condition: 'calm', horizons: [20] }, { status: 'draft', seed: 115, ex: 0, checks: ['bad', 'bad', 'bad', 'bad', 'bad'], testedDaysAgo: 0 }),
  many('m-pullback', 'Recent winners recover after a pullback within a week', ['NVDA', 'META'], { ...S, who: 'momentum', does: 'rise', condition: 'pullback', horizons: [5] }, { status: 'draft', seed: 126, ex: 0, checks: ['bad', 'bad', 'bad', 'bad', 'bad'], testedDaysAgo: 0 }),
  many('m-value-eu', 'Cheap, profitable companies outperform big tech over a month', ['SAP', 'ASML', 'NOVO'], { ...S, who: 'value', does: 'outperform', benchmark: 'big-tech', horizons: [20] }, { status: 'tested', seed: 137, ex: -4.2, checks: ['bad', 'warn', 'bad', 'bad', 'warn'], testedDaysAgo: 16, missing: { returns: true } }),
  many('m-falling', 'Quiet stocks fall less than the market when it is falling, over two weeks', ['KO', 'PG', 'JNJ', 'PEP', 'WMT'], { ...S, who: 'lowvol', does: 'fall-less', condition: 'falling', horizons: [10] }, { status: 'draft', seed: 148, ex: 0, checks: ['bad', 'bad', 'bad', 'bad', 'bad'], testedDaysAgo: 0 }),
  many('m-winners-big', 'Recent winners outperform the rest of my list over two weeks', ['AAPL', 'MSFT', 'NVDA', 'GOOGL', 'AMZN', 'META', 'TSLA', 'AVGO'], { ...S, who: 'momentum', does: 'outperform', benchmark: 'peers', horizons: [10] }, { status: 'tested', seed: 159, ex: 1.2, checks: ['ok', 'warn', 'warn', 'bad', 'ok'], testedDaysAgo: 62, missing: { tested: true } }),
]

/**
 * The `board` account (round-3 Home and HomePhone): the winners and cheap theses plus five more,
 * so the home shows the board's states: three jobs and "Job not recorded", tested rows with
 * several runs, and drafts that were never run ("Not run", "Draft"). Its tested theses have
 * single runs in the fixture world (`createWorld`). The `fall-less` thesis is a draft for the
 * backend's reason above. Synthetic; no market data.
 */
export const BOARD_THESIS_SPECS: readonly ThesisSpec[] = [
  many('b-quality', 'High-quality companies outperform the market over a month', ['MSFT', 'JNJ', 'PG', 'COST', 'V', 'MA', 'HD', 'ADP'], { ...S, who: 'quality', does: 'outperform', horizons: [20] }, { status: 'tested', seed: 171, ex: 2.1, checks: ['ok', 'ok', 'warn', 'ok', 'warn'], testedDaysAgo: 3 }),
  many('b-vote', 'Heavily traded stocks on my list outperform the market over a week', ['AAPL', 'TSLA', 'AMZN', 'META', 'NVDA'], { ...S, who: 'liquid', does: 'outperform', horizons: [5] }, { status: 'draft', seed: 182, ex: 0, checks: ['bad', 'bad', 'bad', 'bad', 'bad'], testedDaysAgo: 0 }),
  many('b-growth', 'Fast growers go up over two weeks', ['NVDA', 'AMD', 'AVGO', 'NOW'], { ...S, who: 'growth', does: 'rise', horizons: [10] }, { status: 'tested', seed: 193, ex: 6.4, checks: ['ok', 'ok', 'ok', 'ok', 'ok'], testedDaysAgo: 5 }),
  many('b-barrier', 'Recent winners reach a 5% gain before a 3% loss within two weeks', ['NVDA', 'META', 'AVGO'], { ...S, who: 'momentum', does: 'barrier', horizons: [10] }, { status: 'draft', seed: 204, ex: 0, checks: ['bad', 'bad', 'bad', 'bad', 'bad'], testedDaysAgo: 0 }),
  many('b-falling', 'Quiet stocks fall less than the market when it is falling, over two weeks', ['KO', 'PG', 'JNJ', 'PEP', 'WMT'], { ...S, who: 'lowvol', does: 'fall-less', condition: 'falling', horizons: [10] }, { status: 'draft', seed: 215, ex: 0, checks: ['bad', 'bad', 'bad', 'bad', 'bad'], testedDaysAgo: 0 }),
]

/**
 * The Models board's two jobs, for the `lineup=board` fixture state (models unit): a
 * beat-a-benchmark thesis and a gain-before-loss thesis, each kept from its own single run, so
 * the board's "points ahead" and "return after costs" results draw from the model's own run.
 * Not in the default world's lists: other pages keep their fixtures. Synthetic; no market data.
 */
export const MODELS_BOARD_SPECS: readonly ThesisSpec[] = [
  many('board-beat', 'Recent winners beat SPY', ['AAPL', 'MSFT', 'NVDA', 'JPM', 'XOM', 'KO', 'COST', 'LLY'], { ...S, who: 'momentum', does: 'outperform', horizons: [10] }, { status: 'tested', seed: 171, ex: 11.7, checks: ['ok', 'ok', 'warn', 'ok', 'ok'], testedDaysAgo: 1 }),
  many('board-barrier', 'Volume spikes precede moves', ['NVDA'], { ...S, who: 'liquid', does: 'barrier', gains: [4], losses: [4], horizons: [10] }, { status: 'tested', seed: 183, ex: 4.2, checks: ['ok', 'warn', 'ok', 'ok', 'warn'], testedDaysAgo: 4 }),
]

export function specId(key: string): string {
  return fixtureId(`thesis:${key}`)
}

export function testId(key: string): string {
  return fixtureId(`test:${key}`)
}

const isoDaysAgo = (days: number): string => daysAgoIso(days)

type Built = Readonly<{
  strategy: readonly number[]
  baseline: readonly number[]
  periods: readonly number[]
  holding: number
  history: readonly number[]
  baselineGap: number
}>

function build(spec: ThesisSpec): Built {
  const r = rng(spec.seed)
  const strategy = shaped(spec.seed, spec.ex, 1.6)
  const edge = spec.ex / 2
  const gap = { ok: 1.6, warn: 0.2, bad: -1.1 }[spec.checks[4]] + (rng(spec.seed + 3)() - 0.5) * 0.8
  const baselineGap = round(gap, 1)
  const baseline = shaped(spec.seed + 11, spec.ex - baselineGap, 1.4)
  const periods = Array.from({ length: 8 }, () => round(edge + gauss(r) * 2.2, 1))
  const holding = spec.checks.filter((c) => c === 'ok').length
  const history: number[] = []
  for (let j = 0; j < 6; j++) {
    const drift = j < 5 ? Math.round((r() - 0.5) * 2.2 + (spec.fading ? (5 - j) * 0.3 : 0)) : 0
    history.push(Math.max(0, Math.min(5, holding + drift)))
  }
  history[5] = holding
  return { strategy, baseline, periods, holding, history, baselineGap }
}

/**
 * A thesis line in the platform's units (finance-backend `_summary`): returns in PERCENT
 * (the engine's fraction × 100, never rounded), the path as equity rebased to 1, and every
 * null number with its reason, as `summary_unavailable` and `summary_performance` serve it.
 */
export function summaryOf(spec: ThesisSpec, sharedAt: string | null): ThesisSummary {
  const b = build(spec)
  const st = stats(b.strategy)
  // A draft was never tested: no date, no returns, no path, no check holding.
  const draft = spec.status === 'draft'
  const gap = spec.missing ?? {}
  const noReturns = draft ? 'no_completed_test' : gap.returns ? 'not_read_in_list' : null
  const noPath = draft ? 'no_completed_test' : gap.sparkline ? 'daily_series_not_exported' : null
  return {
    id: specId(spec.key),
    statement: spec.statement,
    sentence: spec.sentence,
    assets: spec.assets,
    status: spec.status,
    // The platform has no check engine yet: 0 and 0 with `unavailable.checks`, never a score.
    checksHolding: 0,
    checksTotal: 0,
    unavailable: {
      checks: 'not_built',
      ...(noReturns ? { returnAfterCosts: noReturns, benchmarkReturn: noReturns } : {}),
      ...(noPath ? { sparkline: noPath } : {}),
    },
    testedAt: draft || gap.tested ? null : isoDaysAgo(spec.testedDaysAgo),
    returnAfterCosts: noReturns ? null : st.ret * 100,
    benchmarkReturn: noReturns ? null : spec.benchmarkFigure ?? BENCH_STATS.ret * 100,
    sparkline: noPath ? null : { thesis: downsample(b.strategy), benchmark: downsample(BENCH) },
    sharedAt,
  }
}

export const DEFAULT_WATCH: WatchSettings = { retest: 'monthly', alertOnWeaker: true, alertOnBetter: false, email: true, inApp: true }

/**
 * A thesis's evidence the way the platform builds it (finance-backend PR #129): the
 * owner's latest completed test, never a variant picked from a set. `latest` is that
 * test's summary and `results` its stored results, when the fixture world has them.
 */
export function evidenceOf(
  spec: ThesisSpec,
  latest: TestSummary | undefined,
  results: TestResults | undefined,
  opts: Readonly<{ stale: number | null; partial: boolean }>,
): ThesisEvidence {
  const base = {
    thesisId: specId(spec.key),
    staleDays: null,
    checks: [],
    change: null,
    limits: [],
    ordering: null,
    history: [],
    watch: null,
    fading: null,
  } as const
  const notBuilt = { checks: 'not_built', change: 'not_built', limits: 'not_built', history: 'not_built', watch: 'not_built', fading: 'not_built', ordering: 'not_built' }
  if (!latest) {
    return { ...base, status: 'untested', testId: null, variantId: null, asOf: null, snapshot: null, coverage: null, performance: null, contributions: [], unavailable: { ...notBuilt, performance: 'untested' } }
  }
  if (latest.status === 'expired' || results?.status === 'expired') {
    return { ...base, status: 'expired', testId: latest.id, variantId: null, asOf: latest.at, snapshot: null, coverage: null, performance: null, contributions: [], unavailable: { ...notBuilt, performance: 'test_purged' } }
  }
  const snapshot = { datasetSha256: datasetShaFor(specId(spec.key)), cutoff: DATES[N - 1], compilationContextSha256: hex(hash(`${spec.key}:context`)) }
  const left = opts.partial ? spec.assets.slice(-2) : []
  const coverage = { used: spec.assets.length - left.length, total: spec.assets.length, left }
  const asOf = opts.stale ? isoDaysAgo(opts.stale) : `${DATES[N - 1]}T21:00:00.000Z`
  if (latest.kind === 'set' || (results && results.variants.length > 1)) {
    return { ...base, status: 'available', staleDays: opts.stale, testId: latest.id, variantId: null, asOf, snapshot, coverage, performance: null, contributions: [], unavailable: { ...notBuilt, performance: 'test_is_a_set' } }
  }
  const v = results?.variants[0]
  const series = v?.series ?? null
  const fall = series ? stats(series).dd * 100 : null
  const r = rng(spec.seed + 99)
  // Signed shares: a loss-maker stays negative and the magnitudes add up to 1.
  const raw = spec.assets.map((ticker, i) => ({ ticker, points: round((r() - (i % 3 === 2 ? 0.75 : 0.25)) * 4, 2), hitRate: round(0.5 + (r() - 0.35) * 0.14, 3), heldDays: 80 + Math.floor(r() * 160) }))
  const magnitude = raw.reduce((a, x) => a + Math.abs(x.points), 0) || 1
  const contributions = raw
    .map((x) => ({ ticker: x.ticker, contributionPoints: x.points, share: round(x.points / magnitude, 4), hitRate: x.hitRate, heldDays: x.heldDays, signals: null }))
    .sort((a, z) => z.contributionPoints - a.contributionPoints)
  const net = v?.netReturn ?? null
  const excess = v?.excessPoints ?? null
  return {
    ...base,
    status: 'available',
    staleDays: opts.stale,
    testId: latest.id,
    variantId: v?.id ?? 'v001',
    asOf,
    snapshot,
    coverage,
    performance: {
      series: { dates: series ? DATES : null, thesis: series, baseline: null, benchmark: series ? BENCH : null },
      stats: {
        returnAfterCosts: net,
        worstFall: fall === null ? null : round(fall, 1),
        sharpe: v?.sharpe ?? null,
        benchmarkReturn: net !== null && excess !== null ? round(net - excess, 1) : null,
        excessPoints: excess,
        hitRate: v?.hitRate ?? null,
        // The same stored variant the run page reads (the backend builds evidence from it too).
        grossReturn: v?.grossReturn ?? null,
        costPoints: v?.costPoints ?? null,
        costDragPoints: v?.costDragPoints ?? null,
      },
      benchmarkSymbol: v?.benchmarkSymbol ?? 'SPY',
      benchmarkDaysMissing: v?.benchmarkDaysMissing ?? null,
      benchmarkDaysTotal: v?.benchmarkDaysTotal ?? null,
      returnBasis: 'price_return',
      matchesLabelBasis: false,
      unavailable: { baseline: 'not_built' },
    },
    contributions,
    unavailable: notBuilt,
  }
}

export function describeFixture(spec: ThesisSpec): string {
  return `${describeThesis(spec.sentence)}.`
}

export function configHash(spec: ThesisSpec): string {
  return hex(hash(spec.statement))
}
