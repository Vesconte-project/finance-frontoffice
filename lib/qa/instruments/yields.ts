import type { BondFund, BondLine, BondRisk, ByChoice, CurveKind, EarningsView, PayingCompany, TermPay, TermRow, YieldEvent, YieldMonth, YieldsCurve, YieldsOverview, YieldsStocks } from '../../instruments/bonds'
import type { CurveLine, CurveSnapshot, CurveTerm } from '../../instruments/charts-time'
import type { DotRow } from '../../instruments/charts-rows'
import type { InstrumentFact, InstrumentIdentity, InstrumentSeries, InstrumentUnit, SeriesPoint } from '../../instruments/view'
import { withViewParam, type ViewChoice } from '../../view-params'
import { boardHref } from './board'
import { extraOver, HOMES, nameOf, NEIGHBOURS, POLICY, REAL, SPREADS, TERMS, US, worldYields, yieldOn, type TermKey } from './bonds'
import { COMPANIES, FUND_NAMES, SECTORS, seedOf, stockHref, type SectorKey } from './companies'
import { binsOf, changeOver, latest, rangeOver, rangesFor, RATE_CHANGE, STATISTIC_CHANGE, trendOver } from './derive'
import { INFLATION_12M } from './economy'
import { LAST_DAY, monthlySeries, seeded } from './seed'
import { byDate, byKey, lastDays, monthEnds, round, valueOn } from './sums'

/** US government bonds: every number is invented and follows from `bonds.ts`. */

/** Yields are published to two decimals. */
export const YIELD: InstrumentUnit = { kind: 'percent', decimals: 2 }
export const MATURITIES = ['2y', '5y', '10y', '30y'] as const
type Maturity = (typeof MATURITIES)[number]
const labelOf = (key: Maturity) => `${key.replace('y', '')}-year`
const RANGES = ['1Y', '5Y', '10Y', 'All'] as const
/** Half of a long line's points where the eye cannot tell; a monthly line keeps all. */
const lighter = (points: readonly SeriesPoint[]) => (points.length < 1000 ? points : points.filter((point, index) => point.date >= '2025' || index % 2 === 0))
const line = (key: string, label: string, points: readonly SeriesPoint[], ranges: readonly (typeof RANGES)[number][] = RANGES): BondLine => {
  const series = { key, label, points: lighter(points) }
  return { key, label, series, ranges: rangesFor([series], ranges, RATE_CHANGE) }
}
const minus = (long: readonly SeriesPoint[], short: readonly SeriesPoint[]) => long.map((point, index) => ({ date: point.date, value: round(point.value - short[index].value) }))

/* ---------- The band ---------- */

export const MATURITY_VIEW: ViewChoice = { param: 'maturity', label: 'Maturity', defaultValue: '10y', options: MATURITIES.map((value) => ({ value, label: labelOf(value) })) }
export const NEIGHBOUR_OPTIONS = NEIGHBOURS.map((key) => ({ key, label: nameOf(key) }))
const said = (key: Maturity): Pick<InstrumentIdentity, 'value' | 'change'> => ({
  value: { value: latest(US[key]).value, unit: YIELD, lead: `${labelOf(key)} yield`, dateLabel: 'Close', date: LAST_DAY },
  change: changeOver(US[key], '1D', RATE_CHANGE),
})
export const IDENTITY: InstrumentIdentity = {
  kind: 'yields', name: 'US government bonds', code: null, line: 'Yield, a year', ...said('10y'),
  views: MATURITIES.map((maturity) => ({ for: { maturity }, ...said(maturity) })),
}

/* ---------- Overview ---------- */

const SLOPES = { '10y-2y': minus(US['10y'], US['2y']), '10y-3m': minus(US['10y'], US['3m']) }
const EXTRA = byKey(NEIGHBOURS, (place) => byKey(MATURITIES, (term) => extraOver(place, term)))
/** When the state next sells bonds of each length. */
const NEXT_AUCTION: Record<Maturity, string> = { '2y': '2026-12-22', '5y': '2026-12-23', '10y': '2027-01-12', '30y': '2027-01-14' }
const TEN_YEARS_AGO = '2016-12-18'
/** What stands beside the band for one maturity: how it compares with another term, prices, its own past and Germany. */
const factsOf = (term: Maturity): InstrumentFact[] => {
  const now = latest(US[term]).value, name = labelOf(term), beside: Maturity = term === '10y' ? '2y' : '10y'
  const near: TermKey = term === '2y' ? '3m' : '2y', months = lastDays(US[term]).filter(({ date }) => date > TEN_YEARS_AGO)
  return [
    { key: 'beside', label: labelOf(beside), value: { number: latest(US[beside]).value, unit: YIELD } },
    { key: 'slope', label: `${name} minus ${near === '3m' ? '3-month' : '2-year'}`, value: { number: round(now - latest(US[near]).value), unit: { kind: 'points' }, signed: 'neutral' } },
    // Bonds that follow prices are sold for five years and longer.
    ...(term === '2y' ? [] : [{ key: 'real', label: `${name} after inflation`, value: { number: latest(REAL[term]).value, unit: YIELD } }]),
    { key: 'place', label: 'Months with lower yields', value: { number: Math.round((months.filter(({ value }) => value < now).length / months.length) * 100), unit: { kind: 'percent', decimals: 0 } }, note: 'last 10 years' },
    { key: 'extra', label: `${name}, US minus Germany`, value: { number: latest(EXTRA.germany[term]).value, unit: { kind: 'points' }, signed: 'neutral' } },
    { key: 'auction', label: `Next ${name} auction`, value: { date: NEXT_AUCTION[term] } },
  ]
}
const WEEK_AGO = '2026-12-11'
const PAY: TermPay[] = TERMS.filter(([key]) => ['3m', '1y', '2y', '5y', '10y', '30y'].includes(key)).map(([key, label, name]) => {
  const now = latest(US[key]).value
  return { key, label, name, earns: round(now * 10), week: round(now - valueOn(US[key], WEEK_AGO)), month: changeOver(US[key], '1M', RATE_CHANGE)!.value }
})

/** Another country's yields, opened on the length of time chosen here. */
const placeHref = ({ key, group }: { key: string; group: string }, term: string) => {
  const href = group === 'us' ? undefined : boardHref('yields', key)
  return href && withViewParam(href, 'maturity', term === '10y' ? null : term)
}
const EVENTS: readonly Omit<YieldEvent, 'key'>[] = [
  { date: '2026-10-01', kind: 'release', name: 'Factory survey' }, { date: '2026-10-02', kind: 'release', name: 'Jobs' }, { date: '2026-10-13', kind: 'auction', name: '10-year auction' }, { date: '2026-10-14', kind: 'release', name: 'Inflation', href: boardHref('macro', 'us-inflation') }, { date: '2026-10-15', kind: 'auction', name: '30-year auction' }, { date: '2026-10-16', kind: 'release', name: 'Retail sales' }, { date: '2026-10-27', kind: 'auction', name: '5-year auction' }, { date: '2026-10-28', kind: 'decision', name: 'Fed decision', href: boardHref('central-bank', 'federal-reserve') },
  { date: '2026-11-02', kind: 'release', name: 'Factory survey' }, { date: '2026-11-06', kind: 'release', name: 'Jobs' }, { date: '2026-11-10', kind: 'auction', name: '10-year auction' }, { date: '2026-11-12', kind: 'release', name: 'Inflation', href: boardHref('macro', 'us-inflation') }, { date: '2026-11-13', kind: 'auction', name: '30-year auction' }, { date: '2026-11-17', kind: 'release', name: 'Retail sales' }, { date: '2026-11-24', kind: 'auction', name: '5-year auction' },
  { date: '2026-12-01', kind: 'release', name: 'Factory survey' }, { date: '2026-12-04', kind: 'release', name: 'Jobs' }, { date: '2026-12-08', kind: 'auction', name: '10-year auction' }, { date: '2026-12-09', kind: 'decision', name: 'Fed decision', href: boardHref('central-bank', 'federal-reserve') }, { date: '2026-12-10', kind: 'release', name: 'Inflation', href: boardHref('macro', 'us-inflation') }, { date: '2026-12-11', kind: 'auction', name: '30-year auction' }, { date: '2026-12-15', kind: 'release', name: 'Retail sales' },
]
const month = (key: string, label: string): YieldMonth => {
  const days = US['10y'].filter((point) => point.date.startsWith(key)).map((point) => point.date)
  const changes = byKey(MATURITIES, (term) => US[term].flatMap((point, index) => (point.date.startsWith(key) ? [round(point.value - US[term][index - 1].value)] : [])))
  return {
    key, label, days, changes,
    total: byKey(MATURITIES, (term) => round(valueOn(US[term], days[days.length - 1]) - US[term].filter((point) => point.date < days[0]).at(-1)!.value)),
    events: EVENTS.filter((event) => event.date.startsWith(key)).map((event) => ({ ...event, key: `${event.date}-${event.name}` })),
  }
}
export const MONTHS = [month('2026-10', 'October'), month('2026-11', 'November'), month('2026-12', 'December')]

export const OVERVIEW: YieldsOverview = {
  facts: byKey(MATURITIES, factsOf),
  pay: PAY,
  maturities: MATURITIES.map((key) => line(key, labelOf(key), US[key])),
  policy: { key: 'policy', label: 'Fed rate', points: lighter(POLICY), draw: 'steps' },
  inflation: { key: 'headline', label: 'Inflation', points: INFLATION_12M.filter(({ date }) => date >= '1990') },
  slopes: [line('10y-2y', '10-year minus 2-year', SLOPES['10y-2y']), line('10y-3m', '10-year minus 3-month', SLOPES['10y-3m'])],
  places: byKey(MATURITIES, (term) => worldYields(term).map((place) => ({ ...place, href: placeHref(place, term) }))),
  groups: [{ key: 'all', label: 'All' }, { key: 'euro', label: 'Euro area' }, { key: 'europe', label: 'Other Europe' }, { key: 'other', label: 'Asia, Canada' }],
  homes: HOMES,
  extra: byKey(NEIGHBOURS, (place) => byKey(MATURITIES, (term) => line(`${place}-${term}`, `US minus ${nameOf(place)}`, EXTRA[place][term], ['5Y', '10Y', 'All']))),
  months: MONTHS,
  connections: [
    { key: 'fed', kind: 'central-bank', name: 'Federal Reserve', href: boardHref('central-bank', 'federal-reserve'), basis: 'sets the shortest rate' },
    { key: 'cpi', kind: 'macro', name: 'US inflation', href: boardHref('macro', 'us-inflation'), basis: 'what a fixed yield loses to', ...trendOver(INFLATION_12M, '1Y', STATISTIC_CHANGE) },
    { key: 'credit', kind: 'credit', name: 'US corporate bonds', href: boardHref('credit', 'united-states'), basis: 'extra yield, safer companies', ...trendOver(SPREADS.investment, '1Y', RATE_CHANGE) },
    { key: 'us', kind: 'country', name: 'United States', href: boardHref('country', 'united-states'), basis: 'the borrower' },
    { key: 'dollar', kind: 'currency', name: 'US dollar', href: boardHref('currency', 'us-dollar'), basis: 'all of them pay in it' },
    { key: 'qabnd', kind: 'fund', name: FUND_NAMES.QABND, href: boardHref('fund', 'qabnd'), basis: '45.6% of it is lent here' },
  ],
}

/* ---------- Curve ---------- */

const termOf = ([key, label, name, at]: (typeof TERMS)[number]): CurveTerm => ({ key, label, name, at })
const ENDS = lastDays(US['10y']).map((point) => point.date)
const snapshots = (curve: Partial<Record<TermKey, readonly SeriesPoint[]>>, dates: readonly string[]): CurveSnapshot[] => {
  const by = Object.entries(curve).map(([key, points]) => [key, new Map(points.map((point) => [point.date, point.value]))] as const)
  return dates.map((date) => ({ date, values: Object.fromEntries(by.map(([key, values]) => [key, values.get(date) ?? null])) }))
}
const QUARTERS = ENDS.filter((date) => date === LAST_DAY || ['03', '06', '09', '12'].includes(date.slice(5, 7)))
const PAST = [['1M', 'A month ago', '2026-11-18'], ['1Y', 'A year ago', '2025-12-18'], ['5Y', '5 years ago', '2021-12-17'], ['2007', 'Before 2008', '2007-06-29']] as const
const kind = (key: string, label: string, curve: Partial<Record<TermKey, readonly SeriesPoint[]>>, first: string): CurveKind => ({
  key, label,
  terms: TERMS.filter(([term]) => curve[term]).map(termOf),
  history: snapshots(curve, ENDS.filter((date) => date >= first)),
  past: PAST.map(([past, words, date]): CurveLine => ({ key: past, label: words, ...snapshots(curve, [date])[0] })),
})
const nominal = kind('nominal', 'Before inflation', US, '1990')
const ROWS = [...TERMS].reverse()

/** Price of 100 that pays `coupon` a year, `years` from its end, when the market asks for `asked`. */
function priceOf(coupon: number, years: number, asked: number): number {
  let price = 100 / (1 + asked / 100) ** years
  for (let year = years; year > 0; year -= 1) price += (coupon * Math.min(1, year)) / (1 + asked / 100) ** year
  return price
}
const LONG = TERMS.filter(([, , , years]) => years >= 2)
/** The rise that leaves an owner with nothing after `held` years, for a bond bought at 100 today. */
function cushion(term: TermKey, years: number, held: number): number {
  const paid = latest(US[term]).value
  let low = 0, high = 60
  for (let round = 0; round < 50; round += 1) {
    const middle = (low + high) / 2
    if (paid * held + priceOf(paid, years - held, paid + middle) - 100 > 0) low = middle
    else high = middle
  }
  return round((low + high) / 2)
}
const risks = (from: number, value: (term: TermKey, years: number) => number): BondRisk[] => LONG.filter(([, , , years]) => years > from).map(([key, label, name, years]) => ({ term: label, name, value: value(key, years) }))

const forward = (date: string): CurveLine['values'] => Object.fromEntries(Array.from({ length: 9 }, (_, index) => {
  const years = index + 1, near = 1 + yieldOn(date, years) / 100, far = 1 + yieldOn(date, years + 1) / 100
  return [String(years), round((far ** (years + 1) / near ** years - 1) * 100)]
}))
const FORWARD_NOW: CurveLine = { key: 'now', label: 'Last close', date: LAST_DAY, values: forward(LAST_DAY) }

export const CURVE: YieldsCurve = {
  kinds: [nominal, kind('real', 'After inflation', REAL, '1999-02')],
  field: {
    terms: ROWS.map(termOf),
    dates: QUARTERS,
    curves: snapshots(US, QUARTERS),
    opens: '2007-06-29',
    measures: [
      { key: 'yield', label: 'Yield', unit: YIELD, signed: false, rows: ROWS.map(([key]) => QUARTERS.map((date) => valueOn(US[key], date))) },
      { key: 'gap', label: 'Gap to the 10-year', unit: { kind: 'points' }, signed: true, rows: ROWS.map(([key]) => QUARTERS.map((date) => round(valueOn(US[key], date) - valueOn(US['10y'], date)))) },
    ],
  },
  cushion: { '1': risks(1, (term, years) => cushion(term, years, 1)), '3': risks(3, (term, years) => cushion(term, years, 3)) },
  fall: byKey(['0.5', '1', '2'] as const, (size) => risks(0, (term, years) => { const paid = latest(US[term]).value; return round(priceOf(paid, years, paid + Number(size)) - 100, 1) })),
  forwards: {
    terms: Array.from({ length: 9 }, (_, index) => ({ key: String(index + 1), label: `${index + 1}`, name: `For the year that starts in ${index + 1} year${index ? 's' : ''}`, at: index + 1 })),
    now: FORWARD_NOW,
    past: PAST.map(([key, label, date]) => ({ key, label, date, values: forward(date) })),
    today: latest(US['1y']).value,
  },
  terms: TERMS.map(([key, , name]): TermRow => {
    const { low, high, position } = rangeOver(US[key], '10Y', YIELD)
    const by = (period: '1D' | '1M' | '1Y') => changeOver(US[key], period, RATE_CHANGE)!.value
    return { key, name, yield: latest(US[key]).value, day: by('1D'), month: by('1M'), year: by('1Y'), low, high, position }
  }),
}

/* ---------- Stocks ---------- */

const NAMES: Record<string, string> = { all: 'All companies', ...SECTORS }
const EARNED: Record<string, { seed: number; through: [string, number][]; ahead: number }> = {
  all: { seed: 2001, ahead: 0.6, through: [['1990-01', 6.8], ['1994-12', 6.4], ['2000-03', 3.4], ['2002-03', 3], ['2007-06', 5.8], ['2009-03', 7.4], ['2011-09', 7.9], ['2016-06', 4.9], ['2018-12', 5.9], ['2020-12', 3.2], ['2022-09', 5.7], ['2026-11', 4]] },
  tech: { seed: 2003, ahead: 0.7, through: [['1990-01', 6], ['1994-12', 5.4], ['2000-03', 1.4], ['2003-01', 2.2], ['2009-03', 6.6], ['2013-01', 7.2], ['2018-12', 5.2], ['2021-12', 2.9], ['2022-10', 4.4], ['2026-11', 2.7]] },
  finance: { seed: 2011, ahead: 0.5, through: [['1990-01', 11], ['1998-06', 5.2], ['2000-03', 7.8], ['2007-02', 8.6], ['2009-06', 2.2], ['2011-09', 10.6], ['2018-12', 10.2], ['2020-12', 6.1], ['2022-10', 10], ['2026-11', 7.4]] },
  energy: { seed: 2017, ahead: 0.2, through: [['1990-01', 7.4], ['1998-12', 4.4], ['2006-06', 10.4], ['2009-03', 9], ['2011-09', 11.4], ['2016-02', 1.2], ['2018-12', 7.4], ['2020-10', 0.6], ['2022-10', 14.6], ['2026-11', 8.1]] },
  utilities: { seed: 2027, ahead: 0.4, through: [['1990-01', 8.6], ['2000-03', 7.6], ['2003-01', 9.8], ['2007-06', 5.6], ['2009-03', 9.4], ['2016-06', 4.6], ['2021-12', 4.6], ['2026-11', 5.3]] },
}
const tenByMonth = byDate(monthEnds(US['10y']))
const monthly = (points: readonly SeriesPoint[]) => monthEnds(points).filter(({ date }) => date <= '2026-11')
const NOMINAL: InstrumentSeries = { key: 'nominal', label: '10-year yield', points: monthly(US['10y']) }
const REAL_TEN: InstrumentSeries = { key: 'real', label: '10-year after inflation', points: monthly(REAL['10y']) }
const earningsOf = (key: string, expected: boolean): EarningsView => {
  const { seed, through, ahead } = EARNED[key]
  const points = monthlySeries('1990-01', { seed, noise: 0.05, memory: 0.85, through }).map((point) => ({ date: point.date, value: round(point.value + (expected ? ahead : 0)) }))
  const earnings: InstrumentSeries = { key: 'earnings', label: 'Profit from shares', points }
  const gaps = points.map((point) => round(point.value - tenByMonth.get(point.date)!)), gap = gaps[gaps.length - 1]
  return { earnings, ranges: rangesFor([earnings], ['5Y', '10Y', '20Y', 'All'], RATE_CHANGE), gap, gapDate: points[points.length - 1].date, against: tenByMonth.get(points[points.length - 1].date)!, gapPlace: `higher in ${Math.round((gaps.filter((value) => value > gap).length / gaps.length) * 100)}% of months since 1990` }
}

const LINKED: [string, number][] = [['1991-01', 0.42], ['1995-06', 0.55], ['1997-10', 0.3], ['1998-12', -0.25], ['2000-06', 0.1], ['2003-03', -0.55], ['2006-06', 0], ['2009-01', -0.45], ['2012-06', -0.68], ['2015-01', -0.4], ['2018-02', -0.2], ['2020-04', -0.55], ['2021-06', -0.1], ['2022-12', 0.45], ['2024-01', 0.62], ['2025-06', 0.2], ['2026-11', 0.12]]
const LINK_BY = { '2y': 0.72, '10y': 1, '30y': 1.08 } as const
const linkOf = (years: 1 | 3, term: keyof typeof LINK_BY, shift: number): BondLine => {
  const raw = monthlySeries('1991-01', { seed: 2063 + shift, noise: 0.1, absolute: true, decimals: 3, memory: 0.88, through: LINKED })
  const points = raw.map((point, index) => {
    const seen = raw.slice(Math.max(0, index - (years === 3 ? 24 : 0)), index + 1)
    return { date: point.date, value: round(Math.max(-0.92, Math.min(0.92, (seen.reduce((sum, item) => sum + item.value, 0) / seen.length) * LINK_BY[term]))) }
  })
  return { ...line(`link-${years}-${term}`, `${labelOf(term)} bonds and shares`, points, ['10Y', 'All']), ranges: [] }
}
/** The stretches in which prices rose more than 4% a year. */
const HIGH = (() => {
  const spans: { from: string; to: string; label: string }[] = []
  let open: string | null = null
  const points = INFLATION_12M.filter(({ date }) => date >= '1991')
  points.forEach((point, index) => {
    if (point.value > 4 && !open) open = point.date
    if (open && (point.value <= 4 || index === points.length - 1)) { spans.push({ from: open, to: point.date, label: 'Inflation above 4%' }); open = null }
  })
  return spans
})()

/** A sector's usual move, percent, when yields jump one of their biggest days. */
const FEELS: Record<SectorKey, number> = { finance: 1.15, energy: 0.75, industry: 0.1, media: -0.45, shops: -0.55, health: -0.35, tech: -1.05, utilities: -1.7 }
const YIELDS = [['2y', '2-year', 0.9, 0.19], ['10y', '10-year', 1, 0.17], ['real', 'After inflation', 1.25, 0.15]] as const
const jumpsOf = (side: 1 | -1, [key, , strength, size]: (typeof YIELDS)[number]) => {
  const random = seeded(2081 + side * 7 + seedOf(key))
  const rows = (Object.keys(FEELS) as SectorKey[]).map((sector) => {
    const day = round(FEELS[sector] * strength * side * (0.85 + random() * 0.3), 1), after = round(day * (0.2 + random() * 1.3) + (random() - 0.35) * 0.9, 1)
    return { key: sector, label: SECTORS[sector], day, after }
  }).sort((a, b) => b.day - a.day)
  return {
    days: 25, since: Number((key === 'real' ? REAL['10y'] : US[key])[0].date.slice(0, 4)), size: round(size * side * (side < 0 ? 0.96 : 1)),
    rows: rows.map(({ key: sector, label, day, after }): DotRow => ({ key: sector, label, marks: [{ key: 'day', label: 'Same day', value: day, look: 'measureDot' }, { key: 'after', label: '20 days later', value: after, look: 'ring' }] })),
  }
}

const PAYS: Record<SectorKey, readonly [dividend: number, cash: number]> = { tech: [0.8, 3.1], finance: [3.1, 5.8], health: [1.9, 4.6], industry: [2, 4.2], shops: [2.2, 4.4], media: [2.5, 5.2], energy: [4.5, 7.6], utilities: [4.2, 3.2] }
const PAYING: PayingCompany[] = COMPANIES.map(({ code, name, sector, weight }) => {
  const random = seeded(seedOf(code) + 31)
  const [dividend, cash] = PAYS[sector]
  const none = random() < (sector === 'tech' ? 0.38 : 0.06)
  return { key: code, name, href: stockHref(code), size: Math.round(weight * 62) * 1e9, sector: SECTORS[sector], values: { dividend: none ? 0 : round(dividend * (0.45 + random() * 1.15), 1), cash: round(Math.max(0.1, cash * (0.4 + random() * 1.25)), 1) } }
})
const PAY_YIELDS = byKey(MATURITIES, (term) => latest(US[term]).value)
const payingOf = (measure: string) => PAYING.map(({ values }) => values[measure]).filter((value) => value > 0)

const fund = (code: string, name: string, from: number, to: number, band: string, cost: number, share: number): BondFund => ({
  key: code, name, href: code === 'QABND' ? boardHref('fund', 'qabnd') : stockHref(code), from, to, band, cost, share, yield: round(yieldOn(LAST_DAY, (from + to) / 2) - (band === 'all' ? 0.1 : 0) + (share < 60 ? 0.42 : 0)),
})

export const STOCKS: YieldsStocks = {
  sectors: Object.keys(EARNED).map((key) => ({ key, label: NAMES[key] })),
  earnings: byKey(Object.keys(EARNED), (key) => ({ past: earningsOf(key, false), expected: earningsOf(key, true) })) as ByChoice<ByChoice<EarningsView>>,
  nominal: NOMINAL,
  real: REAL_TEN,
  link: { '1': byKey(['2y', '10y', '30y'] as const, (term) => linkOf(1, term, 0)), '3': byKey(['2y', '10y', '30y'] as const, (term) => linkOf(3, term, 0)) },
  highInflation: HIGH,
  jumps: { up: Object.fromEntries(YIELDS.map((item) => [item[0], jumpsOf(1, item)])), down: Object.fromEntries(YIELDS.map((item) => [item[0], jumpsOf(-1, item)])) },
  paying: {
    bins: byKey(['dividend', 'cash'] as const, (measure) => byKey(MATURITIES, (term) => binsOf(payingOf(measure), 0.5, PAY_YIELDS[term], 'above', 0))),
    none: byKey(['dividend', 'cash'] as const, (measure) => PAYING.length - payingOf(measure).length),
    yields: PAY_YIELDS,
    above: byKey(['dividend', 'cash'] as const, (measure) => byKey(MATURITIES, (term) => PAYING.filter(({ values }) => values[measure] > PAY_YIELDS[term]).length)),
    counted: PAYING.length,
    companies: PAYING,
  },
  funds: [
    fund('QASHT', 'Qa Short Bond ETF', 1, 3, 'short', 0.04, 98), fund('QABIL', 'Qa Treasury Bill ETF', 0, 1, 'short', 0.09, 100), fund('QAMID', 'Qa Middle Treasury ETF', 3, 10, 'middle', 0.05, 100),
    fund('QATEN', 'Qa Ten-Year Treasury ETF', 7, 10, 'middle', 0.15, 100), fund('QALNG', 'Qa Long Bond ETF', 20, 30, 'long', 0.15, 99), fund('QASTR', 'Qa Longest Treasury ETF', 25, 30, 'long', 0.1, 100),
    fund('QAGOV', FUND_NAMES.QAGOV, 1, 30, 'all', 0.05, 94), { ...fund('QABND', FUND_NAMES.QABND, 1, 30, 'all', 0.03, 45.6), yield: 4.5 },
  ],
}
