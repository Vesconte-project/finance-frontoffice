import 'server-only'
import { getCalendarNames } from './calendar-names'
import type { SavedCompany } from './watched/order'
import { getUserWatchlistTickers } from './watchlist'

/** The tickers on the reader's watchlist, each once, the last one added first: the order of the backend's answer. It throws when the list cannot be read. */
export async function getSavedTickers(): Promise<string[]> {
  return [...new Set((await getUserWatchlistTickers()).map((ticker) => ticker.trim().toUpperCase()).filter(Boolean))]
}

/** Those companies with their names; a name that is not known is null. */
export async function getSavedCompanies(tickers: readonly string[]): Promise<{ list: SavedCompany[]; readAt: string }> {
  const names = await getCalendarNames(tickers)
  return { list: tickers.map((ticker) => ({ ticker, name: names[ticker] ?? null })), readAt: new Date().toISOString() }
}
