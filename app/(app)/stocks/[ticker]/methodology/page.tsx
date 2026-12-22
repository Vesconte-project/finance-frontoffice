import StockMethodologyResearch from '@/components/stocks/StockMethodologyResearch'
import ResearchFailed from '@/components/stocks/ResearchFailed'
import { getStockResearchData } from '@/lib/stock-research'

export const metadata = { title: 'Methodology' }

export default async function StockMethodologyPage({ params }: { params: Promise<{ ticker: string }> }) {
  const { ticker: rawTicker } = await params
  const ticker = rawTicker.toUpperCase()
  const data = await getStockResearchData(ticker).catch(() => null)
  if (!data) return <ResearchFailed ticker={ticker} />
  return <StockMethodologyResearch data={data} />
}
