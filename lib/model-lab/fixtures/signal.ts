import { camelizeKeys } from '../case'
import type { TestResults, VariantDetail } from '../contract'
import { readSignalTest } from '../results'
import { digest } from './envelope'
import { specId, testId } from './theses'

/*
 * A signal test (kind K1, finance-backend B4.3) on the `cheap` thesis's stocks, plus one
 * with no rows. No route serves one yet (slice 4 waits on founder decisions), so this is
 * the only place the page variant is drawn from. The block is written in the snake_case
 * `app/model_lab_signal.signal_test_block` serves, and goes through the same edge and
 * parser as a served one. The 5- and 20-day rows are finance-backend
 * `tests/fixtures/signal_test_v1.json` as that function serves it, rounded, with its
 * tickers renamed; the 60-day row adds an empty top step, a stock with too few rows and
 * nulls at the horizon level, each with the engine's reason.
 */

export const SIGNAL_TEST_KEY = 'signal-1'
export const signalTestId = () => testId(SIGNAL_TEST_KEY)

type BarRow = readonly [observations: number, dates: number, mean: number | null, median: number | null, hit: number | null]
type TickerRow = readonly [ticker: string, rankIc: number | null, observations: number, windows: number, first: string | null, last: string | null, reason?: string]
type HorizonRow = Readonly<{ days: number; windows: number; spread: number | null; order: number | null; reasons?: Readonly<Record<string, string>>; tickers: readonly TickerRow[]; bars: readonly BarRow[] }>

const START = '2020-03-30'
const NONE: TickerRow = ['T', null, 0, 0, null, null, 'no_observations']

const HORIZONS: readonly HorizonRow[] = [
  {
    days: 5, windows: 66, spread: 1.341, order: 0.964,
    tickers: [['INTC', 0.180617, 332, 66, START, '2021-07-06'], ['PFE', 0.163203, 332, 66, START, '2021-07-06'], ['VZ', 0.178493, 332, 66, START, '2021-07-06'], NONE],
    bars: [[100, 88, -0.828, -1.028, 0.37], [83, 75, -0.417, -0.525, 0.41], [106, 94, -0.316, -0.108, 0.434], [99, 92, -0.056, -0.03, 0.495], [99, 89, -0.127, -0.123, 0.485],
      [113, 102, 0.196, 0.049, 0.513], [104, 91, 0.291, 0.186, 0.538], [96, 86, 0.267, 0.471, 0.562], [92, 78, 0.587, 0.187, 0.554], [104, 92, 0.513, 0.535, 0.587]],
  },
  {
    days: 20, windows: 15, spread: 1.224, order: 0.697,
    tickers: [['INTC', -0.066397, 317, 15, START, '2021-06-15'], ['PFE', 0.063022, 317, 15, START, '2021-06-15'], ['VZ', 0.149291, 317, 15, START, '2021-06-15'], NONE],
    bars: [[96, 85, -0.627, -1.294, 0.354], [81, 73, 0.423, -0.408, 0.444], [100, 90, -0.236, -0.818, 0.41], [96, 89, -0.204, -0.725, 0.438], [93, 84, -0.434, -1.466, 0.43],
      [109, 98, 0.323, 0.014, 0.505], [96, 85, 0.174, -0.339, 0.469], [91, 81, 0.368, -0.19, 0.462], [88, 74, 0.532, -0.405, 0.466], [101, 89, 0.597, -0.246, 0.475]],
  },
  {
    days: 60, windows: 4, spread: null, order: null, reasons: { top_minus_bottom: 'no_observations', monotonicity: 'insufficient_observations' },
    tickers: [['INTC', 0.062, 180, 3, START, '2021-04-09'], ['PFE', null, 58, 1, START, '2020-06-22', 'insufficient_observations'], ['VZ', 0.081, 70, 2, START, '2020-09-03'], NONE],
    bars: [[41, 38, -1.912, -2.104, 0.341], [33, 31, -0.884, -1.02, 0.424], [35, 33, -1.106, -0.871, 0.4], [30, 29, 0.215, -0.133, 0.5], [36, 34, 0.604, 0.412, 0.528],
      [29, 27, 0.371, 0.508, 0.552], [37, 35, 1.243, 0.982, 0.595], [34, 31, 1.018, 1.364, 0.588], [33, 30, 1.877, 1.502, 0.606], [0, 0, null, null, null]],
  },
]

/** The block exactly as `signal_test_block` serves it: snake_case, the pooled row from the stocks' own, a reason per null. */
export function servedSignalBlock(): Record<string, unknown> {
  const unavailable: Record<string, string> = {
    'horizons.rank_ic_interval': 'intervals_not_built',
    'horizons.top_minus_bottom_interval': 'intervals_not_built',
    'staircase.mean_forward_return_interval': 'intervals_not_built',
  }
  const horizons = HORIZONS.map((h) => {
    const measured = h.tickers.filter((t) => t[1] !== null).map((t) => t[1] as number)
    const listed = h.tickers.filter((t) => t[2] > 0)
    for (const t of h.tickers) if (t[6]) unavailable[`horizons[h=${h.days}].tickers[${t[0]}].rank_ic`] = t[6]
    for (const [name, reason] of Object.entries(h.reasons ?? {})) unavailable[`horizons[h=${h.days}].${name}`] = reason
    return {
      horizon_days: h.days,
      rank_ic: measured.length ? measured.reduce((a, b) => a + b, 0) / measured.length : null,
      rank_ic_interval: null,
      observations: h.tickers.reduce((a, t) => a + t[2], 0),
      independent_windows: h.windows,
      first_date: listed.map((t) => t[4]!).sort()[0] ?? null,
      last_date: listed.map((t) => t[5]!).sort().reverse()[0] ?? null,
      top_minus_bottom: h.spread,
      top_minus_bottom_interval: null,
      monotonicity: h.order,
      tickers: h.tickers.map(([ticker, rankIc, observations, windows, first, last]) => ({ ticker, rank_ic: rankIc, observations, independent_windows: windows, first_date: first, last_date: last })),
    }
  })
  const staircase = HORIZONS.map((h) => ({
    horizon_days: h.days,
    bars: h.bars.map(([observations, dates, mean, median, hit], k) => {
      if (mean === null) unavailable[`staircase[h=${h.days}].bars[b=${k + 1}].stats`] = 'no_observations'
      return { bucket: k + 1, lower_percentile: k / 10, upper_percentile: (k + 1) / 10, observations, dates, mean_forward_return: mean, mean_forward_return_interval: null, median_forward_return: median, hit_rate: hit }
    }),
  }))
  return {
    contract: 'signal_test.v1',
    method: { buckets: 10, bucketing: 'trailing_percentile_per_ticker', rank_ic: 'time_series_per_ticker', pooled_rank_ic: 'mean_over_tickers', forward_return: 'close_to_close', independent_windows: 'distinct_dates_over_horizon', sample: 'same_rows_as_staircase' },
    horizons,
    staircase,
    does_not_apply: { layers: ['prediction', 'portfolio'], reason: 'no_model_trained_no_positions_simulated' },
    unavailable,
  }
}

const STATEMENT = 'Cheap, profitable companies recover after a dip within a week'
const LAST = '2021-07-06'
/** Strategy-only fields a signal test has no source for (slice 4 decides the served reasons). */
const NO_SOURCE = 'not_exported'

/** The run's results: one variant, no daily series and no strategy figures, its envelope naming the kind and its two layers. */
export function signalResults(): TestResults {
  const id = signalTestId()
  const thesisId = specId('cheap')
  const strategy = Object.fromEntries(['excessPoints', 'netReturn', 'sharpe', 'hitRate', 'series', 'benchmarkSeries'].map((k) => [k, NO_SOURCE]))
  return {
    id, thesisId, statement: STATEMENT, status: 'completed', dimensions: [], dates: null, benchmarkSeries: null,
    unavailable: { receipt: 'not_recorded', chanceLine: 'not_built' },
    receipt: null,
    holdOut: { status: 'not_available', reason: 'not_built', applied: false },
    grids: { status: 'not_available', reason: 'not_built' },
    envelope: { operator: 'single', ledger: { trialIndexInThesis: 2, setSize: 1, thesis: { completed: 2, failed: 0 }, family: { completed: 2, failed: 0 } }, unavailable: {} },
    chanceLine: null,
    variants: [{
      id: 'v001', values: {}, excessPoints: null, netReturn: null, sharpe: null, hitRate: null, series: null, dates: null, benchmarkSeries: null, benchmarkSymbol: null,
      benchmarkDaysMissing: null, benchmarkDaysTotal: null, returnBasis: 'price_return',
      envelope: {
        kind: 'signal_test',
        layers: ['data', 'signal'],
        panelShape: 'basket',
        assumptions: { benchmarkSymbol: null, benchmarkType: null, costsEnabled: null, transactionCostBps: null, slippageBps: null, executionMode: null, cashRate: null },
        requestedPeriod: { start: '2020-01-02', end: LAST },
        effectivePeriod: { start: START, end: LAST, tradingDays: 322, entities: 4 },
        returnBasis: 'price_return',
        receipt: {
          configHash: digest(`config:${id}`, 64), definitionHash: digest(`definition:${id}`, 64), executionConfigHash: digest(`execution:${id}`, 64),
          datasetSha256: digest(`dataset:${id}`, 64), datasetCutoff: LAST, lifecycleRevision: digest(`lifecycle:${LAST}`, 64),
          engineShas: { 'finance-ml-lab': digest('engine:ml-lab', 40) }, backendCodeSha: digest('backend', 40), seed: null,
        },
        unavailable: Object.fromEntries(['benchmarkSymbol', 'benchmarkType', 'costsEnabled', 'transactionCostBps', 'slippageBps', 'executionMode', 'cashRate'].map((k) => [`assumptions.${k}`, NO_SOURCE])),
      },
      checks: null,
      intervals: null,
      unavailable: { ...strategy, checks: 'not_built', intervals: 'not_built' },
    }],
  }
}

/** The variant detail: no strategy member has a source; the signal block read through the edge, as served. */
export function signalDetail(results: TestResults, variantId: string): VariantDetail {
  const members = ['monthly', 'calendarYears', 'drawdownEpisodes', 'folds', 'foldMetrics', 'importance', 'trainingRows', 'costGrid', 'signalActions', 'prediction', 'leakageAudit']
  const unavailable: Record<string, string> = Object.fromEntries(members.map((k) => [k, NO_SOURCE]))
  for (const k of ['netEquity', 'grossEquity', 'benchmarkEquity', 'drawdown', 'grossExposure', 'netExposure', 'turnover', 'cost']) unavailable[`series.${k}`] = NO_SOURCE
  return {
    id: results.id, thesisId: results.thesisId, variantId, status: 'completed', values: {}, returnBasis: 'price_return', matchesLabelBasis: null, benchmarkSymbol: null,
    dates: null, series: null, monthly: null, calendarYears: null, drawdownEpisodes: null, drawdownEpisodeCount: null, findings: [], folds: null, foldMetrics: null,
    importance: null, trainingRows: null, costGrid: null, signalActions: null, prediction: null, leakageAudit: null,
    signalTest: readSignalTest(camelizeKeys(servedSignalBlock())),
    unavailable,
  }
}
