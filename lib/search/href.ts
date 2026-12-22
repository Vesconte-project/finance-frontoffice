import { stockResearchHref, stockResearchPrimaryItems } from '../../components/stocks/stock-nav-config'
import { INSTRUMENT_KINDS } from '../instruments/kinds'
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
  const { basePath, tabs } = INSTRUMENT_KINDS[item.kind]
  const slug = item.kind === 'fund' ? encodeURIComponent(item.symbol) : item.id.slice(item.id.indexOf(':') + 1)
  // The first tab is the page's own address.
  const segment = tabs.slice(1).some(({ key }) => key === tab) ? `/${tab}` : ''
  return `${basePath}/${slug}${segment}${against ? `?against=${encodeURIComponent(against)}` : ''}`
}
