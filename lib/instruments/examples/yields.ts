import type { BondFund, BondLine, BondRisk, ByChoice, CurveKind, EarningsView, PayingCompany, TermPay, TermRow, YieldEvent, YieldMonth, YieldsCurve, YieldsOverview, YieldsStocks } from '../bonds'
import type { CurveLine, CurveSnapshot, CurveTerm } from '../charts-time'
import type { DotRow } from '../charts-rows'
import type { StudyMeasure, StudyView } from '../study'
import type { Connection, InstrumentIdentity, InstrumentSeries, InstrumentUnit, SeriesPoint } from '../view'
import { withViewParam, type ViewChoice } from '../../view-params'
import { pageHref } from './open'
import { extraOver, HOMES, nameOf, NEIGHBOURS, POLICY, REAL, TERMS, US, worldYields, yieldBeside, yieldOn, type Neighbour, type TermKey } from './bonds'
import { COMPANIES, FUND_NAMES, SECTORS, seedOf, type SectorKey } from './companies'
import { SHORT_NAMES, countriesView, YEAR_ENDS } from './countries'
import { dollarYears, OWN_MARKETS } from './country'
import { binsOf, changeOver, latest, rangeOver, rangesFor, RATE_CHANGE, standing, trendOver, madeLink } from './derive'
import { INFLATION_12M, jobsDay } from './economy'
import { LAST_DAY, monthlySeries, seeded } from './seed'
import { byDate, byKey, lastDays, monthEnds, round, valueOn } from './sums'
import type { TabChoices } from '../../view-params'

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

const EXTRA = byKey(NEIGHBOURS, (place) => byKey(MATURITIES, (term) => extraOver(place, term)))
/** When the state next sells bonds of each length, where that is announced: days are only known about a week ahead. */
const NEXT_AUCTION: Partial<Record<Maturity, string>> = { '2y': '2026-12-22', '5y': '2026-12-23' }
/** What moved US yields, on the day it became known. */
const HAPPENED: readonly (readonly [date: string, label: string])[] = [
  ['1994-02-04', 'Surprise rate rise'], ['1998-08-17', 'Russia defaults'], ['2008-09-15', 'Banking crisis'], ['2010-11-03', 'Fed adds more bonds'], ['2013-05-22', 'Fed to add fewer bonds'], ['2020-03-16', 'Rate cut to zero'],
  ['2022-03-16', 'First rate rise'], ['2023-03-10', 'Bank failures'], ['2024-09-18', 'First rate cut'], ['2025-04-03', 'US tariffs'],
]
const GAP: InstrumentUnit = { kind: 'points' }
/** What a long bond pays above short ones renewed one after the other: the 10-year's, and each term's part of it. */
const PREMIUM = monthlySeries('1990-01', { seed: 2101, noise: 0.09, absolute: true, decimals: 3, through: [['1990-01', 2.1], ['1994-11', 2.3], ['1998-10', 0.9], ['2000-12', 0.6], ['2004-06', 1.6], ['2007-01', 0.1], ['2009-06', 1.9], ['2012-07', -0.4], ['2013-12', 0.9], ['2016-07', -0.6], ['2018-10', 0], ['2020-07', -1.1], ['2022-06', 0.1], ['2023-10', 0.5], ['2024-09', -0.1], ['2025-05', 0.7], ['2026-11', 0.6]] })
const PREMIUM_PART: Record<Maturity, number> = { '2y': 0.25, '5y': 0.6, '10y': 1, '30y': 1.4 }
const WORLD = countriesView('USD', OWN_MARKETS, dollarYears('USD'))
/** By year, as the Countries page says it; the last is September's. */
const INTEREST: SeriesPoint[] = WORLD.rows.find((row) => row.key === 'united-states')!.history.interest.map((value, index, all) => ({ date: index === all.length - 1 ? '2026-09' : YEAR_ENDS[index].slice(0, 7), value: value! }))
const inflationIn = byDate(INFLATION_12M)

/** The readings a yield of one length is studied by. */
function measuresOf(term: Maturity): StudyMeasure[] {
  const name = labelOf(term), years = `${term.replace('y', '')} years`, near = term === '2y' ? '3m' : '2y'
  const read = (measure: Omit<StudyMeasure, 'place' | 'usual'>): StudyMeasure => ({ ...measure, ...standing(measure.points) })
  // Bonds that follow prices are sold for five years and longer: a 2-year yield is set against prices so far.
  const against = term === '2y'
    ? [read({ key: 'real', label: 'After inflation', name: `${name} yield minus inflation`, unit: YIELD, points: monthEnds(US[term]).flatMap(({ date, value }) => (inflationIn.has(date) ? [{ date, value: round(value - inflationIn.get(date)!) }] : [])) })]
    : [read({ key: 'real', label: 'After inflation', name: `${name} yield after inflation`, unit: YIELD, points: lighter(REAL[term]) })]
  const priced = term === '2y' ? [] : [read({ key: 'expected', label: 'Future inflation', name: `Inflation priced in, ${years}`, unit: YIELD, points: lighter(minus(US[term].filter(({ date }) => date >= REAL[term][0].date), REAL[term])) })]
  return [
    ...against,
    read({ key: 'slope', label: 'Slope', name: `${name} minus ${near === '3m' ? '3-month' : '2-year'} yield`, unit: GAP, points: lighter(minus(US[term], US[near])) }),
    ...priced,
    read({ key: 'policy', label: 'Policy rate', name: 'Federal Reserve', href: pageHref('central-bank', 'federal-reserve'), unit: YIELD, draw: 'steps', points: lighter(POLICY) }),
    read({ key: 'premium', label: 'Term premium', name: `Extra yield for lending ${years}`, unit: GAP, points: PREMIUM.map(({ date, value }) => ({ date, value: round(value * PREMIUM_PART[term]) })) }),
    read({ key: 'interest', label: 'Interest cost', name: 'Interest, share of state income', unit: { kind: 'percent' }, draw: 'steps', points: INTEREST }),
  ]
}
const studyOf = (term: Maturity): StudyView => {
  const { series, ranges } = line(term, labelOf(term), US[term])
  return { series: [series], unit: YIELD, ranges, marks: HAPPENED.map(([date, label]) => ({ key: date, date, label })), next: [...(NEXT_AUCTION[term] ? [{ label: `${labelOf(term)} auction`, date: NEXT_AUCTION[term] }] : []), { label: 'US jobs report', date: jobsDay('2027-01') }].sort((a, b) => a.date.localeCompare(b.date))[0], measures: measuresOf(term), usualLabel: 'Usual range, 20 years' }
}

/** How closely two monthly lines moved over their last 12 months, −1 to 1. */
function tieOver(one: readonly SeriesPoint[], other: readonly SeriesPoint[]): number {
  const moves = (points: readonly SeriesPoint[]) => { const year = points.slice(-13), all = year.slice(1).map((point, index) => point.value - year[index].value), middle = all.reduce((sum, move) => sum + move, 0) / all.length; return all.map((move) => move - middle) }
  const a = moves(one), b = moves(other), together = (x: readonly number[], y: readonly number[]) => x.reduce((sum, move, index) => sum + move * y[index], 0)
  return round(together(a, b) / Math.sqrt(together(a, a) * together(b, b)), 1)
}
/** Other governments' bonds: why each is there, and how closely its yields moved with the US ones over a year. Null where the page holds the yields: it is then measured. */
const AROUND: readonly (readonly [key: string, group: string, basis: string, tie: number | null])[] = [
  ['canada', 'Americas', 'trades most with the US', 0.8], ['mexico', 'Americas', 'priced on top of US yields', 0.5], ['brazil', 'Americas', 'borrows at higher yields', 0.3],
  ['united-kingdom', 'Europe', 'bought by the same investors', null], ['germany', 'Europe', 'the euro area’s safest bond', null], ['france', 'Europe', 'follows German yields', 0.5], ['italy', 'Europe', 'pays more than Germany', 0.4], ['spain', 'Europe', 'pays more than Germany', 0.4], ['switzerland', 'Europe', 'bought in times of stress', 0.3],
  ['australia', 'Asia and Pacific', 'pays close to US yields', 0.7], ['new-zealand', 'Asia and Pacific', 'follows Australian yields', 0.6], ['south-korea', 'Asia and Pacific', 'sells much to the US', 0.6], ['japan', 'Asia and Pacific', 'the largest foreign lender', null], ['india', 'Asia and Pacific', 'held mostly at home', 0.2],
]
/** A short yield moves more than a long one. */
const MOVES: Record<Maturity, number> = { '2y': 1.2, '5y': 1.1, '10y': 1, '30y': 0.85 }
const connectionsOf = (term: Maturity): Connection[] => AROUND.map(([key, group, basis, typed], index) => {
  const row = WORLD.rows.find((item) => item.key === key)!, [before, now] = row.history.tenYear.slice(-2), months = lastDays(US[term]), ours = byDate(months)
  const own = (NEIGHBOURS as readonly string[]).includes(key) ? EXTRA[key as Neighbour][term].map(({ date, value }) => ({ date, value: round(ours.get(date)! - value) })) : null
  const tie = own ? tieOver(months, own) : typed!, { mini, change } = own ? trendOver(own, '1Y', RATE_CHANGE) : yieldBeside(US[term], tie, round((now! - before!) * MOVES[term]), 2201 + index * 7)
  return { key, kind: 'yields', name: row.name, ...(SHORT_NAMES[key] && { short: SHORT_NAMES[key] }), group, href: placeHref({ key, group }, term), basis, link: madeLink(tie, AROUND.length, 60), mini, change: { ...change, period: `${change.period}, ${labelOf(term)}` } }
})
const WEEK_AGO = '2026-12-11'
const PAY: TermPay[] = TERMS.filter(([key]) => ['3m', '1y', '2y', '5y', '10y', '30y'].includes(key)).map(([key, label, name]) => {
  const now = latest(US[key]).value
  return { key, label, name, earns: round(now * 10), week: round(now - valueOn(US[key], WEEK_AGO)), month: changeOver(US[key], '1M', RATE_CHANGE)!.value }
})

/** Another country's yields, opened on the length of time chosen here. */
const placeHref = ({ key, group }: { key: string; group: string }, term: string) => {
  const href = group === 'us' ? undefined : pageHref('yields', key)
  return href && withViewParam(href, 'maturity', term === '10y' ? null : term)
}
const EVENTS: readonly Omit<YieldEvent, 'key'>[] = [
  { date: '2026-10-01', kind: 'release', name: 'Factory survey' }, { date: '2026-10-02', kind: 'release', name: 'Jobs' }, { date: '2026-10-13', kind: 'auction', name: '10-year auction' }, { date: '2026-10-14', kind: 'release', name: 'Inflation' }, { date: '2026-10-15', kind: 'auction', name: '30-year auction' }, { date: '2026-10-16', kind: 'release', name: 'Retail sales' }, { date: '2026-10-27', kind: 'auction', name: '5-year auction' }, { date: '2026-10-28', kind: 'decision', name: 'Fed decision', href: pageHref('central-bank', 'federal-reserve') },
  { date: '2026-11-02', kind: 'release', name: 'Factory survey' }, { date: '2026-11-06', kind: 'release', name: 'Jobs' }, { date: '2026-11-10', kind: 'auction', name: '10-year auction' }, { date: '2026-11-12', kind: 'release', name: 'Inflation' }, { date: '2026-11-13', kind: 'auction', name: '30-year auction' }, { date: '2026-11-17', kind: 'release', name: 'Retail sales' }, { date: '2026-11-24', kind: 'auction', name: '5-year auction' },
  { date: '2026-12-01', kind: 'release', name: 'Factory survey' }, { date: '2026-12-04', kind: 'release', name: 'Jobs' }, { date: '2026-12-08', kind: 'auction', name: '10-year auction' }, { date: '2026-12-09', kind: 'decision', name: 'Fed decision', href: pageHref('central-bank', 'federal-reserve') }, { date: '2026-12-10', kind: 'release', name: 'Inflation' }, { date: '2026-12-11', kind: 'auction', name: '30-year auction' }, { date: '2026-12-15', kind: 'release', name: 'Retail sales' },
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
  studies: byKey(MATURITIES, studyOf),
  pay: PAY,
  places: byKey(MATURITIES, (term) => worldYields(term).map((place) => ({ ...place, href: placeHref(place, term) }))),
  groups: [{ key: 'all', label: 'All' }, { key: 'euro', label: 'Euro area' }, { key: 'europe', label: 'Other Europe' }, { key: 'other', label: 'Asia, Canada' }],
  homes: HOMES,
  extra: byKey(NEIGHBOURS, (place) => byKey(MATURITIES, (term) => line(`${place}-${term}`, `US minus ${nameOf(place)}`, EXTRA[place][term], ['5Y', '10Y', 'All']))),
  months: MONTHS,
  connections: byKey(MATURITIES, connectionsOf),
  lastYear: byKey(MATURITIES, (term) => trendOver(US[term], '1Y', RATE_CHANGE).mini),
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

/** The first and the last of the years that one rate is for. */
const STRETCHES = [[1, 1], [2, 2], [3, 3], [4, 5], [6, 7], [8, 10]] as const
const impliedOn = (key: string, label: string, date: string, rates: readonly number[]): CurveLine => ({ key, label, date, values: Object.fromEntries(rates.map((rate, index) => [String(STRETCHES[index][1]), rate])) })
const PAST_RATES: ByChoice<readonly number[]> = { '1M': [3.62, 3.41, 3.55, 3.86, 4.31, 4.78], '1Y': [4.18, 3.92, 3.97, 4.12, 4.4, 4.71], '5Y': [0.32, 0.94, 1.38, 1.66, 1.89, 2.04], '2007': [4.96, 4.88, 4.97, 5.06, 5.17, 5.29] }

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
  implied: {
    terms: STRETCHES.map(([from, to]) => ({ key: String(to), label: from === to ? `${to}` : `${from}–${to}`, name: from === to ? `Year ${to}` : `Years ${from} to ${to}`, at: from - 1, to })),
    now: impliedOn('now', 'Last close', LAST_DAY, [3.58, 3.36, 3.52, 3.83, 4.35, 4.86]),
    past: PAST.map(([key, label, date]) => impliedOn(key, label, date, PAST_RATES[key])),
  },
  terms: TERMS.map(([key, , name]): TermRow => {
    const { low, high, position } = rangeOver(US[key], '10Y', YIELD)
    const by = (period: '1D' | '1M' | '1Y') => changeOver(US[key], period, RATE_CHANGE)!.value
    return { key, name, yield: latest(US[key]).value, day: by('1D'), month: by('1M'), year: by('1Y'), range: { low, high, position } }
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
  return { key: code, name, size: Math.round(weight * 62) * 1e9, sector: SECTORS[sector], values: { dividend: none ? 0 : round(dividend * (0.45 + random() * 1.15), 1), cash: round(Math.max(0.1, cash * (0.4 + random() * 1.25)), 1) } }
})
const PAY_YIELDS = byKey(MATURITIES, (term) => latest(US[term]).value)
const payingOf = (measure: string) => PAYING.map(({ values }) => values[measure]).filter((value) => value > 0)

const fund = (code: string, name: string, from: number, to: number, band: string, cost: number, share: number): BondFund => ({
  key: code, name, from, to, band, cost, share, yield: round(yieldOn(LAST_DAY, (from + to) / 2) - (band === 'all' ? 0.1 : 0) + (share < 60 ? 0.42 : 0)),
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

export const YIELDS_CHOICES: TabChoices = { overview: [MATURITY_VIEW] }
