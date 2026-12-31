import type { FallsData } from './charts-time'
import type { Every } from './contract'
import { formatInstrumentDate, formatInstrumentValue, formatSignedInstrumentValue, listed } from './format'
import type { IndicatorSources } from './indicator'
import { moneyWords } from './money-words'
import { RECOUNTED_ALONE } from './recounted'
import type { InstrumentDate, InstrumentUnit, SeriesGap, SeriesPoint } from './view'

/** The falls of shares of 20% or more, and what an instrument did over each period, once `times-reader.ts` has read the backend's answer. */

export const FALLS_TITLE = 'Falls of 20% or more', RETURNS_TITLE = 'Returns by period', CHANGES_TITLE = 'Change by period'

export type Basis = 'with_dividends' | 'without_dividends' | 'front_contract' | 'month_average' | 'after_inflation' | null
/** Which line a row is of. */
export type LineOf = { basis: Basis; every: Every; title: string | null }
/** Why a row has no figure of the instrument, or none of its way back. */
export type OwnWhy = 'not_back' | 'not_below' | 'no_price' | 'zero_or_below' | 'counted_in_two_ways' | 'same_period'
export type OwnFall = LineOf & { change: number | null; unit: 'percent' | 'points'; back: string | null; monthsBack: number | null; why: OwnWhy | null }
/** `running`: it had begun when the line of the shares does, so from what high is not known. */
export type ShareFall = { from: string; low: string; running: boolean; change: number; monthsDown: number; recovered: string | null; monthsBack: number | null; own: OwnFall | null }
export type FallList = { key: string; index: { id: string; kind: string; name: string }; basis: Basis; currency: string | null; every: Every; since: string; count: number }
export type FallsNone = 'no_index' | 'index_unavailable' | 'no_value' | 'zero_or_below' | 'counted_in_two_ways'
export type TimesFalls = {
  of: 'own' | 'beside'
  missing: FallsNone | null
  list: FallList | null
  /** The newest first. */
  rows: readonly ShareFall[]
  /** The falls before the instrument had a price: when it began, and each of them. */
  before: { since: string; falls: readonly { from: string; low: string; running: boolean }[] } | null
  below: { points: readonly SeriesPoint[]; gaps: readonly SeriesGap[] } | null
}

export type Measure = 'after_inflation' | 'change' | 'points'
export type PeriodWhy = 'short' | 'no_price' | 'no_inflation' | 'zero_or_below' | 'counted_in_two_ways'
export type TimesPeriod = LineOf & { key: string; from: string | null; to: string | null; /** That of the years as published, of its home in a run of years. */ inflation: number | null; /** That of the money, over the same dates. */ inflationBetween: number | null; change: number | null; fall: number | null; level: number | null; highest: number | null; why: PeriodWhy | null }
export type TimesPeriods = {
  measure: Measure | null
  missing: 'no_value' | 'no_change' | null
  /** Whose inflation, and since when it is known. Null where no series is known. */
  inflation: { key: string; name: string; above: number; since: number | null } | null
  today: readonly TimesPeriod[]
  /** Whose inflation is taken out of a change or stands beside it: that of the money. Null where nobody says it. */
  moneyInflation: { key: string; name: string } | null
  /** The years of high inflation, the newest first. */
  runs: readonly TimesPeriod[]
  before: { since: string; runs: readonly { from: number; to: number }[] } | null
}
export type Times = { id: string; kind: string; currency: string | null; falls: TimesFalls; periods: TimesPeriods; sources: IndicatorSources }

/* ---------- Words of dates ---------- */

const monthOf = (date: string): InstrumentDate => date.slice(0, 7), yearOf = (date: string) => Number(date.slice(0, 4))
/** "Jan 2022". */
export const monthYear = (date: string) => formatInstrumentDate(monthOf(date))
/** "2022", "1973–74", "1999–2000". */
export const yearsName = (from: number, to: number) => (from === to ? `${from}` : `${from}–${Math.floor(from / 100) === Math.floor(to / 100) ? String(to).slice(2) : to}`)
export const fallName = ({ from, low }: { from: string; low: string }) => yearsName(yearOf(from), yearOf(low))
/** "Jan 2022 to Oct 2022". */
export const fallDates = ({ from, low, running = false }: { from: string; low: string; running?: boolean }) => (running ? `Already falling in ${monthYear(from)}, low in ${monthYear(low)}` : monthOf(from) === monthOf(low) ? monthYear(from) : `${monthYear(from)} to ${monthYear(low)}`)
const months = (count: number) => (count === 0 ? 'under a month' : `${count} month${count === 1 ? '' : 's'}`)
const opening = (text: string) => `${text.charAt(0).toUpperCase()}${text.slice(1)}`

/* ---------- Words of lines ---------- */

const BASIS: Readonly<Record<Exclude<Basis, null>, string>> = { with_dividends: 'with dividends', without_dividends: 'price only', front_contract: 'front contract', month_average: 'average of the month', after_inflation: 'after inflation' }
const EVERY: Readonly<Record<Every, string | null>> = { day: null, month: 'by month', quarter: 'by quarter', half_year: 'by half year', year: 'by year' }
/** What a line counts and how often: "price only, by month". Nothing for a plain price of each day. */
export const lineWords = ({ basis, every }: Pick<LineOf, 'basis' | 'every'>): string => [basis && BASIS[basis], basis !== 'month_average' && EVERY[every]].filter(Boolean).join(', ')
/**
 * What the lines of some rows are: `all` is that of the newest one, said once over them, and `of` is what another row says beside
 * its name. Two lines of one basis are told apart by their titles.
 */
export function linesOf(rows: readonly (LineOf | null)[]): { all: string; of: (row: LineOf | null) => string | null } {
  const first = rows.find((row) => row !== null) ?? null, all = first ? lineWords(first) : ''
  return { all, of: (row) => { if (!row || !first) return null; const words = lineWords(row); return words !== all ? words || 'daily price' : row.title !== first.title ? row.title : null } }
}
const inMoney = (currency: string | null) => (currency ? `in ${moneyWords(currency)}` : null)
const joined = (...parts: readonly (string | null | undefined | false)[]) => parts.filter(Boolean).join(', ')

/* ---------- Falls ---------- */

/** What the shares are called. The world's have no index of their own name on the page; any other is named, and so is a fund in the place of an index. */
export const sharesName = ({ key, index }: FallList) => (key === 'world' && index.kind !== 'fund' ? 'World shares' : index.name)
const FALLS_NONE: Readonly<Record<FallsNone, string>> = { no_index: 'No share index to compare', index_unavailable: 'Share index not available now', no_value: 'No prices', zero_or_below: 'Price at or below zero', counted_in_two_ways: RECOUNTED_ALONE }
/** A country has its own falls: without an index there is nothing to show, and not only nothing to compare. Beside others and without a list, it is the index that has no falls, and not the page's own prices. */
export function fallsNone({ of, missing, list }: Pick<TimesFalls, 'of' | 'missing' | 'list'>, kind: string): string {
  const why = missing ?? 'no_value'
  if (why === 'no_index' && kind === 'country') return NO_INDEX
  return of === 'beside' && !list && (why === 'counted_in_two_ways' || why === 'zero_or_below') ? `Share index: ${FALLS_NONE[why].charAt(0).toLowerCase()}${FALLS_NONE[why].slice(1)}` : FALLS_NONE[why]
}
const NO_INDEX = 'No main share index'

/** A country whose shares are read from a fund in dollars: what it lost and earned is in part the exchange rate's. */
export const fundNote = (list: FallList | null, what: 'falls' | 'returns') =>
  (list?.index.kind === 'fund' && list.currency === 'USD' && list.key !== 'world' && list.key !== 'country:united-states' ? `A fund priced in US dollars: its ${what} include the change of the currency.` : null)

/** What the falls are of, over them. */
export function fallsMeta({ of, list, rows }: Pick<TimesFalls, 'of' | 'rows'> & { list: FallList }, { id, name, currency }: { id: string; name: string; currency: string | null }): string {
  if (of === 'own') return opening(joined(list.index.id !== id && list.index.name, 'below the last high', lineWords(list), inMoney(list.currency)))
  const own = rows.find((row) => row.own)?.own ?? null, points = own?.unit === 'points', one = !points && currency === list.currency
  const shares = joined(sharesName(list), list.basis === 'with_dividends' && 'with dividends', !one && inMoney(list.currency)), words = linesOf(rows.map((row) => row.own)).all
  const about = joined(name, words, points ? 'in points' : !one && inMoney(currency))
  return joined(`${shares}, high to low, and ${about}${about === name ? '' : ','} over the same dates`, one && inMoney(currency))
}

/** "12 falls since 1929", "Prices in 2 of 7 falls since 1973". */
export function fallsSaid({ of, rows, before }: Pick<TimesFalls, 'of' | 'rows' | 'before'>, { count, since }: Pick<FallList, 'count' | 'since'>): string {
  const from = `since ${yearOf(since)}`
  if (!count) return `No falls of 20% or more ${from}`
  const all = `${count} fall${count === 1 ? '' : 's'} ${from}`, priced = rows.filter(({ own }) => own?.change != null).length
  return of === 'own' || (!before && priced === count) ? all : `${rows.some(({ own }) => own?.unit === 'points') ? 'Levels' : 'Prices'} in ${priced} of ${all}`
}

/** The falls of the shares themselves, as their chart draws them. */
export const fallsDrawn = ({ rows, below }: Pick<TimesFalls, 'rows' | 'below'>): FallsData => ({
  points: below?.points ?? [], gaps: below?.gaps ?? [],
  falls: rows.map(({ from, low, running, change, monthsDown, recovered, monthsBack }) => ({ key: from, label: fallName({ from, low }), dates: fallDates({ from, low, running }), running, from, low, depth: change, monthsDown, recovered, monthsBack })),
})
/** "9 months down, 15 back", and when the old high was reached again: the first price there is, of one that was running already. */
export function fallWords({ monthsDown, monthsBack, recovered, running = false }: Pick<ShareFall, 'monthsDown' | 'monthsBack' | 'recovered'> & { running?: boolean }): { length: string; back: string } {
  const back = recovered !== null && monthsBack !== null
  return { length: opening(`${months(monthsDown)} down${back ? `, ${monthsBack ? monthsBack : months(0)} back` : ''}`), back: back ? `${running ? 'First price' : 'Old high'} again ${monthYear(recovered)}` : 'Not yet back' }
}

const NO_CHANGE: Readonly<Record<Every, string>> = { day: 'High and low on one day', month: 'High and low in one month', quarter: 'High and low in one quarter', half_year: 'High and low in one half year', year: 'High and low in one year' }
/** In the place of its change over the dates of a fall. */
export const ownNone = ({ why, every, unit }: OwnFall): string => (why === 'same_period' ? NO_CHANGE[every] : why === 'zero_or_below' ? 'Price at or below zero' : why === 'counted_in_two_ways' ? RECOUNTED_ALONE : unit === 'points' ? 'No figure then' : 'No price then')
/** When it was where it had been before the fall: the month, and how long after the low of the shares. */
export function ownBack({ change, back, monthsBack, why, unit }: OwnFall): { when: string; after?: string } | null {
  if (back !== null) return { when: monthYear(back), ...(monthsBack === null ? {} : { after: `${opening(months(monthsBack))} after the low` }) }
  if (change === null) return null
  return { when: why === 'not_back' ? 'Not yet' : why === 'not_below' ? 'Was not below it' : unit === 'points' ? 'Not known' : 'Prices missing' }
}
export const ownChange = ({ change, unit }: { change: number; unit: 'percent' | 'points' }) => formatSignedInstrumentValue(change, unit === 'points' ? { kind: 'index', decimals: 2 } : WHOLE)

/** What it did not live through: how many, from when to when, and which. */
export function fallsBefore({ since, falls }: NonNullable<TimesFalls['before']>, unit: 'percent' | 'points'): { name: string; dates: string; says: string } {
  const oldest = falls[falls.length - 1]
  return { name: `${falls.length} earlier fall${falls.length === 1 ? '' : 's'}`, dates: spanWords(yearOf(oldest.from), yearOf(falls[0].low)), says: `${noneBefore(since, unit)}: not through ${listed([...falls].reverse().map(fallName), 'or')}${oldest.running ? `. Shares were already falling in ${monthYear(oldest.from)}` : ''}` }
}
const spanWords = (from: number, to: number) => (from === to ? `${from}` : `${from} to ${to}`)
const noneBefore = (since: string, unit: 'percent' | 'points') => `No ${unit === 'points' ? 'figure' : 'price'} before ${monthYear(since)}`

/* ---------- Periods ---------- */

export const WHOLE: InstrumentUnit = { kind: 'percent', decimals: 0 }
const SPAN: Readonly<Record<string, string>> = { '1Y': '1 year', '3Y': '3 years', '10Y': '10 years' }
/** "10 years", "Since 1929", "1973–82". */
export function periodName({ key, from }: Pick<TimesPeriod, 'key' | 'from'>): string {
  if (key === 'All') return from ? `Since ${yearOf(from)}` : 'All years'
  if (Object.hasOwn(SPAN, key)) return SPAN[key]
  const [first, last = first] = key.split('-').map(Number)
  return yearsName(first, last)
}
const PERIOD_NONE: Readonly<Record<PeriodWhy, string>> = { short: 'History too short', no_price: 'No price then', no_inflation: 'No inflation figure', zero_or_below: 'Price at or below zero', counted_in_two_ways: RECOUNTED_ALONE }
export const periodNone = (why: PeriodWhy | null) => PERIOD_NONE[why ?? 'no_price']
export const periodsNone = (why: 'no_value' | 'no_change', falls: FallsNone | null, kind: string) => (kind === 'country' && falls === 'no_index' ? NO_INDEX : kind === 'country' && falls === 'index_unavailable' ? FALLS_NONE[falls] : why === 'no_value' ? 'No prices' : 'No change to count')

/** What the change is and what it is counted in. A price nobody earned is no return. `of`: whose line it is, where it has another name than the page. */
export function periodsWords({ measure, today, runs }: Pick<TimesPeriods, 'today' | 'runs'> & { measure: Measure }, { kind, currency, of }: { kind: string; currency: string | null; of?: string | null }): { meta: string; change: string } {
  const all = joined(of, linesOf([...today, ...runs]).all)
  if (measure === 'points') return { meta: opening(all), change: 'Change in points' }
  if (measure === 'change') return { meta: opening(joined(all, kind !== 'currency' ? inMoney(currency) : inMoney(currency) ?? 'against a basket of currencies', kind === 'currency' && 'without interest', 'before inflation')), change: 'Change a year' }
  return { meta: opening(joined(all, inMoney(currency))), change: `${kind === 'commodity' ? 'Change' : 'Return'} a year, after inflation` }
}
/** The periods end with the newest month whose inflation is out, which is not today. */
export const todayName = (today: readonly TimesPeriod[]) => { const to = today.find((row) => row.to)?.to; return to ? `To ${monthYear(to)}` : 'To the newest month' }
export const runsName = ({ key, name, above }: NonNullable<TimesPeriods['inflation']>) => (key === 'US' ? `Years of US inflation above ${above}%` : `Years of inflation above ${above}%, ${name}`)
/** The column of inflation: whose it is, where it is not the place whose years of high inflation follow. */
export const inflationName = ({ inflation, moneyInflation: money }: Pick<TimesPeriods, 'inflation' | 'moneyInflation'>) => (!money || money.key === inflation?.key ? 'Inflation' : money.key === 'US' ? 'US inflation' : `${money.name} inflation`)
/** One place in the whole column: the inflation of a run is that of its home, and another money has its own over the same dates. */
export const inflationOf = ({ inflation, inflationBetween }: TimesPeriod, { inflation: home, moneyInflation: money }: Pick<TimesPeriods, 'inflation' | 'moneyInflation'>) => (money && money.key !== home?.key ? inflationBetween : inflation)
export const noInflation = ({ inflation, moneyInflation }: Pick<TimesPeriods, 'inflation' | 'moneyInflation'>) => (inflation ? null : moneyInflation ? 'No inflation figures for its own country.' : 'No inflation figures to compare.')
export const noRuns = ({ above, since }: NonNullable<TimesPeriods['inflation']>) => (since === null ? 'No whole year of inflation figures yet' : `No year above ${above}% since ${since}`)
/** The times of high inflation before it had a price. */
export function runsBefore({ since, runs }: NonNullable<TimesPeriods['before']>, measure: Measure): { name: string; dates: string; says: string } {
  return { name: `${runs.length} earlier time${runs.length === 1 ? '' : 's'}`, dates: spanWords(runs[runs.length - 1].from, runs[0].to), says: noneBefore(since, measure === 'points' ? 'points' : 'percent') }
}
/** The level of a figure in points: an index is a plain number, and a yield or a rate a percent. */
export const levelOf = (value: number, kind: string) => formatInstrumentValue(value, kind === 'index' ? { kind: 'index' } : { kind: 'percent', decimals: 2 })
