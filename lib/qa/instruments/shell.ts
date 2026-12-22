import { boardHref } from '@/lib/qa/instruments/board'
import { dailySeries, LAST_DAY, LAST_MONTH, miniOf, monthlySeries, rangesFor } from '@/lib/qa/instruments/seed'
import type { Connection, InstrumentFact, InstrumentIdentity, RankedRow, SeriesGap } from '@/lib/instruments/view'

/** Five example instruments that prove the shared pieces. Every number is invented. */

const euro = dailySeries('1999-01-04', {
  seed: 11, noise: 0.012, decimals: 4,
  through: [['1999-01-04', 1.17], ['2000-10-26', 0.84], ['2004-12-30', 1.35], ['2005-11-15', 1.18], ['2008-04-22', 1.58], ['2010-06-07', 1.21], ['2011-05-02', 1.46], ['2015-03-13', 1.07], ['2018-02-01', 1.23], ['2022-09-27', 0.97], ['2025-06-30', 1.16], [LAST_DAY, 1.069]],
})
const oil = dailySeries('1986-01-02', {
  seed: 23, noise: 0.05,
  through: [['1986-01-02', 25], ['1986-07-01', 12], ['1990-07-01', 19], ['1990-10-10', 38], ['1991-03-01', 20], ['1998-12-10', 11.5], ['2006-07-01', 74], ['2008-07-03', 140], ['2008-12-22', 34], ['2011-04-29', 112], ['2014-06-20', 104], ['2016-02-11', 28], ['2018-10-03', 75], ['2020-03-02', 47], ['2020-04-27', 14], ['2022-06-08', 119], ['2024-06-01', 78], [LAST_DAY, 68]],
}).map((point) => (point.date === '2020-04-20' ? { ...point, value: -35.2 } : point))

const NOT_PUBLISHED = ['2025-10']
const inflationShape = { decimals: 1, absolute: true, noise: 0.28 }
const inflation = monthlySeries('1960-01', {
  ...inflationShape, seed: 31,
  through: [['1960-01', 1.3], ['1965-01', 1.2], ['1970-01', 6.1], ['1972-06', 2.9], ['1974-11', 12.1], ['1976-12', 5], ['1980-03', 14.6], ['1983-07', 2.6], ['1990-10', 6.2], ['1998-03', 1.5], ['2008-07', 5.4], ['2009-07', -1.9], ['2011-09', 3.8], ['2015-04', 0.1], ['2020-05', 0.3], ['2022-06', 8.9], ['2024-09', 2.5], [LAST_MONTH, 2.8]],
}, { skip: NOT_PUBLISHED })
const core = monthlySeries('1960-01', {
  ...inflationShape, seed: 37, noise: 0.16,
  through: [['1960-01', 2], ['1965-01', 1.4], ['1970-01', 6.2], ['1972-06', 3], ['1975-02', 11.6], ['1977-12', 6.4], ['1980-06', 13.4], ['1983-07', 3], ['1990-10', 5.3], ['2000-03', 2.3], ['2010-10', 0.7], ['2016-03', 2.2], ['2021-02', 1.4], ['2022-09', 6.5], [LAST_MONTH, 3]],
}, { skip: NOT_PUBLISHED })

const PRICE = { unit: 'percent', tone: 'price' } as const
const POINTS = { unit: 'points', tone: 'neutral' } as const
const RANGES = ['1Y', '5Y', '10Y', 'All'] as const

export const NOT_PUBLISHED_GAP: SeriesGap = { from: '2025-10', to: '2025-10', reason: 'Not published' }

const last = (points: readonly { value: number }[]) => points.at(-1)!.value

export const EURO = {
  identity: {
    kind: 'currency', name: 'Euro', code: 'EUR', line: 'Currency · euro area',
    value: { value: last(euro), unit: { kind: 'rate', currency: 'USD' }, lead: '1 EUR =', dateLabel: 'Daily rate', date: LAST_DAY },
    change: { value: 0.21, unit: 'percent', period: 'in 1 day', tone: 'price' },
  } satisfies InstrumentIdentity,
  facts: [
    { key: '1y', label: 'In 1 year', value: { number: -4.3, unit: { kind: 'percent' }, signed: 'price' } },
    { key: '5y', label: 'In 5 years', value: { number: 2.1, unit: { kind: 'percent' }, signed: 'price' } },
    { key: 'range', label: '1-year range', value: { number: last(euro), unit: { kind: 'rate' } }, range: { low: 1.0412, high: 1.1385, position: 0.29, unit: { kind: 'rate' } } },
    { key: 'move', label: 'Usual daily move', value: { number: 0.4, unit: { kind: 'percent' } } },
    { key: 'reports', label: 'Companies reporting in it', value: { number: 118, unit: { kind: 'count' } } },
  ] satisfies InstrumentFact[],
  series: [{ key: 'rate', label: 'Rate', points: euro }],
  ranges: rangesFor([{ key: 'rate', points: euro }], RANGES, PRICE),
}

export const OIL = {
  identity: {
    kind: 'commodity', name: 'Crude oil', code: 'WTI', line: 'US$ per barrel · spot, Cushing',
    value: { value: last(oil), unit: { kind: 'money', currency: 'USD' }, dateLabel: 'Close', date: LAST_DAY },
    change: { value: -1.34, unit: 'percent', period: 'in 1 day', tone: 'price' },
  } satisfies InstrumentIdentity,
  facts: [
    { key: '1m', label: 'In 1 month', value: { number: 3.2, unit: { kind: 'percent' }, signed: 'price' } },
    { key: '1y', label: 'In 1 year', value: { number: -6.8, unit: { kind: 'percent' }, signed: 'price' } },
    { key: 'range', label: '10-year range', value: { number: last(oil), unit: { kind: 'money', currency: 'USD' } }, range: { low: -35.2, high: 121.6, position: 0.66, unit: { kind: 'money', currency: 'USD' } } },
    { key: 'move', label: 'Usual daily move', value: { number: 1.7, unit: { kind: 'percent' } } },
  ] satisfies InstrumentFact[],
  series: [{ key: 'price', label: 'Price', points: oil }],
  ranges: rangesFor([{ key: 'price', points: oil }], RANGES, PRICE),
}

export const INFLATION = {
  identity: {
    kind: 'macro', name: 'US inflation', code: null, line: 'Consumer prices · change over 12 months',
    value: { value: last(inflation), unit: { kind: 'percent' }, dateLabel: 'Month', date: LAST_MONTH, releasedOn: '2026-12-10' },
    change: { value: -0.1, unit: 'points', period: 'in 1 month', tone: 'neutral' },
  } satisfies InstrumentIdentity,
  facts: [
    { key: 'previous', label: 'Month before', value: { number: 2.9, unit: { kind: 'percent' } }, note: 'Oct 2026' },
    { key: 'core', label: 'Without food and energy', value: { number: last(core), unit: { kind: 'percent' } }, note: 'Nov 2026' },
    { key: 'range', label: '10-year range', value: { number: last(inflation), unit: { kind: 'percent' } }, range: { low: 0.1, high: 9, position: 0.3, unit: { kind: 'percent' } } },
    { key: 'next', label: 'Next release', value: { date: '2027-01-13' } },
  ] satisfies InstrumentFact[],
  series: [{ key: 'headline', label: 'All prices', points: inflation }, { key: 'core', label: 'Without food and energy', points: core }],
  ranges: rangesFor([{ key: 'headline', points: inflation }, { key: 'core', points: core }], RANGES, POINTS),
  gaps: [NOT_PUBLISHED_GAP],
  reference: { value: 2, label: '2% target' },
}

export const PORTUGAL = {
  identity: {
    kind: 'country', name: 'Portugal', code: null, line: 'Country · euro · Lisbon exchange', value: null, change: null,
  } satisfies InstrumentIdentity,
  facts: [
    { key: 'covered', label: 'Companies covered', value: { number: 6, unit: { kind: 'count' } } },
    { key: 'value', label: 'Their market value', value: { number: 58_400_000_000, unit: { kind: 'money-compact', currency: 'EUR' } } },
    { key: 'sector', label: 'Largest sector', value: { text: 'Utilities' } },
    { key: 'yield', label: '10-year yield', value: { missing: 'Not collected' } },
  ] satisfies InstrumentFact[],
}

const fundPrice = dailySeries('2007-03-01', {
  seed: 53, noise: 0.018,
  through: [['2007-03-01', 40], ['2009-03-09', 19], ['2015-05-20', 62], ['2016-02-11', 51], ['2020-02-19', 81], ['2020-03-23', 54], ['2021-12-30', 107], ['2022-10-12', 78], [LAST_DAY, 131]],
})
const fundReturn = dailySeries('2007-03-01', {
  seed: 53, noise: 0.018,
  through: [['2007-03-01', 40], ['2009-03-09', 20], ['2015-05-20', 74], ['2016-02-11', 62], ['2020-02-19', 109], ['2020-03-23', 73], ['2021-12-30', 151], ['2022-10-12', 112], [LAST_DAY, 204]],
})

export const FUND = {
  identity: {
    kind: 'fund', name: 'Qa World Equity ETF', code: 'QAWLD', line: 'ETF · follows the Qa World Index',
    value: { value: last(fundPrice), unit: { kind: 'money', currency: 'USD' }, dateLabel: 'Close', date: LAST_DAY },
    change: { value: 0.62, unit: 'percent', period: 'in 1 day', tone: 'price' },
  } satisfies InstrumentIdentity,
  facts: [
    { key: 'cost', label: 'Yearly cost', value: { missing: 'Not reported' } },
    { key: 'size', label: 'Fund size', value: { number: 42_300_000_000, unit: { kind: 'money-compact', currency: 'USD' } } },
    { key: 'holdings', label: 'Holdings', value: { number: 503, unit: { kind: 'count' } } },
    { key: 'top', label: 'Top 10 weight', value: { number: 31.4, unit: { kind: 'percent' } } },
    { key: 'paid', label: 'Paid in 12 months', value: { number: 1.6, unit: { kind: 'percent' } }, note: 'of the price' },
    { key: 'started', label: 'Started', value: { date: '2007-03-01' } },
  ] satisfies InstrumentFact[],
  series: [{ key: 'return', label: 'Payouts reinvested', points: fundReturn }, { key: 'price', label: 'Price', points: fundPrice }],
  ranges: rangesFor([{ key: 'return', points: fundReturn }, { key: 'price', points: fundPrice }], RANGES, PRICE),
}

export const HOLDINGS: RankedRow[] = [
  { key: 'qano', name: 'Qa Northern Oil plc', value: 7.2, basis: 'Energy · United Kingdom' },
  { key: 'qaq', name: 'Qa Fifteen Years of Quarters Inc.', href: '/stocks/QAQ', value: 5.9, basis: 'Technology · United States' },
  { key: 'qab', name: 'Qa Banco do Atlântico, Sociedade Gestora de Participações Sociais, S.A.', value: 4.1, basis: 'Banks · Portugal' },
  { key: 'qam', name: 'Qa Medical', value: null, missing: 'Not reported', basis: 'Health care · Denmark' },
  { key: 'qar', name: 'Qa Rail', value: 1.3 },
  { key: 'rest', name: 'Everything else', value: 21.5, rest: true },
]

export const PAIRS: RankedRow[] = [
  { key: 'try', name: 'Turkish lira', value: 18.4, basis: '49.1200 for 1 EUR' },
  { key: 'jpy', name: 'Japanese yen', value: 6.1, basis: '171.40 for 1 EUR' },
  { key: 'gbp', name: 'British pound', value: 0.3, basis: '0.8412 for 1 EUR' },
  { key: 'usd', name: 'US dollar', value: -4.3, basis: '1.0690 for 1 EUR' },
  { key: 'chf', name: 'Swiss franc', value: -5.2, basis: '0.9104 for 1 EUR' },
]

export const CONNECTIONS: Connection[] = [
  { key: 'pt', kind: 'country', name: 'Portugal', href: boardHref('country', 'portugal'), basis: 'uses the euro' },
  { key: 'cpi', kind: 'macro', name: 'US inflation', href: boardHref('macro', 'us-inflation'), basis: 'same currency as the price', mini: miniOf(inflation, 24) },
  { key: 'oil', kind: 'commodity', name: 'Crude oil', href: boardHref('commodity', 'crude-oil'), basis: 'held by QAOIL, 3.1%', mini: miniOf(oil, 260) },
  { key: 'qaq', kind: 'company', name: 'Qa Fifteen Years of Quarters Inc.', href: '/stocks/QAQ', basis: 'reports in EUR', mini: miniOf(fundPrice, 260) },
  { key: 'fund', kind: 'fund', name: 'Qa World Equity ETF', href: boardHref('fund', 'qawld'), basis: '18% of its weight reports in EUR', mini: miniOf(fundReturn, 260) },
  // No basis: never drawn.
  { key: 'none', kind: 'company', name: 'Qa Unexplained plc', href: '/stocks/QAN', basis: '' },
]

export const MINI_WITH_GAP: (number | null)[] = miniOf(euro, 260).map((value, index) => (index > 12 && index < 18 ? null : value))
