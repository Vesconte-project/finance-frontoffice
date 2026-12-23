import type { Metadata } from 'next'
import HomeAbove from '@/components/marketing/home-study/above/HomeAbove'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = {
  title: 'Home study: above',
  robots: { index: false, follow: false },
}

export default function Page() {
  return <HomeAbove />
}
