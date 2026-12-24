import Link from 'next/link'
import RetryButton from '@/components/ui/RetryButton'
import { buttonClass } from '@/components/ui/Button'
import CatalogPrompt from '@/components/dashboard/CatalogPrompt'
import HeaderSearchButton from '@/components/ui/HeaderSearchButton'
import PersonalHead from '@/components/dashboard/PersonalHead'
import WatchlistProfiles from '@/components/dashboard/WatchlistProfiles'
import Watchlist from '@/components/watched/Watchlist'
import styles from '@/components/dashboard/Personal.module.css'
import { getViewerUserId } from '@/lib/auth'
import { figuresAreOpen } from '@/lib/figures-open'
import { getSavedCompanies, getSavedTickers } from '@/lib/saved-companies'
import { stateCopy } from '@/lib/state-copy'
import { leaveIfClosing } from '@/lib/surface-access'
import { getWatchlistWorkspace } from '@/lib/watchlist-workspace'

export const metadata = { title: 'Watchlist' }
export const dynamic = 'force-dynamic'

const ListFailed = () => (
  <CatalogPrompt
    id="watchlist.failed"
    actions={<RetryButton variant="primary" analyticsId="watchlist_retry">{stateCopy('watchlist.failed').primary}</RetryButton>}
  />
)

/** The reader's list; null when it could not be read. */
async function readSaved() {
  try {
    return await getSavedTickers()
  } catch (error) {
    leaveIfClosing(error)
    return null
  }
}

export default async function WatchlistPage() {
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

  // What opens /companies opens its figures here too; until then the list below stays. Only what
  // both need is read beside that answer: each then reads the rest of its own at once.
  const [isOpen, saved] = await Promise.all([figuresAreOpen(), readSaved()])
  if (!saved) return <ListFailed />
  if (isOpen) return <Watchlist list={await getSavedCompanies(saved.tickers)} readAt={saved.readAt} />

  const { companies } = await getWatchlistWorkspace(saved.tickers)
  if (companies.length === 0) {
    return (
      <CatalogPrompt
        id="watchlist.empty"
        actions={<HeaderSearchButton>{stateCopy('watchlist.empty').primary}</HeaderSearchButton>}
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
      <WatchlistProfiles companies={companies} />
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
