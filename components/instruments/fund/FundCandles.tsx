'use client'

import PriceChart from '@/components/charts/price/PriceChart'
import { usePriceHistory } from '@/components/charts/price/usePriceHistory'
import { usePriceInput } from '@/components/instruments/fund/FundBars'
import type { FundBars } from '@/lib/instruments/fund-parts'

/** The price of a fund as candles, or its expanded chart, in the place of its line. Usage: through `FundGrowth`, once the bars are here. */
export default function FundCandles({ code, bars, currency, displayCurrency, opens, onLine }: { code: string; bars: FundBars; currency: string | null; displayCurrency: string | null; opens: 'candles' | 'expanded'; onLine: () => void }) {
  const history = usePriceHistory(usePriceInput(code, bars, currency, displayCurrency))
  return <PriceChart ticker={code} history={history} opens={opens} onLine={onLine} onClose={opens === 'expanded' ? onLine : undefined} />
}
