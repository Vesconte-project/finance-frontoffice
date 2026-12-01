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
}: {
  error: Error & { digest?: string }
  unstable_retry: () => void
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
      actions={(copy) => (
        <>
          <RetryButton
            feedback={false}
            variant="primary"
            analyticsId="route_error_retry"
            onRetry={unstable_retry}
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
