import CurrencyNotice, { keptAsReported } from '@/components/stocks/CurrencyNotice'
import StockFundamentalsResearch from '@/components/stocks/StockFundamentalsResearch'
import ResearchFailed from '@/components/stocks/ResearchFailed'
import { periodViews } from '@/components/stocks/fundamentals/fundamentals-periods'
import { isProAccess } from '@/lib/billing'
import { platformAccess } from '@/lib/platform-server'
import { getTickerCorporateActions, getTickerFinancialStatements } from '@/lib/canonical-research'
import { capitalHistory } from '@/lib/capital-statements'
import { cashForOwners } from '@/lib/cash-for-owners'
import { growthPeriods } from '@/lib/revenue-growth'
import { historyCut, historyTier, parseHistoryWindow, statementPeriod, type HistoryTier } from '@/lib/statement-period'
import { annualSeries, dividendHistory, lineItemOrigin, measureOrigin, periodSeries, type StatementRowLike } from '@/lib/statement-reading'
import { getStockResearchData } from '@/lib/stock-research'
import { resolveDisplayCurrency } from '@/lib/display-currency-server'

export const metadata = { title: 'Fundamentals' }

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

type StatementRead = { available: boolean; rows: StatementRowLike[] } | null | undefined
const rowsOf = (read: StatementRead) => (read?.available ? read.rows : [])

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
  const statements = (statementType: 'income_statement' | 'balance_sheet' | 'cash_flow', periodType: 'annual' | 'quarterly', lineItemId?: string) =>
    getTickerFinancialStatements(ticker, { statementType, periodType, lineItemId, limit: 500, displayCurrency }).catch(() => null)
  // Quarterly revenue and cash flow feed both views: Years splits revenue and dividends paid into
  // their quarters and shows free cash flow's quarters on hover. From the quarterly income
  // statement the page uses revenue only (and, in Quarters, revenue growth), so it reads those
  // line items alone: the plan's row cap counts every income line, and each line read whole
  // costs pages. The quarterly cash flow likewise reads only free cash flow and dividends paid
  // (ENG-404). Quarter-end balance sheets and quarterly growth are drawn only in Quarters, so
  // only Quarters reads them (e2e/fundamentals-periods.spec.ts counts). All in parallel.
  const [balance, cashflow, quarterlyIncome, quarterlyGrowthRead, quarterlyFcfRead, quarterlyDividendsRead, quarterlyBalance, tier] = fund
    ? [null, null, null, null, null, null, null, 'anonymous' as const]
    : await Promise.all([
      statements('balance_sheet', 'annual'),
      statements('cash_flow', 'annual'),
      statements('income_statement', 'quarterly', 'revenue'),
      period === 'quarterly' ? statements('income_statement', 'quarterly', 'revenue_growth_yoy') : Promise.resolve(null),
      statements('cash_flow', 'quarterly', 'free_cash_flow'),
      statements('cash_flow', 'quarterly', 'dividends_paid_amount'),
      period === 'quarterly' ? statements('balance_sheet', 'quarterly') : Promise.resolve(null),
      readerTier(),
    ])
  // The two quarterly cash-flow line items as one read: served only when both were, with free
  // cash flow's plan window (the same cut on the same statement).
  const quarterlyCashflow = quarterlyFcfRead?.available && quarterlyDividendsRead?.available
    ? { ...quarterlyFcfRead, rows: [...quarterlyFcfRead.rows, ...quarterlyDividendsRead.rows] }
    : (quarterlyFcfRead?.available ? quarterlyDividendsRead : quarterlyFcfRead) ?? null
  const capital=capitalHistory(rowsOf(balance),rowsOf(cashflow))
  const today = new Date().toISOString().slice(0, 10)
  const revenue = annualSeries(rowsOf(income), 'revenue')
  const revenueGrowth = annualSeries(rowsOf(income), 'revenueGrowth')
  const quarterlyCapital = capitalHistory(rowsOf(quarterlyBalance), rowsOf(quarterlyCashflow), 'quarterly')
  const quarterlyRevenue = periodSeries(rowsOf(quarterlyIncome), 'revenue', 'quarterly')
  const quarterlyFcf = cashForOwners(rowsOf(quarterlyCashflow), 'quarterly').points
  // Quarters served, none filed, or not known: a failed or unavailable read is not "no quarters",
  // so the page then shows neither the control nor the "Years only" mark.
  const served = quarterlyRevenue.length > 0 || quarterlyFcf.length > 0 || quarterlyCapital.dividends.length > 0
  const failedRead = (read: StatementRead) => !read?.available
  const readFailed = failedRead(quarterlyIncome) || failedRead(quarterlyCashflow)
  const quarters = served ? 'yes' as const : readFailed ? 'unknown' as const : 'none' as const
  // Where the plan cut each read: served by the backend (`historyWindow`), else the date rule.
  const windows = {
    annual: parseHistoryWindow(income?.historyWindow),
    revenue: parseHistoryWindow(quarterlyIncome?.historyWindow),
    fcf: parseHistoryWindow(quarterlyCashflow?.historyWindow),
    dividendsPaid: parseHistoryWindow(dividends?.historyWindow),
  }
  // The annual history is plan-cut when the backend says earlier years exist; without its word,
  // when the first year ends within a year of the tier's window start and the quarterly history
  // was cut too (a quarterly history that was not cut says the company is simply young).
  const firstQuarter = [quarterlyRevenue[0]?.periodEnd, quarterlyFcf[0]?.periodEnd].filter(Boolean).sort()[0]
  const historyLimited = windows.annual
    ? historyCut(tier, 'annual', revenue[0]?.periodEnd, today, windows.annual)
    : historyCut(tier, 'annual', revenue[0]?.periodEnd, today) && (!firstQuarter || historyCut(tier, 'quarterly', firstQuarter, today))
  // Growth reads only the backend's typed fields (ENG-397): growth rows for the values, reasons,
  // inflation and pace word; the revenue rows of the same period type for the served currency
  // change and fiscal-year transition. Without served quarterly growth rows the Growth block says
  // "Years only" in Quarters; when that read failed it says nothing (a failed read is not "none").
  const quarterlyGrowth = growthPeriods(rowsOf(quarterlyGrowthRead), rowsOf(quarterlyIncome), 'quarterly')
  const periods = fund ? undefined : periodViews({
    period,
    quarters,
    ticker,
    currency: revenue.at(-1)?.currency ?? data.currency,
    annual: { revenue, cashDebt: capital.cashDebt, fcf: cashForOwners(rowsOf(cashflow)).points, dividendsPaid: capital.dividends },
    quarterly: { revenue: quarterlyRevenue, cashDebt: quarterlyCapital.cashDebt, fcf: quarterlyFcf, dividendsPaid: quarterlyCapital.dividends },
    growth: growthPeriods(rowsOf(income), rowsOf(income), 'annual'),
    quarterGrowth: quarterlyGrowth,
    quarterGrowthFailed: period === 'quarterly' && !fund && failedRead(quarterlyGrowthRead),
    tier,
    today,
    windows,
    failed: { cashFlow: failedRead(quarterlyCashflow), balance: period === 'quarterly' && failedRead(quarterlyBalance) },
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
      historyLimited={historyLimited}
    />
    </>
  )
}
