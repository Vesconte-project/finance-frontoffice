'use client'

import RouteFailed from '@/components/ui/RouteFailed'

export default function MarketingError({
  error,
  unstable_retry,
}: {
  error: Error & { digest?: string }
  unstable_retry: () => void
}) {
  return <RouteFailed error={error} unstable_retry={unstable_retry} />
}
