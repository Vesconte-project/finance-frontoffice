import type { ColumnItem, ColumnSeries } from '../../instruments/charts-rows'
import type { DatedFrame, RiverFlow, RiverNode, RiverStage, SplitPart, TreemapGroup } from '../../instruments/charts'
import type { DotItem, DotMeasure, MemberColumn, MemberOthers, MemberRow, OverlapData, PayoutQuarter, PayoutSource, TraitStrip } from '../../instruments/charts-funds'
import type { ScatterAxis } from '../../instruments/charts-time'
import type { DatedGrouping, Factor, FundExposure, FundHoldings, FundIncome, FundOverview, MoveGrouping, PriceMeasure } from '../../instruments/fund'
import { formatInstrumentValue } from '../../instruments/format'
import type { Connection, InstrumentFact, InstrumentSeries, InstrumentUnit, SeriesPoint } from '../../instruments/view'
import { boardHref } from './board'
import { COMPANIES, earnsOf, FUND_NAMES, NOT_LISTED, PLACE_SLUGS, PLACES, priceOf, REST, REST_HOMES, returnOver, SECTORS, seedOf, stockHref, type PlaceKey, type SectorKey } from './companies'
import { latest, paidOver, PRICE_CHANGE, PRICE_ONLY, rangeFact, rangesFor, RATE_CHANGE, RATIO_CHANGE, trendOver, WITH_PAYOUTS } from './derive'
import { DOLLAR_PRICE, rateBetween } from './prices'
import { MONEY_NAMES, readerQuote } from './reader-money'
import { actsLike, afterInflation, amountIn, byCurrency, changeSince, historyViews, inCurrency, inMoney, rangeStart, returnIn } from './fund-views'
import { LAST_DAY, LAST_MONTH, monthlySeries, seeded, withPayouts } from './seed'
import { EURO, FUND, OIL } from './shell'
import { allot, round, sum } from './sums'

/**
 * One invented world fund, Qa World Equity ETF, and everything its page says. One price and one
 * list of companies stand behind it all: parts add up to totals, and a weight is the same in
 * every tab. tests/instrument-fund.test.ts holds the sums.
 */

export const FUND_COUNT = 1249
const PERCENT: InstrumentUnit = { kind: 'percent' }
const PRICE = FUND.series.find((line) => line.key === 'price')!.points
const REINVESTED = FUND.series.find((line) => line.key === 'return')!.points
const PAYOUTS = withPayouts(PRICE, 1.6).payouts
const sectorKeys = Object.keys(SECTORS) as SectorKey[]
const placeHref = (key: string) => (key === 'us' || PLACE_SLUGS[key as PlaceKey] ? boardHref('country', PLACE_SLUGS[key as PlaceKey]!) : undefined)
const companiesLeft = (listed: number) => `${(FUND_COUNT - listed).toLocaleString('en-US')} other companies`

/* ---------- Overview ---------- */

const YEARLY_GAP = -0.12
const START = Date.parse(PRICE[0].date)
/** Its index, all in: what the fund returned and the little it fell short of. */
const INDEX = REINVESTED.map(({ date, value }) => ({ date, value: value * Math.exp((-YEARLY_GAP / 100) * ((Date.parse(date) - START) / (365.25 * 86_400_000))) }))
const GROWTH: InstrumentSeries[] = [
  { key: 'return', label: 'Payouts reinvested', points: REINVESTED },
  { key: 'price', label: 'Price only', points: PRICE },
  { key: 'index', label: 'Index', points: INDEX },
]

/** One name for a period, over the chart and over what moved it. */
export const PERIODS = (['1D', '1W', '1M', '1Y', '5Y', '10Y'] as const).map((key) => ({ key, label: key }))
type Period = (typeof PERIODS)[number]['key']
const from = (period: Period) => (period === '1D' ? '2026-12-17' : rangeStart(period, PRICE[0].date))

/* ---------- Each company in its own money ---------- */

/** The money a company's price is in, by where it is based. */
const MONEY_CODES: Partial<Record<PlaceKey, string>> = { us: 'USD', euro: 'EUR', uk: 'GBP', japan: 'JPY', switzerland: 'CHF', denmark: 'DKK', canada: 'CAD', china: 'CNY' }
/** US dollars for one unit; a place whose rate the example world does not hold moves as the dollar's partners do together. */
const DOLLARS = Object.fromEntries((Object.keys(PLACES) as PlaceKey[]).map((place) => {
  const code = MONEY_CODES[place]
  return [place, code === 'USD' ? null : code ? rateBetween(code, 'USD') : DOLLAR_PRICE.map(({ date, value }) => ({ date, value: 100 / value }))]
})) as Record<PlaceKey, SeriesPoint[] | null>
/** What 1 of its money became in dollars since a date. */
const moneyMove = (place: PlaceKey, since: string) => (DOLLARS[place] ? 1 + changeSince(DOLLARS[place], since) / 100 : 1)
/** Where the companies not listed are, and what their moneys became together. */
const restMove = (since: string) => sum((Object.entries(REST_HOMES) as [PlaceKey, number][]).map(([place, share]) => share * moneyMove(place, since)))
/** What the companies did over a period, percent: each in its own money, and in dollars; those not listed did what is left of the fund's price. */
const DID = Object.fromEntries(PERIODS.map(({ key }) => {
  const since = from(key)
  const listed = COMPANIES.map((company) => ({ ...company, own: returnOver(company.code, key), dollars: ((1 + returnOver(company.code, key) / 100) * moneyMove(company.base, since) - 1) * 100 }))
  const rest = changeSince(PRICE, since) - sum(listed.map((company) => (company.weight * company.dollars) / 100))
  const dollars = (rest / NOT_LISTED) * 100, own = ((1 + dollars / 100) / restMove(since) - 1) * 100
  return [key, { listed, rest: { own, dollars }, together: (sum(listed.map((company) => company.weight * company.own)) + NOT_LISTED * own) / 100 }]
})) as Record<Period, { listed: ((typeof COMPANIES)[number] & { own: number; dollars: number })[]; rest: { own: number; dollars: number }; together: number }>

function movesIn(currency: string): MoveGrouping[] {
  const byPeriod = (rows: (period: Period) => SplitPart[]) => Object.fromEntries(PERIODS.map(({ key }) => [key, {
    parts: rows(key), total: { name: 'With payouts', value: totals(key).total },
  }]))
  const totals = (period: Period) => {
    const total = round(changeSince(inCurrency(REINVESTED, currency), from(period)))
    const inDollars = changeSince(REINVESTED, from(period))
    const payouts = round(inDollars - changeSince(PRICE, from(period)))
    // What the companies did in their own money is the same for every reader.
    const companies = round(DID[period].together)
    return { total, payouts, companies, currency: round(total - payouts - companies) }
  }
  const ends = (period: Period): SplitPart[] => {
    const { payouts, currency: rate } = totals(period)
    return [...(payouts > 0 ? [{ key: 'payouts', name: 'Payouts', value: payouts }] : []), { key: 'currency', name: 'Currency', value: rate }]
  }
  const each = (period: Period) => DID[period].listed.map((company) => ({ ...company, value: round((company.weight * company.own) / 100) }))
  const grouped = (period: Period, name: (key: string) => { name: string; href?: string }, keyOf: (company: (typeof COMPANIES)[number]) => string, restOf: Record<string, number>, count: number): SplitPart[] => {
    const own = each(period), left = totals(period).companies - sum(own.map((company) => company.value))
    const all = Object.entries(restOf).map(([key, share]) => ({ key, ...name(key), value: round(sum(own.filter((company) => keyOf(company) === key).map((company) => company.value)) + left * share) }))
    const shown = all.filter((part) => part.key !== 'other').sort((a, b) => Math.abs(b.value) - Math.abs(a.value)).slice(0, count)
    const rest = round(totals(period).companies - sum(shown.map((part) => part.value)))
    return [...shown.sort((a, b) => b.value - a.value), ...(Math.abs(rest) >= 0.01 && restOf.other !== undefined ? [{ key: 'rest', name: 'Other countries', value: rest, kind: 'rest' as const }] : [])]
  }
  const restBySector = Object.fromEntries(sectorKeys.map((key) => [key, REST[key] / NOT_LISTED]))
  const bases = [...new Set(COMPANIES.map((company) => company.base as string))]
  const restByPlace = Object.fromEntries([...bases, 'other'].map((key) => [key, REST_HOMES[key as PlaceKey] ?? 0]))
  return [
    { key: 'company', label: 'Company', byPeriod: byPeriod((period) => {
      const largest = each(period).sort((a, b) => Math.abs(b.value) - Math.abs(a.value)).slice(0, 5).sort((a, b) => b.value - a.value)
      return [
        ...largest.map(({ code, name, value }) => ({ key: code, name, value, href: stockHref(code) })),
        { key: 'rest', name: companiesLeft(largest.length), value: round(totals(period).companies - sum(largest.map((part) => part.value))), kind: 'rest' as const },
        ...ends(period),
      ]
    }) },
    { key: 'sector', label: 'Sector', byPeriod: byPeriod((period) => {
      const rows = grouped(period, (key) => ({ name: SECTORS[key as SectorKey] }), (company) => company.sector, restBySector, 8)
      // Rounding stays with the largest.
      rows[0] = { ...rows[0], value: round(totals(period).companies - sum(rows.slice(1).map((part) => part.value))) }
      return [...rows, ...ends(period)]
    }) },
    { key: 'country', label: 'Country', byPeriod: byPeriod((period) => [
      ...grouped(period, (key) => ({ name: PLACES[key as PlaceKey], href: placeHref(key) }), (company) => company.base, restByPlace, 7), ...ends(period),
    ]) },
  ]
}

/** The companies not listed, by sector and home. */
const OTHERS: (MemberOthers & { sector: SectorKey })[] = (() => {
  const homes = Object.entries(REST_HOMES) as [PlaceKey, number][]
  const counts = allot(FUND_COUNT - COMPANIES.length, sectorKeys.map((key) => REST[key]))
  return sectorKeys.flatMap((sector, index) => {
    const each = allot(counts[index], homes.map(([, share]) => share))
    return homes.map(([place, share], order) => ({ sector, cells: { sector: SECTORS[sector], country: PLACES[place] }, count: each[order], weight: REST[sector] * share }))
  })
})()
/** A company's year in the reader's money, from its own. */
const yearIn = (dollars: number, currency: string) => returnIn(dollars, from('1Y'), currency)
/** From this weight on a company has its own tile. */
const NAMED_FROM = 0.3
const sectorWeight = (key: SectorKey) => round(REST[key] + sum(COMPANIES.filter((company) => company.sector === key).map((company) => company.weight)))
const insideIn = (currency: string): TreemapGroup[] => sectorKeys.map((key) => {
  const own = DID['1Y'].listed.map((company) => ({ ...company, change: round(yearIn(company.dollars, currency), 1) })).filter((company) => company.sector === key), named = own.filter((company) => company.weight >= NAMED_FROM), small = own.filter((company) => company.weight < NAMED_FROM)
  const rest = round(sectorWeight(key) - sum(named.map((company) => company.weight)))
  const gain = (companies: readonly { weight: number; change: number }[]) => sum(companies.map((company) => company.weight * company.change))
  const members = [
    ...named.map(({ code, name, weight, change }) => ({ key: code, code, name, weight, href: stockHref(code), change })),
    { key: `${key}-rest`, name: 'Others', weight: rest, kind: 'rest' as const, count: small.length + sum(OTHERS.filter((group) => group.sector === key).map((group) => group.count)), change: round((gain(small) + REST[key] * yearIn(DID['1Y'].rest.dollars, currency)) / rest, 1) },
  ]
  return {
    key, name: SECTORS[key], weight: sectorWeight(key), href: boardHref('fund', 'qawld', 'holdings'),
    change: round(gain(members) / sectorWeight(key), 1), members,
  }
}).sort((a, b) => b.weight - a.weight)

const COST: InstrumentUnit = { kind: 'percent', decimals: 2 }
const SIZE = 42_300_000_000
const MEASURES: DotMeasure[] = [
  { key: 'cost', label: 'Yearly cost', unit: COST, from: 0, to: 0.6 },
  { key: 'size', label: 'Size', unit: { kind: 'money-compact', currency: 'USD' }, from: 0, to: 100_000_000_000 },
  { key: 'gap', label: 'Gap to index a year', unit: { kind: 'points' }, signed: true, from: -0.6, to: 0.1 },
]
const peer = (code: string, name: string, cost: number, size: number, gap: number | null): DotItem => ({ key: code, code, name, href: stockHref(code), values: [cost, size, gap], ...(gap === null ? { missing: 'Under 5 years' } : {}) })
const SIMILAR = {
  measures: MEASURES,
  own: { key: 'QAWLD', code: 'QAWLD', name: FUND.identity.name, values: [0.14, SIZE, YEARLY_GAP] } satisfies DotItem,
  others: [
    peer('QAGLB', 'Qa Global Shares ETF', 0.2, 91_400_000_000, -0.09), peer('QAWLA', 'Qa World Accumulating ETF', 0.12, 28_600_000_000, -0.06),
    peer('QAWES', 'Qa World Leaders ETF', 0.35, 11_900_000_000, -0.41), peer('QAWHD', 'Qa World Hedged ETF', 0.3, 6_100_000_000, -0.52),
    peer('QAWEQ', 'Qa World Equal Weight ETF', 0.25, 3_800_000_000, null), peer('QAWSM', 'Qa World Small Companies ETF', 0.35, 5_200_000_000, -0.28),
    peer('QAWXU', 'Qa World Without US ETF', 0.08, 17_300_000_000, 0.02),
  ],
  shown: 3,
}

/** Sizes in the reader's currency; each dot keeps its place. */
export const similarIn = (similar: FundOverview['similar'][string], currency: string): FundOverview['similar'][string] => {
  const at = similar.measures.findIndex((measure) => measure.key === 'size')
  const sized = (item: DotItem): DotItem => ({ ...item, values: item.values.map((value, index) => (index === at && value !== null ? amountIn(value, currency) : value)) })
  return {
    ...similar, own: sized(similar.own), others: similar.others.map(sized),
    measures: similar.measures.map((measure, index) => (index === at ? { ...measure, unit: { kind: 'money-compact', currency }, to: amountIn(measure.to, currency) } : measure)),
  }
}
/** What a yearly cost takes from an amount: "$14 on $10,000". */
export const costNote = (cost: number, currency: string) => [cost * 100, 10_000].map((value) => formatInstrumentValue(value, { kind: 'money', currency }).replace(/\.00$/, '')).join(' on ')

const converted = (points: readonly SeriesPoint[], currency: string) => {
  return readerQuote({ counts: 'price', points, own: 'USD', reader: currency, convert: (own, reader) => inCurrency(own, reader), period: '1D', style: PRICE_ONLY })
}

const weightIn = (key: PlaceKey) => sum(COMPANIES.map(({ code, sector, weight }) => (weight * (earnsOf(code, sector)[key] ?? 0)) / 100)) + sum(sectorKeys.map((sector) => (REST[sector] * (earnsOf('', sector)[key] ?? 0)) / 100))
const holding = (code: string) => COMPANIES.find((company) => company.code === code)!.weight.toFixed(1)

/** The largest companies on each date, and today's ten. */
const LARGEST_TEN = round(sum(COMPANIES.slice(0, 10).map((company) => company.weight)))

const factsIn = (currency: string): InstrumentFact[] => [
  { key: 'cost', label: 'Yearly cost', value: { number: 0.14, unit: COST }, note: costNote(0.14, currency) },
  { key: 'size', label: 'Fund size', value: { number: amountIn(SIZE, currency), unit: { kind: 'money-compact', currency } } },
  { key: 'inside', label: 'Companies', value: { number: FUND_COUNT, unit: { kind: 'count' } }, note: `${LARGEST_TEN.toFixed(0)}% in 10 of them` },
  { key: 'paid', label: 'Payouts, 12 months', value: { number: paidOver(inCurrency(PAYOUTS, currency), inCurrency(PRICE, currency), '1Y'), unit: PERCENT }, note: 'of the price' },
  { key: 'gap', label: 'Gap to index a year', value: { number: YEARLY_GAP, unit: { kind: 'points' }, signed: 'neutral' }, note: '5 years' },
  rangeFact(inCurrency(PRICE, currency, 2), '1Y', { kind: 'money', currency }),
]

/** A company's price from its own money into the reader's. */
const inReader = (points: readonly SeriesPoint[], own: string, reader: string) => {
  const rate = new Map(rateBetween(own, reader).map((point) => [point.date, point.value]))
  return points.map(({ date, value }) => ({ date, value: value * rate.get(date)! }))
}

const connectionsIn = (currency: string): Connection[] => {
  const trend = (points: readonly SeriesPoint[], style: typeof PRICE_CHANGE | typeof PRICE_ONLY = PRICE_CHANGE) => trendOver(inCurrency(points, currency), '1Y', currency === 'USD' ? style : { ...style, basis: `price${inMoney(currency)}` })
  const euro = EURO.series[0].points
  return [
    { key: 'QAQ', kind: 'company', name: 'Qa Fifteen Years of Quarters Inc.', href: stockHref('QAQ'), basis: `${holding('QAQ')}% of the fund`, ...trendOver(inReader(priceOf('QAQ'), 'EUR', currency), '1Y', { ...PRICE_ONLY, basis: `price, in ${MONEY_NAMES[currency]}` }) },
    { key: 'us', kind: 'country', name: 'United States', href: boardHref('country', 'united-states'), basis: `${weightIn('us').toFixed(0)}% of its revenue is earned here` },
    // The other money, for each reader: a euro has no price in euros.
    currency === 'EUR'
      ? { key: 'dollar', kind: 'currency', name: 'US dollar', href: boardHref('currency', 'us-dollar'), basis: `${weightIn('us').toFixed(0)}% of its revenue is earned in it`, ...trend(euro.map(({ date }) => ({ date, value: 1 }))) }
      : { key: 'euro', kind: 'currency', name: 'Euro', href: boardHref('currency', 'euro'), basis: `${weightIn('euro').toFixed(0)}% of its revenue is earned in it`, ...trend(euro) },
    { key: 'oil', kind: 'commodity', name: 'Crude oil', href: boardHref('commodity', 'crude-oil'), basis: `${holding('QANO')}% in Qa Northern Oil plc`, ...trend(OIL.series[0].points) },
    { key: 'sp', kind: 'index', name: 'S&P 500', href: boardHref('index', 'sp-500'), basis: 'its US companies are members' },
  ]
}

export const QAWLD: FundOverview = {
  identity: {
    kind: 'fund', name: FUND.identity.name, code: 'QAWLD', line: 'ETF', lineEnd: 'follows the Qa World Index',
    ...converted(PRICE, 'USD'),
    views: [{ for: { currency: 'EUR' }, ...converted(PRICE, 'EUR') }],
  },
  facts: byCurrency(factsIn),
  currencies: ['USD', 'EUR'],
  amount: 10_000,
  growth: historyViews(GROWTH, 10_000, ['1W', '1M', '1Y', '5Y', '10Y', 'All']),
  moves: byCurrency(movesIn),
  periods: PERIODS,
  inside: byCurrency((currency) => ({ date: LAST_DAY, groups: insideIn(currency), period: `in 1 year, price${inMoney(currency)}`, strong: 30 })),
  similar: byCurrency((currency) => similarIn(SIMILAR, currency)),
  connections: byCurrency(connectionsIn),
}

/* ---------- Holdings ---------- */

/** Quarter ends since funds began to report their holdings each quarter, and today. */
export const QUARTERS = [...Array.from({ length: 29 }, (_, index) => new Date(Date.UTC(2019, 9 + index * 3, 0)).toISOString().slice(0, 10)), LAST_DAY]
const GONE = [
  { code: 'QAOW', name: 'Qa Old Works', start: 3.6, end: 14, fate: 'bought 2023' },
  { code: 'QATV', name: 'Qa Television', start: 2.7, end: 10, fate: 'failed 2022' },
  { code: 'QAPC', name: 'Qa Personal Computers', start: 3.9, end: 19, fate: 'dropped 2024' },
]
const STARTS: Record<string, number> = { QASW: 0.6, QACS: 0.9, QAOM: 1.2, QANO: 5.1, QAZB: 4.6, QAQ: 3.2, QADV: 2.4, QAMO: 1.9, QAFD: 1.8 }
const PATHS = (() => {
  const random = seeded(89)
  const last = QUARTERS.length - 1
  return [
    ...COMPANIES.slice(0, 26).map(({ code, name, weight }) => {
      const start = STARTS[code] ?? weight * (0.75 + random() * 0.6)
      return { code, name, fate: undefined, values: QUARTERS.map((_, index) => (index === last ? weight : round(start + (weight - start) * (index / last) + (random() - 0.5) * 0.22 * Math.min(1, weight)))) as (number | null)[] }
    }),
    ...GONE.map(({ code, name, start, end, fate }) => ({ code, name, fate, values: QUARTERS.map((_, index) => (index >= end ? null : round(start * (1 - (index / end) * 0.45) + (random() - 0.5) * 0.2))) })),
  ]
})()
const topAt = (index: number, count = 15) => PATHS.flatMap(({ values, ...path }) => (values[index] ? [{ ...path, value: values[index]!, latest: values.at(-1) ?? null }] : [])).sort((a, b) => b.value - a.value).slice(0, count)
const COMPANY_FRAMES: DatedFrame[] = QUARTERS.map((date, index) => {
  const rows = topAt(index), before = index > 0 ? topAt(index - 1) : rows
  return {
    date,
    rows: rows.map(({ code, name, value, latest: now, fate }) => ({
      key: code, name, value, href: fate ? undefined : stockHref(code), latest: now,
      ...(fate ? { mark: 'gone' as const, fate } : before.some((row) => row.code === code) ? {} : { mark: 'entered' as const }),
    })),
    left: before.filter((row) => !rows.some((item) => item.code === row.code)).map(({ code, name, value, fate }) => ({ key: code, name, value, fate, href: fate ? undefined : stockHref(code) })),
  }
})
/** Parts of the whole on every date, ending at today's weights and adding to 100 on each. */
export function sharesThrough(now: readonly { key: string; name: string; weight: number; href?: string }[], startOf: (key: string) => number, seed: number, dates: readonly string[] = QUARTERS): DatedFrame[] {
  const random = seeded(seed)
  const last = dates.length - 1
  return dates.map((date, index) => {
    const raw = now.map((part) => (index === last ? part.weight : (startOf(part.key) * (1 - index / last) + (part.weight * index) / last) * (1 + (random() - 0.5) * 0.05)))
    const total = sum(raw)
    const values = raw.map((value) => round((value / total) * 100))
    values[0] = round(100 - sum(values.slice(1)))
    return { date, rows: now.map((part, order) => ({ key: part.key, name: part.name, href: part.href, value: values[order], latest: part.weight })).sort((a, b) => b.value - a.value) }
  })
}
const countries = [...new Set(COMPANIES.map((company) => company.base)), 'other' as const].map((key) => ({
  key, name: PLACES[key], href: placeHref(key),
  weight: round(sum(COMPANIES.filter((company) => company.base === key).map((company) => company.weight)) + NOT_LISTED * (REST_HOMES[key] ?? 0)),
})).sort((a, b) => b.weight - a.weight)
countries[0].weight = round(100 - sum(countries.slice(1).map((country) => country.weight)))
const SECTOR_STARTS: Record<string, number> = { tech: 17, finance: 19, health: 14, energy: 9, shops: 17, industry: 13, media: 6, utilities: 5 }
const COUNTRY_STARTS: Record<string, number> = { us: 52, euro: 19, uk: 10, japan: 9, denmark: 1.4, switzerland: 3.2, taiwan: 0.4, canada: 3.4, other: 1.6 }
const PAST: DatedGrouping[] = [
  { key: 'company', label: 'Company', frames: COMPANY_FRAMES },
  { key: 'sector', label: 'Sector', frames: sharesThrough(sectorKeys.map((key) => ({ key, name: SECTORS[key], weight: sectorWeight(key) })), (key) => SECTOR_STARTS[key], 91) },
  { key: 'country', label: 'Country', frames: sharesThrough(countries, (key) => COUNTRY_STARTS[key], 97) },
]

const topShare = (index: number, count: number) => round(sum(topAt(index, count).map((row) => row.value)))
const top50 = round(sum(COMPANIES.slice(0, 50).map((company) => company.weight)))
const CONCENTRATION: InstrumentSeries[] = [
  { key: 'ten', label: 'Largest 10', points: QUARTERS.map((date, index) => ({ date, value: topShare(index, 10) })) },
  { key: 'fifty', label: 'Largest 50', points: QUARTERS.map((date, index) => ({ date, value: round(topShare(index, 10) + (top50 - topShare(QUARTERS.length - 1, 10)) * (0.9 + (0.1 * index) / (QUARTERS.length - 1))) })) },
  { key: 'one', label: 'Largest', points: QUARTERS.map((date, index) => ({ date, value: topShare(index, 1) })) },
]

export const COMPANY_COLUMNS: MemberColumn[] = [
  { key: 'before', label: 'A year ago', unit: { kind: 'percent', decimals: 2 } },
  { key: 'return', label: 'Price, 1 year', unit: PERCENT, signed: 'price' },
  { key: 'sector', label: 'Sector', filter: true },
  { key: 'country', label: 'Country', filter: true },
]
const YEAR_AGO = QUARTERS.length - 5
const rowsIn = (currency: string): MemberRow[] => DID['1Y'].listed.map(({ code, name, weight, sector, base, dollars }) => {
  const random = seeded(seedOf(code) + 9)
  const before = PATHS.find((path) => path.code === code)?.values[YEAR_AGO] ?? round(weight * (0.8 + random() * 0.4))
  const isNew = random() < 0.03
  return { key: code, name, code, href: stockHref(code), weight, cells: { before: isNew ? null : before, return: round(yearIn(dollars, currency), 1), sector: SECTORS[sector], country: PLACES[base] }, ...(isNew ? { missing: 'Not held then' } : {}) }
})

/* What two funds share: the smaller weight of each company in both. */
const US_WEIGHT = sum(COMPANIES.filter((company) => company.base === 'us').map((company) => company.weight)) + NOT_LISTED * REST_HOMES.us!
/** Share of a fund of US shares, by the same sizes. */
export const usWeight = (weight: number) => round((weight / US_WEIGHT) * 100)
const OTHER_WEIGHTS: Record<string, (company: (typeof COMPANIES)[number]) => number> = {
  QA500: (company) => (company.base === 'us' ? usWeight(company.weight) : 0),
  QATEC: (company) => (company.sector === 'tech' ? round((company.weight / sectorWeight('tech')) * 100) : 0),
  QADIV: (company) => (['finance', 'energy', 'utilities', 'health'].includes(company.sector) ? round(company.weight * 1.6 * (0.5 + (seedOf(company.code) % 100) / 100)) : 0),
  QAEUR: (company) => (['euro', 'uk', 'switzerland', 'denmark'].includes(company.base) ? round(company.weight * 2.6) : 0),
}
const PEER_NAMES: Record<string, string> = { QA500: FUND_NAMES.QA500, QATEC: FUND_NAMES.QATEC, QADIV: FUND_NAMES.QADIV, QAEUR: FUND_NAMES.QAEUR }
/** What the unlisted small companies add to the shared part, and how many names. */
const SMALL: Record<string, [weight: number, names: number]> = { QA500: [round(NOT_LISTED * REST_HOMES.us!), 383], QATEC: [REST.tech, 96], QADIV: [4.1, 88], QAEUR: [5.4, 214] }
const sharedWith = (code: string) => {
  const both = COMPANIES.map((company) => ({ company, own: company.weight, other: OTHER_WEIGHTS[code](company) })).filter((row) => row.other > 0)
  return {
    shared: round(sum(both.map((row) => Math.min(row.own, row.other))) + SMALL[code][0], 1), names: both.length + SMALL[code][1],
    largest: both.sort((a, b) => Math.min(b.own, b.other) - Math.min(a.own, a.other)).slice(0, 11).map(({ company, own, other }) => ({ key: company.code, name: company.name, href: stockHref(company.code), own, other })),
  }
}
const SAVED = ['QAQ', 'QAM', 'QACS', 'QAR', 'QAVD', 'QAFD'].map((code) => COMPANIES.find((company) => company.code === code)!)
const PEERS = Object.keys(OTHER_WEIGHTS)
const pairOf = (a: string, b: string) => round(sum(COMPANIES.map((company) => Math.min(OTHER_WEIGHTS[a](company), OTHER_WEIGHTS[b](company)))) + Math.min(SMALL[a][0], SMALL[b][0]) * 0.3, 1)
const PAIRS: Record<string, number> = {}
for (const a of PEERS) {
  PAIRS[`QAWLD>${a}`] = PAIRS[`${a}>QAWLD`] = sharedWith(a).shared
  for (const b of PEERS) if (a !== b) PAIRS[`${a}>${b}`] = pairOf(a, b)
}
const OVERLAP: OverlapData = {
  own: { key: 'QAWLD', code: 'QAWLD', name: FUND.identity.name },
  peers: [
    ...PEERS.map((code) => ({ key: code, code, name: PEER_NAMES[code], href: stockHref(code), ...sharedWith(code) })),
    {
      key: 'watchlist', code: 'Watchlist', name: 'Watchlist', names: SAVED.length,
      shared: round(sum(SAVED.map((company) => Math.min(company.weight, 100 / SAVED.length))), 1),
      largest: SAVED.map((company) => ({ key: company.code, name: company.name, href: stockHref(company.code), own: company.weight, other: round(100 / SAVED.length) })),
    },
  ],
  pairs: PAIRS,
}

const priced = (key: string, label: string, counts: string, seed: number, through: readonly (readonly [string, number])[], noise: number): PriceMeasure => {
  const series: InstrumentSeries = { key, label, points: monthlySeries('2010-01', { seed, noise, decimals: 1, through }) }
  return { key, label, counts, series, ranges: rangesFor([series], ['5Y', 'All'], RATIO_CHANGE) }
}
const LOSING: InstrumentSeries = { key: 'losing', label: 'At a loss', points: monthlySeries('2010-01', { seed: 509, noise: 0.05, decimals: 1, through: [['2010-01', 7.8], ['2012-01', 4.1], ['2016-02', 6.9], ['2018-06', 4.4], ['2020-09', 11.6], ['2022-06', 6.2], [LAST_MONTH, 5.1]] }) }

/** The table's returns are in the reader's money, as the map's are. */
export const QAWLD_HOLDINGS_IN: Readonly<Record<string, FundHoldings>> = byCurrency((currency) => ({
  past: PAST,
  concentration: { series: CONCENTRATION, lead: { share: LARGEST_TEN, unit: { kind: 'percent', decimals: 0 }, words: 'of the fund in its largest 10' }, actsLike: actsLike(COMPANIES.map((company) => company.weight)), count: FUND_COUNT },
  table: { columns: COMPANY_COLUMNS, rows: rowsIn(currency), count: FUND_COUNT, rest: NOT_LISTED, others: OTHERS.map(({ cells, count, weight }) => ({ cells, count, weight })) },
  overlap: OVERLAP,
  price: {
    measures: [
      priced('earnings', 'Earnings', 'Years of earnings', 501, [['2010-01', 17.8], ['2011-10', 12.6], ['2015-04', 18.4], ['2018-12', 15.1], ['2021-02', 28.9], ['2022-10', 15.8], ['2025-01', 22.6], [LAST_MONTH, 20.8]], 0.018),
      priced('sales', 'Sales', 'Years of sales', 503, [['2010-01', 1.2], ['2011-10', 1], ['2018-01', 1.8], ['2021-11', 2.7], ['2022-10', 1.9], [LAST_MONTH, 2.5]], 0.012),
      priced('cash', 'Free cash flow', 'Years of free cash flow', 507, [['2010-01', 16.2], ['2011-10', 13.4], ['2016-02', 19.8], ['2021-02', 27.4], ['2022-10', 20.2], [LAST_MONTH, 26.3]], 0.02),
    ],
    covered: 93.4, losing: LOSING, losingRanges: rangesFor([LOSING], ['5Y', 'All'], { ...RATE_CHANGE, decimals: 1 }),
  },
}))
export const QAWLD_HOLDINGS = QAWLD_HOLDINGS_IN.USD

/* ---------- Exposure ---------- */

/** The currency of each place. One stage holds both while every place has a currency of its own. */
const MONEY: Partial<Record<PlaceKey, string>> = {
  us: 'US dollar', euro: 'euro', uk: 'pound', japan: 'yen', switzerland: 'franc', denmark: 'krone', taiwan: 'Taiwan dollar', canada: 'Canadian dollar', china: 'yuan',
}
function river(placesOf: (company: { code: string; sector: SectorKey; base?: PlaceKey }) => Partial<Record<PlaceKey, number>>, stage: string, note?: string) {
  const top = COMPANIES.slice(0, 6), flows: RiverFlow[] = []
  const add = (node: string, sector: SectorKey, weight: number, places: Partial<Record<PlaceKey, number>>) => {
    for (const [place, share] of Object.entries(places)) if (share) flows.push({ path: ['fund', node, `s-${sector}`, place], value: (weight * share) / 100 })
  }
  for (const company of COMPANIES) add(top.includes(company) ? company.code : `${company.sector}-rest`, company.sector, company.weight, placesOf(company))
  for (const sector of sectorKeys) add(`${sector}-rest`, sector, REST[sector], placesOf({ code: '', sector }))
  // One flow for each path, whatever the number of companies behind it.
  const paths = new Map<string, RiverFlow>()
  for (const flow of flows) {
    const id = flow.path.join('>'), known = paths.get(id)
    paths.set(id, known ? { ...known, value: known.value + flow.value } : flow)
  }
  const merged = [...paths.values()]
  const through = (key: string) => round(sum(merged.filter((flow) => flow.path.includes(key)).map((flow) => flow.value)))
  const node = (at: string, key: string, name: string, more: Partial<RiverNode> = {}): RiverNode => ({ key, stage: at, name, value: through(key), ...more })
  const places = (Object.keys(PLACES) as PlaceKey[]).filter((key) => through(key) > 0)
  const nodes = [
    node('fund', 'fund', 'QAWLD'),
    ...sectorKeys.flatMap((sector) => [
      ...top.filter((company) => company.sector === sector).map(({ code, name }) => node('company', code, name === 'Qa Fifteen Years of Quarters Inc.' ? 'Qa Fifteen Years' : name, { href: stockHref(code) })),
      node('company', `${sector}-rest`, `Other ${SECTORS[sector].toLowerCase()}`, { kind: 'rest' }),
    ]),
    ...sectorKeys.map((sector) => node('sector', `s-${sector}`, SECTORS[sector])),
    ...places.map((place) => node('country', place, MONEY[place] ? `${PLACES[place]}, ${MONEY[place]}` : PLACES[place], place === 'unknown' ? { kind: 'unknown' } : place === 'other' ? { kind: 'rest' } : { href: placeHref(place) })),
  ]
  const stages: RiverStage[] = [{ key: 'fund', name: 'Fund' }, { key: 'company', name: 'Companies' }, { key: 'sector', name: 'Sectors' }, { key: 'country', name: stage, note }]
  return { stages, nodes, flows: merged }
}
const restHomes = Object.fromEntries(Object.entries(REST_HOMES).map(([key, share]) => [key, share * 100]))

const WEEKS = Array.from({ length: 521 }, (_, index) => new Date(Date.parse(LAST_DAY) - (520 - index) * 7 * 86_400_000).toISOString().slice(0, 10))
const closeOn = (date: string) => PRICE.filter((point) => point.date <= date).at(-1)!.value
const closes = WEEKS.map(closeOn)
const OWN_MOVES = closes.slice(1).map((close, index) => round((close / closes[index] - 1) * 100))
const WEEK_DATES = WEEKS.slice(1)
const deviation = (values: readonly number[]) => {
  const mean = sum(values) / values.length
  return Math.sqrt(sum(values.map((value) => (value - mean) ** 2)) / values.length)
}
/** By the order of the weeks, not their size: one crash week would else speak for the whole window. */
const ranks = (values: readonly number[]) => {
  const order = values.map((value, index) => ({ value, index })).sort((a, b) => a.value - b.value)
  const out: number[] = Array(values.length)
  order.forEach((item, rank) => { out[item.index] = rank })
  return out
}
function together(first: readonly number[], second: readonly number[]): number {
  const a = ranks(first), b = ranks(second)
  const ma = sum(a) / a.length, mb = sum(b) / b.length
  return sum(a.map((value, index) => (value - ma) * (b[index] - mb))) / a.length / (deviation(a) * deviation(b))
}
/** The size of a usual week: a crash would else make every other week look still. */
const own = [...OWN_MOVES].map(Math.abs).sort((a, b) => a - b)[Math.floor(OWN_MOVES.length / 2)] * 1.48
function factor(key: string, name: string, href: string | undefined, axis: ScatterAxis, size: number, seed: number, strength: (share: number) => number): Factor {
  const random = seeded(seed)
  const bell = () => (random() + random() + random() + random() - 2) * Math.sqrt(3)
  const moves = OWN_MOVES.map((move, index) => {
    const link = strength(index / (OWN_MOVES.length - 1))
    return round((link * Math.max(-3, Math.min(3, move / own)) + Math.sqrt(1 - link * link) * bell()) * size)
  })
  const over = (weeks: number) => round(together(moves.slice(-weeks), OWN_MOVES.slice(-weeks)))
  const dates = WEEK_DATES.map((date, index) => ({ date, index })).filter(({ index }) => index >= 51 && (WEEK_DATES.length - 1 - index) % 4 === 0)
  const points = dates.map(({ date, index }) => ({ date, value: round(together(moves.slice(index - 51, index + 1), OWN_MOVES.slice(index - 51, index + 1))) }))
  return {
    key, name, href, axis, moves, link: { '1Y': over(52), '3Y': over(156), '10Y': over(520) },
    through: {
      series: { key, label: name, points },
      range: points.map(({ date, value }) => {
        const z = Math.atanh(value), reach = 1.96 / Math.sqrt(49)
        return { date, low: round(Math.tanh(z - reach)), high: round(Math.tanh(z + reach)) }
      }),
    },
  }
}
const weekly = (label: string, unit: InstrumentUnit = PERCENT): ScatterAxis => ({ label, unit, signed: true })

const YEARS = Array.from({ length: 10 }, (_, index) => 2017 + index)
const endOf = (points: readonly SeriesPoint[], year: number) => points.filter((point) => point.date <= `${year}-12-31`).at(-1)!.value
const yearly = (points: readonly SeriesPoint[], year: number) => (endOf(points, year) / endOf(points, year - 1) - 1) * 100
const LOCAL: ColumnSeries = { key: 'local', name: 'In company currencies' }
function byYear(currency: string): { key: string; label: string; series: ColumnSeries[]; columns: ColumnItem[] }[] {
  const moneys = (year: number) => sum(countries.map(({ key, weight }) => (DOLLARS[key] ? (weight * yearly(DOLLARS[key], year)) / 100 : 0)))
  const local = (year: number) => round(yearly(REINVESTED, year) - moneys(year), 1)
  const columns = (effect: (year: number) => number) => YEARS.map((year) => ({
    key: String(year), label: String(year), values: [local(year), effect(year)], total: round(local(year) + effect(year), 1),
    ...(year === 2026 ? { open: 'to Dec 18' } : {}),
  }))
  const random = seeded(currency === 'EUR' ? 611 : 613)
  return [
    { key: 'plain', label: 'Not hedged', series: [LOCAL, { key: 'currency', name: 'Currency' }], columns: columns((year) => round(yearly(inCurrency(REINVESTED, currency), year) - local(year), 1)) },
    { key: 'hedged', label: 'Hedged share class', series: [LOCAL, { key: 'currency', name: 'Cost of the hedge and what is left' }], columns: columns((year) => round((currency === 'EUR' ? -1.1 : 0.4) * (year < 2022 ? 0.7 : 1) + (random() - 0.5) * 0.8, 1)) },
  ]
}

const hump = (middle: number, wide: number, seed: number) => {
  const random = seeded(seed)
  const raw = Array.from({ length: 28 }, (_, index) => Math.exp(-(((index + 0.5) / 28 - middle) ** 2) / (2 * wide * wide)) * (0.85 + random() * 0.3))
  return raw.map((value) => round((value / sum(raw)) * 100, 1))
}
const TRAITS: TraitStrip[] = [
  { key: 'size', label: 'Size', ends: ['Small', 'Large'], spread: hump(0.34, 0.17, 701), middle: 0.35, middleText: '$9B', places: { QAWLD: { at: 0.78, text: '$168B' }, QAWSM: { at: 0.2, text: '$3B' }, QA500: { at: 0.84, text: '$241B' }, QADIV: { at: 0.66, text: '$74B' } } },
  { key: 'price', label: 'Price to earnings', ends: ['Low', 'High'], spread: hump(0.42, 0.18, 703), middle: 0.43, middleText: '17.2', places: { QAWLD: { at: 0.56, text: latest(QAWLD_HOLDINGS.price.measures[0].series.points).value.toFixed(1) }, QAWSM: { at: 0.39, text: '16.1' }, QA500: { at: 0.65, text: '23.9' }, QADIV: { at: 0.25, text: '12.8' } } },
  { key: 'profit', label: 'Profit on equity', ends: ['Low', 'High'], spread: hump(0.45, 0.15, 705), middle: 0.46, middleText: '11%', places: { QAWLD: { at: 0.68, text: '19%' }, QAWSM: { at: 0.36, text: '8%' }, QA500: { at: 0.76, text: '23%' }, QADIV: { at: 0.58, text: '15%' } } },
  { key: 'growth', label: 'Sales growth, 5 years', ends: ['Shrinking', 'Fast'], spread: hump(0.48, 0.16, 707), middle: 0.48, middleText: '4% a year', places: { QAWLD: { at: 0.57, text: '7% a year' }, QAWSM: { at: 0.6, text: '8% a year' }, QA500: { at: 0.63, text: '9% a year' }, QADIV: { at: 0.41, text: '2% a year' } } },
]

export const QAWLD_EXPOSURE: FundExposure = {
  start: 'QAQ',
  paths: [
    { key: 'earns', label: 'Sales', ...river(({ code, sector }) => earnsOf(code, sector), 'Sales, by currency', 'estimate') },
    { key: 'based', label: 'Home', ...river(({ base }) => (base ? { [base]: 100 } : restHomes), 'Home, by currency') },
  ],
  link: {
    weeks: WEEK_DATES, own: OWN_MOVES, ownAxis: weekly('Fund in the week'),
    windows: [{ key: '1Y', label: '1 year', weeks: 52 }, { key: '3Y', label: '3 years', weeks: 156 }, { key: '10Y', label: '10 years', weeks: 520 }],
    factors: [
      factor('small', 'Smaller companies', undefined, weekly('Smaller companies in the week'), 2.6, 801, (share) => 0.86 - 0.22 * share),
      factor('europe', 'European shares', undefined, weekly('European shares in the week'), 2.3, 803, (share) => 0.78 + 0.1 * Math.sin(share * 5.2)),
      factor('emerging', 'Emerging markets', undefined, weekly('Emerging markets in the week'), 2.4, 805, (share) => (share < 0.5 ? 0.72 : 0.72 - (share - 0.5) * 0.4)),
      factor('japan', 'Japanese shares', boardHref('country', 'japan'), weekly('Japanese shares in the week'), 2.2, 807, (share) => 0.34 + 0.3 * share),
      factor('gold', 'Gold', boardHref('commodity', 'gold'), weekly('Gold in the week'), 2, 809, (share) => -0.12 + 0.45 * share),
      factor('dollar', 'US dollar', boardHref('currency', 'us-dollar'), weekly('Dollar in the week'), 0.9, 811, (share) => -0.28 - 0.3 * Math.sin(share * 3)),
    ],
  },
  currency: byCurrency(byYear),
  traits: { strips: TRAITS, own: { key: 'QAWLD', name: 'QAWLD' }, others: [{ key: 'QA500', name: FUND_NAMES.QA500 }, { key: 'QADIV', name: FUND_NAMES.QADIV }, { key: 'QAWSM', name: 'Qa World Small Companies ETF' }] },
}

/* ---------- Income ---------- */

const PAY_YEARS = Array.from({ length: 20 }, (_, index) => 2007 + index)
const PAY_SERIES: ColumnSeries[] = [['mar', 'March'], ['jun', 'June'], ['sep', 'September'], ['dec', 'December']].map(([key, name]) => ({ key, name }))
const STARTS_FROM = [2007, 2012, 2017, 2022]

/** The dividends its companies pay in a quarter, day by day. The small ones of a week stand together. */
function quarterOf(fromDate: string, toDate: string, label: string, seed: number, paid: SeriesPoint | null, until: string, currency: string): PayoutQuarter {
  const random = seeded(seed)
  const start = Date.parse(fromDate), days = (Date.parse(toDate) - start) / 86_400_000
  const target = paid ? paid.value * 100 : amountIn(53, currency)
  const dayAt = (share: number) => {
    const time = start + Math.round(share * days) * 86_400_000, weekday = new Date(time).getUTCDay()
    return new Date(time + (weekday === 0 ? 1 : weekday === 6 ? 2 : 0) * 86_400_000).toISOString().slice(0, 10)
  }
  const payers = COMPANIES.slice(0, 34).filter((company) => company.sector !== 'tech' || company.weight > 1.8)
  const raw = payers.map((company) => ({ company, size: company.weight * (company.sector === 'energy' ? 1.25 : company.sector === 'tech' ? 0.3 : 0.75) * (0.8 + random() * 0.4), share: 0.03 + random() * 0.9 }))
  const small = Array.from({ length: Math.floor(days / 7) }, (_, week) => ({ week, size: 0.55 + random() * 0.9 }))
  const all = sum(raw.map((item) => item.size)) + sum(small.map((item) => item.size))
  // What the companies pay, before the fund's cost.
  const scale = (target * 1.035) / all
  const sources: PayoutSource[] = [
    ...raw.map(({ company, size, share }) => ({ key: company.code, name: company.name, href: stockHref(company.code), date: dayAt(share), cents: round(size * scale) })),
    ...small.map(({ week, size }) => ({ key: `week-${week}`, name: 'Smaller companies', date: dayAt((week * 7 + 4) / days), cents: round(size * scale), rest: true })),
  ].filter((source) => source.date <= until && source.date <= toDate).sort((a, b) => a.date.localeCompare(b.date))
  let total = 0
  const running = [...new Set(sources.map((source) => source.date))].map((date) => {
    total += sum(sources.filter((source) => source.date === date).map((source) => source.cents))
    return { date, value: round(total) }
  })
  return { key: toDate, label, from: fromDate, to: toDate, sources, running, gathered: running.at(-1)!.value, paid: paid ? { cents: round(paid.value * 100), date: paid.date } : null, ...(paid ? {} : { due: toDate }) }
}
export const PAYMENT_STATES = [{ key: 'full', label: 'Paid', mark: 'full' as const }, { key: 'low', label: 'Lower than a year before', mark: 'low' as const }, { key: 'missed', label: 'Missed', mark: 'missed' as const }]

/** Every amount of the tab in the reader's currency, each payment at the rate of its own day. */
function incomeIn(currency: string): FundIncome {
  const money: InstrumentUnit = { kind: 'money', currency }
  const payouts = inCurrency(PAYOUTS, currency), price = inCurrency(PRICE, currency)
  const paidIn = (year: number) => payouts.filter((payout) => payout.date.startsWith(String(year)))
  const averageIn = (year: number) => {
    const prices = price.filter((point) => point.date.startsWith(String(year)))
    return sum(prices.map((point) => point.value)) / prices.length
  }
  const realPaid = new Map(afterInflation(payouts, currency, '2007-12-15').map((payout) => [payout.date, payout.value]))
  const slots = (year: number, value: (payout: SeriesPoint) => number) => ['03', '06', '09', '12'].map((month) => {
    const payout = paidIn(year).find((item) => item.date.slice(5, 7) === month)
    return payout ? value(payout) : null
  })
  const yearColumns = (scale: (year: number) => number, digits: number, withLine: boolean): ColumnItem[] => PAY_YEARS.map((year) => ({
    key: String(year), label: String(year),
    missing: 'Not paid',
    values: slots(year, (payout) => round(payout.value * scale(year), digits + 1)),
    // From the cents of one share, so that 100 shares are paid a hundred times what one is.
    total: round(round(sum(paidIn(year).map((payout) => payout.value)), 2) * scale(year), digits),
    ...(withLine ? { line: round(sum(paidIn(year).map((payout) => realPaid.get(payout.date)!)) * scale(year), digits) } : {}),
  }))

  const capital = STARTS_FROM.map((year) => {
    const first = price.find((point) => point.date >= `${year}-01-01`)!.date
    let collected = 0, next = payouts.findIndex((payout) => payout.date > first)
    const shown = price.filter((point) => point.date >= first)
    const both = shown.map(({ date, value }) => {
      while (next < payouts.length && payouts[next].date <= date) { collected += payouts[next].value; next += 1 }
      return { date, value: round(value + collected) }
    })
    const step = year < 2012 ? 10 : 5
    const kept = <T,>(points: readonly T[]) => points.filter((_, index) => index === 0 || (points.length - 1 - index) % step === 0)
    return { year, first, series: [{ key: 'both', label: 'With payouts', points: kept(both) }, { key: 'price', label: 'One share', points: kept(shown) }] }
  })
  const paidOn = (month: string) => payouts.find((payout) => payout.date.startsWith(month))!
  const low = (index: number) => index >= 4 && payouts[index].value < payouts[index - 4].value * 0.995
  return {
    currency,
    dividends: { share: 97, year: 2025 },
    yearly: [
      { key: 'share', label: '1 share', unit: money, series: PAY_SERIES, columns: yearColumns(() => 1, 2, true), lineLabel: 'After inflation, in 2007 money' },
      { key: 'hundred', label: '100 shares', unit: money, series: PAY_SERIES, columns: yearColumns(() => 100, 0, true), lineLabel: 'After inflation, in 2007 money' },
      { key: 'price', label: 'Yield', unit: { kind: 'percent', decimals: 2 }, series: PAY_SERIES, columns: yearColumns((year) => 100 / averageIn(year), 2, false), lineLabel: '' },
    ],
    capital: {
      series: capital[0].series,
      ranges: capital.map(({ year, first, series }) => ({
        key: String(year), from: first, series, log: false,
        changes: series.map((line) => ({ series: line.key, value: round((line.points.at(-1)!.value / line.points[0].value - 1) * 100), period: `since ${year}`, ...(line.key === 'price' ? PRICE_ONLY : WITH_PAYOUTS) })),
      })),
    },
    next: {
      today: LAST_DAY,
      quarters: [
        quarterOf('2026-03-17', '2026-06-15', 'Jun 2026', 1001, paidOn('2026-06'), '2026-06-14', currency),
        quarterOf('2026-06-16', '2026-09-15', 'Sep 2026', 1003, paidOn('2026-09'), '2026-09-14', currency),
        quarterOf('2026-09-16', '2026-12-15', 'Dec 2026', 1005, paidOn('2026-12'), '2026-12-14', currency),
        quarterOf('2026-12-16', '2027-03-15', 'Mar 2027', 1007, null, '2027-02-12', currency),
      ],
    },
    record: {
      columns: PAY_YEARS.map((year) => ({ key: String(year), label: String(year), short: `’${String(year).slice(2)}` })),
      rows: ['03', '06', '09', '12'].map((month, quarter) => ({
        key: month, label: ['Mar', 'Jun', 'Sep', 'Dec'][quarter],
        cells: PAY_YEARS.map((year) => {
          const index = payouts.findIndex((payout) => payout.date.startsWith(`${year}-${month}`))
          return index < 0 ? null : { date: payouts[index].date, state: low(index) ? 'low' : 'full', note: `${formatInstrumentValue(payouts[index].value, money).replace(/[\d.,]+/, payouts[index].value.toFixed(3))} a share` }
        }),
      })),
    },
  }
}
export const QAWLD_INCOME = byCurrency(incomeIn)
export const FUND_PAYOUTS = PAYOUTS
