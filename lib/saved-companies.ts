import 'server-only'
import { getCalendarNames } from './calendar-names'
import type { SavedCompany } from './watched/order'
import { getUserWatchlistTickers } from './watchlist'

/**
 * The reader's watchlist with the name of each company, the last one added first: the order of
 * the backend's answer. The list must be read; a name that is not known is null.
 */
export async function getSavedCompanies(): Promise<{ list: SavedCompany[]; readAt: string }> {
  const tickers = [...new Set((await getUserWatchlistTickers()).map((ticker) => ticker.trim().toUpperCase()).filter(Boolean))]
  const names = await getCalendarNames(tickers)
  return { list: tickers.map((ticker) => ({ ticker, name: names[ticker] ?? null })), readAt: new Date().toISOString() }
}
