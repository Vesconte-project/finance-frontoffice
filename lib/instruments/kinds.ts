/**
 * The kinds of thing a reader can look up, and the tabs each one's page has.
 * One list for the page navigation, the page titles and the groups of "Connected to".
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
  /** Its heading in "Connected to". Kinds with the same heading share a group. */
  group: string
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
  company: { label: 'Company', group: 'Companies', basePath: '/stocks', tabs: [] },
  fund: {
    label: 'Fund', group: 'Funds', basePath: '/stocks',
    tabs: tabs(['holdings', 'Holdings'], ['exposure', 'Exposure'], ['returns', 'Returns'], ['income', 'Income'], ['cost', 'Cost & trading']),
  },
  index: {
    label: 'Index', group: 'Indices', basePath: '/indices',
    tabs: tabs(['members', 'Members'], ['value', 'Earnings & value'], ['breadth', 'Breadth & mood'], ['history', 'History'], ['funds', 'Ways to own it']),
  },
  country: {
    label: 'Country', group: 'Countries', basePath: '/countries',
    tabs: tabs(['market', 'Market'], ['companies', 'Companies'], ['economy', 'Economy'], ['rates-currency', 'Rates & currency'], ['debt-trade', 'Debt & trade'], ['calendar', 'Calendar']),
  },
  currency: {
    label: 'Currency', group: 'Currencies', basePath: '/currencies',
    tabs: tabs(['rates', 'Rates'], ['value', 'Value'], ['companies', 'Companies'], ['market', 'Market']),
  },
  commodity: {
    label: 'Commodity', group: 'Commodities', basePath: '/commodities',
    tabs: tabs(['supply-demand', 'Supply & demand'], ['futures', 'Futures'], ['companies', 'Companies'], ['economy', 'Economy']),
  },
  crypto: {
    label: 'Crypto', group: 'Crypto', basePath: '/crypto',
    tabs: tabs(['supply-use', 'Supply & use'], ['owners', 'Who owns it'], ['funds-companies', 'Funds & companies'], ['market', 'Market']),
  },
  macro: {
    label: 'Indicator', group: 'Economy', basePath: '/economy',
    tabs: tabs(['inside', 'Inside'], ['expected', 'Expected'], ['releases', 'Releases'], ['markets', 'Markets']),
  },
  'central-bank': {
    label: 'Central bank', group: 'Economy', basePath: '/central-banks',
    tabs: tabs(['path', 'Path'], ['decisions', 'Decisions'], ['reach', 'Reach']),
  },
  yields: {
    label: 'Government bonds', group: 'Bonds', basePath: '/yields',
    tabs: tabs(['curve', 'Curve'], ['inside', 'What\u2019s inside'], ['supply', 'Supply'], ['stocks', 'Stocks']),
  },
  credit: {
    label: 'Corporate bonds', group: 'Bonds', basePath: '/credit',
    tabs: tabs(['quality', 'Quality'], ['defaults', 'Defaults'], ['refinancing', 'Refinancing'], ['companies', 'Companies']),
  },
}

/** The headings of "Connected to", in the order they are listed. */
export const INSTRUMENT_GROUPS = [...new Set(Object.values(INSTRUMENT_KINDS).map((kind) => kind.group))]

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
