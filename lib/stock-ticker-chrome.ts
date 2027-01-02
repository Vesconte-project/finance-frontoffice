import 'server-only'
import { calendarDay, lifecycleView, listingMark, type ListingMark } from '@/lib/listing-lifecycle'

import { getViewerUserId } from '@/lib/auth'
import { priceLabel } from '@/lib/currency'
import { parseTrackedListings, type TrackedListings } from '@/lib/display-currency'
import { figuresAreOpen } from '@/lib/figures-open'
import { isAccountClosing } from '@/lib/platform-client'
import { getTickerPageSummary } from '@/lib/ticker-data'
import { tickerIdentityColor } from '@/lib/ticker-identity-color'
import type { Saved } from '@/lib/instruments/view'
import { isTickerInWatchlist } from '@/lib/watchlist'

export type StockTickerChromeData = {
  ticker: string
  displayName: string
  /** Whether the summary came: without it nothing is known of the company. */
  loaded: boolean
  /** The label of the listing's prices (`priceLabel`). */
  currency: string | null
  exchange: string | null
  price: number | null
  dailyMoveAmount: number | null
  dailyMovePercent: number | null
  identityColor: string
  /**
   * A suspended listing (the UTC day its figures were paused) or one not tracked any
   * more (its last session, from the coverage): the header names it where the price
   * would be, and the tabs other than Overview are disabled, since every tab shows
   * the same history view.
   */
  listingMark: ListingMark | null
  /** The listings of the same company we track; null when the backend sends none. */
  listings: TrackedListings | null
  /** Whether the Overview still shows our score: until the companies' figures are open. */
  hasScore: boolean
  watchlist: Saved
}

/** Whether a listing is on the watchlist of the reader, as the star takes it. */
export async function savedBy(ticker: string): Promise<Saved> {
  const saved = await readSaved(ticker)
  return { signedIn: saved !== 'visitor', initialInWatchlist: saved === true, unavailable: saved === null }
}

/** Whether the company is on the reader's watchlist; null when that could not be read. */
async function readSaved(ticker: string): Promise<boolean | 'visitor' | null> {
  if (!(await getViewerUserId())) return 'visitor'
  try {
    return await isTickerInWatchlist(ticker)
  } catch (error) {
    // The star of a closed account invites, as a visitor's does: there is no list to keep it on.
    return isAccountClosing(error) ? 'visitor' : null
  }
}

export async function getStockTickerChromeData(tickerRaw: string): Promise<StockTickerChromeData> {
  const ticker = tickerRaw.trim().toUpperCase()
  const [summary, saved, figuresOpen] = await Promise.all([
    getTickerPageSummary(ticker).catch(() => null),
    savedBy(ticker),
    figuresAreOpen(),
  ])

  const quote = summary?.quote
  const displayName = quote?.name?.trim() || ticker
  const lifecycle = lifecycleView(summary)
  const current = lifecycle.state === 'available'
  return {
    ticker,
    displayName,
    loaded: summary !== null,
    currency: priceLabel(ticker, summary?.asset?.currency),
    exchange: summary?.asset?.exchange ?? null,
    price: current ? quote?.price ?? summary?.marketStats?.lastPrice ?? null : null,
    dailyMoveAmount: current ? quote?.change ?? null : null,
    dailyMovePercent: current ? quote?.changePercent ?? null : null,
    identityColor: tickerIdentityColor(ticker),
    listingMark: listingMark(lifecycle, calendarDay(summary?.coverage?.lastPriceDate)),
    listings: parseTrackedListings(summary?.listings),
    hasScore: !figuresOpen,
    watchlist: saved,
  }
}
