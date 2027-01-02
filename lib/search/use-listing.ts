'use client'

import { useEffect, useState } from 'react'
import type { TickerIndexItem } from '../ticker-search'
import { askListings } from './ask'

/** What the list says of a symbol; a sibling listing (SAP.DE) finds its company's row. Null without a symbol, until it is here, and when it does not come. */
export function useListing(symbol: string | null): TickerIndexItem | null {
  const [found, setFound] = useState<{ symbol: string; item: TickerIndexItem | null } | null>(null)
  const known = found !== null && found.symbol === symbol
  useEffect(() => {
    if (!symbol || known) return
    let current = true
    askListings([symbol]).then((rows) => rows[symbol] ?? null, () => null).then((item) => { if (current) setFound({ symbol, item }) })
    return () => { current = false }
  }, [symbol, known])
  return known ? found.item : null
}
