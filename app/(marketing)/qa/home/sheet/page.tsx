import type { Metadata } from 'next'
import HomeSheet from '@/components/marketing/home-study/sheet/HomeSheet'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = {
  title: 'Home study: sheet',
  robots: { index: false, follow: false },
}

export default function Page() {
  return <HomeSheet />
}
