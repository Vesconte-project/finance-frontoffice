import 'server-only'
import { getCalendarNames } from './calendar-names'
import type { SavedCompany } from './watched/order'
import { getUserWatchlistTickers } from './watchlist'

/**
 * The tickers on the reader's watchlist, each once, the last one added first: the order of the backend's answer.
 * `readAt` is when they were asked for, so it is never later than a change they do not have. It throws when the list
 * cannot be read.
 */
export async function getSavedTickers(): Promise<{ tickers: string[]; readAt: string }> {
  const readAt = new Date().toISOString()
  return { tickers: [...new Set((await getUserWatchlistTickers()).map((ticker) => ticker.trim().toUpperCase()).filter(Boolean))], readAt }
}

/** Those companies with their names; a name that is not known is null. */
export async function getSavedCompanies(tickers: readonly string[]): Promise<SavedCompany[]> {
  const names = await getCalendarNames(tickers)
  return tickers.map((ticker) => ({ ticker, name: names[ticker] ?? null }))
}
