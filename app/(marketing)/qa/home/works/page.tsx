import type { Metadata } from 'next'
import HomeWorks from '@/components/marketing/home-study/works/HomeWorks'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = {
  title: 'Home study: works',
  robots: { index: false, follow: false },
}

export default function Page() {
  return <HomeWorks />
}
