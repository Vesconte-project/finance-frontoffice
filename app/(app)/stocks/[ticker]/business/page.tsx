import StockBusinessResearch from '@/components/stocks/StockBusinessResearch'
import ResearchFailed from '@/components/stocks/ResearchFailed'
import { companyDependencies } from '@/lib/instruments/dependence-source'
import { inHand } from '@/lib/instruments/events-source'
import { getStockResearchData } from '@/lib/stock-research'
import { resolveDisplayCurrency } from '@/lib/display-currency-server'

export const metadata = { title: 'Business' }

export default async function BusinessPage({ params, searchParams }: { params: Promise<{ ticker: string }>; searchParams: Promise<{ currency?: string | string[] }> }) {
  const { ticker: rawTicker } = await params
  const ticker = rawTicker.toUpperCase()
  // Asked at once with the rest. A fund's is not drawn.
  const depends = companyDependencies(ticker)
  // `?currency=`: amounts in that currency, converted by the backend at each value's date (founder, 2026-11-05).
  const displayCurrency = await resolveDisplayCurrency((await searchParams).currency).catch(() => null)
  const data = await getStockResearchData(ticker, displayCurrency).catch(() => null)
  if (!data) return <ResearchFailed ticker={ticker} />
  if (data.kind === 'fund') return <StockBusinessResearch data={data} />
  return <StockBusinessResearch data={data} dependsOn={{ answer: depends, here: await inHand(depends) }} />
}
