import type { Metadata } from 'next'
import Sources from '@/components/marketing/home/sources/Sources'

export const metadata: Metadata = {
  title: 'Sources',
  alternates: { canonical: '/sources' },
}

export default function Page() {
  return <Sources />
}
