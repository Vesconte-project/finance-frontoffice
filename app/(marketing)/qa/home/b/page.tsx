import type { Metadata } from 'next'
import HomeStudyShell from '@/components/marketing/home-study/HomeStudyShell'
import HomeStudyB from '@/components/marketing/home-study/b/HomeStudyB'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = {
  title: 'Home study B',
  robots: { index: false, follow: false },
}

export default function Page() {
  return <HomeStudyShell><HomeStudyB /></HomeStudyShell>
}
