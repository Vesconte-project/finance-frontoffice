import 'server-only'
import { lifecycleView } from '@/lib/listing-lifecycle'

import { getViewerUserId } from '@/lib/auth'
import { currencyForTicker } from '@/lib/currency'
import { parseTrackedListings, type TrackedListings } from '@/lib/display-currency'
import { resolveStockAsset, type StockAssetBadge } from '@/lib/stock-asset-kind'
import { getTickerPageSummary } from '@/lib/ticker-data'
import { tickerIdentityColor } from '@/lib/ticker-identity-color'
import { isTickerInWatchlist } from '@/lib/watchlist'

export type StockTickerChromeData = {
  ticker: string
  displayName: string
  assetBadgeLabel: StockAssetBadge
  currency: string
  exchange: string | null
  price: number | null
  dailyMoveAmount: number | null
  dailyMovePercent: number | null
  identityColor: string
  /**
   * A suspended listing: the UTC day its current figures were paused (`YYYY-MM-DD`).
   * The header names the pause where the price would be, and the tabs other than
   * Overview are disabled, since every tab shows the same paused view.
   */
  pausedSince: string | null
  /** The listings of the same company we track; null when the backend sends none. */
  listings: TrackedListings | null
  watchlist: {
    signedIn: boolean
    initialInWatchlist: boolean
    unavailable?: boolean
  }
}

export async function getStockTickerChromeData(tickerRaw: string): Promise<StockTickerChromeData> {
  const ticker = tickerRaw.trim().toUpperCase()
  const viewerUserIdPromise = getViewerUserId()
  const watchlistPromise = viewerUserIdPromise.then((userId) =>
    userId ? isTickerInWatchlist(ticker).catch(() => null) : false
  )
  const [summary, viewerUserId, initialInWatchlist] = await Promise.all([
    getTickerPageSummary(ticker).catch(() => null),
    viewerUserIdPromise,
    watchlistPromise,
  ])

  const quote = summary?.quote
  const displayName = quote?.name?.trim() || ticker
  const badge: StockAssetBadge = summary
    ? resolveStockAsset({
        assetType: summary.asset?.assetType,
        ticker,
        name: displayName,
        latestFundamentals: summary.latestFundamentals,
      }).badge
    : 'Equity'
  const lifecycle = lifecycleView(summary)
  const current = lifecycle.state === 'available'
  return {
    ticker,
    displayName,
    assetBadgeLabel: badge,
    currency: summary?.asset?.currency ?? summary?.fundamentalsSummary?.currency ?? currencyForTicker(ticker),
    exchange: summary?.asset?.exchange ?? null,
    price: current ? quote?.price ?? summary?.marketStats?.lastPrice ?? null : null,
    dailyMoveAmount: current ? quote?.change ?? null : null,
    dailyMovePercent: current ? quote?.changePercent ?? null : null,
    identityColor: tickerIdentityColor(ticker),
    pausedSince: lifecycle.state === 'suspended' ? lifecycle.since : null,
    listings: parseTrackedListings(summary?.listings),
    watchlist: {
      signedIn: Boolean(viewerUserId),
      initialInWatchlist: initialInWatchlist === true,
      unavailable: Boolean(viewerUserId) && initialInWatchlist === null,
    },
  }
}
