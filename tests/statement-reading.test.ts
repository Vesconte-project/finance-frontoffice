import assert from 'node:assert/strict'
import test from 'node:test'
import { barLayout, labelledIndexes, sparseAxis } from '../lib/reported-bars'
import {
  annualSeries,
  dividendHistory,
  incomeSeries,
  reportedYears,
  shortYear,
  summaryAmount,
  summaryPercent,
  valueInYear,
  valueInPeriod,
  largestAnnualChanges,
  emptyReasonText,
  currentEmptyReasonText,
  summaryFigure,
  lineItemOrigin,
  measureOrigin,
  providerName,
  sourceName,
  type StatementRowLike,
} from '../lib/statement-reading'

function row(lineItemId: string, year: number, value: number | null, extra: Partial<StatementRowLike> = {}): StatementRowLike {
  return {
    lineItemId,
    displayLabel: null,
    value,
    currency: 'USD',
    periodType: 'annual',
    fiscalYear: year,
    periodEnd: `${year}-09-30`,
    ...extra,
  }
}

test('a measure is the reported annual series, oldest first, one value per period', () => {
  const rows = [
    row('revenue', 2025, 400),
    row('revenue', 2025, 390), // an older revision of the same period, ordered after the newest
    row('revenue', 2023, 380),
    row('revenue', 2024, 390),
    row('revenue', 2022, null),
    row('revenue', 2024, 100, { periodType: 'quarterly', periodEnd: '2024-06-30' }),
  ]
  const series = annualSeries(rows, 'revenue')
  assert.deepEqual(series.map((point) => [point.year, point.value]), [[2023, 380], [2024, 390], [2025, 400]])
})

test('exact line item ids win; labels are the fallback and exclude look-alikes', () => {
  const rows = [
    row('cost_of_revenue', 2025, 200, { displayLabel: 'Cost of Revenue' }),
    row('total_revenue_as_reported', 2025, 410, { displayLabel: 'Total Revenue' }),
  ]
  assert.deepEqual(annualSeries(rows, 'revenue').map((point) => point.value), [410])
  const exact = [...rows, row('revenue', 2025, 400)]
  assert.deepEqual(annualSeries(exact, 'revenue').map((point) => point.value), [400])
  assert.deepEqual(annualSeries([row('operating_margin', 2025, 0.3, { displayLabel: 'Operating Margin' })], 'operatingIncome'), [])
})

test('the flow years are the newest reported ones, and nothing is derived', () => {
  const rows = [
    ...[2019, 2020, 2021, 2022, 2023, 2024, 2025].map((year) => row('revenue', year, 100 + year)),
    row('gross_profit', 2025, 180),
    row('operating_income', 2025, 120),
    row('net_income', 2025, -10),
  ]
  const series = incomeSeries(rows)
  assert.deepEqual(reportedYears(series, 5), [2025, 2024, 2023, 2022, 2021])
  assert.equal(reportedYears(series).length,7)
  assert.equal(valueInYear(series.netIncome, 2025)?.value, -10)
  assert.equal(valueInYear(series.grossProfit, 2024), null)
  assert.equal(shortYear(2025), "'25")
  // The series carries only what was reported: no growth or margin fields.
  assert.deepEqual(Object.keys(series.revenue[0]).sort(), ['currency', 'periodEnd', 'value', 'year'])
})

test('dividends are reported payments by ex-date over ten years, never mixing adjusted and paid amounts', () => {
  const rows = [
    { actionType: 'dividend', exDate: '2026-08-10', cashAmount: 0.26, adjustedCashAmount: 0.26, currency: 'USD' },
    { actionType: 'dividend', exDate: '2026-05-10', cashAmount: 0.25, adjustedCashAmount: 0.25, currency: 'USD' },
    { actionType: 'dividend', exDate: '2026-05-10', cashAmount: 0.2, adjustedCashAmount: 0.2, currency: 'USD' }, // same day: first wins
    { actionType: 'split', exDate: '2020-08-31', cashAmount: null, adjustedCashAmount: null, currency: null },
    { actionType: 'dividend', exDate: '2016-01-01', cashAmount: 0.5, adjustedCashAmount: 0.125, currency: 'USD' }, // outside ten years
    { actionType: 'dividend', exDate: '2026-11-10', cashAmount: 0.27, adjustedCashAmount: 0.27, currency: 'USD' }, // future
  ]
  const history = dividendHistory(rows, '2026-10-04')
  assert.equal(history.adjusted, true)
  assert.deepEqual(history.payments.map((payment) => [payment.exDate, payment.amount]), [['2016-01-01',0.125], ['2026-05-10', 0.25], ['2026-08-10', 0.26]])

  const partlyAdjusted = dividendHistory([
    { actionType: 'dividend', exDate: '2019-05-10', cashAmount: 0.8, adjustedCashAmount: null, currency: 'USD' },
    { actionType: 'dividend', exDate: '2025-05-10', cashAmount: 0.25, adjustedCashAmount: 0.25, currency: 'USD' },
  ], '2026-10-04')
  assert.equal(partlyAdjusted.adjusted, false)
  assert.deepEqual(partlyAdjusted.payments.map((payment) => payment.amount), [0.8, 0.25])
  assert.deepEqual(dividendHistory([], '2026-10-04'), { payments: [], adjusted: false })
})

test('summary figures are read as the Overview reads them', () => {
  const rows = [
    { metric: 'operating_margin', metricLabel: 'Operating Margin', valueNumber: 0.3123, unit: 'fraction' },
    { metric: 'net_margin', metricLabel: 'Net Margin', valueNumber: 24.1, unit: 'percent' },
    { metric: 'net_cash', metricLabel: 'Net Cash', valueNumber: -1.5e9, unit: 'amount' },
    { metric: 'gross_margin', metricLabel: 'Gross Margin', valueNumber: null, unit: 'fraction' },
    { metric: 'ebitda_margin', metricLabel: 'EBITDA Margin', valueNumber: 0.4, unit: null },
    { metric: 'total_debt', metricLabel: 'Total Debt', valueNumber: 9e9, unit: null },
  ]
  assert.ok(Math.abs((summaryPercent(rows, /operating\s+margin/i) ?? 0) - 31.23) < 1e-9)
  assert.equal(summaryPercent(rows, /net\s+(profit\s+)?margin/i), 24.1)
  assert.equal(summaryPercent(rows, /gross\s+margin/i), null)
  // Without a unit, 0.4 can be 0.4% or 40%: it is neither.
  assert.equal(summaryPercent(rows, /ebitda\s+margin/i), null)
  assert.equal(summaryAmount(rows, /^net\s+cash\b/i), -1.5e9)
  assert.equal(summaryAmount(rows, /^total\s+debt\b/i), null)
  assert.equal(summaryAmount(rows, /free cash flow/i), null)
})

test('bars start from zero and losses hang below it', () => {
  const box = { width: 600, height: 250 }
  const layout = barLayout([100, -50, 200], box)
  const [first, loss, last] = layout.bars
  assert.ok(first.y + first.height <= layout.zeroY + 1e-9)
  assert.ok(loss.negative && Math.abs(loss.y - layout.zeroY) < 1e-9)
  assert.ok(last.height > first.height)
  assert.ok(Math.abs(last.height / first.height - 2) < 1e-9, 'heights are proportional to the values')
  assert.ok(layout.bars.every((bar) => bar.x >= 0 && bar.x + bar.width <= box.width))
  const positive = barLayout([10, 20], box)
  assert.ok(Math.abs(positive.zeroY - (box.height - 30)) < 1e-9, 'all-positive bars stand on the bottom line')
})

test('crowded charts write the ends and the picked bar, and thin out their names', () => {
  assert.deepEqual([...labelledIndexes(5, 'all')], [0, 1, 2, 3, 4])
  assert.deepEqual([...labelledIndexes(40, 'ends', [12])].sort((a, b) => a - b), [0, 12, 39])
  assert.deepEqual([...labelledIndexes(0, 'ends')], [])
  const names = sparseAxis(10, 5)
  assert.ok(names.has(9), 'the latest name is always shown')
  assert.ok(names.size <= 5)
  assert.equal(sparseAxis(4, 5).size, 4)
})


test('new reported and derived canonical ids are selected without economic arithmetic', () => {
  const series = incomeSeries([
    row('cost_of_revenue',2025,60), row('operating_expenses',2025,20), row('income_tax_expense',2025,4),
    row('revenue_growth_yoy',2025,.2), row('net_income_share_of_revenue',2025,.1),
    row('operating_expenses_growth_yoy',2025,.05),
  ])
  assert.equal(valueInYear(series.costOfSales,2025)?.value,60)
  assert.equal(valueInYear(series.operatingCosts,2025)?.value,20)
  assert.equal(valueInYear(series.incomeTax,2025)?.value,4)
  assert.equal(valueInYear(series.revenueGrowth,2025)?.value,.2)
  assert.equal(valueInYear(series.netIncomeShare,2025)?.value,.1)
  assert.equal(valueInYear(series.operatingCostsGrowth,2025)?.value,.05)
  assert.equal(valueInPeriod(series.costOfSales,'2025-12-31'),null)
})

test('an explicitly null latest annual revision cannot revive an older value', () => {
  assert.deepEqual(annualSeries([row('revenue_growth_yoy',2025,null),row('revenue_growth_yoy',2025,.2)], 'revenueGrowth'),[])
})

test('explicit fraction units handle unusually high and very small margins', () => {
  assert.equal(summaryPercent([{metric:'operating_margin',metricLabel:'Operating Margin',valueNumber:2,unit:'fraction'}],/operating/i),200)
  assert.equal(summaryPercent([{metric:'operating_margin',metricLabel:'Operating Margin',valueNumber:.008,unit:'fraction'}],/operating/i),.8)
  assert.equal(summaryPercent([{metric:'operating_margin',metricLabel:'Operating Margin',valueNumber:.8,unit:'percent'}],/operating/i),.8)
})


test('biggest changes only ranks the backend values from the exact selected period', () => {
  const series = incomeSeries([
    row('revenue_growth_yoy',2025,.1), row('net_income_growth_yoy',2025,-.4),
    row('operating_expenses_growth_yoy',2025,.5), row('gross_profit_growth_yoy',2025,.2),
    row('income_tax_expense_growth_yoy',2024,2),
  ])
  const changes=largestAnnualChanges(series,'2025-09-30')
  assert.deepEqual(changes.map((point)=>point.value),[.5,-.4,.2,.1])
  assert.equal(changes[0].cost,true)
})


test('a raw monetary history cannot silently mix reporting currencies', () => {
  const points=annualSeries([row('revenue',2024,100,{currency:'USD'}),row('revenue',2025,120,{currency:'EUR'})],'revenue')
  assert.deepEqual(points.map((point)=>point.currency),['EUR'])
  assert.deepEqual(annualSeries([row('revenue',2025,120,{currency:null})],'revenue'),[])
})


test('derived source rows cannot stand in for absent raw statement amounts', () => {
  const rows = [
    row('gross_profit_growth_yoy', 2025, .1, {source:'derived_reported_statements',displayLabel:'Gross Profit Growth Yoy'}),
    row('operating_income_share_of_revenue', 2025, .2, {source:'derived_reported_statements',displayLabel:'Operating Income Share Of Revenue'}),
    row('net_income_growth_yoy', 2025, .3, {source:'derived_reported_statements',displayLabel:'Net Income Growth Yoy'}),
    row('custom_ratio', 2025, .4, {source:'derived_reported_statements',displayLabel:'Gross profit'}),
  ]
  const series=incomeSeries(rows)
  assert.deepEqual(series.grossProfit,[])
  assert.deepEqual(series.operatingIncome,[])
  assert.deepEqual(series.netIncome,[])
  assert.equal(series.grossProfitGrowth?.[0]?.value,.1)
  assert.equal(series.operatingIncomeShare?.[0]?.value,.2)
  assert.equal(series.netIncomeGrowth?.[0]?.value,.3)
})

test('reserved derived ids remain separate when source metadata is absent', () => {
  const derived=row('gross_profit_growth_yoy',2025,.1,{displayLabel:'Gross profit growth'})
  assert.deepEqual(annualSeries([derived],'grossProfit'),[])
  assert.equal(annualSeries([derived],'grossProfitGrowth')[0]?.value,.1)
})

test('raw series select reported rows even if a derived-source row reuses a raw id', () => {
  assert.equal(annualSeries([
    row('gross_profit',2025,.2,{source:'derived_reported_statements'}),
    row('gross_profit',2025,40,{source:'yahoo_finance'}),
  ],'grossProfit')[0]?.value,40)
})

test('a series states where its latest figure comes from, exactly as the backend sends it', () => {
  const sec = { source: 'sec_selection', definitionId: 'sec_selection.revenue.v1' }
  const rows = [
    row('revenue', 2025, 400, { ...sec, concept: 'us-gaap:Revenues', accession: '0000320193-25-000079' }),
    row('revenue', 2025, 390, { ...sec, concept: 'us-gaap:SalesRevenueNet', accession: 'older' }), // older revision
    row('revenue', 2024, 390, { ...sec, concept: 'us-gaap:Revenues', accession: '0000320193-24-000123' }),
  ]
  const origin = measureOrigin(rows, 'revenue')
  assert.deepEqual(origin.latest, {
    periodEnd: '2025-09-30', year: 2025, source: 'sec_selection', sourceName: null, definitionId: 'sec_selection.revenue.v1',
    concept: 'us-gaap:Revenues', accession: '0000320193-25-000079', composition: [],
  })
  assert.deepEqual(origin.empty, [])
  // Without provenance (an older payload) nothing is claimed.
  assert.equal(measureOrigin([row('revenue', 2025, 400)], 'revenue').latest, null)
  // The points themselves stay the reported values only.
  assert.deepEqual(Object.keys(annualSeries(rows, 'revenue')[0]).sort(), ['currency', 'periodEnd', 'value', 'year'])
})

test('an empty value is a named gap with its reason, never a zero or an older revision', () => {
  const rows = [
    row('total_debt', 2025, null, { source: 'sec_selection', emptyReason: 'exceeds_productive_asset_purchases' }),
    row('total_debt', 2025, 70, { source: 'sec_selection', definitionId: 'sec_selection.total_debt.v1' }), // older revision
    row('total_debt', 2024, 60, {
      source: 'sec_selection', definitionId: 'sec_selection.total_debt.v1', accession: 'a-24',
      composition: [{ lineItemId: 'long_term_debt_including_current', concept: 'us-gaap:LongTermDebt' }, { lineItemId: 'commercial_paper', concept: 'us-gaap:CommercialPaper' }],
    }),
    row('total_debt', 2023, null), // empty without a stated reason: not claimed as a gap
  ]
  const origin = lineItemOrigin(rows, 'total_debt')
  assert.deepEqual(origin.empty, [{ periodEnd: '2025-09-30', year: 2025, reason: 'exceeds_productive_asset_purchases' }])
  assert.equal(origin.latest?.year, 2024)
  assert.deepEqual(origin.latest?.composition.map((part) => part.lineItemId), ['long_term_debt_including_current', 'commercial_paper'])
  assert.match(emptyReasonText('split_history_unverified'), /share basis/)
  assert.equal(emptyReasonText('something_new'), 'the figure could not be verified')
  assert.equal(sourceName('sec_selection'), 'The company’s SEC filing')
  assert.equal(sourceName(null), null)
  // The name that comes in the answer, as a sentence of its own and inside one.
  const said = (...origin: Parameters<typeof sourceName>) => [sourceName(...origin), providerName(...origin)]
  assert.deepEqual(said('sec_selection', null), ['The company’s SEC filing', 'the company’s SEC filing'])
  for (const name of [undefined, null, 'Yahoo Finance']) assert.deepEqual(said('yahoo_finance', name), ['Yahoo Finance, as it publishes the figure', 'Yahoo Finance'])
  assert.deepEqual(said('another_source', 'Another source, Inc.'), ['Another source, Inc., as it publishes the figure', 'Another source, Inc.'])
  assert.deepEqual(said('another_source'), ['Another source', 'Another source'])
  assert.deepEqual(said(null, 'Another source'), [null, null])
  const other = { source: 'another_source', sourceName: 'Another source, Inc.', definitionId: 'another_source.revenue.provider' }
  assert.equal(measureOrigin([row('revenue', 2025, 400, other)], 'revenue').latest?.sourceName, 'Another source, Inc.')
})

// feature-store CURRENT_EMPTY_REASONS (feature_store/features/financial_ratios.py), and the reasons of a figure its source does not give now.
const CURRENT_EMPTY_REASONS = [
  'mixed_sources', 'definition_changed', 'definition_unknown', 'sector_excluded', 'insufficient_quarters',
  'non_contiguous_quarters', 'newer_quarter_incomplete', 'stale_quarters', 'missing_quarter', 'missing_input',
  'currency_unknown', 'currency_mismatch', 'non_positive_revenue', 'non_positive_input', 'snapshot_mismatch',
  'currency_unattested', 'fx_rate_unavailable', 'balance_end_mismatch', 'negative_input', 'stale_balance', 'unclassified',
  'not_in_reply', 'replies_disagree', 'out_of_date',
]

test('current empty reasons fold into a handful of short messages, with a fallback', () => {
  const fallback = 'The figure could not be verified'
  const texts = new Map(CURRENT_EMPTY_REASONS.map((code) => [code, currentEmptyReasonText(code)]))
  for (const [code, text] of texts) {
    assert.ok(text, code)
    assert.ok(text!.split(' ').length <= 8, `${code}: ${text}`)
    if (code !== 'unclassified' && code !== 'negative_input') assert.notEqual(text, fallback, `${code} has its own message`)
  }
  assert.ok(new Set(texts.values()).size <= 12)
  assert.equal(currentEmptyReasonText('stale_quarters'), 'Latest figures are out of date')
  assert.equal(currentEmptyReasonText('missing_quarter'), 'Needs four complete quarters')
  assert.equal(currentEmptyReasonText('newer_quarter_incomplete'), 'Needs four complete quarters')
  assert.equal(currentEmptyReasonText('snapshot_mismatch'), 'Our sources could not be combined')
  assert.equal(currentEmptyReasonText('currency_mismatch'), 'Its currency could not be confirmed')
  assert.equal(currentEmptyReasonText('fx_rate_unavailable'), 'Its currency could not be confirmed')
  assert.equal(currentEmptyReasonText('sector_excluded'), 'Not shown for this kind of company')
  assert.equal(currentEmptyReasonText('non_positive_revenue'), 'Not meaningful at zero or negative sales')
  assert.equal(currentEmptyReasonText('non_positive_input'), 'Not meaningful at zero or negative values')
  assert.equal(currentEmptyReasonText('not_in_reply'), 'Our source gives no figure now')
  assert.equal(currentEmptyReasonText('replies_disagree'), 'Our sources do not agree on this figure')
  assert.equal(currentEmptyReasonText('out_of_date'), 'No figure from our source for a month')
  assert.equal(currentEmptyReasonText('negative_input'), fallback)
  assert.equal(currentEmptyReasonText('unclassified'), fallback)
  assert.equal(currentEmptyReasonText('a_code_added_later'), fallback)
  assert.equal(currentEmptyReasonText(null), null)
  assert.equal(currentEmptyReasonText(undefined), null)
  assert.equal(currentEmptyReasonText(''), null)
})

test('a headline figure shows its value, or "not available now" with the reason the summary sends', () => {
  const summary = (metric: string, valueNumber: number | null, extra: Record<string, unknown> = {}) =>
    ({ metric, metricLabel: '', valueNumber, unit: 'fraction', ...extra })
  const rows = [
    summary('operating_margin', 0.41),
    summary('net_profit_margin', null, { emptyReason: 'stale_quarters' }),
    summary('net_cash', null, { unit: null }),
  ]
  assert.deepEqual(summaryFigure(rows, /operating\s+margin/i, 'percent'), { state: 'value', value: 41 })
  assert.deepEqual(summaryFigure(rows, /net\s+(profit\s+)?margin/i, 'percent'), { state: 'unavailable', reason: 'Latest figures are out of date' })
  // Today's summary sends no reason: the generic state, never "Being built" and never zero.
  assert.deepEqual(summaryFigure(rows, /^net\s+cash\b/i, 'amount'), { state: 'unavailable', reason: null })
  // No row at all: the figure is built, so still "not available now".
  assert.deepEqual(summaryFigure([], /^net\s+cash\b/i, 'amount'), { state: 'unavailable', reason: null })
  // Zero is a value.
  assert.deepEqual(summaryFigure([summary('net_cash', 0, { unit: 'amount' })], /^net\s+cash\b/i, 'amount'), { state: 'value', value: 0 })
  // Net debt is a value: a negative net cash is shown, never "not available".
  assert.deepEqual(summaryFigure([summary('net_cash', -12.5e9, { unit: 'amount' })], /^net\s+cash\b/i, 'amount'), { state: 'value', value: -12.5e9 })
})
