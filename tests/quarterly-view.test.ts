import assert from 'node:assert/strict'
import test from 'node:test'
import { clipLimit, elevenMonthsNote, formatGrowth, growthPeriods, inflationWords, lengthNote, paceWords, reasonWords } from '../lib/revenue-growth'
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
  withinHistoryWindow,
  yearRows,
} from '../lib/statement-period'
import { annualSeries, periodSeries, type StatementRowLike } from '../lib/statement-reading'
import { capitalHistory } from '../lib/capital-statements'
import { cashForOwners } from '../lib/cash-for-owners'
import { collectHistoryPages } from '../lib/full-history'

/* --------------------------------------------------------------- growth figures */

test('growth figures show one decimal with a sign', () => {
  assert.equal(formatGrowth(0.0732), '+7.3%')
  assert.equal(formatGrowth(-0.06), '-6.0%')
  assert.equal(formatGrowth(0), '0.0%')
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

/* ------------------------------------------------------------ growth from served fields (ENG-397) */

type Typed = Partial<StatementRowLike>
const growthRow = (year: number, value: number | null, typed: Typed = {}, quarter: string | null = null, periodEnd = `${year}-12-31`): StatementRowLike => ({
  lineItemId: 'revenue_growth_yoy', displayLabel: 'Revenue Growth Yoy', value, currency: null, periodType: quarter ? 'quarterly' : 'annual',
  fiscalYear: year, fiscalQuarter: quarter, periodEnd, source: 'derived_reported_statements',
  // Raw flags the backend also passes through must not be read: they disagree on purpose.
  dataQualityFlags: { growthReason: 'definition', periodMonths: 7, inflation: 0.5, pace: 'Shrinking', earlierCurrency: 'GBP' }, ...typed,
})
const revenueRow = (year: number, typed: Typed = {}, currency = 'USD', quarter: string | null = null, periodEnd = `${year}-12-31`): StatementRowLike => ({
  lineItemId: 'revenue', displayLabel: 'Revenue', value: 1e9, currency, periodType: quarter ? 'quarterly' : 'annual', fiscalYear: year, fiscalQuarter: quarter, periodEnd, source: 'fixture',
  dataQualityFlags: { periodMonths: 7, currencyChange: { from: 'GBP', to: 'USD', firstPeriodEnd: periodEnd } }, ...typed,
})

test('Years: every figure, case, reason and word is the served typed field, never computed', () => {
  const rows = [
    growthRow(2018, null, { growthReason: 'first', priceCase: 'none', inflationReason: 'no-growth', paceReason: 'too-few' }),
    growthRow(2019, 0.08, { inflation: 0.02, afterInflation: 0.0588, priceCase: 'above' }),
    growthRow(2020, 0.01, { inflation: 0.03, afterInflation: -0.0194, priceCase: 'below' }),
    growthRow(2021, 0.3, { inflation: 0.12, priceCase: 'high', inflationReason: 'high-inflation' }),
    growthRow(2022, 0.05, { priceCase: 'none', inflationReason: 'index-missing' }),
    growthRow(2023, null, { growthReason: 'not-published', inflationReason: 'not-published', paceReason: 'not-published' }),
    growthRow(2024, 0.06, { inflation: 0.025, afterInflation: 0.0341, priceCase: 'above', pace: 'Steady' }),
  ]
  const result = growthPeriods(rows, [], 'annual')!
  assert.deepEqual(result.rows.map((p) => [p.year, p.growth, p.reason ?? null, p.inflation, p.afterInflation, p.priceCase, p.inflationReason]), [
    [2018, null, 'first', null, null, 'none', 'no-growth'],
    [2019, 0.08, null, 0.02, 0.0588, 'above', null],
    [2020, 0.01, null, 0.03, -0.0194, 'below', null],
    [2021, 0.3, null, 0.12, null, 'high', 'high-inflation'],
    [2022, 0.05, null, null, null, 'none', 'index-missing'],
    [2023, null, 'not-published', null, null, 'none', 'not-published'],
    [2024, 0.06, null, 0.025, 0.0341, 'above', null],
  ])
  // After inflation is the served figure, even where (1 + g) / (1 + i) − 1 would differ.
  assert.equal(result.rows[1].afterInflation, 0.0588)
  assert.deepEqual(result.pace, { word: 'Steady', reason: null }, 'the latest row carries the word')
  assert.deepEqual(result.breaks, [])
})

test('the years whose inflation compares eleven months are named, and only those', () => {
  const priced = (monthsUsed?: number | null) => ({ inflation: 0.027, afterInflation: 0.03, priceCase: 'above' as const, ...(monthsUsed === undefined ? {} : { inflationMonthsUsed: monthsUsed }) })
  const rows = growthPeriods([
    growthRow(2023, 0.05, priced()), growthRow(2024, 0.05, priced(12)), growthRow(2025, 0.05, priced(11)), growthRow(2026, 0.05, priced(11)),
    growthRow(2027, 0.05, { priceCase: 'none', inflationReason: 'index-missing' }),
  ], [], 'annual')!.rows
  assert.deepEqual(rows.map((row) => row.inflationMonths), [null, 12, 11, 11, null], 'a year without the field is not taken for eleven or for twelve')
  assert.equal(elevenMonthsNote(rows), 'Fiscal 2025 and 2026: inflation covers 11 months instead of 12, because one month has no published price figure.')
  assert.equal(elevenMonthsNote(rows.slice(0, 3)), 'Fiscal 2025: inflation covers 11 months instead of 12, because one month has no published price figure.')
  assert.equal(elevenMonthsNote(rows.slice(0, 2)), null)
  assert.equal(elevenMonthsNote([]), null)
  // Quarters have no inflation, so nothing to say about its months.
  const quarters = growthPeriods([growthRow(2025, 0.05, priced(11), 'Q1', '2025-03-31')], [], 'quarterly')!.rows
  assert.equal(elevenMonthsNote(quarters), null)
})

test('a missing value keeps its served reason, in a few words; never zero', () => {
  const result = growthPeriods([growthRow(2022, 0.04, { inflationReason: 'not-published', priceCase: null }), growthRow(2023, null, { growthReason: 'not-published', paceReason: 'plan-window' })], [], 'annual')!
  const latest = result.rows.at(-1)!
  assert.equal(latest.growth, null)
  assert.equal(reasonWords(latest.reason, false), 'Not published yet')
  assert.equal(result.rows[0].priceCase, 'none', 'an unserved case draws plain')
  assert.equal(inflationWords(result.rows[0].inflationReason), 'Inflation not published yet')
  assert.equal(inflationWords('index-missing'), 'Price index incomplete')
  assert.equal(inflationWords('no-growth'), null, 'the growth reason already says it')
  assert.equal(inflationWords('something-new'), 'Not available')
  assert.equal(reasonWords('something-new', false), 'Not comparable')
  assert.deepEqual(result.pace, { word: null, reason: 'plan-window' })
  assert.equal(paceWords('plan-window', false), 'No pace word: it is judged on years before your plan.')
  assert.equal(paceWords('too-few', true), 'No pace word: fewer than eight quarters on record.')
  assert.equal(paceWords(null, false), null)
})

test('transition years and currency eras come from the served fields, not from dates', () => {
  const growth = [
    // Years before the change: served growth rows of the earlier currency.
    growthRow(2017, null, { growthReason: 'first' }),
    growthRow(2018, 0.04),
    growthRow(2019, null, { growthReason: 'currency' }, null, '2019-12-31'),
    // A nine-month year whose end is a normal year after the one before: only the served field says so.
    growthRow(2020, null, { growthReason: 'transition' }, null, '2020-12-31'),
    growthRow(2021, null, { growthReason: 'after-transition' }, null, '2021-12-31'),
    // A two-year gap in the ends: no date rule turns it into a transition.
    growthRow(2023, 0.07, {}, null, '2023-12-31'),
  ]
  const statements = [
    revenueRow(2019, { currencyChange: { fromCurrency: 'GBP', toCurrency: 'EUR', firstPeriodEnd: '2019-12-31', earlierPeriods: 2, firstFiscalYear: 2019 } }, 'EUR'),
    revenueRow(2020, { fiscalTransition: { months: 9, previousEnd: '2019-12-31' } }, 'EUR'),
    revenueRow(2021, {}, 'EUR'),
    revenueRow(2023, {}, 'EUR'),
  ]
  const result = growthPeriods(growth, statements, 'annual')!
  assert.deepEqual(result.rows.map((p) => [p.year, p.growth, p.reason ?? null, p.months ?? null]), [
    [2017, null, 'first', null], [2018, 0.04, null, null], [2019, null, 'currency', null],
    [2020, null, 'transition', 9], [2021, null, 'after-transition', null], [2023, 0.07, null, null],
  ])
  assert.deepEqual(result.breaks, [{ key: '2019-12-31', year: 2019, from: 'GBP', to: 'EUR' }])
  // No served change: no break, whatever the row currencies say.
  assert.deepEqual(growthPeriods(growth, [revenueRow(2018, {}, 'USD'), revenueRow(2019, {}, 'EUR')], 'annual')!.breaks, [])
})

test('Quarters: served values, reasons and lengths; no inflation; unlabelled quarters skipped; none served is null', () => {
  const growth = [
    growthRow(2024, null, { growthReason: 'first', paceReason: 'too-few' }, 'Q4', '2024-12-31'),
    growthRow(2025, 0.031, { periodDaysDiffer: [98, 91], inflation: 0.02, afterInflation: 0.01, priceCase: 'above' }, 'Q1', '2025-03-31'),
    growthRow(2025, null, { growthReason: 'transition' }, 'Q2', '2025-06-30'),
    growthRow(2025, 0.02, { pace: 'Growing faster' }, 'Q3', '2025-09-30'),
    // An unlabelled quarter is not read.
    growthRow(2025, 0.5, {}, null, '2025-11-15'),
  ]
  growth[4] = { ...growth[4], periodType: 'quarterly' }
  const statements = [revenueRow(2025, { currencyChange: { fromCurrency: 'USD', toCurrency: 'EUR', firstPeriodEnd: '2025-03-31', earlierPeriods: 4, firstFiscalYear: 2025 } }, 'EUR', 'Q1', '2025-03-31')]
  const result = growthPeriods(growth, statements, 'quarterly')!
  assert.deepEqual(result.rows.map((p) => [p.quarter, p.year, p.growth, p.reason ?? null, p.daysDiffer ?? null, p.inflation, p.priceCase]), [
    ['Q4', 2024, null, 'first', null, null, 'none'],
    ['Q1', 2025, 0.031, null, [98, 91], null, 'none'],
    ['Q2', 2025, null, 'transition', null, null, 'none'],
    ['Q3', 2025, 0.02, null, null, null, 'none'],
  ])
  assert.equal(reasonWords('transition', true), 'Fiscal calendar changed')
  assert.deepEqual(result.breaks, [{ key: '2025-03-31', year: 2025, from: 'USD', to: 'EUR' }])
  assert.deepEqual(result.pace, { word: 'Growing faster', reason: null })
  assert.equal(growthPeriods([], statements, 'quarterly'), null)
})

test('a period with a served amount but no growth row keeps its slot and reads not published', () => {
  const result = growthPeriods([growthRow(2022, 0.04), growthRow(2024, 0.05)], [revenueRow(2021), revenueRow(2022), revenueRow(2023), revenueRow(2024), { ...revenueRow(2025), value: null }], 'annual')!
  assert.deepEqual(result.rows.map((p) => [p.year, p.growth, p.reason ?? null, p.priceCase, p.inflationReason]), [
    [2022, 0.04, null, 'none', null], [2023, null, 'not-published', 'none', null], [2024, 0.05, null, 'none', null],
  ], 'an empty amount, or one before the first growth row, adds nothing')
})

test('the length note names weeks when both quarters are whole weeks, else days', () => {
  assert.equal(lengthNote([98, 91]), '14 weeks vs 13')
  assert.equal(lengthNote([91, 98]), '13 weeks vs 14')
  assert.equal(lengthNote([92, 85]), '92 days vs 85')
})

test('a page keeps only the rows its plan window serves, and never adds any (ENG-404)', () => {
  const rows = [{ periodEnd: '2021-09-30', value: 1 }, { periodEnd: '2024-09-30', value: 2 }, { periodEnd: '2025-09-30T00:00:00Z', value: 3 }]
  const anonymous = parseHistoryWindow({ tier: 'anonymous', years: 2, since: '2024-12-14', earlierPeriodsExist: true })
  const free = parseHistoryWindow({ tier: 'free', years: 5, since: '2021-12-14', earlierPeriodsExist: true })
  const subscription = parseHistoryWindow({ tier: 'subscription', years: null, since: null, earlierPeriodsExist: false })
  // A backend that did not cut: the served window still holds back the earlier periods.
  assert.deepEqual(withinHistoryWindow(rows, anonymous).map((row) => row.value), [3])
  assert.deepEqual(withinHistoryWindow(rows, free).map((row) => row.value), [2, 3])
  // Unlimited, absent or malformed: the rows as received, none invented.
  assert.deepEqual(withinHistoryWindow(rows, subscription).map((row) => row.value), [1, 2, 3])
  assert.deepEqual(withinHistoryWindow(rows, null).map((row) => row.value), [1, 2, 3])
  assert.deepEqual(withinHistoryWindow([], anonymous), [])
})
