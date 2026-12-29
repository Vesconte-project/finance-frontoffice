import { ModelLabError, type DetailEpisode, type TestResults, type Variant, type VariantDetail } from '../contract'
import { parseRunView, typedRate, viewRefusal, type RunViewAnswer, type RunViewChoice } from '../run-view'
import { episodes } from './detail'
import { hash, series } from './random'

/*
 * `GET /model-lab/tests/{id}/variants/{variant}/view` of the made-up world, in the platform's raw shape
 * and through the page's own parser. Prices, rates and exchange rates are invented.
 *
 * `several`: the stocks are in dollars and pounds. `old`: the run recorded no days. `no-rates`: the
 * central bank rates cannot be read. `busy` answers 503 and `broken` 500 (a second try does not help).
 */
export const RUN_VIEW_FIXTURES = ['served', 'several', 'old', 'no-rates', 'busy', 'broken'] as const
export type RunViewFixture = (typeof RUN_VIEW_FIXTURES)[number]

const CURRENCIES = ['USD', 'EUR', 'GBP', 'JPY', 'CHF', 'KRW']
const BANK: Readonly<Record<string, readonly [name: string, source: string, attribution: string, rate: number]>> = {
  USD: ['Fed funds target range, upper limit', 'fred', 'Source: Board of Governors of the Federal Reserve System.', 4.5],
  EUR: ['ECB deposit facility rate', 'ecb', 'Source: ECB statistics, key ECB interest rates (FM).', 2],
  GBP: ['Bank Rate', 'boe', 'Source: Bank of England.', 4],
}
const FUNDS = ['SPY', 'QQQ', 'VTI', 'IWM']
/** Listings the made-up world has prices for, beside the four funds. */
const PRICED = new Set(['AAPL', 'MSFT', 'NVDA', 'COST', 'LLY', 'KO', 'EFA', 'FXA1'])
/** One that starts too late, one whose prices end too soon. */
const LATE = 'RDDT'
const SHORT = 'TWTR'

type Json = Record<string, unknown>
const missing = (reason: string, over: Json = {}): Json => ({ reason, symbol: null, currency: null, day: null, known_to: null, known_from: null, ...over })
const fallsOf = (dates: readonly string[], equity: readonly number[]): Json => {
  // The platform's falls count from the base before the first day; a made-up curve never starts with one.
  const { rows, count } = episodes(dates, equity)
  return {
    worst_fall: rows[0]?.depth ?? 0,
    falls: rows.map((r: DetailEpisode) => ({ peak_date: r.peakDate, trough_date: r.troughDate, recovery_date: r.recoveryDate, depth: r.depth, days_down: r.daysDown, days_to_recover: r.daysToRecover })),
    falls_count: count,
  }
}
/** What a run in dollars is multiplied by, day by day, to be counted in another currency. */
const fx = (from: string, to: string, n: number) => (from === to ? Array.from({ length: n }, () => 1) : series(hash(`fx:${from}:${to}`), -0.00012, 0.0035, n))
const interest = (rate: number, n: number, share = 1) => Array.from({ length: n }, (_, i) => (1 + (rate / 100) * share) ** ((i + 1) / 252))
const last = (values: readonly number[]) => (values[values.length - 1] - 1) * 100

export function fixtureRunView({ results: r, variant: v, detail: d, choice, state }: { results: TestResults; variant: Variant | null; detail: VariantDetail | null; choice: RunViewChoice; state: RunViewFixture }): RunViewAnswer {
  if (state === 'busy') throw new ModelLabError('unavailable')
  if (state === 'broken') throw new ModelLabError('failed-verification')
  const refuse = (detail: unknown) => viewRefusal(422, detail)!
  const { currency: asked, against } = choice
  const beat = (r.job ?? v?.job) === 'beat'
  const symbol = v?.benchmarkSymbol ?? null
  if ((asked?.length ?? 0) > 8 || (choice.idle?.length ?? 0) > 16 || (against !== null && !/^(cash|[A-Z0-9][A-Z0-9.^=-]{0,14})$/.test(against))) return refuse([{ loc: ['query'], msg: 'Invalid' }])
  if (asked && !CURRENCIES.includes(asked)) return refuse({ error: 'unsupported_currency', availableCurrencies: CURRENCIES })
  const own = choice.idle && choice.idle !== 'none' && choice.idle !== 'central_bank' ? (/^-?\d+(\.\d+)?$/.test(choice.idle) ? typedRate(choice.idle) : null) : null
  if (choice.idle && choice.idle !== 'none' && choice.idle !== 'central_bank' && own === null) return refuse({ error: 'unsupported_idle_rate', accepted: ['none', 'central_bank'], percentAYear: { min: -5, max: 200, decimals: 4 } })
  if (beat && against !== null && against !== 'cash' && against !== symbol) return refuse({ error: 'benchmark_is_hypothesis', official: symbol })

  const idleChoice = choice.idle === 'central_bank' ? 'central_bank' : own !== null && own !== 'none' ? 'own_rate' : 'none'
  const percent = idleChoice === 'own_rate' ? Number(own) : null
  const base = { version: 1, id: r.id, variant_id: v?.id ?? 'v001', against }
  if (r.status === 'expired' || !v) {
    return { outcome: 'served', view: parseRunView({ ...base, status: 'expired', currency: null, currency_from: null, stock_currencies: null, idle_money: { choice: idleChoice, percent_a_year: percent, rate: null, unavailable: null }, dates: null, run: null, lines: [], official: null, differs_from_official: null, unavailable: {} }) }
  }
  const stocks = state === 'several' ? ['GBP', 'USD'] : ['USD']
  const currency = asked ?? (stocks.length === 1 ? stocks[0] : null)
  const benchmarkMissing = symbol === null ? 'not_recorded' : v.unavailable.excessPoints ?? 'not_recorded'
  const officialTotal = v.netReturn !== null && v.excessPoints !== null ? v.netReturn - v.excessPoints : null
  const official = {
    symbol,
    quoted_in: symbol ? 'USD' : null,
    return_basis: v.returnBasis ?? 'price_return',
    net_return: v.netReturn,
    total_return: officialTotal,
    excess_points: v.excessPoints,
    hit_rate: v.hitRate,
    unavailable: {
      ...(v.excessPoints === null ? { excess_points: missing(benchmarkMissing), total_return: missing(benchmarkMissing) } : {}),
      ...(v.hitRate === null ? { hit_rate: missing(v.unavailable.hitRate ?? 'not_recorded') } : {}),
    },
  }
  const bank = currency ? BANK[currency] : undefined
  const idleMissing = idleChoice === 'none' ? null
    : currency === null ? missing('currency_choice_needed')
      : idleChoice === 'own_rate' ? null
        : state === 'no-rates' ? missing('policy_rate_unavailable', { currency }) : bank ? null : missing('policy_rate_not_held', { currency })
  const rate = idleMissing || idleChoice === 'none' ? 0 : percent ?? bank![3]
  const dates = d?.dates ?? null
  const net = d?.series?.netEquity ?? null
  const idle = (n: string | null) => ({
    choice: idleChoice,
    percent_a_year: percent,
    rate: idleChoice === 'central_bank' && !idleMissing && bank ? { name: bank[0], source: bank[1], attribution: bank[2], known_to: n, lowest: bank[3] - 0.25, highest: bank[3] } : null,
    unavailable: idleMissing,
  })
  if (state === 'old' || !dates || !net || v.netReturn === null) {
    return { outcome: 'served', view: parseRunView({ ...base, status: 'completed', currency, currency_from: asked ? 'chosen' : 'stocks', stock_currencies: stocks, idle_money: idle(dates?.at(-1) ?? null), dates: null, run: null, lines: [], official, differs_from_official: null, unavailable: { run: missing(net && dates ? 'return_days_not_recorded' : 'daily_series_not_exported') } }) }
  }

  const n = dates.length
  // Without one currency for the whole run, its numbers stay as they came: nothing is converted.
  const money = currency === null ? Array.from({ length: n }, () => 1) : fx('USD', currency, n)
  const extra = interest(rate, n, 0.2)
  // The stored total is the last word of the stored curve, whatever its rounding.
  const equity = net.map((value, i) => (i === n - 1 && extra[i] === 1 && money[i] === 1 ? 1 + v.netReturn! / 100 : value * money[i] * extra[i]))
  const total = last(equity)
  const moved = currency !== null && currency !== 'USD'
  const rise = (r.job ?? v.job) === 'rise'
  const line = (name: string, isOfficial: boolean): Json => {
    const head = { kind: 'fund', symbol: name, official: isOfficial, quoted_in: 'USD' }
    const none = (why: Json) => ({ ...head, total_return: null, excess_points: null, worst_fall: null, falls: null, falls_count: null, equity: null, unavailable: why })
    if (stocks.length > 1 && currency === null && !isOfficial) return none(missing('currency_choice_needed'))
    if (name === LATE) return none(missing('prices_start_after_run', { symbol: name, day: dates[0], known_from: dates[Math.floor(n / 2)] }))
    if (name === SHORT) return none(missing('prices_end_before_run', { symbol: name, day: dates[Math.floor(n / 3) + 1], known_to: dates[Math.floor(n / 3)] }))
    if (isOfficial && officialTotal === null) return none(missing(benchmarkMissing))
    if (!isOfficial && !FUNDS.includes(name) && !PRICED.has(name)) return none({ ...missing('not_in_dataset', { symbol: name }), quoted_in: undefined })
    const stored = isOfficial ? d?.series?.benchmarkEquity : null
    const own = stored ?? series(hash(`line:${name}`), 0.0004, 0.009, n)
    const curve = own.map((value, i) => (i === n - 1 && isOfficial ? 1 + officialTotal! / 100 : value) * money[i])
    return { ...head, total_return: last(curve), excess_points: total - last(curve), ...fallsOf(dates, curve), equity: curve, unavailable: null }
  }
  const added = against && against !== 'cash' ? [against] : []
  const names = [...new Set([...(symbol ? [symbol] : []), ...(beat ? [] : FUNDS), ...added])]
  const lines = names.map((name) => line(name, name === symbol))
  const cash = interest(rate, n)
  const cashMissing = idleMissing ?? (currency === null ? missing('currency_choice_needed') : null)
  lines.push(cashMissing
    ? { kind: 'cash', symbol: null, official: false, quoted_in: currency, total_return: null, excess_points: null, worst_fall: null, falls: null, falls_count: null, equity: null, unavailable: cashMissing }
    : { kind: 'cash', symbol: null, official: false, quoted_in: currency, total_return: last(cash), excess_points: total - last(cash), ...fallsOf(dates, cash), equity: cash, unavailable: null })
  const hitRate = !moved ? v.hitRate : rise && v.hitRate !== null ? Math.max(0, v.hitRate - 0.01) : null
  return {
    outcome: 'served',
    view: parseRunView({
      ...base,
      status: 'completed',
      currency,
      currency_from: asked ? 'chosen' : currency ? 'stocks' : null,
      stock_currencies: stocks,
      idle_money: idle(dates[n - 1]),
      dates,
      run: {
        total_return: total,
        hit_rate: hitRate,
        ...fallsOf(dates, equity),
        equity,
        idle_money: { average_percent: 20, adds_points: rate === 0 ? 0 : total - last(net.map((value, i) => value * money[i])), unavailable: idleMissing },
        unavailable: hitRate === null ? { hit_rate: missing(moved ? 'not_this_job' : v.unavailable.hitRate ?? 'not_recorded') } : {},
      },
      lines,
      official,
      differs_from_official: moved || rate !== 0,
      unavailable: {},
    }),
  }
}
