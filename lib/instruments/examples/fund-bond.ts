import type { ColumnItem } from '../charts-rows'
import type { SplitPart, TreemapGroup } from '../charts'
import type { DotItem, MemberColumn, MemberOthers, MemberRow } from '../charts-funds'
import type { FundHoldings, FundOverview, MoveGrouping } from '../fund'
import type { StudyView } from '../study'
import type { InstrumentSeries, InstrumentUnit, SeriesPoint } from '../view'
import { pageHref, stockHref } from './open'
import { FUND_NAMES } from './companies'
import { fallsOf, latest, PRICE_ONLY, rangesFor, RATE_CHANGE, standing } from './derive'
import { SPREADS, US, yieldOn } from './bonds'
import { PERIODS, similarIn } from './fund'
import { EURO_PRICE } from './prices'
import { readerQuote } from './reader-money'
import { actsLike, begunTogether, byCurrency, changeSince, gapThrough, happened, inCurrency, indexOf, inMoney, NEXT_PAYOUT, rangeStart, returnIn } from './fund-views'
import { LAST_DAY, LAST_MONTH, monthlySeries, seeded, withPayouts } from './seed'
import { allot, monthEnds, round, sum, valueOn } from './sums'
import { dollarChoice } from '../view-choices'
import type { TabChoices } from '../../view-params'

/** One invented bond fund, Qa US Bond ETF: the same page, led by when its bonds fall due. Its yield and its
 * price both come from the US curve of bonds.ts: where yields rose, its price fell. */

const PERCENT: InstrumentUnit = { kind: 'percent' }
const EXACT: InstrumentUnit = { kind: 'percent', decimals: 2 }
const COUNT = 10_842
/* ---------- The bonds ---------- */

const GRADES = ['AAA', 'AA', 'A', 'BBB'].map((key) => ({ key, name: key }))
type Kind = 'government' | 'mortgages' | 'companies' | 'others'
const KINDS: Record<Kind, readonly [name: string, weight: number]> = { government: ['US government', 45.6], mortgages: ['Mortgages', 24.8], companies: ['Companies', 24.1], others: ['Other governments', 5.5] }
type Issuer = readonly [key: string, name: string, kind: Kind, grade: string, weight: number, href?: string]
const ISSUERS: readonly Issuer[] = [
  ['ust', 'US Treasury', 'government', 'AA', 45.6, pageHref('yields', 'united-states')],
  ['qafm', 'Qa Family Mortgage Agency', 'mortgages', 'AA', 11.2], ['qahl', 'Qa Home Loan Agency', 'mortgages', 'AA', 8.1], ['qagh', 'Qa Government Housing', 'mortgages', 'AA', 5.5],
  ['QAMI', 'Qa Mutual Insurance', 'companies', 'A', 1.4, stockHref('QAMI')], ['QACS', 'Qa Cloud Systems', 'companies', 'AAA', 1.2, stockHref('QACS')], ['QAR', 'Qa Rail', 'companies', 'A', 1.1, stockHref('QAR')],
  ['QACN', 'Qa Card Network', 'companies', 'AA', 0.9, stockHref('QACN')], ['QAPN', 'Qa Pharma Nord', 'companies', 'A', 0.9, stockHref('QAPN')], ['QAMN', 'Qa Mobile Networks', 'companies', 'BBB', 0.8, stockHref('QAMN')],
  ['QAPL', 'Qa Pipelines', 'companies', 'BBB', 0.7, stockHref('QAPL')], ['QAGD', 'Qa Grid', 'companies', 'BBB', 0.7, stockHref('QAGD')],
  ['ca', 'Canada', 'others', 'AAA', 1.6, pageHref('country', 'canada')], ['wb', 'Qa Development Bank', 'others', 'AAA', 1.3], ['mx', 'Mexico', 'others', 'BBB', 0.6, pageHref('country', 'mexico')],
]
const kinds = Object.keys(KINDS) as Kind[]
const restOf = (kind: Kind) => round(KINDS[kind][1] - sum(ISSUERS.filter((issuer) => issuer[2] === kind).map((issuer) => issuer[4])))
/* ---------- Yields, and the prices that follow them ---------- */

/** The curve on a day, or on the last one before it that it is known on. */
const CURVE_DAYS = new Set(US['10y'].map((point) => point.date))
const curveOn = (date: string, years: number) => yieldOn(CURVE_DAYS.has(date) ? date : [...CURVE_DAYS].filter((day) => day <= date).at(-1)!, years)
/** The Treasury's bonds by when they fall due: their weight, the years they stand at on the curve, and what a point more takes from their price, percent. */
const DUE_PARTS = [['1 to 3 years', 13.1, 2, 1.9], ['3 to 5 years', 10.2, 4, 3.7], ['5 to 10 years', 11.9, 7, 6], ['10 to 20 years', 4.3, 15, 10.5], ['Over 20 years', 6.1, 26, 16]] as const
/** The same for the other kinds, with what they pay above the Treasury, in points. */
const OTHER_PARTS: Record<Exclude<Kind, 'government'>, { years: number; falls: number; extra: (date: string) => number }> = {
  mortgages: { years: 6, falls: 5.8, extra: () => 0.75 }, companies: { years: 7, falls: 6.7, extra: (date) => valueOn(SPREADS.investment, date) }, others: { years: 5, falls: 5, extra: () => 0.35 },
}
type Part = { kind: Kind; weight: number; falls: number; yieldOn: (date: string) => number; /** What it pays above the Treasury. */ extraOn?: (date: string) => number }
const PARTS: readonly Part[] = [
  ...DUE_PARTS.map(([, weight, years, falls]): Part => ({ kind: 'government', weight, falls, yieldOn: (date) => curveOn(date, years) })),
  ...(Object.keys(OTHER_PARTS) as (keyof typeof OTHER_PARTS)[]).map((kind): Part => ({ kind, weight: KINDS[kind][1], falls: OTHER_PARTS[kind].falls, extraOn: OTHER_PARTS[kind].extra, yieldOn: (date) => curveOn(date, OTHER_PARTS[kind].years) + OTHER_PARTS[kind].extra(date) })),
]
/** What a point more on every yield takes from its price, percent. */
const DURATION = round(sum(PARTS.map((part) => part.weight * part.falls)) / 100, 1)
/** Its close on the last day, US dollars. */
const CLOSE = 73.4
/** The days the curve is known on, with the yield of all its bonds and how far their price stands from today's. */
const KNOWN = US['10y'].filter((point) => point.date >= '2007-12-28').map(({ date }) => ({
  time: Date.parse(date), date, yield: sum(PARTS.map((part) => part.weight * part.yieldOn(date))) / 100, extra: sum(PARTS.map((part) => part.weight * (part.extraOn?.(date) ?? 0))) / 100, off: -sum(PARTS.map((part) => part.weight * part.falls * (part.yieldOn(date) - part.yieldOn(LAST_DAY)))) / 10_000,
}))
/** Every weekday since 2008; between two days the curve is known on, along a straight line. */
export const BOND_FUND_PRICE: SeriesPoint[] = (() => {
  let at = 0
  return EURO_PRICE.filter((point) => point.date >= '2008-01-02').map(({ date }) => {
    const time = Date.parse(date)
    while (at < KNOWN.length - 2 && KNOWN[at + 1].time < time) at += 1
    const [a, b] = [KNOWN[at], KNOWN[at + 1]], share = (time - a.time) / (b.time - a.time)
    return { date, value: round(CLOSE * Math.exp(a.off + (b.off - a.off) * share)) }
  })
})()
const PRICE = BOND_FUND_PRICE
const { reinvested: REINVESTED } = withPayouts(PRICE, 3.7)
/** The year's prices of a fund of other bonds, each with its yield and what a point more takes from its price: US dollars, 100 on the last day. */
export const pricedBy = (falls: number, yieldOf: (date: string) => number): SeriesPoint[] =>
  KNOWN.filter(({ date }) => date >= YEAR_AGO).map(({ date }) => ({ date, value: round(100 * Math.exp((-falls * (yieldOf(date) - yieldOf(LAST_DAY))) / 100), 4) }))
/** How a part's price moved with its yield since a date, percent. */
const moved = (part: Pick<Part, 'falls' | 'yieldOn'>, from: string) => (Math.exp((-part.falls * (part.yieldOn(LAST_DAY) - part.yieldOn(from))) / 100) - 1) * 100
/** What each kind's bonds gave of the fund's price, percent of the fund. */
const gaveOf = (kind: Kind, from: string) => sum(PARTS.filter((part) => part.kind === kind).map((part) => (part.weight * moved(part, from)) / 100))

const YEAR_AGO = rangeStart('1Y', PRICE[0].date)
const YEAR = { total: changeSince(REINVESTED, YEAR_AGO) }
/** Returns moved up or down together until, by weight, they give `whole`. */
const around = (items: readonly { weight: number }[], whole: number, own: readonly number[]): number[] => {
  const off = whole - sum(items.map((item, index) => item.weight * own[index])) / sum(items.map((item) => item.weight))
  return own.map((value) => value + off)
}
/** A part's year with interest: what it yielded a year ago and what its yield has done to its price since. */
const yearOf = (part: Pick<Part, 'falls' | 'yieldOn'>) => part.yieldOn(YEAR_AGO) + moved(part, YEAR_AGO)
/** Every bond's return on the page is made around its kind's, so that together they return what the fund did. */
const KIND_YEAR = Object.fromEntries(around(PARTS, YEAR.total, PARTS.map(yearOf)).reduce((all, back, index) => {
  const { kind, weight } = PARTS[index]
  return all.set(kind, (all.get(kind) ?? 0) + (back * weight) / KINDS[kind][1])
}, new Map<Kind, number>())) as Record<Kind, number>
/** A bond that falls due in so many years, off the Treasury's curve. */
const dueIn = (years: number) => ({ falls: Math.min(18, years * 0.72), yieldOn: (date: string) => curveOn(date, years) })
/** Every borrower in it, and those not listed by kind. */
const BORROWERS = 962
const UNLISTED: Partial<Record<Kind, number>> = { companies: 881, others: BORROWERS - ISSUERS.length - 881 }
const insideIn = (currency: string): TreemapGroup[] => kinds.map((kind) => {
  const random = seeded(1190 + kinds.indexOf(kind))
  // Each with its own year. The Treasury is one borrower: its bonds are told apart by when they fall due.
  const parts: readonly (readonly [back: number, member: TreemapGroup['members'][number]])[] = kind === 'government'
    ? DUE_PARTS.map(([name, weight], index) => [yearOf(PARTS[index]), { key: name, name, weight, href: pageHref('yields', 'united-states') }])
    : ISSUERS.filter((issuer) => issuer[2] === kind).map(([key, name, , , weight, href]) => [yearOf(dueIn(5 + random() * 4)), { key, name, weight, href, ...(key.startsWith('QA') ? { code: key } : {}) }])
  const all = [...parts, ...(restOf(kind) > 0 ? [[yearOf(dueIn(7)), { key: `${kind}-rest`, name: 'Others', weight: restOf(kind), kind: 'rest', count: UNLISTED[kind] }] as const] : [])]
  const members = all.map(([, member]) => member), backs = around(members, KIND_YEAR[kind], all.map(([back]) => back))
  const reader = (change: number) => round(returnIn(change, YEAR_AGO, currency), 1)
  return { key: kind, name: KINDS[kind][0], weight: KINDS[kind][1], change: reader(KIND_YEAR[kind]), members: members.map((member, index) => ({ ...member, change: reader(backs[index]) })) }
})

/** By the year they fall due and by grade, on each report's date. */
const GRADE_MIX: Record<string, number> = { AAA: 0.052, AA: 0.734, A: 0.115, BBB: 0.099 }
const REPORTS = [...Array.from({ length: 21 }, (_, index) => new Date(Date.UTC(2021, 9 + index * 3, 0)).toISOString().slice(0, 10)).filter((date) => date < LAST_DAY), LAST_DAY]
const DUE = Array.from({ length: 35 }, (_, index) => 2022 + index)
const LADDER = REPORTS.map((date, frame) => {
  const today = Number(date.slice(0, 4)) + Number(date.slice(5, 7)) / 12
  const random = seeded(1200)
  const raw = DUE.map((year) => {
    const away = year + 0.5 - today, own = 0.82 + random() * 0.36
    if (away < 0.9 || away > 30.2) return 0
    // Many short bonds, the ten-year notes, then the thirty-year ones; few between them.
    return own * (Math.exp(-away / 5.4) * 11 + 1.7 * Math.exp(-((away - 9.4) ** 2) / 1.6) + (away > 15 ? 0.75 + 0.035 * (away - 15) : 0) + 0.12)
  })
  const total = sum(raw)
  const columns: ColumnItem[] = DUE.map((year, index) => {
    const whole = (raw[index] / total) * 100, away = year - today
    const mix = { ...GRADE_MIX, BBB: GRADE_MIX.BBB * (away > 11 && away < 20 ? 0.4 : 1.1), A: GRADE_MIX.A * (0.9 + frame * 0.004) }
    const all = sum(Object.values(mix))
    const values = GRADES.map((grade) => round((whole * mix[grade.key as keyof typeof mix]) / all))
    return { key: String(year), label: String(year), name: `Due in ${year}`, values, total: round(sum(values)) }
  })
  // Each report begins at its own first year: a bond leaves the index in its last one.
  return { date, columns: columns.filter((column) => column.total! > 0) }
})

/* ---------- Overview ---------- */

const monthly = (of: (day: (typeof KNOWN)[number]) => number) => monthEnds(KNOWN.map((day) => ({ date: day.date, value: round(of(day)) }))).filter((point) => point.date >= '2008-01' && point.date <= LAST_MONTH)
const YIELD: InstrumentSeries = { key: 'yield', label: 'Yield to the end', points: monthly((day) => day.yield) }

/** Its index, and what the fund returned a year less than it. */
const INDEX = indexOf(REINVESTED, [[2008, 0.16], [2011, 0.12], [2014, 0.13], [2017, 0.07], [2020, 0.08], [2022, 0.04], [2024, 0.05], [2027, 0.04]])
const GAP = gapThrough(REINVESTED, INDEX)
const LINES: InstrumentSeries[] = [{ key: 'return', label: 'QABND', points: REINVESTED }, { key: 'index', label: 'Qa US Bond Index', points: INDEX }]

/** Percent of the whole fund in each stretch of years, its other borrowers' bonds with the Treasury's. */
const ALL_DUE = [19, 17, 43, 9.5, 11.5]

/** Interest, then what each part's price did: a bond's price follows how far off it falls due. */
function movesIn(currency: string): MoveGrouping[] {
  const group = (key: string, label: string, parts: readonly (readonly [key: string, name: string, gave: (from: string) => number, href?: string])[]): MoveGrouping => ({
    key, label, byPeriod: Object.fromEntries(PERIODS.map((period) => {
      const from = period.key === '1D' ? '2026-12-17' : rangeStart(period.key, PRICE[0].date)
      const total = round(changeSince(inCurrency(REINVESTED, currency), from)), inDollars = round(changeSince(REINVESTED, from)), price = round(changeSince(PRICE, from))
      const rows: SplitPart[] = parts.map(([id, name, gave, href]) => ({ key: id, name, value: round(gave(from)), href }))
      // What rounding and time leave stays with the largest.
      const most = rows.reduce((best, row, index) => (Math.abs(row.value) > Math.abs(rows[best].value) ? index : best), 0)
      rows[most] = { ...rows[most], value: round(price - sum(rows.filter((_, index) => index !== most).map((row) => row.value))) }
      const interest = round(inDollars - price), rate = round(total - inDollars)
      return [period.key, {
        parts: [...(interest > 0 ? [{ key: 'interest', name: 'Interest paid', value: interest }] : []), ...rows, ...(currency === 'USD' ? [] : [{ key: 'currency', name: 'Currency', value: rate }])],
        total: { name: 'With payouts', value: total },
      }]
    })),
  })
  return [
    group('kind', 'Borrower', [['government', 'US government bonds', (from) => gaveOf('government', from), pageHref('yields', 'united-states')], ['mortgages', 'Mortgages', (from) => gaveOf('mortgages', from)], ['companies', 'Company bonds', (from) => gaveOf('companies', from), pageHref('credit', 'united-states')], ['others', 'Other governments', (from) => gaveOf('others', from)]]),
    group('due', 'Years to go', DUE_PARTS.map(([name], index) => [String(index), name, (from: string) => (ALL_DUE[index] * moved(PARTS[index], from)) / 100] as const)),
  ]
}

const SIZE = 96_800_000_000
const MEASURES: FundOverview['similar'][string]['measures'] = [
  { key: 'cost', label: 'Yearly cost', unit: EXACT, from: 0, to: 0.4 },
  { key: 'size', label: 'Size', unit: { kind: 'money-compact', currency: 'USD' }, from: 0, to: 130_000_000_000 },
  { key: 'gap', label: 'Gap to index a year', unit: { kind: 'points' }, signed: true, from: -0.4, to: 0.1 },
]
const peer = (code: string, name: string, cost: number, size: number, gap: number): DotItem => ({ key: code, code, name, href: stockHref(code), values: [cost, size, gap] })
const converted = (currency: string) =>
  readerQuote({ counts: 'price', points: PRICE, own: 'USD', reader: currency, convert: (own, reader) => inCurrency(own, reader), period: '1D', style: PRICE_ONLY })

const SIMILAR: FundOverview['similar'][string] = {
  measures: MEASURES, own: { key: 'QABND', code: 'QABND', name: FUND_NAMES.QABND, values: [0.03, SIZE, latest(GAP).value] },
  others: [
    peer('QATOT', 'Qa Total Bond ETF', 0.03, 121_000_000_000, -0.04), peer('QAGOV', FUND_NAMES.QAGOV, 0.05, 31_200_000_000, -0.07), peer('QACRP', 'Qa Company Bond ETF', 0.14, 28_400_000_000, -0.19),
    peer('QACOR', 'Qa Core Income ETF', 0.36, 9_700_000_000, 0.04), peer('QASHT', 'Qa Short Bond ETF', 0.04, 22_600_000_000, -0.05), peer('QALNG', 'Qa Long Bond ETF', 0.15, 41_300_000_000, -0.16),
  ],
  shown: 3,
}
/* ---------- Holdings ---------- */

const COLUMNS: MemberColumn[] = [
  { key: 'coupon', label: 'Coupon', unit: EXACT },
  { key: 'before', label: 'A year ago', unit: EXACT },
  { key: 'return', label: 'With interest, 1 year', unit: PERCENT, signed: 'price' },
  { key: 'grade', label: 'Grade', filter: true },
  { key: 'kind', label: 'Borrower', filter: true },
]
const ROWS: MemberRow[] = (() => {
  const random = seeded(1301)
  const made: { kind: Kind; own: number; row: MemberRow }[] = []
  for (let index = 0; index < 90; index += 1) {
    const issuer = index % 3 === 0 ? ISSUERS[4 + (index / 3) % 8] : index % 3 === 1 ? ISSUERS[1 + Math.floor(index / 3) % 3] : ISSUERS[0]
    const [key, name, kind, grade, , href] = issuer
    const due = 2028 + Math.floor(random() ** 1.6 * 28), away = due - 2026
    const coupon = kind === 'government' ? [0.625, 1.25, 1.875, 2.875, 3.875, 4.25, 4.625][Math.floor(random() * 7)] : round(2 + Math.floor(random() * 16) * 0.25)
    const isNew = random() < 0.14
    const weight = round((kind === 'government' ? 0.44 : kind === 'mortgages' ? 0.35 : 0.12) * (0.55 + random() * 0.6))
    // The date is what tells two bonds of one borrower apart: no two share a name.
    const month = Math.floor(random() * 4), named = (turn: number) => `${name} ${coupon}%, due ${['Feb', 'May', 'Aug', 'Nov'][(month + turn) % 4]} ${due}`
    const title = [0, 1, 2, 3].map(named).find((item) => !made.some((bond) => bond.row.name === item))!
    made.push({ kind, own: yearOf(dueIn(away)) + (coupon - 3) * 0.05 + (random() - 0.5) * 0.2, row: {
      key: `${key}-${index}`, name: title, href, weight,
      cells: { coupon, before: isNew ? null : round(weight * (0.85 + random() * 0.3)), grade, kind: KINDS[kind][0] },
      ...(isNew ? { missing: 'Issued since' } : {}),
    } })
  }
  return kinds.flatMap((kind) => {
    const own = made.filter((bond) => bond.kind === kind), backs = around(own.map((bond) => bond.row), KIND_YEAR[kind], own.map((bond) => bond.own))
    return own.map(({ row }, index): MemberRow => ({ ...row, cells: { ...row.cells, return: round(backs[index], 1) } }))
  }).sort((a, b) => b.weight - a.weight)
})()

/** The ten largest borrowers together. */
const TEN = round(sum(ISSUERS.map((issuer) => issuer[4]).sort((a, b) => b - a).slice(0, 10)), 1)
/** A share through time that ends at today's, the one the map and the table say. */
const line = (key: string, label: string, seed: number, start: number, middle: number, end: number): InstrumentSeries => ({ key, label, points: monthlySeries('2016-12', { seed, noise: 0.008, decimals: 1, through: [['2016-12', start], ['2020-06', middle], [LAST_MONTH, end]] }).map((point) => (point.date === LAST_MONTH ? { ...point, value: end } : point)) })
const COUPON: InstrumentSeries = { key: 'coupon', label: 'Average coupon', points: monthlySeries('2008-01', { seed: 1403, absolute: true, noise: 0.02, decimals: 2, through: [['2008-01', 5.2], ['2013-01', 3.6], ['2021-06', 2.6], [LAST_MONTH, 3.7]] }) }

/** Every bond by borrower and grade, percent of the fund; the grades add up to `GRADE_MIX`. */
const BY_GRADE: Record<Kind, Record<string, number>> = {
  government: { AA: 45.6 }, mortgages: { AA: 24.8 }, companies: { AAA: 1.8, AA: 2.4, A: 10.8, BBB: 9.1 }, others: { AAA: 3.4, AA: 0.6, A: 0.7, BBB: 0.8 },
}
/** How many bonds each kind of borrower has in it, in parts of a hundred. */
const BONDS_OF: Record<Kind, number> = { government: 3, mortgages: 41, companies: 49, others: 7 }
const OTHERS: MemberOthers[] = (() => {
  const cells = kinds.flatMap((kind) => Object.entries(BY_GRADE[kind]).map(([grade, weight]) => {
    const listed = ROWS.filter((row) => row.cells.kind === KINDS[kind][0] && row.cells.grade === grade)
    return { cells: { kind: KINDS[kind][0], grade }, listed: listed.length, weight: round(weight - sum(listed.map((row) => row.weight))), bonds: (BONDS_OF[kind] * weight) / KINDS[kind][1] }
  }))
  const counts = allot(COUNT, cells.map((cell) => cell.bonds))
  return cells.map(({ cells, listed, weight }, index) => ({ cells, count: counts[index] - listed, weight }))
})()

export const QABND_HOLDINGS: FundHoldings = {
  ladder: { grades: GRADES, frames: LADDER, max: Math.ceil(Math.max(...LADDER.flatMap((frame) => frame.columns.map((column) => column.total ?? 0)))) },
  concentration: {
    series: [line('one', 'US Treasury', 1505, 36.4, 38.7, ISSUERS[0][4]), line('ten', 'Largest 10 borrowers', 1501, 73.2, 74.6, TEN), line('fifty', 'Largest 50', 1503, 82.6, 83.8, 85.4)],
    lead: { share: ISSUERS[0][4], unit: PERCENT, words: 'of the fund lent to the US Treasury' },
    actsLike: actsLike(ISSUERS.map((issuer) => issuer[4])), count: BORROWERS,
  },
  table: { columns: COLUMNS, rows: ROWS, count: COUNT, rest: round(100 - sum(ROWS.map((row) => row.weight))), others: OTHERS },
  overlap: {
    own: { key: 'QABND', code: 'QABND', name: FUND_NAMES.QABND },
    peers: ([['QATOT', 'Qa Total Bond ETF', 81.3, 8204], ['QAGOV', FUND_NAMES.QAGOV, 43.9, 311], ['QACRP', 'Qa Company Bond ETF', 17.6, 2471]] as const).map(([code, name, shared, names], order) => ({
      key: code, code, name, href: stockHref(code), shared, names,
      largest: ROWS.filter((row) => (code === 'QAGOV' ? row.cells.kind === 'US government' : code === 'QACRP' ? row.cells.kind === 'Companies' : true)).slice(0, 9).map((row) => ({ key: row.key, name: row.name, href: row.href, own: row.weight, other: round(row.weight * [0.92, 2.2, 3.9][order]) })),
    })),
    pairs: { 'QABND>QATOT': 81.3, 'QATOT>QABND': 81.3, 'QABND>QAGOV': 43.9, 'QAGOV>QABND': 43.9, 'QABND>QACRP': 17.6, 'QACRP>QABND': 17.6, 'QATOT>QAGOV': 41.2, 'QAGOV>QATOT': 41.2, 'QATOT>QACRP': 19.3, 'QACRP>QATOT': 19.3, 'QAGOV>QACRP': 0, 'QACRP>QAGOV': 0 },
  },
  price: { measures: [{ key: 'yield', label: 'Yield', counts: 'A year, if held to the end', series: YIELD, ranges: rangesFor([YIELD, COUPON], ['5Y', 'All'], RATE_CHANGE) }], covered: 100, losing: COUPON },
}
/** By the currency its bonds' returns are read in. */
export const QABND_HOLDINGS_IN = byCurrency((currency): FundHoldings => ({
  ...QABND_HOLDINGS,
  table: { ...QABND_HOLDINGS.table, rows: ROWS.map((row) => ({ ...row, cells: { ...row.cells, return: round(returnIn(row.cells.return as number, YEAR_AGO, currency), 1) } })) },
}))

/* ---------- The first chapter ---------- */

const EXTRA = monthly((day) => day.extra), TREASURY = QABND_HOLDINGS.concentration.series.find((line) => line.key === 'one')!.points
/** What a point more on every yield took from its price, by the bonds its index held then. */
const FALLS_BY = monthlySeries('2008-01', { seed: 1409, absolute: true, noise: 0.07, decimals: 1, through: [['2008-01', 4.5], ['2009-06', 4], ['2013-06', 5.4], ['2016-08', 5.6], ['2018-11', 5.8], ['2021-08', 6.7], ['2023-10', 6.1], [LAST_MONTH, DURATION]] })
  .map((point) => (point.date === LAST_MONTH ? { ...point, value: DURATION } : point))
const holdingsHref = pageHref('fund', 'qabnd', 'holdings')
/** Its return beside its index's, and the readings a bond fund is studied by. */
function studyIn(currency: string): StudyView {
  const below = fallsOf(inCurrency(REINVESTED, currency)).points
  return {
    ...begunTogether(LINES.map((line) => ({ ...line, points: inCurrency(line.points, currency) })), 'with payouts'), unit: { kind: 'money', currency },
    marks: happened('crisis', 'fewer', 'lockdowns', 'rise', 'cut', 'tariffs'), next: { label: 'Payout', date: NEXT_PAYOUT }, usualLabel: 'Usual range, 20 years',
    measures: [
      { key: 'yield', label: 'Yield', name: 'Yield a year, held to the end', href: holdingsHref, unit: EXACT, points: YIELD.points, draw: 'steps', ...standing(YIELD.points) },
      { key: 'duration', label: 'Duration', name: 'Fall in price if yields rise 1 point', unit: PERCENT, points: FALLS_BY, draw: 'steps', ...standing(FALLS_BY) },
      { key: 'extra', label: 'Extra yield', name: 'Yield above US government bonds as long', href: pageHref('credit', 'united-states'), unit: { kind: 'points' }, points: EXTRA, draw: 'steps', ...standing(EXTRA) },
      { key: 'treasury', label: 'US Treasury', name: 'Weight lent to the US Treasury', href: holdingsHref, unit: PERCENT, points: TREASURY, draw: 'steps', ...standing(TREASURY) },
      { key: 'below', label: 'Below high', name: 'Below the last high, with payouts', unit: PERCENT, points: below, ...standing(below) },
      { key: 'gap', label: 'Gap to index', name: 'Return less the index, a year over 5 years', unit: { kind: 'points' }, points: GAP, ...standing(GAP) },
    ],
  }
}

export const QABND: FundOverview = {
  identity: { kind: 'fund', name: FUND_NAMES.QABND, code: 'QABND', line: 'ETF', lineEnd: 'follows the Qa US Bond Index', ...converted('USD'), views: [{ for: { currency: 'EUR' }, ...converted('EUR') }] },
  study: byCurrency(studyIn),
  moves: byCurrency(movesIn),
  periods: PERIODS,
  // Bonds return little in their own money, and nearly the same: the full shade begins where the largest of them stand.
  inside: byCurrency((currency) => ({ date: LAST_DAY, groups: insideIn(currency), period: `in 1 year, with interest${inMoney(currency)}`, strong: currency === 'USD' ? 5 : 15 })),
  similar: byCurrency((currency) => similarIn(SIMILAR, currency)),
}

export const QABND_CHOICES: TabChoices = { overview: [dollarChoice(['EUR'])] }
