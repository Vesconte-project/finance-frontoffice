import type { Metadata } from 'next'
import HomeDoor from '@/components/marketing/home-study/door/HomeDoor'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = {
  title: 'Home study: the door',
  robots: { index: false, follow: false },
}

export default function Page() {
  return <HomeDoor />
}
