/** What this browser last picked in the site search, newest first: a listing's symbol, or `kind:slug`. */
export const RECENT_TICKERS_STORAGE_KEY = 'spy_recent_tickers_v1'
export const RECENT_TICKERS_KEPT = 6
const RECENT_ID_PATTERN = /^(?:[A-Z0-9][A-Z0-9.\-]{0,14}|[a-z-]+:[a-z0-9][a-z0-9-]{0,79})$/

export function readRecentTickers(): string[] {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(RECENT_TICKERS_STORAGE_KEY) ?? '[]') as unknown
    if (!Array.isArray(parsed)) return []
    return parsed
      .filter((value): value is string => typeof value === 'string')
      .map((value) => (value.includes(':') ? value.trim() : value.trim().toUpperCase()))
      .filter((value) => RECENT_ID_PATTERN.test(value))
      .slice(0, RECENT_TICKERS_KEPT)
  } catch {
    return []
  }
}
