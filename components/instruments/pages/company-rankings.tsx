import StockRankingsResearch from '@/components/stocks/StockRankingsResearch'
import { getTickerReadingsPayload } from '@/lib/canonical-research'
import { parseTickerReadings } from '@/lib/ticker-readings'
import type { TickerTabProps } from '@/lib/instruments/page'

/**
 * A company's standing in each ranking. Free to every reader, so nothing here
 * depends on the session.
 */
export default async function CompanyRankings({ ticker }: TickerTabProps) {
  const payload = await getTickerReadingsPayload(ticker).catch(() => null)
  return <StockRankingsResearch ticker={ticker} readings={parseTickerReadings(payload)} />
}
