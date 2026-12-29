import { ModelLabError, type DetailEpisode } from './contract'
import { reasonText, reasonWord } from './results'
import { percentText, pointsText } from './results-view'
import type { Measure } from './run-report'
import { formatFullDay } from '../format-date'
import { moneyWords } from '../instruments/money-words'

/*
 * A finished run worked out again in the money the reader chooses, beside every comparison
 * (ENG-1724): `GET /model-lab/tests/{id}/variants/{variant}/view`. It costs nothing, stores
 * nothing and is not a try. The three choices live in the address and nowhere else:
 * `?currency=`, `?against=` (one more comparison) and `?idle=` (what idle money earns).
 *
 * `official` is always the stored result, which the checks, the hold-out and the lists read.
 * Returns, falls and points are PERCENT and POINTS as served; nothing here works a figure out.
 */

/* ---------- the choices, in the address ---------- */

export const VIEW_CHOICES = ['currency', 'against', 'idle'] as const
export type RunViewChoice = Readonly<Record<(typeof VIEW_CHOICES)[number], string | null>>
export const NO_CHOICE: RunViewChoice = { currency: null, against: null, idle: null }

/** What the address asks for, as it is written: the platform says what it takes. */
export function readViewChoice(query: Readonly<Record<string, string | readonly string[] | undefined>>): RunViewChoice {
  const one = (key: string) => {
    const value = query[key]
    // Longer than anything the platform takes, and still refused by it.
    return typeof value === 'string' && value.trim() ? value.trim().slice(0, 40) : null
  }
  return { currency: one('currency'), against: one('against'), idle: one('idle') }
}

export function choiceParams(choice: RunViewChoice): URLSearchParams {
  const out = new URLSearchParams()
  for (const key of VIEW_CHOICES) if (choice[key]) out.set(key, choice[key]!)
  return out
}

/** The same address with some of the choices changed; null takes one out. */
export function withChoice(address: string, change: Partial<RunViewChoice>): string {
  const [path, query = ''] = address.split('?', 2)
  const params = new URLSearchParams(query)
  for (const key of VIEW_CHOICES) {
    const value = change[key]
    if (value) params.set(key, value)
    else if (value === null) params.delete(key)
  }
  const out = params.toString()
  return out ? `${path}?${out}` : path
}

export const IDLE_LIMITS = { min: -5, max: 200, decimals: 4 } as const

/** The rate a person typed, as the address writes it: "1,5 %" is `1.5` and 0 is `none`. Null when it is no rate the platform takes. */
export function typedRate(text: string): string | null {
  const plain = text.trim().replace(/\s*%$/, '').replace('−', '-').replace(',', '.')
  if (!/^[+-]?(\d+(\.\d{0,4})?|\.\d{1,4})$/.test(plain)) return null
  const rate = Number(plain)
  if (rate < IDLE_LIMITS.min || rate > IDLE_LIMITS.max) return null
  return rate === 0 ? 'none' : String(rate)
}

export type IdleChoice = 'none' | 'central_bank' | 'own_rate'
/** Which of the three the address asks for; null when it is none of them. */
export function idleChoice(asked: string | null): IdleChoice | null {
  if (asked === null || asked === 'none') return 'none'
  if (asked === 'central_bank') return 'central_bank'
  const rate = typedRate(asked)
  return rate === null ? null : rate === 'none' ? 'none' : 'own_rate'
}

const rateText = (rate: number) => `${rate < 0 ? '−' : ''}${Math.abs(rate)}%`
/** The choice in a few words, for its button. */
export function idleLabel(asked: string | null): string {
  const choice = idleChoice(asked)
  if (choice === null) return 'Not a rate'
  return choice === 'none' ? 'No interest' : choice === 'central_bank' ? 'Central bank' : `${rateText(Number(typedRate(asked!)))} a year`
}

/* ---------- what is served ---------- */

/** Something that is not there, and why. Only the reason is always there. */
export type Missing = Readonly<{ reason: string; symbol: string | null; currency: string | null; day: string | null; knownTo: string | null; knownFrom: string | null }>
type Falls = Readonly<{ worstFall: number | null; falls: readonly DetailEpisode[] | null; fallsCount: number | null }>
export type RunViewLine = Falls & Readonly<{
  kind: 'fund' | 'cash'
  symbol: string | null
  official: boolean
  quotedIn: string | null
  totalReturn: number | null
  excessPoints: number | null
  equity: readonly number[] | null
  unavailable: Missing | null
}>
export type RunView = Readonly<{
  status: 'completed' | 'expired'
  currency: string | null
  stockCurrencies: readonly string[] | null
  against: string | null
  idleMoney: Readonly<{
    choice: IdleChoice
    percentAYear: number | null
    rate: Readonly<{ name: string; source: string; attribution: string | null; knownTo: string; lowest: number; highest: number }> | null
    unavailable: Missing | null
  }>
  dates: readonly string[] | null
  run: (Falls & Readonly<{
    totalReturn: number
    /** 0 to 1. */
    hitRate: number | null
    equity: readonly number[]
    idleMoney: Readonly<{ averagePercent: number; addsPoints: number; unavailable: Missing | null }>
    unavailable: Readonly<Record<string, Missing>>
  }>) | null
  lines: readonly RunViewLine[]
  official: Readonly<{
    symbol: string | null
    quotedIn: string | null
    /** `total_return` counts dividends; `price_return` does not. */
    returnBasis: string
    netReturn: number | null
    totalReturn: number | null
    excessPoints: number | null
    hitRate: number | null
    unavailable: Readonly<Record<string, Missing>>
  }> | null
  differsFromOfficial: boolean | null
  unavailable: Readonly<Record<string, Missing>>
}>

export const VIEW_REFUSALS = ['unsupported_currency', 'unsupported_idle_rate', 'benchmark_is_hypothesis', 'choice_unreadable'] as const
export type ViewRefusal = (typeof VIEW_REFUSALS)[number]
/** A choice the platform does not take is an answer, not an error: the page says which one and goes on with the stored figures. */
export type RunViewAnswer = Readonly<{ outcome: 'served'; view: RunView }> | Readonly<{ outcome: 'refused'; reason: ViewRefusal; official: string | null }>

type Json = Readonly<Record<string, unknown>>
const isRecord = (value: unknown): value is Json => !!value && typeof value === 'object' && !Array.isArray(value)
function no(): never {
  throw new ModelLabError('upstream')
}
const record = (value: unknown): Json => (isRecord(value) ? value : no())
const text = (value: unknown): string => (typeof value === 'string' && value ? value : no())
const textOrNull = (value: unknown): string | null => (value === null ? null : text(value))
const number = (value: unknown): number => (typeof value === 'number' && Number.isFinite(value) ? value : no())
const numberOrNull = (value: unknown): number | null => (value === null ? null : number(value))
const flag = (value: unknown): boolean => (typeof value === 'boolean' ? value : no())
const day = (value: unknown): string => (/^\d{4}-\d{2}-\d{2}$/.test(text(value)) ? (value as string) : no())
const dayOrNull = (value: unknown): string | null => (value === null ? null : day(value))
const list = <T>(value: unknown, read: (item: unknown) => T): readonly T[] => (Array.isArray(value) ? value.map(read) : no())
const listOrNull = <T>(value: unknown, read: (item: unknown) => T): readonly T[] | null => (value === null ? null : list(value, read))

function readMissing(value: unknown): Missing {
  const raw = record(value)
  return { reason: text(raw.reason), symbol: textOrNull(raw.symbol ?? null), currency: textOrNull(raw.currency ?? null), day: dayOrNull(raw.day ?? null), knownTo: dayOrNull(raw.known_to ?? null), knownFrom: dayOrNull(raw.known_from ?? null) }
}
const missingOrNull = (value: unknown): Missing | null => (value === null ? null : readMissing(value))
const missingBy = (value: unknown): Readonly<Record<string, Missing>> => Object.fromEntries(Object.entries(record(value)).map(([key, why]) => [key, readMissing(why)]))

function readFall(value: unknown): DetailEpisode {
  const raw = record(value)
  return { peakDate: day(raw.peak_date), troughDate: day(raw.trough_date), recoveryDate: dayOrNull(raw.recovery_date), depth: number(raw.depth), daysDown: number(raw.days_down), daysToRecover: numberOrNull(raw.days_to_recover) }
}
const readFalls = (raw: Json): Falls => ({ worstFall: numberOrNull(raw.worst_fall), falls: listOrNull(raw.falls, readFall), fallsCount: numberOrNull(raw.falls_count) })

/** The answer, read raw and strict: a curve has one figure for each day, and one comparison at most is the official one. */
export function parseRunView(body: unknown): RunView {
  const raw = record(body)
  if (raw.version !== 1 || (raw.status !== 'completed' && raw.status !== 'expired')) no()
  const dates = listOrNull(raw.dates, day)
  const curve = (value: unknown) => {
    const out = list(value, number)
    return out.length === dates?.length ? out : no()
  }
  const idle = record(raw.idle_money)
  if (idle.choice !== 'none' && idle.choice !== 'central_bank' && idle.choice !== 'own_rate') no()
  const rate = idle.rate === null ? null : record(idle.rate)
  const run = raw.run === null ? null : record(raw.run)
  const runIdle = run && record(run.idle_money)
  const official = raw.official === null ? null : record(raw.official)
  const lines = list(raw.lines, (item): RunViewLine => {
    const line = record(item)
    if (line.kind !== 'fund' && line.kind !== 'cash') no()
    return {
      kind: line.kind as RunViewLine['kind'],
      symbol: line.kind === 'fund' ? text(line.symbol) : null,
      official: flag(line.official),
      quotedIn: textOrNull(line.quoted_in),
      totalReturn: numberOrNull(line.total_return),
      excessPoints: numberOrNull(line.excess_points),
      ...readFalls(line),
      equity: line.equity === null ? null : curve(line.equity),
      unavailable: missingOrNull(line.unavailable),
    }
  })
  // The official comparison is one, first, and the one the stored result names.
  const declared = lines.filter((line) => line.official)
  if (declared.length > 1 || (declared.length === 1 && (!lines[0].official || declared[0].symbol !== official?.symbol))) no()
  return {
    status: raw.status as RunView['status'],
    currency: textOrNull(raw.currency),
    stockCurrencies: listOrNull(raw.stock_currencies, text),
    against: textOrNull(raw.against),
    idleMoney: {
      choice: idle.choice as IdleChoice,
      percentAYear: numberOrNull(idle.percent_a_year),
      rate: rate && { name: text(rate.name), source: text(rate.source), attribution: textOrNull(rate.attribution ?? null), knownTo: day(rate.known_to), lowest: number(rate.lowest), highest: number(rate.highest) },
      unavailable: missingOrNull(idle.unavailable),
    },
    dates,
    run: run && {
      totalReturn: number(run.total_return),
      hitRate: numberOrNull(run.hit_rate),
      ...readFalls(run),
      equity: curve(run.equity),
      idleMoney: { averagePercent: number(runIdle!.average_percent), addsPoints: number(runIdle!.adds_points), unavailable: missingOrNull(runIdle!.unavailable) },
      unavailable: missingBy(run.unavailable),
    },
    lines,
    official: official && {
      symbol: textOrNull(official.symbol),
      quotedIn: textOrNull(official.quoted_in),
      returnBasis: text(official.return_basis),
      netReturn: numberOrNull(official.net_return),
      totalReturn: numberOrNull(official.total_return),
      excessPoints: numberOrNull(official.excess_points),
      hitRate: numberOrNull(official.hit_rate),
      unavailable: missingBy(official.unavailable),
    },
    differsFromOfficial: raw.differs_from_official === null ? null : flag(raw.differs_from_official),
    unavailable: missingBy(raw.unavailable),
  }
}

/** A 422 of the view: one of its closed reasons, or a list when a choice is not even written as one. */
export function viewRefusal(status: number, detail: unknown): RunViewAnswer | null {
  if (status !== 422) return null
  const error = isRecord(detail) ? detail.error : null
  const reason = VIEW_REFUSALS.find((known) => known === error) ?? 'choice_unreadable'
  return { outcome: 'refused', reason, official: isRecord(detail) && typeof detail.official === 'string' ? detail.official : null }
}

/* ---------- why something is missing, in words ---------- */

/** The served reason as one sentence with its own days, stock and currency. */
export function missingText(why: Missing): string {
  const { symbol, currency } = why
  const to = formatFullDay(why.knownTo)
  const from = formatFullDay(why.knownFrom)
  const money = currency ? moneyWords(currency) : null
  switch (why.reason) {
    case 'not_in_dataset': return symbol ? `This test has no prices for ${symbol}.` : reasonText(why.reason)
    case 'research_data_unavailable': return symbol ? `The prices of ${symbol} cannot be read right now.` : reasonText(why.reason)
    case 'currency_unknown': return symbol ? `The currency of ${symbol} is not known.` : reasonText(why.reason)
    case 'prices_start_after_run': return symbol && from ? `Prices of ${symbol} start on ${from}, after this test starts.` : reasonText(why.reason)
    case 'prices_end_before_run': return symbol && to ? `Prices of ${symbol} end on ${to}, before this test ends.` : reasonText(why.reason)
    case 'prices_have_a_gap': return symbol && to && from ? `Prices of ${symbol} stop between ${to} and ${from}.` : reasonText(why.reason)
    case 'no_rate': return money ? `There is no exchange rate for ${money} on ${formatFullDay(why.day) ?? 'one of the days'}.` : reasonText(why.reason)
    case 'policy_rate_not_held': return money ? `There is no central bank rate here for ${money}.` : reasonText(why.reason)
    case 'policy_rate_starts_after_run': return from ? `The central bank rate starts on ${from}, after this test starts.` : reasonText(why.reason)
    case 'policy_rate_has_a_gap': return to && from ? `The central bank rate is missing between ${to} and ${from}.` : reasonText(why.reason)
    case 'policy_rate_not_known_yet': return to ? `The central bank rate is known only to ${to}, too long before this test ends.` : reasonText(why.reason)
    default: return reasonText(why.reason)
  }
}

/* ---------- what the page draws ---------- */

/** A part that is not there: its word and its sentence. */
export type Gap = Readonly<{ word: string; detail: string }>
const gap = (why: Missing | null | undefined): Gap => ({ word: reasonWord(why?.reason), detail: why ? missingText(why) : reasonText(undefined) })

/** The stored figures the page has without the view: what it falls back to, by name. */
export type StoredFigures = Readonly<{
  value: number | null
  valueMissing: Gap
  run: number | null
  benchmark: number | null
  symbol: string | null
  dates: readonly string[]
  runSeries: readonly number[] | null
  benchmarkSeries: readonly number[] | null
  fall: number | null
  fallMissing: Gap | null
}>
export type ShownLine = Readonly<{ name: string; totalReturn: number | null; series: readonly number[] | null; fall: number | null; missing: Gap | null }>

/** Everything the headline, its bars, the chart, the falls and the table say, from one source: the view, or the stored figures. */
export type RunFigures = Readonly<{
  source: 'view' | 'stored'
  value: number | null
  valueMissing: Gap
  run: number | null
  dates: readonly string[]
  runSeries: readonly number[] | null
  fall: number | null
  fallMissing: Gap | null
  falls: Readonly<{ rows: readonly DetailEpisode[]; count: number | null }> | null
  /** The comparison the run declared; null when it declared none. */
  official: ShownLine | null
  /** One more, asked for in the address. It never takes the official one's place. */
  added: ShownLine | null
  view: RunView | null
  /** Why the view is not what is shown. */
  problem: Readonly<{ kind: 'refused'; reason: ViewRefusal; official: string | null }> | Readonly<{ kind: 'missing'; why: Missing }> | Readonly<{ kind: 'expired' }> | Readonly<{ kind: 'failed'; error: ModelLabError }> | null
}>

export const lineName = (line: Pick<RunViewLine, 'kind' | 'symbol'>): string => (line.kind === 'cash' ? 'Cash' : line.symbol!)
const shown = (line: RunViewLine): ShownLine => ({ name: lineName(line), totalReturn: line.totalReturn, series: line.equity, fall: line.worstFall, missing: line.unavailable ? gap(line.unavailable) : null })

export function runFigures(read: Readonly<{ ok: true; data: RunViewAnswer }> | Readonly<{ ok: false; error: ModelLabError }>, measure: Measure, stored: StoredFigures): RunFigures {
  const view = read.ok && read.data.outcome === 'served' ? read.data.view : null
  const run = view?.run ?? null
  if (view && run) {
    const official = view.lines.find((line) => line.official) ?? null
    const asked = view.against === null ? null : view.lines.find((line) => (view.against === 'cash' ? line.kind === 'cash' : line.symbol === view.against)) ?? null
    const [value, why] = measure.key === 'excessPoints'
      ? [official?.excessPoints ?? null, official?.unavailable ?? view.official?.unavailable.excess_points]
      : measure.key === 'hitRate' ? [run.hitRate, run.unavailable.hit_rate] : [run.totalReturn, null]
    return {
      source: 'view',
      value,
      valueMissing: gap(why),
      run: run.totalReturn,
      dates: view.dates ?? [],
      runSeries: run.equity,
      fall: run.worstFall,
      fallMissing: run.worstFall === null ? gap(run.unavailable.falls ?? run.unavailable.worst_fall) : null,
      falls: run.falls && { rows: run.falls, count: run.fallsCount },
      official: official && shown(official),
      added: asked && !asked.official ? shown(asked) : null,
      view,
      problem: null,
    }
  }
  const problem: RunFigures['problem'] = 'error' in read
    ? { kind: 'failed', error: read.error }
    : read.data.outcome === 'refused'
      ? { kind: 'refused', reason: read.data.reason, official: read.data.official }
      : view!.status === 'expired' ? { kind: 'expired' } : { kind: 'missing', why: view!.unavailable.run ?? { reason: 'not_recorded', symbol: null, currency: null, day: null, knownTo: null, knownFrom: null } }
  return {
    source: 'stored',
    value: stored.value,
    valueMissing: stored.valueMissing,
    run: stored.run,
    dates: stored.dates,
    runSeries: stored.runSeries,
    fall: stored.fall,
    fallMissing: stored.fallMissing,
    falls: null,
    official: stored.symbol === null ? null : { name: stored.symbol, totalReturn: stored.benchmark, series: stored.benchmarkSeries, fall: null, missing: null },
    added: null,
    view,
    problem,
  }
}

export function measureText(measure: Measure, value: number): string {
  return measure.unit === 'pts' ? pointsText(value) : measure.unit === 'pct' ? percentText(value) : `${Math.round(value * 100)}%`
}

/* ---------- the sentences ---------- */

const moved = (value: number) => (Math.abs(value) < 0.05 ? 'ended where it started' : `${value > 0 ? 'gained' : 'lost'} ${Math.abs(value).toFixed(1)}%`)

/** What happened, for a reader who knows nothing of models. The same figures as the bars beside it. */
export function plainSentences(figures: RunFigures, measure: Measure): readonly string[] {
  const { run, official, value } = figures
  if (run === null) return []
  return [
    ...(measure.key === 'hitRate' && value !== null ? [`Counting each stock’s held days, ${Math.round(value * 100)} in 100 gained.`] : []),
    `After costs, the run ${moved(run)}.`,
    official === null ? 'It was not compared with a fund.' : official.totalReturn === null ? '' : `${official.name} ${moved(official.totalReturn)} over the same days.`,
  ].filter(Boolean)
}

/** Which money, and what idle money earns: said on every view, whatever was chosen. */
export function moneySentences(view: RunView): readonly string[] {
  const { idleMoney: idle, run } = view
  const money = view.currency ? `In ${moneyWords(view.currency)}.` : `Each stock in its own currency${view.stockCurrencies ? `: ${view.stockCurrencies.map(moneyWords).join(' and ')}` : ''}.`
  if (!run) return [money]
  if (run.idleMoney.averagePercent < 0.05) return [money, 'All the money was invested.']
  const why = run.idleMoney.unavailable ?? idle.unavailable
  if (idle.choice !== 'none' && why) return [money, 'Idle money earns no interest here.', missingText(why)]
  return [money, idle.choice === 'none' ? 'Idle money earns no interest.' : idle.choice === 'central_bank' ? 'Idle money earns the central bank rate.' : `Idle money earns ${rateText(idle.percentAYear ?? 0)} a year.`]
}

/** In what the stored result is counted: never the reader's choice. */
export function officialBasis(view: RunView): string {
  const own = view.stockCurrencies
  const quoted = view.official?.quotedIn ?? null
  const money = own?.length === 1 && (quoted === null || quoted === own[0]) ? `in ${moneyWords(own[0])}` : 'each price in its own currency'
  return view.run && view.run.idleMoney.averagePercent < 0.05 ? money : `${money}, without interest`
}

/** The stored result beside another one: the number the lists and Compare show. */
export function officialLine(view: RunView, measure: Measure): string | null {
  const value = view.official ? { excessPoints: view.official.excessPoints, hitRate: view.official.hitRate, netReturn: view.official.netReturn }[measure.key] : null
  return value === null ? null : `Official result: ${measureText(measure, value)}, ${officialBasis(view)}.`
}

/* ---------- what each block's figures are ---------- */

/**
 * `view`: follows the choice. `official`: money or returns of the stored result. `prices`: what the
 * target asked of each stock. `none`: no money in it. A block not named here reads `official`.
 */
export type BlockMoney = 'view' | 'official' | 'prices' | 'none'
export const BLOCK_MONEY: Readonly<Record<string, BlockMoney>> = {
  'outcome.headline': 'view', 'outcome.equity': 'view', 'outcome.drawdowns': 'view', 'context.comparisons': 'view',
  'outcome.periods': 'official', 'outcome.named_episodes': 'official', 'tradability.costs': 'official', 'tradability.stress': 'official',
  'context.regimes': 'official', 'context.benchmarks': 'official', 'ranking.top_vs_bottom': 'official',
  'honesty.checks': 'official', 'honesty.check_families': 'official', 'honesty.intervals': 'official', 'honesty.chance_line': 'official',
  'honesty.seed_variance': 'official', 'honesty.hold_out': 'official', 'honesty.leakage_audit': 'official', 'honesty.envelope': 'official', 'honesty.set_results': 'official',
  'outcome.wins_losses': 'prices', 'outcome.time_to_outcome': 'prices', 'prediction.calibration': 'prices', 'prediction.predicted_vs_actual': 'prices', 'prediction.error_by_size': 'prices',
  'risk_event.falls_caught': 'prices', 'risk_event.false_alarms': 'prices', 'risk_event.warning_time': 'prices', 'risk_event.calibration': 'prices', 'ranking.rank_ic': 'prices',
  'why.importance': 'none', 'data.folds': 'none', 'data.timing': 'none', 'ranking.turnover': 'none',
}
export const blockMoney = (id: string): BlockMoney => BLOCK_MONEY[id] ?? 'official'

/** What a block of stored figures says of them while the page shows others; null when there is nothing to tell apart. */
export function blockNote(figures: Pick<RunFigures, 'view' | 'source'>, money: BlockMoney): string | null {
  if (figures.source !== 'view' || !figures.view?.differsFromOfficial) return null
  if (money === 'official') return `Official figures: ${officialBasis(figures.view)}.`
  return money === 'prices' ? 'Price moves in each stock’s own currency.' : null
}

/* ---------- the comparisons ---------- */

/** What the cash row is called: it earns what idle money earns. */
export function cashName(view: RunView): string {
  const { choice, percentAYear, unavailable } = view.idleMoney
  if (unavailable) return 'Cash'
  if (choice === 'none') return 'Cash, no interest'
  if (choice === 'own_rate') return `Cash, ${rateText(percentAYear ?? 0)} a year`
  return 'Cash, central bank rate'
}

/** The central bank rate in use: its exact name, how it moved, and to which day it is known. */
export function rateSentence(view: RunView): string | null {
  const rate = view.idleMoney.rate
  if (!rate) return null
  const between = rate.lowest === rate.highest ? rateText(rate.lowest) : `${rateText(rate.lowest)} to ${rateText(rate.highest)}`
  return `${rate.name}: ${between} a year in this test, known to ${formatFullDay(rate.knownTo)}.`
}

/** The refused choice as its entry of the state catalogue. */
export const REFUSED_STATE = {
  unsupported_currency: 'lab.run.view-currency',
  unsupported_idle_rate: 'lab.run.view-idle',
  benchmark_is_hypothesis: 'lab.run.view-against',
  choice_unreadable: 'lab.run.view-unreadable',
} as const satisfies Record<ViewRefusal, string>
