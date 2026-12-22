/** The companies this browser last picked in the site search, newest first. */
export const RECENT_TICKERS_STORAGE_KEY = 'spy_recent_tickers_v1'
export const RECENT_TICKERS_KEPT = 6

export function readRecentTickers(): string[] {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(RECENT_TICKERS_STORAGE_KEY) ?? '[]') as unknown
    if (!Array.isArray(parsed)) return []
    return parsed
      .filter((value): value is string => typeof value === 'string')
      .map((value) => value.trim().toUpperCase())
      .filter((value) => /^[A-Z0-9][A-Z0-9.\-]{0,14}$/.test(value))
      .slice(0, RECENT_TICKERS_KEPT)
  } catch {
    return []
  }
}
