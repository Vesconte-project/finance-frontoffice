import Link from 'next/link'
import RetryButton from '@/components/ui/RetryButton'
import PickCard from '@/components/picks/PickCard'
import PickDisclosure from '@/components/picks/PickDisclosure'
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

      {state === 'unavailable' ? (
        <div data-analytics-id="picks_weekly_unavailable">
          <StatePrompt
            id="picks.failed"
            params={{ list: 'Weekly' }}
            actions={(copy) => (
              <RetryButton feedback={false} variant="primary" size="sm" analyticsId="picks_weekly_retry">
                {copy.primary}
              </RetryButton>
            )}
          />
        </div>
      ) : null}

      {state === 'empty' ? (
        <div data-analytics-id="picks_weekly_empty">
          <StatePrompt
            id="picks.weekly.empty"
            actions={(copy) => (
              <HeaderSearchButton size="sm" analyticsId="picks_weekly_search">
                {copy.primary}
              </HeaderSearchButton>
            )}
          />
        </div>
      ) : null}

      {week && content && state === 'ok' ? (
        <div className={styles.main}>
          <ol className={styles.list} aria-label={`${week.sector} on ${content.label.toLowerCase()}`}>
            {items.map((item, index) => (
              <PickCard key={item.symbol} item={item} rank={index + 1} index={index} showCapital={week.reading === 'income'} showSector={false} />
            ))}
          </ol>
          <p className={styles.caveat}>
            {PICK_SCORE_CAVEAT} Ranks are within {week.sector} only.
          </p>
          <PickDisclosure asOfLabel={asOfLabel} />
        </div>
      ) : null}
    </RankingsStage>
  )
}
