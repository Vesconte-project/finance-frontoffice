'use client'

import { useEffect } from 'react'
import Link from 'next/link'
import RetryButton from '@/components/ui/RetryButton'
import StatePrompt from '@/components/ui/StatePrompt'
import { buttonClass } from '@/components/ui/Button'
import { trackState } from '@/lib/analytics'

/**
 * What every route error boundary shows: the catalog's `route.failed` page,
 * with a retry of the failed segment and a way home.
 */
export default function RouteFailed({
  error,
  unstable_retry,
  headingLevel,
}: {
  error: Error & { digest?: string }
  unstable_retry: () => void
  /** For one under the heading of the page it is in. */
  headingLevel?: 'h2'
}) {
  useEffect(() => {
    console.error(error)
    trackState('error_shown', {
      surface: 'route_error',
      message: error.message,
      digest: error.digest ?? null,
    })
  }, [error])

  return (
    <StatePrompt
      id="route.failed"
      reference={error.digest}
      headingLevel={headingLevel}
      actions={(copy) => (
        <>
          <RetryButton
            feedback={false}
            variant="primary"
            analyticsId="route_error_retry"
            // React keeps that a file of code did not come for as long as the page is open: only a new page asks for it again.
            onRetry={error.name === 'ChunkLoadError' ? () => window.location.reload() : unstable_retry}
            retryKey={`error:${error.digest ?? error.message}`}
          >
            {copy.primary}
          </RetryButton>
          <Link href="/" data-analytics-id="route_error_home" className={buttonClass({ variant: 'ghost' })}>
            {copy.secondary}
          </Link>
        </>
      )}
    />
  )
}
