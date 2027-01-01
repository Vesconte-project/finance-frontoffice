'use client'

import { usePriceHistory } from '@/components/charts/price/usePriceHistory'
import ListingTechnicals, { useTechnicals } from '@/components/stocks/ListingTechnicals'
import { usePriceInput } from '@/components/instruments/fund/FundBars'
import type { FundBars } from '@/lib/instruments/fund-parts'

/** The technicals of a fund, from its reported prices. Usage: through `Technicals`, once the bars are here. */
export default function FundTechnicals({ code, bars, currency }: { code: string; bars: FundBars; currency: string | null }) {
  return <ListingTechnicals ticker={code} technicals={useTechnicals(usePriceHistory(usePriceInput(code, bars, currency, null)))} />
}
