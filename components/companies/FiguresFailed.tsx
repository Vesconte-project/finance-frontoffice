import RetryButton from '@/components/ui/RetryButton'
import StatePrompt from '@/components/ui/StatePrompt'
import { useWait } from './useWait'

/** The figures did not come. Until the time the answer gave, asking again is off. */
export default function FiguresFailed({ state, againAt, onRetry }: { state: 'companies.failed' | 'watchlist.figures-failed'; againAt: number | null; onRetry: () => void }) {
  const wait = useWait(againAt)
  return (
    <StatePrompt
      id={wait ? `${state}.wait` : state}
      params={wait ? { wait } : undefined}
      headingLevel="h2"
      actions={(copy) => <RetryButton onRetry={onRetry} feedback={false} disabled={wait !== null}>{copy.primary}</RetryButton>}
    />
  )
}
