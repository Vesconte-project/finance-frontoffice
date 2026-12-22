import { SHORT_NAMES } from './countries'
import type { AddedInterest, BondFund, ByChoice, CreditCompanies, CreditOverview, CreditRefinancing, DueYear, Grade, IssuerPoint } from '../../instruments/bonds'
import type { StudyMeasure, StudyView } from '../../instruments/study'
import type { Connection, InstrumentIdentity, InstrumentSeries, InstrumentUnit, RankedRow, SeriesPoint } from '../../instruments/view'
import type { ViewChoice } from '../../view-params'
import { nextDecision } from './banks'
import { boardHref } from './board'
import { companyYield, type GradeKey, MATCHED, SPREADS, US, yieldBeside } from './bonds'
import { COMPANIES, FUND_NAMES, returnBetween, seedOf, SECTORS, stockHref, type SectorKey } from './companies'
import { binsOf, changeOver, latest, rangesFor, RATE_CHANGE, standing, trendOver } from './derive'
import { LAST_DAY, monthlySeries, seeded } from './seed'
import { byKey, lastDays, round, sum, valueOn } from './sums'

/** US corporate bonds: every number is invented and follows from `bonds.ts` and the list of borrowers below. */

export const SPREAD: InstrumentUnit = { kind: 'points' }
const PERCENT: InstrumentUnit = { kind: 'percent' }
const EXACT: InstrumentUnit = { kind: 'percent', decimals: 2 }
const DOLLARS: InstrumentUnit = { kind: 'money-compact', currency: 'USD' }

export const GRADES: readonly (Grade & { key: GradeKey })[] = [{ key: 'investment', label: 'Safer companies', short: 'Investment grade' }, { key: 'high-yield', label: 'Riskier companies', short: 'High yield' }]
const GRADE_KEYS = ['investment', 'high-yield'] as const
const gradeLabel = (key: GradeKey) => GRADES.find((grade) => grade.key === key)!.label
export const GRADE_VIEW: ViewChoice = { param: 'grade', label: 'Borrowers', defaultValue: 'investment', options: GRADES.map(({ key, label }) => ({ value: key, label })) }

const said = (grade: GradeKey): Pick<InstrumentIdentity, 'value' | 'change'> => ({
  value: { value: latest(SPREADS[grade]).value, unit: SPREAD, lead: gradeLabel(grade), dateLabel: 'Close', date: LAST_DAY },
  change: changeOver(SPREADS[grade], '1M', RATE_CHANGE),
})
export const IDENTITY: InstrumentIdentity = {
  kind: 'credit', name: 'US corporate bonds', code: null, line: 'Extra yield', ...said('investment'), views: GRADE_KEYS.map((grade) => ({ for: { grade }, ...said(grade) })),
}

/* ---------- The borrowers ---------- */

const SECTOR_KEYS = ['tech', 'health', 'industry', 'shops', 'media', 'energy', 'utilities'] as const satisfies readonly SectorKey[]
type Sector = (typeof SECTOR_KEYS)[number]
const SECTOR_CHOICES = [{ key: 'all', label: 'All sectors' }, ...SECTOR_KEYS.map((key) => ({ key: key as string, label: SECTORS[key] }))]
/** As the fund boards name them, for the ones they hold. */
const RATED: Record<string, string> = { QACS: 'AAA', QAR: 'A', QAPN: 'A', QAMN: 'BBB', QAPL: 'BBB', QAGD: 'BBB' }
const LEVEL: Record<string, readonly [spread: number, owed: number, covers: number, debt: number]> = { AAA: [0.42, 0.8, 17, 46], AA: [0.55, 1.2, 14, 38], A: [0.74, 1.9, 10.5, 30], BBB: [1.15, 2.9, 7.2, 24], BB: [2.15, 4.1, 3.9, 11], B: [3.9, 5.8, 2.1, 6.5] }
const YEARS = Array.from({ length: 10 }, (_, index) => 2027 + index)
/** Years in which the market sold bonds cheaply or dearly, seen from the year they fall due. */
const COUPON: Record<GradeKey, readonly number[]> = { investment: [2.9, 3.6, 3.3, 2.7, 2.5, 3.9, 5.2, 5.0, 5.1, 4.9], 'high-yield': [5.1, 5.6, 5.2, 6.4, 7.7, 7.9, 7.2, 7.0, 7.1, 6.9] }

/** What the whole of a quality group did, in points, by period. */
const GROUP_MOVES = byKey(GRADE_KEYS, (grade) => Object.fromEntries(Object.entries({ '1M': '2026-11-18', '3M': '2026-09-18', '1Y': '2025-12-18' }).map(([period, from]) => [period, round(latest(SPREADS[grade]).value - valueOn(SPREADS[grade], from))])) as Record<string, number>)
/** Smaller moves say nothing: of the share price in percent, and of the spread beyond its group's in points. The page writes both. */
const LEAST: CreditCompanies['least'] = { '1M': { price: 2, own: 0.1 }, '3M': { price: 3, own: 0.1 }, '1Y': { price: 5, own: 0.2 } }

type Issuer = IssuerPoint & { sectorKey: Sector; gradeKey: GradeKey; due: readonly number[]; /** Bank loans repaid in each year, US$ billions. */ loans: readonly number[]; coupons: readonly number[]; profit: number }
const ISSUERS: Issuer[] = COMPANIES.filter((company): company is (typeof COMPANIES)[number] & { sector: Sector } => company.sector !== 'finance' && company.base === 'us').slice(0, 46).map(({ code, name, sector }, place) => {
  const random = seeded(seedOf(code) + 77 + place * 101)
  const drawn = random()
  const rating = RATED[code] ?? (place < 10 ? (drawn < 0.3 ? 'AA' : drawn < 0.75 ? 'A' : 'BBB') : drawn < 0.12 ? 'A' : drawn < 0.5 ? 'BBB' : drawn < 0.8 ? 'BB' : 'B')
  const [spread, owed, covers, size] = LEVEL[rating]
  const gradeKey: GradeKey = rating.startsWith('A') || rating === 'BBB' ? 'investment' : 'high-yield'
  const debt = round(size * (sector === 'utilities' || sector === 'media' ? 1.4 : 1) * (0.55 + random() * 0.9), 1)
  const wide = round(spread * (0.78 + random() * 0.5))
  const start = random() < 0.5 ? 2 : 3
  const weights = YEARS.map((_, index) => (index % start === place % start ? 0.6 + random() : random() * 0.35)), all = sum(weights) * 1.35
  const due = weights.map((weight) => round((debt * weight) / all, 2))
  const coupons = YEARS.map((_, index) => round(COUPON[gradeKey][index] + (wide - (gradeKey === 'investment' ? 0.94 : 3.09)) * 0.7))
  const lent = seeded(seedOf(code) + 4001), loans = YEARS.map((_, index) => (index < 6 && lent() < 0.45 ? round(debt * (gradeKey === 'investment' ? 0.05 : 0.22) * (0.5 + lent()), 2) : 0))
  const ratio = owed * (0.7 + random() * 0.6), profit = round((debt * 1.15) / ratio, 2)
  const now = LAST_DAY
  const price = { '1M': returnBetween(code, '2026-11-18', now), '3M': ((1 + returnBetween(code, '2026-09-30', now) / 100) * (1 + returnBetween(code, '2026-08-31', '2026-09-30') / 100) ** 0.4 - 1) * 100, '1Y': returnBetween(code, '2025-12-18', now) }
  const moves = Object.fromEntries(Object.entries(price).map(([period, value]) => {
    // Its quality group's move first, then what the share price says, then what is its own.
    const investment = gradeKey === 'investment', group = GROUP_MOVES[gradeKey][period], long = period === '1Y'
    const drawnOwn = (random() - 0.5) * (long ? 1.5 : 1) * (investment ? 0.46 : 1.7) - value * (investment ? 0.006 : 0.022)
    const moved = { price: round(value, 1), spread: round(Math.max(group + drawnOwn, -wide * 0.4)) }, own = round(moved.spread - group)
    const counts = Math.abs(moved.price) >= LEAST[period].price && Math.abs(own) >= LEAST[period].own
    return [period, { ...moved, own, counts, apart: counts && moved.price * own > 0 }]
  }))
  const drift = (random() - 0.45) * 0.8, away = ratio > 5.5 ? -0.15 - Math.abs(drift) : drift, turn = (random() - 0.5) * 0.5
  const carry = ['2021-12', '2022-12', '2023-12', '2024-12', '2025-12', '2026-09'].map((date, index, dates) => {
    const back = (dates.length - 1 - index) / 5, owes = Math.min(8.4, ratio * (1 + away * back + turn * Math.sin(back * 3)))
    return { date, owed: round(owes, 1), covers: round((covers * ratio * (0.75 + ((seedOf(code) % 50) / 100))) / owes, 1) }
  })
  return { key: code, code, name, href: stockHref(code), sector: SECTORS[sector], sectorKey: sector, grade: gradeKey, gradeKey, debt: debt * 1e9, size: 0, moves, spread: wide, rating, carry, due, loans, coupons, profit }
})
const largest = Math.max(...ISSUERS.map((issuer) => issuer.debt))
for (const issuer of ISSUERS) issuer.size = round(issuer.debt / largest, 3)

/* ---------- What falls due ---------- */

/** What the whole market owes in a year, US$ billions, and how it splits by sector. */
const MARKET: Record<GradeKey, readonly number[]> = { investment: [612, 668, 640, 702, 655, 498, 431, 402, 468, 512], 'high-yield': [58, 121, 212, 241, 196, 158, 131, 62, 38, 14] }
const LOANS: Record<GradeKey, readonly number[]> = { investment: [92, 118, 141, 96, 88, 24, 12, 8, 5, 4], 'high-yield': [74, 188, 262, 247, 291, 236, 118, 31, 6, 2] }
const SHARE: Record<Sector, readonly [number, number]> = { tech: [0.2, 0.13], health: [0.18, 0.11], industry: [0.14, 0.17], shops: [0.15, 0.2], media: [0.13, 0.19], energy: [0.08, 0.14], utilities: [0.12, 0.06] }
/** The same year seen twelve months ago: near ones were larger, before their renewal; far ones not yet sold. */
const BEFORE = [1.34, 1.21, 1.09, 1.02, 0.97, 0.95, 0.92, 0.9, 0.72]
type Debts = 'bonds' | 'loans'
const owedBy = (issuer: Issuer, index: number, debts: Debts) => issuer.due[index] + (debts === 'loans' ? issuer.loans[index] : 0)
const amountOf = (sector: Sector, grade: GradeKey, index: number, debts: Debts) => {
  const share = SHARE[sector][grade === 'investment' ? 0 : 1] * (0.86 + ((seedOf(sector) + index * 37) % 29) / 100)
  const own = ISSUERS.filter((issuer) => issuer.sectorKey === sector && issuer.gradeKey === grade)
  const known = sum(own.map((issuer) => issuer.due[index])), lent = sum(own.map((issuer) => issuer.loans[index]))
  return round(Math.max(share * MARKET[grade][index], known * 1.6) + (debts === 'loans' ? Math.max(share * LOANS[grade][index], lent * 1.6) : 0), 1)
}
const LISTED = 8
const dueYears = (sector: string, debts: Debts): DueYear[] => YEARS.map((year, index) => {
  const sectors = sector === 'all' ? SECTOR_KEYS : [sector as Sector]
  const amounts = byKey(GRADE_KEYS, (grade) => round(sum(sectors.map((key) => amountOf(key, grade, index, debts))), 1) * 1e9)
  const total = sum(Object.values(amounts))
  const owing = ISSUERS.filter((issuer) => sectors.includes(issuer.sectorKey)).map((issuer) => ({ issuer, value: round(owedBy(issuer, index, debts), 1) })).filter(({ value }) => value > 0).sort((a, b) => b.value - a.value)
  const amount = round(sum(owing.map(({ value }) => value)), 1) * 1e9
  return {
    key: String(year), label: String(year), amounts, total, before: index < BEFORE.length ? Math.round((total * BEFORE[index]) / 1e8) * 1e8 : null,
    companies: owing.slice(0, LISTED).map(({ issuer, value }): RankedRow => ({ key: issuer.key, name: issuer.name, href: issuer.href, value: value * 1e9, basis: round(issuer.due[index], 1) > 0 ? `${issuer.rating}, bonds pay ${issuer.coupons[index].toFixed(1)}%` : `${issuer.rating}, loans` })),
    covered: { companies: owing.length, amount, share: round((amount / total) * 100, 1) },
  }
})
const SECTOR_OF_ALL = ['all', ...SECTOR_KEYS]
const DUE = byKey(SECTOR_OF_ALL, (sector) => ({ bonds: dueYears(sector, 'bonds'), loans: dueYears(sector, 'loans') }))

const NOW = byKey(GRADE_KEYS, (grade) => companyYield(grade))
/** What a sector pays beside its grade, in points. */
const SECTOR_GAP: Record<string, number> = { all: 0, tech: -0.12, health: -0.05, industry: 0.02, shops: 0.14, media: 0.31, energy: 0.18, utilities: -0.16 }
const renewing = (grade: GradeKey, sector: string) => YEARS.map((year, index) => {
  const scale = grade === 'investment' ? 0.5 : 1.6
  const coupon = round(COUPON[grade][index] + SECTOR_GAP[sector] * scale + (sector === 'all' ? 0 : (((seedOf(sector) + index * 53) % 11) - 5) * 0.04)), now = round(NOW[grade] + SECTOR_GAP[sector] * scale)
  return { year: String(year), coupon, now, difference: round(now - coupon) }
})
const added = (ahead: number): AddedInterest[] => ISSUERS.map((issuer) => {
  const due = issuer.due.slice(0, ahead), owed = sum(due)
  const coupon = owed ? sum(due.map((amount, index) => amount * issuer.coupons[index])) / owed : 0
  const asked = valueOn(US[MATCHED[issuer.gradeKey]], LAST_DAY) + issuer.spread
  return { key: issuer.key, name: issuer.name, href: issuer.href, sector: issuer.sectorKey, grade: issuer.grade, due: round(owed, 1) * 1e9, coupon: round(coupon), asked: round(asked), share: round((owed * Math.max(0, asked - coupon)) / issuer.profit, 1) }
}).filter((row) => row.share > 0).sort((a, b) => b.share - a.share)

/* ---------- New bonds and the banks ---------- */

/** What a month usually brings, US$ billions, January first. */
const USUAL: Record<GradeKey, readonly number[]> = { investment: [178, 142, 151, 104, 138, 98, 86, 96, 159, 97, 94, 38], 'high-yield': [27, 23, 26, 21, 28, 24, 16, 18, 29, 21, 19, 9] }
const ISSUANCE: CreditRefinancing['issuance'] = Array.from({ length: 36 }, (_, index) => {
  const month = new Date(Date.UTC(2024, index, 1)).toISOString().slice(0, 7), of = index % 12, partial = month === '2026-12'
  const random = seeded(3100 + index)
  const heat = [0.98, 1.12, 1.16][Math.floor(index / 12)] * (month === '2025-04' ? 0.55 : 1) * (partial ? 0.8 : 1)
  const grades = [round(USUAL.investment[of] * heat * (0.88 + random() * 0.24), 1), round(USUAL['high-yield'][of] * heat * (0.75 + random() * 0.5), 1)] as const
  const total = grades[0] + grades[1], renew = round(total * (0.54 + random() * 0.16), 1)
  return { month, grades: [grades[0] * 1e9, grades[1] * 1e9], uses: [renew * 1e9, round(total - renew, 1) * 1e9], usual: (USUAL.investment[of] + USUAL['high-yield'][of]) * 1e9, ...(partial ? { partial } : {}) }
})
const survey = (seed: number, more: number) => monthlySeries('2005-01', { seed, noise: 4, absolute: true, decimals: 0, through: [['2005-01', -20 + more], ['2006-10', 0], ['2007-10', 19], ['2008-10', 78 - more], ['2009-07', 32], ['2010-07', -8], ['2011-10', -4], ['2012-01', 5], ['2014-04', -11], ['2016-04', 12], ['2018-07', -14], ['2020-04', 41], ['2020-07', 69], ['2021-07', -31], ['2022-07', 24], ['2023-07', 49], ['2024-10', 1], ['2025-04', 17], ['2026-10', 6 + more]] }, { to: '2026-10' })
  .filter((point) => ['01', '04', '07', '10'].includes(point.date.slice(5)))
  .map((point) => ({ quarter: point.date, label: `${point.date.slice(0, 4)} Q${(Number(point.date.slice(5)) + 2) / 3}`, net: point.value }))

export const REFINANCING: CreditRefinancing = {
  sectors: SECTOR_CHOICES,
  due: DUE as ByChoice<ByChoice<readonly DueYear[]>>,
  renewing: byKey(GRADE_KEYS, (grade) => byKey(SECTOR_OF_ALL, (sector) => renewing(grade, sector))),
  added: { '1': added(1), '2': added(2), '3': added(3) },
  yields: NOW,
  issuance: ISSUANCE,
  banks: { large: survey(3301, 0), small: survey(3307, 4) },
}

/* ---------- Overview ---------- */

const MONTHS = byKey(GRADE_KEYS, (grade) => lastDays(SPREADS[grade]))
const FIRSTS = ['1973', '1990', '2010'] as const
const historyOf = (grade: GradeKey, first: string) => {
  const step = grade === 'investment' ? 0.25 : 0.5, now = latest(SPREADS[grade]).value
  const values = MONTHS[grade].filter((point) => point.date >= first).map((point) => point.value)
  return { bins: binsOf(values, step, now, 'below'), months: values.length, lower: Math.round((values.filter((value) => value < now).length / values.length) * 100) }
}
const HISTORY = byKey(GRADE_KEYS, (grade) => byKey(FIRSTS, (first) => historyOf(grade, first)))
/** Lighter where the eye cannot tell. */
const lighter = (points: readonly SeriesPoint[]) => points.filter((point, index) => point.date >= '2025' || point.date < '1997' || index % 2 === 0)
const EARNED = [['now', 'Today', LAST_DAY], ['1y', 'A year ago', '2025-12-18'], ['2021', 'End of 2021', '2021-12-31'], ['2008', 'End of 2008', '2008-12-26'], ['2007', 'June 2007', '2007-06-29']] as const
/** What moved spreads, on the day it became known. */
const HAPPENED: readonly (readonly [date: string, label: string])[] = [
  ['1990-02-13', 'High-yield dealer fails'], ['1998-08-17', 'Russia defaults'], ['2001-12-03', 'Energy trader fails'], ['2008-09-15', 'Banking crisis'], ['2011-08-05', 'US rating cut'], ['2016-02-11', 'Oil price low'], ['2020-03-23', 'Fed to buy corporate bonds'],
  ['2022-03-16', 'First rate rise'], ['2023-03-10', 'Bank failures'], ['2025-04-03', 'US tariffs'],
]
/** Firms that missed a payment in 12 months, percent. */
const DEFAULTS: Record<GradeKey, SeriesPoint[]> = {
  investment: monthlySeries('1990-01', { seed: 3401, noise: 0.012, absolute: true, decimals: 3, through: [['1990-01', 0.12], ['1991-06', 0.22], ['1995-01', 0.03], ['1998-01', 0.04], ['2002-07', 0.44], ['2005-06', 0.04], ['2007-06', 0.02], ['2009-05', 0.42], ['2011-06', 0.05], ['2014-06', 0.03], ['2016-06', 0.08], ['2018-06', 0.03], ['2020-11', 0.17], ['2021-12', 0.03], ['2023-12', 0.11], ['2025-04', 0.07], ['2026-11', 0.1]] }).map((point) => (point.date === '2026-11' ? { ...point, value: 0.1 } : point)),
  'high-yield': monthlySeries('1990-01', { seed: 3403, noise: 0.13, absolute: true, decimals: 2, through: [['1990-01', 5.4], ['1991-06', 11.8], ['1994-12', 1.9], ['1997-06', 2], ['2001-12', 10.4], ['2004-12', 2.3], ['2007-06', 1.6], ['2009-11', 13.6], ['2011-04', 2.2], ['2014-06', 1.9], ['2016-08', 5.2], ['2018-12', 2.4], ['2020-10', 8.4], ['2021-12', 1.4], ['2023-12', 4.9], ['2025-03', 4.4], ['2026-11', 3.4]] }),
}
const AT: Record<GradeKey, 0 | 1> = { investment: 0, 'high-yield': 1 }
/** What falls due within two years, of all that falls due in ten: today's is the sum of the page's own years. */
const DUE_SOON = byKey(GRADE_KEYS, (grade) => {
  const amounts = DUE.all.bonds.map((year) => year.amounts[grade]), now = round(((amounts[0] + amounts[1]) / sum(amounts)) * 100, 1), high = grade === 'high-yield'
  const away: [string, number][] = [['2000-03', 1.5], ['2003-06', 4], ['2007-06', 1], ['2009-03', 5.5], ['2012-06', 0], ['2015-06', -2.5], ['2017-12', -2], ['2020-03', 1], ['2021-09', -3.5], ['2023-12', 2.5], ['2025-03', 1.5]]
  return monthlySeries('2000-03', { seed: high ? 3409 : 3407, noise: 0.35, absolute: true, decimals: 1, through: [...away.map(([date, value]): [string, number] => [date, now + value * (high ? 1.2 : 0.8)]), ['2026-09', now]] }, { to: '2026-09' }).filter(({ date }) => Number(date.slice(5)) % 3 === 0).map((point) => (point.date === '2026-09' ? { ...point, value: now } : point))
})
/** New bonds over 12 months. Where every month is on the page they are added up; the years before lead to the first such sum. */
const NEW_BONDS = byKey(GRADE_KEYS, (grade) => {
  const whole = ISSUANCE.filter((month) => !month.partial), added = whole.slice(11).map(({ month }, index) => ({ date: month, value: sum(whole.slice(index, index + 12).map(({ grades }) => grades[AT[grade]])) })), first = added[0]
  const path: [string, number][] = grade === 'investment'
    ? [['2005-01', 0.5], ['2007-06', 0.68], ['2008-12', 0.52], ['2010-01', 0.7], ['2012-12', 0.8], ['2015-12', 0.96], ['2018-12', 0.88], ['2020-12', 1.42], ['2021-12', 1.12], ['2022-12', 0.92], ['2023-12', 0.93]]
    : [['2005-01', 0.52], ['2007-06', 0.6], ['2008-12', 0.2], ['2010-06', 0.88], ['2012-12', 1.18], ['2015-12', 0.94], ['2018-12', 0.68], ['2020-12', 1.55], ['2021-11', 1.75], ['2022-12', 0.4], ['2023-12', 0.68]]
  const before = monthlySeries('2005-01', { seed: grade === 'investment' ? 3411 : 3413, noise: 0.012, decimals: 4, through: [...path, [first.date, 1]] }, { to: '2024-11' }).map(({ date, value }) => ({ date, value: Math.round((value * first.value) / 1e8) * 1e8 }))
  return [...before, ...added]
})
/** Downgrades, of all changes of rating in 12 months. */
const DOWNGRADES: Record<GradeKey, SeriesPoint[]> = {
  investment: monthlySeries('1995-01', { seed: 3417, noise: 0.9, absolute: true, decimals: 0, through: [['1995-01', 48], ['1997-12', 43], ['2002-09', 81], ['2006-06', 52], ['2009-06', 84], ['2011-01', 47], ['2014-06', 42], ['2016-03', 63], ['2018-03', 46], ['2020-08', 83], ['2022-03', 34], ['2024-01', 51], ['2026-11', 46]] }),
  'high-yield': monthlySeries('1995-01', { seed: 3419, noise: 1, absolute: true, decimals: 0, through: [['1995-01', 51], ['1997-12', 47], ['2001-12', 80], ['2004-12', 46], ['2009-04', 90], ['2011-01', 41], ['2014-06', 45], ['2016-03', 72], ['2018-03', 48], ['2020-07', 91], ['2021-12', 29], ['2023-10', 64], ['2025-03', 61], ['2026-11', 57]] }),
}
const COUNT: InstrumentUnit = { kind: 'percent', decimals: 0 }

/** The readings the spread of a grade is studied by. */
function measuresOf(grade: GradeKey): StudyMeasure[] {
  const read = (measure: Omit<StudyMeasure, 'place' | 'usual'>): StudyMeasure => ({ ...measure, ...standing(measure.points) })
  return [
    read({ key: 'yield', label: 'Yield', name: 'Yield of new bonds', unit: EXACT, points: lighter(SPREADS[grade]).filter(({ date }) => date >= US[MATCHED[grade]][0].date).map(({ date }) => ({ date, value: companyYield(grade, date) })) }),
    read({ key: 'defaults', label: 'Default rate', name: 'Missed payments, 12 months', unit: grade === 'investment' ? EXACT : PERCENT, points: DEFAULTS[grade].map(({ date, value }) => ({ date, value: round(value, grade === 'investment' ? 2 : 1) })) }),
    read({ key: 'downgrades', label: 'Downgrades', name: 'Share of rating changes, 12 months', unit: COUNT, points: DOWNGRADES[grade] }),
    read({ key: 'due', label: 'Due soon', name: 'Debt due within 2 years', unit: PERCENT, draw: 'steps', points: DUE_SOON[grade] }),
    read({ key: 'new', label: 'New borrowing', name: 'Bonds sold, 12 months', unit: DOLLARS, points: NEW_BONDS[grade] }),
    read({ key: 'banks', label: 'Bank lending', name: 'Banks tightening, less easing', unit: COUNT, draw: 'steps', points: REFINANCING.banks.large.map(({ quarter, net }) => ({ date: quarter, value: net })) }),
  ]
}
const studyOf = (grade: GradeKey): StudyView => {
  const series: InstrumentSeries[] = [{ key: grade, label: gradeLabel(grade), points: lighter(SPREADS[grade]) }]
  return {
    series, unit: SPREAD, ranges: rangesFor(series, ['1Y', '5Y', '10Y', 'All'], RATE_CHANGE), marks: HAPPENED.map(([date, label]) => ({ key: date, date, label })),
    next: { label: 'Fed decision', date: nextDecision('USD', LAST_DAY), href: boardHref('central-bank', 'federal-reserve') }, measures: measuresOf(grade), usualLabel: 'Usual range, 20 years',
  }
}

/** Other markets for corporate bonds: why each is there, and for each grade it sells, the tie with the US one and its change over a year. */
type Around = readonly [tie: number, year: number] | null
const AROUND: readonly (readonly [name: string, group: string, basis: string, investment: Around, high: Around])[] = [
  ['Euro area', 'Europe', 'many US companies borrow there', [0.8, -0.07], [0.9, -0.24]], ['United Kingdom', 'Europe', 'bought by the same investors', [0.7, -0.03], [0.8, 0.12]], ['Sweden', 'Europe', 'mostly property companies', [0.5, -0.11], [0.6, -0.46]],
  ['Switzerland', 'Europe', 'foreign companies borrow there', [0.4, 0.02], null], ['Poland', 'Europe', 'banks and energy, sold in euros', [0.5, -0.16], [0.6, -0.31]],
  ['Canada', 'Americas', 'banks and pipelines', [0.8, -0.05], [0.8, -0.09]], ['Mexico', 'Americas', 'borrows in dollars', [0.6, 0.09], [0.7, 0.37]], ['Brazil', 'Americas', 'borrows in dollars', [0.5, 0.14], [0.6, 0.52]], ['Chile', 'Americas', 'mines and power companies', null, [0.4, 0.18]],
  ['Australia', 'Asia and Pacific', 'mostly banks', [0.6, -0.04], null], ['Japan', 'Asia and Pacific', 'sold mostly at home', [0.3, 0.06], null], ['South Korea', 'Asia and Pacific', 'exporters borrow in dollars', [0.5, -0.09], null],
  ['China', 'Asia and Pacific', 'mostly property companies', [0.2, -0.12], [0.3, -0.88]], ['India', 'Asia and Pacific', 'power and transport', [0.4, -0.1], [0.5, -0.41]], ['Indonesia', 'Asia and Pacific', 'coal and property', null, [0.5, 0.21]], ['South Africa', 'Africa', 'mines and telecoms', [0.4, 0.05], [0.5, -0.19]],
]
const connectionsOf = (grade: GradeKey): Connection[] => AROUND.flatMap(([name, group, basis, ...by], index): Connection[] => {
  const found = by[AT[grade]]
  if (!found) return []
  const { mini, change } = yieldBeside(SPREADS[grade], found[0], found[1], 3501 + index * 7)
  return [{ key: name.toLowerCase().replace(/ /g, '-'), kind: 'credit', name, ...(name === 'United Kingdom' && { short: SHORT_NAMES['united-kingdom'] }), group, basis, tie: found[0], mini, change: { ...change, period: `${change.period}, ${GRADES[AT[grade]].short.toLowerCase()}` } }]
})

export const OVERVIEW: CreditOverview = {
  studies: byKey(GRADE_KEYS, studyOf),
  earned: EARNED.map(([key, label, date]) => ({
    key, label, date,
    parts: GRADE_KEYS.map((grade) => {
      const government = valueOn(US[MATCHED[grade]], date), spread = valueOn(SPREADS[grade], date)
      return { grade: gradeLabel(grade), government, spread, total: round(government + spread) }
    }),
  })),
  history: HISTORY,
  connections: byKey(GRADE_KEYS, connectionsOf),
  lastYear: byKey(GRADE_KEYS, (grade) => trendOver(SPREADS[grade], '1Y', RATE_CHANGE).mini),
}

/* ---------- Companies ---------- */

const middle = (values: readonly number[]) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)]
const QUALITIES = ['AA and higher', 'A', 'BBB', 'BB', 'B and lower'] as const
const fund = (code: string, name: string, band: 'mixed' | 'investment' | 'high-yield', average: number, cost: number, held: number, mix: readonly number[]): BondFund => ({
  key: code, name, href: code === 'QABND' ? boardHref('fund', 'qabnd') : stockHref(code), from: 0, to: 0, band, average, cost, mix, yield: held,
})
const FUNDS: BondFund[] = [
  fund('QACRP', 'Qa Company Bond ETF', 'investment', 10.6, 0.14, 5.05, [9, 42, 49, 0, 0]), fund('QASCB', 'Qa Short Company Bond ETF', 'investment', 2.8, 0.04, 4.58, [12, 46, 42, 0, 0]), fund('QALCB', 'Qa Long Company Bond ETF', 'investment', 22.4, 0.08, 5.62, [11, 41, 48, 0, 0]),
  fund('QABBB', 'Qa Lower Grade ETF', 'mixed', 7.1, 0.25, 5.74, [0, 0, 52, 48, 0]), fund('QAHYB', 'Qa High Yield ETF', 'high-yield', 4.9, 0.4, 7.12, [0, 0, 1, 53, 46]), fund('QASHY', 'Qa Short High Yield ETF', 'high-yield', 2.6, 0.3, 6.71, [0, 0, 2, 58, 40]),
  fund('QATOT', 'Qa Total Bond ETF', 'mixed', 8.6, 0.03, 4.53, [76, 11, 13, 0, 0]), fund('QACOR', 'Qa Core Income ETF', 'mixed', 6.8, 0.36, 5.21, [54, 17, 19, 7, 3]), fund('QAFAL', 'Qa Downgraded Bond ETF', 'high-yield', 6.2, 0.25, 6.38, [0, 0, 6, 79, 15]),
  fund('QABND', FUND_NAMES.QABND, 'mixed', 8.4, 0.03, 4.5, [78.6, 11.5, 9.9, 0, 0]),
]
const ENDS = 5
/** The highest and the lowest of a group; the whole group when it is hardly longer than both. */
const payingOf = (grade: GradeKey, sector: string) => {
  const rows = ISSUERS.filter((issuer) => issuer.gradeKey === grade && (sector === 'all' || issuer.sector === sector)).sort((a, b) => b.spread - a.spread)
    .map((issuer): RankedRow => ({ key: issuer.key, name: issuer.name, href: issuer.href, value: issuer.spread, basis: `${issuer.rating}, ${issuer.sector.toLowerCase()}` }))
  const long = rows.length > ENDS * 2 + 2
  return { rows: long ? [...rows.slice(0, ENDS), ...rows.slice(-ENDS)] : rows, lowest: long ? ENDS : 0, of: rows.length, middle: rows.length ? middle(rows.map((row) => row.value!)) : 0 }
}

export const COMPANIES_TAB: CreditCompanies = {
  sectors: SECTOR_CHOICES.map(({ key, label }) => ({ key: key === 'all' ? key : label, label })),
  issuers: ISSUERS.map(({ key, name, code, href, sector, grade, debt, size, moves, spread, rating, carry }) => ({ key, name, code, href, sector, grade, debt, size, moves, spread, rating, carry })),
  groups: GROUP_MOVES,
  least: LEAST,
  paying: byKey(GRADE_KEYS, (grade) => byKey(['all', ...SECTOR_KEYS.map((key) => SECTORS[key])], (sector) => payingOf(grade, sector))),
  middle: { owed: middle(ISSUERS.map((issuer) => issuer.carry.at(-1)!.owed)), covers: middle(ISSUERS.map((issuer) => issuer.carry.at(-1)!.covers)) },
  qualities: QUALITIES,
  funds: FUNDS,
}
