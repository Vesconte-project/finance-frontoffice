import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import PlansPage from '@/components/plans/PlansPage'
import type { ReaderPlan } from '@/components/plans/words'
import { stateGalleryEnabled } from '@/lib/qa/state-gallery'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: 'Plans sample', robots: { index: false, follow: false } }

const READERS: readonly ReaderPlan[] = ['visitor', 'free', 'pro', 'premium', 'internal', 'unknown']

/** The plans page for each reader: `?plan=visitor` (default), free, pro, premium, internal or unknown. */
export default async function PlansSample({ searchParams }: { searchParams: Promise<{ plan?: string }> }) {
  if (!stateGalleryEnabled()) notFound()
  const { plan } = await searchParams
  return <PlansPage plan={READERS.find((reader) => reader === plan) ?? 'visitor'} />
}
