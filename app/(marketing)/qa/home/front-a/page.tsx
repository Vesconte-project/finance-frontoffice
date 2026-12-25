import type { Metadata } from 'next'
import Front from '@/components/marketing/home-study/front/a/Front'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = {
  title: 'Home study: the window in the place',
  robots: { index: false, follow: false },
}

export default function Page() {
  return <Front />
}
