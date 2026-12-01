import type { Metadata } from 'next'
import StatePrompt from '@/components/ui/StatePrompt'
import WeeklyRankingWayOut from '@/components/picks/WeeklyRankingWayOut'

/**
 * Signals are not published (`SIGNALS_PUBLISHED` in lib/signals-publication.ts); the
 * route stays out of the index (see tests/faq-content.test.ts).
 */

export const metadata: Metadata = {
  title: 'Signals',
  description: 'Signals aren’t published yet.',
  robots: { index: false, follow: true },
}

export const dynamic = 'force-dynamic'

export default function SignalsPage() {
  return (
    <StatePrompt
      id="signals.unpublished"
      actions={(copy) => <WeeklyRankingWayOut copy={copy} analyticsId="signals_way_out" />}
    />
  )
}
