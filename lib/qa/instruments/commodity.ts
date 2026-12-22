import type { DotRow } from '../../instruments/charts-rows'
import type { CostBlock, MarginPanel, PeriodItem, PriceLane } from '../../instruments/charts-market'
import type { Fall, FallsData, HeatCell, HeatColumn, LaneEvent, OverlayLine, ScatterItem } from '../../instruments/charts-time'
import type { Balance, CommodityCompanies, CommodityEconomy, CommodityOverview, CropSupply, EnergySupply, LinesView, MetalSupply, Producers, StocksView } from '../../instruments/commodity'
import type { Exposure } from '../../instruments/currency'
import { formatInstrumentDate, formatInstrumentValue } from '../../instruments/format'
import type { Connection, InstrumentIdentity, InstrumentUnit, RankedRow, SeriesPoint } from '../../instruments/view'
import { boardHref } from './board'
import { homeInflation, monthEnds } from './currency'
import { changeFact, changeOver, latest, PRICE_CHANGE, rangeFact, rangesFor, trendOver, usualMove } from './derive'
import { dailySeries, LAST_DAY, LAST_MONTH, monthlySeries, seeded, weeklySeries } from './seed'
import { FUND, OIL, ONE_LINE_GAP } from './shell'

/**
 * Three commodities in one invented world: oil (energy), gold (a precious metal) and wheat (a
 * crop). Oil's price is the shell's own; stocks, balances, falls, seasons and inflation shares
 * are worked out from one set of lines, so the tabs cannot disagree.
 * tests/currency-commodity-fixtures.test.ts checks the sums.
 */

const round = (value: number, digits = 2) => Number(value.toFixed(digits))
const mean = (values: readonly number[]) => values.reduce((sum, value) => sum + value, 0) / values.length
const PERCENT: InstrumentUnit = { kind: 'percent' }
const USD: InstrumentUnit = { kind: 'money', currency: 'USD' }
const INFLATION = ONE_LINE_GAP.series[0].points

function lines(points: readonly SeriesPoint[], label: string, keys: Parameters<typeof rangesFor>[1], style = PRICE_CHANGE as Parameters<typeof rangesFor>[2]): LinesView {
  const series = [{ key: 'price', label, points }]
  return { series, ranges: rangesFor(series, keys, style) }
}
const bySum = <T,>(rows: readonly T[], value: (row: T) => number) => [...rows].sort((a, b) => value(b) - value(a))
const monthsBack = (month: string, count: number) => {
  const [year, number] = month.split('-').map(Number)
  return new Date(Date.UTC(year, number - 1 - count, 1)).toISOString().slice(0, 7)
}

/* ---------- Prices ---------- */

const wti = OIL.series[0].points
const over = dailySeries('1986-01-02', { seed: 1009, noise: 0.012, decimals: 4, through: [['1986-01-02', 0.97], ['2009-01-02', 1.0], ['2011-09-01', 1.22], ['2015-01-02', 1.05], ['2020-03-02', 1.08], ['2022-06-08', 1.05], [LAST_DAY, 1.055]] })
const brent = wti.map((point, index) => ({ date: point.date, value: round(point.value > 0 ? point.value * over[index].value : 17.4) }))

export const GRADES = ['WTI', 'Brent'] as const
export type Grade = (typeof GRADES)[number]
const PRICE: Record<Grade, readonly SeriesPoint[]> = { WTI: wti, Brent: brent }

/** Consumer prices as a level, built from the shell's 12-month changes. */
const level = new Map<string, number>()
INFLATION.forEach((point, index) => {
  const before = level.get(monthsBack(point.date, 12))
  level.set(point.date, before ? before * (1 + point.value / 100) : 29 * (1 + (point.value / 1200) * index))
})
const now = level.get(LAST_MONTH)!
/** In the money of the last month prices are known for. */
const afterInflation = (points: readonly SeriesPoint[]) => points.map((point) => ({ date: point.date, value: round((point.value * now) / (level.get(point.date.slice(0, 7)) ?? now)) }))
const average = (points: readonly SeriesPoint[]) => {
  const months = new Map<string, number[]>()
  for (const point of points) months.set(point.date.slice(0, 7), [...(months.get(point.date.slice(0, 7)) ?? []), point.value])
  return [...months].map(([date, values]) => ({ date, value: round(mean(values)) }))
}
const oilMonths = average(wti)

const said = (grade: Grade): Pick<InstrumentIdentity, 'value' | 'change'> => ({
  value: { value: latest(PRICE[grade]).value, unit: USD, dateLabel: 'Spot, daily close', date: LAST_DAY },
  change: changeOver(PRICE[grade], '1D', PRICE_CHANGE),
})
export const OIL_IDENTITY: InstrumentIdentity = {
  kind: 'commodity', name: 'Crude oil', code: null, line: 'US$ per barrel', ...said('WTI'),
  views: { grade: Object.fromEntries(GRADES.map((grade) => [grade, said(grade)])) },
}

export const GOLD_PRICE = dailySeries('2000-01-03', {
  seed: 1013, noise: 0.014,
  through: [['2000-01-03', 284], ['2008-03-14', 1005], ['2008-11-12', 720], ['2011-09-05', 1860], ['2015-12-17', 1055], ['2020-08-06', 2035], ['2022-10-20', 1640], ['2024-10-30', 2760], ['2026-02-10', 4390], [LAST_DAY, 4120]],
})
export const GOLD_IDENTITY: InstrumentIdentity = {
  kind: 'commodity', name: 'Gold', code: null, line: 'US$ per ounce',
  value: { value: latest(GOLD_PRICE).value, unit: USD, dateLabel: 'Nearest future, close', date: LAST_DAY },
  change: changeOver(GOLD_PRICE, '1D', PRICE_CHANGE),
}
export const WHEAT_PRICE = monthlySeries('2000-01', {
  seed: 1019, noise: 0.045, memory: 0.75,
  through: [['2000-01', 108], ['2003-08', 146], ['2008-03', 415], ['2010-05', 188], ['2011-05', 330], ['2012-11', 356], ['2016-09', 162], ['2019-05', 198], ['2022-05', 498], ['2024-08', 236], ['2025-10', 214], [LAST_MONTH, 229]],
})
export const WHEAT_IDENTITY: InstrumentIdentity = {
  kind: 'commodity', name: 'Wheat', code: null, line: 'US$ per tonne',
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
function stocksOf(product: keyof typeof PRODUCTS, order: number): Record<keyof typeof REGIONS, SeriesPoint[]> {
  const { through, swing, peak } = HELD[product]
  const part = (share: number, seed: number) => weeklySeries('2015-01-02', { seed, noise: 0.011, memory: 0.9, decimals: 4, through: through.map(([date, value]) => [date, value * share] as const) })
    .map((point) => ({ date: point.date, value: round(point.value + share * swing * Math.cos(((weekOf(point.date) - peak) / 52) * 2 * Math.PI), 1) }))
  const gulf = part(PART.gulf, 1031 + order * 7), midwest = part(PART.midwest, 1032 + order * 7), rest = part(PART.rest, 1033 + order * 7)
  return { gulf, midwest, us: gulf.map((point, index) => ({ date: point.date, value: round(point.value + midwest[index].value + rest[index].value, 1) })) }
}
/** The same week in the five calendar years before. */
const sameWeek = (points: readonly SeriesPoint[], date: string) => {
  const year = Number(date.slice(0, 4)), week = weekOf(date)
  return points.flatMap((point, index) => (Number(point.date.slice(0, 4)) >= year - 5 && Number(point.date.slice(0, 4)) < year && weekOf(point.date) === week ? [{ value: point.value, index }] : []))
}
function stocksView(points: readonly SeriesPoint[]): StocksView {
  const shown = points.filter((point) => point.date >= '2020')
  const series = [{ key: 'stocks', label: 'Stocks', points: shown }]
  const past = shown.map((point) => ({ date: point.date, same: sameWeek(points, point.date) }))
  return {
    series, ranges: rangesFor(series, ['1Y', '3Y', 'All'], { unit: 'percent', tone: 'neutral' }),
    usual: { label: 'Same week, 5 years before', points: past.map(({ date, same }) => ({ date, low: Math.min(...same.map((item) => item.value)), high: Math.max(...same.map((item) => item.value)) })) },
    weeks: points.slice(-26).map((point, index) => {
      const at = points.length - 26 + index
      const usual = sameWeek(points, point.date).filter((item) => item.index > 0).map((item) => points[item.index].value - points[item.index - 1].value)
      return { key: point.date, label: formatInstrumentDate(point.date).replace(/, \d+$/, ''), name: `Week to ${formatInstrumentDate(point.date)}`, values: [round(point.value - points[at - 1].value, 1)], tick: round(mean(usual), 1) }
    }),
  }
}
const allStocks = (Object.keys(PRODUCTS) as (keyof typeof PRODUCTS)[]).map((product, order) => [product, stocksOf(product, order)] as const)
export const US_CRUDE = allStocks[0][1].us
const usualStocks = mean(sameWeek(US_CRUDE, latest(US_CRUDE).date).map((item) => item.value))

/* ---------- Overview ---------- */

/** A fall is over when the price is back within this many percent of the high. */
export const BACK_WITHIN = 5
/** Month ends below the highest of the 36 before, and the five deepest stretches. */
function fallsOf(points: readonly SeriesPoint[]): FallsData {
  const ends = monthEnds(points)
  const below = ends.map((point, index) => ({ date: point.date, value: round(Math.min(0, (point.value / Math.max(...ends.slice(Math.max(0, index - 36), index + 1).map((other) => other.value)) - 1) * 100), 1) }))
  const falls: Fall[] = []
  for (let start = 0; start < below.length; start += 1) {
    if (below[start].value >= -BACK_WITHIN) continue
    let end = start
    while (end < below.length && below[end].value < -BACK_WITHIN) end += 1
    const stretch = below.slice(start, end)
    const low = stretch.reduce((least, point) => (point.value < least.value ? point : least))
    const down = stretch.indexOf(low) + 1
    falls.push({
      key: low.date, label: low.date.slice(0, 4), depth: low.value, from: below[Math.max(0, start - 1)].date, low: low.date, recovered: below[end]?.date ?? null,
      monthsDown: down, monthsBack: end < below.length ? end - start - down + 1 : null,
      path: [{ step: 0, value: 0 }, ...stretch.map((point, index) => ({ step: index + 1, value: point.value })), ...(end < below.length ? [{ step: end - start + 1, value: below[end].value }] : [])],
    })
    start = end
  }
  return { points: below, falls: falls.sort((a, b) => a.depth - b.depth).slice(0, 5) }
}

/** The change since the last close of the year before, at the end of each week of the year. */
function yearPath(points: readonly SeriesPoint[], year: number): number[] {
  const start = points.filter((point) => point.date < `${year}`).at(-1)!.value
  const own = points.filter((point) => point.date.startsWith(String(year)))
  return Array.from({ length: 52 }, (_, week) => {
    const point = own.filter((item) => weekOf(item.date) === week).at(-1)
    return point ? round((point.value / start - 1) * 100, 1) : NaN
  }).filter((value) => !Number.isNaN(value))
}
function seasonOf(points: readonly SeriesPoint[], years: number): CommodityOverview['season'][string] {
  const past = Array.from({ length: years }, (_, index) => yearPath(points, 2025 - index))
  const day = (week: number) => new Date(Date.UTC(2026, 0, 2 + week * 7)).toISOString().slice(0, 10)
  return {
    year: { key: 'year', label: '2026', points: yearPath(points, 2026).map((value, week) => ({ date: day(week), value })) },
    // Without the lowest and the highest one: a single wild year would set the whole scale.
    band: { label: `${2026 - years} to 2025, without the two extremes`, points: Array.from({ length: 52 }, (_, week) => {
      const ranked = past.flatMap((path) => (path[week] === undefined ? [] : [path[week]])).sort((a, b) => a - b).slice(1, -1)
      return { date: day(week), low: ranked[0], high: ranked[ranked.length - 1] }
    }) },
  }
}

const bonds = dailySeries('2007-03-01', { seed: 1051, noise: 0.007, through: [['2007-03-01', 71], ['2008-11-03', 69], ['2012-08-01', 92], ['2016-07-08', 101], ['2018-11-08', 97], ['2020-08-05', 113], ['2022-10-20', 86], ['2024-09-16', 96], [LAST_DAY, 99]] })
const dollar = dailySeries('1995-01-03', { seed: 1061, noise: 0.008, through: [['1995-01-03', 91], ['2002-02-01', 113], ['2008-04-01', 86], ['2011-08-01', 85], ['2016-12-15', 118], ['2022-10-14', 128], ['2025-06-30', 119], [LAST_DAY, 124]] })
const quarterEnds = (points: readonly SeriesPoint[]) => monthEnds(points).filter((point) => Number(point.date.slice(5)) % 3 === 0 && point.date < '2026-12')
const quarterName = (month: string) => `Q${Number(month.slice(5)) / 3} ${month.slice(0, 4)}`
const inflationOf = new Map(INFLATION.map((point) => [point.date, point.value]))
/** What counts as high inflation on the oil page. */
export const HIGH_INFLATION = 4
function quarterDots(points: readonly SeriesPoint[], other: readonly SeriesPoint[]): ScatterItem[] {
  const own = new Map(quarterEnds(points).map((point) => [point.date, point.value])), others = quarterEnds(other)
  return others.slice(1).map((point, index) => ({
    key: point.date, name: quarterName(point.date), x: round((point.value / others[index].value - 1) * 100, 1), y: round((own.get(point.date)! / own.get(others[index].date)! - 1) * 100, 1),
    filled: mean([0, 1, 2].map((back) => inflationOf.get(monthsBack(point.date, back))!)) > HIGH_INFLATION,
  }))
}

const OIL_LINKS: readonly Connection[] = [
  { key: 'qano', kind: 'company', name: 'Qa Northern Oil plc', href: '/stocks/QANO', basis: 'oil is 78% of its revenue' },
  { key: 'qaaf', kind: 'company', name: 'Qa Air Freight', href: '/stocks/QAAF', basis: 'fuel is 27% of its costs' },
  { ...OIL.connections[0] },
  { key: 'no', kind: 'country', name: 'Norway', href: boardHref('country', 'norway'), basis: 'net oil exports are 13.4% of GDP' },
  { ...OIL.connections[1] },
  { key: 'nok', kind: 'currency', name: 'Norwegian krone', href: boardHref('currency', 'norwegian-krone'), basis: 'has moved closest with oil' },
  { key: 'gold', kind: 'commodity', name: 'Gold', href: boardHref('commodity', 'gold', 'supply-demand'), basis: 'also priced in US dollars', ...trendOver(GOLD_PRICE, '1Y', PRICE_CHANGE) },
  { ...OIL.connections[2] },
]

const overviews = new Map<Grade, CommodityOverview>()
export function oilOverview(grade: Grade): CommodityOverview {
  const known = overviews.get(grade)
  if (known) return known
  const price = PRICE[grade], real = afterInflation(price)
  const RANGES = ['1Y', '5Y', '10Y', 'All'] as const, SHORT = ['1Y', '3Y', '5Y'] as const
  const recent = (points: readonly SeriesPoint[]) => points.filter((point) => point.date >= '2021-12-01')
  const view: CommodityOverview = {
    facts: [
      { ...changeFact(price, '1Y', PRICE_CHANGE), note: 'as traded' },
      { ...rangeFact(real, '10Y', USD), note: 'after inflation' },
      { key: 'move', label: 'Usual daily move', value: { number: usualMove(price, '1Y'), unit: PERCENT }, note: 'in 1 year' },
      { key: 'stocks', label: 'US stocks against usual', value: { number: round((latest(US_CRUDE).value / usualStocks - 1) * 100, 1), unit: PERCENT, signed: 'neutral' }, note: formatInstrumentDate(latest(US_CRUDE).date) },
      { key: 'roll', label: 'Rolling futures', value: { number: grade === 'WTI' ? 2.3 : 3.1, unit: PERCENT, signed: 'neutral' }, note: 'in 12 months' },
      { key: 'next', label: 'Next stocks report', value: { date: '2026-12-23' } },
    ],
    price: { asTraded: lines(price, grade, RANGES), afterInflation: lines(real, grade, RANGES) },
    shocks: [
      { key: 'kuwait', date: '1990-08-02', label: 'Iraq invades Kuwait' },
      { key: 'crisis', date: '2008-09-15', label: 'Banking crisis' },
      { key: 'opec', date: '2014-11-27', label: 'OPEC keeps output' },
      { key: 'covid', date: '2020-03-11', label: 'Lockdowns' },
      { key: 'ukraine', date: '2022-02-24', label: 'Russia invades Ukraine' },
      { key: 'cuts', date: '2023-04-03', label: 'OPEC+ cuts output' },
    ],
    drivers: {
      price: lines(recent(price), grade, SHORT),
      by: [
        { key: 'stocks', label: 'Stocks', unit: 'US crude, million barrels', view: lines(recent(US_CRUDE), 'US crude stocks', SHORT, { unit: 'percent', tone: 'neutral' }) },
        { key: 'dollar', label: 'Dollar', unit: 'US dollar by trade, index', view: lines(recent(dollar), 'US dollar', SHORT, { unit: 'percent', tone: 'neutral' }) },
      ],
    },
    falls: { asTraded: fallsOf(price), afterInflation: fallsOf(real) },
    season: { '10': seasonOf(price, 10), '20': seasonOf(price, 20) },
    withOthers: { shares: quarterDots(price, FUND.series.find((series) => series.key === 'price')!.points), bonds: quarterDots(price, bonds) },
    connections: OIL_LINKS,
  }
  overviews.set(grade, view)
  return view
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

const editionsOf = (seed: number, finals: Readonly<Record<string, number>>, { steps, miss, name, decimals = 1, current, sofar }: { steps: number; miss: number; name: (year: string) => string; decimals?: number; current: string; sofar: number }): OverlayLine[] => {
  const random = seeded(seed)
  return Object.entries(finals).map(([year, final]) => {
    const error = (random() - 0.45) * 2 * miss, last = year === current ? sofar : steps
    return {
      key: year, label: name(year), current: year === current,
      path: Array.from({ length: last + 1 }, (_, step) => {
        const left = 1 - step / last
        return { step, value: round(final + error * left ** 1.3 + (random() - 0.5) * miss * 0.35 * Math.min(1, left * 3), decimals) }
      }),
    }
  })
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
const yearMean = (points: readonly SeriesPoint[], year: string) => mean(points.filter((point) => point.date.startsWith(year)).map((point) => point.value))
const TARGETS = ['2020', '2021', '2022', '2023', '2024', '2025', '2026', '2027']

export const OIL_SUPPLY: EnergySupply = {
  stocks: Object.fromEntries(allStocks.flatMap(([product, regions]) => (Object.keys(REGIONS) as (keyof typeof REGIONS)[]).map((region) => [`${product}/${region}`, stocksView(regions[region])]))),
  producers: producersOf(['output', 'exports', 'reserves'], [
    ['United States', 'united-states', -99, 34, 20.1, 9.1, 4.1], ['Saudi Arabia', 'saudi-arabia', 45, 24, 11.4, 14.8, 15.4], ['Russia', 'russia', 68, 60, 10.9, 11.2, 4.6], ['Canada', 'canada', -112, 56, 6, 9.4, 9.8],
    ['Iraq', 'iraq', 43, 33, 4.5, 8.3, 8.4], ['China', 'china', 104, 36, 4.3, 0.1, 1.5], ['Iran', 'iran', 55, 32, 4.2, 3.7, 12.1], ['United Arab Emirates', 'united-arab-emirates', 54, 23, 4.1, 6.6, 6.5],
    ['Brazil', 'brazil', -44, -14, 3.6, 4.1, 0.9], ['Kuwait', 'kuwait', 48, 29, 2.7, 3.9, 5.9], ['Norway', 'norway', 8, 61, 1.9, 3.8, 0.4], ['Kazakhstan', 'kazakhstan', 67, 48, 1.9, 3.2, 1.7], ['Nigeria', 'nigeria', 8, 9, 1.5, 3.3, 2.1], ['Venezuela', 'venezuela', -66, 8, 0.9, 1.2, 17.4],
  ]),
  balance: {
    eia: balanceOf(eiaSupply, eiaUse, ['3Y', '5Y', 'All'], { date: LAST_MONTH, label: 'EIA forecast' }),
    opec: balanceOf(eiaSupply.map((point) => ({ date: point.date, value: round(point.value - 0.2) })), eiaUse.map((point) => ({ date: point.date, value: round(point.value + 0.7 + (point.date > LAST_MONTH ? 0.9 : 0)) })), ['3Y', '5Y', 'All'], { date: LAST_MONTH, label: 'OPEC forecast' }),
  },
  editions: {
    world: editionsOf(1117, Object.fromEntries(TARGETS.map((year) => [year, yearMean(eiaUse, year)])), { steps: 24, miss: 2.4, name: String, current: '2027', sofar: 11 }),
    us: editionsOf(1123, { 2020: 18.2, 2021: 19.9, 2022: 20, 2023: 20.3, 2024: 20.4, 2025: 20.5, 2026: 20.6, 2027: 20.5 }, { steps: 24, miss: 0.7, name: String, current: '2027', sofar: 11 }),
  },
  spare: lines(monthlySeries('2010-01', { seed: 1129, noise: 0.18, absolute: true, decimals: 2, through: [['2010-01', 4.4], ['2011-09', 2.4], ['2016-06', 1.3], ['2018-10', 1.6], ['2020-06', 8.8], ['2022-08', 2.1], ['2024-02', 4.6], ['2025-12', 3.4], [LAST_MONTH, 2.9]] }), 'Spare capacity', ['5Y', '10Y', 'All'], { unit: 'percent', tone: 'neutral' }),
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
const goldQuarter = (quarter: string) => mean(GOLD_PRICE.filter((point) => point.date.slice(0, 7) > monthsBack(quarter, 3) && point.date.slice(0, 7) <= quarter).map((point) => point.value))
const total = (values: readonly number[]) => values.reduce((sum, value) => sum + value, 0)
const buyerItems = (values: readonly (readonly number[])[]): PeriodItem[] => QUARTERS.map((quarter, index) => ({
  key: quarter, label: `Q${Number(quarter.slice(5)) / 3} '${quarter.slice(2, 4)}`, name: quarterName(quarter), values: values[index], total: total(values[index]),
}))
const goldUse: SeriesPoint[] = [...QUARTERS.map((quarter, index) => ({ date: quarter, value: total(goldTonnes[index]) })), ...[1118, 1126, 1105, 1121, 1140].map((value, index) => ({ date: monthsBack('2026-12', -3 * index), value }))]
const goldSupply: SeriesPoint[] = goldUse.map((point, index) => ({ date: point.date, value: Math.round(1090 + index * 4.4 + (index % 4 === 0 ? -48 : index % 4 === 2 ? 36 : 6) - (index === 5 ? 90 : 0)) }))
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
  balance: balanceOf(goldSupply, goldUse, ['3Y', '5Y', 'All'], { date: '2026-09', label: 'Survey forecast' }),
  editions: {
    world: editionsOf(1213, { 2020: 3480, 2021: 3570, 2022: 3625, 2023: 3645, 2024: 3660, 2025: 3690, 2026: 3715, 2027: 3760 }, { steps: 24, miss: 130, decimals: 0, name: String, current: '2027', sofar: 11 }),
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
const cropPrice = (year: number) => round(mean(realWheat.filter((point) => point.date >= `${year}-07` && point.date <= `${year + 1}-06`).map((point) => point.value)), 0)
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
  const month = monthsBack(LAST_MONTH, 11 - index), label = YEAR_MONTHS[Number(month.slice(5)) - 1].label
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
    world: editionsOf(1321, Object.fromEntries([2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025, 2026].map((year) => [year, cropOf(year)])), { steps: 13, miss: 16, decimals: 0, name: cropName, current: '2026', sofar: 7 }),
    us: editionsOf(1327, { 2018: 51.3, 2019: 52.6, 2020: 49.8, 2021: 44.8, 2022: 44.9, 2023: 49.1, 2024: 53.7, 2025: 54, 2026: 50.6 }, { steps: 13, miss: 3.4, name: cropName, current: '2026', sofar: 7 }),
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
  ['QASP', 'Qa Sands Petroleum', 'Canada', 'Producer', 91, 9, 'annual report, 2025'], ['QADO', 'Qa Delta Offshore', 'Norway', 'Producer', 84, 4, 'annual report, 2025'], ['QASL', 'Qa Shale Partners', 'United States', 'Producer', 82, 3, '10-K, Dec 2025'], ['QANO', 'Qa Northern Oil plc', 'United Kingdom', 'Producer', 78, 21, 'annual report, 2025'],
  ['QAGP', 'Qa Gás e Petróleo', 'Portugal', 'Producer and refiner', 58, 34, 'annual report, 2025'], ['QAPL', 'Qa Pipelines', 'Canada', 'Pipelines', 14, null, '40-F, Dec 2025'],
  ['QARF', 'Qa Gulf Refining', 'United States', 'Refiner', 0, 83, '10-K, Dec 2025'], ['QACH', 'Qa Chemicals Rhein', 'Germany', 'Chemicals', 0, 36, 'annual report, 2025'], ['QAWA', 'Qa West Airlines', 'United States', 'Airline', 0, 31, '10-K, Dec 2025'], ['QAIB', 'Qa Iberia Airways', 'Spain', 'Airline', 0, 28, 'annual report, 2025'],
  ['QAAF', 'Qa Air Freight', 'United States', 'Freight', 0, 27, '10-K, May 2026'], ['QASH', 'Qa Shipping Lines', 'Denmark', 'Freight', 0, 19, 'annual report, 2025'], ['QAR', 'Qa Rail', 'United States', 'Freight', 0, 11, '10-K, Dec 2025'],
]
const oilName = (code: string) => FILED.find((line) => line[0] === code)?.[1] ?? { QADW: 'Qa Deepwater', QAPR: 'Qa Prairie Oil', QACF: 'Qa Coastal Fields', QABO: 'Qa Basin Operators' }[code] ?? code
const EFFECT: readonly (readonly [code: string, move: string, now: number, before: number])[] = [
  ['QASP', 'Oil US$10 higher', 21.4, 19.8], ['QASL', 'Oil US$10 higher', 17.2, 18.9], ['QADO', 'Oil US$10 higher', 15.8, 14.1], ['QANO', 'Oil US$10 higher', 9.6, 9.1], ['QAGP', 'Oil US$10 higher', 4.2, 3.7],
  ['QAWA', 'Fuel 10% dearer', -14.8, -16.3], ['QAIB', 'Fuel 10% dearer', -9.7, -11.2], ['QAAF', 'Fuel 10% dearer', -3.1, -2.8], ['QASH', 'Fuel 10% dearer', -5.4, -4.9],
]
const oilStated = (year: 2025 | 2024): DotRow[] => EFFECT.map(([code, move, now, before]) => {
  const value = year === 2025 ? now : before
  return { key: code, label: oilName(code), basis: `annual filing, ${year}`, href: `/stocks/${code}`, group: move, marks: [{ key: 'effect', label: move, value, look: 'own' as const }], end: `${value > 0 ? '+' : '\u2212'}${Math.abs(value).toFixed(1)}%` }
})
/** Output in million barrels a day, then cash and all-in cost of a barrel. */
const COSTS: readonly (readonly [code: string, output: number, cash: number, allIn: number])[] = [
  ['QADO', 0.9, 12, 34], ['QANO', 2.4, 17, 41], ['QADW', 1.3, 20, 45], ['QAGP', 0.4, 23, 50], ['QASL', 1.6, 25, 56], ['QASP', 1.1, 33, 63],
]
const GATHERED: readonly (readonly [name: string, output: number, cash: number, allIn: number])[] = [['Others, sea', 1.8, 15, 38], ['Others, land', 2.2, 28, 59], ['Others, heavy oil', 1.2, 46, 82]]
const blocks = (column: 2 | 3): CostBlock[] => [
  ...COSTS.map((row) => ({ key: row[0], name: oilName(row[0]), href: `/stocks/${row[0]}`, output: row[1], cost: row[column] })),
  ...GATHERED.map((row) => ({ key: row[0], name: row[0], output: row[1], cost: row[column], rest: true })),
].sort((a, b) => a.cost - b.cost)
const AHEAD: readonly (readonly [code: string, ...years: (readonly [share: number, price: number] | null)[]])[] = [
  ['QASL', [58, 71.4], [31, 69.2], [9, 67.5]], ['QASP', [42, 69.8], [18, 68.1], [0, 0]], ['QAGP', [25, 72.6], [10, 70.3], [0, 0]], ['QADO', [12, 73.1], [0, 0], [0, 0]], ['QANO', [0, 0], [0, 0], [0, 0]], ['QADW', null, null, null],
  ['QAPR', [47, 70.6], [22, 68.8], [6, 67.1]], ['QACF', [33, 72.2], [15, 70.9], [4, 68.4]], ['QABO', [19, 70.1], [8, 69.3], [0, 0]],
]
const SEASONS = Array.from({ length: 35 }, (_, index) => `${2018 + Math.floor(index / 4)}-${String(((index % 4) + 1) * 3).padStart(2, '0')}`)
const oilQuarter = SEASONS.map((quarter) => ({ date: quarter, value: round(mean([0, 1, 2].map((back) => oilMonths.find((point) => point.date === monthsBack(quarter, back))!.value))) }))
/** Margin over the quarters: a level, what US$10 of oil does to it, how many quarters later, and the lockdowns of 2020. */
function marginOf(code: string, role: string, seed: number, base: number, perTen: number, later: number, lockdown: number): MarginPanel {
  const random = seeded(seed)
  return {
    key: code, name: oilName(code), href: `/stocks/${code}`, role, price: oilQuarter,
    margin: oilQuarter.map((point, index) => ({ date: point.date, value: round(base + ((oilQuarter[Math.max(0, index - later)].value - 65) / 10) * perTen + (index > 8 && index < 13 ? lockdown * (1 - Math.abs(index - 9.5) / 4) : 0) + (random() - 0.5) * 3, 1) })),
  }
}
const exposure = ([code, name, country, sector, revenue, cost, filing]: Line): Exposure => ({ key: code, name, href: `/stocks/${code}`, home: country, sector: `${sector} · ${country}`, revenue, cost, filing, net: revenue === null || cost === null ? null : revenue - cost })
export const OIL_COMPANIES: CommodityCompanies = {
  exposures: FILED.map(exposure),
  stated: { '2025': oilStated(2025), '2024': oilStated(2024) },
  costs: { cash: blocks(2), allIn: blocks(3) },
  hedged: Object.fromEntries(['2027', '2028', '2029'].map((year, index) => [year, AHEAD.map(([code, ...years]): RankedRow => {
    const sold = years[index]
    return { key: code, name: oilName(code), href: `/stocks/${code}`, value: sold ? sold[0] : null, missing: 'Not disclosed', basis: sold ? (sold[0] ? `at ${formatInstrumentValue(sold[1], USD)}` : 'nothing sold ahead') : undefined }
  }).sort((a, b) => (b.value ?? -1) - (a.value ?? -1))])),
  margins: {
    producers: [marginOf('QASP', 'Producer, Canada', 1401, 21, 5.6, 0, -9), marginOf('QADO', 'Producer, Norway', 1409, 38, 4.4, 0, -4), marginOf('QASL', 'Producer, United States', 1423, 24, 6.1, 1, -12), marginOf('QANO', 'Producer, United Kingdom', 1427, 14, 2.8, 0, -8)],
    users: [marginOf('QAWA', 'Airline, United States', 1429, 9, -1.7, 1, -46), marginOf('QAIB', 'Airline, Spain', 1433, 10, -1.3, 1, -52), marginOf('QAAF', 'Freight, United States', 1439, 8, -0.6, 1, 2), marginOf('QACH', 'Chemicals, Germany', 1447, 11, -1.4, 0, -4)],
  },
}

/* ---------- Oil: economy ---------- */

/** A price that follows crude: so much of its change, so many months later, over a slow drift of its own. */
function follows(share: number, later: number, slow: number, seed: number, noise: number): SeriesPoint[] {
  const random = seeded(seed)
  return oilMonths.flatMap((point, index) => {
    if (point.date < '2006-01') return []
    const from = oilMonths.slice(index - later - slow, index - later + 1)
    return [{ date: point.date, value: 100 * (mean(from.map((item) => item.value)) / 60) ** share * (1 + (random() - 0.5) * noise) }]
  })
}
const STEPS: readonly (Omit<PriceLane, 'points' | 'peak'> & { points: readonly SeriesPoint[] })[] = [
  { key: 'crude', name: 'Crude oil', basis: 'WTI, monthly average', points: oilMonths },
  { key: 'diesel', name: 'Diesel', basis: 'US pumps, monthly average', points: follows(0.62, 0, 1, 1501, 0.03) },
  { key: 'fuel', name: 'Airline fuel bill', href: '/stocks/QAWA', basis: 'Qa West Airlines, per mile', points: follows(0.66, 2, 3, 1511, 0.02) },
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
  key: row[1], label: row[0], href: boardHref('currency', row[1]), marks: [{ key: 'now', label: 'Moved with oil', value: row[column], look: 'own' }], span: { low: row[5], high: row[6], label: 'Range, single years' }, end: `${row[column] > 0 ? '+' : '\u2212'}${Math.abs(row[column]).toFixed(2)}`,
}))

/** Oil's part of a 12-month rate: its own 12-month change, times its weight, times what reaches the shop. */
function inflationParts(rate: readonly SeriesPoint[], weight: number): PeriodItem[] {
  return rate.slice(-36).map((point) => {
    const at = oilMonths.findIndex((month) => month.date === point.date)
    const own = round((oilMonths[at].value / oilMonths[at - 12].value - 1) * weight * 0.8, 1)
    return { key: point.date, label: formatInstrumentDate(point.date), values: [own, round(point.value - own, 1)], total: point.value }
  })
}

const RULES: readonly (readonly [date: string, lane: string, title: string, major: boolean, source: string, fact?: string])[] = [
  ['2024-06-02', 'group', 'Producer group extends its cuts', true, 'OPEC+', '3.7 million barrels a day'], ['2024-08-01', 'reserve', 'US buys oil for its reserve', false, 'US Department of Energy', '4.5 million barrels'], ['2024-12-05', 'group', 'Return of output delayed', false, 'OPEC+'],
  ['2025-01-10', 'export', 'Limits on Russian tankers', true, 'US Treasury', '183 ships'], ['2025-03-04', 'tariff', 'US tariff on Canadian oil', true, 'White House', '10%'], ['2025-04-03', 'group', 'Output rises faster', true, 'OPEC+', '411,000 barrels a day'], ['2025-07-18', 'export', 'EU lowers its price cap', false, 'Council of the EU', '47.60 USD a barrel'], ['2025-10-05', 'group', 'Small rise in output', false, 'OPEC+', '137,000 barrels a day'],
  ['2026-02-01', 'group', 'Output held', false, 'OPEC+'], ['2026-03-17', 'reserve', 'US releases reserve oil', true, 'US Department of Energy', '15 million barrels'], ['2026-06-07', 'group', 'Producer group sets 2027 output', true, 'OPEC+'], ['2026-08-20', 'tariff', 'India raises its import tax', false, 'Government of India', '5%'], ['2026-10-02', 'export', 'Russia bans petrol exports', true, 'Government of Russia', 'to Jan 31, 2027'], ['2026-11-29', 'group', 'Cuts kept to March', false, 'OPEC+'],
  ['2027-03-01', 'group', 'Producer group meets', true, 'OPEC+'],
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
    { key: 'euro', name: 'Euro area', months: inflationParts(homeInflation, 4.1) },
  ],
  rules: {
    lanes: [{ key: 'group', label: 'Producer group' }, { key: 'export', label: 'Export rules' }, { key: 'tariff', label: 'Tariffs' }, { key: 'reserve', label: 'Reserves' }],
    events: RULES.map(([date, lane, title, major, source, fact]): LaneEvent => ({ key: `${date}-${lane}`, lane, date, title, major, source, facts: fact ? [{ label: 'Size', value: fact }] : undefined })),
    from: '2024-05-01', to: '2027-04-30',
  },
}
export const TRADE_REGIONS = REGION_KEYS
