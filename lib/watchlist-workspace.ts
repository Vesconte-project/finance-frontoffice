import 'server-only'
import { BackendDataError, fetchBackendJson } from '@/lib/backend'
import { getCalendarNames } from '@/lib/calendar-names'
import { normalizeScorecard, type Scorecard } from '@/lib/scorecard-types'
import { getUserWatchlistTickers } from '@/lib/watchlist'

/**
 * How much of a watched company's scorecard the backend served:
 * - `scored`: at least one dimension has a score;
 * - `building`: the scorecard exists but is still being built;
 * - `not_scored`: the backend does not score this company;
 * - `unavailable`: the read failed, so nothing is known about it right now.
 */
export type WatchlistScoreState = 'scored' | 'building' | 'not_scored' | 'unavailable'

export type WatchlistCompany = {
  ticker: string
  /** From the ticker index the search uses; null when the index has no name. */
  name: string | null
  scorecard: Scorecard | null
  state: WatchlistScoreState
}

export type WatchlistWorkspace = { companies: WatchlistCompany[] }

const SCORECARD_REVALIDATE_SECONDS = 3600

function scoreState(scorecard: Scorecard): WatchlistScoreState {
  if (scorecard.axes.some((axis) => axis.available && axis.score !== null)) return 'scored'
  if (scorecard.readiness === 'pending_build') return 'building'
  if (scorecard.readiness === 'error') return 'unavailable'
  return 'not_scored'
}

/**
 * One company's stored scorecard (`GET /v1/tickers/{ticker}/scorecard`), with
 * no stand-in: a failed read is `unavailable`, never sample scores (INV-11).
 */
async function readScorecard(ticker: string): Promise<Pick<WatchlistCompany, 'scorecard' | 'state'>> {
  try {
    const payload = await fetchBackendJson<unknown>(`/v1/tickers/${encodeURIComponent(ticker)}/scorecard`, {
      context: 'backend.tickers.scorecard',
      init: {
        cache: 'no-store',
        next: { revalidate: SCORECARD_REVALIDATE_SECONDS, tags: [`ticker-scorecard:${ticker}`] },
      },
    })
    const scorecard = normalizeScorecard(payload)
    if (!scorecard) return { scorecard: null, state: 'unavailable' }
    return { scorecard, state: scoreState(scorecard) }
  } catch (error) {
    if (error instanceof BackendDataError && error.status === 404) return { scorecard: null, state: 'not_scored' }
    return { scorecard: null, state: 'unavailable' }
  }
}

/**
 * The reader's watchlist with each company's name and scorecard. The watchlist
 * read itself must succeed (it throws otherwise); names and scorecards fail
 * open, company by company, so one missing scorecard never hides the list.
 */
export async function getWatchlistWorkspace(): Promise<WatchlistWorkspace> {
  const tickers = [...new Set((await getUserWatchlistTickers()).map((ticker) => ticker.trim().toUpperCase()).filter(Boolean))]
  if (tickers.length === 0) return { companies: [] }
  const [names, scorecards] = await Promise.all([
    getCalendarNames(tickers),
    Promise.all(tickers.map(readScorecard)),
  ])
  return {
    companies: tickers.map((ticker, index) => ({ ticker, name: names[ticker] ?? null, ...scorecards[index] })),
  }
}
