import { useEffect, useState } from 'react'
import RetryButton from '@/components/ui/RetryButton'
import StatePrompt from '@/components/ui/StatePrompt'
import { marketLimitWait } from '@/lib/market-limit'

/** The figures did not come. Until the time the answer gave, asking again is off. */
export default function FiguresFailed({ state, waitMs, onRetry }: { state: 'companies.failed' | 'watchlist.figures-failed'; waitMs: number | null; onRetry: () => void }) {
  const [waits, setWaits] = useState(waitMs !== null && waitMs > 0)
  useEffect(() => {
    if (!waits || waitMs === null) return
    const over = window.setTimeout(() => setWaits(false), waitMs)
    return () => window.clearTimeout(over)
  }, [waitMs, waits])
  const wait = waits && waitMs !== null ? marketLimitWait({ minutes: Math.max(1, Math.ceil(waitMs / 60_000)) }) : null
  return (
    <StatePrompt
      id={wait ? `${state}.wait` : state}
      params={wait ? { wait } : undefined}
      headingLevel="h2"
      actions={(copy) => <RetryButton onRetry={onRetry} feedback={false} disabled={wait !== null}>{copy.primary}</RetryButton>}
    />
  )
}
