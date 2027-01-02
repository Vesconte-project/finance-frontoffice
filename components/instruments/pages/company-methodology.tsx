import StockMethodologyResearch from '@/components/stocks/StockMethodologyResearch'
import ResearchFailed from '@/components/stocks/ResearchFailed'
import { getStockResearchData } from '@/lib/stock-research'
import type { TickerTabProps } from '@/lib/instruments/page'

export default async function CompanyMethodology({ ticker }: TickerTabProps) {
  const data = await getStockResearchData(ticker).catch(() => null)
  if (!data) return <ResearchFailed ticker={ticker} />
  return <StockMethodologyResearch data={data} />
}
