import type { Metadata } from 'next'
import TrackEventOnMount from '@/components/analytics/TrackEventOnMount'
import Home from '@/components/marketing/home/Home'
import { cityFrom, cityOfTheHour, momentOf } from '@/components/marketing/home/city/hour'
import { assistantReleased } from '@/lib/assistant/released'
import { HOME_SHARE_TITLE } from '@/lib/page-title'

export const metadata: Metadata = {
  alternates: { canonical: '/' },
  openGraph: { url: '/', title: HOME_SHARE_TITLE },
}

// The city follows the hour, and the header the live session: the page is made for each request and never cached.
export const dynamic = 'force-dynamic'

/** `?at=2027-03-09T10:00Z` shows the page of another moment, `?city=paris` another city. */
export default async function Page({ searchParams }: { searchParams: Promise<{ at?: string; city?: string }> }) {
  const [{ at, city }, assistant] = await Promise.all([searchParams, assistantReleased()])
  const moment = momentOf(at)
  return (
    <>
      <TrackEventOnMount eventName="view_homepage" />
      <Home at={moment} city={cityFrom(city) ?? cityOfTheHour(moment)} assistant={assistant} />
    </>
  )
}
