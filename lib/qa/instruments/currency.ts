import { INSTRUMENT_KINDS } from '../../instruments/kinds'
import { formatInstrumentDate, formatInstrumentValue } from '../../instruments/format'
import type { DotRow } from '../../instruments/charts-rows'
import type { DensityRow, PeriodItem } from '../../instruments/charts-market'
import type { ExpectedLine, ScatterItem } from '../../instruments/charts-time'
import type { CurrencyCompanies, CurrencyOverview, CurrencyRates, Exposure, ForeignFund, RateView, ReachedYou } from '../../instruments/currency'
import type { Connection, InstrumentIdentity, InstrumentSeries, InstrumentUnit, RankedRow, SeriesPoint, SeriesSpan } from '../../instruments/view'
import { boardHref } from './board'
import { changeFact, changeOver, latest, PRICE_CHANGE, RATE_CHANGE, rangesFor, STATISTIC_CHANGE, trendOver, usualMove } from './derive'
import { dailySeries, LAST_DAY, LAST_MONTH, monthlySeries, seeded } from './seed'
import { EURO, FUND, INFLATION, OIL } from './shell'

/**
 * The euro's example world. Every rate is the euro's own line from shell.ts times one line for
 * the dollar, so the pairs, the trade basket, the ranking, what reached the reader and the
 * hedges cannot disagree. All of it is invented. tests/currency-commodity-fixtures.test.ts
 * checks the sums.
 */

const round = (value: number, digits = 2) => Number(value.toFixed(digits))
const PERCENT: InstrumentUnit = { kind: 'percent' }
const euro = EURO.series[0].points

/* ---------- Rates ---------- */

const STOPS = ['1999-01-04', '2003-01-01', '2008-04-01', '2012-01-02', '2016-01-04', '2020-03-20', '2022-10-03', '2025-06-30', '2025-12-18', LAST_DAY]
/** Units for one US dollar on the dates above, and the weight in the euro's trade basket. */
const DOLLAR: readonly (readonly [code: string, name: string, slug: string, weight: number, levels: readonly number[]])[] = [
  ['GBP', 'British pound', 'british-pound', 11, [0.61, 0.62, 0.503, 0.645, 0.68, 0.86, 0.885, 0.73, 0.748, 0.806]],
  ['JPY', 'Japanese yen', 'japanese-yen', 5, [112, 119, 100, 77, 119, 110, 145, 144, 155.4, 164.3]],
  ['CHF', 'Swiss franc', 'swiss-franc', 6, [1.38, 1.39, 0.99, 0.94, 1.0, 0.985, 0.99, 0.797, 0.881, 0.873]],
  ['CNY', 'Chinese yuan', 'chinese-yuan', 18, [8.28, 8.28, 7.01, 6.3, 6.53, 7.1, 7.12, 7.17, 7.04, 7.12]],
  ['SEK', 'Swedish krona', 'swedish-krona', 4, [8.1, 8.7, 5.94, 6.9, 8.44, 10.3, 11.1, 9.5, 9.42, 10.02]],
  ['NOK', 'Norwegian krone', 'norwegian-krone', 2, [7.6, 6.9, 5.08, 5.98, 8.85, 11.4, 10.9, 10.1, 10.15, 10.94]],
  ['DKK', 'Danish krone', 'danish-krone', 2, [6.34, 7.1, 4.73, 5.74, 6.85, 6.95, 7.63, 6.36, 6.85, 7.16]],
  ['PLN', 'Polish zloty', 'polish-zloty', 7, [3.5, 3.83, 2.22, 3.42, 3.94, 4.2, 4.95, 3.62, 3.88, 4.02]],
  ['CZK', 'Czech koruna', 'czech-koruna', 4, [30, 30.1, 15.9, 19.7, 24.8, 25.6, 25.2, 21, 22.1, 23.2]],
  ['HUF', 'Hungarian forint', 'hungarian-forint', 2, [216, 225, 164, 241, 290, 327, 432, 340, 351, 388]],
  ['TRY', 'Turkish lira', 'turkish-lira', 3, [0.32, 1.65, 1.31, 1.88, 2.94, 6.5, 18.6, 39.8, 38.9, 47.1]],
  ['INR', 'Indian rupee', 'indian-rupee', 3, [42.5, 48, 40, 53, 66.2, 75, 82, 85.7, 87.9, 91.2]],
  ['KRW', 'South Korean won', 'south-korean-won', 3, [1190, 1190, 975, 1155, 1186, 1250, 1430, 1355, 1424, 1466]],
  ['CAD', 'Canadian dollar', 'canadian-dollar', 2, [1.53, 1.57, 1.02, 1.01, 1.39, 1.44, 1.37, 1.365, 1.42, 1.452]],
  ['AUD', 'Australian dollar', 'australian-dollar', 2, [1.63, 1.77, 1.09, 0.97, 1.37, 1.72, 1.55, 1.526, 1.51, 1.598]],
  ['SGD', 'Singapore dollar', 'singapore-dollar', 1, [1.66, 1.73, 1.38, 1.29, 1.42, 1.45, 1.43, 1.274, 1.34, 1.348]],
  ['MXN', 'Mexican peso', 'mexican-peso', 2, [9.9, 10.4, 10.6, 13.7, 17.3, 24.1, 20.1, 18.7, 19.9, 21.4]],
  ['BRL', 'Brazilian real', 'brazilian-real', 2, [1.2, 3.53, 1.75, 1.86, 3.95, 5.05, 5.35, 5.45, 5.98, 6.31]],
  ['ZAR', 'South African rand', 'south-african-rand', 1, [5.9, 8.6, 8.1, 8.1, 15.5, 17.5, 18, 17.8, 19.1, 19.4]],
]
const decimalsOf = (code: string) => (['JPY', 'HUF', 'KRW', 'INR'].includes(code) ? 2 : 4)

const inOther = new Map<string, readonly SeriesPoint[]>([['USD', euro]])
DOLLAR.forEach(([code, , , , levels], index) => {
  const dollar = dailySeries(STOPS[0], { seed: 401 + index * 13, noise: code === 'DKK' ? 0.001 : 0.011, memory: 0.985, decimals: 6, through: STOPS.map((date, at) => [date, levels[at]] as const) })
  inOther.set(code, euro.map((point, at) => ({ date: point.date, value: round(point.value * dollar[at].value, decimalsOf(code)) })))
})
/** One euro in another currency, day by day. */
export const euroIn = (code: string): readonly SeriesPoint[] => inOther.get(code)!

const WEIGHTS: readonly (readonly [code: string, weight: number])[] = [['USD', 20], ...DOLLAR.map(([code, , , weight]) => [code, weight] as const)]
const allWeight = WEIGHTS.reduce((sum, [, weight]) => sum + weight, 0)
/** The euro against 20 trading partners at once, weighted by trade; 100 on Jan 4, 1999. */
export const BASKET: SeriesPoint[] = euro.map((point, at) => ({
  date: point.date,
  value: round(100 * Math.exp(WEIGHTS.reduce((sum, [code, weight]) => sum + (weight / allWeight) * Math.log(euroIn(code)[at].value / euroIn(code)[0].value), 0)), 2),
}))

/** The currencies a reader can choose on this board; the first is the page's default. */
export const READERS = ['USD', 'GBP', 'JPY', 'CHF'] as const
export type Reader = (typeof READERS)[number]
const NAMES: Record<Reader, string> = { USD: 'US dollar', GBP: 'British pound', JPY: 'Japanese yen', CHF: 'Swiss franc' }
export const PLURALS: Record<Reader, string> = { USD: 'US dollars', GBP: 'British pounds', JPY: 'Japanese yen', CHF: 'Swiss francs' }
export const readerOf = (asked: string | null | undefined): Reader => READERS.find((code) => code === asked) ?? 'USD'
const rateUnit = (code: string): InstrumentUnit => ({ kind: 'rate', currency: code })

const KEYS = ['1Y', '5Y', '10Y', 'All'] as const
function rateView(points: readonly SeriesPoint[], label: string): RateView {
  const series: InstrumentSeries[] = [{ key: 'rate', label, points }]
  return { series, ranges: rangesFor(series, KEYS, PRICE_CHANGE) }
}

/* ---------- Central banks ---------- */

type Steps = readonly (readonly [date: string, value: number])[]
type Money = Reader | 'EUR'
const POLICY: Record<Money, Steps> = {
  EUR: [['1999-01-04', 2], ['1999-11-04', 2.5], ['2000-02-03', 2.75], ['2000-04-27', 3.25], ['2000-10-05', 3.75], ['2001-05-10', 3.5], ['2001-09-17', 2.75], ['2001-11-08', 2.25], ['2002-12-05', 1.75], ['2003-06-05', 1], ['2005-12-01', 1.25], ['2006-06-08', 1.75], ['2006-12-07', 2.5], ['2007-06-06', 3], ['2008-07-03', 3.25], ['2008-10-08', 2.75], ['2008-12-04', 2], ['2009-05-07', 0.25], ['2011-04-07', 0.5], ['2011-07-07', 0.75], ['2011-11-03', 0.5], ['2011-12-08', 0.25], ['2012-07-05', 0], ['2014-06-05', -0.1], ['2014-09-04', -0.2], ['2015-12-03', -0.3], ['2016-03-10', -0.4], ['2019-09-12', -0.5], ['2022-07-21', 0], ['2022-09-08', 0.75], ['2022-10-27', 1.5], ['2022-12-15', 2], ['2023-03-16', 3], ['2023-06-15', 3.5], ['2023-09-14', 4], ['2024-06-06', 3.75], ['2024-09-12', 3.5], ['2024-12-12', 3], ['2025-03-06', 2.5], ['2025-06-05', 2]],
  USD: [['1999-01-04', 4.75], ['1999-11-16', 5.5], ['2000-05-16', 6.5], ['2001-04-18', 4.5], ['2001-12-11', 1.75], ['2003-06-25', 1], ['2004-06-30', 1.25], ['2005-06-30', 3.25], ['2006-06-29', 5.25], ['2007-09-18', 4.75], ['2008-03-18', 2.25], ['2008-12-16', 0.13], ['2015-12-16', 0.38], ['2016-12-14', 0.63], ['2017-06-14', 1.13], ['2017-12-13', 1.38], ['2018-06-13', 1.88], ['2018-12-19', 2.38], ['2019-07-31', 2.13], ['2019-10-30', 1.63], ['2020-03-15', 0.13], ['2022-03-16', 0.38], ['2022-06-15', 1.63], ['2022-09-21', 3.13], ['2022-12-14', 4.38], ['2023-05-03', 5.13], ['2023-07-26', 5.38], ['2024-09-18', 4.88], ['2024-12-18', 4.38], ['2025-09-17', 4.13], ['2025-12-10', 3.63], ['2026-06-17', 3.38]],
  GBP: [['1999-01-04', 6], ['2000-02-10', 6], ['2001-11-08', 4], ['2003-07-10', 3.5], ['2004-08-05', 4.75], ['2007-07-05', 5.75], ['2008-10-08', 4.5], ['2009-03-05', 0.5], ['2016-08-04', 0.25], ['2017-11-02', 0.5], ['2018-08-02', 0.75], ['2020-03-19', 0.1], ['2021-12-16', 0.25], ['2022-06-16', 1.25], ['2022-11-03', 3], ['2023-05-11', 4.5], ['2023-08-03', 5.25], ['2024-08-01', 5], ['2024-11-07', 4.75], ['2025-05-08', 4.25], ['2025-08-07', 4], ['2026-02-05', 3.75], ['2026-08-06', 3.5]],
  JPY: [['1999-01-04', 0.25], ['1999-02-12', 0], ['2006-07-14', 0.25], ['2007-02-21', 0.5], ['2008-12-19', 0.1], ['2016-01-29', -0.1], ['2024-03-19', 0.1], ['2024-07-31', 0.25], ['2025-01-24', 0.5], ['2025-12-19', 0.75], ['2026-07-31', 1]],
  CHF: [['1999-01-04', 1], ['2000-06-15', 3.5], ['2001-12-07', 1.75], ['2003-03-06', 0.25], ['2007-09-13', 2.75], ['2008-12-11', 0.5], ['2011-08-03', 0], ['2015-01-15', -0.75], ['2022-06-16', -0.25], ['2022-09-22', 0.5], ['2022-12-15', 1], ['2023-06-22', 1.75], ['2024-03-21', 1.5], ['2024-09-26', 1], ['2024-12-12', 0.5], ['2025-06-19', 0]],
}
/** What markets price on the last day: by quarter from March 2027. */
const PRICED: Record<Money, readonly number[]> = {
  EUR: [2, 2, 1.95, 1.9, 1.9, 1.95, 2.05, 2.15], USD: [3.3, 3.15, 3, 2.95, 2.95, 3, 3.05, 3.1], GBP: [3.4, 3.25, 3.15, 3.1, 3.1, 3.15, 3.2, 3.25], JPY: [1.1, 1.25, 1.35, 1.45, 1.5, 1.55, 1.6, 1.65], CHF: [0, -0.05, -0.05, 0, 0.05, 0.1, 0.2, 0.3],
}
const BANKS: Record<Money, { name: string; slug: string; next: string }> = {
  EUR: { name: 'European Central Bank', slug: 'european-central-bank', next: '2027-02-04' }, USD: { name: 'Federal Reserve', slug: 'federal-reserve', next: '2027-01-27' }, GBP: { name: 'Bank of England', slug: 'bank-of-england', next: '2027-02-04' }, JPY: { name: 'Bank of Japan', slug: 'bank-of-japan', next: '2027-01-22' }, CHF: { name: 'Swiss National Bank', slug: 'swiss-national-bank', next: '2027-03-18' },
}

const policyOn = (money: Money, date: string) => POLICY[money].reduce((now, [from, value]) => (from <= date ? value : now), POLICY[money][0][1])
const quarterAfter = (date: string, steps: number) => {
  const [year, month] = date.split('-').map(Number)
  return new Date(Date.UTC(year, month - 1 + steps * 3, 15)).toISOString().slice(0, 10)
}
/** What came to be, or what is priced now for the quarters still ahead. */
const later = (money: Money, date: string) => (date <= LAST_DAY ? policyOn(money, date) : PRICED[money][Math.min(7, Math.max(0, Math.round((Date.parse(date) - Date.parse('2027-03-15')) / 7_889_400_000)))])

const months = (from: string) => monthlySeries(from, { seed: 1, noise: 0, through: [[from, 1], [LAST_MONTH, 1]] }).map((point) => point.date)

function pathOf(money: Money, index: number): CurrencyRates['banks'][number] {
  const random = seeded(700 + index)
  const actual = [...months('2016-01').map((month) => ({ date: `${month}-28`, value: policyOn(money, `${month}-28`) })), { date: LAST_DAY, value: policyOn(money, LAST_DAY) }]
  const earlier: ExpectedLine[] = Array.from({ length: 20 }, (_, edition) => {
    const asOf = quarterAfter('2016-12-15', edition * 2)
    const now = policyOn(money, asOf)
    const lean = (random() - 0.5) * 0.35, seen = 0.25 + random() * 0.35
    return {
      key: asOf, label: 'Markets then', asOf,
      points: Array.from({ length: 8 }, (_, step) => {
        const date = quarterAfter(asOf, step + 1)
        return { date, value: round(now + (later(money, date) - now) * seen + lean * ((step + 1) / 8)) }
      }),
    }
  })
  return {
    key: money, name: BANKS[money].name,
    path: { actual: { label: 'Policy rate', points: actual }, expected: [{ key: 'now', label: 'Markets now', asOf: LAST_DAY, points: PRICED[money].map((value, step) => ({ date: quarterAfter('2027-03-15', step), value })) }], earlier },
  }
}

/** Rising and cutting stretches: from the first move that way to the last before the next turn. */
function policySpans(money: Money): SeriesSpan[] {
  const moves = POLICY[money].slice(1).map(([date, value], index) => ({ date, up: value > POLICY[money][index][1] }))
  const spans: SeriesSpan[] = []
  moves.forEach((move, index) => {
    if (index > 0 && moves[index - 1].up === move.up) return
    const run = moves.slice(index)
    const turn = run.findIndex((other) => other.up !== move.up)
    const last = run[turn === -1 ? run.length - 1 : turn - 1]
    spans.push({ from: move.date, to: last.date, label: move.up ? 'ECB raising' : 'ECB cutting', look: move.up ? 'measure' : 'ink' })
  })
  return spans
}

/* ---------- Yields ---------- */

const TENORS = { '3M': '3 months', '2Y': '2 years', '10Y': '10 years' } as const
type Tenor = keyof typeof TENORS
const yields = new Map<string, readonly SeriesPoint[]>()
const MONEY: readonly Money[] = ['EUR', 'USD', 'GBP', 'JPY', 'CHF']
/** The rate a loan of that length can expect: the policy rate over the quarters it runs, then a premium. */
function yieldOf(money: Money, tenor: Tenor): readonly SeriesPoint[] {
  const id = `${money}${tenor}`
  const known = yields.get(id)
  if (known) return known
  const [from, to, premium, noise] = { '3M': [0, 1, 0.05, 0.03], '2Y': [0, 7, 0.12, 0.1], '10Y': [-9, 14, 1.05, 0.14] }[tenor]
  const wander = dailySeries('2007-01-05', { seed: 811 + MONEY.indexOf(money) * 7 + from, noise, absolute: true, decimals: 4, memory: 0.99, through: [['2007-01-05', 0], [LAST_DAY, 0]] }).filter((_, index) => index % 5 === 0)
  const scale = money === 'JPY' || money === 'CHF' ? 0.6 : 1
  const points = wander.map((point) => {
    let sum = 0
    for (let step = from; step <= to; step += 1) sum += later(money, quarterAfter(point.date, step))
    return { date: point.date, value: round(sum / (to - from + 1) + (premium + point.value) * scale) }
  })
  yields.set(id, points)
  return points
}

const yearsOf = (points: readonly SeriesPoint[], year: number) => points.filter((point) => point.date.startsWith(String(year)))
const mean = (points: readonly SeriesPoint[]) => points.reduce((sum, point) => sum + point.value, 0) / points.length
/** The last value before a year begins, and its last value. */
function yearChange(points: readonly SeriesPoint[], year: number): number {
  const before = points.filter((point) => point.date < `${year}`).at(-1)!, end = yearsOf(points, year).at(-1)!
  return (end.value / before.value - 1) * 100
}
const YEARS = Array.from({ length: 12 }, (_, index) => 2015 + index)
const yearItem = (year: number) => ({ key: String(year), label: String(year), name: year === 2026 ? `2026, to ${formatInstrumentDate(LAST_DAY)}` : String(year) })

/* ---------- Prices ---------- */

const homeInflation = monthlySeries('2010-01', {
  seed: 907, noise: 0.18, absolute: true, decimals: 1,
  through: [['2010-01', 0.9], ['2011-10', 3], ['2014-12', -0.2], ['2016-05', -0.1], ['2018-10', 2.2], ['2020-12', -0.3], ['2022-10', 10.6], ['2023-10', 2.9], ['2024-09', 1.8], ['2025-06', 2], [LAST_MONTH, 2.1]],
})
const homeExpected = monthlySeries('2010-01', {
  seed: 911, noise: 0.06, absolute: true, decimals: 1, memory: 0.9,
  through: [['2010-01', 1.3], ['2012-01', 1.7], ['2015-01', 0.4], ['2018-10', 1.7], ['2020-12', 0.9], ['2022-10', 5.8], ['2023-10', 2.7], ['2024-09', 2], [LAST_MONTH, 2]],
})
const policyMonths = homeInflation.map((point) => ({ date: point.date, value: policyOn('EUR', `${point.date}-28`) }))

/** The euro after prices in both places, against the basket; only its place on the fact strip is shown here. */
const real = monthlySeries('2000-01', { seed: 919, noise: 0.018, through: [['2000-01', 93], ['2004-12', 108], ['2009-10', 110], ['2015-04', 91], ['2018-05', 98], ['2022-09', 89], ['2025-06', 98], [LAST_MONTH, 94]] })
const lastTwenty = real.slice(-240)
const realGap = round((latest(real).value / mean(lastTwenty) - 1) * 100, 1)

/* ---------- Funds held from abroad ---------- */

const EURO_FUNDS = [
  { key: 'qaeus', name: 'Qa Euro Stocks ETF', points: dailySeries('2014-12-31', { seed: 941, noise: 0.018, through: [['2014-12-31', 31], ['2016-02-11', 28], ['2018-01-22', 40], ['2020-02-19', 43], ['2020-03-18', 27], ['2021-11-17', 52], ['2022-09-29', 39], ['2024-12-30', 61], ['2025-12-18', 73], [LAST_DAY, 82]] }) },
  { key: 'qaeub', name: 'Qa Euro Government Bond ETF', points: dailySeries('2014-12-31', { seed: 947, noise: 0.006, through: [['2014-12-31', 104], ['2016-09-01', 111], ['2018-10-01', 107], ['2020-12-15', 119], ['2022-10-21', 92], ['2023-10-19', 90], ['2025-12-18', 99], [LAST_DAY, 101]] }) },
]
function reached(fund: readonly SeriesPoint[], rate: readonly SeriesPoint[], from: string, to: string): ReachedYou {
  const on = (points: readonly SeriesPoint[], date: string) => points.filter((point) => point.date <= date).at(-1)!
  const home = round((on(fund, to).value / on(fund, from).value - 1) * 100, 1)
  const total = round((on(fund, to).value * on(rate, to).value / (on(fund, from).value * on(rate, from).value) - 1) * 100, 1)
  return { parts: [{ key: 'home', name: 'Fund, in euros', value: home }, { key: 'currency', name: 'Currency', value: round(total - home, 1) }], total: { name: 'What reached you', value: total }, from, to }
}
const SINCE = { '1Y': '2025-12-18', '5Y': '2021-12-17', '10Y': '2016-12-16' } as const

/* ---------- Against the others ---------- */

const PERIODS = { '1W': '2026-12-11', '1M': '2026-11-18', '3M': '2026-09-18', '1Y': '2025-12-18', '5Y': '2021-12-20' } as const
const LISTED = [['USD', 'US dollar', 'us-dollar'], ...DOLLAR.map(([code, name, slug]) => [code, name, slug])] as [string, string, string][]
function against(period: keyof typeof PERIODS): CurrencyOverview['others'][string] {
  const from = PERIODS[period]
  const moved = (points: readonly SeriesPoint[]) => round((latest(points).value / points.find((point) => point.date >= from)!.value - 1) * 100)
  return {
    rows: LISTED.map(([code, name, slug]) => ({ key: code, name, href: boardHref('currency', slug), value: moved(euroIn(code)) })).sort((a, b) => b.value - a.value),
    basket: moved(BASKET),
  }
}
let ranked: CurrencyOverview['others'] | null = null
const allOthers = () => (ranked ??= Object.fromEntries((Object.keys(PERIODS) as (keyof typeof PERIODS)[]).map((key) => [key, against(key)])))

/* ---------- How usual the level is ---------- */

const BINS = 56
function densityOf(points: readonly SeriesPoint[], key: string, label: string): DensityRow {
  const values = points.map((point) => point.value)
  const low = values.reduce((a, b) => Math.min(a, b)), high = values.reduce((a, b) => Math.max(a, b))
  const counts = Array.from({ length: BINS }, () => 0)
  for (const value of values) counts[Math.min(BINS - 1, Math.floor(((value - low) / (high - low)) * BINS))] += 1
  const smooth = counts.map((_, at) => [-2, -1, 0, 1, 2].reduce((sum, by) => sum + (counts[at + by] ?? 0) * [1, 2, 3, 2, 1][by + 2], 0) / 9)
  const most = Math.max(...smooth), now = values[values.length - 1]
  return { key, label, low, high, density: smooth.map((count) => round(count / most, 3)), below: Math.round((values.filter((value) => value < now).length / values.length) * 100) }
}

/* ---------- With shares ---------- */

const worldFund = FUND.series.find((series) => series.key === 'price')!.points
/** The last value of every month, with its month. */
export function monthEnds(points: readonly SeriesPoint[]): SeriesPoint[] {
  return points.filter((point, index) => points[index + 1]?.date.slice(0, 7) !== point.date.slice(0, 7)).map((point) => ({ date: point.date.slice(0, 7), value: point.value }))
}
function monthDots(rate: readonly SeriesPoint[], years: number): ScatterItem[] {
  const shares = monthEnds(worldFund), rates = new Map(monthEnds(rate).map((point) => [point.date, point.value]))
  const dots = shares.slice(1).map((point, index) => {
    const before = shares[index]
    return { key: point.date, name: formatInstrumentDate(point.date), x: round((point.value / before.value - 1) * 100, 1), y: round((rates.get(point.date)! / rates.get(before.date)! - 1) * 100, 1) }
  }).slice(-years * 12)
  const worst = new Set([...dots].sort((a, b) => a.x - b.x).slice(0, 10).map((dot) => dot.key))
  return dots.map((dot) => ({ ...dot, filled: worst.has(dot.key) }))
}

/* ---------- Overview ---------- */

const said = (code: Reader): Pick<InstrumentIdentity, 'value' | 'change'> => ({
  value: { value: latest(euroIn(code)).value, unit: rateUnit(code), lead: '1 EUR =', dateLabel: 'Daily rate', date: LAST_DAY },
  change: changeOver(euroIn(code), '1D', PRICE_CHANGE),
})
export const EURO_IDENTITY: InstrumentIdentity = {
  kind: 'currency', name: 'Euro', code: 'EUR', line: 'Currency · euro area', ...said('USD'),
  views: { currency: Object.fromEntries(READERS.map((code) => [code, said(code)])) },
}

function connectionsOf(reader: Reader): Connection[] {
  const portugal = EURO.connections.find((item) => item.key === 'pt')!
  const rates: Connection = { key: 'ecb', kind: 'central-bank', name: BANKS.EUR.name, href: boardHref('central-bank', BANKS.EUR.slug), basis: 'sets its interest rate' }
  const other: Connection = { key: 'bank', kind: 'central-bank', name: BANKS[reader].name, href: boardHref('central-bank', BANKS[reader].slug), basis: `sets the rate for ${PLURALS[reader]}` }
  return [
    { key: 'qab', kind: 'company', name: 'Qa Banco do Atlântico', href: '/stocks/QAB', basis: '72% of its revenue is in EUR' },
    ...EURO.connections.filter((item) => item.key !== 'pt'),
    { ...portugal, basis: 'uses the euro' },
    { key: 'oil', kind: 'commodity', name: 'Crude oil', href: boardHref('commodity', 'crude-oil'), basis: 'the euro area buys 97% of it abroad', ...trendOver(OIL.series[0].points, '1Y', PRICE_CHANGE) },
    rates, other,
    ...(reader === 'USD' ? [{ key: 'cpi', kind: 'macro' as const, name: 'US inflation', href: boardHref('macro', 'us-inflation'), basis: 'prices behind the US dollar', ...trendOver(INFLATION.series[0].points, '1Y', STATISTIC_CHANGE) }] : []),
  ]
}

const overviews = new Map<Reader, CurrencyOverview>()
export function euroOverview(reader: Reader): CurrencyOverview {
  const known = overviews.get(reader)
  if (known) return known
  const rate = euroIn(reader)
  const gap = round(latest(yieldOf('EUR', '2Y')).value - latest(yieldOf(reader, '2Y')).value)
  const pairYear = changeFact(rate, '1Y', PRICE_CHANGE)
  const funds: ForeignFund[] = EURO_FUNDS.map(({ key, name, points }) => ({
    key, name, href: `${INSTRUMENT_KINDS.fund.basePath}/${key.toUpperCase()}`, currency: 'EUR',
    periods: Object.fromEntries(Object.entries(SINCE).map(([period, from]) => [period, reached(points, rate, from, LAST_DAY)])),
    years: YEARS.map((year) => {
      const { parts, total } = reached(points, rate, `${year - 1}-12-31`, year === 2026 ? LAST_DAY : `${year}-12-31`)
      return { ...yearItem(year), values: parts.map((part) => part.value), total: total.value }
    }),
  }))
  const view: CurrencyOverview = {
    identity: { ...EURO_IDENTITY, ...said(reader) },
    facts: [
      { key: 'basket', label: 'Against its trade basket', value: { number: changeOver(BASKET, '1Y', PRICE_CHANGE)!.value, unit: PERCENT, signed: 'price' }, note: 'in 1 year' },
      { ...pairYear, key: 'pair', label: `Against the ${NAMES[reader]}`, note: 'in 1 year' },
      { key: 'policy', label: 'ECB rate', value: { number: policyOn('EUR', LAST_DAY), unit: { kind: 'percent', decimals: 2 } }, note: `next decision ${formatInstrumentDate(BANKS.EUR.next)}` },
      { key: 'gap', label: `2-year yield, less ${reader}`, value: { number: gap, unit: { kind: 'points' }, signed: 'neutral' }, note: formatInstrumentDate(LAST_DAY) },
      { key: 'real', label: 'Real value', value: { number: realGap, unit: PERCENT, signed: 'neutral' }, note: 'from its 20-year average' },
      // What options price: a middling year's daily move over the 63 trading days of a quarter.
      { key: 'priced', label: 'Move priced, 3 months', value: { text: `±${formatInstrumentValue(round(usualMove(rate, '1Y') * 1.48 * Math.sqrt(63) * 0.55, 1), PERCENT)}` }, note: 'by options, 68% of outcomes' },
    ],
    rate: { pair: rateView(rate, 'Rate'), basket: rateView(BASKET, 'Trade basket') },
    policy: policySpans('EUR'),
    others: allOthers(),
    funds,
    levels: {
      value: latest(rate).value, date: LAST_DAY,
      rows: ([['1 year', 261], ['5 years', 1305], ['10 years', 2609], ['Since 1999', rate.length]] as const).map(([label, days]) => densityOf(rate.slice(-days), label, label)),
    },
    withShares: { '5': monthDots(rate, 5), '10': monthDots(rate, 10), all: monthDots(rate, 40) },
    connections: connectionsOf(reader),
  }
  overviews.set(reader, view)
  return view
}

/* ---------- Rates tab ---------- */

export function euroRates(reader: Reader): CurrencyRates {
  const rate = euroIn(reader)
  const lines = (tenor: Tenor): RateView => {
    const series: InstrumentSeries[] = [{ key: 'eur', label: 'EUR', points: yieldOf('EUR', tenor) }, { key: 'other', label: reader, points: yieldOf(reader, tenor) }]
    return { series, ranges: rangesFor(series, ['1Y', '5Y', '10Y'], RATE_CHANGE).map((range) => ({ ...range, changes: [] })) }
  }
  const inYear = (money: Money, tenor: '1M' | '3M', year: number) => (tenor === '3M'
    ? mean(yearsOf(yieldOf(money, '3M'), year))
    : mean(months(`${year}-01`).filter((month) => month.startsWith(String(year))).map((month) => ({ date: month, value: policyOn(money, `${month}-28`) }))))
  const hedge = (tenor: '1M' | '3M') => YEARS.map((year) => ({
    ...yearItem(year), values: [round(inYear(reader, tenor, year) - inYear('EUR', tenor, year), 1), round(yearChange(rate, year), 1)],
  }))
  const prices = (points: readonly SeriesPoint[], label: string): RateView => {
    const series: InstrumentSeries[] = [{ key: 'policy', label: 'ECB rate', points: policyMonths, draw: 'steps' }, { key: 'prices', label, points }]
    return { series, ranges: rangesFor(series, ['5Y', '10Y', 'All'], STATISTIC_CHANGE).map((range) => ({ ...range, changes: [] })) }
  }
  return {
    banks: [pathOf('EUR', 0), pathOf(reader, MONEY.indexOf(reader))],
    yields: { '3M': lines('3M'), '2Y': lines('2Y'), '10Y': lines('10Y') },
    hedge: { '1M': hedge('1M'), '3M': hedge('3M') },
    extra: YEARS.map((year) => {
      const interest = round(inYear('EUR', '3M', year) - inYear(reader, '3M', year), 1), currency = round(yearChange(rate, year), 1)
      return { ...yearItem(year), values: [interest, currency], total: round(interest + currency, 1) }
    }),
    afterInflation: { past: prices(homeInflation, 'Inflation'), expected: prices(homeExpected, 'Inflation expected') },
  }
}

/* ---------- Companies tab ---------- */

const EURO_AREA = 'Euro area', ABROAD = 'Elsewhere'
type Line = readonly [code: string, name: string, country: string, sector: string, revenue: number | null, cost: number | null, debt: number | null, filing: string]
const LEDGER: readonly Line[] = [
  ['QAE', 'Qa Energia do Tejo', 'Portugal', 'Utilities', 81, 74, 88, 'annual report, 2025'],
  ['QAB', 'Qa Banco do Atlântico', 'Portugal', 'Banks', 72, 61, 66, 'annual report, 2025'],
  ['QATL', 'Qa Telecom Loire', 'France', 'Telecom', 64, 70, 79, 'annual report, 2025'],
  ['QAMR', 'Qa Motoren Rhein', 'Germany', 'Cars', 38, 57, 49, 'annual report, 2025'],
  ['QALG', 'Qa Leather Goods', 'France', 'Shops', 24, 62, 71, 'annual report, 2025'],
  ['QAIR', 'Qa Aircraft Iberia', 'Spain', 'Industry', 21, 54, null, 'annual report, 2025'],
  ['QAQ', 'Qa Fifteen Years of Quarters Inc.', 'Ireland', 'Technology', 22, 31, 40, '10-K, Dec 2025'],
  ['QANO', 'Qa Northern Oil plc', 'United Kingdom', 'Energy', 24, 18, 29, 'annual report, 2025'],
  ['QAM', 'Qa Medical', 'Denmark', 'Health care', 24, 27, 58, 'annual report, 2025'],
  ['QAFD', 'Qa Foods', 'Switzerland', 'Food', 27, 25, 34, 'annual report, 2025'],
  ['QACN', 'Qa Card Network', 'United States', 'Payments', 17, null, 12, '10-K, Dec 2025'],
  ['QASW', 'Qa Semiconductor Works', 'United States', 'Technology', 9, 6, 21, '10-K, Sep 2025'],
  ['QAMO', 'Qa Motors', 'Japan', 'Cars', 12, 8, 5, 'annual report, Mar 2026'],
]
const inEuroArea = (country: string) => ['Portugal', 'France', 'Germany', 'Spain', 'Ireland'].includes(country)
const EXPOSURES: Exposure[] = LEDGER.map(([code, name, country, sector, revenue, cost, debt, filing]) => ({
  key: code, name, href: `/stocks/${code}`, home: inEuroArea(country) ? EURO_AREA : ABROAD, sector: `${sector} · ${country}`, revenue, cost, debt, filing,
  net: revenue === null || cost === null || debt === null ? null : round(revenue - cost - debt, 0),
}))

/** Effect of the company's own stated move, in percent of profit or equity, for two years. */
const STATED: readonly (readonly [code: string, move: string, filing: string, profit: readonly [number, number], equity: readonly [number, number]])[] = [
  ['QALG', 'Euro 10% stronger', 'annual report', [-9.4, -8.1], [-3.2, -2.9]],
  ['QAIR', 'Euro 10% stronger', 'annual report', [-7.8, -8.6], [-5.1, -5.6]],
  ['QAMR', 'Euro 10% stronger', 'annual report', [-6.1, -5.2], [-2.4, -2]],
  ['QAQ', 'Euro 10% stronger', '10-K', [-2.7, -2.2], [-1.1, -0.9]],
  ['QASW', 'Euro 10% stronger', '10-K', [1.4, 1.1], [0.4, 0.4]],
  ['QACN', 'Euro 10% stronger', '10-K', [3.6, 3.3], [1.2, 1]],
  ['QANO', 'Euro 5% stronger', 'annual report', [0.9, 0.6], [0.3, 0.2]],
  ['QAM', 'Euro 5% stronger', 'annual report', [1.8, 1.6], [0.7, 0.6]],
  ['QAFD', 'Euro 5% stronger', 'annual report', [2.2, 2.4], [1.3, 1.5]],
]
const companyName = (code: string) => LEDGER.find((line) => line[0] === code)![1]
function statedRows(measure: 'profit' | 'equity', year: 2025 | 2024): DotRow[] {
  return STATED.map(([code, move, filing, profit, equity]) => {
    const value = (measure === 'profit' ? profit : equity)[year === 2025 ? 0 : 1]
    return { key: code, label: companyName(code), basis: `${filing}, ${year}`, href: `/stocks/${code}`, group: move, marks: [{ key: 'effect', label: move, value, look: 'own' as const }], end: `${value > 0 ? '+' : '\u2212'}${Math.abs(value).toFixed(1)}%` }
  })
}

const QUARTERS = Array.from({ length: 12 }, (_, index) => ({ year: 2023 + Math.floor((index + 3) / 4), quarter: ((index + 3) % 4) + 1 }))
/** Growth without currency; what the currency did to it follows the euro's own quarter. */
function growthOf(code: string, seed: number, own: readonly number[], abroad: number): CurrencyCompanies['growth'][number] {
  const random = seeded(seed)
  return {
    key: code, name: companyName(code),
    quarters: QUARTERS.map(({ year, quarter }, index) => {
      const end = `${year}-${String(quarter * 3).padStart(2, '0')}`, before = `${year - 1}-${String(quarter * 3).padStart(2, '0')}`
      const at = (month: string) => mean(BASKET.filter((point) => point.date.startsWith(month)))
      const effect = -(at(end) / at(before) - 1) * 100 * abroad
      const without = round(own[index % own.length] + (random() - 0.5) * 1.6, 1)
      return { key: end, label: `Q${quarter} '${String(year).slice(2)}`, name: `Q${quarter} ${year}`, values: [round(without + effect, 1), without] }
    }),
  }
}

/** Companies that report in euros: yearly sales in billions, and where they are made. */
const SALES: readonly (readonly [code: string, sales: number, places: Readonly<Record<string, number>>])[] = [
  ['QAMR', 74, { euro: 38, us: 24, china: 22, other: 16 }],
  ['QAB', 9, { euro: 72, us: 6, other: 22 }],
  ['QATL', 41, { euro: 64, uk: 9, other: 27 }],
  ['QALG', 62, { euro: 24, us: 26, china: 27, other: 23 }],
  ['QAIR', 58, { euro: 21, us: 33, china: 17, other: 29 }],
  ['QAE', 17, { euro: 81, us: 11, other: 8 }],
  ['QAQ', 12, { euro: 22, us: 64, china: 8, other: 6 }],
]
const PLACES: readonly (readonly [key: string, name: string, slug: string | null])[] = [['euro', 'Euro area', null], ['us', 'United States', 'united-states'], ['uk', 'United Kingdom', 'united-kingdom'], ['china', 'China', 'china'], ['other', 'Other countries', null]]
const allSales = SALES.reduce((sum, [, sales]) => sum + sales, 0)
const HOMES = ['Germany', 'France', 'Spain', 'Ireland', 'Portugal']
const homeOf = (code: string) => LEDGER.find((line) => line[0] === code)![2]
const salesFlows = SALES.flatMap(([code, sales, places]) => Object.entries(places).map(([place, share]) => ({ path: [homeOf(code), code, place], value: Math.round(sales * share * 1e7) })))
const through = (key: string) => round(salesFlows.reduce((sum, flow) => (flow.path.includes(key) ? sum + flow.value : sum), 0), 0)

const FUNDS: readonly (readonly [code: string, name: string, listed: 'us' | 'europe', share: number, note: string])[] = [
  ['QAEUS', 'Qa Euro Stocks ETF', 'europe', 100, 'not hedged'],
  ['QAEUB', 'Qa Euro Government Bond ETF', 'europe', 100, 'not hedged'],
  ['QAEZH', 'Qa Euro Area Hedged ETF', 'us', 96, 'hedged to USD'],
  ['QAEUZ', 'Qa Euro Area ETF', 'us', 96, 'not hedged'],
  ['QADEV', 'Qa Developed ex US ETF', 'us', 31, 'not hedged'],
  ['QAWLD', 'Qa World Equity ETF', 'us', 18, 'not hedged'],
  ['QAWLH', 'Qa World Hedged ETF', 'europe', 18, 'hedged to EUR'],
  ['QABND', 'Qa Global Bond ETF', 'us', 22, 'hedged to USD'],
]
const fundRows = (listed: 'all' | 'us' | 'europe'): RankedRow[] => FUNDS.filter((fund) => listed === 'all' || fund[2] === listed).sort((a, b) => b[3] - a[3])
  .map(([code, name, , share, note]) => ({ key: code, name, href: ['QAWLD', 'QABND'].includes(code) ? boardHref('fund', code.toLowerCase()) : `/stocks/${code}`, value: share, basis: note }))

export const EURO_COMPANIES: CurrencyCompanies = {
  exposures: EXPOSURES,
  stated: { 'profit/2025': statedRows('profit', 2025), 'profit/2024': statedRows('profit', 2024), 'equity/2025': statedRows('equity', 2025), 'equity/2024': statedRows('equity', 2024) },
  growth: [growthOf('QALG', 971, [9, 7, 4, 3, 2, 1, 1, 2, 4, 5, 6, 5], 0.76), growthOf('QAMR', 977, [6, 4, 2, -1, -3, -2, 1, 2, 3, 2, 3, 4], 0.62), growthOf('QAFD', 983, [6, 5, 4, 3, 3, 3, 2, 2, 3, 3, 3, 4], 0.35)],
  sellsWhere: {
    stages: [{ key: 'home', name: 'Based in' }, { key: 'company', name: 'Reports in EUR' }, { key: 'place', name: 'Sells in' }],
    nodes: [
      ...HOMES.map((home) => ({ key: home, name: home, stage: 'home', value: through(home), href: boardHref('country', home.toLowerCase()) })),
      ...[...SALES].sort((a, b) => HOMES.indexOf(homeOf(a[0])) - HOMES.indexOf(homeOf(b[0])) || b[1] - a[1]).map(([code]) => ({ key: code, name: companyName(code), stage: 'company', value: through(code), href: `/stocks/${code}` })),
      ...PLACES.map(([key, name, slug]) => ({ key, name, stage: 'place', value: through(key), href: slug ? boardHref('country', slug) : undefined, kind: key === 'other' ? 'rest' as const : undefined })),
    ],
    flows: salesFlows,
  },
  funds: { all: fundRows('all'), us: fundRows('us'), europe: fundRows('europe') },
}
/** All of them together, in euros. */
export const EURO_SALES_TOTAL = allSales * 1e9
