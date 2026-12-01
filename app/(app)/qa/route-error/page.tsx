import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { stateGalleryEnabled } from '@/lib/qa/state-gallery'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Route error',
  robots: { index: false, follow: false },
}

/**
 * Throws while rendering, so browser QA sees the app's real route error
 * boundary (`app/(app)/error.tsx`, the catalog's `route.failed`) and not a
 * drawing of it. Closed like the state gallery: it needs `STATE_GALLERY=true`
 * and never answers on Vercel Production.
 */
export default function RouteErrorProbe() {
  if (!stateGalleryEnabled()) notFound()
  throw new Error('QA: forced route error')
}
