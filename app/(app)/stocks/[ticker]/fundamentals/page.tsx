import CurrencyNotice, { keptAsReported } from '@/components/stocks/CurrencyNotice'
import StockFundamentalsResearch from '@/components/stocks/StockFundamentalsResearch'
import ResearchFailed from '@/components/stocks/ResearchFailed'
import { periodViews } from '@/components/stocks/fundamentals/fundamentals-periods'
import { isProAccess } from '@/lib/billing'
import { platformAccess } from '@/lib/platform-server'
import { getTickerCorporateActions, getTickerFinancialStatements } from '@/lib/canonical-research'
import { capitalHistory } from '@/lib/capital-statements'
import { cashForOwners } from '@/lib/cash-for-owners'
import { yearGrowthPeriods } from '@/lib/revenue-growth'
import { historyTier, lockedPeriods, statementPeriod, type HistoryTier } from '@/lib/statement-period'
import { annualGrowthRows, annualSeries, annualSeriesEveryCurrency, dividendHistory, lineItemOrigin, measureOrigin, periodSeries, type StatementRowLike } from '@/lib/statement-reading'
import { getStockResearchData } from '@/lib/stock-research'
import { resolveDisplayCurrency } from '@/lib/display-currency-server'

/**
 * The reader's history tier, as the backend picks it from the same session: signed out
 * without a session, free when the plan cannot be read. It only chooses the lock's prompt;
 * the history itself is cut by the backend.
 */
async function readerTier(): Promise<HistoryTier> {
  if (!process.env.CLERK_SECRET_KEY || !process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY) return 'anonymous'
  try {
    const { auth } = await import('@clerk/nextjs/server')
    if (!(await auth()).userId) return 'anonymous'
  } catch {
    return 'anonymous'
  }
  try {
    return historyTier({ isSignedIn: true, isPro: isProAccess((await platformAccess()).access) })
  } catch {
    return 'free'
  }
}

const rowsOf = (read: { available: boolean; rows: StatementRowLike[] } | null | undefined) => (read?.available ? read.rows : [])

export default async function FundamentalsPage({ params, searchParams }: { params: Promise<{ ticker: string }>; searchParams: Promise<{ currency?: string | string[]; period?: string | string[] }> }) {
  const { ticker: rawTicker } = await params
  const ticker = rawTicker.toUpperCase()
  const query = await searchParams
  // `?currency=`: amounts in that currency, converted by the backend at each value's date (founder, 2026-11-05).
  const displayCurrency = await resolveDisplayCurrency(query.currency).catch(() => null)
  // `?period=quarters`: the page in fiscal quarters; years carry no parameter (quarterly-view-spec.md).
  const period = statementPeriod(query.period)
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
  const fund = data.kind === 'fund'
  const statements = (statementType: 'income_statement' | 'balance_sheet' | 'cash_flow', periodType: 'annual' | 'quarterly') =>
    getTickerFinancialStatements(ticker, { statementType, periodType, limit: 500, displayCurrency }).catch(() => null)
  // Quarterly income and cash flow feed both views (Years splits each year into its quarters);
  // quarterly balance sheets are read only for the Quarters view.
  const [balance, cashflow, quarterlyIncome, quarterlyCashflow, quarterlyBalance, tier] = fund
    ? [null, null, null, null, null, 'anonymous' as const]
    : await Promise.all([
      statements('balance_sheet', 'annual'),
      statements('cash_flow', 'annual'),
      statements('income_statement', 'quarterly'),
      statements('cash_flow', 'quarterly'),
      period === 'quarterly' ? statements('balance_sheet', 'quarterly') : Promise.resolve(null),
      readerTier(),
    ])
  const capital=capitalHistory(rowsOf(balance),rowsOf(cashflow))
  const today = new Date().toISOString().slice(0, 10)
  const revenue = annualSeries(rowsOf(income), 'revenue')
  const revenueGrowth = annualSeries(rowsOf(income), 'revenueGrowth')
  const quarterlyCapital = capitalHistory(rowsOf(quarterlyBalance), rowsOf(quarterlyCashflow), 'quarterly')
  const quarterlyRevenue = periodSeries(rowsOf(quarterlyIncome), 'revenue', 'quarterly')
  const quarterlyFcf = cashForOwners(rowsOf(quarterlyCashflow), 'quarterly').points
  const hasQuarters = quarterlyRevenue.length > 0 || quarterlyFcf.length > 0 || quarterlyCapital.dividends.length > 0
  // The plan's edge: the backend cuts statements by the tier's years; the response does not say
  // where, so the locked stretch is derived from the same definition (HISTORY_YEARS).
  const firstQuarter = [quarterlyRevenue[0]?.periodEnd, quarterlyFcf[0]?.periodEnd].filter(Boolean).sort()[0]
  const fake = lockedPeriods(tier, 'quarterly', firstQuarter, today)
  const periods = fund ? undefined : periodViews({
    period,
    hasQuarters,
    ticker,
    currency: revenue.at(-1)?.currency ?? data.currency,
    annual: { revenue, cashDebt: capital.cashDebt, fcf: cashForOwners(rowsOf(cashflow)).points, dividendsPaid: capital.dividends },
    quarterly: { revenue: quarterlyRevenue, cashDebt: quarterlyCapital.cashDebt, fcf: quarterlyFcf, dividendsPaid: quarterlyCapital.dividends },
    growth: yearGrowthPeriods(annualSeriesEveryCurrency(rowsOf(income), 'revenue'), annualGrowthRows(rowsOf(income), 'revenueGrowth')),
    lock: fake > 0 && tier !== 'subscription' ? { kind: tier === 'free' ? 'free' : 'signed-out', fake } : undefined,
  })
  return (
    <>
      <CurrencyNotice display={displayCurrency} listing={data.listingCurrency} summaryConverted={data.displayCurrency !== null} kept={keptAsReported([{ label: 'revenue', read: income }, { label: 'cash and debt', read: balance }, { label: 'dividends', read: dividends }, { label: 'free cash flow', read: cashflow }])} />
    <StockFundamentalsResearch
      data={data}
      capital={capital}
      revenue={revenue}
      dividends={dividends?.available ? dividendHistory(dividends.rows, today) : null}
      revenueGrowth={revenueGrowth}
      operatingMargins={income?.available ? annualSeries(income.rows, 'operatingIncomeShare') : []}
      revenueOrigin={income?.available ? measureOrigin(income.rows, 'revenue') : null}
      debtOrigin={balance?.available ? lineItemOrigin(balance.rows, 'total_debt') : null}
      cash={cashflow?.available ? cashForOwners(cashflow.rows) : null}
      periods={periods}
      historyLimited={tier !== 'subscription'}
    />
    </>
  )
}
