import type { SeriesPoint } from '../../instruments/view'
import { timeOf } from '../../instruments/series'
import { decisionDays } from './banks'
import { boardHref } from './board'
import { US_PRICE } from './companies'
import { jobsDay, PRICES_DAY, releaseDay } from './economy'
import { rateBetween } from './prices'
import { dailySeries, LAST_DAY, seeded } from './seed'
import { monthsAfter, round } from './sums'

/**
 * The stock markets of the example world, one price history each: Portugal and Japan with the
 * days that move them, the markets they are set beside, and the world, which is made of its
 * regions. The fund, the index and the country pages all read them here, so a market has one
 * return whichever page names it. tests/instrument-world.test.ts holds them together.
 */

export type CountrySlug = 'portugal' | 'japan'

export const DAY = 86_400_000
export const isoDay = (time: number) => new Date(time).toISOString().slice(0, 10)
export const addDays = (date: string, days: number) => isoDay(timeOf(date) + days * DAY)
/** That day of a month, or the Monday after when it falls on a weekend. */
export function weekdayOn(year: number, month: number, day: number): string {
  const time = Date.UTC(year, month - 1, day), weekday = new Date(time).getUTCDay()
  return isoDay(time + (weekday === 6 ? 2 : weekday === 0 ? 1 : 0) * DAY)
}
/** `most` is for answers to a slider: a drag asks for hundreds, and only the last few are asked for again. */
export function remember<A extends unknown[], T>(make: (...args: A) => T, most = Infinity): (...args: A) => T {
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
export const rateOf = remember((from: string, to: string): Record<string, number> => {
  return Object.fromEntries(rateBetween(from, to).map(({ date, value }) => [date, value]))
})
export const inMoney = (points: readonly SeriesPoint[], from: string, to: string, digits = 2): SeriesPoint[] => {
  if (from === to) return [...points]
  const rate = rateOf(from, to)
  return points.map(({ date, value }) => ({ date, value: round(value * rate[date], digits) }))
}

/* ---------- Releases: when each one comes out ---------- */

export type ReleaseRule = { /** The bank that decides, or the figure whose days another page lists. */ dates?: 'EUR' | 'JPY' | 'USD' | 'inflation' | 'jobs'; key: string; name: string; months?: readonly number[]; day: number; /** Size of the jumps it has made, in percent. */ jump: number; afterClose?: boolean; href?: string }
/** Older decisions, before the days a bank decided on are listed one by one. */
const EIGHT = [1, 3, 4, 6, 7, 9, 10, 12] as const
const QUARTERLY = [2, 5, 8, 11] as const

export const RULES: Record<CountrySlug, readonly ReleaseRule[]> = {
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
export const datesOf = (rule: ReleaseRule, from: string, to: string): string[] => {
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
export const MARKETS: Record<CountrySlug, MarketSpec> = {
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
export const localMarket = remember((slug: CountrySlug): SeriesPoint[] => {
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
export function weekdayAfter(date: string): string {
  const next = addDays(date, 1), weekday = new Date(timeOf(next)).getUTCDay()
  return weekday === 6 ? addDays(next, 2) : next
}

export const upTo = (points: readonly SeriesPoint[], date: string | null) => (date === null ? [...points] : points.filter((point) => point.date <= date))
export const marketIn = remember((slug: CountrySlug, currency: string) => inMoney(localMarket(slug), MARKETS[slug].currency, currency, 4))

/* ---------- The world, by region ---------- */

/** US dollars. The figure of each is a region's, not a published index. */
const region = (seed: number, through: readonly (readonly [string, number])[], noise = 0.018) => dailySeries('2000-01-04', { seed, noise, through })
export const REGION_PRICES = {
  us: US_PRICE,
  europe: region(2101, [['2000-01-04', 104], ['2002-10-09', 60], ['2007-10-31', 166], ['2009-03-09', 62], ['2011-05-02', 121], ['2014-06-19', 126], ['2016-12-16', 100], ['2020-02-19', 124], ['2020-03-18', 80], ['2021-12-31', 130], ['2022-09-29', 98], ['2025-12-18', 171], [LAST_DAY, 191]]),
  japan: marketIn('japan', 'USD'),
  emerging: region(2105, [['2000-01-04', 44], ['2002-10-09', 28], ['2007-10-29', 156], ['2008-10-27', 57], ['2011-04-27', 140], ['2016-01-21', 81], ['2018-01-26', 146], ['2020-03-23', 84], ['2021-02-17', 162], ['2022-10-24', 96], ['2025-12-18', 149], [LAST_DAY, 175]], 0.022),
} as const satisfies Record<string, readonly SeriesPoint[]>
/** What each region counts for in the world. */
const WORLD_OF: Record<keyof typeof REGION_PRICES, number> = { us: 0.62, europe: 0.2, japan: 0.07, emerging: 0.11 }
/** What a share of the world fund closed at on the last day, US dollars. */
const FUND_CLOSE = 131

/** The world's price: its regions together, day by day, so its return always lies between theirs. */
const WORLD_PRICE: SeriesPoint[] = (() => {
  const parts = (Object.keys(WORLD_OF) as (keyof typeof WORLD_OF)[]).map((key) => ({ part: WORLD_OF[key], on: new Map(REGION_PRICES[key].map((point) => [point.date, point.value])), end: REGION_PRICES[key].at(-1)!.value }))
  return REGION_PRICES.europe.map(({ date }) => ({ date, value: round(FUND_CLOSE * Math.exp(parts.reduce((sum, { part, on, end }) => sum + part * Math.log(on.get(date)! / end), 0))) }))
})()
/** US dollars a share of the Qa World Equity ETF, which follows it. */
export const FUND_PRICE: SeriesPoint[] = WORLD_PRICE.filter((point) => point.date >= '2007-03-01')

/** The markets a country is set beside. */
const line = (seed: number, through: [string, number][]) => dailySeries('2000-01-04', { seed, noise: 0.03, memory: 0.982, through })
/** `paid`: what it pays in a year, percent of its price. */
export const BESIDE: Record<string, { name: string; currency: string; paid: number; points: readonly SeriesPoint[] }> = {
  spain: { name: 'Spain', currency: 'EUR', paid: 3.9, points: line(461, [['2000-01-04', 11600], ['2002-10-09', 5500], ['2007-11-08', 15800], ['2009-03-09', 6900], ['2010-01-06', 12100], ['2012-07-24', 6000], ['2015-04-13', 11800], ['2018-01-23', 10500], ['2020-03-16', 6200], ['2024-12-31', 11600], [LAST_DAY, 17900]]) },
  'united-states': { name: 'United States', currency: 'USD', paid: 1.3, points: US_PRICE.filter((point) => point.date >= '2000-01-04') },
  world: { name: 'World', currency: 'USD', paid: 1.6, points: WORLD_PRICE },
  china: { name: 'China', currency: 'USD', paid: 2.4, points: line(479, [['2000-01-04', 480], ['2003-04-25', 250], ['2007-10-29', 1330], ['2008-10-27', 380], ['2015-04-27', 980], ['2018-01-26', 1020], ['2021-02-17', 1270], ['2022-10-31', 470], ['2024-12-31', 690], ['2025-12-18', 860], [LAST_DAY, 1030]]) },
}
export const besideMarket = remember((key: string, currency: string) => inMoney(BESIDE[key].points, BESIDE[key].currency, currency, 4))
