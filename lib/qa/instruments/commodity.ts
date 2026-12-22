import type { ColumnItem, DotRow } from '../../instruments/charts-rows'
import type { CostBlock, MarginPanel, PriceLane } from '../../instruments/charts-market'
import type { FallsData, HeatCell, HeatColumn, LaneEvent, ScatterItem } from '../../instruments/charts-time'
import type { Balance, CommodityCompanies, CommodityEconomy, CommodityOverview, CropSupply, EnergySupply, ForecastErrors, LinesView, MetalSupply, Producers, StocksView } from '../../instruments/commodity'
import type { Exposure } from '../../instruments/currency'
import { formatInstrumentDate, formatInstrumentValue } from '../../instruments/format'
import { asKnownOn } from '../../instruments/known'
import type { Connection, InstrumentIdentity, InstrumentUnit, RankedRow, SeriesPoint } from '../../instruments/view'
import type { StudyMeasure, StudyView } from '../../instruments/study'
import type { ViewChoice } from '../../view-params'
import { boardHref } from './board'
import { priceOf } from './companies'
import { marketIn, tieOf } from './country'
import { beside, changeFact, changeOver, datesOf, fallsOf, fewerDays, latest, PRICE_CHANGE, PRICE_ONLY, rangeFact, rangesFor, standing, trendOver, usualMove } from './derive'
import { EURO_INFLATION, INFLATION_12M as INFLATION, PRICE_INDEX } from './economy'
import { sharesWhenMoved } from './moved'
import { DOLLAR_PRICE, GOLD_PRICE, OIL_PRICE as wti } from './prices'
import { dailySeries, LAST_DAY, LAST_MONTH, monthlySeries, seeded, weeklySeries } from './seed'
import { FUND, OIL } from './shell'
import { average, monthEnds, monthsAfter, round } from './sums'

/**
 * Three commodities in one invented world: oil (energy), gold (a precious metal) and wheat (a
 * crop). Oil's price is the shell's own; stocks, balances, falls, seasons and inflation shares
 * are worked out from one set of lines, so the tabs cannot disagree.
 * tests/currency-commodity-fixtures.test.ts checks the sums.
 */

const PERCENT: InstrumentUnit = { kind: 'percent' }
const total = (values: readonly number[]) => values.reduce((sum, value) => sum + value, 0)
const USD: InstrumentUnit = { kind: 'money', currency: 'USD' }

function lines(points: readonly SeriesPoint[], label: string, keys: Parameters<typeof rangesFor>[1], style = PRICE_CHANGE as Parameters<typeof rangesFor>[2]): LinesView {
  const series = [{ key: 'price', label, points }]
  return { series, ranges: rangesFor(series, keys, style) }
}
const bySum = <T,>(rows: readonly T[], value: (row: T) => number) => [...rows].sort((a, b) => value(b) - value(a))

/* ---------- Prices ---------- */

const over = dailySeries('1986-01-02', { seed: 1009, noise: 0.012, decimals: 4, through: [['1986-01-02', 0.97], ['2009-01-02', 1.0], ['2011-09-01', 1.22], ['2015-01-02', 1.05], ['2020-03-02', 1.08], ['2022-06-08', 1.05], [LAST_DAY, 1.055]] })
const brent = wti.map((point, index) => ({ date: point.date, value: round(point.value > 0 ? point.value * over[index].value : 17.4) }))

export const GRADES = ['WTI', 'Brent'] as const
export type Grade = (typeof GRADES)[number]
export const GRADE_VIEW: ViewChoice = { param: 'grade', label: 'Grade', options: GRADES.map((value) => ({ value, label: value })) }
const PRICE: Record<Grade, readonly SeriesPoint[]> = { WTI: wti, Brent: brent }

/** Consumer prices as a level. */
const level = new Map(PRICE_INDEX.map((point) => [point.date, point.value]))
const now = level.get(LAST_MONTH)!
/** In the money of the last month prices are known for. */
const afterInflation = (points: readonly SeriesPoint[]) => points.map((point) => ({ date: point.date, value: round((point.value * now) / (level.get(point.date.slice(0, 7)) ?? now)) }))
const monthlyMeans = (points: readonly SeriesPoint[]) => {
  const months = new Map<string, number[]>()
  for (const point of points) months.set(point.date.slice(0, 7), [...(months.get(point.date.slice(0, 7)) ?? []), point.value])
  return [...months].map(([date, values]) => ({ date, value: round(average(values)) }))
}
const oilMonths = monthlyMeans(wti)

const said = (grade: Grade): Pick<InstrumentIdentity, 'value' | 'change'> => ({
  value: { value: latest(PRICE[grade]).value, unit: USD, dateLabel: 'Spot, daily close', date: LAST_DAY },
  change: changeOver(PRICE[grade], '1D', PRICE_CHANGE),
})
export const OIL_IDENTITY: InstrumentIdentity = {
  kind: 'commodity', name: 'Crude oil', code: null, line: 'US$ per barrel', ...said('WTI'),
  views: GRADES.map((grade) => ({ for: { grade }, ...said(grade) })),
}

export const GOLD_IDENTITY: InstrumentIdentity = {
  kind: 'commodity', name: 'Gold', code: null, line: 'US$ per ounce',
  value: { value: latest(GOLD_PRICE).value, unit: USD, dateLabel: 'Feb 2027 future, close', date: LAST_DAY },
  change: changeOver(GOLD_PRICE, '1D', PRICE_CHANGE),
}
export const WHEAT_PRICE = monthlySeries('2000-01', {
  seed: 1019, noise: 0.045, memory: 0.75,
  through: [['2000-01', 108], ['2003-08', 146], ['2008-03', 415], ['2010-05', 188], ['2011-05', 330], ['2012-11', 356], ['2016-09', 162], ['2019-05', 198], ['2022-05', 498], ['2024-08', 236], ['2025-10', 214], [LAST_MONTH, 229]],
})
export const WHEAT_IDENTITY: InstrumentIdentity = {
  kind: 'commodity', name: 'Wheat', code: null, line: 'US hard winter, US$ per tonne',
  value: { value: latest(WHEAT_PRICE).value, unit: USD, dateLabel: 'Monthly average', date: LAST_MONTH },
  change: null,
}

/* ---------- Oil stocks ---------- */

const PRODUCTS = { crude: 'Crude', petrol: 'Petrol', diesel: 'Diesel' } as const
const REGIONS = { us: 'United States', gulf: 'Gulf Coast', midwest: 'Midwest' } as const
/** Million barrels by product: the outline, the height of its season and the week of its peak. */
const HELD: Record<keyof typeof PRODUCTS, { through: readonly (readonly [string, number])[]; swing: number; peak: number }> = {
  crude: { through: [['2015-01-02', 431], ['2017-03-31', 456], ['2018-09-21', 419], ['2020-07-17', 468], ['2022-06-24', 421], ['2023-10-06', 446], ['2025-03-07', 452], [LAST_DAY, 426]], swing: 17, peak: 17 },
  petrol: { through: [['2015-01-02', 232], ['2020-04-24', 238], ['2022-11-04', 217], [LAST_DAY, 227]], swing: 11, peak: 6 },
  diesel: { through: [['2015-01-02', 139], ['2016-02-05', 156], ['2020-07-31', 166], ['2022-10-21', 111], ['2025-06-06', 112], [LAST_DAY, 118]], swing: 6, peak: 4 },
}
const weekOf = (date: string) => Math.min(51, Math.floor((Date.parse(date) - Date.parse(`${date.slice(0, 4)}-01-01`)) / (7 * 86_400_000)))
const PART = { gulf: 0.56, midwest: 0.27, rest: 0.17 }
/** A week that ends on a Friday comes out on the Wednesday after: the week of today is not known yet. */
const stocksOut = (friday: string) => new Date(Date.parse(friday) + 5 * 86_400_000).toISOString().slice(0, 10)
function stocksOf(product: keyof typeof PRODUCTS, order: number): Record<keyof typeof REGIONS, SeriesPoint[]> {
  const { through, swing, peak } = HELD[product]
  const part = (share: number, seed: number) => weeklySeries('2015-01-02', { seed, noise: 0.011, memory: 0.9, decimals: 4, through: through.map(([date, value]) => [date, value * share] as const) })
    .map((point) => ({ date: point.date, releasedOn: stocksOut(point.date), value: round(point.value + share * swing * Math.cos(((weekOf(point.date) - peak) / 52) * 2 * Math.PI), 1) }))
  const gulf = part(PART.gulf, 1031 + order * 7), midwest = part(PART.midwest, 1032 + order * 7), rest = part(PART.rest, 1033 + order * 7)
  const all = { gulf, midwest, us: gulf.map((point, index) => ({ date: point.date, releasedOn: point.releasedOn, value: round(point.value + midwest[index].value + rest[index].value, 1) })) }
  return { gulf: asKnownOn(all.gulf, LAST_DAY), midwest: asKnownOn(all.midwest, LAST_DAY), us: asKnownOn(all.us, LAST_DAY) }
}
/** The same week in the five calendar years before. */
const sameWeek = (points: readonly SeriesPoint[], date: string) => {
  const year = Number(date.slice(0, 4)), week = weekOf(date)
  return points.flatMap((point, index) => (Number(point.date.slice(0, 4)) >= year - 5 && Number(point.date.slice(0, 4)) < year && weekOf(point.date) === week ? [{ value: point.value, index }] : []))
}
function stocksView(points: readonly SeriesPoint[]): StocksView {
  const shown = points.filter((point) => point.date >= '2020')
  const series = [{ key: 'stocks', label: 'In storage', points: shown }]
  const past = shown.map((point) => ({ date: point.date, same: sameWeek(points, point.date) }))
  return {
    series, ranges: rangesFor(series, ['1Y', '3Y', 'All'], { unit: 'percent', tone: 'neutral' }),
    usual: { label: 'Same week, 5 years before', points: past.map(({ date, same }) => ({ date, low: Math.min(...same.map((item) => item.value)), high: Math.max(...same.map((item) => item.value)) })) },
    weeks: points.slice(-26).map((point, index) => {
      const at = points.length - 26 + index
      const usual = sameWeek(points, point.date).filter((item) => item.index > 0).map((item) => points[item.index].value - points[item.index - 1].value)
      return { key: point.date, label: formatInstrumentDate(point.date).replace(/, \d+$/, ''), name: `Week to ${formatInstrumentDate(point.date)}`, values: [round(point.value - points[at - 1].value, 1)], tick: round(average(usual), 1) }
    }),
  }
}
const allStocks = (Object.keys(PRODUCTS) as (keyof typeof PRODUCTS)[]).map((product, order) => [product, stocksOf(product, order)] as const)
export const US_CRUDE = allStocks[0][1].us
const usualStocks = average(sameWeek(US_CRUDE, latest(US_CRUDE).date).map((item) => item.value))

/* ---------- Overview ---------- */

/** The five deepest falls on daily closes, with fewer days of the older years to draw. */
const deepest = (points: readonly SeriesPoint[]): FallsData => {
  const { points: below, falls } = fallsOf(points)
  return { points: fewerDays(below, datesOf(falls), 5), falls }
}

/** The spans of the returns block, in the days a market is open. */
const SPANS = [['1W', '1 week', 5], ['1M', '1 month', 21], ['3M', '3 months', 63], ['6M', '6 months', 126], ['1Y', '12 months', 261]] as const
/** The change over each span, and the size of a middling one over the same span in ten years. */
function returnsOf(points: readonly SeriesPoint[]): RankedRow[] {
  const last = latest(points)
  return SPANS.map(([key, name, days]) => {
    const change = key === '1W' ? round((last.value / points.filter((point) => point.date <= '2026-12-11').at(-1)!.value - 1) * 100) : changeOver(points, key, PRICE_CHANGE)!.value
    const recent = points.slice(-2610).filter((point) => point.value > 0)
    const sizes = recent.slice(days).map((point, index) => Math.abs(point.value / recent[index].value - 1) * 100).sort((a, b) => a - b)
    return { key, name, value: change, basis: `usually ±${formatInstrumentValue(round(sizes[Math.floor(sizes.length / 2)], 1), PERCENT)}` }
  })
}

/** Reports of two years: how the week's change of oil in storage stood against the usual one, and the price after it. */
const REPORTS = 104
function reportsOf(points: readonly SeriesPoint[], days: 1 | 5): ScatterItem[] {
  return US_CRUDE.slice(-REPORTS).flatMap((report) => {
    const at = US_CRUDE.indexOf(report), before = points.findIndex((point) => point.date >= report.releasedOn!) - 1
    if (before < 0 || before + days >= points.length) return []
    const usual = sameWeek(US_CRUDE, report.date).filter((item) => item.index > 0).map((item) => US_CRUDE[item.index].value - US_CRUDE[item.index - 1].value)
    return [{ key: report.date, name: `Report of ${formatInstrumentDate(report.releasedOn!)}`, x: round(report.value - US_CRUDE[at - 1].value - average(usual), 1), y: round((points[before + days].value / points[before].value - 1) * 100, 1) }]
  })
}

const bonds = dailySeries('2007-03-01', { seed: 1051, noise: 0.007, through: [['2007-03-01', 71], ['2008-11-03', 69], ['2012-08-01', 92], ['2016-07-08', 101], ['2018-11-08', 97], ['2020-08-05', 113], ['2022-10-20', 86], ['2024-09-16', 96], [LAST_DAY, 99]] })
const quarterEnds = (points: readonly SeriesPoint[]) => monthEnds(points).filter((point) => Number(point.date.slice(5)) % 3 === 0 && point.date < '2026-12')
const quarterName = (month: string) => `Q${Number(month.slice(5)) / 3} ${month.slice(0, 4)}`
const inflationOf = new Map(INFLATION.map((point) => [point.date, point.value]))
/** What counts as high inflation on the oil page. */
export const HIGH_INFLATION = 4
function quarterDots(points: readonly SeriesPoint[], other: readonly SeriesPoint[]): ScatterItem[] {
  const own = new Map(quarterEnds(points).map((point) => [point.date, point.value])), others = quarterEnds(other)
  return others.slice(1).map((point, index) => ({
    key: point.date, name: quarterName(point.date), x: round((point.value / others[index].value - 1) * 100, 1), y: round((own.get(point.date)! / own.get(others[index].date)! - 1) * 100, 1),
    filled: average([0, 1, 2].map((back) => inflationOf.get(monthsAfter(point.date, -back))!)) > HIGH_INFLATION,
  }))
}

/** The link with oil's price over one year, by weekly changes. Portugal's is on its own page. */
const OIL_LINKS: readonly Connection[] = [
  { key: 'qano', kind: 'company', name: 'Qa Northern Oil plc', short: 'QANO', href: '/stocks/QANO', basis: 'oil is 78% of its revenue', tie: 0.8, ...beside(wti, 0.8, changeOver(priceOf('QANO'), '1Y', PRICE_CHANGE)!.value, 41) },
  { key: 'qado', kind: 'company', name: 'Qa Delta Offshore', short: 'QADO', href: '/stocks/QADO', basis: 'oil is 84% of its revenue', tie: 0.7, ...beside(wti, 0.7, 14.2, 42) },
  { key: 'qarf', kind: 'company', name: 'Qa Gulf Refining', short: 'QARF', href: '/stocks/QARF', basis: 'turns oil into fuel', tie: 0.4, ...beside(wti, 0.4, 5.1, 43) },
  { key: 'qaof', kind: 'fund', name: 'Qa Oil Producers ETF', short: 'QAOF', href: '/stocks/QAOF', basis: 'holds 41 oil producers', tie: 0.7, ...beside(wti, 0.7, 9.6, 44) },
  { ...OIL.connections[0], short: 'QAWLD', tie: 0.3 },
  { key: 'nok', kind: 'currency', name: 'Norwegian krone', short: 'Krone', href: boardHref('currency', 'norwegian-krone'), basis: 'oil is half of its exports', tie: 0.6, ...beside(wti, 0.6, 3.4, 45) },
  { key: 'cad', kind: 'currency', name: 'Canadian dollar', short: 'Canada $', href: boardHref('currency', 'canadian-dollar'), basis: 'oil is its largest export', tie: 0.4, ...beside(wti, 0.4, 1.7, 46) },
  { key: 'no', kind: 'country', name: 'Norway', href: boardHref('country', 'norway'), basis: 'net oil exports are 13.4% of GDP', tie: 0.5, ...beside(wti, 0.5, 11.8, 47) },
  { ...OIL.connections[1], tie: tieOf('portugal', 'oil'), ...trendOver(marketIn('portugal', 'EUR'), '1Y', PRICE_ONLY) },
  { key: 'gas', kind: 'commodity', name: 'Natural gas', short: 'Gas', href: boardHref('commodity', 'natural-gas'), basis: 'often comes from the same wells', tie: 0.3, ...beside(wti, 0.3, -8.3, 48) },
  { key: 'gold', kind: 'commodity', name: 'Gold', href: boardHref('commodity', 'gold', 'supply-demand'), basis: 'also priced in US dollars', tie: 0.2, ...trendOver(GOLD_PRICE, '1Y', PRICE_CHANGE) },
  { ...OIL.connections[2], short: 'US inflation', tie: 0.4 },
  { key: 'qawj', kind: 'company', name: 'Qa West Airlines', short: 'QAWJ', href: '/stocks/QAWJ', basis: 'fuel is 31% of its costs', tie: -0.5, ...beside(wti, -0.5, -7.9, 49) },
  { key: 'qaaf', kind: 'company', name: 'Qa Air Freight', short: 'QAAF', href: '/stocks/QAAF', basis: 'fuel is 27% of its costs', tie: -0.3, ...beside(wti, -0.3, changeOver(priceOf('QAAF'), '1Y', PRICE_CHANGE)!.value, 50) },
  { key: 'usd', kind: 'currency', name: 'US dollar', short: 'Dollar', href: boardHref('currency', 'us-dollar'), basis: 'oil is priced in it', tie: -0.3, ...trendOver(DOLLAR_PRICE, '1Y', PRICE_CHANGE) },
]

const overviews = new Map<Grade, CommodityOverview>()
export function oilOverview(grade: Grade): CommodityOverview {
  const known = overviews.get(grade)
  if (known) return known
  const price = PRICE[grade], real = afterInflation(price)
  const RANGES = ['1M', '3M', '1Y', '5Y', '10Y', 'All'] as const, SHORT = ['1Y', '3Y', '5Y'] as const
  const recent = (points: readonly SeriesPoint[]) => points.filter((point) => point.date >= '2021-12-01')
  const view: CommodityOverview = {
    facts: [
      { ...changeFact(price, '1Y', PRICE_CHANGE), note: 'as traded' },
      { ...rangeFact(real, '10Y', USD), note: 'after inflation' },
      { key: 'move', label: 'Usual daily move', value: { number: usualMove(price, '1Y'), unit: PERCENT }, note: 'in 1 year' },
      { key: 'stocks', label: 'US storage against usual', value: { number: round((latest(US_CRUDE).value / usualStocks - 1) * 100, 1), unit: PERCENT, signed: 'neutral' }, note: `week to ${formatInstrumentDate(latest(US_CRUDE).date).replace(/, \d+$/, '')}` },
      { key: 'roll', label: 'Rolling futures return', value: { number: grade === 'WTI' ? 2.3 : 3.1, unit: PERCENT, signed: 'neutral' }, note: 'in 12 months' },
      { key: 'next', label: 'Next storage report', value: { date: stocksOut(LAST_DAY) } },
    ],
    price: { asTraded: lines(price, grade, RANGES), afterInflation: lines(real, grade, RANGES) },
    shocks: [
      { key: 'kuwait', date: '1990-08-02', label: 'Iraq invades Kuwait' },
      { key: 'crisis', date: '2008-09-15', label: 'Banking crisis' },
      { key: 'opec', date: '2014-11-27', label: 'OPEC keeps output' },
      { key: 'covid', date: '2020-03-11', label: 'Lockdowns' },
      { key: 'ukraine', date: '2022-02-24', label: 'Russia invades Ukraine' },
      { key: 'cuts', date: '2023-04-03', label: 'OPEC+ cuts' },
      { key: 'extended', date: '2024-06-03', label: 'OPEC+ extends cuts' },
      { key: 'tariffs', date: '2025-04-03', label: 'US tariffs' },
      { key: 'more', date: '2025-09-08', label: 'OPEC+ raises output' },
      { key: 'pause', date: '2026-06-01', label: 'OPEC+ pauses increases' },
      { key: 'held', date: '2026-11-30', label: 'OPEC+ holds output' },
    ],
    drivers: {
      price: lines(recent(price), grade, SHORT),
      by: [
        { key: 'stocks', label: 'In storage', unit: 'US crude in storage, million barrels', view: lines(recent(US_CRUDE), 'US crude in storage', SHORT, { unit: 'percent', tone: 'neutral' }) },
        { key: 'dollar', label: 'Dollar', unit: 'US dollar by trade, index', view: lines(recent(DOLLAR_PRICE), 'US dollar', SHORT, { unit: 'percent', tone: 'neutral' }) },
      ],
    },
    falls: { asTraded: deepest(price), afterInflation: deepest(real) },
    returns: returnsOf(price),
    reports: { '1': reportsOf(price, 1), '5': reportsOf(price, 5) },
    withOthers: { shares: quarterDots(price, FUND.series.find((series) => series.key === 'price')!.points), bonds: quarterDots(price, bonds) },
    connections: OIL_LINKS,
    lastYear: trendOver(price, '1Y', PRICE_CHANGE).mini,
  }
  overviews.set(grade, view)
  return view
}

/* ---------- Overview: the main chart ---------- */

/** Of each week, the lowest and highest of the same week in the five years before, once there are five. */
const usualWeeks = US_CRUDE.filter((point) => point.date >= '2020').map((point) => { const same = sameWeek(US_CRUDE, point.date).map((item) => item.value); return { date: point.date, low: Math.min(...same), high: Math.max(...same) } })
const SPARE_OUTPUT = monthlySeries('2010-01', { seed: 1129, noise: 0.18, absolute: true, decimals: 2, through: [['2010-01', 4.4], ['2011-09', 2.4], ['2016-06', 1.3], ['2018-10', 1.6], ['2020-06', 8.8], ['2022-08', 2.1], ['2024-02', 4.6], ['2025-12', 3.4], [LAST_MONTH, 2.9]] })
const STOCKS_YEARS = US_CRUDE.filter((point) => point.date >= '2021-12-18').map((point) => point.value)
/** The spare output of the producers' group, and what the first year of futures says against today: above zero, oil now costs more than oil later. */
const FUTURES_GAP = weeklySeries('2006-01-06', { seed: 1181, noise: 0.9, absolute: true, memory: 0.93, decimals: 1, through: [['2006-01-06', -6.2], ['2009-01-16', -21], ['2011-03-04', 3.1], ['2013-08-30', 9.8], ['2015-02-06', -13.4], ['2018-05-25', 5.2], ['2020-04-24', -28], ['2022-03-11', 19.6], ['2024-04-12', 7.4], ['2025-10-17', 2.1], [LAST_DAY, 3.2]] })
const OIL_REAL = afterInflation(monthEnds(wti).map((point) => ({ date: point.date.slice(0, 7), value: point.value })))
const OIL_MEASURES: readonly StudyMeasure[] = [
  {
    key: 'stocks', label: 'Storage', name: 'US crude in storage, million barrels', href: boardHref('commodity', 'crude-oil', 'supply-demand'), unit: { kind: 'index', decimals: 1 }, points: US_CRUDE, usual: { points: usualWeeks },
    place: { low: Math.min(...STOCKS_YEARS), high: Math.max(...STOCKS_YEARS), usual: [usualWeeks.at(-1)!.low, usualWeeks.at(-1)!.high] },
  },
  { key: 'spare', label: 'Spare output', name: 'Output held back, million barrels a day', href: boardHref('commodity', 'crude-oil', 'supply-demand'), unit: { kind: 'index', decimals: 1 }, points: SPARE_OUTPUT, ...standing(SPARE_OUTPUT) },
  { key: 'futures', label: 'Futures', name: 'Oil now against oil in 12 months', href: boardHref('commodity', 'crude-oil', 'futures'), unit: PERCENT, points: FUTURES_GAP, ...standing(FUTURES_GAP) },
  { key: 'dollar', label: 'US dollar', name: 'US dollar by trade, index', href: boardHref('currency', 'us-dollar'), unit: { kind: 'index', decimals: 1 }, points: DOLLAR_PRICE, ...standing(DOLLAR_PRICE) },
  { key: 'real', label: 'After inflation', name: 'Price in Nov 2026 US$', unit: USD, points: OIL_REAL, ...standing(OIL_REAL) },
]
/** The first chapter of oil: its price, what happened to it, its next report, and the readings it is studied by. */
export function oilStudy(grade: Grade): StudyView {
  const { price, shocks } = oilOverview(grade)
  return { ...price.asTraded, unit: USD, measures: OIL_MEASURES, usualLabel: 'Usual range', marks: shocks, next: { label: 'Storage report', date: stocksOut(LAST_DAY) } }
}

/* ---------- Producers ---------- */

type Place = readonly [name: string, slug: string, longitude: number, latitude: number, ...shares: number[]]
/** Shares of the world by measure: the ten largest, and what they add up to so far. */
function producersOf(measures: readonly string[], places: readonly Place[]): Producers {
  return Object.fromEntries(measures.map((measure, column) => {
    const value = (place: Place) => place[4 + column] as number
    const ten = bySum(places, value).slice(0, 10)
    let sum = 0
    return [measure, {
      rows: ten.map((place) => {
        sum += value(place)
        return { key: place[1], name: place[0], href: boardHref('country', place[1]), value: value(place), basis: `${formatInstrumentValue(round(sum, 1), PERCENT)} together` }
      }),
      places: ten.map((place) => ({ key: place[1], name: place[0], href: boardHref('country', place[1]), longitude: place[2], latitude: place[3], value: value(place) })),
    }]
  }))
}

/** Shares by country gathered by region, the largest region first, and the countries of each. */
function regionsOf(measures: readonly string[], places: readonly (readonly [region: string, name: string, slug: string, ...shares: number[]])[]): EnergySupply['producers'] {
  return Object.fromEntries(measures.map((measure, column) => {
    const names = [...new Set(places.map((place) => place[0]))]
    return [measure, bySum(names.map((name) => {
      const own = bySum(places.filter((place) => place[0] === name), (place) => place[3 + column] as number)
      return { key: name, name, value: round(total(own.map((place) => place[3 + column] as number)), 1), countries: own.map((place) => ({ key: place[2], name: place[1], href: boardHref('country', place[2]), value: place[3 + column] as number })) }
    }), (region) => (region.key === 'Elsewhere' ? -1 : region.value))]
  }))
}

/**
 * Forecasts of a yearly figure: each finished year as forecast less final figure, by the month it
 * was made, so that zero is right; and the years still open, as the number forecast now.
 */
const errorsOf = (seed: number, finals: Readonly<Record<string, number>>, { steps, miss, name, decimals = 1, open }: { steps: number; miss: number; name: (year: string) => string; decimals?: number; /** Months of forecasts so far, for a year without a final figure. */ open: Readonly<Record<string, number>> }): ForecastErrors => {
  const random = seeded(seed), years = Object.entries(finals).map(([year, value]) => ({ year, final: round(value, decimals) }))
  const wrong = () => {
    const error = (random() - 0.45) * 2 * miss
    return (step: number) => (error * (1 - step / steps) ** 1.3 + (random() - 0.5) * miss * 0.12 * Math.min(1, (1 - step / steps) * 3))
  }
  const made = years.map((item) => ({ ...item, wrong: wrong() }))
  return {
    past: made.filter(({ year }) => !(year in open)).map(({ year, final, wrong: off }) => ({ key: year, label: name(year), final, path: Array.from({ length: steps + 1 }, (_, step) => ({ step, value: round(off(step), decimals) })) })),
    open: made.filter(({ year }) => year in open).map(({ year, final, wrong: off }) => ({ key: year, label: name(year), first: round(final + off(0), decimals), now: final })),
  }
}

/* ---------- Oil: supply and demand ---------- */

function balanceOf(supply: readonly SeriesPoint[], use: readonly SeriesPoint[], keys: Parameters<typeof rangesFor>[1], expectedFrom: Balance['expectedFrom']): Balance {
  const series = [{ key: 'supply', label: 'Supply', points: supply }, { key: 'use', label: 'Use', points: use }]
  return { series, ranges: rangesFor(series, keys, PRICE_CHANGE).map((range) => ({ ...range, changes: [] })), expectedFrom }
}
const flow = (seed: number, through: readonly (readonly [string, number])[], season = 0) => monthlySeries('2019-01', { seed, noise: 0.35, absolute: true, decimals: 2, memory: 0.6, through }, { to: '2027-12' })
  .map((point) => ({ date: point.date, value: round(point.value + season * Math.cos(((Number(point.date.slice(5)) - 8) / 12) * 2 * Math.PI)) }))
const eiaUse = flow(1103, [['2019-01', 100], ['2020-01', 98], ['2020-04', 81], ['2020-10', 95.5], ['2021-12', 100.5], ['2023-12', 102.6], ['2025-12', 104], ['2027-12', 105.9]], 0.7)
const eiaSupply = flow(1109, [['2019-01', 100.6], ['2020-03', 100.8], ['2020-06', 88], ['2021-06', 95], ['2022-12', 101.2], ['2024-06', 102.4], ['2025-12', 105.9], ['2027-12', 106.6]])
const yearMean = (points: readonly SeriesPoint[], year: string) => average(points.filter((point) => point.date.startsWith(year)).map((point) => point.value))
const TARGETS = ['2020', '2021', '2022', '2023', '2024', '2025', '2026', '2027']

export const OIL_SUPPLY: EnergySupply = {
  stocks: Object.fromEntries(allStocks.flatMap(([product, regions]) => (Object.keys(REGIONS) as (keyof typeof REGIONS)[]).map((region) => [`${product}/${region}`, stocksView(regions[region])]))),
  producers: regionsOf(['output', 'exports', 'reserves'], [
    ['Gulf', 'Saudi Arabia', 'saudi-arabia', 11.4, 14.8, 15.4], ['Gulf', 'Iraq', 'iraq', 4.5, 8.3, 8.4], ['Gulf', 'Iran', 'iran', 4.2, 3.7, 12.1], ['Gulf', 'United Arab Emirates', 'united-arab-emirates', 4.1, 6.6, 6.5], ['Gulf', 'Kuwait', 'kuwait', 2.7, 3.9, 5.9],
    ['North America', 'United States', 'united-states', 20.1, 9.1, 4.1], ['North America', 'Canada', 'canada', 6, 9.4, 9.8], ['Russia and Kazakhstan', 'Russia', 'russia', 10.9, 11.2, 4.6], ['Russia and Kazakhstan', 'Kazakhstan', 'kazakhstan', 1.9, 3.2, 1.7],
    ['South America', 'Brazil', 'brazil', 3.6, 4.1, 0.9], ['South America', 'Venezuela', 'venezuela', 0.9, 1.2, 17.4], ['Elsewhere', 'China', 'china', 4.3, 0.1, 1.5], ['Elsewhere', 'Norway', 'norway', 1.9, 3.8, 0.4], ['Elsewhere', 'Nigeria', 'nigeria', 1.5, 3.3, 2.1],
  ]),
  balance: {
    eia: balanceOf(eiaSupply, eiaUse, ['3Y', '5Y', 'All'], { date: LAST_MONTH, label: 'EIA forecast' }),
    opec: balanceOf(eiaSupply.map((point) => ({ date: point.date, value: round(point.value - 0.2) })), eiaUse.map((point) => ({ date: point.date, value: round(point.value + 0.7 + (point.date > LAST_MONTH ? 0.9 : 0)) })), ['3Y', '5Y', 'All'], { date: LAST_MONTH, label: 'OPEC forecast' }),
  },
  editions: {
    world: errorsOf(1117, Object.fromEntries(TARGETS.map((year) => [year, yearMean(eiaUse, year)])), { steps: 24, miss: 2.4, name: String, open: { 2026: 23, 2027: 11 } }),
    us: errorsOf(1123, { 2020: 18.2, 2021: 19.9, 2022: 20, 2023: 20.3, 2024: 20.4, 2025: 20.5, 2026: 20.6, 2027: 20.5 }, { steps: 24, miss: 0.7, name: String, open: { 2026: 23, 2027: 11 } }),
  },
  spare: lines(SPARE_OUTPUT, 'Output held back', ['5Y', '10Y', 'All'], { unit: 'percent', tone: 'neutral' }),
  rigs: lines(weeklySeries('2010-01-01', { seed: 1151, noise: 0.02, decimals: 0, memory: 0.92, through: [['2010-01-01', 420], ['2014-10-10', 1590], ['2016-05-27', 318], ['2018-11-16', 885], ['2020-08-14', 175], ['2022-12-02', 625], ['2024-06-07', 492], [LAST_DAY, 418]] }), 'US oil rigs', ['5Y', '10Y', 'All'], { unit: 'percent', tone: 'neutral' }),
}
export const STOCK_CHOICES = { products: PRODUCTS, regions: REGIONS }

/* ---------- Gold: supply and demand ---------- */

const QUARTERS = Array.from({ length: 31 }, (_, index) => `${2019 + Math.floor(index / 4)}-${String(((index % 4) + 1) * 3).padStart(2, '0')}`)
export const BUYERS = ['Jewellery', 'Bars and coins', 'Central banks', 'Industry', 'Funds'] as const
const goldRandom = seeded(1201)
/** Tonnes a quarter: from, to, and how far a quarter strays. Funds sell as well as buy. */
const BOUGHT: readonly (readonly [from: number, to: number, stray: number])[] = [[530, 372, 45], [250, 318, 40], [150, 246, 50], [80, 84, 4], [40, 72, 150]]
const goldTonnes = QUARTERS.map((_, index) => BOUGHT.map(([from, to, stray]) => Math.round(from + ((to - from) * index) / (QUARTERS.length - 1) + (goldRandom() - 0.5) * 2 * stray)))
goldTonnes[5][0] = 251
goldTonnes[5][4] = 428
const OUNCES = 32_150.7
const goldQuarter = (quarter: string) => average(GOLD_PRICE.filter((point) => point.date.slice(0, 7) > monthsAfter(quarter, -3) && point.date.slice(0, 7) <= quarter).map((point) => point.value))
const buyerItems = (values: readonly (readonly number[])[]): ColumnItem[] => QUARTERS.map((quarter, index) => ({
  key: quarter, label: `Q${Number(quarter.slice(5)) / 3} '${quarter.slice(2, 4)}`, name: quarterName(quarter), values: values[index], total: total(values[index]),
}))
/** Tonnes a year, as counted at its end. */
const MINED = 3690
/** All the gold ever mined, by who holds it now, in tonnes. */
const HELD_AS: readonly (readonly [key: string, name: string, tonnes: number])[] = [['jewellery', 'Jewellery', 97_400], ['bars', 'Bars, coins and funds', 50_200], ['banks', 'Central banks', 37_900], ['other', 'Industry and other', 34_100]]
const MINES: readonly (readonly [name: string, place: string, start: number, tonnes: number, built: boolean, code: string])[] = [
  ['Qa Cedar', 'Ghana', 2027, 12.4, true, 'QAGM'], ['Qa Falcon Ridge', 'Canada', 2028, 15.8, true, 'QACU'], ['Qa Lantern', 'Australia', 2027, 8.1, true, 'QAGM'], ['Qa Juniper', 'Peru', 2029, 14.2, false, 'QAAM'],
  ['Qa Granite Pass', 'United States', 2030, 17.6, false, 'QAAM'], ['Qa Willow', 'Brazil', 2028, 6.3, false, 'QAGM'], ['Qa Delta', 'Tanzania', 2029, 9.4, false, 'QACU'], ['Qa Beacon', 'Canada', 2031, 11.7, false, 'QAAM'], ['Qa Orchard', 'Australia', 2030, 5.2, false, 'QAGM'],
]
export const GOLD_SUPPLY: MetalSupply = {
  buyers: BUYERS,
  demand: { tonnes: buyerItems(goldTonnes), dollars: buyerItems(goldTonnes.map((values, index) => values.map((value) => Math.round(value * OUNCES * goldQuarter(QUARTERS[index]))))) },
  producers: producersOf(['output', 'exports', 'reserves'], [
    ['China', 'china', 104, 36, 10.4, 1.1, 4.9], ['Russia', 'russia', 98, 57, 9.3, 2.4, 18.8], ['Australia', 'australia', 134, -25, 8, 9.6, 18.8], ['Canada', 'canada', -108, 56, 5.6, 6.9, 5], ['United States', 'united-states', -104, 40, 4.5, 8.8, 4.7],
    ['Ghana', 'ghana', -1, 8, 4.1, 4.8, 1.6], ['Mexico', 'mexico', -102, 23, 3.7, 2.2, 2.2], ['Indonesia', 'indonesia', 114, -2, 3.5, 2, 5.6], ['Peru', 'peru', -75, -10, 3.4, 3.8, 3.9], ['Uzbekistan', 'uzbekistan', 64, 41, 3.3, 3.1, 2.8], ['South Africa', 'south-africa', 25, -29, 2.8, 5.4, 7.8], ['Brazil', 'brazil', -52, -10, 2.2, 1.4, 3.8], ['Switzerland', 'switzerland', 8, 47, 0, 21.3, 0], ['United Kingdom', 'united-kingdom', -2, 53, 0, 10.7, 0],
  ]),
  aboveGround: {
    total: total(HELD_AS.map((held) => held[2])), mined: MINED, share: round((MINED / total(HELD_AS.map((held) => held[2]))) * 100, 1),
    rows: [...HELD_AS.map(([key, name, value]) => ({ key, name, value })), { key: 'mined', name: 'Mined in 2025', value: MINED }],
  },
  editions: {
    world: errorsOf(1213, { 2020: 3480, 2021: 3570, 2022: 3625, 2023: 3645, 2024: 3660, 2025: MINED, 2026: 3715, 2027: 3760 }, { steps: 24, miss: 130, decimals: 0, name: String, open: { 2026: 23, 2027: 11 } }),
  },
  mines: {
    byYear: [2027, 2028, 2029, 2030, 2031].map((year) => ({ key: String(year), label: String(year), values: [true, false].map((built) => round(MINES.reduce((sum, mine) => (mine[2] === year && mine[4] === built ? sum + mine[3] : sum), 0), 1)) })),
    largest: bySum(MINES, (mine) => mine[3]).slice(0, 6).map(([name, place, start, tonnes, built, code]) => ({ key: name, name, href: `/stocks/${code}`, value: tonnes, basis: `${place} · ${built ? 'being built' : 'planned'}, ${start}` })),
  },
}

/* ---------- Wheat: supply and demand ---------- */

const CROPS = Array.from({ length: 25 }, (_, index) => 2002 + index)
const cropName = (year: number | string) => `${year}/${String(Number(year) + 1).slice(2)}`
const realWheat = afterInflation(WHEAT_PRICE)
const cropPrice = (year: number) => round(average(realWheat.filter((point) => point.date >= `${year}-07` && point.date <= `${year + 1}-06`).map((point) => point.value)), 0)
function scarcity(seed: number, middle: number, slope: number, stray: number): ScatterItem[] {
  const random = seeded(seed)
  return CROPS.map((year) => ({ key: String(year), name: cropName(year), x: round(middle - slope * Math.log(cropPrice(year) / 300) + (random() - 0.5) * stray, 1), y: cropPrice(year), standsOut: [2007, 2016, 2022].includes(year) }))
}
const world = scarcity(1301, 30.5, 9, 3.4)
const cropUse = monthlySeries('2002-06', { seed: 1303, noise: 0, decimals: 0, through: [['2002-06', 594], ['2012-06', 682], ['2020-06', 758], ['2027-06', 814]] }, { to: '2027-06' }).filter((point) => point.date.endsWith('-06'))
// What is grown is what is used plus the change in what is left: the dots and the lines agree.
const left = (year: number) => ((world.find((dot) => dot.key === String(year))?.x ?? 31) / 100) * cropUse.find((point) => point.date === `${year + 1}-06`)!.value
const cropSupply = cropUse.map((point) => {
  const year = Number(point.date.slice(0, 4)) - 1
  return { date: point.date, value: Math.round(point.value + (year > 2002 ? left(year) - left(year - 1) : 4)) }
})
const cropOf = (year: number) => cropSupply.find((point) => point.date === `${year + 1}-06`)!.value

const YEAR_MONTHS: HeatColumn[] = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'].map((label) => ({ key: label, label, short: label[0] }))
const LAST_YEAR: HeatColumn[] = Array.from({ length: 12 }, (_, index) => {
  const month = monthsAfter(LAST_MONTH, index - 11), label = YEAR_MONTHS[Number(month.slice(5)) - 1].label
  return { key: month, label, short: label[0], date: month }
})
/** Months of planting and of harvest, 1 to 12, and the crop's condition today. */
const FIELDS: readonly (readonly [name: string, slug: string, plant: readonly number[], harvest: readonly number[], good: number | null, wet: number])[] = [
  ['United States', 'united-states', [9, 10], [6, 7], 48, -22], ['France', 'france', [10, 11], [7, 8], 87, 14], ['Russia', 'russia', [8, 9], [7, 8], 61, -14], ['Ukraine', 'ukraine', [9, 10], [7, 8], 66, -9],
  ['India', 'india', [11, 12], [3, 4], 79, 4], ['China', 'china', [10], [6], 82, 2], ['Canada', 'canada', [5], [8, 9], null, -18], ['Australia', 'australia', [5, 6], [11, 12], 71, 9], ['Argentina', 'argentina', [6, 7], [12, 1], 83, 19],
]
const rainRandom = seeded(1319)
export const WHEAT_SUPPLY: CropSupply = {
  scarcity: { world, exporters: scarcity(1307, 16.5, 7, 3) },
  thisYear: '2026',
  producers: producersOf(['output', 'exports', 'stocks'], [
    ['China', 'china', 113, 34, 17.6, 0.2, 49.8], ['India', 'india', 78, 26, 14.4, 0.4, 5.6], ['Russia', 'russia', 44, 51, 10.6, 21.2, 4.4], ['United States', 'united-states', -99, 39, 6.7, 11.3, 8.6], ['Canada', 'canada', -106, 51, 4.4, 12.5, 1.7], ['Pakistan', 'pakistan', 70, 30, 4, 0, 1.9],
    ['France', 'france', 2, 47, 4.1, 7.4, 1.1], ['Australia', 'australia', 146, -33, 4.2, 11.9, 1.4], ['Ukraine', 'ukraine', 32, 49, 2.9, 7.7, 0.6], ['Germany', 'germany', 10, 52, 2.8, 3.6, 0.9], ['Argentina', 'argentina', -62, -36, 2.3, 5.8, 1.2], ['Kazakhstan', 'kazakhstan', 67, 52, 2, 4.4, 0.8],
  ]),
  balance: balanceOf(cropSupply, cropUse, ['10Y', 'All'], { date: '2026-06', label: 'USDA forecast' }),
  editions: {
    world: errorsOf(1321, Object.fromEntries([2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025, 2026].map((year) => [year, cropOf(year)])), { steps: 13, miss: 16, decimals: 0, name: cropName, open: { 2026: 7 } }),
    us: errorsOf(1327, { 2018: 51.3, 2019: 52.6, 2020: 49.8, 2021: 44.8, 2022: 44.9, 2023: 49.1, 2024: 53.7, 2025: 54, 2026: 50.6 }, { steps: 13, miss: 3.4, name: cropName, open: { 2026: 7 } }),
  },
  calendar: {
    months: YEAR_MONTHS,
    rows: FIELDS.map(([name, slug, plant, harvest]) => ({
      key: slug, label: name, href: boardHref('country', slug),
      cells: YEAR_MONTHS.map((_, index): HeatCell | null => {
        const month = index + 1, after = (from: number) => (month - from + 12) % 12
        if (plant.includes(month)) return { state: 'plant' }
        if (harvest.includes(month)) return { state: 'harvest' }
        return after(plant[0]) < after(harvest[0]) + 12 && after(plant[0]) < (harvest[0] - plant[0] + 12) % 12 ? { state: 'grow' } : null
      }),
    })),
  },
  rain: {
    months: LAST_YEAR,
    rows: FIELDS.map(([name, slug, , , good, wet]) => ({
      key: slug, label: name, href: boardHref('country', slug), end: good === null ? 'Not sown yet' : `${good}% good`,
      cells: LAST_YEAR.map((column) => ({ date: column.key, value: Math.round(wet + (rainRandom() - 0.5) * 74) })),
    })),
  },
}

/* ---------- Oil: companies ---------- */

type Line = readonly [code: string, name: string, country: string, sector: string, revenue: number | null, cost: number | null, filing: string]
const FILED: readonly Line[] = [
  ['QASD', 'Qa Sands Petroleum', 'Canada', 'Producer', 91, 9, 'annual report, 2025'], ['QADO', 'Qa Delta Offshore', 'Norway', 'Producer', 84, 4, 'annual report, 2025'], ['QAHP', 'Qa Shale Partners', 'United States', 'Producer', 82, 3, '10-K, Dec 2025'], ['QANO', 'Qa Northern Oil plc', 'United Kingdom', 'Producer', 78, 21, 'annual report, 2025'],
  ['QAG', 'Qa Gás e Petróleo', 'Portugal', 'Producer and refiner', 58, 34, 'annual report, 2025'], ['QAPL', 'Qa Pipelines', 'Canada', 'Pipelines', 14, null, '40-F, Dec 2025'],
  ['QARF', 'Qa Gulf Refining', 'United States', 'Refiner', 0, 83, '10-K, Dec 2025'], ['QACH', 'Qa Chemicals Rhein', 'Germany', 'Chemicals', 0, 36, 'annual report, 2025'], ['QAWJ', 'Qa West Airlines', 'United States', 'Airline', 0, 31, '10-K, Dec 2025'], ['QAIA', 'Qa Iberia Airways', 'Spain', 'Airline', 0, 28, 'annual report, 2025'],
  ['QAAF', 'Qa Air Freight', 'United States', 'Freight', 0, 27, '10-K, May 2026'], ['QAHL', 'Qa Shipping Lines', 'Denmark', 'Freight', 0, 19, 'annual report, 2025'], ['QAR', 'Qa Rail', 'United States', 'Freight', 0, 11, '10-K, Dec 2025'],
]
const oilName = (code: string) => FILED.find((line) => line[0] === code)?.[1] ?? { QADW: 'Qa Deepwater', QAPQ: 'Qa Prairie Oil', QACJ: 'Qa Coastal Fields', QABZ: 'Qa Basin Operators' }[code] ?? code
const EFFECT: readonly (readonly [code: string, move: string, now: number, before: number])[] = [
  ['QASD', 'Oil US$10 higher', 21.4, 19.8], ['QAHP', 'Oil US$10 higher', 17.2, 18.9], ['QADO', 'Oil US$10 higher', 15.8, 14.1], ['QANO', 'Oil US$10 higher', 9.6, 9.1], ['QAG', 'Oil US$10 higher', 4.2, 3.7],
  ['QAWJ', 'Fuel 10% dearer', -14.8, -16.3], ['QAIA', 'Fuel 10% dearer', -9.7, -11.2], ['QAAF', 'Fuel 10% dearer', -3.1, -2.8], ['QAHL', 'Fuel 10% dearer', -5.4, -4.9],
]
/** Each stated move in order, in the year shown: from the most helped to the most harmed. */
const oilStated = (year: 2025 | 2024): DotRow[] => [...EFFECT].sort((a, b) => b[1].localeCompare(a[1]) || (year === 2025 ? b[2] - a[2] : b[3] - a[3])).map(([code, move, now, before]) => {
  const value = year === 2025 ? now : before
  return { key: code, label: oilName(code), basis: `annual filing, ${year}`, href: `/stocks/${code}`, group: move, marks: [{ key: 'effect', label: move, value, look: 'measureDot' as const }], end: `${value > 0 ? '+' : '\u2212'}${Math.abs(value).toFixed(1)}%` }
})
/** Output in million barrels a day, then cash and all-in cost of a barrel. */
const COSTS: readonly (readonly [code: string, output: number, cash: number, allIn: number])[] = [
  ['QADO', 0.9, 12, 34], ['QANO', 2.4, 17, 41], ['QADW', 1.3, 20, 45], ['QAG', 0.4, 23, 50], ['QAHP', 1.6, 25, 56], ['QASD', 1.1, 33, 63],
]
const GATHERED: readonly (readonly [name: string, output: number, cash: number, allIn: number])[] = [['Others, sea', 1.8, 15, 38], ['Others, land', 2.2, 28, 59], ['Others, heavy oil', 1.2, 46, 82]]
const blocks = (column: 2 | 3): CostBlock[] => [
  ...COSTS.map((row) => ({ key: row[0], name: oilName(row[0]), href: `/stocks/${row[0]}`, output: row[1], cost: row[column] })),
  ...GATHERED.map((row) => ({ key: row[0], name: row[0], output: row[1], cost: row[column], rest: true })),
].sort((a, b) => a.cost - b.cost)
const AHEAD: readonly (readonly [code: string, ...years: (readonly [share: number, price: number] | null)[]])[] = [
  ['QAHP', [58, 71.4], [31, 69.2], [9, 67.5]], ['QASD', [42, 69.8], [18, 68.1], [0, 0]], ['QAG', [25, 72.6], [10, 70.3], [0, 0]], ['QADO', [12, 73.1], [0, 0], [0, 0]], ['QANO', [0, 0], [0, 0], [0, 0]], ['QADW', null, null, null],
  ['QAPQ', [47, 70.6], [22, 68.8], [6, 67.1]], ['QACJ', [33, 72.2], [15, 70.9], [4, 68.4]], ['QABZ', [19, 70.1], [8, 69.3], [0, 0]],
]
const SEASONS = Array.from({ length: 35 }, (_, index) => `${2018 + Math.floor(index / 4)}-${String(((index % 4) + 1) * 3).padStart(2, '0')}`)
const oilQuarter = SEASONS.map((quarter) => ({ date: quarter, value: round(average([0, 1, 2].map((back) => oilMonths.find((point) => point.date === monthsAfter(quarter, -back))!.value))) }))
/** Margin over the quarters: a level, what US$10 of oil does to it, how many quarters later, and the lockdowns of 2020. */
function marginOf(code: string, role: string, seed: number, base: number, perTen: number, later: number, lockdown: number): MarginPanel {
  const random = seeded(seed)
  return {
    key: code, name: oilName(code), href: `/stocks/${code}`, role, price: oilQuarter,
    margin: oilQuarter.map((point, index) => ({ date: point.date, value: round(base + ((oilQuarter[Math.max(0, index - later)].value - 65) / 10) * perTen + (index > 8 && index < 13 ? lockdown * (1 - Math.abs(index - 9.5) / 4) : 0) + (random() - 0.5) * 3, 1) })),
  }
}
const exposure = ([code, name, country, sector, revenue, cost, filing]: Line): Exposure => ({ key: code, name, href: `/stocks/${code}`, home: country, sector: `${sector} · ${country}`, revenue, cost, filing })
/** Months in which oil moved this much, up or down. */
export const OIL_MOVED = 5
export const OIL_COMPANIES: CommodityCompanies = {
  moved: sharesWhenMoved('Oil', wti, OIL_MOVED, FILED.map(([code, name, , sector, revenue, cost]) => ({ code, name, follows: 0.0034 * ((revenue ?? 0) - 1.8 * (sector === 'Refiner' ? 12 : cost ?? 10)) }))),
  exposures: FILED.map(exposure),
  stated: { '2025': oilStated(2025), '2024': oilStated(2024) },
  costs: { cash: blocks(2), allIn: blocks(3) },
  hedged: Object.fromEntries(['2027', '2028', '2029'].map((year, index) => [year, AHEAD.map(([code, ...years]): RankedRow => {
    const sold = years[index]
    return { key: code, name: oilName(code), href: `/stocks/${code}`, value: sold ? sold[0] : null, missing: 'Not disclosed', basis: sold ? (sold[0] ? `at ${formatInstrumentValue(sold[1], USD)}` : 'nothing sold ahead') : undefined }
  }).sort((a, b) => (b.value ?? -1) - (a.value ?? -1))])),
  margins: {
    producers: [marginOf('QASD', 'Producer, Canada', 1401, 21, 5.6, 0, -9), marginOf('QADO', 'Producer, Norway', 1409, 38, 4.4, 0, -4), marginOf('QAHP', 'Producer, United States', 1423, 24, 6.1, 1, -12), marginOf('QANO', 'Producer, United Kingdom', 1427, 14, 2.8, 0, -8)],
    users: [marginOf('QAWJ', 'Airline, United States', 1429, 9, -1.7, 1, -46), marginOf('QAIA', 'Airline, Spain', 1433, 10, -1.3, 1, -52), marginOf('QAAF', 'Freight, United States', 1439, 8, -0.6, 1, 2), marginOf('QACH', 'Chemicals, Germany', 1447, 11, -1.4, 0, -4)],
  },
}

/* ---------- Oil: economy ---------- */

/** A price that follows crude: so much of its change, so many months later, over a slow drift of its own. */
function follows(share: number, later: number, slow: number, seed: number, noise: number): SeriesPoint[] {
  const random = seeded(seed)
  return oilMonths.flatMap((point, index) => {
    if (point.date < '2006-01') return []
    const from = oilMonths.slice(index - later - slow, index - later + 1)
    return [{ date: point.date, value: 100 * (average(from.map((item) => item.value)) / 60) ** share * (1 + (random() - 0.5) * noise) }]
  })
}
const STEPS: readonly (Omit<PriceLane, 'points' | 'peak'> & { points: readonly SeriesPoint[] })[] = [
  { key: 'crude', name: 'Crude oil', basis: 'WTI, monthly average', points: oilMonths },
  { key: 'diesel', name: 'Diesel', basis: 'US pumps, monthly average', points: follows(0.62, 0, 1, 1501, 0.03) },
  { key: 'fuel', name: 'Airline fuel bill', href: '/stocks/QAWJ', basis: 'Qa West Airlines, per mile', points: follows(0.66, 2, 3, 1511, 0.02) },
  { key: 'fares', name: 'Air fares', basis: 'US consumer prices', points: follows(0.24, 5, 4, 1523, 0.02) },
]
function travelFrom(start: string, end: string): PriceLane[] {
  return STEPS.map((step) => {
    const shown = step.points.filter((point) => point.date >= start && point.date <= end)
    const points = shown.map((point) => ({ date: point.date, value: round((point.value / shown[0].value) * 100, 1) }))
    const far = points.reduce((most, point) => (Math.abs(point.value - 100) > Math.abs(most.value - 100) ? point : most))
    const months = points.indexOf(far)
    return { ...step, points, peak: { ...far, after: `after ${months} month${months === 1 ? '' : 's'}` } }
  })
}

const TRADE: readonly (readonly [name: string, slug: string, region: string, now: number, before: number])[] = [
  ['Kuwait', 'kuwait', 'Middle East', 41.2, 38.6], ['Iraq', 'iraq', 'Middle East', 33.8, 29.1], ['Saudi Arabia', 'saudi-arabia', 'Middle East', 21.6, 23.9], ['Norway', 'norway', 'Europe', 13.4, 11.8], ['Russia', 'russia', 'Europe', 7.2, 8.8], ['Canada', 'canada', 'Americas', 4.6, 2.9], ['Brazil', 'brazil', 'Americas', 1.6, 0.3], ['United States', 'united-states', 'Americas', 0.2, -0.7],
  ['United Kingdom', 'united-kingdom', 'Europe', -0.5, -0.3], ['China', 'china', 'Asia', -1.7, -1.6], ['Portugal', 'portugal', 'Europe', -2.3, -2.6], ['Japan', 'japan', 'Asia', -2.1, -1.9], ['South Korea', 'south-korea', 'Asia', -4.2, -4.4], ['India', 'india', 'Asia', -3.6, -3.9],
]
const REGION_KEYS = ['All', 'Europe', 'Asia', 'Americas', 'Middle East'] as const
const MOVES: readonly (readonly [name: string, slug: string, year: number, five: number, ten: number, low: number, high: number])[] = [
  ['Norwegian krone', 'norwegian-krone', 0.52, 0.47, 0.51, 0.18, 0.71], ['Canadian dollar', 'canadian-dollar', 0.44, 0.41, 0.49, 0.12, 0.68], ['Mexican peso', 'mexican-peso', 0.31, 0.28, 0.33, -0.04, 0.55], ['Brazilian real', 'brazilian-real', 0.24, 0.26, 0.29, -0.09, 0.52], ['Australian dollar', 'australian-dollar', 0.19, 0.27, 0.31, -0.06, 0.54],
  ['British pound', 'british-pound', 0.08, 0.14, 0.17, -0.19, 0.38], ['Euro', 'euro', 0.02, 0.09, 0.11, -0.27, 0.34], ['Swiss franc', 'swiss-franc', -0.14, -0.05, -0.02, -0.36, 0.22], ['Japanese yen', 'japanese-yen', -0.29, -0.21, -0.18, -0.52, 0.11], ['Colombian peso', 'colombian-peso', 0.41, 0.39, 0.45, 0.09, 0.66], ['South African rand', 'south-african-rand', 0.17, 0.2, 0.22, -0.16, 0.47], ['Swedish krona', 'swedish-krona', 0.12, 0.16, 0.19, -0.14, 0.41], ['Chinese yuan', 'chinese-yuan', -0.04, 0.03, 0.05, -0.24, 0.29],
  ['Indian rupee', 'indian-rupee', -0.33, -0.24, -0.2, -0.47, 0.06],
]
const moveRows = (column: 2 | 3 | 4): DotRow[] => [...MOVES].sort((a, b) => b[column] - a[column]).map((row) => ({
  key: row[1], label: row[0], href: boardHref('currency', row[1]), marks: [{ key: 'now', label: 'Moved with oil', value: row[column], look: 'measureDot' }], span: { low: row[5], high: row[6], label: 'Range, single years' }, end: `${row[column] > 0 ? '+' : '\u2212'}${Math.abs(row[column]).toFixed(2)}`,
}))

/** Oil's part of a 12-month rate: its own 12-month change, times its weight, times what reaches the shop. */
function inflationParts(rate: readonly SeriesPoint[], weight: number): ColumnItem[] {
  return rate.slice(-36).map((point) => {
    const at = oilMonths.findIndex((month) => month.date === point.date)
    const own = round((oilMonths[at].value / oilMonths[at - 12].value - 1) * weight * 0.8, 1)
    return { key: point.date, label: formatInstrumentDate(point.date), values: [own, round(point.value - own, 1)], total: point.value }
  })
}

const RULES: readonly (readonly [date: string, lane: string, title: string, major: boolean, source: string, ...fact: string[]])[] = [
  ['2024-06-02', 'group', 'Producer group extends its cuts', true, 'OPEC+', 'Cut', '3.7 million barrels a day'], ['2024-08-01', 'reserve', 'US buys oil for its reserve', false, 'US Department of Energy', 'Bought', '4.5 million barrels'], ['2024-12-05', 'group', 'Return of output delayed', false, 'OPEC+'],
  ['2025-01-10', 'export', 'Limits on Russian tankers', true, 'US Treasury', 'Reach', '183 ships'], ['2025-03-04', 'tariff', 'US tariff on Canadian oil', true, 'White House', 'Rate', '10%'], ['2025-04-03', 'group', 'Output rises faster', true, 'OPEC+', 'Added', '411,000 barrels a day'], ['2025-07-18', 'export', 'EU lowers its price cap', false, 'Council of the EU', 'New cap', '47.60 USD a barrel'], ['2025-10-05', 'group', 'Small rise in output', false, 'OPEC+', 'Added', '137,000 barrels a day'],
  ['2026-02-01', 'group', 'Output held', false, 'OPEC+'], ['2026-03-17', 'reserve', 'US releases reserve oil', true, 'US Department of Energy', 'Released', '15 million barrels'], ['2026-06-07', 'group', 'Producer group sets 2027 output', true, 'OPEC+'], ['2026-08-20', 'tariff', 'India raises its import tax', false, 'Government of India', 'New rate', '5%'], ['2026-10-02', 'export', 'Russia bans petrol exports', true, 'Government of Russia', 'Until', 'Jan 31, 2027'], ['2026-11-29', 'group', 'Cuts kept to March', false, 'OPEC+'],
  ['2027-03-01', 'group', 'Group meets', true, 'OPEC+'],
]
export const OIL_ECONOMY: CommodityEconomy = {
  travel: [
    { key: '2021', label: 'Jan 2021', lanes: travelFrom('2021-01', '2023-06') },
    { key: '2020', label: 'Jan 2020', lanes: travelFrom('2020-01', '2021-12') },
    { key: '2007', label: 'Jan 2007', lanes: travelFrom('2007-01', '2008-10') },
  ],
  netExports: Object.fromEntries(REGION_KEYS.flatMap((region) => (['2025', '2015'] as const).map((year) => [`${region}/${year}`, bySum(TRADE.filter((row) => region === 'All' || row[2] === region), (row) => row[year === '2025' ? 3 : 4])
    .map((row) => ({ key: row[1], name: row[0], href: boardHref('country', row[1]), value: row[year === '2025' ? 3 : 4] }))]))),
  currencies: { '1Y': moveRows(2), '5Y': moveRows(3), '10Y': moveRows(4) },
  inflation: [
    { key: 'us', name: 'United States', months: inflationParts(INFLATION, 3.4) },
    { key: 'euro', name: 'Euro area', months: inflationParts(EURO_INFLATION, 4.1) },
  ],
  rules: {
    lanes: [{ key: 'group', label: 'Producer group' }, { key: 'export', label: 'Export rules' }, { key: 'tariff', label: 'Tariffs' }, { key: 'reserve', label: 'Reserves' }],
    events: RULES.map(([date, lane, title, major, source, ...fact]): LaneEvent => ({ key: `${date}-${lane}`, lane, date, title, major, source, facts: fact.length ? [{ label: fact[0], value: fact[1] }] : undefined })),
    from: '2024-05-01', to: '2027-07-31',
  },
}
export const TRADE_REGIONS = REGION_KEYS
