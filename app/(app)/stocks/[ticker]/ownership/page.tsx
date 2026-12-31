import CurrencyNotice, { keptAsReported } from '@/components/stocks/CurrencyNotice'
import StockOwnershipResearch from '@/components/stocks/StockOwnershipResearch'
import ResearchFailed from '@/components/stocks/ResearchFailed'
import { getTickerFinancialStatements } from '@/lib/canonical-research'
import { capitalHistory, shareCounts } from '@/lib/capital-statements'
import { pricePeriods } from '@/lib/capital-reading'
import { BACKEND_HISTORY_PERIOD_DAYS_MAX, getClosesIn } from '@/lib/finance'
import { getInsiderTrades } from '@/lib/insider-trades-source'
import { currentResearchSnapshot } from '@/lib/research-evidence'
import { summaryDate } from '@/lib/statement-reading'
import { getStockResearchData } from '@/lib/stock-research'
import { resolveDisplayCurrency } from '@/lib/display-currency-server'

export const metadata = { title: 'Ownership' }


export default async function OwnershipPage({ params, searchParams }: { params: Promise<{ ticker: string }>; searchParams: Promise<{ currency?: string | string[] }> }) {
  const { ticker: rawTicker } = await params
  const ticker = rawTicker.toUpperCase()
  // `?currency=`: amounts in that currency, converted by the backend at each value's date (founder, 2026-11-05).
  const displayCurrency = await resolveDisplayCurrency((await searchParams).currency).catch(() => null)
  const data = await getStockResearchData(ticker, displayCurrency).catch(() => null)
  if (!data) return <ResearchFailed ticker={ticker} />
  // Prices follow the page: in the display currency only when the page's amounts are.
  const { points: prices, currency: pricesConverted } = await getClosesIn(ticker, BACKEND_HISTORY_PERIOD_DAYS_MAX, data.displayCurrency).catch(() => ({ points: [], currency: null }))
  const [balance,cashflow,insiderTrades] = data.kind === 'fund' ? [null,null,undefined] : await Promise.all([
    getTickerFinancialStatements(ticker, { statementType: 'balance_sheet', periodType: 'annual', limit: 500, displayCurrency }).catch(() => null),
    getTickerFinancialStatements(ticker, { statementType: 'cash_flow', periodType: 'annual', limit: 500, displayCurrency }).catch(() => null),
    getInsiderTrades(ticker),
  ])
  const annual=capitalHistory(balance?.available ? balance.rows : [],cashflow?.available ? cashflow.rows : [])
  const snapshot = currentResearchSnapshot(data)
  const priceSince = '0001-01-01'
  return (
    <>
      <CurrencyNotice display={displayCurrency} listing={data.listingCurrency} summaryConverted={data.displayCurrency !== null} kept={keptAsReported([{ label: 'cash, debt and shares', read: balance }])} />
    <StockOwnershipResearch
      data={data}
      annual={annual}
      sharesToday={snapshot.sharesOutstanding}
      sharesTodayAsOf={snapshot.sharesOutstanding === null ? null : summaryDate(data.summary.latestFundamentals, /shares.*outstanding/i)}
      priceCurrency={pricesConverted ?? data.listingCurrency}
      priceByYear={pricePeriods(prices, 'year', priceSince)}
      priceByQuarter={pricePeriods(prices, 'quarter', priceSince)}
      shareCounts={shareCounts(balance?.available ? balance.rows : [], cashflow?.available ? cashflow.rows : [])}
      insiderTrades={insiderTrades}
    />
    </>
  )
}
