import { camelKey } from './case'
import type { Run, RunLayer, SignalHorizon, SignalNotExercised, SignalStair, SignalTest, VariantEnvelope } from './contract'
import { asWritten } from './why-data'
import { formatFullDay } from '../format-date'

/*
 * The signal test (kind K1) on the run page: where each served value's reason is
 * keyed, how the staircase and the rank IC tracks are scaled, and their words.
 * Nothing here is a new figure: a scale places served values, and every number
 * printed is a served one.
 */

/** The reason keys of `SignalTestBlock.unavailable`, built as served and camelized the way the edge does. */
export const signalKeys = {
  stats: (horizon: number, bucket: number) => camelKey(`staircase[h=${horizon}].bars[b=${bucket}].stats`),
  horizon: (horizon: number, name: 'rank_ic' | 'top_minus_bottom' | 'monotonicity') => camelKey(`horizons[h=${horizon}].${name}`),
  ticker: (horizon: number, ticker: string) => camelKey(`horizons[h=${horizon}].tickers[${ticker}].rank_ic`),
  barInterval: camelKey('staircase.mean_forward_return_interval'),
  icInterval: camelKey('horizons.rank_ic_interval'),
  spreadInterval: camelKey('horizons.top_minus_bottom_interval'),
} as const

/** Why one value is null: its own key, then the part's, never invented. */
export function signalWhy(block: SignalTest, key: string, part?: string): string {
  return block.unavailable[key] ?? (part ? block.unavailable[part] : undefined) ?? 'not_recorded'
}

/** Whether this run is a signal test: by its envelope, or because the detail carries the block (even null with its reason). */
export function isSignalRun(envelope: VariantEnvelope | null | undefined, detail: { signalTest?: SignalTest | null } | null): boolean {
  return envelope?.kind === 'signal_test' || (detail !== null && detail.signalTest !== undefined)
}

/** The name finance-backend gives a signal test's own stage (`SIGNAL_STAGES`, #161): Data, Signal test, Results. */
export const SIGNAL_STAGE = 'Signal test'

/** Whether a run in progress is a signal test: the run carries no kind, but its stages name the signal step. */
export function isSignalProgress(run: Pick<Run, 'stages'>): boolean {
  return run.stages.some((stage) => stage.name === SIGNAL_STAGE)
}

/**
 * The layers this run did not exercise: the block's own statement, else what the envelope
 * leaves out of prediction and portfolio. Empty when neither says (the blocks then read as usual).
 */
export function notExercised(block: SignalTest | null | undefined, envelope: VariantEnvelope | null | undefined): readonly RunLayer[] {
  if (block?.doesNotApply) return block.doesNotApply.layers
  if (envelope?.kind === 'signal_test') return (['prediction', 'portfolio'] as const).filter((layer) => !envelope.layers.includes(layer))
  return []
}

const NOT_EXERCISED_WORDS: Readonly<Record<SignalNotExercised['reason'], string>> = {
  no_model_trained_no_positions_simulated: 'No model was trained, no positions were simulated.',
}
const LAYER_WORDS: Readonly<Partial<Record<RunLayer, string>>> = { prediction: 'No model was trained.', portfolio: 'No positions were simulated.' }

/** The plain statement for the whole run, from the served reason, or from the layers when the reason did not read. */
export function notExercisedWords(block: SignalTest | null | undefined, layers: readonly RunLayer[]): string {
  if (block?.doesNotApply) return NOT_EXERCISED_WORDS[block.doesNotApply.reason]
  return layers.map((layer) => LAYER_WORDS[layer]).filter(Boolean).join(' ')
}

/** One layer's line, where its block or part would be. */
export const layerWords = (layer: 'prediction' | 'portfolio') => LAYER_WORDS[layer]!

/** One scale for every staircase, so horizons read against each other; zero always on it. */
export function stairScale(stairs: readonly SignalStair[]): { lo: number; hi: number } {
  const values = stairs.flatMap((s) => s.bars.flatMap((b) => [b.meanForwardReturn, ...(b.meanForwardReturnInterval ?? [])])).filter((v): v is number => v !== null)
  const lo = Math.min(0, ...values)
  const hi = Math.max(0, ...values)
  return hi === lo ? { lo: -1, hi: 1 } : { lo, hi }
}

/** A symmetric rank IC axis around zero, to the next 0.05 above the largest served value, at most -1 to 1. */
export function icScale(horizons: readonly SignalHorizon[], withTickers: boolean): number {
  const values = horizons.flatMap((h) => [h.rankIc, ...(h.rankIcInterval ?? []), ...(withTickers ? h.tickers.map((t) => t.rankIc) : [])]).filter((v): v is number => v !== null)
  const top = Math.max(0, ...values.map(Math.abs))
  return Math.min(1, Math.max(0.05, Math.ceil((top + 1e-9) / 0.05) * 0.05))
}

/** Every ticker served at any horizon, in the served order. */
export function signalTickers(horizons: readonly SignalHorizon[]): string[] {
  const out: string[] = []
  for (const h of horizons) for (const t of h.tickers) if (!out.includes(t.ticker)) out.push(t.ticker)
  return out
}

const PRICE_BASIS_WORDS = 'close adjusted for splits and dividends'
const PRICE_BASIS_WORDS_FULL = 'Close adjusted for splits and dividends (total return)'

export const horizonWords = (days: number) => `${days} ${days === 1 ? 'day' : 'days'}`

/* How the engine measures (`method`), fixed by the contract version; another value is shown as written. */
const METHOD_WORDS: Readonly<Record<string, Readonly<{ label: string; values: Readonly<Record<string, string>> }>>> = {
  bucketing: { label: 'Steps', values: { trailing_percentile_per_ticker: 'Each stock’s own past values up to that day' } },
  forwardReturn: { label: 'Later return', values: { close_to_close: 'Close to close' } },
  rankIc: { label: 'Rank IC', values: { time_series_per_ticker: 'Over time, per stock' } },
  pooledRankIc: { label: 'Across stocks', values: { mean_over_tickers: 'Mean of the stocks’ own' } },
  independentWindows: { label: 'Separate windows', values: { distinct_dates_over_horizon: 'Distinct days ÷ horizon' } },
  sample: { label: 'Sample', values: { same_rows_as_staircase: 'The staircase’s own rows' } },
  // Added by the results route (finance-backend B4.3 slice 4, decisions 6 and 7 of ENG-339).
  priceBasis: { label: 'Prices', values: { total_return_adjusted_close: PRICE_BASIS_WORDS_FULL } },
  priceAdjustedAsOf: { label: 'Adjusted as of', values: {} },
  lagDays: { label: 'Input known', values: {} },
}

const tradingDays = (x: number) => `${x} ${x === 1 ? 'trading day' : 'trading days'}`

export function methodFacts(method: Readonly<Record<string, string | number>>): { key: string; label: string; value: string }[] {
  return Object.entries(method).map(([key, value]) => {
    const words = METHOD_WORDS[key]
    if (key === 'buckets') return { key, label: 'Steps per horizon', value: String(value) }
    if (key === 'priceAdjustedAsOf' && typeof value === 'string') return { key, label: words.label, value: formatFullDay(value) ?? asWritten(value) }
    if (key === 'lagDays' && typeof value === 'number') return { key, label: words.label, value: `${tradingDays(value)} before` }
    return { key, label: words?.label ?? asWritten(key), value: (typeof value === 'string' && words?.values[value]) || (typeof value === 'string' ? asWritten(value) : String(value)) }
  })
}

/**
 * The price basis beside "Return measured", from the served facts only: what the close is
 * adjusted for, and the day the adjustment is as of. Null when the block serves neither.
 */
export function priceBasisWords(method: Readonly<Record<string, string | number>> | null | undefined): string | null {
  const basis = method?.priceBasis
  const asOf = method?.priceAdjustedAsOf
  const what = typeof basis === 'string' ? (basis === 'total_return_adjusted_close' ? PRICE_BASIS_WORDS : asWritten(basis)) : null
  const day = typeof asOf === 'string' ? formatFullDay(asOf) : null
  if (!what) return null
  return day ? `${what}, as of ${day}` : what
}

/** One structural fact of the data block: a served value, or null with the reason it is missing. */
export type SignalDataFact = Readonly<{
  key: 'lag' | 'percentile' | 'windows'
  label: string
  value: string | null
  reason: string | null
  /** Detail added from Advanced up, built from served facts only. */
  note: string | null
  /** The separate windows, one row per served horizon; rows served from Full up. */
  horizons: readonly Readonly<{ horizonDays: number; windows: number; observations: number | null }>[] | null
}>

/**
 * The facts block 7 shows for a signal test at every depth (decision 6, condition 1 of
 * ENG-339): the lag used, the percentile taken from past values only, and the separate
 * windows per horizon. Depth only adds detail. A missing value carries its reason.
 * `why` names the reason a part (`method`, `horizons`) is missing.
 */
export function signalDataFacts(block: SignalTest | null, why: (part: 'method' | 'horizons') => string, depth: 'guided' | 'advanced' | 'lab'): SignalDataFact[] {
  const deeper = depth !== 'guided'
  const method = block?.method ?? null
  const methodWhy = (key: string) => (method ? block?.unavailable[camelKey(`method.${key}`)] ?? 'not_recorded' : why('method'))
  const lag = method?.lagDays
  const bucketing = method?.bucketing
  const buckets = method?.buckets
  const windowsRule = method?.independentWindows
  const horizons = block?.horizons ?? null
  return [
    {
      key: 'lag', label: 'Input known',
      value: typeof lag === 'number' ? `${tradingDays(lag)} before` : null,
      reason: typeof lag === 'number' ? null : methodWhy('lag_days'),
      note: null, horizons: null,
    },
    {
      key: 'percentile', label: 'Percentile',
      value: bucketing === 'trailing_percentile_per_ticker' ? 'From past values only' : typeof bucketing === 'string' ? asWritten(bucketing) : null,
      reason: typeof bucketing === 'string' ? null : methodWhy('bucketing'),
      note: deeper && bucketing === 'trailing_percentile_per_ticker'
        ? `each stock’s own, up to that day${typeof buckets === 'number' ? `, in ${buckets} steps` : ''}`
        : null,
      horizons: null,
    },
    {
      key: 'windows', label: 'Separate windows',
      value: horizons?.length ? horizons.map((h) => `${horizonWords(h.horizonDays)} ${h.independentWindows.toLocaleString('en-US')}`).join(' · ') : null,
      reason: horizons?.length ? null : why('horizons'),
      note: deeper && typeof windowsRule === 'string' ? (METHOD_WORDS.independentWindows.values[windowsRule] ?? asWritten(windowsRule)) : null,
      horizons: depth === 'lab' && horizons?.length ? horizons.map((h) => ({ horizonDays: h.horizonDays, windows: h.independentWindows, observations: h.observations })) : null,
    },
  ]
}
