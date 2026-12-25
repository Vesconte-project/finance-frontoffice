import type { Metadata } from 'next'
import TodaySorted from '@/components/marketing/home-study/front/c/today-sorted/TodaySorted'
import Page from '@/components/marketing/home-study/next/pages/Page'

export const metadata: Metadata = {
  title: 'Home study: front c, every day, sorted',
  robots: { index: false, follow: false },
}

const QUIET = { height: '60vh', borderTop: '1px solid var(--line-strong)', background: 'var(--bg)' }

/** One section of the page, between two quiet bands. */
export default function Preview() {
  return (
    <Page>
      <div style={QUIET} />
      <TodaySorted id="front-c-day" />
      <div style={QUIET} />
    </Page>
  )
}
