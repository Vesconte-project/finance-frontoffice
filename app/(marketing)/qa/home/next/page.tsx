import type { Metadata } from 'next'
import { placeFrom, placeOfTheWeek } from '@/components/marketing/home-study/next/atlas/week'
import { cityFrom, cityOfTheHour, momentOf } from '@/components/marketing/home-study/next/cities/hour'
import Week from '@/components/marketing/home-study/next/pages/Week'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = {
  title: 'Home study: next',
  robots: { index: false, follow: false },
}

/** `?at=2027-03-09T10:00Z` shows the page of another moment, `?place=bagdad-mine` another place, `?city=paris` another city. */
export default async function Page({ searchParams }: { searchParams: Promise<{ at?: string; place?: string; city?: string }> }) {
  const { at, place, city } = await searchParams
  const moment = momentOf(at)
  return <Week at={moment} place={placeFrom(place) ?? placeOfTheWeek(moment)} city={cityFrom(city) ?? cityOfTheHour(moment)} />
}
