import type { Metadata } from 'next'
import TrackEventOnMount from '@/components/analytics/TrackEventOnMount'
import PricingPage from '@/components/marketing/PricingPage'

export const metadata: Metadata = {
  title: 'Pricing',
  description: 'What is free in Vesconte today, and the paid plans in preparation.',
}

export default function Pricing() {
  return (
    <>
      <TrackEventOnMount eventName="view_pricing" />
      <PricingPage />
    </>
  )
}
