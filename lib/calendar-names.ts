import 'server-only'
import { cache } from 'react'

import { readSearchList } from './search/list'
import { tickerEntityDisplayName } from './ticker-search'

const readList = cache(() => readSearchList({ context: 'site.calendar.names', timeoutMs: 4000 }))

/**
 * Company names for the symbols on a calendar page, from the same index the
 * search uses. Fails open: without the index the calendar shows tickers alone.
 */
export async function getCalendarNames(symbols: Iterable<string>): Promise<Record<string, string>> {
  const wanted = [...new Set([...symbols].map((symbol) => symbol.toUpperCase()))]
  if (!wanted.length) return {}
  try {
    const { bySymbol } = await readList()
    return Object.fromEntries(wanted.flatMap((symbol) => {
      // The list keeps one row per company; its other listings carry the same name.
      const item = bySymbol.get(symbol), name = item && tickerEntityDisplayName(item)
      return name && name !== symbol ? [[symbol, name]] : []
    }))
  } catch (error) {
    console.error('[calendar] company names unavailable', { message: error instanceof Error ? error.message : String(error) })
    return {}
  }
}
