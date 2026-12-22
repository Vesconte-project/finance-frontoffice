import type { ExpectedLine, HeatCell, HeatColumn, HeatRow, OverlayLine } from '../../instruments/charts-time'
import type { BankOverview, BankPath, Choices, LineRange, MeetingOutcome, RateCycle } from '../../instruments/economy'
import { formatInstrumentDate, formatInstrumentRange, formatInstrumentValue } from '../../instruments/format'
import type { Connection, InstrumentFact, InstrumentIdentity, InstrumentSeries, InstrumentUnit, SeriesPoint } from '../../instruments/view'
import { BANKS, decisionDays, expectedOn, expectedPath, policyMonths } from './banks'
import { boardHref } from './board'
import { US } from './bonds'
import { changeOver, PRICE_CHANGE, RATE_CHANGE, rangesFor, STATISTIC_CHANGE, trendOver } from './derive'
import { bell, INFLATION_12M, LAST_DAY, monthlySeries, POLICY_MIDDLE, POLICY_RATE, quantile, RATE_CHANGED, RATE_MONTH, seeded, WORLD_SHARES } from './economy'
import { FUND_NAMES, weightIn } from './companies'
import { FUND_PRICE } from './markets'
import { DOLLAR_PRICE, GOLD_PRICE } from './prices'
import { dailySeries } from './seed'
import { average, byDate, monthsAfter, round } from './sums'

/** Example data for the Federal Reserve. Every number is invented; what follows from another number is worked out from it. */

const PERCENT: InstrumentUnit = { kind: 'percent' }
const MIDDLE = byDate(POLICY_MIDDLE)
const NOW = POLICY_RATE[POLICY_RATE.length - 1]
const RATE: InstrumentUnit = { kind: 'percent', decimals: 2 }
const RANGES = ['1Y', '5Y', '10Y', 'All'] as const
const monthsBetween = (from: string, to: string) => (Number(to.slice(0, 4)) - Number(from.slice(0, 4))) * 12 + Number(to.slice(5, 7)) - Number(from.slice(5, 7))

/* ---------- Other banks ---------- */

const EURO = policyMonths('EUR', '1999-01'), BRITAIN = policyMonths('GBP', '1975-01')
const HEAT_MONTHS = Array.from({ length: 36 }, (_, index) => monthsAfter(RATE_MONTH, index - 35))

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
  // The whole line is read with its last year: what a rate did "since 1954" says nothing.
  const changes = (key: string, at: number) => (key === 'All' ? 0 : at)
  return RANGES.map((key, at) => ({ key, from: sets[0][at].from, changes: Object.fromEntries(sets.flatMap((set) => set[changes(key, at)].changes.map(({ series, ...change }) => [series, change]))) }))
}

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
    shares: lines((from, month) => round((SHARES.get(month)! / SHARES.get(from)! - 1) * 100, 1)),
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

export const FED_OVERVIEW: BankOverview = {
  rate, real, inflation, others,
  target: { value: 2, label: '2% inflation target' },
  ranges: { rate: rangesOf([rate, inflation, others.ecb, others.boe]), real: rangesOf([real]) },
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

export const FED_FACTS: InstrumentFact[] = [
  { key: 'real', label: 'After inflation', value: { number: real.points[real.points.length - 1].value, unit: RATE }, note: formatInstrumentDate(real.points[real.points.length - 1].date) },
  { key: 'priced', label: 'Market forecast', value: { number: PRICED[7], unit: RATE }, note: 'in 1 year' },
  { key: 'officials', label: 'Fed officials’ forecast', value: { number: officials.points[0].value!, unit: RATE }, note: 'end 2027, middle' },
  { key: 'vote', label: 'Last vote', value: { text: '10 to 2' }, note: 'Dec 9, 2026' },
  { key: 'assets', label: 'Assets held', value: { number: 6.48e12, unit: { kind: 'money-compact', currency: 'USD' } }, note: 'Dec 16, 2026' },
  { key: 'minutes', label: 'Next minutes', value: { date: '2026-12-30' } },
]

export const FED_IDENTITY: InstrumentIdentity = {
  kind: 'central-bank', name: 'Federal Reserve', code: null, line: 'Policy rate', lineEnd: `next meeting ${formatInstrumentDate(MEETINGS[0])}`,
  value: { value: NOW.value, to: NOW.to, unit: PERCENT, dateLabel: 'Since', date: RATE_CHANGED },
  change: changeOver(POLICY_RATE, '1Y', RATE_CHANGE),
}

export const FED_CONNECTIONS: Connection[] = [
  { key: 'us', kind: 'country', name: 'United States', href: boardHref('country', 'united-states'), basis: 'sets its interest rate' },
  { key: 'inflation', kind: 'macro', name: 'US inflation', href: boardHref('macro', 'us-inflation'), basis: 'aims for 2% a year', ...trendOver(INFLATION_12M, '1Y', STATISTIC_CHANGE) },
  { key: 'yields', kind: 'yields', name: 'US government bonds', href: boardHref('yields', 'united-states'), basis: 'the 10-year yield', ...trendOver(US['10y'], '1Y', RATE_CHANGE) },
  { key: 'usd', kind: 'currency', name: 'US dollar', href: boardHref('currency', 'us-dollar'), basis: 'issues it', ...trendOver(DOLLAR_PRICE, '1Y', PRICE_CHANGE) },
  { key: 'gold', kind: 'commodity', name: 'Gold', href: boardHref('commodity', 'gold'), basis: 'priced in dollars', ...trendOver(GOLD_PRICE, '1Y', PRICE_CHANGE) },
  { key: 'fund', kind: 'fund', name: FUND_NAMES.QAWLD, href: boardHref('fund', 'qawld'), basis: `${Math.round(weightIn('us'))}% of its weight is in the US`, ...trendOver(FUND_PRICE, '1Y', PRICE_CHANGE) },
]
