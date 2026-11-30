import { Suspense } from 'react'
import SuspendedStockHistory from '@/components/stocks/SuspendedStockHistory'
import RetryButton from '@/components/ui/RetryButton'
import StatePrompt from '@/components/ui/StatePrompt'
import { getTickerPageSummary } from '@/lib/ticker-data'
import { lifecycleView } from '@/lib/listing-lifecycle'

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
  // No state, no current indicators: errors and unknown lifecycle values fail closed.
  const summary = await getTickerPageSummary(ticker).catch(() => null)
  if (!summary) return <LifecycleFailed ticker={symbol} />
  const lifecycle = lifecycleView(summary)
  if (lifecycle.state === 'unavailable') return <LifecycleFailed ticker={symbol} />
  if (lifecycle.state === 'suspended') return <SuspendedStockHistory ticker={symbol} summary={summary} lifecycle={lifecycle} />
  return children
}

export default function StockLifecycleContent(props: StockTickerLayoutProps) {
  return <Suspense fallback={<p role="status">Loading ticker data…</p>}><ResolvedLifecycleContent {...props} /></Suspense>
}
