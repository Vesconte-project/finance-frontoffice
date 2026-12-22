import type { Metadata } from 'next'
import HomeStudyShell from '@/components/marketing/home-study/HomeStudyShell'
import HomeStudyC from '@/components/marketing/home-study/c/HomeStudyC'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = {
  title: 'Home study C',
  robots: { index: false, follow: false },
}

export default function Page() {
  return <HomeStudyShell><HomeStudyC /></HomeStudyShell>
}
