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
  return (
    <div className="container-md">
      <Watchlist list={SAMPLE_WATCHLISTS[isSample(list) ? list : 'many']} readAt="2026-12-18T09:00:00.000Z" />
    </div>
  )
}
