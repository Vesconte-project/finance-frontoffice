import { SIGNALS_PUBLISHED } from '../../lib/signals-publication'

export type StockResearchNavKey =
  | 'overview'
  | 'fundamentals'
  | 'financials'
  | 'valuation'
  | 'signals'
  | 'rankings'
  | 'events'
  | 'relationships'
  | 'business'
  | 'ownership'
  | 'ai-research'
  | 'methodology'

export type StockResearchLink = {
  key: string
  label: string
  /**
   * Heading the loading skeleton shows for this view.
   *
   * An empty string means the view renders no page header, so its skeleton
   * must not render one either — otherwise a heading appears while loading and
   * vanishes when the content lands. Falls back to `label` when unset.
   */
  loadingTitle?: string
  slug: string
  query?: string
}

/** Every company view, published or not: a route reached by URL still needs its loading title. */
export const allStockResearchItems: readonly StockResearchLink[] = [
  { key: 'overview', label: 'Overview', loadingTitle: '', slug: '' },
  { key: 'fundamentals', label: 'Fundamentals', loadingTitle: '', slug: 'fundamentals' },
  { key: 'financials', label: 'Financials', loadingTitle: '', slug: 'financials' },
  { key: 'valuation', label: 'Valuation', loadingTitle: '', slug: 'valuation' },
  { key: 'signals', label: 'Signals', loadingTitle: '', slug: 'signals' },
  { key: 'rankings', label: 'Rankings', loadingTitle: '', slug: 'rankings' },
  { key: 'events', label: 'Events', loadingTitle: '', slug: 'events' },
  { key: 'relationships', label: 'Relationships', loadingTitle: '', slug: 'relationships' },
  { key: 'business', label: 'Business', loadingTitle: '', slug: 'business' },
  { key: 'ownership', label: 'Ownership & Capital', loadingTitle: '', slug: 'ownership' },
  { key: 'ai-research', label: 'AI Research', loadingTitle: '', slug: 'ai-research' },
  { key: 'methodology', label: 'Methodology', loadingTitle: '', slug: 'methodology' },
] as const

const publishedItems: readonly StockResearchLink[] = allStockResearchItems
  .filter((item) => SIGNALS_PUBLISHED || item.key !== 'signals')
const itemsBesideAssistant = publishedItems.filter((item) => item.key !== 'ai-research')

/**
 * The company tabs, in order. Signals stays out until it is published (`lib/signals-publication.ts`);
 * AI Research leaves once every reader has the assistant (`lib/assistant/released.ts`).
 */
export const stockResearchTabs = (assistant: boolean) => assistant ? itemsBesideAssistant : publishedItems

export function stockResearchHref(
  ticker: string,
  item: Pick<StockResearchLink, 'slug' | 'query'>,
): string {
  const pathname = item.slug ? `/stocks/${ticker}/${item.slug}` : `/stocks/${ticker}`
  const params = new URLSearchParams(item.query)
  const query = params.toString()
  return query ? `${pathname}?${query}` : pathname
}

export function stockResearchKeyFromPath(pathname: string): StockResearchNavKey {
  const segment = pathname.split('/').filter(Boolean)[2]
  if (!segment) return 'overview'
  if (segment === 'relationships') return 'relationships'
  if (segment === 'fundamentals') return 'fundamentals'
  if (segment === 'financials') return 'financials'
  if (segment === 'valuation') return 'valuation'
  if (['signals', 'signal-history', 'indicators', 'performance'].includes(segment)) return 'signals'
  if (segment === 'rankings') return 'rankings'
  if (segment === 'events') return 'events'
  // Profile was renamed Business (Spec PRD-78); the old path still lands here.
  if (segment === 'business' || segment === 'profile') return 'business'
  if (segment === 'ownership') return 'ownership'
  if (segment === 'ai-research') return 'ai-research'
  if (segment === 'methodology') return 'methodology'
  return 'overview'
}

/**
 * TickerTabSwipe reports a sideways swipe's progress on `window` under this
 * name, so the tab bar's rail can follow the finger: -1 is the tab before
 * `from`, 1 the one after, 0 `from` itself, and null means the rail rests on the
 * current tab again. `from` is the tab the gesture started on (an index into
 * stockResearchTabs); it differs from the current tab while swipes
 * follow one another faster than tabs arrive. Absent, it is the current tab.
 */
export const TICKER_TAB_SWIPE_EVENT = 'vesconte:ticker-tab-swipe'
export type TickerTabSwipeDetail = {
  progress: number | null
  from?: number
  /** Set once a swipe commits: the tab now on its way, so the bar can select it at once. */
  committed?: number
}
