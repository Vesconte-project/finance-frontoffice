/**
 * The kinds of thing a reader can look up, and the tabs each one's page has.
 * One list for the search groups, the page navigation and the page titles.
 *
 * Funds keep their ticker address (/stocks/SPY) and get their own tabs there, so
 * links, the watchlist and the sitemap stay as they are. Every other kind has a
 * readable lower-case slug under its own path, which cannot collide with a ticker.
 */
export type InstrumentKind = 'company' | 'fund' | 'country' | 'currency' | 'commodity' | 'macro' | 'yields'

export type InstrumentTab = { key: string; label: string }

export type InstrumentKindInfo = {
  /** One of them, as the search row and the page's identity line name it. */
  label: string
  /** The search group. Indicators and yields share one group. */
  group: string
  /** The first path segment of the page. */
  basePath: string
  /** The page's tabs, the first one at the page's own address. Company tabs live in stock-nav-config. */
  tabs: readonly InstrumentTab[]
}

const OVERVIEW: InstrumentTab = { key: 'overview', label: 'Overview' }

export const INSTRUMENT_KINDS: Record<InstrumentKind, InstrumentKindInfo> = {
  company: { label: 'Company', group: 'Companies', basePath: '/stocks', tabs: [] },
  fund: {
    label: 'Fund', group: 'Funds', basePath: '/stocks',
    tabs: [OVERVIEW, { key: 'holdings', label: 'Holdings' }, { key: 'income', label: 'Income' }],
  },
  country: {
    label: 'Country', group: 'Countries', basePath: '/countries',
    tabs: [OVERVIEW, { key: 'companies', label: 'Companies' }, { key: 'economy', label: 'Economy' }],
  },
  currency: {
    label: 'Currency', group: 'Currencies', basePath: '/currencies',
    tabs: [OVERVIEW, { key: 'against-others', label: 'Against others' }, { key: 'companies', label: 'Companies' }],
  },
  commodity: {
    label: 'Commodity', group: 'Commodities', basePath: '/commodities',
    tabs: [OVERVIEW, { key: 'companies-and-funds', label: 'Companies & funds' }],
  },
  macro: {
    label: 'Indicator', group: 'Economy', basePath: '/economy',
    tabs: [OVERVIEW, { key: 'releases', label: 'Releases' }],
  },
  yields: {
    label: 'Government yields', group: 'Economy', basePath: '/yields',
    tabs: [OVERVIEW, { key: 'curve', label: 'Curve' }],
  },
}

/** The search groups in the order they are listed when no group has a better match. */
export const INSTRUMENT_GROUPS = [...new Set(Object.values(INSTRUMENT_KINDS).map((kind) => kind.group))]
