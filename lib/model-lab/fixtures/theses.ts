import type {
  CheckKey,
  CheckState,
  EvidenceCheck,
  ThesisEvidence,
  ThesisSummary,
  WatchSettings,
} from '../contract'
import { describeThesis, type ThesisSentence, type WhoKey } from '../thesis-sentence'
import { formatFullDay } from '../../format-date'
import { BENCH, BENCH_STATS, DATES, N, SNAPSHOT, daysAgoIso, downsample, shaped, stats } from './world'
import { fixtureId, gauss, hash, hex, rng, round } from './random'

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
  /** The summary's benchmark figure when the test ran on another period (home unit: two figures on one list). */
  benchmarkFigure?: number
}>

const STATE: Readonly<Record<'ok' | 'warn' | 'bad', CheckState>> = { ok: 'holds', warn: 'partly', bad: 'fails' }

const RULE: Readonly<Record<WhoKey, string>> = {
  momentum: 'buying the 20% of stocks with the strongest recent returns',
  lowvol: 'buying the 20% that swing the least',
  value: 'buying the 20% that are cheapest and profitable',
  quality: 'buying the 20% with the strongest balance sheets',
  growth: 'buying the 20% that are growing fastest',
  liquid: 'buying the 20% that trade the heaviest volume',
  earnings: 'buying right after every report',
}

const pct = (x: number, digits = 1) => `${x >= 0 ? '+' : ''}${(x * 100).toFixed(digits)}%`

const MONTHS = ['Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Now']

export const THESIS_SPECS: readonly ThesisSpec[] = [
  {
    key: 'winners',
    sentence: { who: 'momentum', universe: 'picks', does: 'outperform', benchmark: 'market', condition: 'any', horizons: [10], gains: [5], losses: [3] },
    statement: 'Recent strong performers among my quality stocks keep outperforming over two weeks',
    assets: ['AAPL', 'MSFT', 'NVDA', 'COST', 'V', 'LLY'],
    status: 'watching',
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
    status: 'watching',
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
 * Nine more theses for the `many` account, on top of the three above: twelve in all,
 * with a long statement, a long stock list, two drafts never tested and two tested
 * theses whose summary lacks its returns or its path. Synthetic; no market data.
 */
export const MANY_THESIS_SPECS: readonly ThesisSpec[] = [
  many('m-quality', 'High-quality companies with strong balance sheets outperform the market over a month', ['MSFT', 'JNJ', 'PG', 'KO', 'PEP', 'COST', 'V', 'MA', 'ADP', 'ITW', 'MMM', 'HD'], { ...S, who: 'quality', does: 'outperform', horizons: [20] }, { status: 'watching', seed: 71, ex: 2.1, checks: ['ok', 'ok', 'warn', 'ok', 'warn'], testedDaysAgo: 4 }),
  many('m-growth', 'Fast growers rise over two weeks', ['NVDA', 'AMD', 'AVGO', 'NOW'], { ...S, who: 'growth', does: 'rise', horizons: [10] }, { status: 'tested', seed: 82, ex: 6.4, checks: ['ok', 'ok', 'ok', 'ok', 'ok'], testedDaysAgo: 9 }),
  many('m-liquid', 'Heavily traded stocks fall less than the market when volatility is high, over a week, after costs and slippage on every position change', ['SPY', 'AAPL', 'TSLA', 'AMZN', 'META'], { ...S, who: 'liquid', does: 'fall-less', condition: 'volatile', horizons: [5] }, { status: 'watching', seed: 93, ex: -0.8, checks: ['warn', 'bad', 'warn', 'ok', 'bad'], testedDaysAgo: 33, fading: true }),
  many('m-earnings', 'Companies just after earnings keep drifting the way the report pushed them', ['AAPL', 'MSFT', 'GOOGL'], { ...S, who: 'earnings', does: 'outperform', horizons: [10] }, { benchmarkFigure: 0.061, status: 'tested', seed: 104, ex: 0.6, checks: ['warn', 'warn', 'bad', 'warn', 'warn'], testedDaysAgo: 48 }),
  many('m-calm', 'Quiet stocks rise in calm markets over a month', ['KO', 'PG', 'CL'], { ...S, who: 'lowvol', does: 'rise', condition: 'calm', horizons: [20] }, { status: 'draft', seed: 115, ex: 0, checks: ['bad', 'bad', 'bad', 'bad', 'bad'], testedDaysAgo: 0 }),
  many('m-pullback', 'Recent winners recover after a pullback within a week', ['NVDA', 'META'], { ...S, who: 'momentum', does: 'rise', condition: 'pullback', horizons: [5] }, { status: 'draft', seed: 126, ex: 0, checks: ['bad', 'bad', 'bad', 'bad', 'bad'], testedDaysAgo: 0 }),
  many('m-value-eu', 'Cheap, profitable companies outperform big tech over a month', ['SAP', 'ASML', 'NOVO'], { ...S, who: 'value', does: 'outperform', benchmark: 'big-tech', horizons: [20] }, { status: 'tested', seed: 137, ex: -4.2, checks: ['bad', 'warn', 'bad', 'bad', 'warn'], testedDaysAgo: 16, missing: { returns: true } }),
  many('m-falling', 'Quiet stocks fall less than the market when it is falling, over two weeks', ['KO', 'PG', 'JNJ', 'PEP', 'WMT'], { ...S, who: 'lowvol', does: 'fall-less', condition: 'falling', horizons: [10] }, { status: 'watching', seed: 148, ex: 3.0, checks: ['ok', 'ok', 'ok', 'warn', 'ok'], testedDaysAgo: 3, missing: { sparkline: true } }),
  many('m-winners-big', 'Recent winners outperform the rest of my list over two weeks', ['AAPL', 'MSFT', 'NVDA', 'GOOGL', 'AMZN', 'META', 'TSLA', 'AVGO'], { ...S, who: 'momentum', does: 'outperform', benchmark: 'peers', horizons: [10] }, { status: 'tested', seed: 159, ex: 1.2, checks: ['ok', 'warn', 'warn', 'bad', 'ok'], testedDaysAgo: 62, missing: { tested: true } }),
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

export function summaryOf(spec: ThesisSpec, sharedAt: string | null): ThesisSummary {
  const b = build(spec)
  const st = stats(b.strategy)
  // A draft was never tested: no date, no returns, no path, no check holding.
  const draft = spec.status === 'draft'
  const gap = spec.missing ?? {}
  return {
    id: specId(spec.key),
    statement: spec.statement,
    sentence: spec.sentence,
    assets: spec.assets,
    status: spec.status,
    checksHolding: draft ? 0 : b.holding,
    checksTotal: 5,
    testedAt: draft || gap.tested ? null : isoDaysAgo(spec.testedDaysAgo),
    returnAfterCosts: draft || gap.returns ? null : st.ret,
    benchmarkReturn: draft || gap.returns ? null : spec.benchmarkFigure ?? BENCH_STATS.ret,
    sparkline: draft || gap.sparkline ? null : { thesis: downsample(b.strategy), benchmark: downsample(BENCH) },
    sharedAt,
  }
}

export const DEFAULT_WATCH: WatchSettings = { retest: 'monthly', alertOnWeaker: true, alertOnBetter: false, email: true, inApp: true }

export function evidenceOf(spec: ThesisSpec, admin: boolean, watch: WatchSettings, stale: number | null, partial: boolean): ThesisEvidence {
  const b = build(spec)
  const st = stats(b.strategy)
  const who = spec.sentence.who
  const wins = b.periods.filter((p) => p > 0).length
  const lines = (key: CheckKey): { line: string; why: string } => {
    const s = spec.checks[['costs', 'periods', 'robust', 'recent', 'baseline'].indexOf(key)]
    switch (key) {
      case 'costs':
        return {
          line: s === 'ok' ? `After 5 bps of costs and 2 bps of slippage it returned ${pct(st.ret)}, against ${pct(BENCH_STATS.ret)} for the benchmark.` : s === 'warn' ? `After costs it returned ${pct(st.ret)}, roughly level with the benchmark at ${pct(BENCH_STATS.ret)}.` : `Costs take it behind the benchmark: ${pct(st.ret)} against ${pct(BENCH_STATS.ret)}.`,
          why: `Costs are charged on every position change. This idea trades about ${spec.turnover} times a year, so the cost drag is ${(spec.turnover * 0.07).toFixed(1)} points.`,
        }
      case 'periods':
        return { line: `Ahead of the benchmark in ${wins} of 8 separate test periods.`, why: 'Each period was tested only on data the model had not seen yet. Bars show how far ahead or behind it finished.' }
      case 'robust':
        return {
          line: s === 'ok' ? `Stayed ahead in ${spec.robust} of 20 slightly different setups.` : s === 'warn' ? `Stayed ahead in ${spec.robust} of 20 slightly different setups, so the result leans on the exact settings.` : `Only ${spec.robust} of 20 slightly different setups stayed ahead. The result looks fragile.`,
          why: 'Thresholds, dates and the stock list are nudged and the test runs again. A real effect survives small changes.',
        }
      case 'recent':
        return {
          line: s === 'ok' ? 'The last three months look like the rest of the year.' : s === 'warn' ? 'The last three months were weaker than the full period.' : 'The last three months were clearly worse than the rest of the year.',
          why: 'The latest quarter is compared with everything before it. A fading edge is the usual way a good idea stops working.',
        }
      default:
        return {
          line: s === 'ok' ? `It finished ${b.baselineGap} points ahead of simply ${RULE[who]}.` : s === 'warn' ? `About level with simply ${RULE[who]} (${b.baselineGap >= 0 ? '+' : ''}${b.baselineGap} points).` : `Simply ${RULE[who]} did better, by ${Math.abs(b.baselineGap)} points.`,
          why: 'The plain rule behind the idea is tested too, with no learning. If it does as well, the model adds nothing.',
        }
    }
  }
  const TITLES: Readonly<Record<CheckKey, string>> = {
    costs: 'Still ahead after costs',
    periods: 'Works in different periods',
    robust: 'Survives small changes',
    recent: 'Still working recently',
    baseline: 'Better than the obvious rule',
  }
  const keys: readonly CheckKey[] = ['costs', 'periods', 'robust', 'recent', 'baseline']
  const checks: EvidenceCheck[] = keys.map((key, i) => ({
    key,
    title: TITLES[key],
    state: STATE[spec.checks[i]],
    ...lines(key),
    ...(key === 'periods' ? { periods: b.periods } : {}),
  }))

  const r = rng(spec.seed + 99)
  const rows = spec.assets.map((ticker) => ({ ticker, share: 0.3 + r(), hitRate: round(0.5 + (r() - 0.35) * 0.14, 3), signals: 20 + Math.floor(r() * 30) }))
  const total = rows.reduce((a, x) => a + x.share, 0)
  const contributions = rows.map((x) => ({ ...x, share: x.share / total })).sort((a, z) => z.share - a.share)

  const prev = b.history[4]
  const moved: CheckKey | null = b.holding === prev ? null : spec.fading ? 'recent' : keys[spec.checks.findIndex((c) => c !== 'ok')] ?? 'costs'

  const priceOnly = who === 'momentum' || who === 'lowvol'
  const left = partial ? spec.assets.slice(-2) : []
  const ic = round(0.004 + rng(spec.seed + 5)() * 0.05 + spec.ex / 800, 3)
  const sdIc = 0.11 + rng(spec.seed + 6)() * 0.05
  return {
    thesisId: specId(spec.key),
    asOf: stale ? isoDaysAgo(stale) : `${DATES[N - 1]}T21:00:00.000Z`,
    snapshot: SNAPSHOT,
    staleDays: stale,
    coverage: { used: spec.assets.length - left.length, total: spec.assets.length, left },
    checks,
    change: { previousHolding: prev, currentHolding: b.holding, movedCheck: moved, asOf: isoDaysAgo(0) },
    performance: {
      series: { dates: DATES, thesis: b.strategy, baseline: b.baseline, benchmark: BENCH },
      stats: { returnAfterCosts: st.ret, worstFall: st.dd, sharpe: st.sharpe, benchmarkReturn: BENCH_STATS.ret },
    },
    contributions,
    limits: [
      { key: 'period', state: 'known', title: 'Test period', text: `Prices from ${formatFullDay(DATES[0])} to ${formatFullDay(DATES[N - 1])}, data snapshot ${SNAPSHOT.id}.` },
      { key: 'coverage', state: left.length ? 'partly' : 'known', title: 'Coverage', text: left.length ? `${spec.assets.length - left.length} of ${spec.assets.length} stocks had prices for the whole period. ${left.join(' and ')} had gaps and were left out.` : `${spec.assets.length} of ${spec.assets.length} stocks had prices for the whole period.` },
      { key: 'pit', state: priceOnly ? 'known' : 'partly', title: 'Known on the day (point in time)', text: priceOnly ? 'This test uses prices only, which are dated to the day they traded.' : 'Prices are dated to the day they traded. For company figures, the date each one became public is not verified for every company, so some may have been used earlier than anyone could have known them.' },
      { key: 'survivors', state: 'unknown', title: 'Companies that disappeared', text: 'Delisted and acquired companies may be missing from the stock list. If so, past results look better than they were.' },
      { key: 'unseen', state: 'known', title: 'Tested on unseen data', text: '8 test periods. Each was tested only on data the model had not seen.' },
      { key: 'costs', state: 'known', title: 'Costs', text: '5 bps of costs and 2 bps of slippage on every position change, the same for every stock.' },
      { key: 'benchmark', state: 'partly', title: 'Benchmark', text: 'SPY, in US dollars. A stock listed in another currency is compared in its own returns.' },
    ],
    ordering: admin
      ? {
          rankIc: ic,
          rankIcStability: round(ic / sdIc, 2),
          topMinusBottomBps: Math.round(spec.ex * 18 + rng(spec.seed + 7)() * 40),
          positivePeriods: Math.max(0, Math.min(8, Math.round(4 + spec.ex * 0.7 + (rng(spec.seed + 8)() - 0.5) * 3))),
          periods: 8,
          permutationP: round(Math.max(0.002, Math.min(0.9, Math.exp(-(ic / sdIc) * 3.2) * (0.6 + rng(spec.seed + 9)() * 0.8))), 3),
        }
      : null,
    history: b.history.map((holding, i) => ({ label: MONTHS[i], holding })),
    watch,
    fading: spec.fading,
  }
}

export function describeFixture(spec: ThesisSpec): string {
  return `${describeThesis(spec.sentence)}.`
}

export function configHash(spec: ThesisSpec): string {
  return hex(hash(spec.statement))
}
