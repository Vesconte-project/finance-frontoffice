import type { Metadata } from 'next'
import Link from 'next/link'
import StatePrompt from '@/components/ui/StatePrompt'
import WeeklyRankingWayOut from '@/components/picks/WeeklyRankingWayOut'
import { buttonClass } from '@/components/ui/Button'

export const metadata: Metadata = {
  title: 'Markets',
  description: 'Market direction isn’t published yet. The event calendar is open.',
}

export const dynamic = 'force-dynamic'

export default function MarketsPage() {
  return (
    <StatePrompt
      id="markets.unpublished"
      actions={(copy) => (
        <>
          <WeeklyRankingWayOut copy={copy} analyticsId="markets_way_out" />
          <Link href="/calendar" data-analytics-id="markets_calendar" className={buttonClass({ variant: 'ghost' })}>
            {copy.secondary}
          </Link>
        </>
      )}
    />
  )
}
