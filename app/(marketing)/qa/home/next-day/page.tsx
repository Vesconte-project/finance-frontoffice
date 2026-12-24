import type { Metadata } from 'next'
import { momentOf } from '@/components/marketing/home-study/next/cities/hour'
import Day from '@/components/marketing/home-study/next/pages/Day'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = {
  title: 'Home study: the day goes round',
  robots: { index: false, follow: false },
}

/** `?at=2027-03-09T10:00Z` shows the page of another moment; `?light=theme` draws every city in the reader's own theme. */
export default async function Page({ searchParams }: { searchParams: Promise<{ at?: string; light?: string }> }) {
  const { at, light } = await searchParams
  return <Day at={momentOf(at)} bySun={light !== 'theme'} />
}
