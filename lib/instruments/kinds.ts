/**
 * The kinds of thing a reader can look up, and the tabs each one's page has.
 * One list for the page navigation, the page titles and the search.
 *
 * Funds keep their ticker address (/stocks/SPY) and get their own tabs there, so
 * links, the watchlist and the sitemap stay as they are. Every other kind has a
 * readable lower-case slug under its own path, which cannot collide with a ticker.
 */
export type InstrumentKind =
  | 'company' | 'fund' | 'index' | 'country' | 'currency' | 'commodity' | 'crypto'
  | 'macro' | 'central-bank' | 'yields' | 'credit'

export type InstrumentTab = { key: string; label: string }

export type InstrumentKindInfo = {
  /** One of them, as the search row and the page's identity line name it. */
  label: string
  /** The first path segment of the page. */
  basePath: string
  /**
   * The page's tabs, the first one at the page's own address. An instrument leaves out a tab
   * that has nothing to say for it (`without` in its identity): a fund that never pays has no
   * Income. Company tabs live in stock-nav-config.
   */
  tabs: readonly InstrumentTab[]
}

const tabs = (...items: [key: string, label: string][]): readonly InstrumentTab[] =>
  [['overview', 'Overview'], ...items].map(([key, label]) => ({ key, label }))

export const INSTRUMENT_KINDS: Record<InstrumentKind, InstrumentKindInfo> = {
  company: { label: 'Company', basePath: '/stocks', tabs: [] },
  fund: {
    label: 'Fund', basePath: '/stocks',
    tabs: tabs(['holdings', 'Holdings'], ['exposure', 'Exposure'], ['returns', 'Returns'], ['income', 'Income'], ['cost', 'Cost & trading']),
  },
  index: {
    label: 'Index', basePath: '/indices',
    tabs: tabs(['members', 'Members'], ['value', 'Earnings & value'], ['breadth', 'Breadth & mood'], ['history', 'History'], ['funds', 'Funds']),
  },
  country: {
    label: 'Country', basePath: '/countries',
    tabs: tabs(['market', 'Market'], ['companies', 'Companies'], ['economy', 'Economy'], ['rates-currency', 'Rates & currency'], ['debt-trade', 'Debt & trade'], ['calendar', 'Calendar']),
  },
  currency: {
    label: 'Currency', basePath: '/currencies',
    tabs: tabs(['rates', 'Rates'], ['value', 'Value'], ['companies', 'Companies'], ['market', 'Market']),
  },
  commodity: {
    label: 'Commodity', basePath: '/commodities',
    tabs: tabs(['supply-demand', 'Supply & demand'], ['futures', 'Futures'], ['companies', 'Companies'], ['economy', 'Economy']),
  },
  crypto: {
    label: 'Crypto', basePath: '/crypto',
    tabs: tabs(['supply-use', 'Supply & use'], ['owners', 'Owners'], ['funds-companies', 'Funds & companies'], ['market', 'Market']),
  },
  macro: {
    label: 'Indicator', basePath: '/economy',
    tabs: tabs(['inside', 'Components'], ['expected', 'Forecasts'], ['releases', 'Releases'], ['markets', 'Markets']),
  },
  'central-bank': {
    label: 'Central bank', basePath: '/central-banks',
    tabs: tabs(['path', 'Rate path'], ['decisions', 'Decisions'], ['reach', 'Reach']),
  },
  yields: {
    label: 'Government bonds', basePath: '/yields',
    tabs: tabs(['curve', 'Curve'], ['inside', 'Components'], ['supply', 'Supply'], ['stocks', 'Stocks']),
  },
  credit: {
    label: 'Corporate bonds', basePath: '/credit',
    tabs: tabs(['quality', 'Quality'], ['defaults', 'Defaults'], ['refinancing', 'Refinancing'], ['companies', 'Companies']),
  },
}

const kept = new Map<string, readonly InstrumentTab[]>()

/** One instrument's tabs. The same list comes back each time, so it is safe as a prop. */
export function instrumentTabs(kind: InstrumentKind, without: readonly string[] = []): readonly InstrumentTab[] {
  const all = INSTRUMENT_KINDS[kind].tabs
  if (without.length === 0) return all
  const id = `${kind}:${[...without].sort().join()}`
  const known = kept.get(id)
  if (known) return known
  const shown = all.filter((tab) => !without.includes(tab.key))
  kept.set(id, shown)
  return shown
}
