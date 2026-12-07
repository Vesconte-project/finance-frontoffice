import assert from 'node:assert/strict'
import test from 'node:test'
import {
  clipLimit,
  formatGrowth,
  growthWord,
  growthWordGap,
  priceCase,
  realGrowth,
  yearGrowthPeriods,
  type GrowthPeriod,
} from '../lib/revenue-growth'
import {
  derivedWords,
  historyTier,
  lockedPeriods,
  lockedPreviewHeights,
  onlyYearDerived,
  parseHistoryWindow,
  quarterAxis,
  quarterChange,
  quarterPoints,
  quarterSlots,
  statementPeriod,
  windowPeriods,
  windowRange,
  windowStart,
  yearRows,
} from '../lib/statement-period'
import { annualGrowthRows, annualSeries, annualSeriesEveryCurrency, periodSeries, type StatementRowLike } from '../lib/statement-reading'
import { capitalHistory } from '../lib/capital-statements'
import { cashForOwners } from '../lib/cash-for-owners'
import { collectHistoryPages } from '../lib/full-history'

const period = (growth: number | null, inflation: number | null = null, extra: Partial<GrowthPeriod> = {}, index = 0): GrowthPeriod => ({
  key: `k${index}`, year: 2010 + index, growth, inflation, currency: 'USD', ...(growth === null ? { reason: 'missing' } : {}), ...extra,
})
const series = (values: Array<number | null>, inflation: Array<number | null> = []) => values.map((value, index) => period(value, inflation[index] ?? null, {}, index))

/* --------------------------------------------------------------- growth cases */

test('price cases follow the spec table, and after inflation is a ratio, never a subtraction', () => {
  assert.equal(priceCase(0.08, 0.02), 'above')
  assert.equal(priceCase(0.01, 0.03), 'below')
  assert.equal(priceCase(-0.02, 0.03), 'below')
  assert.equal(priceCase(0.03, -0.01), 'above')
  assert.equal(priceCase(-0.005, -0.02), 'above')
  assert.equal(priceCase(-0.03, -0.01), 'below')
  assert.equal(priceCase(0.031, 0.028), 'in-line')
  assert.equal(priceCase(0.3, 0.12), 'high')
  assert.equal(priceCase(0.05, null), 'none')
  assert.equal(priceCase(null, 0.02), 'none')
  assert.ok(Math.abs((realGrowth(0.1, 0.05) as number) - (1.1 / 1.05 - 1)) < 1e-12)
  assert.notEqual(realGrowth(0.1, 0.05), 0.05)
  assert.equal(realGrowth(0.3, 0.12), null, 'high inflation is not adjusted')
  assert.equal(realGrowth(0.05, null), null, 'no price series, nothing adjusted')
})

test('growth figures show one decimal with a sign', () => {
  assert.equal(formatGrowth(0.0732), '+7.3%')
  assert.equal(formatGrowth(-0.06), '-6.0%')
  assert.equal(formatGrowth(0), '0.0%')
})

/* --------------------------------------------------------------- pace word */

test('Years: no pace word without a price series, and the ⓘ says so in one sentence', () => {
  assert.equal(growthWord(series([0.05, 0.05, 0.05, 0.1, 0.1, 0.1]), false), null)
  assert.equal(growthWordGap(series([0.05, 0.05, 0.05, 0.1, 0.1, 0.1]), false), 'No pace word until inflation data is available.')
})

test('the pace word compares medians of 3 against 3, after inflation', () => {
  const flat = (values: number[]) => series(values, values.map(() => 0))
  assert.equal(growthWord(flat([0.05, 0.05, 0.05, 0.1, 0.1, 0.1]), false), 'Growing faster')
  assert.equal(growthWord(flat([0.1, 0.1, 0.1, 0.05, 0.05, 0.05]), false), 'Growing slower')
  assert.equal(growthWord(flat([0.05, 0.06, 0.05, 0.055, 0.06, 0.05]), false), 'Steady')
  assert.equal(growthWord(flat([0.05, 0.05, 0.05, -0.02, -0.01, 0.01]), false), 'Shrinking')
  // Dead band: max(1.5 points, |earlier median| / 4). Earlier 20%: band 5 points, so +4 points is steady.
  assert.equal(growthWord(flat([0.2, 0.2, 0.2, 0.24, 0.24, 0.24]), false), 'Steady')
  assert.equal(growthWord(flat([0.2, 0.2, 0.2, 0.26, 0.26, 0.26]), false), 'Growing faster')
  assert.equal(growthWordGap(flat([0.05, 0.05, 0.05, 0.1, 0.1, 0.1]), false), null)
})

test('no pace word with too few or non-comparable periods, and the ⓘ says why', () => {
  assert.equal(growthWord(series([0.05, 0.05, 0.1, 0.1, 0.1]), false), null)
  assert.equal(growthWordGap(series([0.05, 0.05, 0.1, 0.1, 0.1]), false), 'No pace word: fewer than six years on record.')
  assert.equal(growthWordGap(series([0.05, 0.05, 0.1, 0.1, 0.1]), false, true), 'No pace word: fewer than six years shown.', 'a plan-cut history is not the record')
  assert.equal(growthWord(series([0.05, null, 0.05, 0.1, 0.1, 0.1]), false), null)
  assert.equal(growthWordGap(series([0.05, null, 0.05, 0.1, 0.1, 0.1]), false), 'No pace word: one of the last six years is not comparable.')
  // Quarters: four against four, eight needed.
  assert.equal(growthWord(series([0.05, 0.05, 0.05, 0.05, 0.1, 0.1, 0.1, 0.1]), true), 'Growing faster')
  assert.equal(growthWordGap(series([0.05, 0.05, 0.05, 0.1, 0.1, 0.1, 0.1]), true), 'No pace word: fewer than eight quarters on record.')
})

test('with served prices the pace word is judged after inflation and withheld when a year is not adjusted', () => {
  // Reported growth speeds up, but only with inflation: after inflation it is steady.
  const rows = series([0.04, 0.04, 0.04, 0.09, 0.09, 0.09], [0.02, 0.02, 0.02, 0.07, 0.07, 0.07])
  assert.equal(growthWord(rows, false), 'Steady')
  const high = series([0.04, 0.04, 0.04, 0.09, 0.09, 0.3], [0.02, 0.02, 0.02, 0.02, 0.02, 0.15])
  assert.equal(growthWord(high, false), null)
  assert.equal(growthWordGap(high, false), 'No pace word: inflation too high to adjust in one of the last six years.')
  const gap = series([0.04, 0.04, 0.04, 0.09, 0.09, 0.09], [0.02, 0.02, null, 0.02, 0.02, 0.02])
  assert.equal(growthWordGap(gap, false), 'No pace word: no price series for one of the last six years.')
})

/* --------------------------------------------------------------- clipping */

test('clipping needs 3 values and a largest bar above max(30%, 3 × median size)', () => {
  assert.equal(clipLimit([0.05, 1.8]), null)
  assert.equal(clipLimit([0.05, 0.06, 0.07]), null)
  assert.equal(clipLimit([0.05, 0.06, 0.07, 1.8]), 0.3)
  // Median of an even count is the mean of the middle two: (0.22 + 0.25) / 2, so the limit is 0.705.
  assert.equal(clipLimit([0.2, 0.25, 0.22, 0.7]), null, '0.7 is under 3 × 0.235')
  assert.ok(Math.abs((clipLimit([0.2, 0.25, 0.22, 0.72]) as number) - 0.705) < 1e-12)
  assert.equal(clipLimit([-0.05, 0.06, -1.2, 0.04]), 0.3, 'sizes, not signed values')
})

/* --------------------------------------------------------------- growth periods from served rows */

test('growth periods carry a reason only where the served data supports it', () => {
  const revenue = [
    { periodEnd: '2007-12-31', year: 2007, value: 1.2e9, currency: 'USD' },
    { periodEnd: '2008-12-31', year: 2008, value: 0, currency: 'USD' },
    { periodEnd: '2009-12-31', year: 2009, value: 0.9e9, currency: 'USD' },
    { periodEnd: '2010-12-31', year: 2010, value: 1e9, currency: 'USD' },
    { periodEnd: '2012-12-31', year: 2012, value: 1.1e9, currency: 'USD' },
    { periodEnd: '2013-12-31', year: 2013, value: 1.2e9, currency: 'EUR' },
    { periodEnd: '2014-12-31', year: 2014, value: 1.3e9, currency: 'EUR' },
  ]
  const growth = [
    { periodEnd: '2008-12-31', year: 2008, value: -1, emptyReason: null },
    { periodEnd: '2009-12-31', year: 2009, value: null, emptyReason: 'nonpositive_comparison_base' },
    { periodEnd: '2010-12-31', year: 2010, value: 0.111, emptyReason: null },
    { periodEnd: '2014-12-31', year: 2014, value: 0.083, emptyReason: null },
  ]
  const { rows, breaks } = yearGrowthPeriods(revenue, growth)
  assert.deepEqual(rows.map((row) => [row.year, row.growth, row.reason ?? null]), [
    [2007, null, 'first'],
    [2008, -1, null],
    [2009, null, 'negative-base'],
    [2010, 0.111, null],
    [2012, null, 'missing'],
    [2013, null, 'currency'],
    [2014, 0.083, null],
  ])
  assert.deepEqual(breaks, [{ key: '2013-12-31', year: 2013, from: 'USD', to: 'EUR' }])
  assert.ok(rows.every((row) => row.inflation === null), 'no price series is served yet')
})

test('a fiscal year that was not twelve months long is inferred from the period ends; served values win', () => {
  // FY2015 ends in June after a September year end: a 9-month year. FY2016 compares 12 months with 9.
  const ends: Record<number, string> = { 2013: '2013-09-30', 2014: '2014-09-30', 2015: '2015-06-30', 2016: '2016-06-30', 2017: '2017-06-30' }
  const revenue = Object.entries(ends).map(([year, periodEnd]) => ({ periodEnd, year: Number(year), value: 1e9, currency: 'USD' }))
  const growth = revenue.slice(1).map((point) => ({ periodEnd: point.periodEnd, year: point.year, value: 0.05, emptyReason: null }))
  growth[2].value = 0.368
  const { rows } = yearGrowthPeriods(revenue, growth, { inflation: (year) => (year === 2017 ? 0.02 : null) })
  assert.deepEqual(rows.map((row) => [row.year, row.growth, row.reason ?? null]), [
    [2013, null, 'first'], [2014, 0.05, null], [2015, null, 'transition'], [2016, null, 'after-transition'], [2017, 0.05, null],
  ])
  assert.equal(rows[2].months, 9)
  assert.equal(rows[4].inflation, 0.02)
  assert.equal(priceCase(rows[4].growth, rows[4].inflation), 'above')
  // Served length and served reason are preferred to the inference.
  const served = yearGrowthPeriods(
    revenue.map((point) => (point.year === 2015 ? { ...point, periodMonths: 12 } : point)),
    growth.map((row) => (row.year === 2017 ? { ...row, value: null, growthReason: 'definition' } : row)),
  ).rows
  assert.deepEqual(served.map((row) => row.reason ?? null), ['first', null, null, null, 'definition'])
})

test('the feature store\'s flags are read from dataQualityFlags: reasons, lengths, currency eras', () => {
  const row = (lineItemId: string, year: number, value: number | null, flags: Record<string, unknown>, currency: string | null = null): StatementRowLike => ({
    lineItemId, displayLabel: lineItemId, value, currency, periodType: 'annual', fiscalYear: year, periodEnd: `${year}-12-31`,
    source: lineItemId === 'revenue' ? 'fixture' : 'derived_reported_statements', dataQualityFlags: flags,
  })
  const rows = [
    // USD years: amounts not published, growth published with earlierCurrency.
    row('revenue_growth_yoy', 2017, null, { growthReason: 'first', earlierCurrency: true }),
    row('revenue_growth_yoy', 2018, 0.04, { earlierCurrency: true }),
    row('revenue', 2019, 1.2e9, { periodMonths: 12, currencyChange: { from: 'USD', to: 'EUR', firstPeriodEnd: '2019-12-31', firstFiscalYear: 2019, earlierPeriods: 2 } }, 'EUR'),
    row('revenue_growth_yoy', 2019, null, { growthReason: 'currency' }),
    row('revenue', 2020, 1.3e9, { periodMonths: 12 }, 'EUR'),
    row('revenue_growth_yoy', 2020, 0.083, {}),
  ]
  const revenue = annualSeriesEveryCurrency(rows, 'revenue')
  assert.deepEqual(revenue[0].currencyChange, { from: 'USD', to: 'EUR', firstPeriodEnd: '2019-12-31', firstFiscalYear: 2019 })
  assert.equal(revenue[0].periodMonths, 12)
  const { rows: periods, breaks } = yearGrowthPeriods(revenue, annualGrowthRows(rows, 'revenueGrowth'))
  assert.deepEqual(periods.map((p) => [p.year, p.growth, p.reason ?? null, p.currency]), [
    [2017, null, 'first', 'USD'], [2018, 0.04, null, 'USD'], [2019, null, 'currency', 'EUR'], [2020, 0.083, null, 'EUR'],
  ])
  assert.deepEqual(breaks, [{ key: '2019-12-31', year: 2019, from: 'USD', to: 'EUR' }])
})

test('on a plan-cut history the first year uses served growth, else says the year before is not on the plan', () => {
  const revenue = [2022, 2023].map((year) => ({ periodEnd: `${year}-09-30`, year, value: 1e9, currency: 'USD' }))
  const withServed = yearGrowthPeriods(revenue, [{ periodEnd: '2022-09-30', year: 2022, value: 0.07, emptyReason: null }, { periodEnd: '2023-09-30', year: 2023, value: 0.05, emptyReason: null }], { limited: true }).rows
  assert.deepEqual(withServed.map((row) => row.growth), [0.07, 0.05])
  const without = yearGrowthPeriods(revenue, [{ periodEnd: '2023-09-30', year: 2023, value: 0.05, emptyReason: null }], { limited: true }).rows
  assert.equal(without[0].reason, 'before-plan')
})

test('a missing quarter leaves a gap slot; change on a year earlier needs a positive base', () => {
  const q = (year: number, quarter: string, value: number) => ({ periodEnd: `${year}-${quarter}`, year, quarter, value })
  const slots = quarterSlots([q(2024, 'Q3', 1), q(2024, 'Q4', 1), q(2025, 'Q2', 1)])
  assert.deepEqual(slots.map((slot) => [slot.year, slot.quarter, slot.point ? 'served' : 'gap']), [
    [2024, 'Q3', 'served'], [2024, 'Q4', 'served'], [2025, 'Q1', 'gap'], [2025, 'Q2', 'served'],
  ])
  const points = [q(2024, 'Q1', 100), q(2025, 'Q1', 110), q(2024, 'Q2', -5), q(2025, 'Q2', 10)]
  assert.ok(Math.abs((quarterChange(points, points[1]) as number) - 0.1) < 1e-12)
  assert.equal(quarterChange(points, points[3]), null, 'base below zero')
  assert.equal(quarterChange(points, points[0]), null, 'no year before')
})

/* --------------------------------------------------------------- plan window */

test('the period lives in the address as ?period=quarters; years is the default', () => {
  assert.equal(statementPeriod(undefined), 'annual')
  assert.equal(statementPeriod('quarters'), 'quarterly')
  assert.equal(statementPeriod(['quarters', 'x']), 'quarterly')
  assert.equal(statementPeriod('quarterly'), 'annual', 'only the documented value')
})

test('the plan window is one definition in time, quarters cut by the same date', () => {
  assert.equal(historyTier({ isSignedIn: false, isPro: false }), 'anonymous')
  assert.equal(historyTier({ isSignedIn: true, isPro: false }), 'free')
  assert.equal(historyTier({ isSignedIn: true, isPro: true }), 'subscription')
  assert.equal(windowPeriods('anonymous', 'quarterly'), 8)
  assert.equal(windowPeriods('free', 'quarterly'), 20)
  assert.equal(windowPeriods('free', 'annual'), 5)
  assert.equal(windowPeriods('subscription', 'quarterly'), null)
  assert.equal(windowStart('anonymous', '2026-12-07'), '2024-12-07')
  assert.equal(windowStart('free', '2028-02-29'), '2023-02-28')
  assert.equal(windowStart('subscription', '2026-12-07'), null)
})

test('locked periods count from the plan windows, and only when the history was cut', () => {
  // Signed out: the backend kept quarters from Q1 FY2025 (ends 2024-12-31), 24 days after the window start.
  assert.equal(lockedPeriods('anonymous', 'quarterly', '2024-12-31', '2026-12-07'), 12, 'what a free account adds: 20 - 8')
  assert.equal(lockedPeriods('free', 'quarterly', '2021-12-31', '2026-12-07'), 20, 'one more free window')
  assert.equal(lockedPeriods('subscription', 'quarterly', '2001-12-31', '2026-12-07'), 0)
  // A company listed a year ago: nothing withheld, no lock, whatever the real history's length.
  assert.equal(lockedPeriods('anonymous', 'quarterly', '2025-12-31', '2026-12-07'), 0)
  assert.equal(lockedPeriods('anonymous', 'quarterly', undefined, '2026-12-07'), 0)
  assert.equal(lockedPeriods('anonymous', 'annual', '2025-09-30', '2026-12-07'), 3, 'years: the first year ends within a year of the cut')
  assert.equal(lockedPeriods('anonymous', 'annual', '2026-09-30', '2026-12-07'), 0)
  // Served from well before the window start: not cut for this reader, no lock.
  assert.equal(lockedPeriods('free', 'quarterly', '2011-03-31', '2026-12-07'), 0)
})

test('a served historyWindow decides the lock; without one the date rule applies', () => {
  const today = '2026-12-07'
  const served = (earlierPeriodsExist: boolean, tier = 'anonymous', years: number | null = 2, since: string | null = '2024-12-07') =>
    parseHistoryWindow({ tier, years, since, earlierPeriodsExist })
  // Present, earlier rows exist: the lock, its count from the served years.
  assert.equal(lockedPeriods('anonymous', 'quarterly', '2024-12-31', today, served(true)), 12)
  assert.equal(lockedPeriods('free', 'quarterly', '2021-12-31', today, served(true, 'free', 5, '2021-12-07')), 20)
  // Present, no earlier rows: no lock, even with a first quarter right at the cut.
  assert.equal(lockedPeriods('anonymous', 'quarterly', '2024-12-31', today, served(false)), 0)
  // Present and unlimited: no lock.
  assert.equal(lockedPeriods('anonymous', 'quarterly', '2001-12-31', today, served(false, 'subscription', null, null)), 0)
  // The served date wins over today's: a cut the front end would not have guessed.
  assert.equal(lockedPeriods('anonymous', 'quarterly', '2023-03-31', today, served(true, 'anonymous', 2, '2023-03-01')), 12)
  assert.equal(lockedPeriods('anonymous', 'quarterly', '2023-03-31', today), 0, 'the date rule alone sees no cut there')
  // Absent, null or malformed: the date rule.
  assert.equal(parseHistoryWindow(undefined), null)
  assert.equal(parseHistoryWindow(null), null)
  assert.equal(parseHistoryWindow({ tier: 'free', years: 5 }), null)
  assert.equal(lockedPeriods('anonymous', 'quarterly', '2024-12-31', today, parseHistoryWindow(null)), 12)
})

test('the first page\'s historyWindow survives the merge of history pages', async () => {
  const window = { tier: 'free', years: 5, since: '2021-12-07', earlierPeriodsExist: true }
  const pages = [
    { available: true, rows: [{ id: 1 }], count: 1, truncated: true, historyWindow: window },
    { available: true, rows: [{ id: 2 }], count: 1, truncated: false, historyWindow: window },
  ]
  const merged = await collectHistoryPages(async (page) => pages[page])
  assert.deepEqual(merged.historyWindow, window)
  assert.equal(merged.rows.length, 2)
})

test('the window clamps to the history and names the year once at each Q1', () => {
  assert.deepEqual(windowRange(0, 62, 20, 61), { start: 42, end: 61, span: 20 })
  assert.deepEqual(windowRange(0, 62, 20, 3), { start: 0, end: 19, span: 20 })
  assert.deepEqual(windowRange(0, 62, 20, 500), { start: 42, end: 61, span: 20 })
  assert.deepEqual(windowRange(0, 5, 8, 0), { start: 0, end: 4, span: 5 })
  // Past the plan: never wholly locked; on a phone 4 of the 8 quarters stay real.
  assert.deepEqual(windowRange(20, 20, 20, 0), { start: 1, end: 20, span: 20 })
  assert.deepEqual(windowRange(20, 20, 20, 0, 8), { start: 8, end: 27, span: 20 }, 'desktop: 8 of the 20 stay real')
  assert.deepEqual(windowRange(12, 7, 8, 0, 4), { start: 8, end: 15, span: 8 })
  assert.deepEqual(windowRange(12, 2, 8, 0, 4), { start: 6, end: 13, span: 8 }, 'fewer real quarters than asked: all of them')
  assert.equal(quarterAxis({ quarter: 'Q3', year: 2026 }, true, true, 0), "Q3 '26")
  assert.equal(quarterAxis({ quarter: 'Q1', year: 2025 }, true, false, 6), "Q1 '25")
  assert.equal(quarterAxis({ quarter: 'Q1', year: 2025 }, false, false, 6), "'25")
  assert.equal(quarterAxis({ quarter: 'Q1', year: 2026 }, true, false, 2), null, 'no year mark beside the last name')
  assert.equal(quarterAxis({ quarter: 'Q2', year: 2025 }, true, false, 5), null)
})

test('made-up locked bars come from a fixed seed: the same for every reader and company', () => {
  const first = lockedPreviewHeights(12)
  assert.deepEqual(first, lockedPreviewHeights(12))
  assert.deepEqual(lockedPreviewHeights(20).slice(0, 12), first)
  assert.ok(first.every((height) => height >= 0.35 && height <= 0.8))
})

/* --------------------------------------------------------------- derived quarters */

const quarterRow = (lineItemId: string, fiscalYear: number, fiscalQuarter: string, periodEnd: string, value: number, derived?: string, extra: Partial<StatementRowLike> & { statementType?: string; knownAt?: string } = {}) => ({
  lineItemId, displayLabel: lineItemId, value, currency: 'USD', periodType: 'quarterly', fiscalYear, fiscalQuarter, periodEnd,
  dataQualityFlags: derived ? { derived } : {}, ...extra,
})

test('quarterly reads keep the fiscal quarter and how a worked-out quarter was derived', () => {
  const rows = [
    quarterRow('revenue', 2026, 'Q1', '2025-12-31', 10),
    quarterRow('revenue', 2025, 'Q4', '2025-09-30', 12, 'annual_minus_q1_q2_q3'),
    { ...quarterRow('revenue', 2025, 'Q3', '2025-06-30', 11), fiscalQuarter: null },
    { ...quarterRow('revenue', 2025, 'FY', '2025-09-30', 44), periodType: 'annual', fiscalQuarter: null },
  ]
  const quarters = periodSeries(rows, 'revenue', 'quarterly')
  assert.deepEqual(quarters.map((point) => [point.quarter, point.derived ?? null, point.value]), [['Q4', 'annual_minus_q1_q2_q3', 12], ['Q1', null, 10]])
  assert.deepEqual(annualSeries(rows, 'revenue').map((point) => point.value), [44], 'annual reads ignore quarters')
  assert.deepEqual(quarterPoints(quarters).map((point) => point.quarter), ['Q4', 'Q1'])
  assert.equal(derivedWords('annual_minus_q1_q2_q3'), 'the year less Q1 to Q3')
  assert.equal(derivedWords('ytd_q2_minus_q1'), 'first half less Q1')
  assert.equal(derivedWords('ytd_q3_minus_ytd_q2'), 'nine months less first half')
  assert.equal(derivedWords('something_new'), 'from reported totals')
  assert.equal(derivedWords(undefined), null)
})

test('cash-flow series mark only a Q4 worked out from the year', () => {
  const points = [
    { quarter: 'Q2', derived: 'ytd_q2_minus_q1' },
    { quarter: 'Q3', derived: 'ytd_q3_minus_ytd_q2' },
    { quarter: 'Q4', derived: 'annual_minus_q1_q2_q3' },
    { quarter: 'Q1' },
  ]
  assert.deepEqual(onlyYearDerived(points).map((point) => point.derived ?? null), [null, null, 'annual_minus_q1_q2_q3', null])
})

test('free cash flow and dividends read quarterly rows through the same selectors', () => {
  const cash = [
    quarterRow('free_cash_flow', 2025, 'Q4', '2025-09-30', 5, 'annual_minus_q1_q2_q3', { statementType: 'cash_flow' }),
    quarterRow('free_cash_flow', 2025, 'Q3', '2025-06-30', -2, 'ytd_q3_minus_ytd_q2', { statementType: 'cash_flow' }),
    { ...quarterRow('dividends_paid_amount', 2025, 'Q4', '2025-09-30', 1, 'annual_minus_q1_q2_q3', { statementType: 'cash_flow' }), source: 'derived_reported_statements' },
  ]
  assert.deepEqual(cashForOwners(cash, 'quarterly').points.map((point) => [point.quarter, point.value]), [['Q3', -2], ['Q4', 5]])
  assert.deepEqual(cashForOwners(cash).points, [], 'the annual read keeps annual rows only')
  assert.deepEqual(capitalHistory([], cash, 'quarterly').dividends.map((point) => [point.quarter, point.derived]), [['Q4', 'annual_minus_q1_q2_q3']])
})

test('a year is split into quarters only when its four quarters add up to the reported year', () => {
  const q = (year: number, quarter: string, value: number) => ({ periodEnd: `${year}-${quarter}`, year, quarter, value })
  const annual = [2024, 2025].map((year) => ({ periodEnd: `${year}-09-30`, year, value: 100, currency: 'USD' }))
  const rows = yearRows(annual, [
    q(2024, 'Q1', 25), q(2024, 'Q2', 25), q(2024, 'Q3', 25), q(2024, 'Q4', 20),
    q(2025, 'Q1', 20), q(2025, 'Q2', 25), q(2025, 'Q3', 25), q(2025, 'Q4', 30),
    q(2026, 'Q1', 27),
  ])
  assert.deepEqual(rows.map((row) => [row.year, row.total, row.quarters.length]), [[2024, 100, 0], [2025, 100, 4], [2026, null, 1]])
})

test('served growth rows keep their empty reason', () => {
  const rows = [
    { lineItemId: 'revenue_growth_yoy', displayLabel: 'Revenue growth', value: null, currency: null, periodType: 'annual', fiscalYear: 2009, periodEnd: '2009-12-31', emptyReason: 'nonpositive_comparison_base', source: 'derived_reported_statements' },
    { lineItemId: 'revenue_growth_yoy', displayLabel: 'Revenue growth', value: 0.1, currency: null, periodType: 'annual', fiscalYear: 2010, periodEnd: '2010-12-31', source: 'derived_reported_statements' },
  ]
  assert.deepEqual(annualGrowthRows(rows, 'revenueGrowth'), [
    { periodEnd: '2009-12-31', year: 2009, value: null, emptyReason: 'nonpositive_comparison_base', growthReason: null, earlierCurrency: false },
    { periodEnd: '2010-12-31', year: 2010, value: 0.1, emptyReason: null, growthReason: null, earlierCurrency: false },
  ])
})
