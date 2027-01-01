import { companyHref, instrumentHref } from '../instruments/href'
import { companyTabs } from '../instruments/kinds'
import { withViewParam } from '../view-params'
import { isListing, type SearchMatch } from '../ticker-search'

/**
 * The page a search row opens: its own address, on the tab the reader asked for
 * when that tab is published, and for a pair read in the other.
 */
export function searchHref({ item, tab, against }: SearchMatch): string {
  if (isListing(item) && item.kind !== 'fund') {
    return companyHref(item.symbol, companyTabs(false).find(({ key }) => key === tab)?.key)
  }
  const href = isListing(item) ? instrumentHref('fund', item.symbol, tab) : instrumentHref(item.kind, item.slug, tab)
  return against ? withViewParam(href, 'currency', against) : href
}
