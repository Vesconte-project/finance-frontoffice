import type { ReactNode } from 'react'
import Link from 'next/link'
import PickCard from '@/components/picks/PickCard'
import PickDisclosure from '@/components/picks/PickDisclosure'
import PickReadingRail from '@/components/picks/PickReadingRail'
import { RankingsHeader, RankingsStage } from '@/components/picks/RankingsChrome'
import { buttonClass } from '@/components/ui/Button'
import PromptPanel from '@/components/ui/PromptPanel'
import { resolveVisiblePicks } from '@/lib/picks-access'
import { PICK_READING_CONTENT, PICK_READING_TO_SLUG, PICK_SCORE_CAVEAT, formatSnapshotDate, picksSignInHref, type PickReadingKey } from '@/lib/picks-content'
import { stateCopy, type ResolvedStateCopy } from '@/lib/state-copy'
import styles from './Rankings.module.css'

const primary = buttonClass({ variant: 'primary', size: 'md' })
const secondary = buttonClass({ variant: 'ghost', size: 'md' })

/** A ranking with nothing to show this reader: the whole body is one page state. */
function RankingState({ copy, actions }: { copy: ResolvedStateCopy; actions: ReactNode }) {
  return (
    <PromptPanel
      surface="page"
      headingLevel="h2"
      status={copy.status}
      statusLabel={copy.statusLabel}
      title={copy.title}
      description={copy.description}
      section={copy.section}
      note={copy.note}
      actions={actions}
    />
  )
}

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

  const list = { list: content.label }

  // Signed out, a locked ranking signs in and returns here; signed in, it opens
  // the plans. Auth links are not prefetched: a prefetched auth redirect is a
  // cross-origin request and fails.
  if (result.status === 'locked') {
    const signedOut = result.tier === 'anonymous'
    const copy = stateCopy(signedOut ? 'picks.pro-only.signed-out' : 'picks.pro-only', list)
    return (
      <RankingsStage seed={content.label}>
        {head}
        <RankingState
          copy={copy}
          actions={signedOut ? (
            <>
              <Link prefetch={false} href={picksSignInHref(reading)} className={primary}
                data-analytics-event="auth_start" data-analytics-intent="sign_in">{copy.primary}</Link>
              <Link href="/pricing" className={secondary}>{copy.secondary}</Link>
            </>
          ) : (
            <>
              <Link href="/pricing" className={primary}>{copy.primary}</Link>
              <Link href="/picks/weekly" className={secondary}>{copy.secondary}</Link>
            </>
          )}
        />
      </RankingsStage>
    )
  }

  if (result.status === 'unavailable') {
    const copy = stateCopy('picks.failed', list)
    return (
      <RankingsStage seed={content.label}>
        {head}
        <div data-analytics-id={`picks_unavailable:${reading}`}>
          <RankingState
            copy={copy}
            actions={(
              <>
                {/* Reopening the ranking renders it afresh (the route is dynamic).
                    RetryButton's reserved message line would break the action row. */}
                <Link prefetch={false} href={`/picks/${PICK_READING_TO_SLUG[reading]}`} className={primary}
                  data-analytics-id="picks_unavailable_retry">{copy.primary}</Link>
                <Link href="/picks/weekly" className={secondary}>{copy.secondary}</Link>
              </>
            )}
          />
        </div>
      </RankingsStage>
    )
  }

  if (result.totalRanked === 0) {
    const copy = stateCopy('picks.none-ranked')
    return (
      <RankingsStage seed={content.label}>
        {head}
        <RankingState copy={copy} actions={<Link href="/picks/weekly" className={primary}>{copy.primary}</Link>} />
      </RankingsStage>
    )
  }

  const lockedRows = result.lockedCount > 0 ? stateCopy('picks.locked-rows', { count: result.totalRanked }) : null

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

          {lockedRows ? (
            <PromptPanel
              surface="inline"
              status={lockedRows.status}
              statusLabel={lockedRows.statusLabel}
              title={lockedRows.title}
              description={lockedRows.description}
              actions={(
                <Link href="/pricing" data-analytics-id="picks_locked_pricing" className={buttonClass({ variant: 'primary', size: 'sm' })}>
                  {lockedRows.primary}
                </Link>
              )}
            />
          ) : null}
        </div>

        <PickReadingRail reading={reading} filters={result.filters} />
      </div>

      <PickDisclosure asOfLabel={asOfLabel} />
    </RankingsStage>
  )
}
