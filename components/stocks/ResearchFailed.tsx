import TrackEventOnMount from '@/components/analytics/TrackEventOnMount'
import RetryButton from '@/components/ui/RetryButton'
import StatePrompt from '@/components/ui/StatePrompt'

/** A research tab whose data failed: the catalog's inline `research.failed`, in place of the tab. */
export default function ResearchFailed({ ticker }: { ticker: string }) {
  const symbol = ticker.toUpperCase()
  return (
    <div>
      <TrackEventOnMount eventName="unavailable_shown" payload={{ surface: 'ticker_research', ticker: symbol }} />
      <StatePrompt
        id="research.failed"
        params={{ ticker: symbol }}
        actions={(copy) => (
          <RetryButton feedback={false} variant="primary" size="sm" analyticsId="research_unavailable_retry">
            {copy.primary}
          </RetryButton>
        )}
      />
    </div>
  )
}
