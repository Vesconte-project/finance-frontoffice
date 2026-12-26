import { tabHref } from '../research-tabs'
import { INSTRUMENT_KINDS, type InstrumentKind } from './kinds'

/** Every kind with tabs of its own. Company addresses live in `stock-nav-config`. */
export type PageKind = Exclude<InstrumentKind, 'company'>

/** The address of a company's page. */
export const companyHref = (symbol: string): string => `${INSTRUMENT_KINDS.company.basePath}/${encodeURIComponent(symbol)}`

/**
 * The address of an instrument's page, on one of its tabs when named: the one place that writes it,
 * for the search, the links between pages and the pages themselves. A fund's slug is its ticker.
 * A tab the kind does not have is the page's own address.
 */
export function instrumentHref(kind: PageKind, slug: string, tab?: string): string {
  const { basePath, tabs } = INSTRUMENT_KINDS[kind]
  const page = `${basePath}/${kind === 'fund' ? encodeURIComponent(slug.toUpperCase()) : slug}`
  return tab && tabs.some(({ key }) => key === tab) ? tabHref(tabs, page, tab) : page
}
