import type { Metadata } from 'next'
import HomeOpen from '@/components/marketing/home-study/open/HomeOpen'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = {
  title: 'Home study: open',
  robots: { index: false, follow: false },
}

export default function Page() {
  return <HomeOpen />
}
