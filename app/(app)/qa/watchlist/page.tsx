import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import Watchlist from '@/components/watched/Watchlist'
import { stateGalleryEnabled } from '@/lib/qa/state-gallery'
import { SAMPLE_WATCHLISTS } from '@/lib/qa/watchlist-sample'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Watchlist sample',
  robots: { index: false, follow: false },
}

const isSample = (name: unknown): name is keyof typeof SAMPLE_WATCHLISTS => typeof name === 'string' && Object.hasOwn(SAMPLE_WATCHLISTS, name)

/** The watchlist over made-up companies: `?list=many` (default), `unusual`, `one` or `none`. */
export default async function WatchlistSamplePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  if (!stateGalleryEnabled()) notFound()
  const { list } = await searchParams
  const sample = isSample(list) ? list : 'many'
  return (
    <div className="container-md">
      {/* Each list is an answer of its own: what the reader did on one does not show on another. */}
      <Watchlist list={SAMPLE_WATCHLISTS[sample]} readAt={`2026-12-18T09:00:00.000Z ${sample}`} />
    </div>
  )
}
