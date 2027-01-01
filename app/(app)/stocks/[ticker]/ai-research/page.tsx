import { redirect } from 'next/navigation'
import StockAiResearch from '@/components/stocks/StockAiResearch'
import ResearchFailed from '@/components/stocks/ResearchFailed'
import { assistantReleased } from '@/lib/assistant/released'
import { getStockResearchData } from '@/lib/stock-research'
import { companyHref } from '@/lib/instruments/href'

export const metadata = { title: 'AI Research' }

type Props = { params: Promise<{ ticker: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }

export default async function AiResearchPage({ params, searchParams }: Props) {
  const { ticker: rawTicker } = await params
  const ticker = rawTicker.toUpperCase()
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
