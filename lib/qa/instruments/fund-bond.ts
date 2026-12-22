import type { ColumnItem } from '../../instruments/charts-rows'
import type { SplitPart, TreemapGroup } from '../../instruments/charts'
import type { DotItem, MemberColumn, MemberOthers, MemberRow } from '../../instruments/charts-funds'
import type { FundHoldings, FundOverview, MoveGrouping } from '../../instruments/fund'
import type { InstrumentFact, InstrumentSeries, InstrumentUnit } from '../../instruments/view'
import { boardHref } from './board'
import { stockHref } from './companies'
import { latest, paidOver, PRICE_ONLY, rangeFact, rangesFor, RATE_CHANGE } from './derive'
import { costNote, PERIODS, similarIn } from './fund'
import { readerQuote } from './reader-money'
import { actsLike, amountIn, byCurrency, changeSince, historyViews, inCurrency, inMoney, rangeStart, returnIn } from './fund-views'
import { dailySeries, LAST_DAY, LAST_MONTH, monthlySeries, seeded, withPayouts } from './seed'
import { allot, round, sum } from './sums'

/** One invented bond fund, Qa US Bond ETF: the same page, led by when its bonds fall due. */

const PRICE = dailySeries('2008-01-02', {
  seed: 1101, noise: 0.006,
  through: [['2008-01-02', 76], ['2008-10-31', 71], ['2012-07-25', 86], ['2013-09-05', 80], ['2016-07-08', 87], ['2018-10-05', 79], ['2020-08-04', 91], ['2022-10-24', 68], ['2023-10-19', 66], ['2024-09-16', 74], ['2025-01-14', 70], [LAST_DAY, 73.4]],
})
const { payouts: PAYOUTS, reinvested: REINVESTED } = withPayouts(PRICE, 3.7)
const PERCENT: InstrumentUnit = { kind: 'percent' }
const EXACT: InstrumentUnit = { kind: 'percent', decimals: 2 }
const COUNT = 10_842
const DURATION = 6.1

/* ---------- The bonds ---------- */

const GRADES = ['AAA', 'AA', 'A', 'BBB'].map((key) => ({ key, name: key }))
type Kind = 'government' | 'mortgages' | 'companies' | 'others'
const KINDS: Record<Kind, readonly [name: string, weight: number]> = { government: ['US government', 45.6], mortgages: ['Mortgages', 24.8], companies: ['Companies', 24.1], others: ['Other governments', 5.5] }
type Issuer = readonly [key: string, name: string, kind: Kind, grade: string, weight: number, href?: string]
const ISSUERS: readonly Issuer[] = [
  ['ust', 'US Treasury', 'government', 'AA', 45.6, boardHref('yields', 'united-states')],
  ['qafm', 'Qa Family Mortgage Agency', 'mortgages', 'AA', 11.2], ['qahl', 'Qa Home Loan Agency', 'mortgages', 'AA', 8.1], ['qagh', 'Qa Government Housing', 'mortgages', 'AA', 5.5],
  ['QAMI', 'Qa Mutual Insurance', 'companies', 'A', 1.4, stockHref('QAMI')], ['QACS', 'Qa Cloud Systems', 'companies', 'AAA', 1.2, stockHref('QACS')], ['QAR', 'Qa Rail', 'companies', 'A', 1.1, stockHref('QAR')],
  ['QACN', 'Qa Card Network', 'companies', 'AA', 0.9, stockHref('QACN')], ['QAPN', 'Qa Pharma Nord', 'companies', 'A', 0.9, stockHref('QAPN')], ['QAMN', 'Qa Mobile Networks', 'companies', 'BBB', 0.8, stockHref('QAMN')],
  ['QAPL', 'Qa Pipelines', 'companies', 'BBB', 0.7, stockHref('QAPL')], ['QAGD', 'Qa Grid', 'companies', 'BBB', 0.7, stockHref('QAGD')],
  ['ca', 'Canada', 'others', 'AAA', 1.6, boardHref('country', 'canada')], ['wb', 'Qa Development Bank', 'others', 'AAA', 1.3], ['mx', 'Mexico', 'others', 'BBB', 0.6, boardHref('country', 'mexico')],
]
const kinds = Object.keys(KINDS) as Kind[]
const restOf = (kind: Kind) => round(KINDS[kind][1] - sum(ISSUERS.filter((issuer) => issuer[2] === kind).map((issuer) => issuer[4])))
/** What the price of each kind's bonds gave in "What moved it", of the whole. */
const PRICE_SHARE: Record<Kind, number> = { government: 0.55, mortgages: 0.23, companies: 0.18, others: 0.04 }
const YEAR_AGO = rangeStart('1Y', PRICE[0].date)
const YEAR = { total: changeSince(REINVESTED, YEAR_AGO), price: changeSince(PRICE, YEAR_AGO) }
/**
 * A kind's year with interest: the fund's interest and its own part of the price. Every bond's
 * return on the page is made around it, so that together they return what the fund did.
 */
const KIND_YEAR = Object.fromEntries(kinds.map((kind) => [kind, YEAR.total - YEAR.price + (YEAR.price * PRICE_SHARE[kind] * 100) / KINDS[kind][1]])) as Record<Kind, number>
/** Returns moved up or down together until, by weight, they give `whole`. */
const around = (items: readonly { weight: number }[], whole: number, own: readonly number[]): number[] => {
  const off = whole - sum(items.map((item, index) => item.weight * own[index])) / sum(items.map((item) => item.weight))
  return own.map((value) => value + off)
}
/** What a year more until it falls due added, through the rise in price. */
const PER_YEAR = 0.32
/** Every borrower in it, and those not listed by kind. */
const BORROWERS = 962
const UNLISTED: Partial<Record<Kind, number>> = { companies: 881, others: BORROWERS - ISSUERS.length - 881 }
const insideIn = (currency: string): TreemapGroup[] => kinds.map((kind) => {
  const random = seeded(1190 + kinds.indexOf(kind))
  // Each with the years its bonds count for in the price. The Treasury is one borrower: its bonds are told apart by when they fall due.
  const parts: readonly (readonly [years: number, member: TreemapGroup['members'][number]])[] = kind === 'government'
    ? ([['1 to 3 years', 13.1, 1.9], ['3 to 5 years', 10.2, 3.7], ['5 to 10 years', 11.9, 6.4], ['10 to 20 years', 4.3, 11], ['Over 20 years', 6.1, 17]] as const).map(([name, weight, years]) => [years, { key: name, name, weight, href: boardHref('yields', 'united-states') }])
    : ISSUERS.filter((issuer) => issuer[2] === kind).map(([key, name, , , weight, href]) => [5 + random() * 3, { key, name, weight, href, ...(key.startsWith('QA') ? { code: key } : {}) }])
  const all = [...parts, ...(restOf(kind) > 0 ? [[6.5, { key: `${kind}-rest`, name: 'Others', weight: restOf(kind), kind: 'rest', count: UNLISTED[kind] }] as const] : [])]
  const members = all.map(([, member]) => member), backs = around(members, KIND_YEAR[kind], all.map(([years]) => years * PER_YEAR))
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

const YIELD: InstrumentSeries = { key: 'yield', label: 'Yield to the end', points: monthlySeries('2008-01', { seed: 1401, absolute: true, noise: 0.1, decimals: 2, through: [['2008-01', 4.7], ['2008-11', 5.4], ['2012-08', 1.7], ['2013-12', 2.5], ['2016-07', 1.9], ['2018-11', 3.6], ['2020-08', 1.1], ['2023-10', 5.6], ['2024-09', 4.2], [LAST_MONTH, 4.5]] }) }

const START = Date.parse(PRICE[0].date)
const INDEX = REINVESTED.map(({ date, value }) => ({ date, value: value * Math.exp(0.0005 * ((Date.parse(date) - START) / (365.25 * 86_400_000))) }))
const GROWTH: InstrumentSeries[] = [{ key: 'return', label: 'Payouts reinvested', points: REINVESTED }, { key: 'price', label: 'Price only', points: PRICE }, { key: 'index', label: 'Its index', points: INDEX }]

/** Interest, then what each part's price did: a bond's price follows how far off it falls due. */
function movesIn(currency: string): MoveGrouping[] {
  const group = (key: string, label: string, parts: readonly (readonly [key: string, name: string, share: number, href?: string])[]): MoveGrouping => ({
    key, label, byPeriod: Object.fromEntries(PERIODS.map((period) => {
      const from = period.key === '1D' ? '2026-12-17' : rangeStart(period.key, PRICE[0].date)
      const total = round(changeSince(inCurrency(REINVESTED, currency), from)), inDollars = round(changeSince(REINVESTED, from)), price = round(changeSince(PRICE, from))
      const rows: SplitPart[] = parts.map(([id, name, share, href]) => ({ key: id, name, value: round(price * share), href }))
      rows[0] = { ...rows[0], value: round(price - sum(rows.slice(1).map((row) => row.value))) }
      const interest = round(inDollars - price), rate = round(total - inDollars)
      return [period.key, {
        parts: [...(interest > 0 ? [{ key: 'interest', name: 'Interest paid', value: interest }] : []), ...rows, ...(currency === 'USD' ? [] : [{ key: 'currency', name: 'Currency', value: rate }])],
        total: { name: 'With payouts', value: total },
      }]
    })),
  })
  return [
    group('kind', 'Borrower', [['government', 'US government bonds', PRICE_SHARE.government, boardHref('yields', 'united-states')], ['mortgages', 'Mortgages', PRICE_SHARE.mortgages], ['companies', 'Company bonds', PRICE_SHARE.companies, boardHref('credit', 'united-states')], ['others', 'Other governments', PRICE_SHARE.others]]),
    group('due', 'Years to go', [['1', '1 to 3 years', 0.05], ['3', '3 to 5 years', 0.11], ['5', '5 to 10 years', 0.31], ['10', '10 to 20 years', 0.19], ['20', 'Over 20 years', 0.34]]),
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
  readerQuote({ counts: 'price', points: PRICE, own: 'USD', reader: currency, convert: (own, reader) => inCurrency(own, reader, 2), period: '1D', style: PRICE_ONLY })

const SIMILAR: FundOverview['similar'][string] = {
  measures: MEASURES, own: { key: 'QABND', code: 'QABND', name: 'Qa US Bond ETF', values: [0.03, SIZE, -0.05] },
  others: [
    peer('QATOT', 'Qa Total Bond ETF', 0.03, 121_000_000_000, -0.04), peer('QAGOV', 'Qa Government Bond ETF', 0.05, 31_200_000_000, -0.07), peer('QACRP', 'Qa Company Bond ETF', 0.14, 28_400_000_000, -0.19),
    peer('QACOR', 'Qa Core Income ETF', 0.36, 9_700_000_000, 0.04), peer('QASHT', 'Qa Short Bond ETF', 0.04, 22_600_000_000, -0.05), peer('QALNG', 'Qa Long Bond ETF', 0.15, 41_300_000_000, -0.16),
  ],
  shown: 3,
}
const factsIn = (currency: string): InstrumentFact[] => [
  { key: 'yield', label: 'Yield', value: { number: latest(YIELD.points).value, unit: EXACT }, note: 'a year, held to the end' },
  { key: 'cost', label: 'Yearly cost', value: { number: 0.03, unit: EXACT }, note: costNote(0.03, currency) },
  { key: 'size', label: 'Fund size', value: { number: amountIn(SIZE, currency), unit: { kind: 'money-compact', currency } } },
  { key: 'duration', label: 'If yields rise 1 point', value: { number: -DURATION, unit: PERCENT, signed: 'neutral' }, note: 'of the price, about' },
  { key: 'paid', label: 'Paid in 12 months', value: { number: paidOver(inCurrency(PAYOUTS, currency), inCurrency(PRICE, currency), '1Y'), unit: PERCENT }, note: 'of the price' },
  rangeFact(inCurrency(PRICE, currency, 2), '1Y', { kind: 'money', currency }),
]

export const QABND: FundOverview = {
  identity: { kind: 'fund', name: 'Qa US Bond ETF', code: 'QABND', line: 'ETF', lineEnd: 'follows the Qa US Bond Index', ...converted('USD'), views: [{ for: { currency: 'EUR' }, ...converted('EUR') }] },
  facts: byCurrency(factsIn),
  currencies: ['USD', 'EUR'],
  amount: 10_000,
  growth: historyViews(GROWTH, 10_000, ['1W', '1M', '1Y', '5Y', '10Y', 'All']),
  moves: byCurrency(movesIn),
  periods: PERIODS,
  inside: byCurrency((currency) => ({ date: LAST_DAY, groups: insideIn(currency), period: `in 1 year, with interest${inMoney(currency)}`, strong: 10 })),
  similar: byCurrency((currency) => similarIn(SIMILAR, currency)),
  // None of these is a price, so every reader has the same.
  connections: byCurrency(() => [
    { key: 'yields', kind: 'yields', name: 'US government bonds', href: boardHref('yields', 'united-states'), basis: `${KINDS.government[1]}% of the fund` },
    { key: 'credit', kind: 'credit', name: 'US company bonds', href: boardHref('credit', 'united-states'), basis: `${KINDS.companies[1]}% of the fund` },
    { key: 'fed', kind: 'central-bank', name: 'Federal Reserve', href: boardHref('central-bank', 'federal-reserve'), basis: 'sets the rate its yields start from' },
    { key: 'dollar', kind: 'currency', name: 'US dollar', href: boardHref('currency', 'us-dollar'), basis: 'all its bonds pay in it' },
    { key: 'QAMI', kind: 'company', name: 'Qa Mutual Insurance', href: stockHref('QAMI'), basis: '1.4% lent to it' },
  ]),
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
    made.push({ kind, own: away * 0.62 * PER_YEAR + coupon * 0.15 + (random() - 0.5) * 0.2, row: {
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
    own: { key: 'QABND', code: 'QABND', name: 'Qa US Bond ETF' },
    peers: ([['QATOT', 'Qa Total Bond ETF', 81.3, 8204], ['QAGOV', 'Qa Government Bond ETF', 43.9, 311], ['QACRP', 'Qa Company Bond ETF', 17.6, 2471]] as const).map(([code, name, shared, names], order) => ({
      key: code, code, name, href: stockHref(code), shared, names,
      largest: ROWS.filter((row) => (code === 'QAGOV' ? row.cells.kind === 'US government' : code === 'QACRP' ? row.cells.kind === 'Companies' : true)).slice(0, 9).map((row) => ({ key: row.key, name: row.name, href: row.href, own: row.weight, other: round(row.weight * [0.92, 2.2, 3.9][order]) })),
    })),
    pairs: { 'QABND>QATOT': 81.3, 'QATOT>QABND': 81.3, 'QABND>QAGOV': 43.9, 'QAGOV>QABND': 43.9, 'QABND>QACRP': 17.6, 'QACRP>QABND': 17.6, 'QATOT>QAGOV': 41.2, 'QAGOV>QATOT': 41.2, 'QATOT>QACRP': 19.3, 'QACRP>QATOT': 19.3, 'QAGOV>QACRP': 0, 'QACRP>QAGOV': 0 },
  },
  price: { measures: [{ key: 'yield', label: 'Yield', counts: 'A year, if held to the end', series: YIELD, ranges: rangesFor([YIELD, COUPON], ['5Y', 'All'], RATE_CHANGE) }], covered: 100, losing: COUPON },
}
