import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import RankingBoard from '@/components/picks/ranking/RankingBoard'
import { readingFromPath } from '@/lib/ranking-board'
import { sampleRankings } from '@/lib/qa/ranking-sample'
import { stateGalleryEnabled } from '@/lib/qa/state-gallery'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Ranking sample',
  robots: { index: false, follow: false },
}

/**
 * The ranking board over made-up companies, in each state: `?reader=pro` (default), `free` or
 * `signed-out`, and `?ranking=income`. Browser QA has no signed-in reader, so this is where the
 * open list, its switch, its search and its card are checked.
 */
export default async function RankingSamplePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  if (!stateGalleryEnabled()) notFound()
  const { reader, ranking } = await searchParams
  const locked = reader === 'free' || reader === 'signed-out'
  return (
    <RankingBoard
      initial={readingFromPath(`/picks/${ranking}`) ?? 'longTerm'}
      data={sampleRankings(locked ? 'locked' : 'ranked')}
      signedOut={reader === 'signed-out'}
      weeklySector="Consumer Staples"
      emptyAction={null}
    />
  )
}
