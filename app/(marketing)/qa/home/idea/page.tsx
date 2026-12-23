import type { Metadata } from 'next'
import HomeIdea from '@/components/marketing/home-study/idea/HomeIdea'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = {
  title: 'Home study: the idea',
  robots: { index: false, follow: false },
}

export default function Page() {
  return <HomeIdea />
}
