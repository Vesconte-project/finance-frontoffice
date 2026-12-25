import type { Metadata } from 'next'
import Front from '@/components/marketing/home-study/front/b/Front'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = {
  title: 'Home study: one window',
  robots: { index: false, follow: false },
}

export default function Page() {
  return <Front />
}
