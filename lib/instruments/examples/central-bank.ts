import type { ExpectedLine, HeatCell, HeatColumn, HeatRow, OverlayLine } from '../charts-time'
import type { BankOverview, BankPath, MeetingOutcome, RateCycle } from '../economy'
import type { EventRow } from '../events'
import { formatInstrumentDate, formatInstrumentRange, formatInstrumentValue } from '../format'
import type { StudyView } from '../study'
import type { Connection, InstrumentIdentity, InstrumentSeries, InstrumentUnit, SeriesPoint } from '../view'
import { onDay } from '../../when'
import { BANKS, decisionDays, expectedOn, expectedPath, policyMonths, stepsOf } from './banks'
import { pageHref } from './open'
import { TEN_YEAR, US } from './bonds'
import { changeOver, RATE_CHANGE, rangesFor, standing, trendOver, madeLink } from './derive'
import { bell, INFLATION_12M, LAST_DAY, monthlySeries, POLICY_MIDDLE, POLICY_RATE, quantile, RATE_CHANGED, RATE_MONTH, seeded, UNEMPLOYMENT, WORLD_SHARES } from './economy'
import { dailySeries, weeklySeries } from './seed'
import { average, byDate, monthsAfter, round } from './sums'

/** Example data for the Federal Reserve. Every number is invented; what follows from another number is worked out from it. */

const PERCENT: InstrumentUnit = { kind: 'percent' }
const MIDDLE = byDate(POLICY_MIDDLE)
const NOW = POLICY_RATE[POLICY_RATE.length - 1]
const RATE: InstrumentUnit = { kind: 'percent', decimals: 2 }
const RANGES = ['1Y', '5Y', '10Y', 'All'] as const
const monthsBetween = (from: string, to: string) => (Number(to.slice(0, 4)) - Number(from.slice(0, 4))) * 12 + Number(to.slice(5, 7)) - Number(from.slice(5, 7))

/* ---------- Other banks ---------- */

const HEAT_MONTHS = Array.from({ length: 36 }, (_, index) => monthsAfter(RATE_MONTH, index - 35))

function moves(rate: readonly SeriesPoint[]): HeatCell[] {
  const at = byDate(rate)
  return HEAT_MONTHS.map((month) => {
    const by = round(at.get(month)! - at.get(monthsAfter(month, -1))!)
    return by === 0 ? { state: 'hold' } : { state: by > 0 ? 'raise' : 'cut', strength: Math.min(1, 0.35 + Math.abs(by) * 0.65), note: `By ${formatInstrumentValue(Math.abs(by), { kind: 'points' })}` }
  })
}
const percent = (value: number) => formatInstrumentValue(value, { kind: 'points' }).replace(/ ?pts$/, '%')
const bankRow = (key: string, label: string, region: string, slug: string, rate: readonly SeriesPoint[], end: string): HeatRow & { region: string } => ({ key, label, region, href: pageHref('central-bank', slug), cells: moves(rate), end })

/* ---------- Overview ---------- */

const real: SeriesPoint[] = INFLATION_12M.map((point) => ({ date: point.date, value: round(MIDDLE.get(point.date)! - point.value) }))
/** The middle of the target, held level between moves: a value a month, and one on the eve of each move. */
const RATE_DAYS: SeriesPoint[] = (() => {
  const steps = stepsOf('USD'), eve = (date: string) => new Date(Date.parse(date) - 86_400_000).toISOString().slice(0, 10)
  const dates = [...steps.flatMap(([date]) => (date === steps[0][0] ? [date] : [eve(date), date])), ...POLICY_MIDDLE.map((point) => `${point.date}-01`).filter((date) => date > steps[0][0]), ...steps.at(-1)![0] < LAST_DAY ? [LAST_DAY] : []]
  let at = 0
  return [...new Set(dates)].sort().map((date) => { while (steps[at + 1]?.[0] <= date) at += 1; return { date, value: steps[at][1] } })
})()

/** The month of the first cut (or rise) of each turn of a point or more. */
function turns(kind: 'cuts' | 'rises'): string[] {
  const sign = kind === 'cuts' ? 1 : -1
  const found: string[] = []
  let edge = POLICY_MIDDLE[0], looking = false
  for (const point of POLICY_MIDDLE) {
    if (!looking) {
      // Wait until the rate has gone a point the other way since the last turn.
      if ((point.value - edge.value) * sign >= 1) { looking = true; edge = point } else if ((point.value - edge.value) * sign < 0) edge = point
    } else if ((point.value - edge.value) * sign >= 0) edge = point
    else if ((edge.value - point.value) * sign >= 1) { found.push(monthsAfter(edge.date, 1)); looking = false; edge = point }
  }
  return found.filter((date) => date >= '1974-01')
}
const SHARES = byDate(WORLD_SHARES)
function cycle(kind: 'cuts' | 'rises'): RateCycle {
  const starts = turns(kind)
  const newest = starts[starts.length - 1]
  const lines = (value: (from: string, month: string) => number): OverlayLine[] => starts.map((from) => ({
    key: from, label: formatInstrumentDate(from), current: from === newest,
    path: Array.from({ length: Math.min(36, monthsBetween(from, RATE_MONTH)) + 1 }, (_, step) => ({ step, value: value(from, monthsAfter(from, step)) })),
  }))
  return {
    rate: lines((from, month) => round(MIDDLE.get(month)! - MIDDLE.get(monthsAfter(from, -1))!)),
    shares: lines((from, month) => round((SHARES.get(month)! / SHARES.get(monthsAfter(from, -1))! - 1) * 100, 1)),
  }
}

/* ---------- The path ahead ---------- */

const MEETINGS = decisionDays('USD').filter((date) => date > LAST_DAY)
const low = (steps: number) => NOW.value + steps * 0.25
const outcomeOf = (steps: number, move: string, now: number, before: number): MeetingOutcome => ({ key: String(steps), label: formatInstrumentRange(low(steps), low(steps) + 0.25, PERCENT), move, now, before })
const OUTCOMES = [outcomeOf(-1, 'Cut', 31, 44), outcomeOf(0, 'Hold', 66, 53), outcomeOf(1, 'Raise', 3, 3)]
/** What a set of chances comes to: the middle of each outcome by its chance. */
export const PRICED_MEETING = round(OUTCOMES.reduce((sum, item) => sum + (low(Number(item.key)) + 0.125) * item.now, 0) / 100)
/** What the market expects after each meeting, from the banks' one path. */
const PRICED = MEETINGS.map((date) => expectedOn('USD', date))
const AFTER = expectedPath('USD').filter(({ date }) => date > MEETINGS[MEETINGS.length - 1])
const YEAR_AGO = [3.12, 3.05, 3.02, 2.98, 2.97, 2.96, 2.96, 2.98]
const meetingLines = MEETINGS.map((date, index) => dailySeries('2025-12-18', {
  seed: 1201, noise: 0.022, absolute: true, decimals: 2, memory: 0.96,
  through: [['2025-12-18', YEAR_AGO[index]], ['2026-04-15', YEAR_AGO[index] + 0.42 - index * 0.01], ['2026-06-17', YEAR_AGO[index] + 0.16], ['2026-09-10', PRICED[index] + 0.2 - index * 0.004], ['2026-11-18', PRICED[index] - 0.07 + index * 0.004], [LAST_DAY, PRICED[index]]],
  // The last close is the price of today's path: one value, whichever block says it.
}).map((point) => (point.date === LAST_DAY ? { ...point, value: PRICED[index] } : point)))

const LONG_PATH: readonly (readonly [string, number])[] = [...['2027-12', '2028-06', '2028-12'].map((month) => [month, expectedOn('USD', `${month}-15`)] as const), ['2029-12', 3.02]]
/** What came after, as far as it is known; past that, today's market path. */
const future = new Map([...MIDDLE, ...monthlySeries('2027-01', { seed: 9, noise: 0, absolute: true, through: [['2027-01', PRICED[0]], ...LONG_PATH] }, { to: '2029-12' }).map((point) => [point.date, point.value] as const)])

/** How far from its middle the rate at each meeting of the year ahead may land, points; the quarters after it go on from there. */
const UNSURE = [0.13, 0.19, 0.25, 0.3, 0.36, 0.42, 0.48, 0.54], LATER = [0.64, 0.74, 0.83, 0.92]
const QUARTERS: readonly (readonly [month: string, middle: number, unsure: number])[] = [...[1, 3, 5, 7].map((at) => [MEETINGS[at].slice(0, 7), PRICED[at], UNSURE[at]] as const), ...AFTER.map(({ date, value }, index) => [date.slice(0, 7), value, LATER[index]] as const)]
const STEPS = [4, 3, 2, 1, 0, -1, -2, -3, -4, -5, -6, -7]
/** Whole percents that add up to 100, one for each step, the rounding left with the largest. */
function chancesOf(middle: number, unsure: number): number[] {
  const raw = STEPS.map((step) => Math.exp(-(((low(step) + 0.125 - middle) / unsure) ** 2) / 2))
  const sum = raw.reduce((total, value) => total + value, 0)
  const whole = raw.map((value) => Math.round((value / sum) * 100))
  whole[whole.indexOf(Math.max(...whole))] += 100 - whole.reduce((total, value) => total + value, 0)
  return whole
}
const chances = QUARTERS.map(([, middle, unsure]) => chancesOf(middle, unsure))
/** The middle two thirds of a set of chances, each spread evenly over its own quarter point: the path's range is the table read again. */
function middleOf(set: readonly number[]): { low: number; high: number } {
  const at = (share: number) => {
    let below = 0
    for (let index = STEPS.length - 1; index >= 0; index -= 1) {
      if (set[index] > 0 && below + set[index] >= share) return round(low(STEPS[index]) + ((share - below) / set[index]) * 0.25)
      below += set[index]
    }
    return low(STEPS[0]) + 0.25
  }
  return { low: at(100 / 6), high: at(500 / 6) }
}

const market: ExpectedLine = {
  key: 'market', label: 'Market', asOf: LAST_DAY,
  points: [
    // The next meeting has its own chances, printed on the overview.
    ...MEETINGS.map((date, index) => ({ date, value: PRICED[index], ranges: [middleOf(index === 0 ? STEPS.map((step) => OUTCOMES.find((item) => item.key === String(step))?.now ?? 0) : chancesOf(PRICED[index], UNSURE[index]))] })),
    ...['2028-06', '2028-12'].map((month) => ({ date: `${month}-15`, value: expectedOn('USD', `${month}-15`), ranges: [middleOf(chances[QUARTERS.findIndex(([key]) => key === month)])] })),
  ],
}
const DOTS: readonly (readonly [string, number, readonly number[]])[] = [
  ['2027-12-31', 3.125, [1, 1, 3, 4, 5, 2, 2, 1]], ['2028-12-31', 3, [1, 2, 3, 5, 4, 2, 1, 1]], ['2029-12-31', 3, [2, 2, 3, 4, 4, 2, 1, 1]],
]
const officials: ExpectedLine = {
  key: 'officials', label: 'Fed officials', asOf: '2026-12-09',
  points: DOTS.map(([date, middle, counts]) => {
    const each = counts.flatMap((count, index) => Array.from({ length: count }, () => middle + (index - 4 + (date === '2027-12-31' ? 0 : 1)) * 0.25))
    return { date, value: quantile(each, 0.5), each }
  }),
}
const survey: ExpectedLine = { key: 'survey', label: 'Economists', asOf: '2026-11-13', points: [['2027-03-31', 3.3], ['2027-06-30', 3.2], ['2027-09-30', 3.1], ['2027-12-31', 3], ['2028-12-31', 2.9]].map(([date, value]) => ({ date: date as string, value: value as number })) }

const lastYear: ExpectedLine[] = Array.from({ length: 12 }, (_, index) => {
  const asOf = meetingLines[0].find((point) => point.date.startsWith(monthsAfter('2025-12', index)) && !point.date.endsWith('01-01'))!.date
  const at = (line: readonly SeriesPoint[]) => line.find((point) => point.date === asOf)!.value
  return { key: asOf, label: 'Market', asOf, points: MEETINGS.map((date, meeting) => ({ date, value: at(meetingLines[meeting]) })) }
})

/** A past path: part of the move that came was seen, the rest was not. */
function pastPath(source: 'market' | 'officials', asOf: string, index: number): ExpectedLine {
  const from = asOf.slice(0, 7)
  const start = MIDDLE.get(from)!
  const random = seeded((source === 'market' ? 61_000 : 62_000) + index)
  const seen = source === 'market' ? 0.35 : 0.24
  const lean = (source === 'market' ? -0.012 : 0.016) + bell(random) * 0.009
  const months = source === 'market' ? [3, 6, 9, 12, 18, 24, 30] : [12, 24, 36].map((ahead) => ahead - Number(from.slice(5)) + 12).map((ahead) => (ahead > 36 ? 36 : ahead)).filter((ahead, at, all) => all.indexOf(ahead) === at)
  return {
    key: asOf, label: source === 'market' ? 'Market' : 'Fed officials', asOf,
    points: months.map((ahead) => ({ date: monthsAfter(from, ahead), value: round(Math.max(0.1, start + ((future.get(monthsAfter(from, ahead)) ?? start) - start) * seen + lean * ahead)) })),
  }
}
const EDITIONS = Array.from({ length: 24 }, (_, index) => monthsAfter('2014-12', index * 6)).map((month) => `${month}-${month.endsWith('06') ? '17' : '16'}`)
const past = [
  { key: 'market', label: 'Market', editions: EDITIONS.map((asOf, index) => pastPath('market', asOf, index)) },
  { key: 'officials', label: 'Fed officials', editions: EDITIONS.map((asOf, index) => pastPath('officials', asOf, index)) },
]
/** The path's value a number of months ahead, on the straight line between its points. */
function ahead(path: ExpectedLine, months: number): number {
  const from = path.asOf.slice(0, 7)
  const points = [{ step: 0, value: MIDDLE.get(from)! }, ...path.points.map((point) => ({ step: monthsBetween(from, point.date), value: point.value! }))]
  const next = points.findIndex((point) => point.step >= months)
  const a = points[Math.max(0, next - 1)], b = points[next < 0 ? points.length - 1 : next]
  return a.step === b.step ? b.value : a.value + ((b.value - a.value) * (months - a.step)) / (b.step - a.step)
}
const missOf = (editions: readonly ExpectedLine[], months: number) => {
  const sizes = editions.flatMap((path) => { const month = monthsAfter(path.asOf.slice(0, 7), months); return month <= RATE_MONTH ? [Math.abs(ahead(path, months) - MIDDLE.get(month)!)] : [] })
  return { value: round(average(sizes)), count: sizes.length }
}

/* ---------- The first chapter ---------- */

/** What the market expected of the rate 12 months on: from its past paths, then from the price of each coming meeting. */
const EXPECTED_YEAR: SeriesPoint[] = (() => {
  const YEAR = 365 * 86_400_000, first = meetingLines[0][0].date
  const before = POLICY_MIDDLE.filter(({ date }) => date >= '1995-01' && date < '2014-12').map(({ date, value }) => [date, Math.max(0.1, value + (MIDDLE.get(monthsAfter(date, 12))! - value) * 0.35 - 0.14)] as const)
  const editions = past[0].editions.filter(({ asOf }) => asOf < '2025-12').map((path) => [path.asOf, ahead(path, 12)] as const)
  const priced = meetingLines[0].map(({ date }, day): SeriesPoint => {
    const target = Date.parse(date) + YEAR, next = Math.max(1, MEETINGS.findIndex((meeting, index) => Date.parse(meeting) >= target || index === MEETINGS.length - 1))
    const [from, to] = [Date.parse(MEETINGS[next - 1]), Date.parse(MEETINGS[next])], part = Math.min(1, Math.max(0, (target - from) / (to - from)))
    return { date, value: round(meetingLines[next - 1][day].value * (1 - part) + meetingLines[next][day].value * part) }
  })
  return [...weeklySeries('1995-01-06', { seed: 1307, noise: 0.05, absolute: true, memory: 0.8, through: [...before, ...editions, [first, priced[0].value]] }, '2025-12-12').map((point) => ({ ...point, value: Math.max(0.05, point.value) })), ...priced]
})()
/** Everything the bank holds, each Wednesday. */
const ASSETS = weeklySeries('2003-01-01', { seed: 1319, noise: 0.006, decimals: 0, memory: 0.9, through: ([['2003-01-01', 0.73], ['2008-08-27', 0.91], ['2008-12-17', 2.24], ['2010-06-30', 2.33], ['2011-07-06', 2.87], ['2012-12-05', 2.86], ['2014-11-05', 4.49], ['2017-10-04', 4.46], ['2019-08-28', 3.76], ['2020-02-26', 4.16], ['2020-06-10', 7.17], ['2022-04-13', 8.96], ['2024-06-12', 7.25], ['2025-10-29', 6.59], ['2026-12-16', 6.48]] as const).map(([date, value]) => [date, value * 1e12] as const) }, '2026-12-16')
  .map((point) => (point.date === '2026-12-16' ? { ...point, value: 6.48e12 } : { ...point, value: Math.round(point.value / 1e9) * 1e9 }))
const TEN_DAYS = [...TEN_YEAR.filter((point) => point.date < US['10y'][0].date.slice(0, 7)), ...US['10y']]

const HAPPENED = [
  ['1979-10-06', 'Rates left free to rise'], ['1987-10-19', 'Shares crash'], ['2001-09-17', 'Cut after the attacks'], ['2008-09-15', 'Banking crisis'], ['2008-12-16', 'Rate near zero'], ['2015-12-16', 'First rise in 9 years'], ['2020-03-16', 'Rate near zero'], ['2022-03-16', 'First rise since 2018'], ['2024-09-18', 'First cut since 2020'],
  ['2026-06-17', 'Last cut'],
] as const
/** The rate, and the readings it is studied by. */
const FED_STUDY: StudyView = (() => {
  const series: InstrumentSeries[] = [{ key: 'rate', label: 'Policy rate', points: RATE_DAYS }], ranges = rangesFor(series, RANGES, RATE_CHANGE)
  return {
    series, unit: RATE, ranges, usualLabel: 'Usual range, 20 years',
    marks: HAPPENED.map(([date, label]) => ({ key: date, date, label })), next: { label: 'Minutes', date: '2026-12-30' },
    measures: [
      { key: 'inflation', label: 'Inflation', name: 'US consumer prices over 12 months', unit: PERCENT, points: INFLATION_12M, ...standing(INFLATION_12M) },
      { key: 'unemployment', label: 'Unemployment', name: 'US unemployment', unit: PERCENT, points: UNEMPLOYMENT, ...standing(UNEMPLOYMENT) },
      { key: 'expected', label: 'Expected rate', name: 'Policy rate the market expects in 12 months', href: pageHref('central-bank', 'federal-reserve', 'path'), unit: RATE, points: EXPECTED_YEAR, ...standing(EXPECTED_YEAR) },
      { key: 'tenYear', label: '10-year yield', name: 'US 10-year government bond yield', href: pageHref('yields', 'united-states'), unit: RATE, points: TEN_DAYS, ...standing(TEN_DAYS) },
      { key: 'real', label: 'Real rate', name: 'Policy rate less inflation', unit: RATE, points: real, ...standing(real) },
      { key: 'assets', label: 'Assets held', name: 'Bonds and other assets held', unit: { kind: 'money-compact', currency: 'USD' }, points: ASSETS, ...standing(ASSETS) },
    ],
  }
})()

export const FED_OVERVIEW: BankOverview = {
  study: FED_STUDY,
  lastYear: trendOver(policyMonths('USD', '2025-12'), '1Y', RATE_CHANGE).mini,
  meeting: { date: MEETINGS[0], asOf: LAST_DAY, before: '2026-11-18', outcomes: OUTCOMES },
  months: HEAT_MONTHS.map((month): HeatColumn => ({ key: month, label: month.endsWith('-01') || month === HEAT_MONTHS[0] ? month.slice(0, 4) : '', date: month })),
  banks: [
    ...BANKS.map(({ currency, name, region, slug }) => {
      const line = currency === 'USD' ? POLICY_MIDDLE : policyMonths(currency, '2022-12')
      return bankRow(slug, name, region, slug, line, currency === 'USD' ? formatInstrumentRange(NOW.value, NOW.to!, PERCENT) : percent(line[line.length - 1].value))
    }),
  ],
  cycles: { cuts: cycle('cuts'), rises: cycle('rises') },
}

const LEVEL: InstrumentUnit = { ...RATE, most: 4 }
export const FED_CHANGES: EventRow[] = POLICY_MIDDLE.flatMap(({ date, value }, index) => {
  const before = POLICY_MIDDLE[index - 1]
  return !before || before.value === value ? [] : [{ key: date, date, kind: 'rate_change' as const, when: onDay(date), coming: false, name: value > before.value ? 'Raised' : 'Cut', href: null, note: null, figure: { text: formatInstrumentValue(value, LEVEL), small: `from ${formatInstrumentValue(before.value, LEVEL)}` } }]
}).reverse()

export const FED_PATH: BankPath = {
  actual: { label: 'Policy rate', points: POLICY_MIDDLE },
  market, officials, survey, rangeLabel: 'Market, middle two thirds', lastYear,
  meetings: MEETINGS.map((date, index) => ({ key: date, date, points: meetingLines[index], change: changeOver(meetingLines[index], 'All', RATE_CHANGE)! })),
  past,
  misses: [[6, '6 months'], [12, '1 year'], [24, '2 years']].map(([months, label]) => {
    const [ours, theirs] = past.map((source) => missOf(source.editions, months as number))
    return { key: String(months), label: label as string, name: `${label} ahead, ${ours.count} paths`, values: [ours.value, theirs.value] }
  }),
  outcomes: {
    quarters: QUARTERS.map(([month], index): HeatColumn => ({ key: month, label: formatInstrumentDate(month), short: index === 0 || month.endsWith('-03') ? `Q1 ${month.slice(2, 4)}` : `Q${Number(month.slice(5)) / 3}`, date: month })),
    rows: STEPS.map((step, row): HeatRow => ({ key: String(step), label: formatInstrumentRange(low(step), low(step) + 0.25, PERCENT), cells: chances.map((column) => ({ value: column[row] })), end: step === 0 ? 'Rate now' : undefined })),
  },
}

export const FED_IDENTITY: InstrumentIdentity = {
  kind: 'central-bank', name: 'Federal Reserve', code: null, line: 'Policy rate', lineEnd: `next meeting ${formatInstrumentDate(MEETINGS[0])}`,
  value: { value: NOW.value, to: NOW.to, unit: PERCENT, dateLabel: 'Since', date: RATE_CHANGED },
  change: changeOver(POLICY_RATE, '1Y', RATE_CHANGE),
}

const SHORT: Readonly<Record<string, string>> = { EUR: 'Euro area', GBP: 'UK', CAD: 'Canada', BRL: 'Brazil', MXN: 'Mexico', CHF: 'Switzerland', SEK: 'Sweden', NOK: 'Norway', PLN: 'Poland', JPY: 'Japan', AUD: 'Australia', INR: 'India', KRW: 'South Korea' }
/** The other banks: why each stands beside the Fed, and how closely their rates moved over one year. */
const TIES: Readonly<Record<string, readonly [basis: string, tie: number]>> = {
  CAD: ['trades mostly with the US', 0.71], MXN: ['follows the Fed closely', 0.78], BRL: ['cuts from a high rate', 0.52],
  EUR: ['sets the rate for the euro area', 0.46], GBP: ['cuts at the same pace', 0.74], CHF: ['keeps its rate near zero', 0.12], SEK: ['trades mostly with the euro area', -0.21], NOK: ['weighs oil income', 0.38], PLN: ['cuts as inflation falls', 0.49],
  JPY: ['raises while others cut', -0.44], AUD: ['raises again since 2026', -0.4], INR: ['weighs growth against food prices', 0.17], KRW: ['weighs the won against the dollar', 0.29],
}
export const FED_CONNECTIONS: Connection[] = BANKS.filter((bank) => bank.currency !== 'USD').map(({ currency, name, slug, region }) => ({
  key: slug, kind: 'central-bank', name, short: SHORT[currency], group: region, href: pageHref('central-bank', slug), basis: TIES[currency][0], link: madeLink(TIES[currency][1], Object.keys(TIES).length), ...trendOver(policyMonths(currency, '2025-12'), '1Y', RATE_CHANGE),
}))
