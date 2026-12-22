import { Suspense } from 'react'
import TickerResearchLoading from '@/components/stocks/TickerResearchLoading'
import RetryButton from '@/components/ui/RetryButton'
import StatePrompt from '@/components/ui/StatePrompt'
import { getTickerPageSummary } from '@/lib/ticker-data'
import { lifecycleView } from '@/lib/listing-lifecycle'
import { marketLimitNotice } from '@/lib/market-limit'

type StockTickerLayoutProps = { params: Promise<{ ticker: string }>; children: React.ReactNode }

function LifecycleFailed({ ticker }: { ticker: string }) {
  return (
    <StatePrompt
      id="company.failed"
      params={{ ticker }}
      actions={(copy) => (
        <RetryButton feedback={false} variant="primary" size="sm" analyticsId="ticker_lifecycle_retry">{copy.primary}</RetryButton>
      )}
    />
  )
}

async function ResolvedLifecycleContent({ params, children }: StockTickerLayoutProps) {
  const { ticker } = await params
  const symbol = ticker.toUpperCase()
  // No state, no lifecycle: errors and unknown lifecycle values fail closed.
  // A reached market limit is not an error: the page explains it (`company.limit.*`).
  let summary: Awaited<ReturnType<typeof getTickerPageSummary>> | null
  try {
    summary = await getTickerPageSummary(ticker)
  } catch (error) {
    if (marketLimitNotice(error)) return children
    summary = null
  }
  if (!summary) return <LifecycleFailed ticker={symbol} />
  const lifecycle = lifecycleView(summary)
  if (lifecycle.state === 'unavailable') return <LifecycleFailed ticker={symbol} />
  // Suspended and not-tracked listings keep every tab: each shows the history it has, and the
  // Overview page draws the lifecycle view (founder FV-22). Only an unreadable state fails closed.
  return children
}

export default function StockLifecycleContent(props: StockTickerLayoutProps) {
  return <Suspense fallback={<TickerResearchLoading />}><ResolvedLifecycleContent {...props} /></Suspense>
}
