import { stockHref } from './open'
import { formatInstrumentValue } from '../format'
import type { InstrumentIdentity, InstrumentSeries, InstrumentUnit, RankedRow, SeriesGap, SeriesPoint } from '../view'
import { FUND_NAMES, weightOfCompany } from './companies'
import { changeOver, commonStart, latest, PRICE_CHANGE, PRICE_ONLY, rangeOver, rangesFor, restOf, STATISTIC_CHANGE, trendOver } from './derive'
import { CORE_12M, INFLATION_12M, releaseDay } from './economy'
import { FUND_PRICE as fundPrice } from './markets'
import { CURRENCIES, EURO_PRICE as euro, euroIn, OIL_PRICE as oil } from './prices'
import { LAST_MONTH, withPayouts } from './seed'

/**
 * Four example instruments that prove the shared pieces. Every number is invented, and every
 * number that follows from another one is worked out from it (derive.ts), never typed: copy
 * that for a new page. tests/instrument-fixtures.test.ts checks that they agree.
 */

/** The gallery shows a month that never came out, so its lines leave one out. */
const published = (points: readonly SeriesPoint[]) => points.filter((point) => point.date !== '2025-10')
const inflation = published(INFLATION_12M), core = published(CORE_12M)

const fund = withPayouts(fundPrice, 1.6)

const RANGES = ['1Y', '5Y', '10Y', 'All'] as const
const USD: InstrumentUnit = { kind: 'money', currency: 'USD' }
const PERCENT: InstrumentUnit = { kind: 'percent' }

export const NOT_PUBLISHED_GAP: SeriesGap = { from: '2025-10', to: '2025-10', reason: 'Not published' }

const HELD: RankedRow[] = [
  { key: 'qano', name: 'Qa Northern Oil plc', value: weightOfCompany('QANO'), basis: 'Energy · United Kingdom' },
  { key: 'qaq', name: 'Qa Fifteen Years of Quarters Inc.', href: stockHref('QAQ'), value: weightOfCompany('QAQ'), basis: 'Technology · Ireland' },
  { key: 'qazb', name: 'Qa Zenith Bank and Trust Company of the Northern and Western Territories, N.A.', value: weightOfCompany('QAZB'), basis: 'Banks · United States' },
  { key: 'qam', name: 'Qa Medical', value: weightOfCompany('QAM'), basis: 'Health care · Denmark' },
  { key: 'qar', name: 'Qa Rail', value: weightOfCompany('QAR') },
]
export const HOLDINGS: RankedRow[] = [...HELD, restOf(HELD)]

const EURO_LINES: InstrumentSeries[] = [{ key: 'rate', label: 'Rate', points: euro }]

export const EURO = {
  identity: {
    kind: 'currency', name: 'Euro', code: 'EUR', line: 'Currency · euro area',
    value: { value: latest(euro).value, unit: { kind: 'rate', currency: 'USD' }, lead: '1 EUR =', dateLabel: 'Daily rate', date: latest(euro).date },
    change: changeOver(euro, '1D', PRICE_CHANGE),
  } satisfies InstrumentIdentity,
  series: EURO_LINES,
  ranges: rangesFor(EURO_LINES, RANGES, PRICE_CHANGE),
}

const OIL_LINES: InstrumentSeries[] = [{ key: 'price', label: 'Price', points: oil }]

export const OIL = {
  identity: {
    kind: 'commodity', name: 'Crude oil', code: 'WTI', line: 'US$ per barrel · spot, Cushing',
    value: { value: latest(oil).value, unit: USD, dateLabel: 'Close', date: latest(oil).date },
    change: changeOver(oil, '1D', PRICE_CHANGE),
  } satisfies InstrumentIdentity,
  series: OIL_LINES,
  ranges: rangesFor(OIL_LINES, RANGES, PRICE_CHANGE),
}

const RELEASED = releaseDay(LAST_MONTH)
const INFLATION_LINES: InstrumentSeries[] = [{ key: 'headline', label: 'All prices', points: inflation }, { key: 'core', label: 'Without food and energy', points: core }]

export const INFLATION = {
  identity: {
    kind: 'macro', name: 'US inflation', code: null, line: 'Consumer prices', lineEnd: 'change over 12 months',
    value: { value: latest(inflation).value, unit: PERCENT, dateLabel: 'Month', date: latest(inflation).date, releasedOn: RELEASED },
    change: changeOver(inflation, '1M', STATISTIC_CHANGE),
  } satisfies InstrumentIdentity,
  series: INFLATION_LINES,
  ranges: rangesFor(INFLATION_LINES, RANGES, STATISTIC_CHANGE),
  gaps: [NOT_PUBLISHED_GAP],
  reference: { value: 2, label: '2% target' },
}

/** The same two lines when only one of them missed the month. */
export const ONE_LINE_GAP = {
  series: [{ key: 'headline', label: 'All prices', points: INFLATION_12M }, INFLATION_LINES[1]],
  gaps: [{ ...NOT_PUBLISHED_GAP, series: 'core' }],
}

const FUND_LINES: InstrumentSeries[] = [{ key: 'return', label: 'Payouts reinvested', points: fund.reinvested }, { key: 'price', label: 'Price', points: fundPrice }]

export const FUND = {
  identity: {
    kind: 'fund', name: FUND_NAMES.QAWLD, code: 'QAWLD', line: 'ETF · follows the Qa World Index',
    value: { value: latest(fundPrice).value, unit: USD, dateLabel: 'Close', date: latest(fundPrice).date },
    change: changeOver(fundPrice, '1D', PRICE_ONLY),
  } satisfies InstrumentIdentity,
  /** US$ per share. The ranges carry the same lines from a common start, in percent. */
  series: FUND_LINES,
  ranges: commonStart(FUND_LINES, rangesFor(FUND_LINES, RANGES, PRICE_CHANGE).map((range) => ({ ...range, changes: range.changes.map((change) => ({ ...change, basis: change.series === 'price' ? 'price' as const : 'with payouts' as const })) }))),
}

/** The euro against others over 1 year, the most gained first. */
export const PAIRS: RankedRow[] = [
  ...['TRY', 'JPY', 'GBP', 'USD', 'CHF'].map((code): RankedRow => ({
    key: code.toLowerCase(), name: CURRENCIES.find((line) => line[0] === code)?.[1] ?? 'US dollar',
    value: changeOver(euroIn(code), '1Y', PRICE_CHANGE)!.value, basis: `${formatInstrumentValue(latest(euroIn(code)).value, { kind: 'rate' })} for 1 EUR`,
  })),
  { key: 'ars', name: 'Argentine peso', value: null, missing: 'Not reported' },
].sort((a, b) => (b.value ?? -Infinity) - (a.value ?? -Infinity))

const euroRange = rangeOver(euro, '1Y', { kind: 'rate' })
/** The euro's own mark, and one at each end. */
export const RANGE_MARKS = [
  { label: '1 year', range: euroRange },
  { label: 'At the low', range: { ...euroRange, position: 0 } },
  { label: 'At the high', range: { ...euroRange, position: 1 } },
]

export const MINI_WITH_GAP: (number | null)[] = trendOver(euro, '1Y', PRICE_CHANGE).mini.map((value, index) => (index > 12 && index < 18 ? null : value))
