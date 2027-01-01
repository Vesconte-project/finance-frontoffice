import type { SearchIndexItem, SearchMatch, TickerIndexItem } from '../ticker-search'

/** What the browser asks the site's server while the reader searches, in the body of a POST: an address is kept in logs. */
export type SearchQuestion =
  /** `words` as typed; empty for what the field offers before. `recent`: the ids this browser last opened, the newest first. */
  | { words: string; recent: readonly string[] }
  /** The same over listings alone, for whoever picks a symbol. Without words, how many there are. */
  | { words: string; among: 'listings' }
  /** The rows of these symbols, a company's other listings included. */
  | { symbols: readonly string[] }

export type SearchAnswer = {
  matches: SearchMatch[]
  /** Without words: the rows last opened that the list still has. */
  recent: SearchIndexItem[]
  /** Without words: the most wanted rows. */
  featured: SearchIndexItem[]
  /** Whether any company of the list has a logo, so that their column does not come and go. */
  logos: boolean
  /** How many rows were searched. */
  count: number
}

export type ListingsAnswer = { listings: Record<string, TickerIndexItem> }

/** More is not what anyone types or pastes. */
export const MOST = { words: 200, recent: 6, symbols: 1_000, body: 24_000 } as const
