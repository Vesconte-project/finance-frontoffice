import type { Metadata } from 'next'
import HomeOne from '@/components/marketing/home-study/one/HomeOne'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = {
  title: 'Home study: one page, short',
  robots: { index: false, follow: false },
}

export default function Page() {
  return <HomeOne order="P2" />
}
