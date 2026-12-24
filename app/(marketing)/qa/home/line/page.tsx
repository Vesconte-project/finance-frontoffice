import type { Metadata } from 'next'
import HomeLine from '@/components/marketing/home-study/line/HomeLine'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = {
  title: 'Home study: one line',
  robots: { index: false, follow: false },
}

export default function Page() {
  return <HomeLine />
}
