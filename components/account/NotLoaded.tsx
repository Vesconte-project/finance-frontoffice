'use client'

import Link from 'next/link'
import { buttonClass } from '@/components/ui/Button'
import RetryButton from '@/components/ui/RetryButton'
import StatePrompt from '@/components/ui/StatePrompt'

/** Clerk did not load or answered without the account, or a closed account could not be read. Only a new load asks again. */
export default function NotLoaded() {
  return (
    <StatePrompt
      id="route.failed"
      actions={(copy) => (
        <>
          <RetryButton feedback={false} variant="primary" analyticsId="account_retry" retryKey="account" onRetry={() => window.location.reload()}>
            {copy.primary}
          </RetryButton>
          <Link href="/" className={buttonClass({ variant: 'ghost' })}>{copy.secondary}</Link>
        </>
      )}
    />
  )
}
