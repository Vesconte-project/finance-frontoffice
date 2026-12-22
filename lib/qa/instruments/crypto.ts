import type { DeepFall, DotRow } from '../../instruments/charts-rows'
import type { EntryExitData } from '../../instruments/charts-time'
import type { CoinFunds, CoinInCurrency, CoinOverview, HoldingCompany, HoldingRecord, RouteSet, SliceRecord } from '../../instruments/crypto'
import type { Choices } from '../../instruments/economy'
import { formatInstrumentDate, formatInstrumentValue } from '../../instruments/format'
import type { Connection, InstrumentFact, InstrumentIdentity, InstrumentSeries, RankedRow, SeriesPoint } from '../../instruments/view'
import { boardHref } from './board'
import { changeFact, changeOver, PRICE_CHANGE, RATE_CHANGE, rangesFor, trendOver, usualMove } from './derive'
import { average, bell, byDate, LAST_DAY, monthsAfter, quantile, round, seeded, TEN_YEAR, WORLD_SHARES } from './economy'
import { dailySeries, weeklySeries } from './seed'

/** Example data for bitcoin. Every number is invented; what follows from another number is worked out from it. */

const DAY = 86_400_000
const isoDay = (time: number) => new Date(time).toISOString().slice(0, 10)
const last = <T,>(items: readonly T[]) => items[items.length - 1]
const monthsBetween = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / (30.4375 * DAY))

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

const EUR = dailyRate(71, [['2012-12-31', 1.32], ['2014-05-01', 1.38], ['2015-03-15', 1.06], ['2018-02-01', 1.24], ['2020-03-20', 1.07], ['2021-01-05', 1.23], ['2022-09-28', 0.96], ['2024-09-01', 1.11], ['2025-01-10', 1.03], ['2025-09-16', 1.18], [LAST_DAY, 1.14]])
const GBP = dailyRate(72, [['2012-12-31', 1.62], ['2014-07-01', 1.71], ['2016-06-23', 1.48], ['2016-10-10', 1.22], ['2018-04-15', 1.43], ['2020-03-20', 1.16], ['2021-06-01', 1.42], ['2022-09-26', 1.08], ['2025-07-01', 1.37], [LAST_DAY, 1.31]])
/** Dollars for one unit, on every day: a weekend keeps Friday's rate. */
function dailyRate(seed: number, through: readonly (readonly [string, number])[]): (date: string) => number {
  const rates = byDate(dailySeries('2012-12-31', { seed, noise: 0.008, decimals: 4, through }))
  return (date) => { for (let time = Date.parse(date); ; time -= DAY) { const rate = rates.get(isoDay(time)); if (rate !== undefined) return rate } }
}

/** The five deepest falls below a last high, and how long each took. */
function fallsOf(points: readonly SeriesPoint[]): { below: SeriesPoint[]; falls: DeepFall[] } {
  const falls: DeepFall[] = []
  let high = points[0], low = points[0]
  const close = (end: SeriesPoint | null) => {
    if (low === high) return
    falls.push({ key: high.date, label: low.date.slice(0, 4), depth: round((low.value / high.value - 1) * 100, 1), from: high.date, low: low.date, recovered: end?.date ?? null, monthsDown: monthsBetween(high.date, low.date), monthsBack: end ? monthsBetween(low.date, end.date) : null })
  }
  const below = points.map((point) => {
    if (point.value >= high.value) { close(point); high = point; low = point } else if (point.value < low.value) low = point
    return { date: point.date, value: round((point.value / high.value - 1) * 100, 1) }
  })
  close(null)
  return { below, falls: falls.sort((a, b) => a.depth - b.depth).slice(0, 5) }
}

const money = (currency: string) => ({ kind: 'money', currency }) as const
/** Every fourth day of the older years is enough to draw; peaks and lows are always kept. */
function drawn(points: readonly SeriesPoint[], keep: ReadonlySet<string>): SeriesPoint[] {
  return points.filter((point, index) => point.date >= '2025-06-01' || index % 4 === 0 || keep.has(point.date))
}

function inCurrency(points: readonly SeriesPoint[]): CoinInCurrency & { change: InstrumentIdentity['change'] } {
  const { below, falls } = fallsOf(points)
  const keep = new Set([...falls.flatMap((fall) => [fall.from, fall.low, fall.recovered ?? fall.low]), ...rangesFor([{ key: 'price', label: 'Close', points }], ['1Y', '3Y', '5Y', '10Y', 'All'], PRICE_CHANGE).map((range) => range.from)])
  const ends = new Map(points.map((point) => [Number(point.date.slice(0, 4)), point.value]))
  const entry: EntryExitData = {
    from: 2013, to: 2026, lastDate: LAST_DAY,
    cells: Array.from({ length: 14 }, (_, index) => 2013 + index).flatMap((bought) => Array.from({ length: 2026 - bought + 1 }, (_, index) => {
      const sold = bought + index, times = ends.get(sold)! / ends.get(bought - 1)!
      return { bought, sold, value: round((times ** (1 / (index + 1)) - 1) * 100, 1), total: round((times - 1) * 100, 1) }
    })),
  }
  return {
    price: { price: drawn(points, keep), below: drawn(below, keep), falls, ranges: rangesFor([{ key: 'price', label: 'Close', points }], ['1Y', '3Y', '5Y', '10Y', 'All'], PRICE_CHANGE) },
    entry,
    change: changeOver(points, '1D', PRICE_CHANGE),
    facts: [
      { key: 'fall', label: 'From its peak', value: { number: last(below).value, unit: { kind: 'percent' }, signed: 'price' }, note: formatInstrumentDate(falls.find((fall) => fall.recovered === null)?.from ?? last(points).date) },
      changeFact(points, '1Y', PRICE_CHANGE),
      { key: 'swing', label: 'Usual daily move', value: { number: usualMove(points, '1Y'), unit: { kind: 'percent' } }, note: 'tech shares 0.9%' },
      { key: 'issued', label: 'Issued', value: { number: round((20.05 / 21) * 100, 1), unit: { kind: 'percent' } }, note: 'of 21 million' },
      { key: 'held', label: 'In funds and companies', value: { number: round((2.63 / 20.05) * 100, 1), unit: { kind: 'percent' } }, note: 'of those issued' },
      { key: 'flow', label: 'Funds, 30 days', value: { number: -18_400, unit: { kind: 'count' }, signed: 'neutral' }, note: 'coins' },
    ] satisfies InstrumentFact[],
  }
}
const inDollars = inCurrency(DAILY)
const converted = { EUR: inCurrency(DAILY.map((point) => ({ date: point.date, value: round(point.value / EUR(point.date)) }))), GBP: inCurrency(DAILY.map((point) => ({ date: point.date, value: round(point.value / GBP(point.date)) }))) }
export const COIN_CURRENCIES = ['USD', 'EUR', 'GBP'] as const

const quoted = (code: string, view: typeof inDollars): Pick<InstrumentIdentity, 'value' | 'change'> => ({
  value: { value: last(view.price.price).value, unit: money(code), dateLabel: 'Close, 00:00 UTC,', date: LAST_DAY }, change: view.change,
})
export const BITCOIN_IDENTITY: InstrumentIdentity = {
  kind: 'crypto', name: 'Bitcoin', code: 'BTC', line: 'Crypto asset', lineEnd: '21 million at most',
  ...quoted('USD', inDollars),
  views: [{ for: { currency: 'EUR' }, ...quoted('EUR', converted.EUR) }, { for: { currency: 'GBP' }, ...quoted('GBP', converted.GBP) }],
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
  return [period, [row('coin', 'Bitcoin', own), row('tech', 'Tech shares', [now[0], then[0]]), row('gold', 'Gold', [now[1], then[1]], boardHref('commodity', 'gold')), row('world', 'World shares', [now[2], then[2]], boardHref('fund', 'qawld'))]]
}))

export const BITCOIN_OVERVIEW: CoinOverview = {
  currencies: Object.fromEntries([['USD', inDollars], ...Object.entries(converted)].map(([code, view]) => { const { price, entry, facts } = view as typeof inDollars; return [code as string, { price, entry, facts }] })),
  slice: {
    slices: SLICES, starts: STARTS,
    alone: Object.fromEntries(STARTS.map((start) => { const { yearly, worst, wait } = sliceOf(start, 0, true); return [String(start), { yearly, worst, wait }] })),
    withSlice: Object.fromEntries(STARTS.flatMap((start) => SLICES.flatMap((slice) => [[`${start}:${slice}:rebalanced`, sliceOf(start, slice, true)], [`${start}:${slice}:left`, sliceOf(start, slice, false)]]))),
  },
  links: { 1: linkOf(1), 2: linkOf(2) },
  swings: SWINGS,
}

/* ---------- Funds and companies ---------- */

const FROM = '2024-01-12'
const ROUTE_WEEKS = WEEKS.filter((date) => date >= FROM)
const weekly = (date: string) => CLOSE.get(date)!
const years = (date: string) => (Date.parse(date) - Date.parse(FROM)) / (365.25 * DAY)
type Line = { key: string; label: string; price: readonly number[]; reinvested: readonly number[] }
const plain = (key: string, label: string, price: readonly number[]): Line => ({ key, label, price, reinvested: price })

const fundLines: Line[] = [
  plain('spot', 'Spot fund', ROUTE_WEEKS.map((date) => (weekly(date) / weekly(FROM)) * 0.9975 ** years(date))),
  plain('futures', 'Futures fund', ROUTE_WEEKS.map((date) => (weekly(date) / weekly(FROM)) * 0.932 ** years(date))),
  (() => {
    // Sells part of each week's rise for income, and pays it out every month.
    let level = 1
    const reinvested = ROUTE_WEEKS.map((date, index) => {
      if (index > 0) { const move = weekly(date) / weekly(ROUTE_WEEKS[index - 1]) - 1; level *= 1 + (move > 0 ? Math.min(move * 0.86, 0.045) + 0.004 : move * 0.9 + 0.004) }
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
  { key: 'QAHB', name: 'Qa Harbour Treasury', business: 'Hotels', full: 1.21, seed: 92, coins: [1, 1.4, 2.1, 3.5, 7.8, 12.4, 17.6, 24.1, 27.5, 29.8, 31, 31.6], shares: [92, 96, 104, 121, 168, 214, 262, 322, 371, 411, 446, 470], debt: [0.02, 0.02, 0.03, 0.05, 0.11, 0.18, 0.24, 0.35, 0.38, 0.4, 0.42, 0.42], premium: [[FROM, 2.1], ['2024-06-14', 3.4], ['2024-12-20', 4.1], ['2025-06-20', 3.2], ['2025-11-14', 1.7], ['2026-05-15', 1.25], [LAST_DAY, 0.88]] },
  { key: 'QAMN', name: 'Qa Mining', business: 'Mines, and sells power', full: 1.08, seed: 93, coins: [15.1, 17.4, 18.5, 26.7, 44.9, 47.5, 49.9, 52.8, 53.2, 52.1, 50.6, 49.4], shares: [222, 268, 286, 302, 341, 352, 368, 377, 384, 389, 393, 397], debt: [0.33, 0.33, 0.35, 0.65, 2.45, 2.5, 2.6, 3.3, 3.3, 3.3, 3.2, 3.2], premium: [[FROM, 6.1], ['2024-04-19', 4.6], ['2024-08-16', 3.6], ['2024-12-06', 2.3], ['2025-04-11', 1.65], ['2025-10-17', 1.9], ['2026-03-13', 1.55], [LAST_DAY, 1.62]] },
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
  const weeks = premium.map(({ date, value }) => {
    const held = heldOn(books[index], date), worth = held.coins * weekly(date)
    const cap = value * worth - held.debt
    return { date, share: cap / held.shares, with: round(value), without: round(cap / worth) }
  })
  return { ...holder, weeks, book: books[index] }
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

const YEAR_AGO = '2025-12-19'
const yearOf = (line: Line) => { const at = ROUTE_WEEKS.indexOf(YEAR_AGO); return (last(line.reinvested) / line.reinvested[at] - 1) * 100 }
const coinYear = (weekly(LAST_DAY) / weekly(YEAR_AGO) - 1) * 100
const FUNDS: readonly (readonly [string, string, number, number, readonly [number, number], readonly [number, number]])[] = [
  ['QABT', 'Qa Bitcoin Trust', 25, yearOf(fundLines[0]) - coinYear, [-0.05, 0.08], [-0.14, 0.21]],
  ['QABC', 'Qa Coin Fund', 150, -1.1, [-0.11, 0.06], [-0.32, 0.24]],
  ['QABF', 'Qa Bitcoin Futures ETF', 95, yearOf(fundLines[1]) - coinYear, [-0.06, 0.1], [-0.2, 0.26]],
  ['QABI', 'Qa Bitcoin Income ETF', 99, yearOf(fundLines[2]) - coinYear, [-0.12, 0.19], [-0.35, 0.48]],
]
const fundHref = (key: string) => boardHref('fund', key.toLowerCase())

const MINERS = [['QAMN', 'Qa Mining', 31, 57], ['QARG', 'Qa Ridge Mining', 36, 64], ['QANH', 'Qa North Hash', 42, 78]] as const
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
    key: holder.key, name: holder.name, href: `/stocks/${holder.key}`, business: holder.business,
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

const TRUST = ROUTE_WEEKS.map((date, index) => ({ date, value: round(fundLines[0].price[index] * 26.4) }))
const shareOf = (index: number) => holders[index].weeks.map((week) => ({ date: week.date, value: round(week.share) }))
export const BITCOIN_CONNECTIONS: Connection[] = [
  { key: 'trust', kind: 'fund', name: 'Qa Bitcoin Trust', href: fundHref('QABT'), basis: 'holds 612,000 coins', ...trendOver(TRUST, '1Y', PRICE_CHANGE) },
  { key: 'holder', kind: 'company', name: 'Qa Coin Holdings', href: '/stocks/QAHC', basis: 'owns 709,000 coins', ...trendOver(shareOf(0), '1Y', PRICE_CHANGE) },
  { key: 'miner', kind: 'company', name: 'Qa Mining', href: '/stocks/QAMN', basis: 'mines it, owns 49,400', ...trendOver(shareOf(2), '1Y', PRICE_CHANGE) },
  { key: 'exchange', kind: 'company', name: 'Qa Coin Exchange', href: '/stocks/QACE', basis: '61% of sales from trading', ...trendOver(ROUTE_WEEKS.map((date, index) => ({ date, value: round(exchange[index] * 148) })), '1Y', PRICE_CHANGE) },
  { key: 'usd', kind: 'currency', name: 'US dollar', href: boardHref('currency', 'us-dollar'), basis: 'quoted in it' },
  { key: 'yields', kind: 'yields', name: 'US government bonds', href: boardHref('yields', 'united-states'), basis: 'the 10-year yield', ...trendOver(TEN_YEAR, '1Y', RATE_CHANGE) },
]
