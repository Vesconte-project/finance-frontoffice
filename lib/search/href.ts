import { stockResearchHref, stockResearchPrimaryItems } from '../../components/stocks/stock-nav-config'
import { instrumentHref } from '../instruments/href'
import type { SearchMatch } from '../ticker-search'

/**
 * The page a search row opens: its own address, on the tab the reader asked for
 * when that tab is published, and for a pair the currency set against the other.
 */
export function searchHref({ item, tab, against }: SearchMatch): string {
  if (item.kind === 'company') {
    const symbol = encodeURIComponent(item.symbol)
    const view = stockResearchPrimaryItems.find(({ key }) => key === tab)
    return stockResearchHref(symbol, view ?? { slug: '' })
  }
  const href = instrumentHref(item.kind, item.kind === 'fund' ? item.symbol : item.id.slice(item.id.indexOf(':') + 1), tab)
  return against ? `${href}?against=${encodeURIComponent(against)}` : href
}
