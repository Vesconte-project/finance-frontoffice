import { listingsOnly, normalizeTickerIndexPayload, type TickerIndexItem } from '@/lib/ticker-search'

let pending: Promise<TickerIndexItem[] | null> | null = null

/**
 * The stock picker reads the same ticker index as the site search: loaded once,
 * filtered in the browser, never one request per keystroke or per symbol.
 * A model runs on companies and funds, so the other kinds are left out here.
 */
export function loadListings(): Promise<TickerIndexItem[] | null> {
  if (pending) return pending
  pending = fetch('/api/tickers/index', { cache: 'no-store', credentials: 'same-origin' })
    .then(async (response) => {
      if (!response.ok) return null
      const index = normalizeTickerIndexPayload(await response.json(), response.headers.get('etag'))
      return index && listingsOnly(index.items)
    })
    .catch(() => null)
    .then((index) => {
      if (!index) pending = null
      return index
    })
  return pending
}
