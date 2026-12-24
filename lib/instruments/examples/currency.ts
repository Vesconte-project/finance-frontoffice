import { formatInstrumentDate } from '../format'
import type { DotRow } from '../charts-rows'
import type { DensityRow } from '../charts-market'
import type { ExpectedLine, ScatterItem } from '../charts-time'
import type { CurrencyCompanies, CurrencyOverview, CurrencyRates, Exposure, ForeignFund, RateView, YourReturn } from '../currency'
import type { StudyView } from '../study'
import type { Connection, InstrumentIdentity, InstrumentSeries, InstrumentUnit, RankedRow, SeriesPoint } from '../view'
import { bankOf, expectedOn, expectedPath, nextDecision, policyOn } from './banks'
import { sharesWhenMoved, type Moved } from './moved'
import { pageHref, stockHref } from './open'
import { FUND_NAMES, weightIn } from './companies'
import { US, yieldToday } from './bonds'
import { countryFigures, inflationPath } from './countries'
import { changeOver, latest, PRICE_CHANGE, RATE_CHANGE, rangesFor, standing, STATISTIC_CHANGE, trendOver, usualMoves } from './derive'
import { EURO_INFLATION, INFLATION_12M } from './economy'
import { MONEY_NAMES } from './reader-money'
import { dailySeries, LAST_DAY, LAST_MONTH, monthlySeries, seeded, weeklySeries, withPayouts } from './seed'
import { FUND_PRICE } from './markets'
import { BASKET, CURRENCIES, euroIn, rateBetween } from './prices'
import { FUND } from './shell'
import { byDate, monthEnds, round } from './sums'
import { dollarChoice } from '../view-choices'
import type { CurrencyView, TabChoices } from '../../view-params'

/**
 * The euro's example world. Every rate comes from prices.ts and every policy rate from banks.ts, so the pairs, the trade basket, the ranking, the reader's return and the
 * cost of protection cannot disagree. All of it is invented. tests/currency-commodity-fixtures.test.ts
 * checks the sums.
 */

const PERCENT: InstrumentUnit = { kind: 'percent' }

/* ---------- Rates ---------- */

/** The currencies a reader can choose on this page; the first is the page's default. Someone whose own money is the euro reads it against its trade basket. */
export const READERS = ['USD', 'EUR', 'GBP', 'JPY', 'CHF'] as const
export type Reader = (typeof READERS)[number]
/** The currency a page names beside the euro: the reader's, or the dollar for a reader in euros. */
type Other = Exclude<Reader, 'EUR'>
export const otherOf = (reader: Reader): Other => (reader === 'EUR' ? 'USD' : reader)
const PLACE_NAMES: Record<Other, string> = { USD: 'US', GBP: 'UK', JPY: 'Japan', CHF: 'Switzerland' }
const SHORT_NAMES: Record<Other, string> = { USD: 'dollar', GBP: 'pound', JPY: 'yen', CHF: 'franc' }
export const PLURALS: Record<Reader, string> = { USD: 'US dollars', EUR: 'euros', GBP: 'British pounds', JPY: 'Japanese yen', CHF: 'Swiss francs' }
export const readerOf = (asked: string | null | undefined): Reader => READERS.find((code) => code === asked) ?? 'USD'
const rateUnit = (code: string): InstrumentUnit => ({ kind: 'rate', currency: code })

const KEYS = ['1M', '3M', '1Y', '5Y', '10Y', 'All'] as const
function rateView(points: readonly SeriesPoint[], label: string): RateView {
  const series: InstrumentSeries[] = [{ key: 'rate', label, points }]
  return { series, ranges: rangesFor(series, KEYS, PRICE_CHANGE) }
}

/* ---------- Central banks ---------- */

type Money = Reader
const quarterAfter = (date: string, steps: number) => {
  const [year, month] = date.split('-').map(Number)
  return new Date(Date.UTC(year, month - 1 + steps * 3, 15)).toISOString().slice(0, 10)
}
/** What came to be, or what is priced now for the quarters still ahead. */
const later = (money: Money, date: string) => (date <= LAST_DAY ? policyOn(money, date)! : expectedOn(money, date))

const months = (from: string) => monthlySeries(from, { seed: 1, noise: 0, through: [[from, 1], [LAST_MONTH, 1]] }).map((point) => point.date)

function pathOf(money: Money, index: number): CurrencyRates['banks'][number] {
  const random = seeded(700 + index)
  const actual = [...months('2016-01').map((month) => ({ date: `${month}-28`, value: policyOn(money, `${month}-28`)! })), { date: LAST_DAY, value: policyOn(money, LAST_DAY)! }]
  const earlier: ExpectedLine[] = Array.from({ length: 20 }, (_, edition) => {
    const asOf = quarterAfter('2016-12-15', edition * 2)
    const now = policyOn(money, asOf)!
    const lean = (random() - 0.5) * 0.35, seen = 0.25 + random() * 0.35
    return {
      key: asOf, label: 'Then', asOf,
      points: Array.from({ length: 8 }, (_, step) => {
        const date = quarterAfter(asOf, step + 1)
        return { date, value: round(now + (later(money, date) - now) * seen + lean * ((step + 1) / 8)) }
      }),
    }
  })
  return {
    key: money, name: bankOf(money).name,
    path: { actual: { label: 'Policy rate', points: actual }, expected: [{ key: 'now', label: 'Now', asOf: LAST_DAY, points: expectedPath(money) }], earlier },
  }
}

/* ---------- Yields ---------- */

type Tenor = '3M' | '2Y' | '10Y'
const yields = new Map<string, readonly SeriesPoint[]>()
const MONEY: readonly Money[] = ['EUR', 'USD', 'GBP', 'JPY', 'CHF']
const HOME: Partial<Record<Money, string>> = { GBP: 'united-kingdom', JPY: 'japan', CHF: 'switzerland' }
/** The rate a loan of that length can expect: the policy rate over the quarters it runs, then a premium. */
function yieldOf(money: Money, tenor: Tenor): readonly SeriesPoint[] {
  const id = `${money}${tenor}`
  const known = yields.get(id)
  if (known) return known
  if (money === 'USD') {
    // The dollar's own market is drawn day by day on the yields page: the same Fridays from there.
    const points = US[tenor.toLowerCase() as '3m' | '2y' | '10y'].filter((point) => point.date >= '2007-01-05' && new Date(point.date).getUTCDay() === 5)
    yields.set(id, points)
    return points
  }
  const [from, to, premium, noise] = { '3M': [0, 1, 0.05, 0.03], '2Y': [0, 7, 0.12, 0.1], '10Y': [-9, 14, 1.05, 0.14] }[tenor]
  const wander = dailySeries('2007-01-05', { seed: 811 + MONEY.indexOf(money) * 7 + from, noise, absolute: true, decimals: 4, memory: 0.99, through: [['2007-01-05', 0], [LAST_DAY, 0]] }).filter((_, index) => index % 5 === 0)
  const scale = money === 'JPY' || money === 'CHF' ? 0.6 : 1
  const points = wander.map((point) => {
    let sum = 0
    for (let step = from; step <= to; step += 1) sum += later(money, quarterAfter(point.date, step))
    return { date: point.date, value: round(sum / (to - from + 1) + (premium + point.value) * scale) }
  })
  // Led over its last year to today's yield, as the bond pages state it.
  const gap = HOME[money] ? yieldToday(HOME[money], tenor.toLowerCase() as '3m' | '2y' | '10y') - latest(points).value : 0
  const led = points.map((point, index) => ({ ...point, value: round(point.value + gap * Math.max(0, 1 - (points.length - 1 - index) / 52)) }))
  yields.set(id, led)
  return led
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

const homeInflation = EURO_INFLATION.filter((point) => point.date >= '2010-01')
const homeExpected = monthlySeries('2010-01', {
  seed: 911, noise: 0.06, absolute: true, decimals: 1, memory: 0.9,
  through: [['2010-01', 1.3], ['2012-01', 1.7], ['2015-01', 0.4], ['2018-10', 1.7], ['2020-12', 0.9], ['2022-10', 5.8], ['2023-10', 2.7], ['2024-09', 2], [LAST_MONTH, 2]],
})
const policyMonths = homeInflation.map((point) => ({ date: point.date, value: policyOn('EUR', `${point.date}-31`)! }))

/** The euro after prices in both places, against the basket. */
const real = monthlySeries('2000-01', { seed: 919, noise: 0.018, through: [['2000-01', 93], ['2004-12', 108], ['2009-10', 110], ['2015-04', 91], ['2018-05', 98], ['2022-09', 89], ['2025-06', 98], [LAST_MONTH, 94]] })
const lastTwenty = real.slice(-240)
const realValue = real.map(({ date, value }) => ({ date, value: round((value / mean(lastTwenty) - 1) * 100, 1) }))

/* ---------- Funds held from abroad ---------- */

/** Priced at home, with what each pays in a year reinvested: a bond fund's interest is much of what it gives. */
const EURO_FUNDS = [
  { key: 'qaeus', name: 'Qa Euro Stocks ETF', points: withPayouts(dailySeries('2014-12-31', { seed: 941, noise: 0.018, through: [['2014-12-31', 31], ['2016-02-11', 28], ['2018-01-22', 40], ['2020-02-19', 43], ['2020-03-18', 27], ['2021-11-17', 52], ['2022-09-29', 39], ['2024-12-30', 61], ['2025-12-18', 73], [LAST_DAY, 82]] }), 2.6).reinvested },
  { key: 'qaeub', name: 'Qa Euro Government Bond ETF', points: withPayouts(dailySeries('2014-12-31', { seed: 947, noise: 0.006, through: [['2014-12-31', 104], ['2016-09-01', 111], ['2018-10-01', 107], ['2020-12-15', 119], ['2022-10-21', 92], ['2023-10-19', 90], ['2025-12-18', 99], [LAST_DAY, 101]] }), 2.1).reinvested },
]
/** Ten thousand put in: what the fund made of it at home, then what the exchange rate made of that. */
const PUT_IN = 10_000
const fromTo = (points: readonly SeriesPoint[], from: string, to: string) => {
  const on = (date: string) => points.filter((point) => point.date <= date).at(-1)!.value
  return on(to) / on(from)
}
function yourReturn(fund: readonly SeriesPoint[], rate: readonly SeriesPoint[], from: string, to: string): YourReturn {
  const home = fromTo(fund, from, to), currency = fromTo(rate, from, to)
  const percent = (ratio: number) => round((ratio - 1) * 100, 1)
  return { putIn: PUT_IN, atHome: { amount: Math.round(PUT_IN * home), change: percent(home) }, yours: { amount: Math.round(PUT_IN * home * currency), change: percent(home * currency) }, currency: percent(currency), from, to }
}
/** The day the chart of the rate starts a range on: one start for a period, wherever it is printed. */
const startsOf = (rate: readonly SeriesPoint[]) => rateView(rate, 'Rate').ranges.filter(({ key }) => ['1Y', '5Y', '10Y'].includes(key)).map(({ key, from }) => [key, rate.find((point) => point.date >= from)!.date] as const)

/* ---------- Against the others ---------- */

const PERIODS = { '1W': '2026-12-11', '1M': '2026-11-18', '3M': '2026-09-18', '1Y': '2025-12-18', '5Y': '2021-12-20' } as const
const LISTED = [['USD', 'US dollar', 'us-dollar'], ...CURRENCIES.map(([code, name, slug]) => [code, name, slug])] as [string, string, string][]
function against(period: keyof typeof PERIODS): CurrencyOverview['others'][string] {
  const from = PERIODS[period]
  const moved = (points: readonly SeriesPoint[]) => round((latest(points).value / points.find((point) => point.date >= from)!.value - 1) * 100)
  return {
    rows: LISTED.map(([code, name, slug]) => ({ key: code, name, href: pageHref('currency', slug), value: moved(euroIn(code)) })).sort((a, b) => b.value - a.value),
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

function monthDots(rate: readonly SeriesPoint[], years: number): ScatterItem[] {
  const shares = monthEnds(FUND_PRICE), rates = new Map(monthEnds(rate).map((point) => [point.date, point.value]))
  const dots = shares.slice(1).map((point, index) => {
    const before = shares[index]
    return { key: point.date, name: formatInstrumentDate(point.date), x: round((point.value / before.value - 1) * 100, 1), y: round((rates.get(point.date)! / rates.get(before.date)! - 1) * 100, 1) }
  }).slice(-years * 12)
  const worst = new Set([...dots].sort((a, b) => a.x - b.x).slice(0, 10).map((dot) => dot.key))
  return dots.map((dot) => ({ ...dot, filled: worst.has(dot.key) }))
}

/* ---------- Overview ---------- */

const said = (code: Reader): Pick<InstrumentIdentity, 'value' | 'change'> => (code === 'EUR'
  ? { value: { value: latest(BASKET).value, unit: { kind: 'index' }, lead: 'Trade basket', dateLabel: 'Daily rate', date: LAST_DAY }, change: changeOver(BASKET, '1D', PRICE_CHANGE) }
  : { value: { value: latest(euroIn(code)).value, unit: rateUnit(code), lead: '1 EUR =', dateLabel: 'Daily rate', date: LAST_DAY }, change: changeOver(euroIn(code), '1D', PRICE_CHANGE) })
export const EURO_IDENTITY: InstrumentIdentity = {
  kind: 'currency', name: 'Euro', code: 'EUR', line: 'Currency', lineEnd: 'euro area', ...said('USD'),
  views: READERS.map((currency) => ({ for: { currency }, ...said(currency) })),
}

/** Prices over 12 months at the other end of each pair, up to the figure of the country's own page. */
const PRICES_ABROAD: Record<Other, readonly SeriesPoint[]> = {
  USD: INFLATION_12M,
  JPY: inflationPath('japan')!,
  GBP: monthlySeries('2000-01', { seed: 971, noise: 0.16, absolute: true, decimals: 1, through: [['2000-01', 0.8], ['2008-09', 5.1], ['2009-09', 1.2], ['2011-09', 5.1], ['2015-09', 0], ['2017-11', 3], ['2020-10', 0.6], ['2022-10', 10.9], ['2024-06', 2.1], ['2025-09', 3.8], [LAST_MONTH, 3.2]] }).map((point) => (point.date === LAST_MONTH ? { ...point, value: countryFigures('united-kingdom').inflation } : point)),
  CHF: monthlySeries('2000-01', { seed: 977, noise: 0.12, absolute: true, decimals: 1, through: [['2000-01', 1.4], ['2008-07', 3], ['2009-07', -1.1], ['2011-12', -0.6], ['2015-09', -1.4], ['2018-08', 1.1], ['2020-06', -1.2], ['2022-08', 3.4], ['2024-06', 1.3], ['2025-06', 0.1], [LAST_MONTH, 0.3]] }).map((point) => (point.date === LAST_MONTH ? { ...point, value: countryFigures('switzerland').inflation } : point)),
}
/** Euro contracts held by large funds for a rise less those for a fall, on each Tuesday, as a share of all that are open. */
const POSITIONS = weeklySeries('2006-06-13', { seed: 983, noise: 3.4, absolute: true, memory: 0.93, decimals: 1, through: [['2006-06-13', 18], ['2008-03-18', 14], ['2010-05-11', -27], ['2011-05-03', 22], ['2012-06-05', -34], ['2013-10-29', 19], ['2015-03-24', -38], ['2018-02-06', 23], ['2020-02-25', -16], ['2020-08-25', 27], ['2022-09-06', -7], ['2023-05-16', 21], ['2025-01-14', -9], ['2025-08-19', 16], ['2026-12-15', -4.6]] }, '2026-12-15')
/** What the euro area sells abroad less what it buys there, over 12 months. */
const TRADE = monthlySeries('2002-01', { seed: 991, noise: 0.09, absolute: true, decimals: 1, through: [['2002-01', 1.2], ['2008-08', -0.4], ['2011-06', -0.3], ['2015-12', 2.3], ['2017-12', 2.1], ['2020-12', 2], ['2022-10', -2.4], ['2024-06', 1.3], ['2025-06', 1.2], ['2026-10', 0.8]] }, { to: '2026-10' })

const HAPPENED = [
  ['2002-01-01', 'Euro coins and notes'], ['2008-09-15', 'Banking crisis'], ['2010-05-10', 'Rescue fund agreed'], ['2012-07-26', 'ECB vows to keep the euro whole'], ['2015-01-22', 'ECB starts large bond purchases'], ['2020-03-18', 'Lockdown'], ['2022-07-21', 'First ECB rise in 11 years'],
  ['2024-06-06', 'First ECB cut'], ['2025-04-03', 'US tariffs'], ['2026-10-29', 'ECB cuts its rate to 2%'],
] as const

/** The first chapter: the euro in the reader's money, or against its trade basket for a reader in euros, and the readings it is studied by. */
function studyOf(reader: Reader): StudyView {
  const other = otherOf(reader), points = reader === 'EUR' ? BASKET : euroIn(reader), series: InstrumentSeries[] = [{ key: 'rate', label: reader === 'EUR' ? 'Trade basket' : 'Rate', points }]
  const abroad = new Map(yieldOf(other, '2Y').map((point) => [point.date, point.value])), prices = new Map(PRICES_ABROAD[other].map((point) => [point.date, point.value]))
  const less = (own: readonly SeriesPoint[], others: ReadonlyMap<string, number>, digits: number) => own.flatMap(({ date, value }) => (others.has(date) ? [{ date, value: round(value - others.get(date)!, digits) }] : []))
  const yieldGap = less(yieldOf('EUR', '2Y'), abroad, 2), priceGap = less(EURO_INFLATION, prices, 1), swing = usualMoves(points, '3M')
  return {
    series, unit: reader === 'EUR' ? { kind: 'index' } : rateUnit(reader), ranges: rangesFor(series, KEYS, PRICE_CHANGE),
    marks: HAPPENED.map(([date, label]) => ({ key: date, date, label })), next: { label: 'ECB decision', date: nextDecision('EUR', LAST_DAY) }, usualLabel: 'Usual range, 20 years',
    measures: [
      { key: 'yields', label: 'Yield gap', name: `2-year yield, euro less ${SHORT_NAMES[other]}`, href: pageHref('currency', 'euro', 'rates'), unit: { kind: 'points' }, points: yieldGap, ...standing(yieldGap) },
      { key: 'inflation', label: 'Inflation gap', name: `Inflation, euro area less ${PLACE_NAMES[other]}`, unit: { kind: 'points', decimals: 1 }, points: priceGap, ...standing(priceGap) },
      { key: 'real', label: 'Real value', name: 'After inflation, from the 20-year average of the trade basket', unit: PERCENT, points: realValue, ...standing(realValue) },
      { key: 'swing', label: 'Daily move', name: 'Usual daily move over 3 months', unit: { kind: 'percent', decimals: 2 }, points: swing, ...standing(swing) },
      { key: 'positions', label: 'Positions', name: 'Futures bets on a rise less a fall, share of all open', unit: PERCENT, points: POSITIONS, ...standing(POSITIONS) },
      { key: 'trade', label: 'Trade balance', name: 'Euro area exports less imports, share of output', unit: PERCENT, points: TRADE, ...standing(TRADE) },
    ],
  }
}

/** Why each currency stands beside the euro, and how closely the two moved over one year. */
const RELATED: readonly (readonly [code: string, group: string, basis: string, tie: number])[] = [
  ['DKK', 'Europe', 'held to the euro by its central bank', 0.99], ['PLN', 'Europe', 'builds goods for Germany', 0.84], ['SEK', 'Europe', 'sells mostly to the euro area', 0.81], ['GBP', 'Europe', 'close trade partner', 0.72], ['CHF', 'Europe', 'neighbour, held for safety', 0.69], ['NOK', 'Europe', 'sells oil and gas to Europe', 0.58],
  ['CAD', 'Americas', 'exports oil to the US', 0.46], ['MXN', 'Americas', 'builds cars for the US', 0.31], ['BRL', 'Americas', 'exports iron ore and soy', 0.24], ['USD', 'Americas', 'other side of most trades', 0.38],
  ['AUD', 'Asia and Pacific', 'exports iron ore to China', 0.55], ['JPY', 'Asia and Pacific', 'low rates, held for safety', 0.43], ['CNY', 'Asia and Pacific', 'largest seller to the euro area', 0.36], ['KRW', 'Asia and Pacific', 'exports chips and ships', 0.4],
  ['ZAR', 'Africa', 'exports gold and platinum', 0.34],
]
/** The other currencies, each measured as the chart measures the euro: in the reader's money, or against the trade basket when that money is the euro. */
const inBasket = byDate(BASKET)
const connectionsOf = (reader: Reader): Connection[] => RELATED.filter(([code]) => code !== reader).map(([code, group, basis, tie]) => {
  const [, name, slug] = LISTED.find((item) => item[0] === code)!
  const own = reader === 'EUR', price = rateBetween(code, reader), points = own ? price.flatMap(({ date, value }) => (inBasket.has(date) ? [{ date, value: value * inBasket.get(date)! }] : [])) : price
  return { key: code, kind: 'currency', name, short: code, href: pageHref('currency', slug), basis, tie, group, ...trendOver(points, '1Y', { ...PRICE_CHANGE, basis: `price, in ${own ? '20 currencies by trade' : MONEY_NAMES[reader]}` }) }
})

const overviews = new Map<Reader, CurrencyOverview>()
export function euroOverview(reader: Reader): CurrencyOverview {
  const known = overviews.get(reader)
  if (known) return known
  const other = otherOf(reader), own = reader === 'EUR'
  const rate = euroIn(other)
  // A reader in euros holds something priced abroad: the same rate, read from the other side.
  const abroad = own ? rateBetween(other, 'EUR') : rate
  const held = own ? [{ key: 'qawld', name: FUND_NAMES.QAWLD, href: pageHref('fund', 'qawld'), points: FUND.series.find((series) => series.key === 'return')!.points }] : EURO_FUNDS.map((fund) => ({ ...fund, href: pageHref('fund', fund.key) }))
  const funds: ForeignFund[] = held.map(({ key, name, href, points }) => ({
    key, name, href, currency: own ? other : 'EUR',
    periods: Object.fromEntries(startsOf(abroad).map(([period, from]) => [period, yourReturn(points, abroad, from, LAST_DAY)])),
    years: YEARS.map((year) => {
      const { atHome, currency, yours } = yourReturn(points, abroad, `${year - 1}-12-31`, year === 2026 ? LAST_DAY : `${year}-12-31`)
      return { ...yearItem(year), values: [atHome.change, currency], total: yours.change }
    }),
  }))
  // How usual the level is, and how it moved beside shares, follow what the page opens on.
  const read = own ? BASKET : rate
  const view: CurrencyOverview = {
    identity: { ...EURO_IDENTITY, ...said(reader) },
    study: studyOf(reader),
    others: allOthers(),
    funds,
    levels: {
      value: latest(read).value, date: LAST_DAY,
      rows: ([['1 year', 261], ['5 years', 1305], ['10 years', 2609], ['Since 1999', read.length]] as const).map(([label, days]) => densityOf(read.slice(-days), label, label)),
    },
    withShares: { '5': monthDots(read, 5), '10': monthDots(read, 10), all: monthDots(read, 40) },
    lastYear: trendOver(read, '1Y', PRICE_CHANGE).mini,
    connections: connectionsOf(reader),
  }
  overviews.set(reader, view)
  return view
}

/* ---------- Rates tab ---------- */

export function euroRates(reader: Reader): CurrencyRates {
  const other = otherOf(reader), own = reader === 'EUR'
  const lines = (tenor: Tenor): RateView => {
    const series: InstrumentSeries[] = [{ key: 'eur', label: 'EUR', points: yieldOf('EUR', tenor) }, { key: 'other', label: other, points: yieldOf(other, tenor) }]
    return { series, ranges: rangesFor(series, ['1Y', '5Y', '10Y'], RATE_CHANGE), gap: { label: `euro less ${SHORT_NAMES[other]}`, value: round(latest(series[0].points).value - latest(series[1].points).value), unit: { kind: 'points' } } }
  }
  // What is held is in one currency and counted in another: euros counted in the reader's, or dollars counted in euros.
  const [held, counted]: [Money, Money] = own ? [other, 'EUR'] : ['EUR', other]
  const rate = own ? rateBetween(other, 'EUR') : euroIn(other)
  const at = (money: Money, tenor: '1M' | '3M') => (tenor === '3M' ? latest(yieldOf(money, '3M')).value : policyOn(money, LAST_DAY)!)
  const inYear = (money: Money, tenor: '1M' | '3M', year: number) => (tenor === '3M'
    ? mean(yearsOf(yieldOf(money, '3M'), year))
    : mean(months(`${year}-01`).filter((month) => month.startsWith(String(year))).map((month) => ({ date: month, value: policyOn(money, `${month}-28`)! }))))
  const protection = (tenor: '1M' | '3M') => ({
    today: round(at(counted, tenor) - at(held, tenor), 1),
    years: YEARS.map((year) => ({ ...yearItem(year), values: [round(inYear(counted, tenor, year) - inYear(held, tenor, year), 1), round(yearChange(rate, year), 1)] })),
  })
  const prices = (points: readonly SeriesPoint[], label: string): RateView => {
    const series: InstrumentSeries[] = [{ key: 'policy', label: 'ECB rate', points: policyMonths, draw: 'steps' }, { key: 'prices', label, points, unit: PERCENT }]
    // The rate is published to two decimals and prices to one: their difference has the one.
    return { series, ranges: rangesFor(series, ['5Y', '10Y', 'All'], STATISTIC_CHANGE), gap: { label: 'ECB rate less inflation', value: round(latest(policyMonths).value - latest(points).value, 1), unit: { kind: 'points', decimals: 1 } } }
  }
  return {
    banks: [pathOf('EUR', 0), pathOf(other, MONEY.indexOf(other))],
    yields: { '3M': lines('3M'), '2Y': lines('2Y'), '10Y': lines('10Y') },
    protection: { held, counted, by: { '1M': protection('1M'), '3M': protection('3M') } },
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
  key: code, name, href: stockHref(code), home: inEuroArea(country) ? EURO_AREA : ABROAD, sector: `${sector} · ${country}`, revenue, cost, debt, filing,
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
  const shown = (row: (typeof STATED)[number]) => (measure === 'profit' ? row[3] : row[4])[year === 2025 ? 0 : 1]
  // Each stated move in order: from the most harmed to the most helped, in the year shown.
  return [...STATED].sort((a, b) => a[1].localeCompare(b[1]) || shown(a) - shown(b)).map((row) => {
    const [code, move, filing] = row, value = shown(row)
    return { key: code, label: companyName(code), basis: `${filing}, ${year}`, href: stockHref(code), group: move, marks: [{ key: 'effect', label: move, value, look: 'measureDot' as const }], end: `${value > 0 ? '+' : '\u2212'}${Math.abs(value).toFixed(1)}%` }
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
  ['QAWLD', FUND_NAMES.QAWLD, 'us', Math.round(weightIn('euro')), 'not hedged'],
  ['QAWLH', 'Qa World Euro Hedged ETF', 'europe', Math.round(weightIn('euro')), 'hedged to EUR'],
  ['QAGBD', 'Qa Global Bond ETF', 'us', 22, 'hedged to USD'],
]
const fundRows = (listed: 'all' | 'us' | 'europe'): RankedRow[] => FUNDS.filter((fund) => listed === 'all' || fund[2] === listed).sort((a, b) => b[3] - a[3])
  .map(([code, name, , share, note]) => ({ key: code, name, href: stockHref(code), value: share, basis: note }))

/** Months in which the euro moved this much against its trade basket, up or down. */
export const EURO_MOVED = 1
/** What a stronger euro does to a company's shares follows what it earns and pays in euros. */
const euroMoved: Moved = sharesWhenMoved('Euro', BASKET, EURO_MOVED, LEDGER.map(([code, name, , , revenue, cost, debt]) => ({
  code, name, follows: 0.011 * ((revenue ?? 0) - 0.7 * (cost ?? 45) - 0.15 * (debt ?? 40)) - (revenue !== null && revenue < 40 && (cost ?? 0) > 50 ? 0.25 : 0),
})))

export const EURO_COMPANIES: CurrencyCompanies = {
  moved: euroMoved,
  exposures: EXPOSURES,
  stated: { 'profit/2025': statedRows('profit', 2025), 'profit/2024': statedRows('profit', 2024), 'equity/2025': statedRows('equity', 2025), 'equity/2024': statedRows('equity', 2024) },
  growth: [growthOf('QALG', 971, [9, 7, 4, 3, 2, 1, 1, 2, 4, 5, 6, 5], 0.76), growthOf('QAMR', 977, [6, 4, 2, -1, -3, -2, 1, 2, 3, 2, 3, 4], 0.62), growthOf('QAFD', 983, [6, 5, 4, 3, 3, 3, 2, 2, 3, 3, 3, 4], 0.35)],
  sellsWhere: {
    stages: [{ key: 'home', name: 'Home country' }, { key: 'company', name: 'Companies' }, { key: 'place', name: 'Sales region' }],
    nodes: [
      ...HOMES.map((home) => ({ key: home, name: home, stage: 'home', value: through(home), href: pageHref('country', home.toLowerCase()) })),
      ...[...SALES].sort((a, b) => HOMES.indexOf(homeOf(a[0])) - HOMES.indexOf(homeOf(b[0])) || b[1] - a[1]).map(([code]) => ({ key: code, name: companyName(code), stage: 'company', value: through(code), href: stockHref(code) })),
      ...PLACES.map(([key, name, slug]) => ({ key, name, stage: 'place', value: through(key), href: slug ? pageHref('country', slug) : undefined, kind: key === 'other' ? 'rest' as const : undefined })),
    ],
    flows: salesFlows,
  },
  funds: { all: fundRows('all'), us: fundRows('us'), europe: fundRows('europe') },
}
/** All of them together, in euros. */
export const EURO_SALES_TOTAL = allSales * 1e9

const EURO_READERS: CurrencyView = { ...dollarChoice(READERS, 'Daily rate'), exact: true }
export const EURO_CHOICES: TabChoices = { overview: [EURO_READERS], rates: [EURO_READERS] }
