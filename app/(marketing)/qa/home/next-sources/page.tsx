import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import Sources from '@/components/marketing/home-study/next/sources/Sources'
import { homeStudyShown } from '@/components/marketing/home-study/shown'

export const metadata: Metadata = {
  title: 'Home study: sources',
  robots: { index: false, follow: false },
}

export default function Page() {
  if (!homeStudyShown()) notFound()
  return <Sources />
}
