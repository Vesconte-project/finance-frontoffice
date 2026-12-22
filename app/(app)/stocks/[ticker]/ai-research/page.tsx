import StockAiResearch from '@/components/stocks/StockAiResearch'
import ResearchFailed from '@/components/stocks/ResearchFailed'
import { getStockResearchData } from '@/lib/stock-research'

export const metadata = { title: 'AI Research' }

export default async function AiResearchPage({ params }: { params: Promise<{ ticker: string }> }) {
  const { ticker: rawTicker } = await params
  const ticker = rawTicker.toUpperCase()
  const data = await getStockResearchData(ticker).catch(() => null)
  if (!data) return <ResearchFailed ticker={ticker} />
  return <StockAiResearch data={data} />
}
