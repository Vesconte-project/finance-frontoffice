import type { Metadata } from 'next'
import { placeFrom } from '@/components/marketing/home-study/next/atlas/week'
import { momentOf } from '@/components/marketing/home-study/next/cities/hour'
import Atlas from '@/components/marketing/home-study/next/pages/Atlas'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = {
  title: 'Home study: the atlas',
  robots: { index: false, follow: false },
}

/** `?at=2027-03-09T10:00Z` shows the page of another moment, `?place=bagdad-mine` opens another sheet. */
export default async function Page({ searchParams }: { searchParams: Promise<{ at?: string; place?: string }> }) {
  const { at, place } = await searchParams
  return <Atlas at={momentOf(at)} place={placeFrom(place)} />
}
