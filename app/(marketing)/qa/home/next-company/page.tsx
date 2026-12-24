import type { Metadata } from 'next'
import { momentOf } from '@/components/marketing/home-study/next/cities/hour'
import Company from '@/components/marketing/home-study/next/pages/Company'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = {
  title: 'Home study: two companies',
  robots: { index: false, follow: false },
}

/** `?at=2027-03-09T10:00Z` shows the page of another moment. */
export default async function Page({ searchParams }: { searchParams: Promise<{ at?: string }> }) {
  const { at } = await searchParams
  return <Company at={momentOf(at)} />
}
