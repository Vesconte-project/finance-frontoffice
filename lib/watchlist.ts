import 'server-only'
import { cache } from 'react'
import { personalRequest } from './personal-server'

/** Read once per rendered request. */
export const getUserWatchlistTickers = cache(async (): Promise<string[]> => {
  const payload = await (await personalRequest('/watchlist')).json() as { tickers?: unknown } | null
  const tickers = payload?.tickers
  // A list that is not there is a failed read, never an empty watchlist.
  if (!Array.isArray(tickers) || !tickers.every((ticker) => typeof ticker === 'string')) throw new Error('The watchlist answer holds no list of tickers')
  return tickers
})

export async function isTickerInWatchlist(ticker: string): Promise<boolean> {
  return (await getUserWatchlistTickers()).includes(ticker.trim().toUpperCase())
}

export async function addTickerToWatchlist(ticker: string): Promise<{ ok: boolean }> {
  return (await personalRequest('/watchlist', { method: 'POST', body: { ticker: ticker.trim().toUpperCase() } })).json()
}

export async function removeTickerFromWatchlist(ticker: string): Promise<{ ok: boolean }> {
  return (await personalRequest('/watchlist', { method: 'DELETE', body: { ticker: ticker.trim().toUpperCase() } })).json()
}
