import type { Metadata } from 'next'
import Link from 'next/link'
import StatePrompt from '@/components/ui/StatePrompt'
import { buttonClass } from '@/components/ui/Button'

export const metadata: Metadata = {
  title: 'Markets',
  description: 'Market direction isn’t published yet. Company rankings and the event calendar are open now.',
}

export default function MarketsPage() {
  return (
    <StatePrompt
      id="markets.unpublished"
      actions={(copy) => (
        <>
          <Link href="/picks/long-term" data-analytics-id="markets_rankings" className={buttonClass({ variant: 'primary' })}>
            {copy.primary}
          </Link>
          <Link href="/calendar" data-analytics-id="markets_calendar" className={buttonClass({ variant: 'ghost' })}>
            {copy.secondary}
          </Link>
        </>
      )}
    />
  )
}
