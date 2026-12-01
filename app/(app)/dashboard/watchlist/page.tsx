import Link from 'next/link'
import RetryButton from '@/components/ui/RetryButton'
import { buttonClass } from '@/components/ui/Button'
import CatalogPrompt from '@/components/dashboard/CatalogPrompt'
import FindCompanyButton from '@/components/dashboard/FindCompanyButton'
import PersonalHead from '@/components/dashboard/PersonalHead'
import WatchlistMatrix from '@/components/dashboard/WatchlistMatrix'
import WatchlistProfiles from '@/components/dashboard/WatchlistProfiles'
import styles from '@/components/dashboard/Personal.module.css'
import { getViewerUserId } from '@/lib/auth'
import { stateCopy } from '@/lib/state-copy'
import { getWatchlistWorkspace, type WatchlistWorkspace } from '@/lib/watchlist-workspace'

export const dynamic = 'force-dynamic'

type SearchParams = Promise<Record<string, string | string[] | undefined>>

/**
 * `?view=matrix` draws the matrix direction instead of the profiles, for the
 * founder's side-by-side review only (round 3, 2026-12-01). One of the two is
 * removed once he picks; nothing links to the parameter.
 */
export default async function WatchlistPage({ searchParams }: { searchParams: SearchParams }) {
  const matrix = (await searchParams).view === 'matrix'
  if (!(await getViewerUserId())) {
    const copy = stateCopy('watchlist.signed-out')
    return (
      <CatalogPrompt
        id="watchlist.signed-out"
        actions={
          <>
            <Link href="/sign-in?redirect_url=%2Fdashboard%2Fwatchlist" className={buttonClass()}>{copy.primary}</Link>
            <Link href="/sign-up?redirect_url=%2Fdashboard%2Fwatchlist" className={buttonClass({ variant: 'ghost' })}>{copy.secondary}</Link>
          </>
        }
      />
    )
  }

  let workspace: WatchlistWorkspace
  try {
    workspace = await getWatchlistWorkspace()
  } catch {
    return (
      <CatalogPrompt
        id="watchlist.failed"
        actions={<RetryButton variant="primary" analyticsId="watchlist_retry">{stateCopy('watchlist.failed').primary}</RetryButton>}
      />
    )
  }

  const { companies } = workspace
  if (companies.length === 0) {
    return (
      <CatalogPrompt
        id="watchlist.empty"
        actions={<FindCompanyButton>{stateCopy('watchlist.empty').primary}</FindCompanyButton>}
      />
    )
  }

  const unavailable = companies.some((company) => company.state === 'unavailable')
  return (
    <>
      <PersonalHead title="Watchlist" count={companies.length} countName="watchlist">
        <span className={styles.scale} data-score-scale="">Scores 0–100</span>
        <Link href="/product#methodology">Method</Link>
      </PersonalHead>
      {matrix ? <WatchlistMatrix companies={companies} /> : <WatchlistProfiles companies={companies} />}
      {unavailable ? (
        <div className={styles.after}>
          <CatalogPrompt
            id="watchlist.scores-failed"
            actions={<RetryButton variant="primary" size="sm" analyticsId="watchlist_scores_retry">{stateCopy('watchlist.scores-failed').primary}</RetryButton>}
          />
        </div>
      ) : null}
    </>
  )
}
