import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import Sources from '@/components/marketing/home-study/next/sources/Sources'
import { stateGalleryEnabled } from '@/lib/qa/state-gallery'

export const metadata: Metadata = {
  title: 'Home study: sources',
  robots: { index: false, follow: false },
}

export default function Page() {
  if (!stateGalleryEnabled()) notFound()
  return <Sources />
}
