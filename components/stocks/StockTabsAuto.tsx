'use client'

import { Suspense, useEffect } from 'react'
import { usePathname } from 'next/navigation'
import { readJumpState, setJumpState } from '@/components/arrival/jump-trail'
import StockTickerChrome, { StockTickerChromeFallback } from '@/components/stocks/StockTickerChrome'
import type { StockTickerChromeData } from '@/lib/stock-ticker-chrome'

function isOverviewPath(pathname: string): boolean {
  return /^\/stocks\/[^/]+\/?$/.test(pathname)
}

export default function StockTabsAuto({
  chromeData,
  assistant,
}: {
  chromeData: Promise<StockTickerChromeData>
  /** Whether every reader has the assistant, which takes the AI Research tab's place. */
  assistant: boolean
}) {
  const pathname = usePathname()
  const ticker = decodeURIComponent(pathname.split('/').filter(Boolean)[1] ?? '').toUpperCase()
  const isOverview = isOverviewPath(pathname)

  // The company on the page, for what sits outside its layout; its kind follows with its data.
  useEffect(() => {
    if (readJumpState().company?.ticker !== ticker) setJumpState({ company: { ticker, kind: null, name: ticker } })
    return () => setJumpState({ company: null })
  }, [ticker])

  return (
    <Suspense fallback={<StockTickerChromeFallback ticker={ticker} isOverview={isOverview} assistant={assistant} />}>
      <StockTickerChrome data={chromeData} isOverview={isOverview} assistant={assistant} />
    </Suspense>
  )
}
