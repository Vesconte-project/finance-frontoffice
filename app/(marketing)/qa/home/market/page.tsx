import type { Metadata } from 'next'
import HomeMarket from '@/components/marketing/home-study/market/HomeMarket'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = {
  title: 'Home study: market',
  robots: { index: false, follow: false },
}

export default function Page() {
  return <HomeMarket />
}
