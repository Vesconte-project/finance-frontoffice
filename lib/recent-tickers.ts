/** What this browser last picked in the site search, newest first: a listing's symbol, or `kind:slug`. */
export const RECENT_TICKERS_STORAGE_KEY = 'spy_recent_tickers_v1'
/** When the list was last written. It is forgotten after 90 days without a new pick, or when it has no date. */
export const RECENT_TICKERS_SAVED_KEY = 'spy_recent_tickers_saved_v1'
const RECENT_TICKERS_DAYS = 90
export const RECENT_TICKERS_KEPT = 6
const RECENT_ID_PATTERN = /^(?:[A-Z0-9][A-Z0-9.\-]{0,14}|[a-z-]+:[a-z0-9][a-z0-9-]{0,79})$/

export function readRecentTickers(): string[] {
  try {
    const saved = Number(window.localStorage.getItem(RECENT_TICKERS_SAVED_KEY) ?? Number.NaN)
    if (!(Date.now() - saved <= RECENT_TICKERS_DAYS * 86_400_000)) {
      window.localStorage.removeItem(RECENT_TICKERS_STORAGE_KEY)
      window.localStorage.removeItem(RECENT_TICKERS_SAVED_KEY)
      return []
    }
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

export function writeRecentTickers(ids: readonly string[]): void {
  try {
    window.localStorage.setItem(RECENT_TICKERS_STORAGE_KEY, JSON.stringify(ids))
    window.localStorage.setItem(RECENT_TICKERS_SAVED_KEY, String(Date.now()))
  } catch {
    // A private window or blocked storage: the list lives for this page only.
  }
}
