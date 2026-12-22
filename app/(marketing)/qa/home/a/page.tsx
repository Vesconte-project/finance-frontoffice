import type { Metadata } from 'next'
import HomeStudyShell from '@/components/marketing/home-study/HomeStudyShell'
import HomeStudyA from '@/components/marketing/home-study/a/HomeStudyA'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = {
  title: 'Home study A',
  robots: { index: false, follow: false },
}

export default function Page() {
  return <HomeStudyShell><HomeStudyA /></HomeStudyShell>
}
