import 'server-only'
import { BackendDataError, fetchBackendJson } from './backend'
import { parseInsiderTrades, type InsiderTrades } from './insider-trades'

/** How many of the newest trades the list has. Every form is under "Filings and documents". */
export const LATEST = 5
/** The tab waits for this read, and shares, debt and buybacks with it: it has less time than theirs. */
const TIMEOUT_MS = 3000

/** One read for the page. A backend without this answer (404) does not have the trades yet; any other failure can pass. */
export async function getInsiderTrades(tickerRaw: string): Promise<InsiderTrades> {
  const ticker = tickerRaw.trim().toUpperCase()
  try {
    const answer = await fetchBackendJson<unknown>(`/v1/tickers/${encodeURIComponent(ticker)}/insider-trades?limit=${LATEST}`, { context: `ticker.insider-trades.${ticker}`, timeoutMs: TIMEOUT_MS })
    return parseInsiderTrades(answer, ticker) ?? { state: 'failed' }
  } catch (error) {
    return error instanceof BackendDataError && error.status === 404 ? { state: 'being_built' } : { state: 'failed' }
  }
}
