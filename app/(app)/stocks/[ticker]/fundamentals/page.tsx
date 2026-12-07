import CurrencyNotice, { keptAsReported } from '@/components/stocks/CurrencyNotice'
import StockFundamentalsResearch from '@/components/stocks/StockFundamentalsResearch'
import ResearchFailed from '@/components/stocks/ResearchFailed'
import { getTickerCorporateActions, getTickerFinancialStatements } from '@/lib/canonical-research'
import { capitalHistory } from '@/lib/capital-statements'
import { cashForOwners } from '@/lib/cash-for-owners'
import { annualSeries, annualSeriesAnyCurrency, dividendHistory, lineItemOrigin, measureOrigin } from '@/lib/statement-reading'
import { getStockResearchData } from '@/lib/stock-research'
import { resolveDisplayCurrency } from '@/lib/display-currency-server'
import { periodOverrides, round3Overrides, round4Overrides, round5Overrides, round7Overrides, type SeriesSet } from '@/components/stocks/fundamentals/period-views'
import { hasQuarters, rowsOfPeriod, statementPeriod } from '@/lib/statement-period'
import type { StatementRowLike } from '@/lib/statement-reading'

export default async function FundamentalsPage({ params, searchParams }: { params: Promise<{ ticker: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { ticker: rawTicker } = await params
  const ticker = rawTicker.toUpperCase()
  // `?currency=`: amounts in that currency, converted by the backend at each value's date (founder, 2026-11-05).
  const query = await searchParams
  const displayCurrency = await resolveDisplayCurrency(query.currency).catch(() => null)
  // Quarterly design exploration (2026-12-07), PROTOTYPE: `?qv=1`; without it the page is unchanged.
  const variant = query.qv === '1' || query.qv === '3' || query.qv === '4' || query.qv === '5' || query.qv === '6' || query.qv === '7'
  // Reported values only (Spec "Página de ticker — leitura em camadas V1",
  // founder decision 2026-10-04): annual revenue from the statements, and the
  // dividends the corporate-actions read model reports. Everything derived is
  // being built in the backend.
  const [data, income, dividends] = await Promise.all([
    getStockResearchData(ticker, displayCurrency).catch(() => null),
    getTickerFinancialStatements(ticker, { statementType: 'income_statement', periodType: 'annual', limit: 500, displayCurrency }).catch(() => null),
    getTickerCorporateActions(ticker, { actionType: 'dividend', limit: 200, displayCurrency }).catch(() => null),
  ])
  if (!data) return <ResearchFailed ticker={ticker} />
  const [balance,cashflow] = data.kind === 'fund' ? [null,null] : await Promise.all([
    getTickerFinancialStatements(ticker, { statementType: 'balance_sheet', periodType: 'annual', limit: 500, displayCurrency }).catch(() => null),
    getTickerFinancialStatements(ticker, { statementType: 'cash_flow', periodType: 'annual', limit: 500, displayCurrency }).catch(() => null),
  ])
  const quarterlyReads = variant && data.kind !== 'fund' ? await Promise.all((['income_statement', 'balance_sheet', 'cash_flow'] as const).map((statementType) =>
    getTickerFinancialStatements(ticker, { statementType, periodType: 'quarterly', limit: 500, displayCurrency }).catch(() => null))) : null
  const capital=capitalHistory(balance?.available ? balance.rows : [],cashflow?.available ? cashflow.rows : [])
  const today = new Date().toISOString().slice(0, 10)
  const rowsOf = (read: { available: boolean; rows: StatementRowLike[] } | null | undefined) => (read?.available ? read.rows : [])
  const seriesOf = (incomeRows: StatementRowLike[], balanceRows: StatementRowLike[], cashRows: StatementRowLike[]): SeriesSet => {
    const history = capitalHistory(balanceRows, cashRows)
    return {
      revenue: annualSeries(incomeRows, 'revenue'),
      revenueAll: annualSeriesAnyCurrency(incomeRows, 'revenue'),
      revenueGrowth: annualSeries(incomeRows, 'revenueGrowth'),
      margins: annualSeries(incomeRows, 'operatingIncomeShare'),
      cashDebt: history.cashDebt,
      fcf: cashForOwners(cashRows).points,
      dividendsPaid: history.dividends,
    }
  }
  const annualSet = () => seriesOf(rowsOf(income), rowsOf(balance), rowsOf(cashflow))
  const quarterlySet = () => seriesOf(...(quarterlyReads!.map((read) => rowsOfPeriod(rowsOf(read), 'quarterly')) as [StatementRowLike[], StatementRowLike[], StatementRowLike[]]))
  const transitions = rowsOf(income).flatMap((row) => {
    const flag = (row.dataQualityFlags as { fiscalTransition?: { months?: number } } | null | undefined)?.fiscalTransition
    return row.lineItemId === 'revenue' && row.periodType === 'annual' && flag?.months ? [{ year: row.fiscalYear ?? Number(row.periodEnd.slice(0, 4)), months: flag.months }] : []
  })
  const quarterly = (query.qv === '6' || query.qv === '7') && quarterlyReads ? round7Overrides({
    period: statementPeriod(query.period),
    hasQuarters: quarterlyReads.some((read) => hasQuarters(rowsOf(read))),
    ticker,
    currency: data.currency,
    annual: annualSet(),
    quarterly: quarterlySet(),
    hatch: 'light',
    rates: 'table',
    transitions,
    growthLook: query.gb === 'b' ? 'split' : 'line',
    lock: query.qlock === '1' ? 'signed-out' : query.qlock === 'free' ? 'free' : undefined,
  }) : query.qv === '5' && quarterlyReads ? round5Overrides({
    period: statementPeriod(query.period),
    hasQuarters: quarterlyReads.some((read) => hasQuarters(rowsOf(read))),
    ticker,
    currency: data.currency,
    annual: annualSet(),
    quarterly: quarterlySet(),
    hatch: query.hatch === 'full' || query.hatch === 'none' ? query.hatch : 'light',
    rates: query.gr === 'ladder' ? 'ladder' : 'table',
    lock: query.qlock === '1' ? 'signed-out' : query.qlock === 'free' ? 'free' : undefined,
  }) : query.qv === '4' && quarterlyReads ? round4Overrides({
    period: statementPeriod(query.period),
    hasQuarters: quarterlyReads.some((read) => hasQuarters(rowsOf(read))),
    ticker,
    currency: data.currency,
    annual: annualSet(),
    quarterly: quarterlySet(),
    composition: query.rc === 'row' ? 'row' : 'side',
    fcfLayout: query.fl === 'side' ? 'side' : 'stack',
    hatch: query.hatch === 'light' || query.hatch === 'none' ? query.hatch : 'full',
    lock: query.qlock === '1' ? 'signed-out' : query.qlock === 'free' ? 'free' : undefined,
  }) : query.qv === '3' && quarterlyReads ? round3Overrides({
    period: statementPeriod(query.period),
    hasQuarters: quarterlyReads.some((read) => hasQuarters(rowsOf(read))),
    ticker,
    currency: data.currency,
    annual: annualSet(),
    quarterly: quarterlySet(),
    lensControl: query.lc === 'tabs' ? 'tabs' : 'switch',
    growthLook: query.gl === 'trend' ? 'trend' : 'bars',
    fcf: query.fcf === 'grouped' || query.fcf === 'plain' ? query.fcf : 'bridge',
    lock: query.qlock === '1' ? 'signed-out' : query.qlock === 'free' ? 'free' : undefined,
  }) : variant && quarterlyReads ? periodOverrides({
    period: statementPeriod(query.period),
    mode: query.qm === 'focus' || query.qm === 'multiples' ? query.qm : 'window',
    controls: query.qc === 'annotate' ? 'annotate' : 'bar',
    signedOut: query.qlock === '1',
    hasQuarters: quarterlyReads.some((read) => hasQuarters(rowsOf(read))),
    ticker,
    currency: data.currency,
    annual: seriesOf(rowsOf(income), rowsOf(balance), rowsOf(cashflow)),
    quarterly: seriesOf(...(quarterlyReads.map((read) => rowsOfPeriod(rowsOf(read), 'quarterly')) as [StatementRowLike[], StatementRowLike[], StatementRowLike[]])),
  }) : undefined
  return (
    <>
      <CurrencyNotice display={displayCurrency} listing={data.listingCurrency} summaryConverted={data.displayCurrency !== null} kept={keptAsReported([{ label: 'revenue', read: income }, { label: 'cash and debt', read: balance }, { label: 'dividends', read: dividends }, { label: 'free cash flow', read: cashflow }])} />
    <StockFundamentalsResearch
      data={data}
      capital={capital}
      revenue={income?.available ? annualSeries(income.rows, 'revenue') : []}
      dividends={dividends?.available ? dividendHistory(dividends.rows, today) : null}
      revenueGrowth={income?.available ? annualSeries(income.rows, 'revenueGrowth') : []}
      operatingMargins={income?.available ? annualSeries(income.rows, 'operatingIncomeShare') : []}
      revenueOrigin={income?.available ? measureOrigin(income.rows, 'revenue') : null}
      debtOrigin={balance?.available ? lineItemOrigin(balance.rows, 'total_debt') : null}
      cash={cashflow?.available ? cashForOwners(cashflow.rows) : null}
      quarterly={quarterly}
    />
    </>
  )
}
