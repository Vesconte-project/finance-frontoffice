import RankingBoard from '@/components/picks/ranking/RankingBoard'
import WeeklyRankingWayOut from '@/components/picks/WeeklyRankingWayOut'
import { researchDisclosure } from '@/lib/legal/research'
import { getPickRankingSummary, getWeeklyRanking } from '@/lib/picks'
import { resolveVisiblePicks } from '@/lib/picks-access'
import { PICK_READING_KEYS, type PickReadingKey } from '@/lib/picks-content'
import { boardReading, type RankingBoardData } from '@/lib/ranking-board'
import { stateCopy } from '@/lib/state-copy'

/**
 * The page of a ranking, shared by the three routes: the switch between them, the list and the
 * field of dots, one per company.
 *
 * The routes are static paths rather than one `[reading]` segment on purpose. With a
 * dynamic segment, an unknown slug can only be rejected during render — and by then a
 * `force-dynamic` response has begun streaming, so `notFound()` renders the 404 body
 * under a 200 status. Three real routes make an unknown path miss the router
 * entirely, which is a true 404 with no code involved.
 *
 * The entitlement cut happens in `resolveVisiblePicks`, server-side, before anything
 * reaches the board. All three rankings are read together, so the switch changes the rows
 * in place; a reader who may not see them gets three times "locked" and no row at all.
 */

/** Only the sector and how many it lists: the weekly names are free, and a locked page still carries none. */
async function freeThisWeek(): Promise<{ sector: string; count: number } | null> {
  try {
    const { sector, ranking } = await getWeeklyRanking()
    return ranking.items.length > 0 ? { sector, count: ranking.items.length } : null
  } catch {
    return null
  }
}

export default async function PicksReadingPage({ reading }: { reading: PickReadingKey }) {
  const counts = getPickRankingSummary().catch(() => null)
  const results = await resolveVisiblePicks(PICK_READING_KEYS)
  const readings = Object.fromEntries(results.map((result) => [result.reading, boardReading(result)])) as RankingBoardData['readings']
  const locked = results.filter((result) => readings[result.reading].status === 'locked')
  const [summary, weekly] = await Promise.all([counts, locked.length > 0 ? freeThisWeek() : null])

  return (
    <RankingBoard
      initial={reading}
      data={{ readings, universe: summary?.ranked ?? {}, asOf: summary?.asOf ?? null }}
      signedOut={locked.some((result) => result.tier === 'anonymous')}
      weekly={weekly}
      emptyAction={Object.values(readings).some((state) => state.status === 'empty')
        ? <WeeklyRankingWayOut copy={stateCopy('picks.empty')} size="sm" analyticsId="picks_empty" />
        : null}
      research={researchDisclosure()}
    />
  )
}
