import type { Metadata } from 'next'
import HomeWindow from '@/components/marketing/home-study/window/HomeWindow'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = {
  title: 'Home study: one window',
  robots: { index: false, follow: false },
}

export default function Page() {
  return <HomeWindow />
}
