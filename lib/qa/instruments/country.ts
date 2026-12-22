import type { SplitPart, TreemapGroup } from '../../instruments/charts'
import type { EventLane, LaneEvent } from '../../instruments/charts-time'
import type {
  BigDays, CompanyList, CompanySet, CompanySort, CountryCalendar, CountryCompanies, CountryOverview, CountryLead, LineMark, ListedCompany, MarketFrame,
  OutsideCompany, OutsideEarners, PastRelease, ReleaseHistory, ReleaseMoves, ReturnWindow, SectorPair, SplitRow, StateRow,
} from '../../instruments/country'
import { formatInstrumentDate, formatInstrumentRange, formatInstrumentValue, formatSignedInstrumentValue } from '../../instruments/format'
import { fallWords } from '../../instruments/falls'
import type { MapIndustry } from '../../instruments/market-map'
import type { StudyMeasure, StudyView } from '../../instruments/study'
import { asKnownOn, released } from '../../instruments/known'
import { timeOf } from '../../instruments/series'
import type { Connection, InstrumentChange, InstrumentDate, InstrumentFact, InstrumentIdentity, InstrumentSeries, InstrumentUnit, InstrumentValue, RankedRow, SeriesPoint } from '../../instruments/view'
import { bankOf, decisionDays, POLICY_RATE, policyMonths, policyOn, stepsOf } from './banks'
import { boardHref } from './board'
import { FUND_NAMES, weightIn } from './companies'
import { countryFigures, countryHref, inflationPath, WORLD_VALUE, type DollarYears, type OwnMarket } from './countries'
import { beside as movesWith, changeOver, commonStart, fallsOf, latest, PRICE_CHANGE, PRICE_ONLY, RATE_CHANGE, rangesFor, standing, trendOver as trend, WITH_DIVIDENDS } from './derive'
import { rankedCompanies, type RankedCompanies } from './ranking'
import { MONEY_NAMES, readerQuote } from './reader-money'
import { EXPECTED_INFLATION, INFLATION_12M, jobsDay, PRICES_DAY, releaseDay } from './economy'
import { inflationAsOf, RELEASES } from './macro'
import { FUND_PRICE, OIL_PRICE, rateBetween } from './prices'
import { dailySeries, LAST_DAY, monthlySeries, seeded } from './seed'
import { lastDays, monthsAfter, round, valueOn } from './sums'

/**
 * Portugal and Japan as one invented world each: one market index, one set of companies, one
 * set of statistics. Whatever two blocks both say comes from the same place here. It stands in
 * for the answers a page would ask for, so it takes the reader's choices.
 */

export type CountrySlug = 'portugal' | 'japan'
/** The page-wide choices. `known` is the day the page is read as known on. */
export type CountryChoice = { currency: string; beside: string | null; known: InstrumentDate | null }

const PERCENT: InstrumentUnit = { kind: 'percent' }
/** Policy rates and yields are published to two decimals: a quarter point is 0.25, not 0.3. */
const RATE: InstrumentUnit = { kind: 'percent', decimals: 2 }
/** A policy rate before and after the day it moved: "2.25% to 2.00%". */
const rateMove = (currency: string, date: string) => [addDays(date, -1), date].map((day) => formatInstrumentValue(policyOn(currency, day)!, RATE)).join(' to ')
const DAY = 86_400_000
const isoDay = (time: number) => new Date(time).toISOString().slice(0, 10)
const addDays = (date: string, days: number) => isoDay(timeOf(date) + days * DAY)
/** That day of a month, or the Monday after when it falls on a weekend. */
function weekdayOn(year: number, month: number, day: number): string {
  const time = Date.UTC(year, month - 1, day), weekday = new Date(time).getUTCDay()
  return isoDay(time + (weekday === 6 ? 2 : weekday === 0 ? 1 : 0) * DAY)
}
const median = (values: readonly number[]) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)] ?? 0
/** `most` is for answers to a slider: a drag asks for hundreds, and only the last few are asked for again. */
function remember<A extends unknown[], T>(make: (...args: A) => T, most = Infinity): (...args: A) => T {
  const kept = new Map<string, T>()
  return (...args) => {
    const key = JSON.stringify(args)
    if (!kept.has(key)) {
      if (kept.size >= most) kept.delete(kept.keys().next().value!)
      kept.set(key, make(...args))
    }
    return kept.get(key)!
  }
}

/* ---------- Money ---------- */

/** What one unit of a country's money was worth in the reader's, by date. */
const rateOf = remember((from: string, to: string): Record<string, number> => {
  return Object.fromEntries(rateBetween(from, to).map(({ date, value }) => [date, value]))
})
const inMoney = (points: readonly SeriesPoint[], from: string, to: string, digits = 2): SeriesPoint[] => {
  if (from === to) return [...points]
  const rate = rateOf(from, to)
  return points.map(({ date, value }) => ({ date, value: round(value * rate[date], digits) }))
}

/* ---------- Releases: when each one comes out ---------- */

type ReleaseRule = { /** The bank that decides, or the figure whose days another page lists. */ dates?: 'EUR' | 'JPY' | 'USD' | 'inflation' | 'jobs'; key: string; name: string; months?: readonly number[]; day: number; /** Size of the jumps it has made, in percent. */ jump: number; afterClose?: boolean; href?: string }
/** Older decisions, before the days a bank decided on are listed one by one. */
const EIGHT = [1, 3, 4, 6, 7, 9, 10, 12] as const
const QUARTERLY = [2, 5, 8, 11] as const

const RULES: Record<CountrySlug, readonly ReleaseRule[]> = {
  portugal: [
    { key: 'ecb', dates: 'EUR', name: 'European Central Bank decision', months: EIGHT, day: 17, jump: 1.9, href: boardHref('central-bank', 'european-central-bank') },
    { key: 'us-inflation', dates: 'inflation', name: 'US inflation', day: 12, jump: 1.5, href: boardHref('macro', 'us-inflation') },
    { key: 'us-rate', dates: 'USD', name: 'Federal Reserve decision', months: EIGHT, day: 9, jump: 1.2, afterClose: true, href: boardHref('central-bank', 'federal-reserve') },
    { key: 'us-jobs', dates: 'jobs', name: 'US jobs', day: 5, jump: 0.9 },
    { key: 'inflation', name: 'Portugal inflation', day: PRICES_DAY.portugal, jump: 0.35 },
    { key: 'growth', name: 'Portugal growth', months: QUARTERLY, day: 28, jump: 0.3 },
    { key: 'jobs', name: 'Portugal unemployment', day: 17, jump: 0 },
  ],
  japan: [
    { key: 'boj', dates: 'JPY', name: 'Bank of Japan decision', months: EIGHT, day: 18, jump: 2.6, href: boardHref('central-bank', 'bank-of-japan') },
    { key: 'us-inflation', dates: 'inflation', name: 'US inflation', day: 12, jump: 1.7, afterClose: true, href: boardHref('macro', 'us-inflation') },
    { key: 'us-jobs', dates: 'jobs', name: 'US jobs', day: 5, jump: 1.6, afterClose: true },
    { key: 'us-rate', dates: 'USD', name: 'Federal Reserve decision', months: EIGHT, day: 9, jump: 1.3, afterClose: true, href: boardHref('central-bank', 'federal-reserve') },
    { key: 'survey', name: 'Tankan business survey', months: [4, 7, 10, 12], day: 1, jump: 0.7 },
    { key: 'inflation', name: 'Japan inflation', day: PRICES_DAY.japan, jump: 0.45 },
    { key: 'growth', name: 'Japan growth', months: QUARTERLY, day: 15, jump: 0.4 },
  ],
}
const datesOf = (rule: ReleaseRule, from: string, to: string): string[] => {
  const listed = rule.dates && rule.dates !== 'inflation' && rule.dates !== 'jobs' ? decisionDays(rule.dates) : []
  const dates: string[] = []
  for (let year = Number(from.slice(0, 4)); year <= Number(to.slice(0, 4)); year += 1) {
    for (const month of rule.months ?? [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]) {
      const at = `${year}-${String(month).padStart(2, '0')}`
      const date = rule.dates === 'inflation' ? releaseDay(monthsAfter(at, -1)) : rule.dates === 'jobs' ? jobsDay(at) : weekdayOn(year, month, rule.day)
      if (!(listed.length && at.slice(0, 4) >= listed[0].slice(0, 4)) && date >= from && date <= to) dates.push(date)
    }
  }
  return [...dates, ...listed.filter((date) => date >= from && date <= to)]
}

/* ---------- The market: one index a country ---------- */

type MarketSpec = {
  index: string; short: string; currency: string; money: string; exchange: string; seed: number; yields: number
  through: [string, number][]; shocks: Record<string, [number, string]>; priced: [string, number][]
}
const MARKETS: Record<CountrySlug, MarketSpec> = {
  portugal: {
    index: 'Qa Lisbon index', short: 'Portugal', currency: 'EUR', money: 'euro', exchange: 'Lisbon exchange', seed: 401, yields: 4,
    through: [['2000-01-03', 11900], ['2000-03-24', 13900], ['2002-10-09', 5200], ['2005-12-30', 8600], ['2007-07-17', 13400], ['2009-03-09', 5900], ['2009-12-31', 8400], ['2012-07-24', 4500], ['2014-04-02', 7500], ['2016-02-11', 4600], ['2018-01-23', 5700], ['2020-02-19', 5400], ['2020-03-23', 3700], ['2022-04-08', 6000], ['2024-12-31', 6400], ['2025-04-08', 6100], ['2025-12-18', 8000], [LAST_DAY, 9050]],
    priced: [['2000-01', 24], ['2002-10', 14], ['2007-07', 17], ['2009-03', 9], ['2010-01', 14], ['2012-07', 9.4], ['2014-04', 17], ['2016-02', 14], ['2018-01', 16], ['2020-03', 12], ['2021-06', 18], ['2022-10', 11], ['2024-12', 10.8], ['2026-12', 12.6]],
    shocks: { '2008-10-06': [-8.2, 'Bank rescues in Europe'], '2008-10-10': [-7.1, 'Nothing scheduled'], '2008-10-13': [9.4, 'Euro area bank guarantees'], '2010-05-10': [9.1, 'European rescue fund agreed'], '2011-08-08': [-5.1, 'US rating cut'], '2013-07-03': [-5.6, 'Ministers resigned'], '2014-07-10': [-4.6, 'A bank missed a payment'], '2016-06-24': [-6.4, 'British vote to leave'], '2020-03-12': [-9.3, 'US travel ban'], '2020-03-24': [7.2, 'US support package'], '2020-11-09': [5.2, 'Vaccine trial results'], '2025-04-04': [-5.3, 'US tariffs answered'], '2025-04-10': [4.7, 'US tariffs paused'], '2026-10-05': [2.1, 'Nothing scheduled'] },
  },
  japan: {
    index: 'Qa Tokyo index', short: 'Japan', currency: 'JPY', money: 'yen', exchange: 'Tokyo exchange', seed: 433, yields: 2.1,
    through: [['2000-01-04', 18900], ['2000-04-12', 20600], ['2003-04-28', 7700], ['2006-04-07', 17400], ['2007-07-09', 18200], ['2009-03-10', 7200], ['2010-04-05', 11200], ['2012-06-04', 8400], ['2013-05-22', 15400], ['2015-06-24', 20700], ['2016-02-12', 15200], ['2018-10-02', 24100], ['2020-02-19', 23300], ['2020-03-19', 16800], ['2021-02-16', 30200], ['2022-03-09', 25100], ['2024-07-10', 41800], ['2024-12-31', 39500], ['2025-04-07', 32600], ['2025-12-18', 48600], [LAST_DAY, 55800]],
    priced: [['2000-01', 38], ['2003-04', 17], ['2006-04', 21], ['2008-10', 11], ['2010-04', 18], ['2012-06', 11], ['2013-05', 15.6], ['2015-06', 16.8], ['2018-12', 12], ['2021-02', 19.5], ['2022-10', 12.6], ['2024-07', 17.1], ['2025-04', 13.6], ['2026-12', 17.2]],
    shocks: { '2008-10-16': [-10.2, 'Nothing scheduled'], '2008-10-14': [12.1, 'Bank rescues abroad'], '2008-10-30': [8.6, 'US rate cut'], '2011-03-14': [-6.2, 'After the earthquake'], '2011-03-15': [-9.6, 'Nuclear plant alert'], '2013-05-23': [-7.1, 'China factory survey'], '2015-09-09': [6.8, 'Nothing scheduled'], '2016-06-24': [-7.4, 'British vote to leave'], '2020-03-13': [-6.1, 'Nothing scheduled'], '2020-03-25': [7.6, 'US support package'], '2024-08-05': [-11.8, 'US jobs, a rate rise before'], '2024-08-06': [9.7, 'Nothing scheduled'], '2025-04-07': [-7.4, 'US tariffs answered'], '2025-04-10': [8.8, 'US tariffs paused'] },
  },
}

/** Daily closes in local money. Releases and shocks jump on their day and fade, so every block that measures them finds them. */
const localMarket = remember((slug: CountrySlug): SeriesPoint[] => {
  const spec = MARKETS[slug]
  const quiet = dailySeries('2000-01-04', { seed: spec.seed, noise: 0.034, memory: 0.982, decimals: 4, through: spec.through })
  const random = seeded(spec.seed + 1)
  const jumps = new Map<string, number>()
  for (const rule of RULES[slug]) {
    for (const date of datesOf(rule, '2000-01-04', LAST_DAY)) {
      const on = rule.afterClose ? weekdayAfter(date) : date
      jumps.set(on, (jumps.get(on) ?? 0) + (random() < 0.5 ? -1 : 1) * rule.jump * (0.55 + random() * 0.75))
    }
  }
  for (const [date, [size]] of Object.entries(spec.shocks)) jumps.set(date, size)
  let away = 0
  return quiet.map(({ date, value }) => {
    away = away * 0.88 + (jumps.get(date) ?? 0)
    return { date, value: round(value * (1 + away / 100), 1) }
  })
})
function weekdayAfter(date: string): string {
  const next = addDays(date, 1), weekday = new Date(timeOf(next)).getUTCDay()
  return weekday === 6 ? addDays(next, 2) : next
}

const upTo = (points: readonly SeriesPoint[], date: string | null) => (date === null ? [...points] : points.filter((point) => point.date <= date))
export const marketIn = remember((slug: CountrySlug, currency: string) => inMoney(localMarket(slug), MARKETS[slug].currency, currency, 4))

/** What a holder's money grew to when payouts went back in: one price behind both. */
function withPayments(points: readonly SeriesPoint[], yearly: number): SeriesPoint[] {
  const daily = yearly / 100 / 261
  let shares = 1
  return points.map(({ date, value }) => ({ date, value: value * (shares *= 1 + daily) }))
}

const BESIDE: Record<string, { name: string; currency: string; yields: number; through: [string, number][]; seed: number }> = {
  spain: { name: 'Spain', currency: 'EUR', yields: 3.9, seed: 461, through: [['2000-01-04', 11600], ['2002-10-09', 5500], ['2007-11-08', 15800], ['2009-03-09', 6900], ['2010-01-06', 12100], ['2012-07-24', 6000], ['2015-04-13', 11800], ['2018-01-23', 10500], ['2020-03-16', 6200], ['2024-12-31', 11600], [LAST_DAY, 17900]] },
  'united-states': { name: 'United States', currency: 'USD', yields: 1.8, seed: 463, through: [['2000-01-04', 1420], ['2002-10-09', 780], ['2007-10-09', 1560], ['2009-03-09', 690], ['2015-05-21', 2130], ['2020-02-19', 3380], ['2020-03-23', 2260], ['2021-12-31', 4760], ['2022-10-12', 3590], ['2024-12-31', 5880], [LAST_DAY, 7420]] },
  world: { name: 'World', currency: 'USD', yields: 2.2, seed: 467, through: [['2000-01-04', 1400], ['2002-10-09', 720], ['2007-10-31', 1680], ['2009-03-09', 690], ['2015-05-21', 1800], ['2020-02-12', 2430], ['2020-03-23', 1600], ['2021-12-31', 3230], ['2022-10-12', 2380], ['2024-12-31', 3710], [LAST_DAY, 4780]] },
  china: { name: 'China', currency: 'USD', yields: 2.4, seed: 479, through: [['2000-01-04', 480], ['2003-04-25', 250], ['2007-10-29', 1330], ['2008-10-27', 380], ['2015-04-27', 980], ['2018-01-26', 1020], ['2021-02-17', 1270], ['2022-10-31', 470], ['2024-12-31', 690], ['2025-12-18', 860], [LAST_DAY, 1030]] },
}
const besideMarket = remember((key: string, currency: string) => {
  const spec = BESIDE[key]
  return inMoney(dailySeries('2000-01-04', { seed: spec.seed, noise: 0.03, memory: 0.982, through: spec.through }), spec.currency, currency, 2)
})

const PRICE_TO_PROFIT = remember((slug: CountrySlug): SeriesPoint[] => monthlySeries('2000-01', { seed: MARKETS[slug].seed + 3, noise: 0.03, decimals: 1, through: MARKETS[slug].priced }, { to: '2026-12' }).map((point, index, all) => (index === all.length - 1 ? { ...point, value: countryFigures(slug).priced } : point)))

export const COUNTRY_CHOICES = {
  portugal: { own: 'EUR', codes: ['EUR', 'USD', 'GBP'], beside: [{ value: 'spain', label: 'Spain' }, { value: 'world', label: 'World' }], known: ['2024-12-31'] },
  japan: { own: 'JPY', codes: ['JPY', 'EUR', 'USD'], beside: [{ value: 'united-states', label: 'United States' }, { value: 'world', label: 'World' }], known: ['2024-12-31'] },
} as const satisfies Record<CountrySlug, { own: string; codes: readonly string[]; beside: readonly { value: string; label: string }[]; known: readonly string[] }>

const lastDay = (choice: CountryChoice) => choice.known ?? LAST_DAY

/* ---------- Band ---------- */

export function countryQuote(slug: CountrySlug, currency: string, known: string | null): { value: InstrumentValue; change: InstrumentChange | null } {
  const { currency: own, index } = MARKETS[slug]
  return readerQuote({ counts: 'level', points: upTo(localMarket(slug), known), own, reader: currency, convert: (points, reader) => inMoney(points, own, reader, 4), period: '1Y', style: PRICE_ONLY, lead: index })
}

export function countryIdentity(slug: CountrySlug): InstrumentIdentity {
  const spec = MARKETS[slug], { codes, own, known } = COUNTRY_CHOICES[slug]
  return {
    kind: 'country', name: countryFigures(slug).name, code: null, line: `Country · ${spec.money} · ${spec.exchange}`,
    ...countryQuote(slug, own, null),
    // A choice left at its default is not in the address, so it is not in `for` either.
    views: codes.flatMap((currency) => [null, ...known].map((date) => ({
      for: { ...(currency === own ? {} : { currency }), ...(date ? { known: date } : {}) }, ...countryQuote(slug, currency, date),
    }))),
  }
}

/* ---------- Overview: the return ---------- */

export const WINDOWS = [{ key: '1M', months: 1 }, { key: '3M', months: 3 }, { key: '1Y', months: 12 }, { key: '5Y', months: 60 }, { key: '10Y', months: 120 }, { key: 'All', months: Infinity }] as const
export type WindowKey = (typeof WINDOWS)[number]['key']
/** The day a window of that length begins, back from the last close: the same day the band measures its year from. */
export const windowStart = remember((key: WindowKey, known: string | null): string => {
  const points = upTo(localMarket('portugal'), known), { months } = WINDOWS.find((item) => item.key === key)!
  return changeStart(points, months)
})
function changeStart(points: readonly SeriesPoint[], months: number): string {
  if (months === Infinity) return points[0].date
  const last = latest(points).date, day = `${monthsAfter(last.slice(0, 7), -months)}-${last.slice(8)}`
  return points.find((point) => point.date >= day)!.date
}
/** The dates a reader can buy and sell on: every day of the last year, and every month's last close before it. */
export const returnDates = remember((known: string | null): readonly string[] => {
  const points = upTo(localMarket('portugal'), known), year = windowStart('1Y', known)
  const starts = WINDOWS.map((item) => windowStart(item.key, known))
  return [...new Set([...lastDays(points.filter((point) => point.date < year)).map((point) => point.date), ...starts, ...points.filter((point) => point.date >= year).map((point) => point.date)])].sort()
})
function weekdayBefore(date: string): string {
  const weekday = new Date(timeOf(date)).getUTCDay()
  return weekday === 6 ? addDays(date, -1) : weekday === 0 ? addDays(date, -2) : date
}

const START = 10_000
const wealth = remember((slug: CountrySlug, currency: string) => withPayments(marketIn(slug, currency), MARKETS[slug].yields))
const besideWealth = remember((key: string, currency: string) => withPayments(besideMarket(key, currency), BESIDE[key].yields))

/**
 * What the market's companies earn, by day: the price over the price paid for profits at each
 * year's end, joined evenly. Over a month the profits hardly move; the price paid for them does.
 */
const profitsOn = remember((slug: CountrySlug) => {
  const market = localMarket(slug), priced = new Map(PRICE_TO_PROFIT(slug).map((point) => [point.date, point.value]))
  const ends = market.filter((point, index) => index === 0 || market[index + 1]?.date.slice(0, 4) !== point.date.slice(0, 4))
    .map((point) => ({ at: timeOf(point.date), size: Math.log(point.value / priced.get(point.date.slice(0, 7))!) }))
  return (date: string) => {
    const time = timeOf(date), next = Math.max(1, ends.findIndex((end) => end.at >= time)), a = ends[next - 1], b = ends[next]
    return a.size + (b.size - a.size) * ((time - a.at) / (b.at - a.at))
  }
})

export const returnWindow = remember((slug: CountrySlug, choice: CountryChoice, from: string, to: string): ReturnWindow => {
  const { currency, beside } = choice
  const spec = MARKETS[slug], own = spec.currency
  const cut = (points: readonly SeriesPoint[], start: string, end: string, first: number) => {
    const shown = points.filter((point) => point.date >= start && point.date <= end)
    return shown.map(({ date, value }) => ({ date, value: round((value / shown[0].value) * first, 0) }))
  }
  const mine = cut(wealth(slug, currency), from, to, START)
  const series: InstrumentSeries[] = [{ key: 'mine', label: currency === own ? spec.short : `In ${MONEY_NAMES[currency]}`, points: mine }]
  if (beside) series.push({ key: 'beside', label: BESIDE[beside].name, points: cut(besideWealth(beside, currency), from, to, START) })
  if (currency !== own) series.push({ key: 'local', label: `In ${MONEY_NAMES[own]}`, points: cut(wealth(slug, own), from, to, START) })

  const at = (points: readonly SeriesPoint[], date: string) => points.find((point) => point.date >= date)!.value
  // Under a year the figures are for the whole window: a good month is not a yearly return.
  const long = timeOf(to) - timeOf(from) > 366 * DAY, years = long ? (timeOf(to) - timeOf(from)) / (365.25 * DAY) : 1
  const speed = (ratio: number) => Math.log(ratio) / years
  const market = localMarket(slug), profits = profitsOn(slug)
  const price = speed(at(market, to) / at(market, from)), paid = price - (profits(to) - profits(from)) / years
  const money = currency === own ? 0 : speed(rateOf(own, currency)[to] / rateOf(own, currency)[from])
  const whole = speed(latest(mine).value / START)
  const total = round((Math.exp(whole) - 1) * 100, 1)
  const scale = whole === 0 ? 100 : ((Math.exp(whole) - 1) * 100) / whole
  const parts: SplitPart[] = [
    { key: 'profits', name: 'Profit growth', value: round((price - paid) * scale, 1) },
    { key: 'price', name: 'Valuation', value: round(paid * scale, 1) },
    { key: 'payouts', name: 'Payouts', value: round((whole - price - money) * scale, 1) },
    ...(currency === own ? [] : [{ key: 'currency', name: 'Currency', value: round(money * scale, 1), href: boardHref('currency', own === 'JPY' ? 'japanese-yen' : 'euro') }]),
  ]
  // The largest part takes the rounding, so the parts add up as written.
  const largest = parts.reduce((most, part) => (Math.abs(part.value) > Math.abs(most.value) ? part : most))
  largest.value = round(largest.value + total - parts.reduce((sum, part) => sum + part.value, 0), 1)
  const worst = fallsOf(mine, { most: 1 }).falls[0]
  return {
    from, to, currency, series, put: START, worth: latest(mine).value, parts, fall: worst ? { depth: worst.depth, from: worst.from, low: worst.low, words: long ? fallWords(worst) : `${formatInstrumentDate(worst.from)} to ${formatInstrumentDate(worst.low)}, ${worst.recovered ? `back ${formatInstrumentDate(worst.recovered)}` : 'not back yet'}` } : null,
    total: { name: long ? 'Return a year' : 'Return', value: total },
    range: {
      key: 'window', from,
      changes: series.map((item) => ({ series: item.key, value: round((latest(item.points).value / START - 1) * 100, 2), ...WITH_DIVIDENDS, period: `since ${formatInstrumentDate(long ? from.slice(0, 7) : from)}` })),
    },
  }
}, 8)

/* ---------- Companies ---------- */

type Listed = readonly [code: string, name: string, sector: string, weight: number, home: number, paid: number]
const BANKS = 'Banks and insurance', FOOD = 'Food and household', MEDIA = 'Media and telecom', TECH = 'Technology', HEALTH = 'Health care'

const LISTED: Record<CountrySlug, { companies: readonly Listed[]; others: Record<string, [weight: number, count: number]>; /** The largest of the others by sector, for a map that names companies down to 0.3%: part of `others`, never beside them. */ smaller?: Record<string, readonly (readonly [code: string, name: string, weight: number])[]>; since: Record<string, number>; gone: readonly (readonly [code: string, name: string, sector: string, weight: number, until: number])[] }> = {
  portugal: {
    companies: [
      ['QAE', 'Qa Energia do Tejo', 'Utilities', 19.5, 41, 4.8], ['QAD', 'Qa Mercados do Douro', FOOD, 14.6, 24, 3], ['QAG', 'Qa Gás e Petróleo', 'Energy', 14.2, 38, 3.4],
      ['QAB', 'Qa Banco do Atlântico', BANKS, 13.8, 71, 5.1], ['QARV', 'Qa Renováveis do Tejo', 'Utilities', 9.6, 12, 0.8], ['QAV', 'Qa Papel do Vouga', 'Materials', 4.4, 9, 6.9],
      ['QATS', 'Qa Telecom do Sado', MEDIA, 3.6, 93, 8.4], ['QAT', 'Qa Redes do Minho', 'Utilities', 3.2, 96, 5.6], ['QARN', 'Qa Retalho do Norte', FOOD, 3.1, 88, 5.2],
      ['QACM', 'Qa Construções do Mondego', 'Industry', 2.8, 19, 3.1], ['QAPX', 'Qa Pasta e Papel', 'Materials', 2.3, 11, 4.4], ['QASJ', 'Qa Seguros do Tejo', BANKS, 2.1, 79, 5.9],
      ['QAC', 'Qa Cortiça', 'Materials', 1.9, 7, 3.6], ['QASF', 'Qa Software do Porto', TECH, 1.3, 22, 0], ['QACO', 'Qa Correios', 'Industry', 1.3, 62, 2.7],
      ['QAHA', 'Qa Hotéis do Algarve', 'Shops and leisure', 1.2, 66, 1.9], ['QACW', 'Qa Caminhos', 'Industry', 1.1, 44, 2.2],
    ],
    others: {},
    since: { QARV: 2008, QACO: 2013, QASF: 2018, QAT: 2007 },
    gone: [['QABU', 'Qa Banco do Sul', BANKS, 11.5, 2013], ['QATN', 'Qa Telecom Nacional', MEDIA, 16.5, 2014], ['QAIM', 'Qa Cimentos', 'Materials', 5.2, 2016], ['QABQ', 'Qa Banco do Norte', BANKS, 6.2, 2017]],
  },
  japan: {
    companies: [
      ['QAAI', 'Qa Motors Aichi', 'Cars and leisure', 5.1, 23, 3], ['QABM', 'Qa Bank Marunouchi', BANKS, 4.2, 52, 3.1], ['QAET', 'Qa Electronics Tokyo', TECH, 3.9, 28, 0.6],
      ['QASM', 'Qa Semiconductor Tools', TECH, 3.1, 11, 1.7], ['QAKK', 'Qa Kikai Works', 'Industry', 2.9, 38, 1.4], ['QAIH', 'Qa Investment Holdings', MEDIA, 2.8, 34, 0.5],
      ['QASX', 'Qa Shosha Trading', 'Industry', 2.6, 44, 3], ['QABO', 'Qa Bank Osaka', BANKS, 2.6, 58, 3.3], ['QASN', 'Qa Sensors', TECH, 2.4, 19, 0.7],
      ['QAGK', 'Qa Games Kyoto', TECH, 2.3, 24, 1.6], ['QATO', 'Qa Telecom Otemachi', MEDIA, 2.3, 78, 3.4], ['QARK', 'Qa Robotics Kanto', 'Industry', 2.2, 24, 1.9],
      ['QANT', 'Qa Mobile Networks Tokyo', MEDIA, 2.2, 89, 3.1], ['QAHI', 'Qa Heavy Industries', 'Industry', 2.1, 49, 1.1], ['QACY', 'Qa Clothing Yamaguchi', 'Cars and leisure', 2, 42, 1],
      ['QAIT', 'Qa Insurance Tokyo', BANKS, 1.9, 46, 3.6], ['QABK', 'Qa Bank Kanda', BANKS, 1.9, 55, 3.5], ['QASK', 'Qa Shosha Kansai', 'Industry', 1.9, 47, 3.1],
      ['QADP', 'Qa Denshi Parts', TECH, 1.8, 17, 1.8], ['QAHN', 'Qa Chemicals Shin', 'Materials', 1.7, 22, 2.2], ['QAPH', 'Qa Pharma Nihonbashi', HEALTH, 1.7, 18, 2],
      ['QATE', 'Qa Test Systems', TECH, 1.6, 8, 0.4], ['QATQ', 'Qa Tobacco', FOOD, 1.3, 33, 4.6], ['QAMH', 'Qa Motors Hamamatsu', 'Cars and leisure', 1.2, 31, 2.4],
      ['QAPO', 'Qa Pharma Osaka', HEALTH, 1.2, 11, 4.7], ['QARE', 'Qa Rail East', 'Industry', 1.1, 98, 1.9], ['QATY', 'Qa Tyres', 'Cars and leisure', 1, 21, 3.7],
      ['QAFK', 'Qa Foods Kyobashi', FOOD, 1, 38, 1.2], ['QADM', 'Qa Medical Devices', HEALTH, 0.9, 13, 1.1], ['QACV', 'Qa Convenience Stores', FOOD, 0.8, 27, 2.3],
      ['QASC', 'Qa Securities', BANKS, 0.7, 69, 4], ['QAYO', 'Qa Motors Yokohama', 'Cars and leisure', 0.7, 20, 0], ['QAKM', 'Qa Steel Kimitsu', 'Materials', 0.6, 61, 4.9],
      ['QAPM', 'Qa Property Marunouchi', 'Property', 0.6, 93, 1.5], ['QAOR', 'Qa Oil Refining', 'Energy', 0.5, 84, 3.9], ['QAPK', 'Qa Power Kansai', 'Utilities', 0.4, 99, 3.2],
    ],
    others: {
      Industry: [7.9, 341], [TECH]: [4.4, 214], 'Cars and leisure': [4, 178], [BANKS]: [3.5, 122], [HEALTH]: [3.2, 71], [FOOD]: [3.3, 98],
      Materials: [2.6, 104], [MEDIA]: [1.2, 19], Property: [1.7, 19], Utilities: [0.7, 9], Energy: [0.3, 3],
    },
    smaller: {
      Industry: [['QAEL', 'Qa Elevators', 0.5], ['QACT', 'Qa Construction Shinjuku', 0.5], ['QAME', 'Qa Marine Lines', 0.4], ['QALO', 'Qa Logistics Nagoya', 0.4], ['QABR', 'Qa Bearings', 0.3], ['QASI', 'Qa Shipyards', 0.3]],
      [TECH]: [['QAOI', 'Qa Optics', 0.5], ['QACR', 'Qa Ceramics Kyoto', 0.4], ['QAPT', 'Qa Printed Boards', 0.3]],
      'Cars and leisure': [['QAHO', 'Qa Home Centres', 0.4], ['QAST', 'Qa Seats and Brakes', 0.4], ['QATH', 'Qa Theme Parks', 0.3]],
      [BANKS]: [['QABF', 'Qa Bank Fukuoka', 0.4], ['QALE', 'Qa Leasing', 0.3]],
      [HEALTH]: [['QAHR', 'Qa Hearing and Lenses', 0.4], ['QADI', 'Qa Diagnostics Tokyo', 0.3]],
      [FOOD]: [['QABD', 'Qa Breweries', 0.4], ['QAND', 'Qa Noodles', 0.3]],
      Materials: [['QAPA', 'Qa Paper Hokkaido', 0.3], ['QANI', 'Qa Nickel Mining', 0.3]],
      Property: [['QAPE', 'Qa Property Nihonbashi', 0.4], ['QAPY', 'Qa Property Shibuya', 0.3]],
    },
    since: { QAPH: 2005, QAOR: 2010, QACV: 2005, QANT: 2018 },
    gone: [['QATW', 'Qa Televisions', TECH, 3.4, 2016], ['QACQ', 'Qa Chips and Reactors', 'Industry', 2.6, 2022], ['QABL', 'Qa Bank of Long Credit', BANKS, 1.9, 2004], ['QACF', 'Qa Consumer Finance', BANKS, 1.4, 2009]],
  },
}

const frameYears = Array.from({ length: 27 }, (_, index) => 2000 + index)
const yearEnd = (year: number) => (year === 2026 ? LAST_DAY : weekdayBefore(`${year}-12-31`))

type Valued = { code: string; name: string; sector: string; kind?: 'rest'; count?: number; now: number; /** Size by year from 1990, against 100 for the whole market today. */ path: Map<number, number>; until?: number }

/** The market at each year's end, against 1 today. */
const levelsOf = remember((slug: CountrySlug) => {
  const market = localMarket(slug), now = latest(market).value
  const levels = new Map<number, number>()
  for (const point of market) levels.set(Number(point.date.slice(0, 4)), point.value)
  return (year: number) => (levels.get(year) ?? levels.get(2000)! * Math.pow(0.95, 2000 - year)) / now
})
/** Every company's size by year. The market's own path is shared; the rest is each one's. */
const sizes = remember((slug: CountrySlug): Valued[] => {
  const { companies, others, smaller = {}, since, gone } = LISTED[slug]
  const level = levelsOf(slug)
  const path = (seed: number, weight: number, from: number, until: number, swing: number) => {
    const random = seeded(seed), values = new Map<number, number>()
    let away = 0
    for (let year = until; year >= from; year -= 1) {
      if (year < until) away = away * 0.95 + (random() - 0.5) * swing
      values.set(year, weight * (level(year) / (until === 2026 ? 1 : level(until))) * Math.exp(away))
    }
    return values
  }
  return [
    ...companies.map(([code, name, sector, weight], index) => ({ code, name, sector, now: weight, path: path(700 + index * 13 + slug.length, weight, since[code] ?? 1990, 2026, 0.62) })),
    ...Object.entries(smaller).flatMap(([sector, items], group) => items.map(([code, name, weight], index) => ({ code, name, sector, now: weight, path: path(1200 + group * 41 + index * 13, weight, 1990, 2026, 0.62) }))),
    ...Object.entries(others).map(([sector, [all, number]], index) => {
      const named = smaller[sector] ?? [], count = number - named.length, weight = round(all - named.reduce((sum, item) => sum + item[2], 0))
      return { code: `rest-${sector}`, name: 'Others', sector, kind: 'rest' as const, count, now: weight, path: path(900 + index * 11, weight, 1990, 2026, 0.2) }
    }),
    ...gone.map(([code, name, sector, weight, until], index) => ({ code, name, sector, now: 0, until, path: path(960 + index * 7, weight * level(until), 1990, until, 0.4) })),
  ]
})

const companyHref = (code: string) => `/stocks/${code}`

/** `strong` is where the full shade begins: about the upper third of the companies' returns over that long. */
export const RETURN_PERIODS = [{ key: '1Y', years: 1, period: 'in 1 year', strong: 20 }, { key: '5Y', years: 5, period: 'in 5 years', strong: 150 }, { key: '10Y', years: 10, period: 'in 10 years', strong: 300 }] as const

/** The market by sector and company at a year's end, shaded by the return that led there. */
export const marketFrame = remember((slug: CountrySlug, currency: string, date: string, periodKey: string): MarketFrame => {
  const year = Number(date.slice(0, 4)), { years } = RETURN_PERIODS.find((item) => item.key === periodKey) ?? RETURN_PERIODS[0]
  const rate = rateOf(MARKETS[slug].currency, currency)
  const rateAt = (at: number) => rate[yearEnd(Math.max(1999, at) === 1999 ? 2000 : at)] ?? 1
  const listedIn = (at: number) => sizes(slug).filter((item) => item.path.has(at) && at >= (LISTED[slug].since[item.code] ?? 0))
  const alive = listedIn(year), then = new Set(listedIn(year - years).map((item) => item.code))
  const wholeIn = (at: number) => listedIn(at).reduce((sum, item) => sum + item.path.get(at)!, 0)
  const whole = wholeIn(year), wholeThen = wholeIn(year - years)
  const share = (item: Valued) => (year === 2026 ? item.now : (item.path.get(year)! / whole) * 100)
  // A company's size is its share of the market's own path, so the map's returns come to the market's.
  const market = marketIn(slug, currency), before = `${year - years}${date.slice(4)}`, level = levelsOf(slug)
  const grown = before >= market[0].date ? valueOn(market, date) / valueOn(market, before) : ((level(year) / level(year - years)) * rateAt(year)) / rateAt(year - years)
  const gain = (items: readonly Valued[]) => {
    const both = items.filter((item) => then.has(item.code))
    if (both.length === 0) return null
    const now = both.reduce((sum, item) => sum + item.path.get(year)! / whole, 0), earlier = both.reduce((sum, item) => sum + item.path.get(year - years)! / wholeThen, 0)
    return round(((now / earlier) * grown - 1) * 100, 1)
  }
  const groups = [...new Set(alive.map((item) => item.sector))].map((sector): TreemapGroup => {
    const members = alive.filter((item) => item.sector === sector).map((item) => ({
      key: item.code, name: item.name, weight: round(share(item), 2),
      change: gain([item]),
      ...(item.kind ? { kind: item.kind, count: item.count } : { code: item.code, href: item.until ? undefined : companyHref(item.code) }),
    })).sort((a, b) => b.weight - a.weight)
    return { key: sector, name: sector, weight: round(members.reduce((sum, member) => sum + member.weight, 0), 2), change: gain(alive.filter((item) => item.sector === sector)), members }
  }).sort((a, b) => b.weight - a.weight)
  return { date, groups }
})

/** The market's value in the reader's money. */
function marketValue(slug: CountrySlug, currency: string, known: string | null): number {
  const { value } = countryFigures(slug), own = MARKETS[slug].currency, day = known ?? LAST_DAY
  const local = localMarket(slug)
  const inOwn = (value * 1e12) / rateOf(own, 'USD')[LAST_DAY]
  return inOwn * (upTo(local, known).at(-1)!.value / latest(local).value) * rateOf(own, currency)[day]
}

/** How far a share stood from today's at the end of 2024: each company's own, always the same. */
const shareThen = (key: string, share: number) => {
  if (share === 0) return 0
  const random = seeded(2100 + [...key].reduce((all, letter) => all * 3 + letter.charCodeAt(0), 0) % 9000)
  return round(Math.max(0.1, Math.min(99, share * (0.84 + random() * 0.24))), 1)
}

const worldThen = (known: string | null) => latest(upTo(besideMarket('world', 'USD'), known)).value / latest(besideMarket('world', 'USD')).value
const worldValue = (known: string | null) => WORLD_VALUE * 1e12 * worldThen(known)

/** What each listed company weighs in the market on the page's day, in percent. The ones not listed yet are left out. */
function listedOn(slug: CountrySlug, known: string | null): Listed[] {
  if (known === null) return [...LISTED[slug].companies]
  const year = Number(known.slice(0, 4)), alive = sizes(slug).filter((item) => item.path.has(year))
  const whole = alive.reduce((sum, item) => sum + item.path.get(year)!, 0), of = new Map(alive.map((item) => [item.code, (item.path.get(year)! / whole) * 100]))
  return LISTED[slug].companies.flatMap(([code, name, sector, , home, paid]): Listed[] => (of.has(code) ? [[code, name, sector, round(of.get(code)!, 2), Math.round(shareThen(code, home)), shareThen(`${code}-paid`, paid)]] : [])).sort((a, b) => b[3] - a[3])
}

/** The listed companies with their market value today, in billions of the country's own money. */
export const companiesOf = (slug: CountrySlug) => LISTED[slug].companies.map(([code, name, sector, weight]) => ({ key: code.toLowerCase(), name, sector, value: round((marketValue(slug, MARKETS[slug].currency, null) * weight) / 1e11, 1) }))

const REGIONS = ['At home', 'Europe', 'Americas', 'Asia', 'Elsewhere', 'Not disclosed'] as const
/** Where each region's part of the sales made abroad falls, before each company's own lean. */
const ABROAD: Record<CountrySlug, readonly number[]> = { portugal: [5, 3.2, 0.6, 1.4], japan: [2, 4.2, 4, 0.7] }

const salesOf = remember((slug: CountrySlug, currency: string, known: string | null) => {
  const whole = marketValue(slug, currency, known)
  return listedOn(slug, known).map(([code, name, sector, weight, home]) => {
    const random = seeded(1300 + LISTED[slug].companies.findIndex((company) => company[0] === code) * 5 + slug.length)
    // A few do not say where a part of their sales is made.
    const hidden = home < 90 && random() < 0.3 ? 4 + Math.round(random() * 14) : 0
    const away = 100 - home - hidden
    const lean = ABROAD[slug].map((part) => part * (0.25 + random() * 1.5)), all = lean.reduce((sum, part) => sum + part, 0)
    const split = lean.map((part) => round((part / all) * away, 1))
    const shares = [home, ...split, hidden]
    shares[1] = round(shares[1] + 100 - shares.reduce((sum, part) => sum + part, 0), 1)
    const money = (whole * weight * (0.45 + random() * 1.1)) / 100
    return { code, name, sector, shares, money: Math.round(money) }
  })
})

/** The day each company next reports: one rule for the table and the calendar. */
function resultsDay(slug: CountrySlug, code: string, today: string): string {
  const index = LISTED[slug].companies.findIndex((company) => company[0] === code)
  const year = Number(today.slice(0, 4)) + 1
  return slug === 'japan' ? weekdayOn(year, index % 5 === 4 ? 1 : 2, index % 5 === 4 ? 28 + (index % 3) : 3 + ((index * 5) % 11)) : weekdayOn(year, index % 3 === 2 ? 3 : 2, 4 + ((index * 7) % 22))
}

/** Foreign companies by what they sell in the country. */
const OUTSIDE: Record<CountrySlug, readonly (readonly [code: string, name: string, sector: string, based: string, share: number, money: number, value: number, paid: number])[]> = {
  // Sales here in US$ billions, market value in US$ billions.
  portugal: [
    ['QAIB', 'Qa Banco Ibérico', BANKS, 'Spain', 21.4, 2.9, 38, 5.2], ['QAGI', 'Qa Gas Ibérica', 'Energy', 'Spain', 14.8, 4.1, 29, 5.6], ['QASU', 'Qa Supermercados Iberia', FOOD, 'Spain', 12.2, 3.6, 17, 3.9],
    ['QAFO', 'Qa Fibre Networks', MEDIA, 'France', 9.6, 1.2, 9.4, 7.1], ['QAAR', 'Qa Aeroports', 'Industry', 'France', 8.9, 1.9, 62, 3.5], ['QAPR', 'Qa Parking', 'Industry', 'Germany', 7.1, 0.3, 3.1, 1.2],
    ['QAWX', 'Qa Wood Panels', 'Materials', 'Austria', 6.8, 0.4, 2.4, 2.8], ['QATC', 'Qa Tyre and Cable', 'Industry', 'Germany', 5.9, 2.2, 14, 3.4], ['QAHE', 'Qa Hotels Ibéricos', 'Shops and leisure', 'Spain', 5.2, 0.2, 2.2, 1.6],
    ['QAKL', 'Qa Kliniken Rhein', HEALTH, 'Germany', 4.4, 0.9, 11, 2.9], ['QAMR', 'Qa Motoren Rhein', 'Shops and leisure', 'Germany', 3.7, 5.2, 57, 6.4], ['QACN', 'Qa Card Network', BANKS, 'United States', 0.4, 0.1, 480, 0.6],
  ],
  japan: [
    ['QALG', 'Qa Leather Goods', 'Cars and leisure', 'France', 9.4, 8.1, 341, 2.3], ['QASG', 'Qa Slot Games', 'Cars and leisure', 'United States', 26.1, 2.2, 7.8, 1.2], ['QALI', 'Qa Life Insurance', BANKS, 'United States', 51.6, 9.8, 58, 2.2],
    ['QACE', 'Qa Chip Etching', TECH, 'United States', 9.8, 1.9, 212, 0.7], ['QAGC', 'Qa Coffee Shops', FOOD, 'United States', 7.2, 2.6, 96, 2.7], ['QAMT', 'Qa Medical Tools', HEALTH, 'United States', 6.1, 1.4, 138, 1],
    ['QAWC', 'Qa Watches', 'Cars and leisure', 'Switzerland', 8.3, 0.7, 11, 3.2], ['QAJW', 'Qa Jewellery', 'Cars and leisure', 'Switzerland', 7.9, 1.8, 108, 1.7], ['QAQ', 'Qa Fifteen Years of Quarters Inc.', TECH, 'Ireland', 6.4, 21.8, 2940, 0.4],
    ['QAIO', 'Qa Iron Ore', 'Materials', 'Australia', 10.9, 5.9, 118, 5.8], ['QAGN', 'Qa Liquid Gas', 'Energy', 'Australia', 31.2, 4, 29, 6.6], ['QACZ', 'Qa Copper Mines', 'Materials', 'Chile', 12.7, 1, 34, 2.9],
    ['QAPZ', 'Qa Phones', TECH, 'United States', 6.8, 27.4, 3810, 0.4], ['QABW', 'Qa Business Software', TECH, 'United States', 8.6, 3.2, 251, 0.6],
  ],
}

/** The same on the page's day. */
const outsideOn = (slug: CountrySlug, known: string | null) => (known === null ? OUTSIDE[slug] : OUTSIDE[slug].map(([code, name, sector, based, share, money, value, paid]) => {
  const then = shareThen(code, share)
  return [code, name, sector, based, then, round(money * (then / share) * 0.92, 2), value * worldThen(known), shareThen(`${code}-paid`, paid)] as const
}))

export const outsideEarners = remember((slug: CountrySlug, choice: CountryChoice, sector: string): OutsideEarners => {
  const all = outsideOn(slug, choice.known), rate = rateOf('USD', choice.currency)[lastDay(choice)]
  const largest = Math.max(...all.map((row) => row[6]))
  const rows = all.filter((row) => sector === 'All' || row[2] === sector).map(([code, name, kind, based, share, money, value]): OutsideCompany => ({
    key: code, name, href: companyHref(code), sector: kind, based, share, money: Math.round(money * 1e9 * rate), value: Math.round(value * 1e9 * rate), size: round(value / largest, 4),
  })).sort((a, b) => b.money - a.money)
  return { rows, sectors: [...new Set(all.map((row) => row[2]))].sort() }
})

/** How many rows a reader without a paid plan sees; the others are counted and never sent. */
export const FREE_ROWS = 20

export const companyList = remember((slug: CountrySlug, choice: CountryChoice, set: CompanySet, sector: string, sort: CompanySort): CompanyList => {
  const whole = marketValue(slug, choice.currency, choice.known), today = lastDay(choice), rate = rateOf('USD', choice.currency)[today]
  const based: ListedCompany[] = listedOn(slug, choice.known).map(([code, name, kind, weight, home, paid]) => ({
    key: code, name, href: companyHref(code), sector: kind, value: (whole * weight) / 100, salesHere: home, dividendYield: paid, nextResults: resultsDay(slug, code, today),
  }))
  const outside: ListedCompany[] = outsideOn(slug, choice.known).map(([code, name, kind, country, share, , value, paid], index) => ({
    key: code, name, href: companyHref(code), sector: kind, based: country, value: value * 1e9 * rate, salesHere: share, dividendYield: paid,
    nextResults: index % 6 === 5 ? null : weekdayOn(Number(today.slice(0, 4)) + 1, 2, 2 + ((index * 5) % 24)),
  }))
  // Two of them are listed elsewhere, and two from outside are listed here.
  const elsewhere = slug === 'portugal' ? ['QARV'] : ['QAPO']
  const rows = set === 'based' ? based : set === 'listed' ? [...based.filter((row) => !elsewhere.includes(row.key)), ...outside.slice(0, 2)] : outside
  const kept = rows.filter((row) => sector === 'All' || row.sector === sector)
  const value = (row: ListedCompany) => (sort === 'nextResults' ? (row.nextResults === null ? -Infinity : -timeOf(row.nextResults)) : row[sort] ?? -Infinity)
  const more = set === 'earns' ? 0 : Object.entries(LISTED[slug].others).reduce((sum, [name, [, count]]) => (sector === 'All' || name === sector ? sum + count : sum), 0)
  return {
    rows: [...kept].sort((a, b) => value(b) - value(a) || b.value - a.value).slice(0, FREE_ROWS), total: kept.length + more,
    sectors: [...new Set(rows.map((row) => row.sector))].sort(), largest: Math.max(...rows.map((row) => row.value)),
  }
})

const OWNERS = ['State', 'Families and companies', 'Home funds', 'Foreign funds', 'Everyone else'] as const
const HELD: Record<string, readonly number[]> = {
  portugal: [4.1, 34.6, 6.8, 38.9, 15.6], japan: [3.2, 24.8, 28.3, 31.8, 11.9], spain: [2.6, 27.4, 7.9, 48.2, 13.9], 'united-states': [0.4, 7.1, 68.4, 16.8, 7.3], world: [9.6, 17.9, 39.2, 18.7, 14.6],
  QAE: [0, 28.4, 5.1, 54.2, 12.3], QAD: [0, 56.1, 2.9, 30.8, 10.2], QAG: [8.2, 36.5, 5.4, 39.6, 10.3], QAB: [0, 49.8, 4.2, 31.4, 14.6], QARV: [0, 71.2, 2.6, 21.3, 4.9],
  QAAI: [0, 27.3, 31.1, 24.9, 16.7], QABM: [0, 8.4, 33.6, 36.2, 21.8], QAET: [0, 1.2, 27.7, 57.4, 13.7], QASM: [0, 3.1, 33.4, 41.9, 21.6], QAKK: [0, 5.4, 34.2, 44.1, 16.3],
}

/** Who held it on the page's day. The largest holder takes the rounding. */
function heldOn(key: string, known: string | null): readonly number[] {
  if (known === null) return HELD[key]
  const then = HELD[key].map((share, index) => shareThen(`${key}-${index}`, share)), all = then.reduce((sum, share) => sum + share, 0)
  const shares = then.map((share) => round((share / all) * 100, 1)), most = shares.indexOf(Math.max(...shares))
  shares[most] = round(shares[most] + 100 - shares.reduce((sum, share) => sum + share, 0), 1)
  return shares
}

const SPREAD_BESIDE: Record<string, [string, number][]> = {
  spain: [['2000-12', 74], ['2008-12', 79], ['2016-12', 71], ['2026-12', 73]], 'united-states': [['2000-12', 25], ['2008-12', 21], ['2015-12', 18], ['2021-12', 30], ['2026-12', 38]], world: [['2000-12', 17], ['2008-12', 12], ['2015-12', 10], ['2026-12', 25]],
}

const amountsOf = (shares: readonly number[], money: number) => shares.map((share) => Math.round((money * share) / 100))

export const countryCompanies = remember((slug: CountrySlug, choice: CountryChoice): CountryCompanies => {
  const { currency, beside, known } = choice
  const dates = frameYears.map(yearEnd).filter((date) => known === null || date <= known)
  const topShare = (count: number): SeriesPoint[] => dates.map((date) => {
    const weights = marketFrame(slug, currency, date, '1Y').groups.flatMap((group) => group.members.filter((member) => !member.kind).map((member) => member.weight)).sort((a, b) => b - a)
    return { date, value: round(weights.slice(0, count).reduce((sum, weight) => sum + weight, 0), 1) }
  })
  const lines: InstrumentSeries[] = beside
    ? [
      { key: 'ten', label: `Top 10, ${MARKETS[slug].short}`, points: topShare(10) },
      { key: 'beside', label: `Top 10, ${BESIDE[beside].name}`, points: dates.map((date) => ({ date, value: monthlySeries('2000-12', { seed: 83, noise: 0.02, decimals: 1, through: SPREAD_BESIDE[beside] }, { to: '2026-12' }).find((point) => point.date === date.slice(0, 7))!.value })) },
    ]
    : [{ key: 'ten', label: 'Top 10', points: topShare(10) }, { key: 'five', label: 'Top 5', points: topShare(5) }, { key: 'one', label: 'Largest', points: topShare(1) }]
  const sales = salesOf(slug, currency, known)
  const all = sales.reduce((sum, item) => sum + item.money, 0)
  const whole = REGIONS.map((_, region) => round(sales.reduce((sum, item) => sum + item.shares[region] * item.money, 0) / all, 1))
  whole[0] = round(whole[0] + 100 - whole.reduce((sum, part) => sum + part, 0), 1)
  const named = listedOn(slug, known).filter(([code]) => HELD[code])
  return {
    dates, regions: REGIONS, salesYear: known ? '2023' : '2025',
    earned: [
      { key: 'whole', name: slug === 'japan' ? 'These companies' : 'All companies', shares: whole, money: all, amounts: amountsOf(whole, all), whole: true },
      ...sales.slice(0, 20).map((item): SplitRow => ({ key: item.code, name: item.name, href: companyHref(item.code), basis: item.sector, shares: item.shares, money: item.money, amounts: amountsOf(item.shares, item.money) })),
    ],
    concentration: { series: lines, ranges: rangesFor(lines, ['5Y', '10Y', 'All'], { unit: 'points', tone: 'neutral', decimals: 1 }) },
    owners: {
      parts: OWNERS, date: known ? '2024-06' : '2026-06',
      rows: [
        { key: slug, name: 'Whole market', shares: heldOn(slug, known), whole: true },
        ...(beside ? [{ key: beside, name: BESIDE[beside].name, shares: heldOn(beside, known), whole: true }] : []),
        ...named.slice(0, 5).map(([code, name]): SplitRow => ({ key: code, name, href: companyHref(code), shares: heldOn(code, known) })),
      ],
    },
  }
})

/* ---------- The state of the country ---------- */

type Statistic = 'growth' | 'inflation' | 'unemployment' | 'policy' | 'tenYear' | 'debt'
const STATISTICS: Record<CountrySlug, Record<Exclude<Statistic, 'inflation' | 'policy'>, [string, number][]>> = {
  portugal: {
    growth: [['2000-03', 4.2], ['2003-06', -1.6], ['2007-03', 2.9], ['2009-03', -4.2], ['2010-06', 2], ['2012-12', -4.4], ['2015-06', 1.8], ['2017-06', 3.4], ['2019-12', 2.8], ['2020-06', -15.4], ['2021-06', 14.8], ['2022-12', 3.4], ['2024-12', 2.4], ['2026-09', 1.9]],
    unemployment: [['2000-01', 4.6], ['2004-01', 6.9], ['2008-06', 8.6], ['2013-01', 17.6], ['2016-12', 10.4], ['2019-12', 6.7], ['2020-08', 8.2], ['2024-12', 6.5], ['2026-11', 6.1]],
    tenYear: [['2000-01', 5.7], ['2005-09', 3.2], ['2008-06', 4.9], ['2010-03', 4.3], ['2012-01', 13.8], ['2014-12', 2.8], ['2017-02', 4], ['2019-12', 0.4], ['2021-07', 0.3], ['2023-10', 3.7], ['2024-12', 2.8], ['2026-11', 3.1]],
    debt: [['2000-03', 54], ['2007-12', 73], ['2010-12', 100], ['2014-06', 133], ['2019-12', 117], ['2021-03', 139], ['2024-12', 96.4], ['2026-09', 92]],
  },
  japan: {
    growth: [['2000-03', 2.6], ['2001-12', -1.4], ['2004-03', 3.1], ['2007-03', 1.9], ['2009-03', -8.9], ['2010-09', 5.6], ['2011-06', -1.4], ['2013-12', 2.8], ['2014-06', -0.1], ['2017-09', 2.1], ['2020-06', -10], ['2021-06', 7.8], ['2023-06', 2], ['2024-12', 0.7], ['2026-09', 0.7]],
    unemployment: [['2000-01', 4.8], ['2002-08', 5.5], ['2007-07', 3.6], ['2009-07', 5.5], ['2014-12', 3.4], ['2019-12', 2.2], ['2020-10', 3.1], ['2024-12', 2.4], ['2026-11', 2.6]],
    tenYear: [['2000-01', 1.7], ['2003-06', 0.5], ['2006-05', 2], ['2008-06', 1.7], ['2012-12', 0.8], ['2016-07', -0.2], ['2018-10', 0.2], ['2021-12', 0.1], ['2023-10', 0.9], ['2024-12', 1.1], ['2026-11', 2]],
    debt: [['2000-03', 132], ['2007-12', 173], ['2012-12', 226], ['2019-12', 236], ['2021-03', 259], ['2024-12', 243.8], ['2026-09', 232]],
  },
}
const QUARTER_ENDS = ['03', '06', '09', '12']

export const statistic = remember((slug: CountrySlug, key: Statistic): SeriesPoint[] => {
  if (key === 'policy') return policyMonths(MARKETS[slug].currency, '2000-01')
  if (key === 'inflation') return inflationPath(slug)!
  const quarterly = key === 'growth' || key === 'debt'
  const points = monthlySeries('2000-01', { seed: MARKETS[slug].seed + key.length * 7, absolute: true, decimals: key === 'tenYear' ? 2 : 1, noise: key === 'debt' ? 0.8 : key === 'growth' ? 0.35 : 0.14, through: STATISTICS[slug][key] }, { to: quarterly ? '2026-09' : '2026-11' })
    .filter((point) => !quarterly || QUARTER_ENDS.includes(point.date.slice(5)))
  const now = countryFigures(slug)[key]
  return points.map((point, index) => (index === points.length - 1 && now !== null ? { ...point, value: now } : point))
})
/** The day a period's figure comes out; a rate in force is known when its month ends. */
const OUT_ON: Partial<Record<Statistic, { months: number; rule: string; day: number }>> = { growth: { months: 2, rule: 'growth', day: 28 }, debt: { months: 3, rule: '', day: 15 }, inflation: { months: 1, rule: 'inflation', day: 17 }, unemployment: { months: 1, rule: 'jobs', day: 17 } }
const outOn = (slug: CountrySlug, key: Statistic, period: string): string | undefined => {
  const out = OUT_ON[key]
  if (!out) return undefined
  const month = monthsAfter(period, out.months)
  return weekdayOn(Number(month.slice(0, 4)), Number(month.slice(5)), RULES[slug].find((rule) => rule.key === out.rule)?.day ?? out.day)
}

/** The figures as they stood on a day: the last one out by then, before later revisions. */
function asKnown(slug: CountrySlug, key: Statistic, known: string | null): SeriesPoint[] {
  const points = outOn(slug, key, '2026-01') ? released(statistic(slug, key), (period) => outOn(slug, key, period)!) : statistic(slug, key)
  // Growth and debt are corrected when the next quarter comes out. Today's figure is not corrected yet.
  const revised = key === 'growth' ? -0.3 : key === 'debt' ? 1.4 : 0
  const values = new Map(points.map((point) => [point.date, point.value]))
  const printings = (period: string) => [{ on: outOn(slug, key, period)!, value: round(values.get(period)! + revised, 1) }, { on: outOn(slug, key, monthsAfter(period, 3))!, value: values.get(period)! }]
  return asKnownOn(points, known ?? LAST_DAY, known && revised ? printings : undefined)
}

const STATE: readonly { key: Statistic; name: string; slug: string; kind: 'macro' | 'central-bank' | 'yields' }[] = [
  { key: 'growth', name: 'Growth', slug: 'growth', kind: 'macro' }, { key: 'inflation', name: 'Inflation', slug: 'inflation', kind: 'macro' }, { key: 'unemployment', name: 'Unemployment', slug: 'unemployment', kind: 'macro' },
  { key: 'policy', name: 'Policy rate', slug: '', kind: 'central-bank' }, { key: 'tenYear', name: '10-year yield', slug: '', kind: 'yields' }, { key: 'debt', name: 'Public debt', slug: 'public-debt', kind: 'macro' },
]
/** How far the country beside stood from its figure of today, at the end of 2024. */
const BEFORE: Record<Statistic, number> = { growth: 0.6, inflation: 0.4, unemployment: 0.5, policy: 0.9, tenYear: 0.2, debt: 1.8 }

function stateRows(slug: CountrySlug, { beside, known }: CountryChoice): StateRow[] {
  const bank = slug === 'portugal' ? 'european-central-bank' : 'bank-of-japan'
  return STATE.map(({ key, name, slug: page, kind }) => {
    const points = asKnown(slug, key, known), now = latest(points)
    const recent = points.filter((point) => point.date >= monthsAfter(now.date, -240)).map((point) => point.value)
    const sorted = [...recent].sort((a, b) => a - b), at = (share: number) => sorted[Math.round((sorted.length - 1) * share)]
    const other = beside ? countryFigures(beside)[key] : null
    return {
      key, name, value: now.value, date: key === 'policy' || key === 'tenYear' ? known ?? LAST_DAY : now.date, unit: key === 'policy' || key === 'tenYear' ? RATE : PERCENT,
      href: boardHref(kind, kind === 'macro' ? `${slug}-${page}` : kind === 'yields' ? slug : bank),
      ...(slug === 'portugal' && key === 'policy' ? { shared: 'euro area' } : {}),
      low: sorted[0], high: sorted.at(-1)!, middle: [at(0.25), at(0.75)] as const,
      ...(beside ? { beside: { name: BESIDE[beside].name, value: other === null ? null : round(other + (known ? BEFORE[key] : 0), key === 'policy' || key === 'tenYear' ? 2 : 1) } } : {}),
    }
  })
}

/* ---------- Overview: the rest ---------- */

const OUTPUT: Record<CountrySlug, Record<string, number>> = {
  portugal: { 'State, schools, hospitals': 19.5, 'Shops and leisure': 19, Industry: 17, Property: 12.5, [FOOD]: 7, [BANKS]: 5, Materials: 5, [TECH]: 4, [HEALTH]: 3.7, [MEDIA]: 3.5, Utilities: 3, Energy: 0.8 },
  japan: { Industry: 22, 'State, schools, hospitals': 20.5, 'Cars and leisure': 14.5, Property: 12, [FOOD]: 8, [TECH]: 5, [BANKS]: 4.5, Materials: 4, [MEDIA]: 3.8, Utilities: 2.8, [HEALTH]: 2.3, Energy: 0.6 },
}
/** Profit for each unit of market value, against the market's own. */
const PROFITS: Record<string, number> = { [BANKS]: 1.65, Energy: 1.5, Utilities: 0.8, [TECH]: 0.55, [FOOD]: 0.72, Industry: 1.02, 'Cars and leisure': 1.2, [HEALTH]: 0.7, Materials: 1.1, [MEDIA]: 0.95 }

function sectorPairs(slug: CountrySlug, choice: CountryChoice, by: 'value' | 'profit'): SectorPair[] {
  const market = new Map(marketFrame(slug, choice.currency, choice.known ? '2024-12-31' : LAST_DAY, '1Y').groups.map((group) => [group.name, group.weight * (by === 'profit' ? PROFITS[group.name] ?? 1 : 1)]))
  const whole = [...market.values()].reduce((sum, weight) => sum + weight, 0)
  const names = [...new Set([...Object.keys(OUTPUT[slug]), ...market.keys()])]
  const pairs = names.map((name) => ({ key: name, name, market: round(((market.get(name) ?? 0) / whole) * 100, 1), output: OUTPUT[slug][name] ?? 0 }))
  const largest = pairs.reduce((most, pair) => (pair.market > most.market ? pair : most))
  largest.market = round(largest.market + 100 - pairs.reduce((sum, pair) => sum + pair.market, 0), 1)
  return pairs.map((pair) => ({ ...pair, gap: round(pair.market - pair.output, 1) })).sort((a, b) => b.gap - a.gap)
}

type Tie = readonly [key: string, name: string, href: string | undefined, threeMonths: number, year: number, fiveYears: number, steady: number]
const TIES: Record<CountrySlug, readonly Tie[]> = {
  portugal: [
    ['spain', 'Spain, largest customer', undefined, 0.8, 0.8, 0.8, 0.08], ['world', 'World stocks', boardHref('fund', 'qawld'), 0.5, 0.6, 0.6, 0.18], ['oil', 'Crude oil', boardHref('commodity', 'crude-oil'), 0.1, 0.3, 0.4, 0.34],
    ['copper', 'Copper', boardHref('commodity', 'copper'), 0.2, 0.3, 0.3, 0.2], ['us10', 'US 10-year yield', boardHref('yields', 'united-states'), -0.3, -0.1, 0.1, 0.4], ['dollar', 'US dollar', boardHref('currency', 'us-dollar'), -0.1, -0.2, -0.3, 0.22],
  ],
  japan: [
    ['dollar', 'US dollar against the yen', boardHref('currency', 'japanese-yen'), 0.4, 0.6, 0.5, 0.42], ['world', 'World stocks', boardHref('fund', 'qawld'), 0.6, 0.6, 0.6, 0.12], ['chips', 'Chip makers', undefined, 0.7, 0.5, 0.5, 0.26],
    ['us10', 'US 10-year yield', boardHref('yields', 'united-states'), 0.1, 0.3, 0.3, 0.38], ['china', 'China, largest customer', undefined, 0.2, 0.3, 0.3, 0.2], ['oil', 'Crude oil', boardHref('commodity', 'crude-oil'), -0.2, -0.1, 0.1, 0.3],
  ],
}
function links(slug: CountrySlug, known: string | null): CountryOverview['links'] {
  const rows = (pick: (tie: Tie) => number) => TIES[slug].map((tie, index): RankedRow => {
    const [key, name, href, , year, five, steady] = tie
    // The link over one year, through five: it wanders around its middle and ends where it stands.
    const random = seeded(1500 + index * 9 + slug.length + (known ? 40 : 0))
    const end = known ? round(five, 1) : year
    const mini = Array.from({ length: 21 }, (_, step) => round(Math.max(-0.95, Math.min(0.95, five + (end - five) * (step / 20) + (step === 20 ? 0 : (random() - 0.5) * 2 * steady))), 2))
    return { key, name, href, value: known ? five : pick(tie), mini }
  }).sort((a, b) => Math.abs(b.value!) - Math.abs(a.value!))
  return [{ key: '3M', label: '3 months', rows: rows((tie) => tie[3]) }, { key: '1Y', label: '1 year', rows: rows((tie) => tie[4]) }, { key: '5Y', label: '5 years', rows: rows((tie) => tie[5]) }]
}

const CHANGED: Record<CountrySlug, { now: readonly Omit<LineMark, 'key'>[]; before: readonly Omit<LineMark, 'key'>[] }> = {
  portugal: {
    now: [
      { date: '2026-09-23', title: 'Growth revised', figure: '1.7% to 1.9%', href: boardHref('macro', 'portugal-growth') },
      { date: '2026-10-09', title: 'Credit rating raised', figure: 'A to A+' },
      { date: '2026-10-29', title: 'Policy rate cut', figure: rateMove('EUR', '2026-10-29'), href: boardHref('central-bank', 'european-central-bank') },
      { date: '2026-11-16', title: 'Qa Hotéis do Algarve joined', figure: '1.2% of the market', href: '/stocks/QAHA' },
      { date: '2026-12-10', title: 'Debt forecast lowered', figure: '91% to 89% in 2027', href: boardHref('macro', 'portugal-public-debt') },
    ],
    before: [
      { date: '2024-10-10', title: 'State budget presented', figure: '0.3% surplus' }, { date: '2024-10-17', title: 'Policy rate cut', figure: rateMove('EUR', '2024-10-17'), href: boardHref('central-bank', 'european-central-bank') },
      { date: '2024-11-15', title: 'Credit rating raised', figure: 'A− to A' }, { date: '2024-11-29', title: 'Growth revised', figure: '1.9% to 2.1%', href: boardHref('macro', 'portugal-growth') }, { date: '2024-12-12', title: 'Policy rate cut', figure: rateMove('EUR', '2024-12-12'), href: boardHref('central-bank', 'european-central-bank') },
    ],
  },
  japan: {
    now: [
      { date: '2026-09-28', title: 'Qa Test Systems moved up', figure: '1.2% to 1.6% of the market', href: '/stocks/QATE' },
      { date: '2026-10-30', title: 'Policy rate raised', figure: rateMove('JPY', '2026-10-30'), href: boardHref('central-bank', 'bank-of-japan') },
      { date: '2026-11-16', title: 'Growth revised', figure: '0.9% to 0.7%', href: boardHref('macro', 'japan-growth') },
      { date: '2026-11-30', title: 'Spending package agreed', figure: '2.4% of output' },
      { date: '2026-12-14', title: 'Rating outlook raised', figure: 'Stable to positive' },
    ],
    before: [
      { date: '2024-10-07', title: 'Wages revised', figure: '2.8% to 3.0%' }, { date: '2024-10-28', title: 'Lower house election', figure: 'No majority' }, { date: '2024-11-15', title: 'Growth published', figure: '0.6%', href: boardHref('macro', 'japan-growth') },
      { date: '2024-11-22', title: 'Spending package agreed', figure: '3.4% of output' }, { date: '2024-12-19', title: 'Policy rate held', figure: formatInstrumentValue(policyOn('JPY', '2024-12-19')!, RATE), href: boardHref('central-bank', 'bank-of-japan') },
    ],
  },
}

export const tieOf = (slug: CountrySlug, key: string, known: string | null = null): number => TIES[slug].find((tie) => tie[0] === key)![known ? 5 : 4]
/** The countries around Portugal: what ties them, the link of the two markets over one year, and the market's last 12 months now and at the end of 2024, in its own money. Null where the site holds the market itself. */
const AROUND_PORTUGAL: readonly (readonly [slug: string, name: string, group: string, basis: string, tie: number, year: readonly [now: number, before: number] | null])[] = [
  ['italy', 'Italy', 'Europe', 'buys 4% of its exports', 0.8, [18.1, 12.4]], ['france', 'France', 'Europe', 'buys 13% of its exports', 0.7, [9.7, -2.6]], ['germany', 'Germany', 'Europe', 'buys 11% of its exports', 0.6, [15.2, 17.9]],
  ['united-kingdom', 'United Kingdom', 'Europe', 'buys 5% of its exports', 0.6, [11.4, 5.3]], ['greece', 'Greece', 'Europe', 'its yields move together', 0.5, [24.6, 12.8]], ['netherlands', 'Netherlands', 'Europe', 'sells it 5% of its imports', 0.5, [7.9, 10.6]],
  ['united-states', 'United States', 'Americas', 'buys 7% of its exports', 0.5, null], ['brazil', 'Brazil', 'Americas', 'sells it crude oil', 0.4, [6.3, -9.8]], ['canada', 'Canada', 'Americas', 'trades little with it', 0.4, [10.8, 16.7]],
  ['japan', 'Japan', 'Asia and Pacific', 'trades little with it', 0.3, null], ['china', 'China', 'Asia and Pacific', 'sells it 5% of its imports', 0.2, null], ['india', 'India', 'Asia and Pacific', 'trades little with it', 0.2, [8.8, 11.2]],
]

/** Each company and industry of the market with its last 12 months, for the market's map. */
export const countryMap = remember((slug: CountrySlug, { currency, known }: CountryChoice): { value: string; industries: MapIndustry[] } => {
  const whole = marketValue(slug, currency, known), worth = (weight: number) => formatInstrumentValue((whole * weight) / 100, { kind: 'money-compact', currency })
  const market = marketIn(slug, currency), year = (value: number | null | undefined) => (value === null || value === undefined ? undefined : { value, period: 'in 1 year', ...PRICE_ONLY })
  return {
    value: worth(100),
    industries: marketFrame(slug, currency, known ? '2024-12-31' : LAST_DAY, '1Y').groups.map((group, index): MapIndustry => ({
      key: group.key, name: group.name, weight: group.weight, value: worth(group.weight), change: year(group.change),
      smaller: group.members.reduce((sum, member) => sum + (member.kind ? member.count ?? 0 : 0), 0),
      companies: group.members.filter((member) => !member.kind).map((member, at) => ({
        key: member.key, name: member.name, href: member.href, weight: member.weight, value: worth(member.weight), change: year(member.change),
        mini: member.change === null || member.change === undefined ? undefined : movesWith(market, 0.5, member.change, 300 + index * 20 + at, PRICE_ONLY).mini,
      })),
    })),
  }
})

const HREF = { euro: boardHref('currency', 'euro'), oil: boardHref('commodity', 'crude-oil'), fund: boardHref('fund', 'qawld') }

/** A past page leaves out the ones that rest on today's weights and shares. */
const connections = (slug: CountrySlug, choice: CountryChoice) => connectionsOf(slug, choice).filter(({ basis }) => choice.known === null || !/\d/.test(basis))
function connectionsOf(slug: CountrySlug, { currency, known }: CountryChoice): Connection[] {
  const spec = MARKETS[slug], against = currency === spec.currency ? 'USD' : currency, itsMoney = `its currency, in ${MONEY_NAMES[against]}`, tenYear = statistic(slug, 'tenYear')
  const trendOver = (points: readonly SeriesPoint[], range: '1Y', shown: Parameters<typeof trend>[2]) => trend(upTo(points, known), range, shown)
  const oil = { key: 'oil', kind: 'commodity' as const, name: 'Crude oil', href: HREF.oil, ...trendOver(OIL_PRICE, '1Y', PRICE_CHANGE) }
  const fund = { key: 'fund', kind: 'fund' as const, name: FUND_NAMES.QAWLD, href: HREF.fund, ...trendOver(FUND_PRICE, '1Y', PRICE_CHANGE) }
  const yields = { key: 'yields', kind: 'yields' as const, name: `${spec.short} yields`, href: boardHref('yields', slug), basis: 'what its state pays to borrow', ...trendOver(tenYear, '1Y', RATE_CHANGE) }
  if (slug === 'portugal') {
    return [
      { key: 'spain', kind: 'country', name: 'Spain', group: 'Europe', href: boardHref('country', 'spain'), basis: 'buys 26% of its exports', ...trendOver(besideMarket('spain', 'EUR'), '1Y', PRICE_CHANGE), tie: tieOf(slug, 'spain', known) },
      ...AROUND_PORTUGAL.map(([key, name, group, basis, tie, year], index): Connection => ({
        key, kind: 'country', name, group, href: boardHref('country', key), basis, tie,
        ...(year ? movesWith(upTo(marketIn(slug, MARKETS[slug].currency), known), tie, year[known ? 1 : 0], 72 + index) : trendOver(key in MARKETS ? localMarket(key as CountrySlug) : besideMarket(key, BESIDE[key].currency), '1Y', PRICE_CHANGE)),
      })),
    ]
  }
  return [
    { ...fund, basis: `${weightIn('japan')}% of its weight is here` },
    { key: 'yen', kind: 'currency', name: 'Japanese yen', href: boardHref('currency', 'japanese-yen'), basis: itsMoney, ...trendOver(rateBetween('JPY', against), '1Y', PRICE_CHANGE) },
    { key: 'boj', kind: 'central-bank', name: 'Bank of Japan', href: boardHref('central-bank', 'bank-of-japan'), basis: 'sets its rate' },
    yields,
    { key: 'china', kind: 'country', name: 'China', href: boardHref('country', 'china'), basis: 'buys 18% of its exports', ...trendOver(besideMarket('china', 'USD'), '1Y', PRICE_CHANGE) },
    { ...oil, basis: 'largest import, 10% of the total' },
  ]
}

/** What makes this country's market its own, in the one block that differs from country to country. */
function leadOf(slug: CountrySlug, known: string | null): CountryLead {
  if (slug === 'portugal') {
    const dates = frameYears.map(yearEnd).filter((date) => known === null || date <= known)
    const frames = dates.map((date) => marketFrame(slug, 'EUR', date, '1Y').groups), now = frames[frames.length - 1]
    const largest = now.flatMap((group) => group.members).filter((member) => !member.kind).reduce((most, member) => (member.weight > most.weight ? member : most))
    const line = (key: string, label: string, of: (groups: readonly TreemapGroup[]) => number | undefined): InstrumentSeries => ({ key, label, points: frames.flatMap((groups, index) => { const value = of(groups); return value === undefined ? [] : [{ date: dates[index], value: round(value, 1) }] }) })
    const series = [
      line('sector', 'Utilities', (groups) => groups.find((group) => group.name === 'Utilities')?.weight),
      line('largest', largest.name, (groups) => groups.flatMap((group) => group.members).find((member) => member.key === largest.key)?.weight),
    ]
    return {
      title: 'Utilities weight', unit: PERCENT, headline: 'level', series, ranges: rangesFor(series, ['All'], { unit: 'points', tone: 'neutral', decimals: 1 }), meta: 'Share of market value',
    }
  }
  // Companies that sell most of what they make abroad gain when the yen falls; the others pay more for what they buy.
  const abroad = LISTED[slug].companies.filter((company) => company[4] < 35).reduce((sum, company) => sum + company[3], 0), all = LISTED[slug].companies.reduce((sum, company) => sum + company[3], 0)
  const dollar = upTo(rateBetween('USD', 'JPY').filter((point) => point.date >= '2000-01-04'), known), market = new Map(localMarket(slug).map((point) => [point.date, point.value])), first = dollar[0].value
  const leaning = (lean: number) => dollar.flatMap(({ date, value }) => (market.has(date) ? [{ date, value: round(market.get(date)! * Math.pow(value / first, lean), 1) }] : []))
  const exporters = leaning(0.55), others = leaning((-0.55 * abroad) / (all - abroad))
  const months = (points: readonly SeriesPoint[]) => lastDays(points).map((point, index, ends) => (index ? (point.value / ends[index - 1].value - 1) * 100 : 0)).slice(1)
  const rose = months(dollar), typical = (points: readonly SeriesPoint[]) => round(median(months(points).filter((_, index) => rose[index] > 0)), 1)
  const series: InstrumentSeries[] = [{ key: 'exporters', label: 'Exporters', points: exporters }, { key: 'others', label: 'Other companies', points: others }, { key: 'dollar', label: 'US dollar', points: dollar.map(({ date, value }) => ({ date, value: round(value, 3) })) }]
  return {
    title: 'Yen and exporters', unit: PERCENT, headline: 'return', series, ranges: commonStart(series, rangesFor(series, ['10Y'], PRICE_CHANGE)),
    stat: { label: 'Exporters, weaker yen', value: typical(exporters), unit: PERCENT, signed: 'price', context: `a month, others ${formatSignedInstrumentValue(typical(others), PERCENT)}` }, meta: 'In yen, price only',
  }
}

export const countryOverview = remember((slug: CountrySlug, choice: CountryChoice): CountryOverview => {
  const { currency, known } = choice, spec = MARKETS[slug], figures = countryFigures(slug), day = lastDay(choice)
  // A published level stays as published, whatever the reader's currency (`reader-money.ts`).
  const market = upTo(localMarket(slug), known)
  const priced = PRICE_TO_PROFIT(slug).filter((point) => point.date <= day.slice(0, 7)), now = latest(priced).value
  const below = Math.round((priced.filter((point) => point.value < now).length / priced.length) * 100)
  const value = marketValue(slug, currency, known)
  // The reader's own money says nothing about itself: it is then read against the dollar.
  const against = currency === spec.currency ? 'USD' : currency
  const rate = upTo(Object.entries(rateOf(spec.currency, against)).map(([date, value]) => ({ date, value })), known)
  const next = eventsOf(slug, choice).filter((event) => event.date > day && event.lane !== 'closed' && event.lane !== 'results' && event.major)[0]
  const inflation = latest(asKnown(slug, 'inflation', known)), policy = latest(asKnown(slug, 'policy', known))
  const facts: InstrumentFact[] = [
    { key: 'value', label: 'Market value', value: { number: Math.round(value), unit: { kind: 'money-compact', currency } }, note: `${round((marketValue(slug, 'USD', known) / worldValue(known)) * 100, figures.value < 1 ? 2 : 1)}% of the world` },
    { key: 'priced', label: 'Price to expected profit', value: { number: now, unit: { kind: 'index' } }, note: `higher than ${below}% of months` },
    { key: 'currency', label: `${spec.money.replace(/^./, (letter) => letter.toUpperCase())} in ${MONEY_NAMES[against]}`, value: { number: changeOver(rate, '1Y', PRICE_CHANGE)!.value, unit: PERCENT, signed: 'price' }, note: 'in 1 year' },
    { key: 'policy', label: 'Policy rate', value: { number: policy.value, unit: RATE }, note: slug === 'portugal' ? 'euro area' : 'Bank of Japan' },
    { key: 'inflation', label: 'Inflation', value: { number: inflation.value, unit: PERCENT }, note: formatInstrumentDate(inflation.date) },
    { key: 'next', label: 'Next event', value: { date: next.date }, note: next.title },
  ]
  const from = addDays(day, -90)
  return {
    facts,
    lead: leadOf(slug, known),
    sectors: { byValue: sectorPairs(slug, choice, 'value'), byProfit: sectorPairs(slug, choice, 'profit'), year: known ? '2023' : '2025' },
    state: stateRows(slug, choice),
    links: links(slug, known),
    recent: { points: market.filter((point) => point.date >= from), marks: CHANGED[slug][known ? 'before' : 'now'].map((mark) => ({ ...mark, key: mark.date })), unit: { kind: 'index' }, name: spec.index },
    connections: connections(slug, choice),
    lastYear: trend(upTo(marketIn(slug, currency), known), '1Y', PRICE_ONLY).mini,
  }
})

/* ---------- Overview: the main chart ---------- */

/** What was paid for a year's profits on every day, from the same profits as the parts of a return. */
const pricedDaily = remember((slug: CountrySlug): SeriesPoint[] => {
  const profits = profitsOn(slug), days = localMarket(slug), now = latest(days)
  return days.map(({ date, value }) => ({ date, value: date === now.date ? countryFigures(slug).priced : round(value / Math.exp(profits(date)), 1) }))
})

/** What happened to the country's market, read on its line. */
const HAPPENED: Record<CountrySlug, readonly (readonly [string, string])[]> = {
  portugal: [
    ['2002-01-01', 'Euro coins and notes'], ['2008-09-15', 'Banking crisis'], ['2011-04-06', 'Rescue loan asked for'], ['2014-08-04', 'A bank is split'], ['2017-09-15', 'Debt back at investment grade'], ['2020-03-18', 'Lockdown'], ['2022-07-21', 'First rate rise in 11 years'],
    ['2024-06-06', 'First rate cut'], ['2025-04-03', 'US tariffs'], ['2026-03-12', 'Election'], ['2026-10-09', 'Credit rating raised'],
  ],
  japan: [
    ['2008-09-15', 'Banking crisis'], ['2011-03-11', 'Earthquake'], ['2013-04-04', 'Bank of Japan buys bonds'], ['2016-01-29', 'Rate below zero'], ['2020-04-07', 'State of emergency'], ['2024-03-19', 'First rate rise in 17 years'], ['2025-04-03', 'US tariffs'], ['2026-10-30', 'Policy rate raised'],
  ],
}

/** The first chapter of a country: what its market returned in every window, what happened, its next event, and the readings it is studied by. */
export const countryStudy = remember((slug: CountrySlug, choice: CountryChoice): StudyView => {
  const { currency, known } = choice, spec = MARKETS[slug], day = lastDay(choice), own = spec.currency
  const windows = WINDOWS.map(({ key }) => ({ key, view: returnWindow(slug, choice, windowStart(key, known), day) }))
  // The reader's own money says nothing about itself: it is then read against the dollar.
  const against = currency === own ? 'USD' : currency
  const priced = upTo(pricedDaily(slug), known), rate = upTo(Object.entries(rateOf(own, against)).map(([date, value]) => ({ date, value })), known)
  const state = stateRows(slug, choice), stands = (key: Statistic) => { const { low, high, middle } = state.find((row) => row.key === key)!; return { usual: { low: middle[0], high: middle[1] }, place: { low, high, usual: middle } } }
  const figure = (key: Statistic) => asKnown(slug, key, known), page = (name: string) => boardHref('macro', `${slug}-${name}`)
  const measures: StudyMeasure[] = [
    { key: 'priced', label: 'Valuation', name: 'Price to expected profit', unit: { kind: 'index', decimals: 1 }, points: priced, ...standing(priced) },
    { key: 'growth', label: 'Growth', name: 'Output over 12 months', href: page('growth'), unit: PERCENT, draw: 'steps', points: figure('growth'), ...stands('growth') },
    { key: 'inflation', label: 'Inflation', name: 'Consumer prices over 12 months', href: page('inflation'), unit: PERCENT, draw: 'steps', points: figure('inflation'), ...stands('inflation') },
    { key: 'policy', label: 'Policy rate', name: bankOf(own).name, href: boardHref('central-bank', bankOf(own).slug), unit: RATE, draw: 'steps', points: upTo(stepsOf(own).map(([date, value]) => ({ date, value })), day), ...stands('policy') },
    { key: 'tenYear', label: '10-year yield', name: '10-year government bond yield', href: boardHref('yields', slug), unit: RATE, points: figure('tenYear'), ...stands('tenYear') },
    { key: 'currency', label: spec.money.replace(/^./, (letter) => letter.toUpperCase()), name: `1 ${spec.money} in ${MONEY_NAMES[against]}`, href: boardHref('currency', own === 'JPY' ? 'japanese-yen' : 'euro'), unit: { kind: 'rate' }, points: rate, ...standing(rate) },
  ]
  const next = eventsOf(slug, choice).find((event) => event.date > day && event.lane !== 'closed' && event.lane !== 'results' && event.major)
  return {
    series: windows[windows.length - 1].view.series, unit: { kind: 'money', currency }, ranges: windows.map(({ key, view }) => ({ ...view.range, key, series: view.series })),
    marks: HAPPENED[slug].filter(([date]) => date <= day).map(([date, label]) => ({ key: date, date, label })), next: next && { label: next.title, date: next.date }, measures, usualLabel: 'Usual range, 20 years',
  }
})

/** The market's largest companies in the site's three rankings. */
export const countryRanking = remember((slug: CountrySlug, currency: string): RankedCompanies => {
  const members = marketFrame(slug, currency, LAST_DAY, '1Y').groups.flatMap((group) => group.members).filter((member) => !member.kind), of = new Map(members.map((member) => [member.key, member]))
  return rankedCompanies(LISTED[slug].companies.flatMap(([code, name, , weight, , paid], index) => {
    const change = of.get(code)?.change
    return change === undefined || change === null ? [] : [{ symbol: code, name, currency, value: (marketValue(slug, currency, null) * weight) / 100, dividendYield: paid, change, line: movesWith(marketIn(slug, currency), 0.5, change, 91 + index).mini }]
  }))
})

/* ---------- Calendar ---------- */

const LANES: readonly EventLane[] = [
  { key: 'economy', label: 'Economy' }, { key: 'bank', label: 'Central bank' }, { key: 'debt', label: 'Debt sales' }, { key: 'votes', label: 'Votes' }, { key: 'results', label: 'Company results' }, { key: 'closed', label: 'Market closed' },
]
const VOTES: Record<CountrySlug, { now: readonly [string, string][]; before: readonly [string, string][] }> = {
  portugal: { now: [['2027-01-15', 'Budget changes, final vote'], ['2027-02-28', 'Regional election, Azores']], before: [['2025-01-24', 'Labour law vote'], ['2025-03-11', 'Confidence vote']] },
  japan: { now: [['2027-02-26', 'Budget, lower house'], ['2027-03-12', 'Consumption tax bill']], before: [['2025-02-28', 'Budget, lower house'], ['2025-03-28', 'Budget, upper house']] },
}
const CLOSED: Record<CountrySlug, readonly [string, string][]> = {
  portugal: [['12-25', 'Christmas'], ['01-01', 'New Year']], japan: [['12-31', 'Year end'], ['01-01', 'New Year'], ['01-11', 'Coming of Age Day'], ['02-11', 'Foundation Day'], ['02-23', 'Emperor’s Birthday']],
}

function eventsOf(slug: CountrySlug, { beside, known }: CountryChoice): LaneEvent[] {
  const today = known ?? LAST_DAY, from = addDays(today, -10), to = addDays(today, 90)
  const year = Number(today.slice(0, 4)), text = (value: number) => formatInstrumentValue(value, PERCENT), rate = (value: number) => formatInstrumentValue(value, RATE)
  const last = (key: Statistic) => (key === 'policy' || key === 'tenYear' ? rate : text)(latest(asKnown(slug, key, known)).value)
  // The US rate is set as a range, and is written as one.
  const range = POLICY_RATE.filter((point) => point.date <= today.slice(0, 7)).at(-1)!, target = formatInstrumentRange(range.value, range.to!, RATE)
  const own = slug === 'portugal' ? 'Statistics Portugal' : 'Statistics Bureau of Japan'
  const outNow = RELEASES.find((release) => release.releasedOn <= today)!
  const events: LaneEvent[] = []
  for (const rule of RULES[slug]) {
    const bank = rule.key === 'ecb' || rule.key === 'boj' || rule.key === 'us-rate'
    const figures: Record<string, { before: string; expected?: string; source: string }> = {
      ecb: { before: last('policy'), expected: last('policy'), source: 'European Central Bank' }, boj: { before: last('policy'), expected: last('policy'), source: 'Bank of Japan' },
      'us-rate': { before: target, expected: target, source: 'Federal Reserve' }, 'us-inflation': { before: text(inflationAsOf(today).value), expected: text(known ? RELEASES[RELEASES.indexOf(outNow) - 1].expected : EXPECTED_INFLATION), source: 'US Bureau of Labor Statistics' },
      'us-jobs': { before: known ? '4.2%' : text(countryFigures('united-states').unemployment), source: 'US Bureau of Labor Statistics' }, inflation: { before: last('inflation'), expected: last('inflation'), source: own }, growth: { before: last('growth'), source: own }, jobs: { before: last('unemployment'), source: own }, survey: { before: '14 points', expected: '13 points', source: 'Bank of Japan' },
    }
    const { before, expected, source } = figures[rule.key]
    for (const date of datesOf(rule, from, to)) {
      events.push({
        key: `${rule.key}-${date}`, lane: beside === 'united-states' && rule.key.startsWith('us-') ? 'beside' : bank ? 'bank' : 'economy', date, title: rule.name.replace(/^(Portugal|Japan) (.)/, (_, __, letter: string) => letter.toUpperCase()).replace('European Central Bank', 'ECB').replace(' decision', ' rate'), href: rule.href,
        major: rule.jump >= 1.5 || rule.key === 'inflation', // The page is read after the day's close: what came out that day is known, and is the last figure there is.
        ...(date <= today ? { out: true, facts: [{ label: 'Published', value: before }] } : { facts: [{ label: 'Before', value: before }, ...(expected ? [{ label: 'Expected', value: expected }] : [])] }), source,
      })
    }
  }
  for (let month = -1; month <= 4; month += 1) {
    const at = new Date(Date.UTC(year, 11 + month, 1)), date = weekdayOn(at.getUTCFullYear(), at.getUTCMonth() + 1, slug === 'portugal' ? 13 : 6)
    if (date >= from && date <= to) events.push({ key: `debt-${date}`, lane: 'debt', date, title: month % 2 ? '10-year bonds' : '5 and 15-year bonds', facts: [{ label: 'Up to', value: slug === 'portugal' ? '€1.25B' : '¥2.6T' }, { label: 'Last yield', value: last('tenYear') }], source: slug === 'portugal' ? 'Portuguese debt agency' : 'Ministry of Finance' })
  }
  for (const [date, title] of VOTES[slug][known ? 'before' : 'now']) events.push({ key: `vote-${date}`, lane: 'votes', date, title })
  for (const [index, [code, name, , weight]] of listedOn(slug, known).slice(0, slug === 'japan' ? 12 : 9).entries()) events.push({ key: `results-${code}`, lane: 'results', date: resultsDay(slug, code, today), title: name, href: companyHref(code), major: index < 4, facts: [{ label: 'Share of the market', value: text(weight) }] })
  for (const [day, title] of CLOSED[slug]) {
    const date = `${day.startsWith('12') ? year : year + 1}-${day}`
    if (date >= from && date <= to) events.push({ key: `closed-${date}`, lane: 'closed', date, title })
  }
  if (beside && beside !== 'world' && beside !== 'united-states') {
    const name = BESIDE[beside].name, figures = countryFigures(beside)
    for (const date of datesOf({ key: 'x', name, day: 22, jump: 0 }, from, to)) events.push({ key: `beside-${date}`, lane: 'beside', date, title: 'Inflation', facts: [{ label: 'Before', value: text(figures.inflation) }] })
    for (const date of datesOf({ key: 'x', name, months: [1, 4, 7, 10], day: 29, jump: 0 }, from, to)) events.push({ key: `beside-growth-${date}`, lane: 'beside', date, title: 'Growth', facts: [{ label: 'Before', value: text(figures.growth) }] })
  }
  return events.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))
}

export const RELEASE_MEASURES = [{ key: 'stocks', label: 'Stocks', unit: PERCENT }, { key: 'currency', label: 'Currency', unit: PERCENT }, { key: 'twoYear', label: '2-year yield', unit: { kind: 'points' } }] as const satisfies readonly { key: string; label: string; unit: InstrumentUnit }[]
export type ReleaseMeasureKey = (typeof RELEASE_MEASURES)[number]['key']
/** The currency's and the 2-year yield's typical change on each release, against an ordinary day's. */
const OTHER_MOVES: Record<Exclude<ReleaseMeasureKey, 'stocks'>, { ordinary: number; times: Record<string, number> }> = {
  currency: { ordinary: 0.29, times: { ecb: 1.9, boj: 3.1, 'us-inflation': 2.2, 'us-jobs': 2, 'us-rate': 1.7, inflation: 1.05, growth: 0.95, jobs: 0.9, survey: 1.1 } },
  twoYear: { ordinary: 0.02, times: { ecb: 3.4, boj: 3, 'us-inflation': 2.6, 'us-jobs': 2.3, 'us-rate': 2, inflation: 1.4, growth: 1.1, jobs: 1, survey: 1.3 } },
}

const dailyMoves = remember((slug: CountrySlug, currency: string) => new Map(marketIn(slug, currency).slice(1).map((point, index) => [point.date, round((point.value / marketIn(slug, currency)[index].value - 1) * 100, 2)])))
/** The first close that could react to it. */
const reactsOn = (rule: ReleaseRule, date: string) => (rule.afterClose ? weekdayAfter(date) : date)

export const releaseMoves = remember((slug: CountrySlug, choice: CountryChoice, measure: ReleaseMeasureKey, years: 3 | 10): ReleaseMoves => {
  const day = lastDay(choice), from = `${Number(day.slice(0, 4)) - years}${day.slice(4)}`
  const moves = dailyMoves(slug, choice.currency)
  const ordinary = measure === 'stocks' ? round(median([...moves].filter(([date]) => date > from && date <= day).map(([, move]) => Math.abs(move))), 2) : OTHER_MOVES[measure].ordinary
  const rows = RULES[slug].map((rule): RankedRow => {
    const dates = datesOf(rule, from, day).filter((date) => moves.has(reactsOn(rule, date)))
    const value = measure === 'stocks' ? median(dates.map((date) => Math.abs(moves.get(reactsOn(rule, date))!))) : ordinary * OTHER_MOVES[measure].times[rule.key] * (years === 3 ? 1.08 : 1)
    return { key: rule.key, name: rule.name, href: rule.href, basis: `${dates.length} releases`, value: round(value, 2) }
  }).sort((a, b) => b.value! - a.value!)
  return { rows, ordinary }
})

function releaseHistory(slug: CountrySlug, choice: CountryChoice): ReleaseHistory[] {
  const day = lastDay(choice), moves = dailyMoves(slug, choice.currency)
  const item = (key: string, label: string, points: readonly SeriesPoint[], lag: number, miss: number, digits = 1, unit = PERCENT): ReleaseHistory => {
    const rule = RULES[slug].find((candidate) => candidate.key === key)!, random = seeded(1700 + key.length * 3 + slug.length)
    const dates = datesOf(rule, '2020-01-01', day).filter((date) => moves.has(reactsOn(rule, date)))
    const items = dates.flatMap((date): PastRelease[] => {
      const period = monthsAfter(date.slice(0, 7), -lag), point = points.find((candidate) => candidate.date === period)
      return point ? [{ date, period, published: point.value, expected: round(point.value + (random() - 0.5) * 2 * miss, digits), move: moves.get(reactsOn(rule, date))! }] : []
    }).slice(-12)
    return { key, label, href: rule.href, unit, items }
  }
  const usPrices = item('us-inflation', 'US inflation', INFLATION_12M, 1, 0.22)
  const policy = statistic(slug, 'policy')
  // A decision is nearly always expected: the surprise is rare, and a quarter of a point.
  const decisions = item(slug === 'portugal' ? 'ecb' : 'boj', slug === 'portugal' ? 'ECB rate' : 'Bank of Japan rate', policy, 0, 0, 2, RATE)
  const surprise = decisions.items.length - 6
  const own = slug === 'portugal' ? 'Portugal' : 'Japan'
  return [
    // What was expected and first published is the indicator's own record.
    { ...usPrices, items: usPrices.items.map((entry) => { const out = RELEASES.find((release) => release.period === entry.period); return out ? { ...entry, published: out.first, expected: out.expected } : entry }) },
    { ...decisions, items: decisions.items.map((entry, index) => (index === surprise ? { ...entry, expected: entry.published + 0.25 } : entry)) },
    item('inflation', `${own} inflation`, asKnown(slug, 'inflation', choice.known), 1, 0.2),
    item('growth', `${own} growth`, asKnown(slug, 'growth', choice.known), 2, 0.4),
  ]
}

export const biggestDays = remember((slug: CountrySlug, choice: CountryChoice, years: 3 | 10 | 26): BigDays => {
  const day = lastDay(choice), from = years === 26 ? '2000-01-04' : `${Number(day.slice(0, 4)) - years}${day.slice(4)}`
  const points = upTo(localMarket(slug), choice.known).filter((point) => point.date >= from)
  const moves = [...dailyMoves(slug, choice.currency)].filter(([date]) => date > from && date <= day).sort((a, b) => b[1] - a[1])
  const mark = ([date, change]: [string, number]): LineMark => {
    const rule = RULES[slug].find((candidate) => datesOf(candidate, addDays(date, -4), date).some((out) => reactsOn(candidate, out) === date))
    return { key: date, date, change, title: MARKETS[slug].shocks[date]?.[1] ?? rule?.name ?? 'Nothing scheduled' }
  }
  return { from: points[0].date, points, up: moves.slice(0, 10).map(mark), down: moves.slice(-10).reverse().map(mark) }
})

export const countryCalendar = remember((slug: CountrySlug, choice: CountryChoice): CountryCalendar => {
  const today = lastDay(choice), events = eventsOf(slug, choice)
  const lanes = choice.beside && choice.beside !== 'world' ? [...LANES.slice(0, 2), { key: 'beside', label: BESIDE[choice.beside].name }, ...LANES.slice(2)] : LANES
  return { today, from: addDays(today, -10), to: addDays(today, 90), lanes, events, history: releaseHistory(slug, choice), market: { name: MARKETS[slug].index, unit: { kind: 'index' } } }
})

/* ---------- For the Countries page ---------- */

/** The countries with a daily series keep their own returns there. */
function ownMarket(series: (currency: string) => readonly SeriesPoint[]): OwnMarket {
  return {
    yearReturns: (currency) => {
      const points = series(currency), ends = frameYears.map((year) => points.filter((point) => point.date <= yearEnd(year)).at(-1)!.value)
      return ends.map((end, index) => (index === ends.length - 1 ? round(changeOver(points, '1Y', PRICE_CHANGE)!.value, 1) : round((end / (index === 0 ? points[0].value : ends[index - 1]) - 1) * 100, 1)))
    },
    fiveYears: (currency) => round((Math.pow(1 + changeOver(series(currency), '5Y', PRICE_CHANGE)!.value / 100, 1 / 5) - 1) * 100, 1),
  }
}
export const OWN_MARKETS: Record<string, OwnMarket> = Object.fromEntries([
  ...(['portugal', 'japan'] as const).map((slug) => [slug, ownMarket((currency) => marketIn(slug, currency))]),
  ...['spain', 'united-states', 'china'].map((key) => [key, ownMarket((currency) => besideMarket(key, currency))]),
])
/** What one US$ gained against a currency in each year, percent, and what it was worth at the year's end: the same rates as the country pages. */
export function dollarYears(currency: string): DollarYears {
  if (currency === 'USD') return { change: frameYears.map(() => 0), worth: frameYears.map(() => 1) }
  const rate = rateOf('USD', currency)
  return {
    change: frameYears.map((year) => round((rate[yearEnd(year)] / (year === 2000 ? rate['2000-01-03'] ?? rate['1999-12-31'] : year === 2026 ? rate['2025-12-18'] : rate[yearEnd(year - 1)]) - 1) * 100, 1)),
    worth: frameYears.map((year) => rate[yearEnd(year)]),
  }
}
export { countryHref }
