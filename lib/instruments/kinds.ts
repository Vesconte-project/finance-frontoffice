import { SIGNALS_PUBLISHED } from '../signals-publication'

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

export type InstrumentTab = {
  key: string
  label: string
  /** What the browser's tab says, where that is shorter. */
  title?: string
  /** Not in the page's row yet. Its address and its name are known all the same. */
  hidden?: true
}

export type InstrumentKindInfo = {
  /** One of them, as the search row and the page's identity line name it. */
  label: string
  /** The first path segment of the page. */
  basePath: string
  /**
   * Every tab a page of this kind can have, in order. An instrument shows the ones it draws
   * (`tabsOf`), the first of them at the page's own address: a fund that never pays has no
   * Income.
   */
  tabs: readonly InstrumentTab[]
  /** The tab row of the kind, where it is not the usual one: the name its presses are counted by, and what it is called to a screen reader. */
  row?: { analytics: string; label: string }
  /** Old ends of an address, as Next matches them, each with the tab that took its place (`movedAddresses`). */
  moved?: Readonly<Record<string, string>>
}

const tabs = (...items: [key: string, label: string][]): readonly InstrumentTab[] =>
  [['overview', 'Overview'], ...items].map(([key, label]) => ({ key, label }))

export const INSTRUMENT_KINDS: Record<InstrumentKind, InstrumentKindInfo> = {
  company: {
    label: 'Company', basePath: '/stocks',
    tabs: tabs(['fundamentals', 'Fundamentals'], ['financials', 'Financials'], ['valuation', 'Valuation'], ['signals', 'Signals'], ['rankings', 'Rankings'], ['events', 'Events'], ['relationships', 'Relationships'], ['business', 'Business'], ['ownership', 'Ownership & Capital'], ['ai-research', 'AI Research'], ['methodology', 'Methodology'])
      .map((tab) => (tab.key === 'signals' && !SIGNALS_PUBLISHED ? { ...tab, hidden: true } : tab.key === 'ownership' ? { ...tab, title: 'Ownership' } : tab)),
    row: { analytics: 'ticker_research_nav', label: 'Ticker research' },
    moved: { profile: 'business', 'holdings-dividends': 'fundamentals', 'financials/:statement': 'financials', 'signal-history': 'signals', performance: 'signals', indicators: 'signals' },
  },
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

const COMPANY_ROW = INSTRUMENT_KINDS.company.tabs.filter(({ hidden }) => !hidden), BESIDE_ASSISTANT = COMPANY_ROW.filter(({ key }) => key !== 'ai-research')
/** A company's tabs in its row. AI Research leaves once every reader has the assistant (`lib/assistant/released.ts`). Each list stays the same one: the swipe starts again with another. */
export const companyTabs = (assistant: boolean): readonly InstrumentTab[] => (assistant ? BESIDE_ASSISTANT : COMPANY_ROW)
