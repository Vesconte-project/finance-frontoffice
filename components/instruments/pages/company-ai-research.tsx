import { redirect } from 'next/navigation'
import StockAiResearch from '@/components/stocks/StockAiResearch'
import ResearchFailed from '@/components/stocks/ResearchFailed'
import { assistantReleased } from '@/lib/assistant/released'
import { getStockResearchData } from '@/lib/stock-research'
import { companyHref } from '@/lib/instruments/href'
import type { TickerTabProps } from '@/lib/instruments/page'

export default async function CompanyAiResearch({ ticker, searchParams }: TickerTabProps) {
  // The assistant answers here instead: the address opens the overview with it, and keeps the rest of the address.
  if (await assistantReleased()) {
    const query = new URLSearchParams(Object.entries(await searchParams).flatMap(([name, value]) => [value ?? []].flat().map((one) => [name, one])))
    query.set('assistant', 'open')
    redirect(`${companyHref(ticker)}?${query}`)
  }
  const data = await getStockResearchData(ticker).catch(() => null)
  if (!data) return <ResearchFailed ticker={ticker} />
  return <StockAiResearch data={data} />
}
