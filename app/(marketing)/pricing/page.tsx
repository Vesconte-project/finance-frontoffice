import type { Metadata } from 'next'
import TrackEventOnMount from '@/components/analytics/TrackEventOnMount'
import PlansPage from '@/components/plans/PlansPage'
import { PAGE_TITLE } from '@/components/plans/words'

export const metadata: Metadata = {
  title: PAGE_TITLE,
  description: 'What Free, Pro and Premium open and what each plan costs. Pro and Premium are not on sale yet.',
}

export default function Plans() {
  return (
    <>
      <TrackEventOnMount eventName="view_pricing" />
      <PlansPage />
    </>
  )
}
