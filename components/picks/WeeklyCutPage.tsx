import Link from 'next/link'
import RetryButton from '@/components/ui/RetryButton'
import PickCard from '@/components/picks/PickCard'
import { researchDisclosure } from '@/lib/legal/research'
import PickDisclosure from '@/components/picks/PickDisclosure'
import PickReadingRail from '@/components/picks/PickReadingRail'
import { RankingsHeader, RankingsStage } from '@/components/picks/RankingsChrome'
import StatePrompt from '@/components/ui/StatePrompt'
import HeaderSearchButton from '@/components/ui/HeaderSearchButton'
import { getWeeklyRanking, type WeeklyRanking } from '@/lib/picks'
import {
  PICK_READING_CONTENT,
  PICK_READING_TO_SLUG,
  PICK_SCORE_CAVEAT,
  formatSnapshotDate,
} from '@/lib/picks-content'
import { WEEKLY_CUT_SIZE } from '@/lib/picks-weekly'
import styles from './Rankings.module.css'

/**
 * The free weekly ranking: the top ten of one reading inside one sector.
 *
 * Open to every reader, so nothing here goes through the tier cut. The backend decides
 * which reading and sector run, from the date, and the heading repeats what its answer
 * says. When the read fails the page does not know the sector, so it names none.
 */
export default async function WeeklyCutPage() {
  let week: WeeklyRanking | null = null
  try {
    week = await getWeeklyRanking()
  } catch (error) {
    console.error('[picks] weekly ranking unavailable', {
      message: error instanceof Error ? error.message : String(error),
    })
  }

  const content = week ? PICK_READING_CONTENT[week.reading] : null
  const items = week?.ranking.items ?? []
  const state = !week ? 'unavailable' : items.length > 0 ? 'ok' : 'empty'
  const weekLabel = week ? formatSnapshotDate(week.weekStart) : null
  const asOfLabel = week ? formatSnapshotDate(week.ranking.asOf) : null

  return (
    <RankingsStage seed={week?.sector ?? 'weekly'} data-weekly-cut={state}>
      <RankingsHeader
        eyebrow="This week · Free"
        title={week?.sector ?? 'Weekly ranking'}
        subtitle={
          week && content ? (
            <>
              The top {items.length > 0 && items.length < WEEKLY_CUT_SIZE ? items.length : 'ten'} on{' '}
              <Link href={`/picks/${PICK_READING_TO_SLUG[week.reading]}`} className={styles.inlineLink}>
                {content.label.toLowerCase()}
              </Link>
              . A new list every Monday, picked by the calendar.
            </>
          ) : (
            'The top ten in one sector. A new list every Monday, picked by the calendar.'
          )
        }
        stamp={weekLabel ? `Week of ${weekLabel}` : null}
        active="weekly"
      />

      {week && content ? (
        <>
          {/* The disclosure rests on "the criteria described on this page": the method sits beside the list. */}
          <div className={styles.body}>
            <div className={styles.main}>
              {state === 'ok' ? (
                <>
                  <ol className={styles.list} aria-label={`${week.sector} on ${content.label.toLowerCase()}`}>
                    {items.map((item, index) => (
                      <PickCard key={item.symbol} item={item} rank={index + 1} index={index} showCapital={week.reading === 'income'} showSector={false} />
                    ))}
                  </ol>
                  <p className={styles.caveat}>
                    {PICK_SCORE_CAVEAT} Ranks are within {week.sector} only.
                  </p>
                </>
              ) : (
                <div className={styles.state} data-analytics-id="picks_weekly_empty">
                  <StatePrompt
                    id="picks.weekly.empty"
                    headingLevel="h2"
                    actions={(copy) => (
                      <HeaderSearchButton size="sm" analyticsId="picks_weekly_search">
                        {copy.primary}
                      </HeaderSearchButton>
                    )}
                  />
                </div>
              )}
            </div>
            <PickReadingRail reading={week.reading} filters={week.ranking.filters} />
          </div>
          <PickDisclosure asOfLabel={asOfLabel} research={researchDisclosure()} />
        </>
      ) : (
        <div data-analytics-id="picks_weekly_unavailable">
          <StatePrompt
            id="picks.failed"
            params={{ list: 'Weekly' }}
            headingLevel="h2"
            actions={(copy) => (
              <RetryButton feedback={false} variant="primary" size="sm" analyticsId="picks_weekly_retry">
                {copy.primary}
              </RetryButton>
            )}
          />
        </div>
      )}
    </RankingsStage>
  )
}
