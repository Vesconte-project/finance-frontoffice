import type { Metadata } from 'next'
import HomeCoast from '@/components/marketing/home-study/coast/HomeCoast'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = {
  title: 'Home study: coast',
  robots: { index: false, follow: false },
}

export default function Page() {
  return <HomeCoast />
}
