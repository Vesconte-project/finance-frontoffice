import RankingBoard from '@/components/picks/ranking/RankingBoard'
import WeeklyRankingWayOut from '@/components/picks/WeeklyRankingWayOut'
import { getPickRankingSummary, getWeeklyRanking } from '@/lib/picks'
import { resolveVisiblePicksFor, type VisiblePicks } from '@/lib/picks-access'
import { PICK_READING_KEYS, type PickReadingKey } from '@/lib/picks-content'
import { boardRows, type BoardReading, type RankingBoardData } from '@/lib/ranking-board'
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
 * The entitlement cut happens in `resolveVisiblePicksFor`, server-side, before anything
 * reaches the board. All three rankings are read together, so the switch changes the rows
 * in place; a reader who may not see them gets three times "locked" and no row at all.
 */

function boardReading(result: VisiblePicks): BoardReading {
  if (result.status === 'locked') return { status: 'locked' }
  if (result.status === 'unavailable') return { status: 'failed' }
  if (result.totalRanked === 0) return { status: 'empty' }
  if (result.items.length === 0) return { status: 'locked' }
  return { status: 'ranked', asOf: result.asOf, rows: boardRows(result.reading, result.items), filters: result.filters }
}

/** Only the sector: the weekly list's names are free, and a locked page still carries none. */
async function weeklySector(): Promise<string | null> {
  try {
    const week = await getWeeklyRanking()
    return week.ranking.items.length > 0 ? week.sector : null
  } catch {
    return null
  }
}

export default async function PicksReadingPage({ reading }: { reading: PickReadingKey }) {
  const [results, summary] = await Promise.all([
    resolveVisiblePicksFor(PICK_READING_KEYS),
    getPickRankingSummary().catch(() => null),
  ])
  const readings = Object.fromEntries(results.map((result) => [result.reading, boardReading(result)])) as RankingBoardData['readings']
  const states = Object.values(readings)
  const sector = states.some((state) => state.status === 'locked') ? await weeklySector() : null

  return (
    <RankingBoard
      initial={reading}
      data={{ readings, universe: summary?.ranked ?? {}, asOf: summary?.asOf ?? null }}
      signedOut={results.some((result) => result.tier === 'anonymous')}
      weeklySector={sector}
      emptyAction={states.some((state) => state.status === 'empty')
        ? <WeeklyRankingWayOut copy={stateCopy('picks.empty')} size="sm" analyticsId="picks_empty" />
        : null}
    />
  )
}
