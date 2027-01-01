import { Suspense } from 'react'
import { InstrumentLoading } from '@/components/instruments/InstrumentTabs'
import RetryButton from '@/components/ui/RetryButton'
import StatePrompt from '@/components/ui/StatePrompt'
import { getTickerPageSummary } from '@/lib/ticker-data'
import { lifecycleView } from '@/lib/listing-lifecycle'
import { marketLimitNotice } from '@/lib/market-limit'

type Props = { ticker: string; children: React.ReactNode }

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

async function ResolvedLifecycleContent({ ticker, children }: Props) {
  // No state, no lifecycle: errors and unknown lifecycle values fail closed.
  // A reached market limit is not an error: the page explains it (`company.limit.*`).
  let summary: Awaited<ReturnType<typeof getTickerPageSummary>> | null
  try {
    summary = await getTickerPageSummary(ticker)
  } catch (error) {
    if (marketLimitNotice(error)) return children
    summary = null
  }
  if (!summary) return <LifecycleFailed ticker={ticker} />
  const lifecycle = lifecycleView(summary)
  if (lifecycle.state === 'unavailable') return <LifecycleFailed ticker={ticker} />
  // Suspended and not-tracked listings keep every tab: each shows the history it has, and the
  // Overview page draws the lifecycle view (founder FV-22). Only an unreadable state fails closed.
  return children
}

export default function StockLifecycleContent(props: Props) {
  return <Suspense fallback={<InstrumentLoading />}><ResolvedLifecycleContent {...props} /></Suspense>
}
