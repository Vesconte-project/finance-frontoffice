import type { TickerIndexItem } from '../ticker-search'
import { retryAfterMs } from '../retry-policy'
import type { ListingsAnswer, SearchAnswer, SearchQuestion } from './question'

/** Longer than the server takes to start and read the whole list. */
const PATIENCE_MS = 12_000
const WAIT_UNKNOWN_MS = 30_000

/** The search did not answer. `waitMs`: the reader asked too often, and may ask again after this. */
export class SearchFailure extends Error {
  constructor(readonly status: number | null, readonly waitMs: number | null = null) {
    super(`search unavailable (${status ?? 'no answer'})`)
    this.name = 'SearchFailure'
  }
}

async function ask<Answer>(question: SearchQuestion): Promise<Answer> {
  let response: Response
  try {
    response = await fetch('/api/tickers/search', {
      method: 'POST', cache: 'no-store', credentials: 'same-origin', headers: { 'content-type': 'application/json' },
      body: JSON.stringify(question), signal: AbortSignal.timeout(PATIENCE_MS),
    })
    if (response.ok) return await response.json() as Answer
  } catch { throw new SearchFailure(null) }
  throw new SearchFailure(response.status, response.status === 429 ? Math.max(1_000, retryAfterMs(response.headers.get('retry-after')) ?? WAIT_UNKNOWN_MS) : null)
}

export const askSearch = (question: Exclude<SearchQuestion, { symbols: readonly string[] }>) => ask<SearchAnswer>(question)

/** The rows of these symbols, by the symbol asked for. Nothing for one the list does not have. */
export const askListings = async (symbols: readonly string[]): Promise<Record<string, TickerIndexItem>> => (await ask<ListingsAnswer>({ symbols })).listings
