import type { Metadata } from 'next'
import Front from '@/components/marketing/home-study/front/c/Front'
import { cityFrom, cityOfTheHour, momentOf } from '@/components/marketing/home-study/next/cities/hour'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = {
  title: 'Home study: front c',
  robots: { index: false, follow: false },
}

/** `?at=2027-03-09T10:00Z` shows the page of another moment, `?city=paris` another city. */
export default async function Page({ searchParams }: { searchParams: Promise<{ at?: string; city?: string }> }) {
  const { at, city } = await searchParams
  const moment = momentOf(at)
  return <Front at={moment} city={cityFrom(city) ?? cityOfTheHour(moment)} />
}
