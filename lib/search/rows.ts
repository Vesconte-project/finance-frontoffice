import { listingsOnly, normalizeTickerIndexPayload, type SearchIndexItem, type TickerIndexItem } from '../ticker-search'

/** The one search list, made ready to be asked. */
export type SearchRows = {
  items: readonly SearchIndexItem[]
  /** Its listings alone, for whoever picks a symbol. */
  listings: readonly TickerIndexItem[]
  byId: ReadonlyMap<string, SearchIndexItem>
  /** Each listing by its symbol, and by those of its other listings. */
  bySymbol: ReadonlyMap<string, TickerIndexItem>
}

export function searchRows(rows: readonly unknown[]): SearchRows {
  const items = normalizeTickerIndexPayload({ items: rows }, null)!.items, listings = listingsOnly(items)
  const bySymbol = new Map<string, TickerIndexItem>()
  for (const item of listings) for (const sibling of item.siblingSymbols ?? []) if (!bySymbol.has(sibling)) bySymbol.set(sibling, item)
  for (const item of listings) bySymbol.set(item.symbol, item)
  return { items, listings, byId: new Map(items.map((item) => [item.id, item])), bySymbol }
}
