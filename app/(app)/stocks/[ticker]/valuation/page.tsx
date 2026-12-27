import CurrencyNotice, { keptAsReported } from '@/components/stocks/CurrencyNotice'
import StockValuationResearch from '@/components/stocks/StockValuationResearch'
import ResearchFailed from '@/components/stocks/ResearchFailed'
import { getTickerMarketMetrics } from '@/lib/canonical-research'
import { getStockResearchData } from '@/lib/stock-research'
import { resolveDisplayCurrency } from '@/lib/display-currency-server'
import { calendarDay, figuresDay, lifecycleView } from '@/lib/listing-lifecycle'
import { VALUATION_MULTIPLES, multipleReading, type MultipleKey, type MultipleReading } from '@/lib/valuation-reading'

export const metadata = { title: 'Valuation' }

export default async function ValuationPage({ params, searchParams }: { params: Promise<{ ticker: string }>; searchParams: Promise<{ currency?: string | string[] }> }) {
  const { ticker: rawTicker } = await params
  const ticker = rawTicker.toUpperCase()
  // `?currency=`: amounts in that currency, converted by the backend at each value's date (founder, 2026-11-05).
  const displayCurrency = await resolveDisplayCurrency((await searchParams).currency).catch(() => null)
  // The four multiples of the Spec's "All four", every observation the read
  // model holds for each (up to its 1000-row cap), one value per day.
  const [data, ...payloads] = await Promise.all([
    getStockResearchData(ticker, displayCurrency).catch(() => null),
    ...VALUATION_MULTIPLES.map((multiple) => getTickerMarketMetrics(ticker, {
      metric: multiple.metric,
      latestOnly: false,
      limit: 1000,
    }).catch(() => null)),
  ])
  if (!data) return <ResearchFailed ticker={ticker} />
  const on = figuresDay(lifecycleView(data.summary), calendarDay(data.summary.coverage?.lastPriceDate), new Date().toISOString().slice(0, 10))
  const multiples = Object.fromEntries(
    VALUATION_MULTIPLES.map((multiple, index) => {
      const payload = payloads[index]
      return [multiple.key, multipleReading(payload?.available ? payload.rows : [], on)]
    }),
  ) as Record<MultipleKey, MultipleReading>
  return (
    <>
      <CurrencyNotice display={displayCurrency} listing={data.listingCurrency} summaryConverted={data.displayCurrency !== null} kept={keptAsReported([])} />
      <StockValuationResearch data={data} multiples={multiples} />
    </>
  )
}
