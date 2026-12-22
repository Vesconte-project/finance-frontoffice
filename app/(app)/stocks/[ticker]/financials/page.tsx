import CurrencyNotice, { keptAsReported } from '@/components/stocks/CurrencyNotice'
import StockFinancialsResearch from '@/components/stocks/StockFinancialsResearch'
import ResearchFailed from '@/components/stocks/ResearchFailed'
import { getTickerFinancialStatements } from '@/lib/canonical-research'
import { parseHistoryWindow, withinHistoryWindow } from '@/lib/statement-period'
import { annualSeries, incomeSeries, reportedYears } from '@/lib/statement-reading'
import { getStockResearchIdentity } from '@/lib/stock-research'
import { resolveDisplayCurrency } from '@/lib/display-currency-server'

export const metadata = { title: 'Financials' }

export default async function FinancialsPage({ params, searchParams }: { params: Promise<{ ticker: string }>; searchParams: Promise<{ currency?: string | string[] }> }) {
  const { ticker: rawTicker } = await params
  const ticker = rawTicker.toUpperCase()
  // `?currency=`: amounts in that currency, converted by the backend at each value's date (founder, 2026-11-05).
  const displayCurrency = await resolveDisplayCurrency((await searchParams).currency).catch(() => null)
  // The flow of a year's sales, from reported annual results only (Spec
  // "Página de ticker — leitura em camadas V1"). The statement tables and their
  // history by plan were removed by the founder on 2026-10-04; an old
  // `?period=` or `?statement=` link simply lands here.
  // The cash flow statement only supplies the interest paid in cash, shown beside
  // the interest expense (spec "Definições próprias das rubricas V1", 3.4).
  const [data, income, cashflow] = await Promise.all([
    getStockResearchIdentity(ticker, displayCurrency).catch(() => null),
    getTickerFinancialStatements(ticker, { statementType: 'income_statement', periodType: 'annual', limit: 500, displayCurrency }).catch(() => null),
    getTickerFinancialStatements(ticker, { statementType: 'cash_flow', periodType: 'annual', limit: 500, displayCurrency }).catch(() => null),
  ])
  if (!data) return <ResearchFailed ticker={ticker} />
  // Only the years each read received under the reader's plan reach the client, cut again at the
  // read's own `historyWindow` (ENG-404). The page counts the years it holds; it draws no lock and
  // says nothing of years it did not receive. A truncated page is followed by the next one in
  // `collectHistoryPages` until the read is whole, or the read fails; nothing is filled in.
  const allowed = (read: typeof income) => (read?.available ? withinHistoryWindow(read.rows, parseHistoryWindow(read.historyWindow)) : [])
  const series = {
    ...incomeSeries(allowed(income)),
    interestPaid: annualSeries(allowed(cashflow), 'interestPaid'),
  }
  return (
    <>
      <CurrencyNotice display={displayCurrency} listing={data.listingCurrency} summaryConverted={data.displayCurrency !== null} kept={keptAsReported([{ label: 'the flow of sales', read: income }])} />
      <StockFinancialsResearch data={data} series={series} years={reportedYears(series)} />
    </>
  )
}
