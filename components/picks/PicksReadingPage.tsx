import type { ReactNode } from 'react'
import RetryButton from '@/components/ui/RetryButton'
import Link from 'next/link'
import PickCard from '@/components/picks/PickCard'
import PickDisclosure from '@/components/picks/PickDisclosure'
import PickGatedRows from '@/components/picks/PickGatedRows'
import PickReadingRail from '@/components/picks/PickReadingRail'
import RankingPreview from '@/components/picks/RankingPreview'
import { RankingsHeader, RankingsStage } from '@/components/picks/RankingsChrome'
import StatePrompt from '@/components/ui/StatePrompt'
import WeeklyRankingWayOut from '@/components/picks/WeeklyRankingWayOut'
import { buttonClass } from '@/components/ui/Button'
import { resolveVisiblePicks } from '@/lib/picks-access'
import { PICK_READING_CONTENT, PICK_SCORE_CAVEAT, formatSnapshotDate, picksSignInHref, type PickReadingKey } from '@/lib/picks-content'
import type { PickFilters } from '@/lib/picks'
import { DEFAULT_PICK_FILTERS } from '@/lib/picks-resolution'
import styles from './Rankings.module.css'

/**
 * The body of a ranking page, shared by the three routes. Every row gets the same card:
 * a featured first place would read as "buy this one", and the gap between neighbouring
 * ranks is smaller than the model can resolve.
 *
 * The routes are static paths rather than one `[reading]` segment on purpose. With a
 * dynamic segment, an unknown slug can only be rejected during render — and by then a
 * `force-dynamic` response has begun streaming, so `notFound()` renders the 404 body
 * under a 200 status. Three real routes make an unknown path miss the router
 * entirely, which is a true 404 with no code involved.
 *
 * The entitlement cut happens in `resolveVisiblePicks`, server-side, before anything
 * reaches this component. Nothing here filters or hides rows.
 */
export default async function PicksReadingPage({ reading }: { reading: PickReadingKey }) {
  const content = PICK_READING_CONTENT[reading]
  const result = await resolveVisiblePicks(reading)
  const asOfLabel = result.status === 'ok' ? formatSnapshotDate(result.asOf) : null

  const head = (
    <RankingsHeader
      eyebrow="Rankings"
      title={content.label}
      subtitle={content.subtitle}
      stamp={asOfLabel}
      active={reading}
    />
  )

  // Every state of a ranking (locked, failed, empty) sits where its list would be,
  // under the header and tabs and beside its method, so a reader can still switch
  // ranking or read how this one works. The header holds the page's h1, so the
  // state's title is an h2.
  const framed = (state: ReactNode, filters: PickFilters, stamp: string | null) => (
    <RankingsStage seed={content.label}>
      {head}
      <div className={styles.body}>
        <div className={styles.main}>{state}</div>
        <PickReadingRail reading={reading} filters={filters} />
      </div>
      <PickDisclosure asOfLabel={stamp} />
    </RankingsStage>
  )

  // Refused by the account: nothing of the ranking is read or shown. The rows under
  // the prompt are made up in the browser (`RankingPreview`).
  if (result.status === 'locked') {
    const signedOut = result.tier === 'anonymous'
    return framed(
      <div className={styles.state} data-picks-pro-only="">
        <StatePrompt
          id={signedOut ? 'picks.pro-only.signed-out' : 'picks.pro-only'}
          params={{ list: content.label }}
          headingLevel="h2"
          preview={<RankingPreview seed={reading} />}
          actions={(copy) => (
            <>
              <Link href="/pricing" data-analytics-id="picks_locked_pricing" className={buttonClass({ variant: 'primary', size: 'sm' })}>
                {copy.primary}
              </Link>
              <Link
                href={signedOut ? picksSignInHref(reading) : '/picks/weekly'}
                data-analytics-id={signedOut ? 'picks_locked_sign_in' : 'picks_locked_weekly'}
                className={buttonClass({ variant: 'ghost', size: 'sm' })}
              >
                {copy.secondary}
              </Link>
            </>
          )}
        />
      </div>,
      DEFAULT_PICK_FILTERS,
      null,
    )
  }

  if (result.status === 'unavailable') {
    return framed(
      <div className={styles.state} data-analytics-id={`picks_unavailable:${reading}`}>
        <StatePrompt
          id="picks.failed"
          params={{ list: content.label }}
          headingLevel="h2"
          actions={(copy) => (
            <RetryButton feedback={false} variant="primary" size="sm" analyticsId="picks_unavailable_retry">
              {copy.primary}
            </RetryButton>
          )}
        />
      </div>,
      DEFAULT_PICK_FILTERS,
      null,
    )
  }

  if (result.totalRanked === 0) {
    return framed(
      <div className={styles.state} data-picks-empty="">
        <StatePrompt
          id="picks.empty"
          headingLevel="h2"
          actions={(copy) => <WeeklyRankingWayOut copy={copy} size="sm" analyticsId="picks_empty" />}
        />
      </div>,
      result.filters,
      asOfLabel,
    )
  }

  return (
    <RankingsStage seed={content.label}>
      {head}

      <div className={styles.body}>
        <div className={styles.main}>
          {result.items.length > 0 ? (
            <>
              <ol className={styles.list} aria-label={`${content.label} ranking`}>
                {result.items.map((item, index) => (
                  <PickCard key={item.symbol} item={item} rank={index + 1} index={index} showCapital={reading === 'income'} />
                ))}
              </ol>
              <p className={styles.caveat}>{PICK_SCORE_CAVEAT}</p>
            </>
          ) : null}

          <PickGatedRows
            reading={reading}
            lockedCount={result.lockedCount}
            totalRanked={result.totalRanked}
            signedOut={result.tier === 'anonymous'}
          />
        </div>

        <PickReadingRail reading={reading} filters={result.filters} />
      </div>

      <PickDisclosure asOfLabel={asOfLabel} />
    </RankingsStage>
  )
}
