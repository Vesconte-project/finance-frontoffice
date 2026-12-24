import type { DatedFrame, StreamPart, StreamPoint, TreemapGroup } from '../charts'
import type { CompareSeries, MemberChange, MemberColumn, MemberRow, SpanGrouping } from '../charts-funds'
import type { LaneEvent } from '../charts-time'
import type { IndexMembers, IndexOverview } from '../fund'
import { formatInstrumentValue } from '../format'
import type { StudyView } from '../study'
import type { Connection, InstrumentSeries, InstrumentThrough, InstrumentUnit, SeriesPoint } from '../view'
import { pageHref, stockHref } from './open'
import { COMPANIES, earnsOf, FUND_NAMES, NOT_LISTED, REST, returnBetween, SECTORS, seedOf, STOPS, US_PRICE, type SectorKey, type Stop } from './companies'
import { SHORT_NAMES, countriesView, countryFigures } from './countries'
import { dollarYears, OWN_MARKETS } from './country'
import { beside as movesWith, changeOver, latest, PRICE_CHANGE, PRICE_ONLY, standing, trendOver } from './derive'
import { EXPECTED_INFLATION, INFLATION_12M } from './economy'
import { usWeight } from './fund'
import { actsLike, begunTogether, byCurrency, daysBefore, happened, inCurrency, inMoney, paidThrough, returnIn } from './fund-views'
import { besideMarket, MARKETS, marketIn, REGION_PRICES } from './markets'
import { dailySeries, LAST_DAY, seeded, weeklySeries, withPayouts } from './seed'
import { FUND } from './shell'
import { allot, round, sum } from './sums'
import { dollarChoice } from '../view-choices'
import type { TabChoices } from '../../view-params'

/**
 * The S&P 500 as the page may show it before the index's own level is licensed: through a
 * fund that follows it, the invented Qa 500 ETF, in changes and never as a level. Its members
 * are the US companies of the world fund, so both pages give one company one return.
 */

const PERCENT: InstrumentUnit = { kind: 'percent' }
const sectorKeys = Object.keys(SECTORS) as SectorKey[]
const COUNT = 503
const MEMBERS = COMPANIES.filter((company) => company.base === 'us').map((company) => ({ ...company, weight: usWeight(company.weight) }))
const LISTED = round(sum(MEMBERS.map((member) => member.weight)))
const OTHERS = round(100 - LISTED)
const othersIn = (sector: SectorKey) => (OTHERS * REST[sector]) / NOT_LISTED

const { payouts: PAYOUTS, reinvested: WITH_DIVIDENDS } = withPayouts(US_PRICE, 1.3)

/* ---------- Overview ---------- */

const at = (points: readonly SeriesPoint[], date: string) => points.find((point) => point.date === date)!.value
const between = (points: readonly SeriesPoint[], from: string, to: string) => (at(points, to) / at(points, from) - 1) * 100
const pairs = STOPS.flatMap((from, index) => STOPS.slice(index + 1).map((to) => ({ from, to })))
const gainOf = (code: string, weight: number, from: Stop, to: Stop) => (weight * returnBetween(code, from, to)) / 100
const resultsOf = (currency: string, rows: (from: Stop, to: Stop, price: number) => [string, number][]): SpanGrouping['results'] => {
  const reader = inCurrency(WITH_DIVIDENDS, currency)
  return Object.fromEntries(pairs.map(({ from, to }) => {
  const total = round(between(reader, from, to)), inDollars = round(between(WITH_DIVIDENDS, from, to)), price = round(between(US_PRICE, from, to)), paid = round(inDollars - price)
  const parts = rows(from, to, price)
  return [`${from}>${to}`, { total, parts: [...parts, ...(paid > 0 ? [['paid', paid] as const] : []), ...(currency === 'USD' ? [] : [['currency', round(total - inDollars)] as const])] }]
}))
}
/** The fund's periods, each between two stops. */
const SPANS = ([['1D', '2026-12-17'], ['1W', '2026-12-11'], ['1M', '2026-11-18'], ['1Y', '2025-12-18']] as const satisfies readonly (readonly [string, Stop])[]).map(([key, from]) => ({ key, label: key, from, to: LAST_DAY }))
const PAID = { paid: { name: 'Dividends' }, currency: { name: 'Currency' } }
const movesIn = (currency: string): SpanGrouping[] => [
  {
    key: 'company', label: 'Company',
    parts: { ...Object.fromEntries(MEMBERS.map((member) => [member.code, { name: member.name, href: stockHref(member.code) }])), rest: { name: `${COUNT - 5} other companies`, kind: 'rest' }, ...PAID },
    results: resultsOf(currency, (from, to, price) => {
      const shown = MEMBERS.map((member) => [member.code, round(gainOf(member.code, member.weight, from, to))] as [string, number]).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).slice(0, 5).sort((a, b) => b[1] - a[1])
      return [...shown, ['rest', round(price - sum(shown.map((part) => part[1])))]]
    }),
  },
  {
    key: 'sector', label: 'Sector',
    parts: { ...Object.fromEntries(sectorKeys.map((key) => [key, { name: SECTORS[key] }])), ...PAID },
    results: resultsOf(currency, (from, to, price) => {
      const own = MEMBERS.map((member) => ({ sector: member.sector, value: gainOf(member.code, member.weight, from, to) }))
      const left = price - sum(own.map((member) => member.value))
      const shown = sectorKeys.map((key) => [key, round(sum(own.filter((member) => member.sector === key).map((member) => member.value)) + (left * othersIn(key)) / OTHERS)] as [string, number]).sort((a, b) => b[1] - a[1])
      shown[0][1] = round(price - sum(shown.slice(1).map((part) => part[1])))
      return shown
    }),
  },
]

const MAP_PERIODS = [{ key: '1D', label: '1 day', strong: 1.5, from: '2026-12-17' }, { key: '1M', label: '1 month', strong: 8, from: '2026-11-18' }, { key: '1Y', label: '1 year', strong: 30, from: '2025-12-18' }] as const
const ZONES = [...new Set(MEMBERS.map((member) => member.zone))]
/** The members not listed, by sector and zone: each sector's, shared out as its listed ones are. */
const UNLISTED = (() => {
  const counts = allot(COUNT - MEMBERS.length, sectorKeys.map(othersIn))
  return sectorKeys.flatMap((sector, index) => {
    const shares = ZONES.map((zone) => sum(MEMBERS.filter((member) => member.sector === sector && member.zone === zone).map((member) => member.weight)))
    const each = allot(counts[index], shares)
    return ZONES.flatMap((zone, order) => (shares[order] > 0 ? [{ sector: sector as string, zone, count: each[order], weight: (othersIn(sector) * shares[order]) / sum(shares) }] : []))
  })
})()
/** From this weight on a member has its own tile. */
const NAMED_FROM = 0.3
function mapOf(grouping: 'sector' | 'zone', from: Stop, currency: string): TreemapGroup[] {
  const reader = (change: number) => round(returnIn(change, from, currency))
  const price = between(US_PRICE, from, LAST_DAY)
  const othersMove = ((price - sum(MEMBERS.map((member) => gainOf(member.code, member.weight, from, LAST_DAY)))) / OTHERS) * 100
  const keys = grouping === 'sector' ? sectorKeys : ZONES
  return keys.map((key) => {
    const own = MEMBERS.filter((member) => member[grouping] === key), unlisted = UNLISTED.filter((group) => group[grouping] === key), others = sum(unlisted.map((group) => group.weight))
    const named = own.filter((member) => member.weight >= NAMED_FROM), small = own.filter((member) => member.weight < NAMED_FROM)
    const rest = round(others + sum(small.map((member) => member.weight)))
    const restGain = (others * othersMove) / 100 + sum(small.map((member) => gainOf(member.code, member.weight, from, LAST_DAY)))
    const members = [
      ...named.map(({ code, name, weight }) => ({ key: code, code, name, weight, href: stockHref(code), change: reader(returnBetween(code, from, LAST_DAY)) })),
      ...(rest > 0 ? [{ key: `${key}-rest`, name: 'Others', weight: rest, kind: 'rest' as const, count: small.length + sum(unlisted.map((group) => group.count)), change: reader((restGain / rest) * 100) }] : []),
    ]
    const weight = round(sum(members.map((member) => member.weight)))
    return { key, name: grouping === 'sector' ? SECTORS[key as SectorKey] : key, weight, change: round(sum(members.map((member) => member.weight * member.change)) / weight), members }
  }).sort((a, b) => b.weight - a.weight)
}

const REGIONS: { key: string; label: string; href?: string; points: readonly SeriesPoint[] }[] = [
  { key: 'us', label: 'S&P 500', points: US_PRICE },
  { key: 'world', label: 'World', href: pageHref('fund', 'qawld'), points: FUND.series.find((line) => line.key === 'price')!.points },
  { key: 'europe', label: 'Europe', points: REGION_PRICES.europe },
  { key: 'japan', label: 'Japan', href: pageHref('country', 'japan'), points: REGION_PRICES.japan },
  { key: 'emerging', label: 'Emerging markets', points: REGION_PRICES.emerging },
  { key: 'small', label: 'Smaller US companies', points: dailySeries('2016-12-16', { seed: 2107, noise: 0.022, through: [['2016-12-16', 100], ['2018-08-31', 128], ['2020-03-18', 73], ['2021-11-08', 180], ['2022-09-30', 122], ['2025-12-18', 184], [LAST_DAY, 191]] }) },
]
const BESIDE_RANGES = [{ key: '1Y', months: 12, step: 3 }, { key: '5Y', months: 60, step: 14 }, { key: '10Y', months: 120, step: 28 }]
const beside = (currency: string): CompareSeries[] => REGIONS.map(({ key, label, href, points }) => ({
  key, label, href,
  byRange: Object.fromEntries(BESIDE_RANGES.map((range) => {
    const shown = inCurrency(points.filter((point) => point.date >= daysBefore(range.months)), currency)
    return [range.key, shown.filter((_, index) => index === 0 || (shown.length - 1 - index) % range.step === 0).map((point) => ({ date: point.date, value: round((point.value / shown[0].value - 1) * 100) }))]
  })),
}))

const [PRICES_EXPECTED, PRICES_BEFORE] = [EXPECTED_INFLATION, latest(INFLATION_12M).value].map((value) => formatInstrumentValue(value, { kind: 'percent' }))
const EVENTS: LaneEvent[] = ([
  ['results', '2026-12-21', 'Qa Rail', 'QAR', [['Expected a share', '$2.14'], ['Expected swing', '±4.1%']]],
  ['results', '2026-12-22', 'Qa Drinks', 'QADR', [['Expected a share', '$0.88'], ['Expected swing', '±3.2%']]],
  ['economy', '2026-12-23', 'US consumer spending', null, [['Expected', '0.3%'], ['Before', '0.2%']]],
  ['index', '2026-12-21', 'Quarterly change of members', null, [['Join', '3'], ['Leave', '3']]],
  ['dividends', '2026-12-28', 'Qa Card Network', 'QACN', [['A share', '$0.61']]],
  ['economy', '2027-01-08', 'US jobs report', null, [['Expected', '120,000'], ['Before', '98,000']]],
  ['results', '2027-01-07', 'Qa Memory Stores', null, [['Expected a share', '$1.32']]],
  ['dividends', '2027-01-05', 'Qa Pharma Nord', 'QAPN', [['A share', '$0.74']]],
  ['results', '2027-01-14', 'Qa Mutual Insurance', 'QAMI', [['Expected a share', '$3.05'], ['Expected swing', '±3.8%']]],
  ['economy', '2027-01-13', 'US inflation', null, [['Expected', PRICES_EXPECTED], ['Before', PRICES_BEFORE]]],
  ['results', '2027-01-15', 'Qa Diagnostics', 'QADX', [['Expected a share', '$1.96'], ['Expected swing', '±5.0%']]],
] as const).filter((event) => event[2] !== 'Qa Memory Stores').map(([lane, date, title, code, facts]): LaneEvent => ({
  key: `${lane}-${date}-${title}`, lane, date, title, ...(code ? { href: stockHref(code) } : title === 'US inflation' ? { href: pageHref('macro', 'us-inflation') } : {}),
  major: ['US jobs report', 'US inflation', 'Quarterly change of members'].includes(title), facts: facts.map(([label, value]) => ({ label, value })),
})).sort((a, b) => a.date.localeCompare(b.date))

const topTen = round(sum(MEMBERS.slice(0, 10).map((member) => member.weight)), 1)
/** The index's own level is not licensed: what the fund that follows it did, by name and day. */
const throughIn = (currency: string): InstrumentThrough => ({
  // The money is named once, with the fund, and holds for every change after it.
  name: `${FUND_NAMES.QA500}${inMoney(currency)}`, dateLabel: 'close', date: LAST_DAY,
  changes: (['1D', '1Y'] as const).map((key) => changeOver(inCurrency(US_PRICE, currency), key, PRICE_ONLY)!),
})
/* ---------- Members ---------- */

const YEARS = [...Array.from({ length: 36 }, (_, index) => `${1990 + index}-12-31`), LAST_DAY]
/** Shares on each date, ending at today's and passing by the levels given, adding to 100. */
function streamOf(parts: readonly StreamPart[], through: Record<string, readonly (readonly [year: number, value: number])[]>, now: Record<string, number>, seed: number): StreamPoint[] {
  const random = seeded(seed)
  return YEARS.map((date, index) => {
    if (index === YEARS.length - 1) return { date, shares: parts.map((part) => now[part.key]) }
    const year = 1990 + index
    const raw = parts.map(({ key }) => {
      const stops = [...through[key], [2026, now[key]] as const]
      const next = Math.max(1, stops.findIndex((stop) => stop[0] >= year)), [a, from] = stops[next - 1], [b, to] = stops[next]
      return (from + (to - from) * Math.min(1, Math.max(0, (year - a) / (b - a)))) * (1 + (random() - 0.5) * 0.08)
    })
    const values = raw.map((value) => round((value / sum(raw)) * 100, 1))
    values[0] = round(100 - sum(values.slice(1)), 1)
    return { date, shares: values }
  })
}
const nowSectors = Object.fromEntries(sectorKeys.map((key) => [key, round(othersIn(key) + sum(MEMBERS.filter((member) => member.sector === key).map((member) => member.weight)), 1)]))
nowSectors.tech = round(100 - sum(sectorKeys.filter((key) => key !== 'tech').map((key) => nowSectors[key])), 1)
const PLACES_EARNED = [['us', 'United States'], ['europe', 'Europe'], ['asia', 'Asia'], ['other', 'Other countries'], ['unknown', 'Not disclosed']] as const
const earned = (keys: readonly string[]) => sum(MEMBERS.map((member) => sum(keys.map((key) => (member.weight * (earnsOf(member.code, member.sector)[key as 'us'] ?? 0)) / 100)))) + sum(sectorKeys.map((sector) => sum(keys.map((key) => (othersIn(sector) * (earnsOf('', sector)[key as 'us'] ?? 0)) / 100))))
const nowEarned: Record<string, number> = { europe: round(earned(['euro', 'uk', 'switzerland', 'denmark']), 1), asia: round(earned(['japan', 'china', 'taiwan']), 1), other: round(earned(['other', 'canada']), 1), unknown: round(earned(['unknown']), 1) }
nowEarned.us = round(100 - sum(Object.values(nowEarned)), 1)
const SECTOR_PARTS: StreamPart[] = sectorKeys.map((key) => ({ key, name: SECTORS[key] }))
const EARNED_PARTS: StreamPart[] = PLACES_EARNED.map(([key, name]) => ({ key, name, estimated: key !== 'unknown', ...(key === 'unknown' ? { kind: 'unknown' as const } : {}) }))

/** The large ones of the past, and what became of them. */
const PAST: readonly (readonly [name: string, peak: number, year: number, width: number, end: number, fate: string])[] = [
  ['Qa Standard Fuels', 4.1, 1990, 9, 2009, 'bought 2009'], ['Qa General Machines', 3.9, 2000, 7, 2018, 'dropped 2018'], ['Qa Business Computers', 3.4, 1988, 9, 2013, 'split up 2013'],
  ['Qa Long Distance', 2.9, 1992, 7, 2005, 'bought 2005'], ['Qa Network Routers', 4.2, 2000, 2.6, 2019, 'dropped 2019'], ['Qa Home Computers', 3.1, 1999, 4, 2016, 'bought 2016'],
  ['Qa Tobacco', 2.6, 1992, 6, 2011, 'split up 2011'], ['Qa City Bank', 3.2, 2006, 4, 2010, 'dropped 2010'], ['Qa Car Makers', 1.9, 1990, 7, 2009, 'failed 2009'],
  ['Qa Photo Film', 1.6, 1991, 6, 2010, 'dropped 2010'], ['Qa Department Stores', 1.7, 1993, 7, 2017, 'failed 2017'], ['Qa Crude Trading', 3.6, 2008, 4, 2021, 'dropped 2021'],
  ['Qa Smartphones', 4.4, 2014, 4, 2024, 'bought 2024'], ['Qa Household Goods', 2.1, 1996, 9, 2022, 'bought 2022'],
]
const TOP: DatedFrame[] = (() => {
  const random = seeded(2301)
  const now = MEMBERS.slice(0, 16)
  const paths = [
    ...PAST.map(([name, peak, year, width, end, fate]) => ({ key: name, name, fate, href: undefined, latest: null, values: YEARS.map((date) => { const at1 = Number(date.slice(0, 4)); return at1 >= end ? null : round(peak * Math.exp(-((at1 - year) ** 2) / (2 * width * width)) * (0.95 + random() * 0.1)) }) })),
    ...now.map((member, order) => {
      const joined = 1996 + ((order * 7) % 19)
      return { key: member.code, name: member.name, fate: undefined, href: stockHref(member.code), latest: member.weight, values: YEARS.map((date, index) => {
        const year = Number(date.slice(0, 4))
        if (index === YEARS.length - 1) return member.weight
        return year < joined ? null : round((0.35 + (member.weight - 0.35) * ((year - joined) / (2026 - joined)) ** 1.5) * (0.95 + random() * 0.1))
      }) }
    }),
    ...['Qa Paper Mills', 'Qa Chemicals', 'Qa Telephone', 'Qa Drugstores', 'Qa Steel Works', 'Qa Airlines Group'].map((name, order) => ({ key: name, name, fate: undefined, href: undefined, latest: null, values: YEARS.map((date) => { const year = Number(date.slice(0, 4)); return year > 2020 ? null : round((1.5 - order * 0.08) * Math.exp(-((year - 1994 - order * 2) ** 2) / 260) * (0.95 + random() * 0.1)) }) })),
  ]
  const top = (index: number) => paths.flatMap(({ values, ...path }) => (values[index] ? [{ ...path, value: values[index]! }] : [])).sort((a, b) => b.value - a.value).slice(0, 10)
  return YEARS.map((date, index) => {
    const rows = top(index), before = index > 0 ? top(index - 1) : rows
    return {
      date,
      rows: rows.map(({ latest, fate, href, ...row }) => ({ ...row, href, latest, ...(latest === null ? { mark: 'gone' as const, fate: fate ?? 'smaller today' } : before.some((item) => item.key === row.key) ? {} : { mark: 'entered' as const }) })),
      left: before.filter((row) => !rows.some((item) => item.key === row.key)).map(({ key, name, value, fate, href }) => ({ key, name, value, href, fate })),
    }
  })
})()

const top50 = round(sum(MEMBERS.slice(0, 50).map((member) => member.weight)))
const shareOf = (frame: DatedFrame, count: number) => round(sum(frame.rows.slice(0, count).map((row) => row.value)))
const CONCENTRATION: InstrumentSeries[] = [
  { key: 'ten', label: 'Largest 10', points: TOP.map((frame) => ({ date: frame.date, value: shareOf(frame, 10) })) },
  { key: 'fifty', label: 'Largest 50', points: TOP.map((frame, index) => ({ date: frame.date, value: index === TOP.length - 1 ? top50 : round(shareOf(frame, 10) + (top50 - shareOf(TOP.at(-1)!, 10)) * (0.92 + 0.08 * Math.sin(index / 4))) })) },
  { key: 'one', label: 'Largest', points: TOP.map((frame) => ({ date: frame.date, value: shareOf(frame, 1) })) },
]

const COLUMNS: MemberColumn[] = [
  { key: 'joined', label: 'Joined' },
  { key: 'return', label: 'Price, 1 year', unit: PERCENT, signed: 'price' },
  { key: 'home', label: 'Earned in the US', unit: { kind: 'percent', decimals: 0 } },
  { key: 'sector', label: 'Sector', filter: true },
  { key: 'zone', label: 'Supply chain', filter: true },
]
const JOINED = new Map(MEMBERS.map((member, order) => [member.code, order < 16 ? 1996 + ((order * 7) % 19) : 1984 + (seedOf(member.code) % 41)]))
const rowsIn = (currency: string): MemberRow[] => MEMBERS.map((member) => ({
  key: member.code, code: member.code, name: member.name, href: stockHref(member.code), weight: member.weight,
  cells: { joined: String(JOINED.get(member.code)), return: round(returnIn(returnBetween(member.code, '2025-12-18', LAST_DAY), '2025-12-18', currency), 1), home: earnsOf(member.code, member.sector).us ?? 0, sector: SECTORS[member.sector], zone: member.zone },
}))

const CHANGES: MemberChange[] = (() => {
  const random = seeded(2401)
  const gone = ['Qa Old Works', 'Qa Television', 'Qa Personal Computers', 'Qa Smartphones', 'Qa Household Goods', 'Qa Department Stores', 'Qa General Machines', 'Qa Home Computers', 'Qa Network Routers', 'Qa Crude Trading', 'Qa Coal', 'Qa Shoes', 'Qa Magazines', 'Qa Cruise Line', 'Qa Radio', 'Qa Offices', 'Qa Discount Broker', 'Qa Printers', 'Qa Toys', 'Qa Tractors', 'Qa Regional Bank', 'Qa Shale', 'Qa Games', 'Qa Cable']
  const reasons: Record<string, readonly [string, number]> = { 'Qa Old Works': ['Bought', 2023], 'Qa Television': ['Failed', 2022], 'Qa Personal Computers': ['Shrank', 2024], 'Qa Smartphones': ['Bought', 2024], 'Qa Household Goods': ['Bought', 2022], 'Qa Department Stores': ['Failed', 2017], 'Qa General Machines': ['Shrank', 2018], 'Qa Home Computers': ['Bought', 2016], 'Qa Network Routers': ['Shrank', 2019], 'Qa Crude Trading': ['Shrank', 2021] }
  const around = (side: 'in' | 'out', reason: string, date: string) => {
    const [before, after] = side === 'in' ? [32 + random() * 40, -4 + (random() - 0.5) * 26] : reason === 'Bought' ? [18 + random() * 20, 0] : reason === 'Failed' ? [-62 - random() * 20, -30] : [-34 - random() * 18, 6 + (random() - 0.4) * 24]
    const known = Math.min(12, (2026 - Number(date.slice(0, 4))) * 12 + 12 - Number(date.slice(5, 7)))
    const last = side === 'out' && (reason === 'Bought' || reason === 'Failed') ? 0 : known
    let wander = 0
    return Array.from({ length: 13 + last }, (_, index) => {
      const month = index - 12
      wander = wander * 0.7 + (random() - 0.5) * 9
      // Counted from the day of the change: before it, what it still had to gain or lose.
      return { month, value: month === 0 ? 0 : round(month < 0 ? (before * month) / 12 + wander : (after * month) / 12 + wander, 1) }
    })
  }
  const out = gone.map((name, index): MemberChange => {
    const [reason, year] = reasons[name] ?? [['Shrank', 'Bought', 'Shrank', 'Split off'][index % 4], 2010 + ((index * 5) % 17)]
    const date = `${year}-${['03', '06', '09', '12'][index % 4]}-${String(17 + (index % 5)).padStart(2, '0')}`
    return { key: `out-${name}`, name, side: 'out', reason, ended: reason === 'Bought' || reason === 'Failed', date, weight: round(reason === 'Bought' ? 0.09 + random() * 0.22 : 0.02 + random() * 0.05), around: around('out', reason, date) }
  })
  const joined = MEMBERS.filter((member) => (JOINED.get(member.code) ?? 0) >= 2010).map((member, index): MemberChange => {
    const reason = index % 6 === 5 ? 'Split off' : 'Grew'
    const date = `${JOINED.get(member.code)}-${['03', '06', '09', '12'][index % 4]}-${String(17 + (index % 5)).padStart(2, '0')}`
    return { key: `in-${member.code}`, name: member.name, href: stockHref(member.code), side: 'in', reason, date, weight: round(0.06 + random() * 0.3), around: around('in', reason, date) }
  })
  return [...out, ...joined].filter((change) => change.date <= LAST_DAY).sort((a, b) => a.date.localeCompare(b.date))
})()

const UNCHANGED_FROM = [1996, 2006, 2016]
const UNCHANGED = UNCHANGED_FROM.map((year) => {
  const random = seeded(2500 + year)
  const shown = WITH_DIVIDENDS.filter((point) => point.date >= `${year}-12-31`)
  const step = Math.round(shown.length / 220)
  const kept = shown.filter((_, index) => index === 0 || (shown.length - 1 - index) % step === 0)
  let behind = 0
  const list = kept.map((point, index) => {
    // The old list misses what grew later; the first years it often leads.
    behind += (random() - 0.5) * 0.012 - (index / kept.length) * ({ 1996: 0.0036, 2006: 0.0026, 2016: 0.0048 }[year] ?? 0)
    return { date: point.date, value: round((point.value / kept[0].value) * 100 * Math.exp(index === 0 ? 0 : behind)) }
  })
  const series: InstrumentSeries[] = [
    { key: 'index', label: 'With changes', points: kept.map((point) => ({ date: point.date, value: round((point.value / kept[0].value) * 100) })) },
    { key: 'list', label: 'Without changes', points: list },
  ]
  return { key: String(year), from: kept[0].date, series, log: year < 2016, changes: series.map((line) => ({ series: line.key, value: round(line.points.at(-1)!.value - 100), period: `since ${year}`, ...PRICE_CHANGE, basis: 'with dividends' as const })) }
})

const membersIn = (currency: string): IndexMembers => ({
  then: {
    groupings: [
      { key: 'sector', label: 'Sector', parts: SECTOR_PARTS, points: streamOf(SECTOR_PARTS, { tech: [[1990, 8], [1999, 29], [2002, 14], [2012, 19]], finance: [[1990, 8], [2006, 22], [2009, 14]], health: [[1990, 11], [1998, 12], [2012, 13]], energy: [[1990, 13], [2000, 6], [2008, 13], [2020, 3]], shops: [[1990, 21], [2005, 20], [2015, 21]], industry: [[1990, 21], [2005, 15]], media: [[1990, 9], [2000, 7], [2010, 5]], utilities: [[1990, 9], [2005, 5]] }, nowSectors, 2601) },
      { key: 'earned', label: 'Sales region', parts: EARNED_PARTS, points: streamOf(EARNED_PARTS, { us: [[1990, 72], [2010, 60]], europe: [[1990, 13], [2010, 16]], asia: [[1990, 4], [2010, 9]], other: [[1990, 7], [2010, 8]], unknown: [[1990, 4], [2010, 7]] }, nowEarned, 2603) },
    ],
    frames: TOP,
  },
  concentration: {
    series: CONCENTRATION, lead: { share: topTen, unit: { kind: 'percent', decimals: 0 }, words: 'of the index in its largest 10' }, actsLike: actsLike(MEMBERS.map((member) => member.weight)), count: COUNT,
    beside: { key: 'world', label: 'World', series: [CONCENTRATION[0], { key: 'world', label: 'Largest 10 of the world', points: YEARS.map((date, index) => ({ date, value: index === YEARS.length - 1 ? round(sum(COMPANIES.slice(0, 10).map((company) => company.weight))) : round(CONCENTRATION[0].points[index].value * 0.62 + 4 + Math.sin(index / 5) * 1.6 + index * 0.3) })) }] },
  },
  table: { columns: COLUMNS, rows: rowsIn(currency), count: COUNT, rest: OTHERS, others: UNLISTED.map(({ sector, zone, count, weight }) => ({ cells: { sector: SECTORS[sector as SectorKey], zone }, count, weight })) },
  changes: { events: CHANGES, from: '2010-01-01', to: LAST_DAY },
  unchanged: { series: UNCHANGED[0].series, ranges: UNCHANGED },
})
/** By the currency its members' returns are read in. */
export const SP500_MEMBERS_IN = byCurrency(membersIn)
export const SP500_MEMBERS = SP500_MEMBERS_IN.USD

/* ---------- The first chapter ---------- */

const DAYS = US_PRICE.filter((point) => point.date >= '1994-01-03')
/** What the members are expected to earn in the next 12 months, for each share of the fund: US dollars, made to give today's price ratio. */
const PRICED_NOW = 21.9
const PROFITS = dailySeries('1993-01-29', { seed: 2203, noise: 0.012, memory: 0.996, decimals: 4, through: [['1993-01-29', 3], ['1996-01-02', 3.9], ['2000-09-01', 6.2], ['2002-02-01', 4.8], ['2004-06-01', 6.8], ['2007-10-01', 10.4], ['2009-04-01', 5.7], ['2011-06-01', 9.9], ['2014-10-01', 12.5], ['2016-03-01', 11.9], ['2018-10-01', 17.1], ['2019-12-31', 17.9], ['2020-06-01', 13.2], ['2021-12-31', 22.4], ['2023-02-01', 22.1], ['2024-12-31', 27], ['2025-12-18', 29.2], [LAST_DAY, 32.2]] })
const LAST_PROFIT = latest(PROFITS).value, profitOf = new Map(PROFITS.map(({ date, value }) => [date, (value / LAST_PROFIT) * (latest(US_PRICE).value / PRICED_NOW)]))
const PRICED = DAYS.map(({ date, value }) => ({ date, value: round(value / profitOf.get(date)!, 1) }))
const PROFIT_GROWTH = DAYS.filter((point, index) => (DAYS.length - 1 - index) % 5 === 0 && point.date >= '1995').map(({ date }) => ({ date, value: round((profitOf.get(date)! / profitOf.get(US_PRICE.find((point) => point.date >= daysBefore(12, date))!.date)! - 1) * 100, 1) }))
/** Members above their average price of 200 days, percent, by week: most of them when the index stands above its own. */
const ABOVE = (() => {
  const random = seeded(2207)
  let away = 0
  return US_PRICE.flatMap(({ date, value }, index) => {
    if (index < 199 || (US_PRICE.length - 1 - index) % 5) return []
    away = away * 0.85 + (random() - 0.5) * 0.5
    const mean = sum(US_PRICE.slice(index - 199, index + 1).map((point) => point.value)) / 200
    return [{ date, value: round(100 / (1 + Math.exp(-(value / mean - 1) * 17 - 0.2 - away)), 1) }]
  })
})()
/** The size of a usual move over the next month, up or down, that options on the index are priced for. */
const SWING = weeklySeries('1993-01-29', { seed: 2211, noise: 0.11, memory: 0.82, decimals: 1, through: [['1993-01-29', 3.6], ['1995-06-02', 3.4], ['1998-10-02', 11.6], ['1999-12-31', 6.4], ['2001-09-21', 11.8], ['2002-08-02', 11.4], ['2005-07-01', 3.3], ['2007-02-02', 3], ['2008-11-21', 20.6], ['2010-04-09', 4.7], ['2010-05-28', 9.6], ['2011-09-30', 11.9], ['2014-07-04', 3.1], ['2016-02-12', 7.8], ['2017-11-03', 2.7], ['2018-12-21', 8.4], ['2020-01-17', 3.5], ['2020-03-20', 20.1], ['2021-06-25', 4.6], ['2022-10-07', 9.2], ['2024-06-14', 3.6], ['2025-04-11', 11.5], ['2025-08-22', 4.1], [LAST_DAY, 4.3]] })
  .map((point) => (point.date === LAST_DAY ? { ...point, value: 4.3 } : point))
const membersHref = pageHref('index', 'sp-500', 'members')
/** The index with its dividends, seen through the fund that follows it, and the readings it is studied by. */
function studyIn(currency: string): StudyView {
  const paid = paidThrough(inCurrency(PAYOUTS, currency), inCurrency(US_PRICE, currency)), ten = CONCENTRATION[0].points, next = EVENTS.find((event) => event.date > LAST_DAY && event.major)!
  return {
    ...begunTogether([{ key: 'dividends', label: 'S&P 500', points: inCurrency(WITH_DIVIDENDS, currency) }], 'with dividends'), unit: { kind: 'money', currency },
    marks: happened('peak', 'crisis', 'lockdowns', 'ukraine', 'tariffs'), next: { label: next.title, date: next.date }, usualLabel: 'Usual range, 20 years',
    measures: [
      { key: 'priced', label: 'Valuation', name: 'Price to expected profit', unit: { kind: 'index', decimals: 1 }, points: PRICED, ...standing(PRICED) },
      { key: 'growth', label: 'Profit growth', name: 'Expected profit over 12 months', unit: PERCENT, points: PROFIT_GROWTH, ...standing(PROFIT_GROWTH) },
      { key: 'paid', label: 'Dividend yield', name: 'Dividends over 12 months, share of the price', unit: { kind: 'percent', decimals: 2 }, points: paid, ...standing(paid) },
      { key: 'breadth', label: 'Breadth', name: 'Members above a 200-day average', unit: PERCENT, points: ABOVE, ...standing(ABOVE) },
      { key: 'swing', label: 'Expected move', name: 'Expected move over the next month, up or down', unit: PERCENT, points: SWING, ...standing(SWING) },
      { key: 'ten', label: 'Largest 10', name: 'Weight of the 10 largest members', href: membersHref, unit: PERCENT, points: ten, ...standing(ten) },
    ],
  }
}

/* ---------- Other indexes ---------- */

/** The share indexes of other countries, by part of the world, and how closely each moved with this one in a year. */
const INDEXES: readonly (readonly [slug: string, index: string, group: string, tie: number])[] = [
  ['canada', 'Qa Toronto index', 'Americas', 0.8], ['mexico', 'Qa Mexico City index', 'Americas', 0.6], ['brazil', 'Qa São Paulo index', 'Americas', 0.4],
  ['germany', 'Qa Frankfurt index', 'Europe', 0.7], ['france', 'Qa Paris index', 'Europe', 0.7], ['united-kingdom', 'Qa London index', 'Europe', 0.6], ['spain', 'Qa Madrid index', 'Europe', 0.5], ['portugal', MARKETS.portugal.index, 'Europe', 0.5],
  ['taiwan', 'Qa Taipei index', 'Asia and Pacific', 0.6], ['south-korea', 'Qa Seoul index', 'Asia and Pacific', 0.5], ['australia', 'Qa Sydney index', 'Asia and Pacific', 0.5], ['japan', MARKETS.japan.index, 'Asia and Pacific', 0.4], ['india', 'Qa Mumbai index', 'Asia and Pacific', 0.3], ['china', 'Qa Shanghai index', 'Asia and Pacific', 0.2],
]
function connectionsIn(currency: string): Connection[] {
  const style = { ...PRICE_ONLY, basis: `price${inMoney(currency)}` as const }, own = inCurrency(US_PRICE, currency)
  // Each did in a year what the Countries page says; a market with a history of its own draws it.
  const years = new Map(countriesView(currency, OWN_MARKETS, dollarYears(currency)).rows.map((row) => [row.key, row.values.year!]))
  const held = (slug: string) => (slug === 'japan' || slug === 'portugal' ? marketIn(slug, currency) : slug === 'spain' || slug === 'china' ? besideMarket(slug, currency) : null)
  return INDEXES.map(([slug, name, group, tie], order) => {
    const { name: short, priced } = countryFigures(slug), points = held(slug)
    return { key: slug, kind: 'index', name, short: SHORT_NAMES[slug] ?? short, group, href: pageHref('country', slug), basis: `priced at ${priced} times expected profit`, tie, ...(points ? trendOver(points, '1Y', style) : movesWith(own, tie, years.get(slug)!, 2301 + order, style)) }
  })
}

export const SP500: IndexOverview = {
  identity: {
    kind: 'index', name: 'S&P 500', code: null, line: 'Index', lineEnd: '503 large US companies',
    value: null, change: null, through: throughIn('USD'),
    views: [{ for: { currency: 'EUR' }, value: null, change: null, through: throughIn('EUR') }],
  },
  study: byCurrency(studyIn),
  through: FUND_NAMES.QA500,
  moves: byCurrency((currency) => ({ stops: STOPS.map((date) => ({ date, value: round(between(inCurrency(WITH_DIVIDENDS, currency), STOPS[0], date)) })), periods: SPANS, groupings: movesIn(currency) })),
  map: byCurrency((currency) => ({
    date: LAST_DAY, basis: `price${inMoney(currency)}`, groupings: [{ key: 'sector', label: 'Sector' }, { key: 'zone', label: 'Supply chain' }],
    periods: MAP_PERIODS.map(({ key, label, strong }) => ({ key, label, strong })),
    groups: Object.fromEntries((['sector', 'zone'] as const).flatMap((grouping) => MAP_PERIODS.map((period) => [`${grouping}:${period.key}`, mapOf(grouping, period.from, currency)]))),
  })),
  beside: { series: byCurrency(beside), ranges: BESIDE_RANGES.map(({ key, months }) => ({ key, from: daysBefore(months) })), shown: ['us', 'world', 'europe', 'japan', 'emerging'] },
  due: {
    lanes: [{ key: 'results', label: 'Results' }, { key: 'economy', label: 'Economy' }, { key: 'dividends', label: 'Dividends' }, { key: 'index', label: 'Members' }],
    events: EVENTS, from: '2026-12-15', to: '2027-01-17', today: LAST_DAY,
  },
  connections: byCurrency(connectionsIn),
  lastYear: byCurrency((currency) => trendOver(inCurrency(US_PRICE, currency), '1Y', PRICE_ONLY).mini),
}

export const SP500_CHOICES: TabChoices = { overview: [dollarChoice(['EUR'])] }
