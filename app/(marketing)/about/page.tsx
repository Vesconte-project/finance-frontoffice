import type { Metadata } from 'next'
import TrackEventOnMount from '@/components/analytics/TrackEventOnMount'
import AboutPage from '@/components/marketing/AboutPage'

export const metadata: Metadata = {
  title: 'About',
  description: 'What Vesconte is for and the principles behind it.',
}

export default function About() {
  return (
    <>
      <TrackEventOnMount eventName="view_about" />
      <AboutPage />
    </>
  )
}
