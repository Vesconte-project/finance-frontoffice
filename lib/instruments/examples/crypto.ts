import type { DotRow } from '../charts-rows'
import type { EntryExitData } from '../charts-time'
import type { CoinFunds, CoinInCurrency, CoinOverview, HoldingCompany, HoldingRecord, RouteSet, SliceRecord } from '../crypto'
import type { Choices } from '../economy'
import { formatInstrumentValue } from '../format'
import type { StudyView } from '../study'
import type { Connection, InstrumentIdentity, InstrumentSeries, InstrumentUnit, RankedRow, SeriesPoint } from '../view'
import { pageHref, stockHref } from './open'
import { nextDecision } from './banks'
import { beside, changeOver, datesOf, fallsOf, fewerDays, PRICE_CHANGE, rangesFor, standing, trendOver, usualMove, usualMoves } from './derive'
import { MONEY_NAMES, readerQuote } from './reader-money'
import { bell, LAST_DAY, quantile, seeded, WORLD_SHARES } from './economy'
import { rateBetween } from './prices'
import { LAST_MONTH, monthlySeries, weeklySeries } from './seed'
import { average, byDate, monthsAfter, round } from './sums'
import { dollarChoice } from '../view-choices'
import type { TabChoices } from '../../view-params'

/** Example data for bitcoin. Every number is invented; what follows from another number is worked out from it. */

const DAY = 86_400_000
const PERCENT: InstrumentUnit = { kind: 'percent' }
const isoDay = (time: number) => new Date(time).toISOString().slice(0, 10)
const last = <T,>(items: readonly T[]) => items[items.length - 1]

/* ---------- The price: a close every day of the week ---------- */

const PEAKS: readonly (readonly [string, number])[] = [
  ['2012-12-31', 13.4], ['2013-04-09', 215], ['2013-07-05', 72], ['2013-12-04', 1120], ['2014-04-10', 380], ['2014-06-03', 640], ['2015-01-14', 182], ['2015-10-01', 240], ['2016-06-16', 740], ['2017-03-03', 1260], ['2017-09-01', 4600], ['2017-12-17', 19100], ['2018-06-28', 6000],
  ['2018-12-15', 3260], ['2019-06-26', 12700], ['2020-02-13', 10300], ['2020-03-12', 5050], ['2020-10-01', 10800], ['2021-04-14', 62800], ['2021-07-20', 30100], ['2021-11-09', 67100], ['2022-06-18', 19300], ['2022-11-21', 15900], ['2023-07-12', 30400], ['2023-09-11', 25600],
  ['2024-03-13', 72600], ['2024-08-07', 54800], ['2024-12-17', 105200], ['2025-04-08', 77200], ['2025-10-06', 123400], ['2026-02-24', 66800], ['2026-05-12', 82500], ['2026-09-29', 57200], ['2026-11-20', 64300], [LAST_DAY, 60200],
]
const DAILY: SeriesPoint[] = (() => {
  const random = seeded(2101)
  const anchors = PEAKS.map(([date, value]) => [Date.parse(date), Math.log(value)] as const)
  const points: SeriesPoint[] = []
  let at = 0, wander = 0
  for (let time = anchors[0][0]; time <= last(anchors)[0]; time += DAY) {
    while (at < anchors.length - 2 && time > anchors[at + 1][0]) at += 1
    const [start, from] = anchors[at], [end, to] = anchors[at + 1]
    wander = wander * 0.93 + bell(random) * 0.022
    points.push({ date: isoDay(time), value: round(Math.exp(from + ((to - from) * (time - start)) / (end - start) + wander)) })
  }
  return points
})()

/** Dollars for one unit, on every day: a weekend keeps Friday's rate. */
const everyDay = (code: string): ((date: string) => number) => {
  const rates = byDate(rateBetween(code, 'USD'))
  return (date) => { for (let time = Date.parse(date); ; time -= DAY) { const rate = rates.get(isoDay(time)); if (rate !== undefined) return rate } }
}
const EUR = everyDay('EUR'), GBP = everyDay('GBP')

/** What does not depend on the reader's money. */
const ISSUED = 20.05e6, HALVED = ['2016-07', '2020-05', '2024-04']
/** Coins made in a year at each month's pace, as a share of those already issued: the pace halves every four years. */
const NEW_COINS = (() => {
  const months = monthlySeries('2013-01', { seed: 1, noise: 0, through: [['2013-01', 1], [LAST_MONTH, 1]] }).map((point) => point.date)
  const pace = (month: string) => (25 / 2 ** HALVED.filter((halved) => halved <= month).length) * 144 * 365.25
  let issued = ISSUED
  return [...months].reverse().map((date) => { const share = (pace(date) / issued) * 100; issued -= pace(date) / 12; return { date, value: round(share) } }).reverse()
})()
/** Coins held by funds and listed companies, as a share of those issued. */
const HELD = weeklySeries('2017-01-06', { seed: 2203, noise: 0.05, absolute: true, memory: 0.9, decimals: 1, through: [['2017-01-06', 0.9], ['2019-06-07', 1.5], ['2020-09-04', 2.6], ['2021-06-04', 5.8], ['2022-12-02', 5.1], ['2023-12-01', 5.9], ['2024-12-13', 10.2], ['2025-10-03', 13.2], ['2026-06-05', 13.3], [LAST_DAY, 13.1]] })
/** The price of all coins together over what their holders paid, taken from the day each last moved. */
const OVER_COST = (() => {
  let paid = DAILY[0].value
  return DAILY.flatMap(({ date, value }, index) => { paid += (value - paid) * 0.0045; return index >= 180 && (DAILY.length - 1 - index) % 7 === 0 ? [{ date, value: round(value / paid) }] : [] })
})()
const MARKET_SHARE = weeklySeries('2013-05-03', { seed: 2207, noise: 1.1, absolute: true, memory: 0.92, decimals: 1, through: [['2013-05-03', 94], ['2015-01-02', 81], ['2017-02-24', 86], ['2017-06-16', 40], ['2017-12-08', 62], ['2018-01-12', 34], ['2019-09-06', 70], ['2021-05-14', 41], ['2022-09-09', 39], ['2024-11-15', 58], ['2025-06-27', 64], ['2025-10-03', 58], [LAST_DAY, 59.4]] })

const HAPPENED = [
  ['2014-02-24', 'Largest exchange closes'], ['2016-07-09', 'New coins halved'], ['2017-12-17', 'First US futures'], ['2020-03-12', 'Lockdowns'], ['2020-05-11', 'New coins halved'], ['2022-11-11', 'Large exchange fails'], ['2024-01-11', 'First US funds that hold coins'],
  ['2024-04-20', 'New coins halved'], ['2025-04-03', 'US tariffs'],
] as const

const KEYS = ['1M', '3M', '1Y', '5Y', '10Y', 'All'] as const
/** The first chapter: the price in one currency, and the readings the coin is studied by. */
function studyIn(points: readonly SeriesPoint[], currency: string): StudyView {
  const { points: below, falls } = fallsOf(points), daily: InstrumentSeries[] = [{ key: 'price', label: 'Close', points }], ranges = rangesFor(daily, KEYS, PRICE_CHANGE)
  const keep = [...datesOf(falls), ...ranges.map((range) => range.from), ...HAPPENED.map(([date]) => date)], fallen = fewerDays(below, keep), swing = usualMoves(points, '1Y')
  return {
    series: [{ ...daily[0], points: fewerDays(points, keep) }], unit: { kind: 'money', currency }, ranges, usualLabel: 'Usual range, since 2013',
    marks: HAPPENED.map(([date, label]) => ({ key: date, date, label })), next: { label: 'Fed decision', date: nextDecision('USD', LAST_DAY) },
    measures: [
      { key: 'fall', label: 'Below high', name: 'Below the last high', unit: PERCENT, points: fallen, ...standing(fallen) },
      { key: 'swing', label: 'Daily move', name: 'Usual daily move over 1 year', unit: { kind: 'percent', decimals: 2 }, points: swing, ...standing(swing) },
      { key: 'cost', label: 'Price to cost', name: 'Price over the average price paid by holders', unit: { kind: 'index', decimals: 2 }, points: OVER_COST, ...standing(OVER_COST) },
      { key: 'held', label: 'Fund holdings', name: 'Held by funds and companies, share of coins issued', href: pageHref('crypto', 'bitcoin', 'funds-companies'), unit: PERCENT, points: HELD, ...standing(HELD) },
      { key: 'issued', label: 'New coins', name: 'New coins a year, share of coins issued', unit: { kind: 'percent', decimals: 2 }, draw: 'steps', points: NEW_COINS, ...standing(NEW_COINS) },
      { key: 'share', label: 'Market share', name: 'Share of the value of all coins', unit: PERCENT, points: MARKET_SHARE, ...standing(MARKET_SHARE) },
    ],
  }
}

function inCurrency(points: readonly SeriesPoint[], currency: string): CoinInCurrency {
  const ends = new Map(points.map((point) => [Number(point.date.slice(0, 4)), point.value]))
  const entry: EntryExitData = {
    from: 2013, to: 2026, lastDate: LAST_DAY,
    cells: Array.from({ length: 14 }, (_, index) => 2013 + index).flatMap((bought) => Array.from({ length: 2026 - bought + 1 }, (_, index) => {
      const sold = bought + index, times = ends.get(sold)! / ends.get(bought - 1)!
      return { bought, sold, value: round((times ** (1 / (index + 1)) - 1) * 100, 1), total: round((times - 1) * 100, 1) }
    })),
  }
  return {
    study: studyIn(points, currency),
    lastYear: trendOver(points, '1Y', PRICE_CHANGE).mini,
    entry,
  }
}
const inDollars = inCurrency(DAILY, 'USD')
const convert = (points: readonly SeriesPoint[], currency: string) => points.map(({ date, value }) => ({ date, value: round(value / (currency === 'EUR' ? EUR : GBP)(date)) }))
const converted = { EUR: inCurrency(convert(DAILY, 'EUR'), 'EUR'), GBP: inCurrency(convert(DAILY, 'GBP'), 'GBP') }
export const COIN_CURRENCIES = ['USD', 'EUR', 'GBP'] as const

const quoted = (reader: string) => readerQuote({ counts: 'price', points: DAILY, own: 'USD', reader, convert, period: '1D', style: PRICE_CHANGE, dateLabel: 'Close, 00:00 UTC,' })
export const BITCOIN_IDENTITY: InstrumentIdentity = {
  kind: 'crypto', name: 'Bitcoin', code: 'BTC', line: 'Crypto asset', lineEnd: '21 million at most',
  ...quoted('USD'),
  views: [{ for: { currency: 'EUR' }, ...quoted('EUR') }, { for: { currency: 'GBP' }, ...quoted('GBP') }],
}

/* ---------- A slice in a world fund ---------- */

const MONTH_END = new Map(DAILY.map((point) => [point.date.slice(0, 7), point.value]))
const FUND = byDate(WORLD_SHARES)

function recordOf(levels: readonly number[]): HoldingRecord {
  let high = levels[0], since = 0, worst = 0, wait = 0
  levels.forEach((level, month) => {
    if (level >= high) { high = level; since = month } else { worst = Math.min(worst, (level / high - 1) * 100); wait = Math.max(wait, month - since) }
  })
  return { yearly: round((last(levels) / levels[0]) ** (12 / (levels.length - 1)) * 100 - 100, 1), worst: round(worst, 1), wait }
}
function sliceOf(start: number, slice: number, rebalanced: boolean): SliceRecord {
  let coin = slice / 100, fund = 1 - coin
  const levels = [1], parts: number[] = [], moves: number[] = []
  for (let month = `${start}-01`; month <= '2026-12'; month = monthsAfter(month, 1)) {
    const before = coin + fund, held = coin
    coin *= MONTH_END.get(month)! / MONTH_END.get(monthsAfter(month, -1))!
    fund *= FUND.get(month)! / FUND.get(monthsAfter(month, -1))!
    parts.push((coin - held) / before)
    moves.push((coin + fund) / before - 1)
    levels.push(coin + fund)
    if (rebalanced) { const all = coin + fund; coin = (all * slice) / 100; fund = all - coin }
  }
  const middle = average(moves), part = average(parts)
  const swings = moves.reduce((sum, move, index) => sum + (move - middle) * (parts[index] - part), 0) / moves.reduce((sum, move) => sum + (move - middle) ** 2, 0)
  return { ...recordOf(levels), swings: round(swings * 100, 0) }
}
const SLICES = [0, 1, 2, 5, 10], STARTS = [2014, 2016, 2018, 2020, 2022]

/* ---------- Beside other assets ---------- */

const WEEKS = weeklySeries('2016-01-01', { seed: 1, noise: 0, through: [['2016-01-01', 1], [LAST_DAY, 1]] }).map((point) => point.date)
const CLOSE = byDate(DAILY)
const coinWeeks = WEEKS.slice(1).map((date, index) => Math.log(CLOSE.get(date)! / CLOSE.get(WEEKS[index])!))
const usual = Math.sqrt(average(coinWeeks.map((move) => move ** 2)))
const LINKED: readonly (readonly [string, string, number, readonly (readonly [string, number])[]])[] = [
  ['tech', 'Tech shares', 81, [['2016-01-01', 0.02], ['2019-06-01', 0.1], ['2020-04-01', 0.45], ['2022-06-01', 0.66], ['2023-10-01', 0.24], ['2025-04-01', 0.56], [LAST_DAY, 0.46]]],
  ['gold', 'Gold', 82, [['2016-01-01', 0.02], ['2020-06-01', 0.26], ['2022-06-01', 0.1], ['2024-06-01', 0.2], [LAST_DAY, 0.04]]],
  ['dollar', 'US dollar', 83, [['2016-01-01', 0], ['2020-06-01', -0.22], ['2022-10-01', -0.44], ['2024-06-01', -0.16], [LAST_DAY, -0.26]]],
]
function linkOf(years: number): InstrumentSeries[] {
  return LINKED.map(([key, label, seed, through]) => {
    const aim = weeklySeries('2016-01-01', { seed, noise: 0, decimals: 4, through })
    const random = seeded(seed * 100)
    const other = coinWeeks.map((move, index) => aim[index + 1].value * (move / usual) + Math.sqrt(1 - aim[index + 1].value ** 2) * bell(random))
    const span = years * 52
    return {
      key, label,
      points: coinWeeks.slice(span - 1).map((_, index) => {
        const a = coinWeeks.slice(index, index + span), b = other.slice(index, index + span)
        const ma = average(a), mb = average(b)
        const top = a.reduce((sum, value, at) => sum + (value - ma) * (b[at] - mb), 0)
        return { date: WEEKS[index + span], value: round(top / Math.sqrt(a.reduce((sum, value) => sum + (value - ma) ** 2, 0) * b.reduce((sum, value) => sum + (value - mb) ** 2, 0))) }
      }).filter((point) => point.date >= '2018-01-01'),
    }
  })
}

const upTo = (date: string) => DAILY.filter((point) => point.date <= date)
const SWINGS: Choices<readonly DotRow[]> = Object.fromEntries(([['1M', [1, 0.6, 0.5], [0.8, 0.5, 0.6]], ['1Y', [0.9, 0.7, 0.5], [1, 0.6, 0.5]], ['3Y', [0.9, 0.6, 0.5], [1.1, 0.6, 0.7]]] as const).map(([period, now, then]) => {
  const own = [usualMove(DAILY, period), usualMove(upTo('2021-12-18'), period)]
  const row = (key: string, label: string, values: readonly number[], href?: string): DotRow => ({ key, label, href, marks: [{ key: 'then', label: 'Five years ago', value: values[1], look: 'dot' }, { key: 'now', label: 'Now', value: values[0], look: 'measureDot' }], end: `${formatInstrumentValue(values[0], { kind: 'percent' })}` })
  return [period, [row('coin', 'Bitcoin', own), row('tech', 'Tech shares', [now[0], then[0]]), row('gold', 'Gold', [now[1], then[1]], pageHref('commodity', 'gold')), row('world', 'World shares', [now[2], then[2]], pageHref('fund', 'qawld'))]]
}))

export const BITCOIN_OVERVIEW: CoinOverview = {
  currencies: { USD: inDollars, ...converted },
  slice: {
    slices: SLICES.filter((slice) => slice > 0), starts: STARTS,
    alone: Object.fromEntries(STARTS.map((start) => { const { yearly, worst, wait } = sliceOf(start, 0, true); return [String(start), { yearly, worst, wait }] })),
    withSlice: Object.fromEntries(STARTS.flatMap((start) => SLICES.flatMap((slice) => [[`${start}:${slice}:rebalanced`, sliceOf(start, slice, true)], [`${start}:${slice}:left`, sliceOf(start, slice, false)]]))),
  },
  links: { 1: linkOf(1), 2: linkOf(2) },
  swings: SWINGS,
}

/* ---------- Funds and companies ---------- */

const FROM = '2024-01-12'
/** The day bitcoin's own year starts: every year on the page starts on it, also for what has a value a week. */
const YEAR_AGO = '2025-12-18'
const ROUTE_WEEKS = WEEKS.filter((date) => date >= FROM)
const weekly = (date: string) => CLOSE.get(date)!
const years = (date: string) => (Date.parse(date) - Date.parse(FROM)) / (365.25 * DAY)
type Line = { key: string; label: string; price: readonly number[]; reinvested: readonly number[] }
const plain = (key: string, label: string, price: readonly number[]): Line => ({ key, label, price, reinvested: price })

/** The week's close before a day, and how far into the week the day is. */
const weekBefore = (date: string) => { const at = ROUTE_WEEKS.filter((week) => week < date).length - 1; return { at, part: (Date.parse(date) - Date.parse(ROUTE_WEEKS[at])) / (7 * DAY) } }
const spotOn = (date: string) => (weekly(date) / weekly(FROM)) * 0.9975 ** years(date)
const futuresOn = (date: string) => (weekly(date) / weekly(FROM)) * 0.932 ** years(date)
/** Sells part of each week's rise for income, and pays it out every month. */
const incomeStep = (from: string, to: string, part = 1) => { const move = weekly(to) / weekly(from) - 1; return 1 + (move > 0 ? Math.min(move * 0.86, 0.045) : move * 0.9) + 0.004 * part }
const fundLines: Line[] = [
  plain('spot', 'Spot fund', ROUTE_WEEKS.map(spotOn)),
  plain('futures', 'Futures fund', ROUTE_WEEKS.map(futuresOn)),
  (() => {
    let level = 1
    const reinvested = ROUTE_WEEKS.map((date, index) => {
      if (index > 0) level *= incomeStep(ROUTE_WEEKS[index - 1], date)
      return level
    })
    return { key: 'income', label: 'Option income fund', reinvested, price: reinvested.map((value, index) => value * 0.98 ** ((index * 12) / 52)) }
  })(),
]

type Quarter = { date: string; coins: number; shares: number; debt: number }
const QUARTER_ENDS = ['2023-12-31', '2024-03-31', '2024-06-30', '2024-09-30', '2024-12-31', '2025-03-31', '2025-06-30', '2025-09-30', '2025-12-31', '2026-03-31', '2026-06-30', '2026-09-30']
const quarterName = (date: string) => `Q${Number(date.slice(5, 7)) / 3} '${date.slice(2, 4)}`
const HOLDERS: readonly { key: string; name: string; business: string; coins: readonly number[]; shares: readonly number[]; debt: readonly number[]; full: number; seed: number; premium: readonly (readonly [string, number])[] }[] = [
  { key: 'QAHC', name: 'Qa Coin Holdings', business: 'Small software business', full: 1.13, seed: 91, coins: [189, 214, 226, 252, 447, 528, 597, 640, 672, 688, 702, 709], shares: [168, 177, 186, 203, 246, 266, 280, 288, 301, 316, 331, 343], debt: [2.2, 3.6, 3.9, 4.3, 7.3, 8.2, 8.2, 8.2, 8.4, 8.6, 8.8, 8.8], premium: [[FROM, 1.7], ['2024-03-22', 1.95], ['2024-08-09', 1.65], ['2024-11-22', 2.1], ['2025-04-11', 1.6], ['2025-10-10', 1.4], ['2026-02-27', 1.02], ['2026-06-12', 1.15], [LAST_DAY, 0.97]] },
  { key: 'QAHY', name: 'Qa Harbour Treasury', business: 'Hotels', full: 1.21, seed: 92, coins: [1, 1.4, 2.1, 3.5, 7.8, 12.4, 17.6, 24.1, 27.5, 29.8, 31, 31.6], shares: [92, 96, 104, 121, 168, 214, 262, 322, 371, 411, 446, 470], debt: [0.02, 0.02, 0.03, 0.05, 0.11, 0.18, 0.24, 0.35, 0.38, 0.4, 0.42, 0.42], premium: [[FROM, 2.1], ['2024-06-14', 3.4], ['2024-12-20', 4.1], ['2025-06-20', 3.2], ['2025-11-14', 1.7], ['2026-05-15', 1.25], [LAST_DAY, 0.88]] },
  { key: 'QAMG', name: 'Qa Mining', business: 'Mines, and supplies power', full: 1.08, seed: 93, coins: [15.1, 17.4, 18.5, 26.7, 44.9, 47.5, 49.9, 52.8, 53.2, 52.1, 50.6, 49.4], shares: [222, 268, 286, 302, 341, 352, 368, 377, 384, 389, 393, 397], debt: [0.33, 0.33, 0.35, 0.65, 2.45, 2.5, 2.6, 3.3, 3.3, 3.3, 3.2, 3.2], premium: [[FROM, 6.1], ['2024-04-19', 4.6], ['2024-08-16', 3.6], ['2024-12-06', 2.3], ['2025-04-11', 1.65], ['2025-10-17', 1.9], ['2026-03-13', 1.55], [LAST_DAY, 1.62]] },
]
const books = HOLDERS.map((holder) => QUARTER_ENDS.map((date, index): Quarter => ({ date, coins: holder.coins[index] * 1000, shares: holder.shares[index] * 1e6, debt: holder.debt[index] * 1e9 })))
/** Coins, shares and debt on a week, on the way from one quarter's figures to the next. */
function heldOn(book: readonly Quarter[], date: string): Quarter {
  const next = book.findIndex((quarter) => quarter.date >= date)
  if (next <= 0) return next === 0 ? book[0] : last(book)
  const a = book[next - 1], b = book[next]
  const share = (Date.parse(date) - Date.parse(a.date)) / (Date.parse(b.date) - Date.parse(a.date))
  const between = (from: number, to: number) => from + (to - from) * share
  return { date, coins: between(a.coins, b.coins), shares: between(a.shares, b.shares), debt: between(a.debt, b.debt) }
}
const holders = HOLDERS.map((holder, index) => {
  const premium = weeklySeries(FROM, { seed: holder.seed, noise: 0.04, decimals: 3, memory: 0.8, through: holder.premium })
  const closeOn = (date: string, value: number) => {
    const held = heldOn(books[index], date), worth = held.coins * weekly(date)
    const cap = value * worth - held.debt
    return { date, share: cap / held.shares, with: round(value), without: round(cap / worth) }
  }
  return { ...holder, weeks: premium.map(({ date, value }) => closeOn(date, value)), book: books[index] }
})
const exchange = (() => {
  const random = seeded(94)
  let level = 1
  return ROUTE_WEEKS.map((date, index) => { if (index > 0) level *= Math.exp(1.05 * Math.log(weekly(date) / weekly(ROUTE_WEEKS[index - 1])) + bell(random) * 0.045 + 0.002); return level })
})()
const companyLines: Line[] = [
  plain('holder', 'Qa Coin Holdings', holders[0].weeks.map((week) => week.share)),
  plain('miner', 'Qa Mining', holders[2].weeks.map((week) => week.share)),
  plain('exchange', 'Qa Coin Exchange', exchange),
]
const ROUTE_STARTS = [{ key: '2024', date: FROM }, { key: '2025', date: '2025-01-03' }, { key: '2026', date: '2026-01-02' }]
function routesFrom(start: string, dividends: boolean): RouteSet {
  const at = ROUTE_WEEKS.indexOf(start)
  const rebased = ({ key, label, price, reinvested }: Line): InstrumentSeries => {
    const values = dividends ? reinvested : price
    return { key, label, points: ROUTE_WEEKS.slice(at).map((date, index) => ({ date, value: round((values[at + index] / values[at]) * 100, 1) })) }
  }
  const coin = rebased(plain('coin', 'Bitcoin', ROUTE_WEEKS.map(weekly)))
  const funds = [coin, ...fundLines.map(rebased)], companies = [coin, ...companyLines.map(rebased)]
  const values = [...funds, ...companies].flatMap((line) => line.points.map((point) => point.value))
  return { funds, companies, domain: [Math.min(...values), Math.max(...values)] }
}

const PER = 100_000
function behind(book: readonly Quarter[], full: number): HoldingCompany['behind'][string] {
  const per = book.map((quarter) => (quarter.coins / (quarter.shares * full)) * PER)
  return {
    quarters: book.map((quarter, index) => ({ key: quarter.date, label: quarterName(quarter.date), values: [round(per[index], 1)], quiet: index < book.length - 1 })),
    changes: book.slice(1).map((quarter, index) => {
      const added = ((quarter.coins - book[index].coins) / (book[index].shares * full)) * PER
      return { key: quarter.date, label: quarterName(quarter.date), values: [round(added, 1), round(per[index + 1] - per[index] - added, 1)] }
    }),
    now: round(last(per), 1), yearAgo: round(per[per.length - 5], 1),
  }
}

const yearOf = (line: Line, then: number) => (last(line.reinvested) / then - 1) * 100
const incomeThen = (() => { const { at, part } = weekBefore(YEAR_AGO); return fundLines[2].reinvested[at] * incomeStep(ROUTE_WEEKS[at], YEAR_AGO, part) })()
const coinYear = (weekly(LAST_DAY) / weekly(YEAR_AGO) - 1) * 100
const FUNDS: readonly (readonly [string, string, number, number, readonly [number, number], readonly [number, number]])[] = [
  ['QABT', 'Qa Bitcoin Trust', 25, yearOf(fundLines[0], spotOn(YEAR_AGO)) - coinYear, [-0.05, 0.08], [-0.14, 0.21]],
  ['QACK', 'Qa Coin Fund', 150, -1.1, [-0.11, 0.06], [-0.32, 0.24]],
  ['QABFU', 'Qa Bitcoin Futures ETF', 95, yearOf(fundLines[1], futuresOn(YEAR_AGO)) - coinYear, [-0.06, 0.1], [-0.2, 0.26]],
  ['QABI', 'Qa Bitcoin Income ETF', 99, yearOf(fundLines[2], incomeThen) - coinYear, [-0.12, 0.19], [-0.35, 0.48]],
]
const fundHref = (key: string) => pageHref('fund', key.toLowerCase())

const MINERS = [['QAMG', 'Qa Mining', 31, 57], ['QARG', 'Qa Ridge Mining', 36, 64], ['QANH', 'Qa North Hash', 42, 78]] as const
const costs = (kind: 'cash' | 'all'): InstrumentSeries[] => [
  { key: 'coin', label: 'Bitcoin', points: ROUTE_WEEKS.map((date) => ({ date, value: weekly(date) })) },
  ...MINERS.map(([key, name, cash, all], row): InstrumentSeries => ({
    key, label: name, draw: 'dots',
    points: QUARTER_ENDS.slice(1).map((date, index) => ({ date, value: Math.round(((kind === 'cash' ? cash : all) + index * (kind === 'cash' ? 1.15 : 1.9) + (index > 0 ? 7 : 0) + bell(seeded(9500 + row * 40 + index)) * 1.6) * 10) * 100 })),
  })),
]

export const BITCOIN_FUNDS: CoinFunds = {
  starts: ROUTE_STARTS,
  routes: Object.fromEntries(ROUTE_STARTS.flatMap(({ key, date }) => [[`${key}:with`, routesFrom(date, true)], [`${key}:without`, routesFrom(date, false)]])),
  companies: holders.map((holder) => ({
    key: holder.key, name: holder.name, href: stockHref(holder.key), business: holder.business,
    paid: { with: holder.weeks.map((week) => ({ date: week.date, value: week.with })), without: holder.weeks.map((week) => ({ date: week.date, value: week.without })) },
    behind: { basic: behind(holder.book, 1), full: behind(holder.book, holder.full) },
  })),
  gaps: FUNDS.map(([key, name, fee, gap]): RankedRow => ({ key, name, href: fundHref(key), value: round(gap), basis: `$${fee} a year for $10,000` })).sort((a, b) => b.value! - a.value!),
  premiums: Object.fromEntries((['1M', '1Y'] as const).map((period, at) => [period, FUNDS.map(([key, name, , , month, year]): DotRow => {
    const [low, high] = at === 0 ? month : year
    return { key, label: name, href: fundHref(key), span: { low, high, label: 'Usual range' }, marks: [{ key: 'last', label: 'Last close', value: round(low + (high - low) * quantile([0.3, 0.7], seeded(key.charCodeAt(3))())), look: 'measureDot' }] }
  })])),
  costs: { cash: costs('cash'), all: costs('all') },
}

/** Other coins by what they are for, with how closely each moved with bitcoin and its own last 12 months in dollars. */
const COINS: readonly (readonly [code: string, name: string, group: string, basis: string, tie: number, year: number])[] = [
  ['ETH', 'Ether', 'Apps', 'runs the most apps', 0.86, -41.6], ['SOL', 'Solana', 'Apps', 'runs fast, cheap apps', 0.77, -48.3], ['ADA', 'Cardano', 'Apps', 'runs apps', 0.71, -57.1], ['AVAX', 'Avalanche', 'Apps', 'runs apps for firms', 0.69, -54.4],
  ['LTC', 'Litecoin', 'Payments', 'copied from bitcoin in 2011', 0.79, -33.8], ['BCH', 'Bitcoin Cash', 'Payments', 'split from bitcoin in 2017', 0.74, -21.7], ['XRP', 'XRP', 'Payments', 'moves money between banks', 0.61, -29.5], ['XLM', 'Stellar', 'Payments', 'sends money abroad', 0.57, -36.2],
  ['UNI', 'Uniswap', 'Trading and lending', 'swaps coins without a broker', 0.64, -46.9], ['AAVE', 'Aave', 'Trading and lending', 'lends coins', 0.6, -24.8],
  ['LINK', 'Chainlink', 'Data and storage', 'brings prices to apps', 0.67, -38.4], ['FIL', 'Filecoin', 'Data and storage', 'pays for file storage', 0.53, -62.3],
  ['DOGE', 'Dogecoin', 'Memes', 'began as a joke', 0.63, -52.6], ['SHIB', 'Shiba Inu', 'Memes', 'copied from Dogecoin', 0.5, -58.7],
]
/** The other coins in the reader's money, as bitcoin itself. */
const connectionsIn = (currency: string): Connection[] => {
  const own = currency === 'USD' ? DAILY : convert(DAILY, currency), yearOfCoin = (points: readonly SeriesPoint[]) => 1 + changeOver(points, '1Y', PRICE_CHANGE)!.value / 100, rate = yearOfCoin(own) / yearOfCoin(DAILY)
  return COINS.map(([code, name, group, basis, tie, year], index) => ({
    key: code.toLowerCase(), kind: 'crypto', name, short: code, group, href: pageHref('crypto', name.toLowerCase().replace(' ', '-')), basis, tie,
    ...beside(own, tie, currency === 'USD' ? year : round(((1 + year / 100) * rate - 1) * 100, 1), 2301 + index, currency === 'USD' ? PRICE_CHANGE : { ...PRICE_CHANGE, basis: `price, in ${MONEY_NAMES[currency]}` }),
  }))
}
/** By the reader's currency. */
export const BITCOIN_CONNECTIONS: Choices<readonly Connection[]> = Object.fromEntries(COIN_CURRENCIES.map((currency) => [currency, connectionsIn(currency)]))

export const BITCOIN_CHOICES: TabChoices = { overview: [dollarChoice(COIN_CURRENCIES)] }
