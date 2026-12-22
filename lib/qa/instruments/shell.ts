import { formatInstrumentDate, formatInstrumentValue } from '../../instruments/format'
import type { Connection, InstrumentFact, InstrumentIdentity, InstrumentSeries, InstrumentUnit, RankedRow, SeriesGap } from '../../instruments/view'
import { boardHref } from './board'
import {
  changeFact, changeOver, commonStart, latest, paidOver, PRICE_CHANGE, rangeFact, rangeOver, rangesFor, restOf, STATISTIC_CHANGE, trendOver, usualMove,
} from './derive'
import { dailySeries, LAST_DAY, monthlySeries, LAST_MONTH, withPayouts } from './seed'

/**
 * Five example instruments that prove the shared pieces. Every number is invented, and every
 * number that follows from another one is worked out from it (derive.ts), never typed: copy
 * that for a new page. tests/instrument-fixtures.test.ts checks that they agree.
 */

const euro = dailySeries('1999-01-04', {
  seed: 11, noise: 0.022, memory: 0.98, decimals: 4,
  through: [['1999-01-04', 1.17], ['2000-10-26', 0.84], ['2004-12-30', 1.35], ['2005-11-15', 1.18], ['2008-04-22', 1.58], ['2010-06-07', 1.21], ['2011-05-02', 1.46], ['2015-03-13', 1.07], ['2018-02-01', 1.23], ['2022-09-27', 0.97], ['2025-06-30', 1.16], [LAST_DAY, 1.069]],
})
const oil = dailySeries('1986-01-02', {
  seed: 23, noise: 0.05, memory: 0.965,
  through: [['1986-01-02', 25], ['1986-07-01', 12], ['1990-07-01', 19], ['1990-10-10', 38], ['1991-03-01', 20], ['1998-12-10', 11.5], ['2006-07-01', 74], ['2008-07-03', 140], ['2008-12-22', 34], ['2011-04-29', 112], ['2014-06-20', 104], ['2016-02-11', 28], ['2018-10-03', 75], ['2020-03-02', 47], ['2020-04-27', 14], ['2022-06-08', 119], ['2024-06-01', 78], [LAST_DAY, 68]],
}).map((point) => (point.date === '2020-04-20' ? { ...point, value: -35.2 } : point))

const NOT_PUBLISHED = ['2025-10']
const inflationShape = { decimals: 1, absolute: true, noise: 0.28 }
const everyMonth = monthlySeries('1960-01', {
  ...inflationShape, seed: 31,
  through: [['1960-01', 1.3], ['1965-01', 1.2], ['1970-01', 6.1], ['1972-06', 2.9], ['1974-11', 12.1], ['1976-12', 5], ['1980-03', 14.6], ['1983-07', 2.6], ['1990-10', 6.2], ['1998-03', 1.5], ['2008-07', 5.4], ['2009-07', -1.9], ['2011-09', 3.8], ['2015-04', 0.1], ['2020-05', 0.3], ['2022-06', 8.9], ['2024-09', 2.5], [LAST_MONTH, 2.8]],
})
const inflation = everyMonth.filter((point) => !NOT_PUBLISHED.includes(point.date))
const core = monthlySeries('1960-01', {
  ...inflationShape, seed: 37, noise: 0.16,
  through: [['1960-01', 2], ['1965-01', 1.4], ['1970-01', 6.2], ['1972-06', 3], ['1975-02', 11.6], ['1977-12', 6.4], ['1980-06', 13.4], ['1983-07', 3], ['1990-10', 5.3], ['2000-03', 2.3], ['2010-10', 0.7], ['2016-03', 2.2], ['2021-02', 1.4], ['2022-09', 6.5], [LAST_MONTH, 3]],
}, { skip: NOT_PUBLISHED })

const fundPrice = dailySeries('2007-03-01', {
  seed: 53, noise: 0.018,
  through: [['2007-03-01', 40], ['2009-03-09', 19], ['2015-05-20', 62], ['2016-02-11', 51], ['2020-02-19', 81], ['2020-03-23', 54], ['2021-12-30', 107], ['2022-10-12', 78], [LAST_DAY, 131]],
})
const fund = withPayouts(fundPrice, 1.6)
const quartersPrice = dailySeries('2024-01-02', {
  seed: 67, noise: 0.03,
  through: [['2024-01-02', 88], ['2025-04-08', 71], [LAST_DAY, 104]],
})

const RANGES = ['1Y', '5Y', '10Y', 'All'] as const
const USD: InstrumentUnit = { kind: 'money', currency: 'USD' }
const PERCENT: InstrumentUnit = { kind: 'percent' }

export const NOT_PUBLISHED_GAP: SeriesGap = { from: '2025-10', to: '2025-10', reason: 'Not published' }

/** What each instrument looks like from another one's page. A page adds why it is there. */
const LINKS = {
  euro: { key: 'euro', kind: 'currency', name: 'Euro', href: boardHref('currency', 'euro'), ...trendOver(euro, '1Y', PRICE_CHANGE) },
  oil: { key: 'oil', kind: 'commodity', name: 'Crude oil', href: boardHref('commodity', 'crude-oil'), ...trendOver(oil, '1Y', PRICE_CHANGE) },
  inflation: { key: 'cpi', kind: 'macro', name: 'US inflation', href: boardHref('macro', 'us-inflation'), ...trendOver(inflation, '1Y', STATISTIC_CHANGE) },
  portugal: { key: 'pt', kind: 'country', name: 'Portugal', href: boardHref('country', 'portugal') },
  fund: { key: 'fund', kind: 'fund', name: 'Qa World Equity ETF', href: boardHref('fund', 'qawld'), ...trendOver(fundPrice, '1Y', PRICE_CHANGE) },
  quarters: { key: 'qaq', kind: 'company', name: 'Qa Fifteen Years of Quarters Inc.', href: '/stocks/QAQ', ...trendOver(quartersPrice, '1Y', PRICE_CHANGE) },
} as const satisfies Record<string, Omit<Connection, 'basis'>>

const HELD: RankedRow[] = [
  { key: 'qano', name: 'Qa Northern Oil plc', value: 7.2, basis: 'Energy · United Kingdom' },
  { key: 'qaq', name: 'Qa Fifteen Years of Quarters Inc.', href: '/stocks/QAQ', value: 5.9, basis: 'Technology · Ireland' },
  { key: 'qab', name: 'Qa Banco do Atlântico, Sociedade Gestora de Participações Sociais, S.A.', value: 4.1, basis: 'Banks · Portugal' },
  { key: 'qam', name: 'Qa Medical', value: 3.1, basis: 'Health care · Denmark' },
  { key: 'qar', name: 'Qa Rail', value: 2.4 },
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
    { key: 'reports', label: 'Companies reporting in it', value: { number: 118, unit: { kind: 'count' } } },
  ] satisfies InstrumentFact[],
  series: EURO_LINES,
  ranges: rangesFor(EURO_LINES, RANGES, PRICE_CHANGE),
  connections: [
    { ...LINKS.portugal, basis: 'uses the euro' },
    { ...LINKS.quarters, basis: 'reports in EUR' },
    { ...LINKS.fund, basis: '18% of its weight reports in EUR' },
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

const RELEASED = '2026-12-10'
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
    { ...LINKS.fund, basis: '61% of its weight is in the US' },
  ] satisfies Connection[],
}

/** The same two lines when only one of them missed the month. */
export const ONE_LINE_GAP = {
  series: [{ key: 'headline', label: 'All prices', points: everyMonth }, INFLATION_LINES[1]],
  gaps: [{ ...NOT_PUBLISHED_GAP, series: 'core' }],
}

/** Portugal's covered companies and their market value, in billions of euros. */
const LISTED = [
  { key: 'qae', name: 'Qa Energia do Tejo', sector: 'Utilities', value: 16.9 },
  { key: 'qag', name: 'Qa Gás e Petróleo', sector: 'Energy', value: 12.6 },
  { key: 'qab', name: 'Qa Banco do Atlântico, Sociedade Gestora de Participações Sociais, S.A.', sector: 'Banks', value: 9.8 },
  { key: 'qad', name: 'Qa Mercados do Douro', sector: 'Consumer staples', value: 8.7 },
  { key: 'qav', name: 'Qa Papel do Vouga', sector: 'Materials', value: 3.1 },
  { key: 'qac', name: 'Qa Cortiça', sector: 'Materials', value: 1.4 },
  { key: 'qat', name: 'Qa Redes do Minho', sector: 'Utilities', value: 2.6 },
]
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
    { key: 'value', label: 'Their market value', value: { number: Math.round(listedValue * 1e9), unit: { kind: 'money-compact', currency: 'EUR' } }, note: formatInstrumentDate(LAST_DAY) },
    { key: 'sector', label: 'Largest sector', value: { text: LISTED.map((company) => company.sector).reduce((most, sector) => (sectorValue(sector) > sectorValue(most) ? sector : most)) } },
    { key: 'yield', label: '10-year yield', value: { missing: 'Not collected' } },
  ] satisfies InstrumentFact[],
  companies: [...largestListed, restOf(largestListed)],
  connections: [
    { ...LINKS.euro, basis: 'its currency' },
    { ...LINKS.fund, basis: `${weightOf('qab')} in Qa Banco do Atlântico` },
    { ...LINKS.oil, basis: 'it imports all it uses' },
  ] satisfies Connection[],
}

const FUND_LINES: InstrumentSeries[] = [{ key: 'return', label: 'Payouts reinvested', points: fund.reinvested }, { key: 'price', label: 'Price', points: fundPrice }]

export const FUND = {
  identity: {
    kind: 'fund', name: 'Qa World Equity ETF', code: 'QAWLD', line: 'ETF · follows the Qa World Index',
    value: { value: latest(fundPrice).value, unit: USD, dateLabel: 'Close', date: latest(fundPrice).date },
    change: changeOver(fundPrice, '1D', PRICE_CHANGE),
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
  ranges: commonStart(FUND_LINES, rangesFor(FUND_LINES, RANGES, PRICE_CHANGE)),
  connections: [
    { ...LINKS.quarters, basis: `${weightOf('qaq')} of the fund` },
    { ...LINKS.portugal, basis: `${weightOf('qab')} in Qa Banco do Atlântico` },
    { ...LINKS.euro, basis: '18% of its weight reports in EUR' },
    { ...LINKS.oil, basis: `${weightOf('qano')} in Qa Northern Oil plc` },
  ] satisfies Connection[],
}

const euroYear = changeOver(euro, '1Y', PRICE_CHANGE)!.value
/** The euro against others over 1 year, the most gained first. */
export const PAIRS: RankedRow[] = [
  { key: 'try', name: 'Turkish lira', value: 18.4, basis: '49.1200 for 1 EUR' },
  { key: 'jpy', name: 'Japanese yen', value: 6.1, basis: '171.40 for 1 EUR' },
  { key: 'gbp', name: 'British pound', value: 0.3, basis: '0.8412 for 1 EUR' },
  { key: 'usd', name: 'US dollar', value: euroYear, basis: `${formatInstrumentValue(latest(euro).value, { kind: 'rate' })} for 1 EUR` },
  { key: 'chf', name: 'Swiss franc', value: -5.2, basis: '0.9104 for 1 EUR' },
  { key: 'ars', name: 'Argentine peso', value: null, missing: 'Not reported' },
].sort((a, b) => (b.value ?? -Infinity) - (a.value ?? -Infinity))

/** The block at its fullest, for the gallery. The last one has no basis and is never drawn. */
export const CONNECTIONS: Connection[] = [
  ...FUND.connections,
  { ...LINKS.inflation, basis: '61% of its weight is in the US' },
  { key: 'none', kind: 'company', name: 'Qa Unexplained plc', href: '/stocks/QAN', basis: '' },
]

const euroRange = rangeOver(euro, '1Y', { kind: 'rate' })
/** The euro's own mark, and one at each end. */
export const RANGE_MARKS = [
  { label: '1 year', range: euroRange },
  { label: 'At its low', range: { ...euroRange, position: 0 } },
  { label: 'At its high', range: { ...euroRange, position: 1 } },
]

export const MINI_WITH_GAP: (number | null)[] = LINKS.euro.mini.map((value, index) => (index > 12 && index < 18 ? null : value))
