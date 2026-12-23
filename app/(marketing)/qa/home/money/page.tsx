import type { Metadata } from 'next'
import { headers } from 'next/headers'
import HomeMoney from '@/components/marketing/home-study/money/HomeMoney'
import { readChoice } from '@/components/marketing/home-study/money/money-data'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = {
  title: 'Home study: your money',
  robots: { index: false, follow: false },
}

/** `?currency=GBP&year=2022` opens the page on that choice; without one, the visitor's own region decides the currency. */
export default async function Page({ searchParams }: { searchParams: Promise<{ currency?: string; year?: string }> }) {
  const [{ currency, year }, request] = await Promise.all([searchParams, headers()])
  return <HomeMoney initial={readChoice(currency, year, request.get('accept-language'))} />
}
