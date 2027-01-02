'use client'

import { createContext, useContext, useMemo, useState, type ReactNode } from 'react'
import { useKeyedReads, dataOf, type Held } from '@/hooks/useKeyedReads'
import { useDisplayCurrencyParam } from '@/hooks/useDisplayCurrency'
import { currencyUnit } from '@/lib/currency'
import type { FundBars } from '@/lib/instruments/fund-parts'

type Bars = { held: Held<FundBars> | undefined; ask: () => void; again: () => void }
const Read = createContext<Bars>({ held: undefined, ask: () => undefined, again: () => undefined })

/**
 * The prices of a fund bar by bar, for its candles, its expanded chart and its technicals. The page opens without them: the first of
 * the three that the reader comes to asks for them, once for all. Usage: around the blocks that call `useFundBars`.
 */
export default function FundBarsRead({ code, children }: { code: string; children: ReactNode }) {
  const [asked, setAsked] = useState(false), currency = useDisplayCurrencyParam()
  const address = `/api/funds/${encodeURIComponent(code)}/bars${currency ? `?currency=${encodeURIComponent(currency)}` : ''}`
  const { held, again } = useKeyedReads<FundBars>({}, address, asked ? address : null), here = held[address]
  const bars = useMemo(() => ({ held: here, ask: () => setAsked(true), again: () => again(address) }), [here, again, address])
  return <Read.Provider value={bars}>{children}</Read.Provider>
}

export const useFundBars = () => useContext(Read)

/** What `usePriceHistory` takes, from an answer that is here whole. `asked`: the currency of the address, or null for the prices as they are. */
export function usePriceInput(ticker: string, bars: FundBars, asked: string | null) {
  const displayCurrency = asked && asked !== currencyUnit(bars.label)?.currency ? asked : null
  const promises = useMemo(() => ({ fullOhlc: Promise.resolve(bars.full), displayOhlc: displayCurrency ? Promise.resolve(bars.converted) : null }), [bars, displayCurrency])
  return {
    ticker, currency: bars.label, displayCurrency, ...promises, closes: false, dailyOhlcData: bars.daily.rows, dailyResolution: bars.daily.resolution ?? null,
    firstState: bars.daily.status === 'loaded' ? 'loaded' as const : bars.daily.status === 'empty' ? 'empty' as const : 'error' as const,
  }
}
export { dataOf }
