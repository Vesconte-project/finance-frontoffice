import { formatInstrumentDate, formatInstrumentValue } from '../../instruments/format'
import type { Connection, InstrumentFact, InstrumentIdentity, InstrumentSeries, InstrumentUnit, RankedRow, SeriesGap, SeriesPoint } from '../../instruments/view'
import { boardHref } from './board'
import { FUND_NAMES, priceOf, weightIn, weightOfCompany } from './companies'
import { shareOfWorld } from './countries'
import { companiesOf } from './country'
import {
  changeFact, changeOver, commonStart, latest, paidOver, PRICE_CHANGE, PRICE_ONLY, rangeFact, rangeOver, rangesFor, restOf, STATISTIC_CHANGE, trendOver, usualMove,
} from './derive'
import { CORE_12M, INFLATION_12M, releaseDay } from './economy'
import { FUND_PRICE as fundPrice } from './markets'
import { CURRENCIES, EURO_PRICE as euro, euroIn, OIL_PRICE as oil } from './prices'
import { LAST_DAY, LAST_MONTH, withPayouts } from './seed'

/**
 * Five example instruments that prove the shared pieces. Every number is invented, and every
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

const IN_EURO = `${Math.round(weightIn('euro'))}% of its weight reports in EUR`, IN_US = `${Math.round(weightIn('us'))}% of its weight is in the US`

/** What each instrument looks like from another one's page. A page adds why it is there. */
const LINKS = {
  euro: { key: 'euro', kind: 'currency', name: 'Euro', href: boardHref('currency', 'euro'), ...trendOver(euro, '1Y', PRICE_CHANGE) },
  oil: { key: 'oil', kind: 'commodity', name: 'Crude oil', href: boardHref('commodity', 'crude-oil'), ...trendOver(oil, '1Y', PRICE_CHANGE) },
  inflation: { key: 'cpi', kind: 'macro', name: 'US inflation', href: boardHref('macro', 'us-inflation'), ...trendOver(INFLATION_12M, '1Y', STATISTIC_CHANGE) },
  portugal: { key: 'pt', kind: 'country', name: 'Portugal', href: boardHref('country', 'portugal') },
  fund: { key: 'fund', kind: 'fund', name: FUND_NAMES.QAWLD, href: boardHref('fund', 'qawld'), ...trendOver(fundPrice, '1Y', PRICE_CHANGE) },
  quarters: { key: 'qaq', kind: 'company', name: 'Qa Fifteen Years of Quarters Inc.', href: '/stocks/QAQ', ...trendOver(priceOf('QAQ'), '1Y', PRICE_CHANGE) },
} as const satisfies Record<string, Omit<Connection, 'basis'>>

/** A country as large in the fund as it is in the world. */
const IN_PORTUGAL = `${formatInstrumentValue(shareOfWorld('portugal'), { kind: 'percent', decimals: 2 })} of its weight is there`

const HELD: RankedRow[] = [
  { key: 'qano', name: 'Qa Northern Oil plc', value: weightOfCompany('QANO'), basis: 'Energy · United Kingdom' },
  { key: 'qaq', name: 'Qa Fifteen Years of Quarters Inc.', href: '/stocks/QAQ', value: weightOfCompany('QAQ'), basis: 'Technology · Ireland' },
  { key: 'qazb', name: 'Qa Zenith Bank and Trust Company of the Northern and Western Territories, N.A.', value: weightOfCompany('QAZB'), basis: 'Banks · United States' },
  { key: 'qam', name: 'Qa Medical', value: weightOfCompany('QAM'), basis: 'Health care · Denmark' },
  { key: 'qar', name: 'Qa Rail', value: weightOfCompany('QAR') },
]
export const HOLDINGS: RankedRow[] = [...HELD, restOf(HELD)]
const weightOf = (key: string) => formatInstrumentValue(HELD.find((row) => row.key === key)!.value!, PERCENT)

const EURO_LINES: InstrumentSeries[] = [{ key: 'rate', label: 'Rate', points: euro }]

export const EURO = {
  identity: {
    kind: 'currency', name: 'Euro', code: 'EUR', line: 'Currency · euro area',
    value: { value: latest(euro).value, unit: { kind: 'rate', currency: 'USD' }, lead: '1 EUR =', dateLabel: 'Daily rate', date: latest(euro).date },
    change: changeOver(euro, '1D', PRICE_CHANGE),
  } satisfies InstrumentIdentity,
  facts: [
    changeFact(euro, '1Y', PRICE_CHANGE),
    changeFact(euro, '5Y', PRICE_CHANGE),
    rangeFact(euro, '1Y', { kind: 'rate' }),
    { key: 'move', label: 'Usual daily move', value: { number: usualMove(euro, '1Y'), unit: PERCENT } },
    { key: 'reports', label: 'Companies reporting in EUR', value: { number: 118, unit: { kind: 'count' } } },
  ] satisfies InstrumentFact[],
  series: EURO_LINES,
  ranges: rangesFor(EURO_LINES, RANGES, PRICE_CHANGE),
  connections: [
    { ...LINKS.portugal, basis: 'uses the euro' },
    { ...LINKS.quarters, basis: 'reports in EUR' },
    { ...LINKS.fund, basis: IN_EURO },
  ] satisfies Connection[],
}

const OIL_LINES: InstrumentSeries[] = [{ key: 'price', label: 'Price', points: oil }]

export const OIL = {
  identity: {
    kind: 'commodity', name: 'Crude oil', code: 'WTI', line: 'US$ per barrel · spot, Cushing',
    value: { value: latest(oil).value, unit: USD, dateLabel: 'Close', date: latest(oil).date },
    change: changeOver(oil, '1D', PRICE_CHANGE),
  } satisfies InstrumentIdentity,
  facts: [
    changeFact(oil, '1M', PRICE_CHANGE),
    changeFact(oil, '1Y', PRICE_CHANGE),
    rangeFact(oil, '10Y', USD),
    { key: 'move', label: 'Usual daily move', value: { number: usualMove(oil, '1Y'), unit: PERCENT } },
  ] satisfies InstrumentFact[],
  series: OIL_LINES,
  ranges: rangesFor(OIL_LINES, RANGES, PRICE_CHANGE),
  connections: [
    { ...LINKS.fund, basis: `${weightOf('qano')} in Qa Northern Oil plc` },
    { ...LINKS.portugal, basis: 'imports all it uses' },
    { ...LINKS.inflation, basis: 'energy is 6.9% of the index' },
  ] satisfies Connection[],
}

const RELEASED = releaseDay(LAST_MONTH)
const INFLATION_LINES: InstrumentSeries[] = [{ key: 'headline', label: 'All prices', points: inflation }, { key: 'core', label: 'Without food and energy', points: core }]

export const INFLATION = {
  identity: {
    kind: 'macro', name: 'US inflation', code: null, line: 'Consumer prices', lineEnd: 'change over 12 months',
    value: { value: latest(inflation).value, unit: PERCENT, dateLabel: 'Month', date: latest(inflation).date, releasedOn: RELEASED },
    change: changeOver(inflation, '1M', STATISTIC_CHANGE),
  } satisfies InstrumentIdentity,
  facts: [
    { key: 'previous', label: 'Month before', value: { number: inflation.at(-2)!.value, unit: PERCENT }, note: formatInstrumentDate(inflation.at(-2)!.date) },
    { key: 'core', label: 'Without food and energy', value: { number: latest(core).value, unit: PERCENT }, note: formatInstrumentDate(latest(core).date) },
    { key: 'released', label: 'Released', value: { date: RELEASED } },
    { key: 'next', label: 'Next release', value: { date: '2027-01-13' } },
    rangeFact(inflation, '10Y', PERCENT),
  ] satisfies InstrumentFact[],
  series: INFLATION_LINES,
  ranges: rangesFor(INFLATION_LINES, RANGES, STATISTIC_CHANGE),
  gaps: [NOT_PUBLISHED_GAP],
  reference: { value: 2, label: '2% target' },
  connections: [
    { ...LINKS.oil, basis: 'energy is 6.9% of the index' },
    { ...LINKS.euro, basis: 'quoted in US dollars' },
    { ...LINKS.quarters, basis: '64% of its sales are in the US' },
    { ...LINKS.fund, basis: IN_US },
  ] satisfies Connection[],
}

/** The same two lines when only one of them missed the month. */
export const ONE_LINE_GAP = {
  series: [{ key: 'headline', label: 'All prices', points: INFLATION_12M }, INFLATION_LINES[1]],
  gaps: [{ ...NOT_PUBLISHED_GAP, series: 'core' }],
}

/** Portugal's listed companies and their market value, in billions of euros. */
const LISTED = companiesOf('portugal')
const listedValue = LISTED.reduce((sum, company) => sum + company.value, 0)
const sectorValue = (sector: string) => LISTED.reduce((sum, company) => sum + (company.sector === sector ? company.value : 0), 0)
const largestListed: RankedRow[] = LISTED.slice(0, 5).map(({ key, name, sector, value }) =>
  ({ key, name, basis: sector, value: Number(((value / listedValue) * 100).toFixed(1)) }))

export const PORTUGAL = {
  identity: {
    kind: 'country', name: 'Portugal', code: null, line: 'Country · euro · Lisbon exchange', value: null, change: null,
  } satisfies InstrumentIdentity,
  facts: [
    { key: 'covered', label: 'Companies covered', value: { number: LISTED.length, unit: { kind: 'count' } } },
    { key: 'value', label: 'Market value', value: { number: Math.round(listedValue * 1e9), unit: { kind: 'money-compact', currency: 'EUR' } }, note: formatInstrumentDate(LAST_DAY) },
    { key: 'sector', label: 'Largest sector', value: { text: LISTED.map((company) => company.sector).reduce((most, sector) => (sectorValue(sector) > sectorValue(most) ? sector : most)) } },
    { key: 'yield', label: '10-year yield', value: { missing: 'Not collected' } },
  ] satisfies InstrumentFact[],
  companies: [...largestListed, restOf(largestListed)],
  connections: [
    { ...LINKS.euro, basis: 'its currency' },
    { ...LINKS.fund, basis: IN_PORTUGAL },
    { ...LINKS.oil, basis: 'it imports all it uses' },
  ] satisfies Connection[],
}

const FUND_LINES: InstrumentSeries[] = [{ key: 'return', label: 'Payouts reinvested', points: fund.reinvested }, { key: 'price', label: 'Price', points: fundPrice }]

export const FUND = {
  identity: {
    kind: 'fund', name: FUND_NAMES.QAWLD, code: 'QAWLD', line: 'ETF · follows the Qa World Index',
    value: { value: latest(fundPrice).value, unit: USD, dateLabel: 'Close', date: latest(fundPrice).date },
    change: changeOver(fundPrice, '1D', PRICE_ONLY),
  } satisfies InstrumentIdentity,
  facts: [
    { key: 'cost', label: 'Yearly cost', value: { missing: 'Not reported' } },
    { key: 'size', label: 'Fund size', value: { number: 42_300_000_000, unit: { kind: 'money-compact', currency: 'USD' } }, note: formatInstrumentDate(LAST_DAY) },
    { key: 'holdings', label: 'Holdings', value: { number: 503, unit: { kind: 'count' } } },
    { key: 'top', label: 'Top 10 weight', value: { number: 31.4, unit: { kind: 'percent' } } },
    { key: 'paid', label: 'Paid in 12 months', value: { number: paidOver(fund.payouts, fundPrice, '1Y'), unit: PERCENT }, note: 'of the price' },
    { key: 'started', label: 'Started', value: { date: fundPrice[0].date } },
  ] satisfies InstrumentFact[],
  /** US$ per share. The ranges carry the same lines from a common start, in percent. */
  series: FUND_LINES,
  ranges: commonStart(FUND_LINES, rangesFor(FUND_LINES, RANGES, PRICE_CHANGE).map((range) => ({ ...range, changes: range.changes.map((change) => ({ ...change, basis: change.series === 'price' ? 'price' as const : 'with payouts' as const })) }))),
  connections: [
    { ...LINKS.quarters, basis: `${weightOf('qaq')} of the fund` },
    { ...LINKS.portugal, basis: IN_PORTUGAL },
    { ...LINKS.euro, basis: IN_EURO },
    { ...LINKS.oil, basis: `${weightOf('qano')} in Qa Northern Oil plc` },
  ] satisfies Connection[],
}

/** The euro against others over 1 year, the most gained first. */
export const PAIRS: RankedRow[] = [
  ...['TRY', 'JPY', 'GBP', 'USD', 'CHF'].map((code): RankedRow => ({
    key: code.toLowerCase(), name: CURRENCIES.find((line) => line[0] === code)?.[1] ?? 'US dollar',
    value: changeOver(euroIn(code), '1Y', PRICE_CHANGE)!.value, basis: `${formatInstrumentValue(latest(euroIn(code)).value, { kind: 'rate' })} for 1 EUR`,
  })),
  { key: 'ars', name: 'Argentine peso', value: null, missing: 'Not reported' },
].sort((a, b) => (b.value ?? -Infinity) - (a.value ?? -Infinity))

/** The block at its fullest, for the gallery. The last one has no basis and is never drawn. */
export const CONNECTIONS: Connection[] = [
  ...FUND.connections,
  { ...LINKS.inflation, basis: IN_US },
  { key: 'none', kind: 'company', name: 'Qa Unexplained plc', href: '/stocks/QAN', basis: '' },
]

const euroRange = rangeOver(euro, '1Y', { kind: 'rate' })
/** The euro's own mark, and one at each end. */
export const RANGE_MARKS = [
  { label: '1 year', range: euroRange },
  { label: 'At the low', range: { ...euroRange, position: 0 } },
  { label: 'At the high', range: { ...euroRange, position: 1 } },
]

export const MINI_WITH_GAP: (number | null)[] = LINKS.euro.mini.map((value, index) => (index > 12 && index < 18 ? null : value))
