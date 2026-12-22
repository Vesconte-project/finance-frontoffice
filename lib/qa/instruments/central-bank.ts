import type { ExpectedLine, HeatCell, HeatColumn, HeatRow, OverlayLine } from '../../instruments/charts-time'
import type { BankOverview, BankPath, Choices, LineRange, MeetingOutcome, RateCycle } from '../../instruments/economy'
import { formatInstrumentDate, formatInstrumentRange, formatInstrumentValue } from '../../instruments/format'
import type { Connection, InstrumentFact, InstrumentIdentity, InstrumentSeries, InstrumentUnit, SeriesPoint } from '../../instruments/view'
import { boardHref } from './board'
import { changeOver, PRICE_CHANGE, RATE_CHANGE, rangesFor, STATISTIC_CHANGE, trendOver } from './derive'
import { average, bell, byDate, INFLATION_12M, LAST_DAY, monthlySeries, monthsAfter, POLICY_MIDDLE, POLICY_RATE, quantile, RATE_CHANGED, RATE_MONTH, round, seeded, TEN_YEAR, WORLD_SHARES } from './economy'
import { dailySeries } from './seed'

/** Example data for the Federal Reserve. Every number is invented; what follows from another number is worked out from it. */

const PERCENT: InstrumentUnit = { kind: 'percent' }
const MIDDLE = byDate(POLICY_MIDDLE)
const NOW = POLICY_RATE[POLICY_RATE.length - 1]
const RANGES = ['1Y', '5Y', '10Y', 'All'] as const
const monthsBetween = (from: string, to: string) => (Number(to.slice(0, 4)) - Number(from.slice(0, 4))) * 12 + Number(to.slice(5, 7)) - Number(from.slice(5, 7))

/* ---------- Other banks ---------- */

type Through = readonly (readonly [string, number])[]
/** A rate moved in quarter points at every other month, along an outline. */
function bankRate(seed: number, from: string, through: Through): SeriesPoint[] {
  const outline = monthlySeries(from, { seed, noise: 0.02, absolute: true, through }, { to: RATE_MONTH })
  let rate = Math.round(outline[0].value * 4) / 4
  return outline.map((point, index) => {
    if ((index + seed) % 3 !== 1 && Math.abs(point.value - rate) >= 0.13) rate = Math.round(point.value * 4) / 4
    return { date: point.date, value: rate }
  })
}
const EURO = bankRate(3, '1999-01', [['1999-01', 3], ['1999-06', 2.5], ['2000-10', 4.75], ['2003-06', 2], ['2005-11', 2], ['2007-06', 4], ['2008-07', 4.25], ['2009-05', 1], ['2011-07', 1.5], ['2013-11', 0.25], ['2016-03', 0], ['2022-07', 0.5], ['2023-09', 4], ['2024-06', 3.75], ['2025-06', 2], [RATE_MONTH, 2]])
const BRITAIN = bankRate(5, '1975-01', [['1975-01', 11.5], ['1977-10', 5], ['1979-11', 17], ['1982-11', 9], ['1985-01', 12], ['1988-05', 7.5], ['1989-10', 15], ['1994-02', 5.25], ['1998-06', 7.5], ['2003-07', 3.5], ['2007-07', 5.75], ['2009-03', 0.5], ['2016-08', 0.25], ['2018-08', 0.75], ['2020-03', 0], ['2021-11', 0], ['2023-08', 5.25], ['2024-07', 5.25], ['2025-08', 4], [RATE_MONTH, 3.5]])
const BANKS: readonly (readonly [string, string, string, string, Through])[] = [
  ['boc', 'Bank of Canada', 'Americas', 'bank-of-canada', [['2022-12', 4.25], ['2023-07', 5], ['2024-05', 5], ['2025-09', 2.5], [RATE_MONTH, 2.25]]],
  ['bcb', 'Central Bank of Brazil', 'Americas', 'central-bank-of-brazil', [['2022-12', 13.75], ['2023-07', 13.75], ['2024-05', 10.5], ['2024-09', 10.75], ['2025-06', 15], ['2026-02', 15], [RATE_MONTH, 12.5]]],
  ['mxn', 'Bank of Mexico', 'Americas', 'bank-of-mexico', [['2022-12', 10.5], ['2023-04', 11.25], ['2024-03', 11], ['2025-12', 7], [RATE_MONTH, 6.5]]],
  ['snb', 'Swiss National Bank', 'Europe', 'swiss-national-bank', [['2022-12', 1], ['2023-06', 1.75], ['2024-03', 1.5], ['2025-06', 0], [RATE_MONTH, 0]]],
  ['rix', 'Bank of Sweden', 'Europe', 'bank-of-sweden', [['2022-12', 2.5], ['2023-09', 4], ['2024-05', 3.75], ['2025-09', 1.75], ['2026-06', 1.75], [RATE_MONTH, 2]]],
  ['nob', 'Bank of Norway', 'Europe', 'bank-of-norway', [['2022-12', 2.75], ['2023-12', 4.5], ['2025-05', 4.5], ['2025-09', 4], [RATE_MONTH, 3.75]]],
  ['nbp', 'Bank of Poland', 'Europe', 'bank-of-poland', [['2022-12', 6.75], ['2023-08', 6.75], ['2023-10', 5.75], ['2025-04', 5.75], ['2025-12', 4], [RATE_MONTH, 3.75]]],
  ['boj', 'Bank of Japan', 'Asia and Pacific', 'bank-of-japan', [['2022-12', 0], ['2024-02', 0], ['2024-08', 0.25], ['2025-01', 0.5], ['2025-12', 0.75], [RATE_MONTH, 1.25]]],
  ['rba', 'Bank of Australia', 'Asia and Pacific', 'bank-of-australia', [['2022-12', 3], ['2023-11', 4.25], ['2025-01', 4.25], ['2025-08', 3.5], ['2026-02', 3.75], [RATE_MONTH, 4]]],
  ['rbi', 'Bank of India', 'Asia and Pacific', 'bank-of-india', [['2022-12', 6.25], ['2023-02', 6.5], ['2025-01', 6.5], ['2025-12', 5.25], [RATE_MONTH, 5.25]]],
  ['bok', 'Bank of Korea', 'Asia and Pacific', 'bank-of-korea', [['2022-12', 3.25], ['2023-01', 3.5], ['2024-09', 3.5], ['2025-05', 2.5], [RATE_MONTH, 2.5]]],
]
const HEAT_MONTHS = Array.from({ length: 48 }, (_, index) => monthsAfter(RATE_MONTH, index - 47))

function moves(rate: readonly SeriesPoint[]): HeatCell[] {
  const at = byDate(rate)
  return HEAT_MONTHS.map((month) => {
    const by = round(at.get(month)! - at.get(monthsAfter(month, -1))!)
    return by === 0 ? { state: 'hold' } : { state: by > 0 ? 'raise' : 'cut', strength: Math.min(1, 0.35 + Math.abs(by) * 0.65), note: `By ${formatInstrumentValue(Math.abs(by), { kind: 'points' })}` }
  })
}
const percent = (value: number) => formatInstrumentValue(value, { kind: 'points' }).replace(/ ?pts$/, '%')
const bankRow = (key: string, label: string, region: string, slug: string, rate: readonly SeriesPoint[], end: string): HeatRow & { region: string } => ({ key, label, region, href: boardHref('central-bank', slug), cells: moves(rate), end })

/* ---------- Overview ---------- */

const rate: InstrumentSeries = { key: 'rate', label: 'Policy rate', points: POLICY_RATE, draw: 'steps' }
const inflation: InstrumentSeries = { key: 'inflation', label: 'US inflation', points: INFLATION_12M }
const real: InstrumentSeries = { key: 'real', label: 'After inflation', points: INFLATION_12M.map((point) => ({ date: point.date, value: round(MIDDLE.get(point.date)! - point.value) })) }
const others: Choices<InstrumentSeries> = {
  ecb: { key: 'ecb', label: 'European Central Bank', points: EURO, draw: 'steps' },
  boe: { key: 'boe', label: 'Bank of England', points: BRITAIN, draw: 'steps' },
}
const rangesOf = (lines: readonly InstrumentSeries[]): LineRange[] => {
  const sets = lines.map((line) => rangesFor([line], RANGES, RATE_CHANGE))
  return RANGES.map((key, at) => ({ key, from: sets[0][at].from, changes: Object.fromEntries(sets.flatMap((set) => (set[at] ? set[at].changes.map(({ series, ...change }) => [series, change]) : []))) }))
}

/** The last month at the end of each run of rises (or cuts), for turns of a point or more. */
function turns(kind: 'cuts' | 'rises'): string[] {
  const sign = kind === 'cuts' ? 1 : -1
  const found: string[] = []
  let edge = POLICY_MIDDLE[0], looking = false
  for (const point of POLICY_MIDDLE) {
    if (!looking) {
      // Wait until the rate has gone a point the other way since the last turn.
      if ((point.value - edge.value) * sign >= 1) { looking = true; edge = point } else if ((point.value - edge.value) * sign < 0) edge = point
    } else if ((point.value - edge.value) * sign >= 0) edge = point
    else if ((edge.value - point.value) * sign >= 1) { found.push(edge.date); looking = false; edge = point }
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
    rate: lines((from, month) => round(MIDDLE.get(month)! - MIDDLE.get(from)!)),
    shares: lines((from, month) => round((SHARES.get(month)! / SHARES.get(from)! - 1) * 100, 1)),
  }
}

/* ---------- The path ahead ---------- */

const MEETINGS = ['2027-01-27', '2027-03-17', '2027-04-28', '2027-06-16', '2027-07-28', '2027-09-22', '2027-10-27', '2027-12-15']
const low = (steps: number) => NOW.value + steps * 0.25
const outcomeOf = (steps: number, move: string, now: number, before: number): MeetingOutcome => ({ key: String(steps), label: formatInstrumentRange(low(steps), low(steps) + 0.25, PERCENT), move, now, before })
const OUTCOMES = [outcomeOf(-1, 'Cut', 31, 44), outcomeOf(0, 'Hold', 66, 53), outcomeOf(1, 'Raise', 3, 3)]
/** What a set of chances comes to: the middle of each outcome by its chance. */
const priced = round(OUTCOMES.reduce((sum, item) => sum + (low(Number(item.key)) + 0.125) * item.now, 0) / 100)
const PRICED = [priced, 3.24, 3.2, 3.11, 3.06, 2.98, 2.95, 2.9]
const YEAR_AGO = [3.12, 3.05, 3.02, 2.98, 2.97, 2.96, 2.96, 2.98]
const meetingLines = MEETINGS.map((date, index) => dailySeries('2025-12-18', {
  seed: 1201, noise: 0.022, absolute: true, decimals: 2, memory: 0.96,
  through: [['2025-12-18', YEAR_AGO[index]], ['2026-04-15', YEAR_AGO[index] + 0.42 - index * 0.01], ['2026-06-17', YEAR_AGO[index] + 0.16], ['2026-09-10', PRICED[index] + 0.2 - index * 0.004], ['2026-11-18', PRICED[index] - 0.07 + index * 0.004], [LAST_DAY, PRICED[index]]],
}))

const LONG_PATH: Through = [['2027-12', 2.9], ['2028-06', 2.86], ['2028-12', 2.9], ['2029-12', 3.02]]
/** What came after, as far as it is known; past that, today's market path. */
const future = new Map([...MIDDLE, ...monthlySeries('2027-01', { seed: 9, noise: 0, absolute: true, through: [['2027-01', priced], ...LONG_PATH] }, { to: '2029-12' }).map((point) => [point.date, point.value] as const)])

const market: ExpectedLine = {
  key: 'market', label: 'Market', asOf: LAST_DAY,
  points: [...MEETINGS.map((date, index) => ({ date, value: PRICED[index], ranges: [{ low: round(PRICED[index] - 0.16 - index * 0.13), high: round(PRICED[index] + 0.14 + index * 0.13) }] })),
    { date: '2028-06-15', value: 2.86, ranges: [{ low: 1.45, high: 4.2 }] }, { date: '2028-12-15', value: 2.9, ranges: [{ low: 1.25, high: 4.5 }] }],
}
const DOTS: readonly (readonly [string, number, readonly number[]])[] = [
  ['2027-12-31', 3.125, [1, 1, 3, 4, 5, 2, 2, 1]], ['2028-12-31', 3, [1, 2, 3, 5, 4, 2, 1, 1]], ['2029-12-31', 3, [2, 2, 3, 4, 4, 2, 1, 1]],
]
const officials: ExpectedLine = {
  key: 'officials', label: 'Officials', asOf: '2026-12-09',
  points: DOTS.map(([date, middle, counts]) => {
    const each = counts.flatMap((count, index) => Array.from({ length: count }, () => middle + (index - 4 + (date === '2027-12-31' ? 0 : 1)) * 0.25))
    return { date, value: quantile(each, 0.5), each }
  }),
}
const survey: ExpectedLine = { key: 'survey', label: 'Economists', asOf: '2026-11-13', points: [['2027-03-31', 3.3], ['2027-06-30', 3.2], ['2027-09-30', 3.1], ['2027-12-31', 3], ['2028-12-31', 2.9]].map(([date, value]) => ({ date: date as string, value: value as number })) }

const lastYear: ExpectedLine[] = Array.from({ length: 12 }, (_, index) => {
  const asOf = meetingLines[0].filter((point) => point.date.startsWith(monthsAfter('2025-12', index)))[0].date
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
    key: asOf, label: source === 'market' ? 'Market' : 'Officials', asOf,
    points: months.map((ahead) => ({ date: monthsAfter(from, ahead), value: round(Math.max(0.1, start + ((future.get(monthsAfter(from, ahead)) ?? start) - start) * seen + lean * ahead)) })),
  }
}
const EDITIONS = Array.from({ length: 24 }, (_, index) => monthsAfter('2014-12', index * 6)).map((month) => `${month}-${month.endsWith('06') ? '17' : '16'}`)
const past = [
  { key: 'market', label: 'Market', editions: EDITIONS.map((asOf, index) => pastPath('market', asOf, index)) },
  { key: 'officials', label: 'Officials', editions: EDITIONS.map((asOf, index) => pastPath('officials', asOf, index)) },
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

const QUARTERS: readonly (readonly [string, number, number])[] = [['2027-03', PRICED[1], 0.19], ['2027-06', PRICED[3], 0.3], ['2027-09', PRICED[5], 0.42], ['2027-12', PRICED[7], 0.54], ['2028-03', 2.88, 0.64], ['2028-06', 2.86, 0.74], ['2028-09', 2.88, 0.83], ['2028-12', 2.9, 0.92]]
const STEPS = [4, 3, 2, 1, 0, -1, -2, -3, -4, -5, -6, -7]
/** Whole percents that add up to 100, the rounding left with the largest. */
const chances: number[][] = QUARTERS.map(([, middle, spread]) => {
  const raw = STEPS.map((step) => Math.exp(-(((low(step) + 0.125 - middle) / spread) ** 2) / 2))
  const sum = raw.reduce((total, value) => total + value, 0)
  const whole = raw.map((value) => Math.round((value / sum) * 100))
  whole[whole.indexOf(Math.max(...whole))] += 100 - whole.reduce((total, value) => total + value, 0)
  return whole
})

export const FED_OVERVIEW: BankOverview = {
  rate, real, inflation, others,
  target: { value: 2, label: '2% inflation target' },
  ranges: { rate: rangesOf([rate, inflation, others.ecb, others.boe]), real: rangesOf([real]) },
  meeting: { date: MEETINGS[0], asOf: LAST_DAY, before: '2026-11-18', outcomes: OUTCOMES },
  months: HEAT_MONTHS.map((month): HeatColumn => ({ key: month, label: month.endsWith('-01') || month === HEAT_MONTHS[0] ? month.slice(0, 4) : '', date: month })),
  banks: [
    bankRow('fed', 'Federal Reserve', 'Americas', 'federal-reserve', POLICY_MIDDLE, formatInstrumentRange(NOW.value, NOW.to!, PERCENT)),
    bankRow('ecb', 'European Central Bank', 'Europe', 'european-central-bank', EURO, percent(EURO[EURO.length - 1].value)),
    bankRow('boe', 'Bank of England', 'Europe', 'bank-of-england', BRITAIN, percent(BRITAIN[BRITAIN.length - 1].value)),
    ...BANKS.map(([key, name, region, slug, through], index) => { const line = bankRate(10 + index, '2022-12', through); return bankRow(key, name, region, slug, line, percent(line[line.length - 1].value)) }),
  ],
  cycles: { cuts: cycle('cuts'), rises: cycle('rises') },
}

export const FED_PATH: BankPath = {
  actual: { label: 'Policy rate', points: POLICY_MIDDLE },
  market, officials, survey, rangeLabel: 'Two in three outcomes, market', lastYear,
  meetings: MEETINGS.map((date, index) => ({ key: date, date, points: meetingLines[index], change: changeOver(meetingLines[index], 'All', RATE_CHANGE)! })),
  past,
  misses: [[6, '6 months'], [12, '1 year'], [24, '2 years']].map(([months, label]) => {
    const [ours, theirs] = past.map((source) => missOf(source.editions, months as number))
    return { key: String(months), label: `${label} ahead`, basis: `${ours.count} paths`, marks: [{ key: 'market', label: 'Market', value: ours.value, look: 'own' as const }, { key: 'officials', label: 'Officials', value: theirs.value, look: 'ring' as const }] }
  }),
  outcomes: {
    quarters: QUARTERS.map(([month]): HeatColumn => ({ key: month, label: formatInstrumentDate(month), short: `${formatInstrumentDate(month).slice(0, 3)} '${month.slice(2, 4)}`, date: month })),
    rows: STEPS.map((step, row): HeatRow => ({ key: String(step), label: formatInstrumentRange(low(step), low(step) + 0.25, PERCENT), cells: chances.map((column) => ({ value: column[row] })) })),
    byQuarter: Object.fromEntries(QUARTERS.map(([month], index) => [month, STEPS.map((step, row) => ({ key: String(step), label: percent(low(step)), name: formatInstrumentRange(low(step), low(step) + 0.25, PERCENT), values: [chances[index][row]], quiet: step !== 0 })).reverse()])),
  },
}

export const FED_FACTS: InstrumentFact[] = [
  { key: 'real', label: 'After inflation', value: { number: real.points[real.points.length - 1].value, unit: PERCENT }, note: formatInstrumentDate(real.points[real.points.length - 1].date) },
  { key: 'priced', label: 'Priced in 1 year', value: { number: PRICED[7], unit: PERCENT }, note: 'market' },
  { key: 'officials', label: 'Officials, end 2027', value: { number: officials.points[0].value!, unit: PERCENT }, note: 'middle' },
  { key: 'vote', label: 'Last vote', value: { text: '10 to 2' }, note: 'Dec 9, 2026' },
  { key: 'assets', label: 'Assets held', value: { number: 6.48e12, unit: { kind: 'money-compact', currency: 'USD' } }, note: 'Dec 16, 2026' },
  { key: 'minutes', label: 'Next minutes', value: { date: '2026-12-30' } },
]

export const FED_IDENTITY: InstrumentIdentity = {
  kind: 'central-bank', name: 'Federal Reserve', code: null, line: 'Policy rate', lineEnd: `next meeting ${formatInstrumentDate(MEETINGS[0])}`,
  value: { value: NOW.value, to: NOW.to, unit: PERCENT, dateLabel: 'Since', date: RATE_CHANGED },
  change: changeOver(POLICY_RATE, '1Y', RATE_CHANGE),
}

const DOLLAR = dailySeries('2024-12-18', { seed: 61, noise: 0.012, through: [['2024-12-18', 107], ['2025-07-01', 97], [LAST_DAY, 101]] })
const GOLD = dailySeries('2024-12-18', { seed: 64, noise: 0.02, through: [['2024-12-18', 2600], ['2025-10-20', 4100], [LAST_DAY, 4380]] })
export const FED_CONNECTIONS: Connection[] = [
  { key: 'us', kind: 'country', name: 'United States', href: boardHref('country', 'united-states'), basis: 'sets its interest rate' },
  { key: 'inflation', kind: 'macro', name: 'US inflation', href: boardHref('macro', 'us-inflation'), basis: 'aims for 2% a year', ...trendOver(INFLATION_12M, '1Y', STATISTIC_CHANGE) },
  { key: 'yields', kind: 'yields', name: 'US government bonds', href: boardHref('yields', 'united-states'), basis: 'the 10-year yield', ...trendOver(TEN_YEAR, '1Y', RATE_CHANGE) },
  { key: 'usd', kind: 'currency', name: 'US dollar', href: boardHref('currency', 'us-dollar'), basis: 'issues it', ...trendOver(DOLLAR, '1Y', PRICE_CHANGE) },
  { key: 'gold', kind: 'commodity', name: 'Gold', href: boardHref('commodity', 'gold'), basis: 'priced in dollars', ...trendOver(GOLD, '1Y', PRICE_CHANGE) },
]
