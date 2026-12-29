import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { CLOSING_SAMPLES, closingSample } from '@/lib/qa/account-sample'
import { stateGalleryEnabled } from '@/lib/qa/state-gallery'
import ClosingStage from './ClosingStage'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Closed account sample',
  robots: { index: false, follow: false },
}

/**
 * The page of an account that waits to be deleted, on made-up answers: `?state=` picks what the
 * server read (`waiting` when absent) and `?fail=` what "Keep my account" answers.
 */
export default async function ClosingSamplePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  if (!stateGalleryEnabled()) notFound()
  const { state: asked = 'waiting', fail } = await searchParams
  const state = CLOSING_SAMPLES.find((candidate) => candidate === asked)
  if (!state) notFound()
  return <ClosingStage key={`${state} ${fail}`} answer={closingSample(state)} fail={typeof fail === 'string' ? fail : null} />
}
