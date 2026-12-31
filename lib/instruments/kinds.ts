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
   * Every tab a page of this kind can have, in order. An instrument shows the ones it draws
   * (`tabsOf`), the first of them at the page's own address: a fund that never pays has no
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
    tabs: tabs(['members', 'Fund holdings'], ['value', 'Earnings & value'], ['breadth', 'Breadth & mood'], ['history', 'History'], ['funds', 'Funds']),
  },
  country: {
    label: 'Country', basePath: '/countries',
    tabs: tabs(['market', 'Market'], ['companies', 'Companies'], ['economy', 'Economy'], ['rates-currency', 'Rates & currency'], ['debt-trade', 'Debt & trade'], ['property', 'Property'], ['cost-of-living', 'Cost of living'], ['calendar', 'Calendar']),
  },
  currency: {
    label: 'Currency', basePath: '/currencies',
    tabs: tabs(['rates', 'Rates'], ['value', 'Value'], ['market', 'Market']),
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
    tabs: tabs(['inside', 'Components'], ['expected', 'Forecasts'], ['releases', 'Releases']),
  },
  'central-bank': {
    label: 'Central bank', basePath: '/central-banks',
    tabs: tabs(['rate-changes', 'Rate changes'], ['path', 'Rate path'], ['reach', 'Reach']),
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
