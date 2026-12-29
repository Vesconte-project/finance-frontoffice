import { stockResearchHref, stockResearchPrimaryItems } from '../../components/stocks/stock-nav-config'
import { instrumentHref } from '../instruments/href'
import { withViewParam } from '../view-params'
import { isListing, type SearchMatch } from '../ticker-search'

/**
 * The page a search row opens: its own address, on the tab the reader asked for
 * when that tab is published, and for a pair read in the other.
 */
export function searchHref({ item, tab, against }: SearchMatch): string {
  if (isListing(item) && item.kind !== 'fund') {
    const symbol = encodeURIComponent(item.symbol)
    const view = stockResearchPrimaryItems.find(({ key }) => key === tab)
    return stockResearchHref(symbol, view ?? { slug: '' })
  }
  const href = isListing(item) ? instrumentHref('fund', item.symbol, tab) : instrumentHref(item.kind, item.slug, tab)
  return against ? withViewParam(href, 'currency', against) : href
}
