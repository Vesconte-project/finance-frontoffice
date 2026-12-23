import type { Metadata } from 'next'
import HomeWindows from '@/components/marketing/home-study/windows/HomeWindows'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = {
  title: 'Home study: windows',
  robots: { index: false, follow: false },
}

export default function Page() {
  return <HomeWindows />
}
