/**
 * The places of the page of a company or a fund a reader can be taken to: a tab, a chapter in it and the words
 * a reader would type for it. The search field, the links and the arrival (`components/arrival`)
 * all read this list.
 *
 * - `id` is written into links and other systems: once published it never changes, even if the
 *   chapter or the label does.
 * - `chapter` is the element's id on the page. A chapter that is always "Being built" stays out
 *   until it has data (`tests/page-map.test.ts` names each chapter left out, and why).
 * - `lib/page-map.json` is generated from here: `node scripts/page-map.mjs`.
 */
export type CompanyKind = 'equity' | 'fund'

export type DestinationTab =
  | 'overview' | 'fundamentals' | 'financials' | 'valuation' | 'rankings'
  | 'events' | 'relationships' | 'business' | 'ownership' | 'methodology'
export type FundTab = 'overview' | 'holdings' | 'exposure' | 'returns' | 'income'
type Place<Tab> = { tab: Tab; chapter: string }

export type Destination = {
  id: string
  /** Where it is on a company's page; on a fund's, for a place that only funds have. */
  tab: DestinationTab | FundTab
  chapter: string
  /** Where it is on a fund's page, for a place that both have. */
  fund?: Place<FundTab>
  label: string
  kinds: readonly CompanyKind[]
  /** What a reader would type, besides the label. */
  topics: readonly string[]
}

const EQUITY = ['equity'] as const
const FUND = ['fund'] as const
const BOTH = ['equity', 'fund'] as const

/** The place of a destination on the page of a kind. */
export const placeOn = ({ tab, chapter, fund }: Destination, kind: CompanyKind): Place<DestinationTab | FundTab> => (kind === 'fund' && fund) || { tab, chapter }

export const DESTINATIONS: readonly Destination[] = [
  { id: 'overview.price', tab: 'overview', chapter: 'price', label: 'Price', fund: { tab: 'overview', chapter: 'study' }, kinds: BOTH, topics: ['share price', 'stock price', 'price chart', 'price history', 'quote', 'performance', 'returns', 'candles', 'market cap', 'overview', 'market capitalization', 'how big is it', 'one year return'] },
  { id: 'overview.technicals', tab: 'overview', chapter: 'signals', label: 'Technicals', fund: { tab: 'overview', chapter: 'signals' }, kinds: BOTH, topics: ['technical analysis', 'technical readings', 'indicators', 'key readings', 'differences', 'rsi', 'relative strength index', 'macd', 'stochastic', 'average price', 'moving average', 'averages', 'hull average', 'volume weighted average', 'directional index', 'adx', 'channel index', 'cci', 'price change over 10 days', 'usual range', 'momentum'] },

  { id: 'fundamentals.revenue', tab: 'fundamentals', chapter: 'revenue', label: 'Revenue', kinds: EQUITY, topics: ['sales', 'turnover', 'top line', 'revenue growth', 'sales growth', 'growth', 'is it growing'] },
  { id: 'fundamentals.operating-margin', tab: 'fundamentals', chapter: 'operating-margin', label: 'Operating margin', kinds: EQUITY, topics: ['margin', 'profit margin', 'net margin', 'profitability', 'profitable', 'operating profit', 'operating income', 'making money', 'losing money', 'loss'] },
  { id: 'fundamentals.cash-and-debt', tab: 'fundamentals', chapter: 'cash-and-debt', label: 'Cash and debt', kinds: EQUITY, topics: ['debt', 'cash', 'net cash', 'net debt', 'balance sheet', 'leverage', 'borrowings', 'loans', 'leases', 'liabilities', 'debt maturities', 'can it pay its debt', 'long term debt', 'equity'] },
  { id: 'fundamentals.free-cash-flow', tab: 'fundamentals', chapter: 'free-cash-flow', label: 'Free cash flow', kinds: EQUITY, topics: ['cash flow', 'fcf', 'cash for owners', 'capex', 'capital expenditure', 'operating cash flow', 'cashflow'] },
  { id: 'fundamentals.dividends', tab: 'fundamentals', chapter: 'dividends', label: 'Dividends', kinds: EQUITY, topics: ['dividend', 'dividend per share', 'dividend yield', 'yield', 'payout', 'does it pay a dividend', 'dividends paid'] },
  { id: 'fundamentals.portfolio', tab: 'overview', chapter: 'fund', label: 'Portfolio', kinds: FUND, topics: ['fund assets', 'number of holdings', 'net assets', 'inception', 'fund size', 'assets under management', 'aum', 'nav'] },
  { id: 'fundamentals.exposure', tab: 'exposure', chapter: 'exposure', label: 'Exposure', kinds: FUND, topics: ['concentration', 'countries', 'geography', 'is it diversified'] },
  { id: 'fundamentals.distributions', tab: 'income', chapter: 'distributions', label: 'Distributions', kinds: FUND, topics: ['dividends', 'dividend yield', 'yield', 'distribution income', 'payout'] },
  { id: 'fundamentals.risk', tab: 'returns', chapter: 'risk', label: 'Risk', kinds: FUND, topics: ['fees', 'expense ratio', 'cost', 'beta', 'volatility', 'drawdown', 'is it risky'] },

  { id: 'financials.sales-flow', tab: 'financials', chapter: 'sales-flow', label: 'Where each dollar of sales goes', kinds: EQUITY, topics: ['income statement', 'financial statements', 'financials', 'costs', 'expenses', 'cost of sales', 'gross profit', 'gross margin', 'profit', 'net income', 'taxes', 'research and development', 'r&d', 'research spending'] },
  { id: 'financials.fund-financials', tab: 'overview', chapter: 'fund', label: 'Fund figures', kinds: FUND, topics: ['financials', 'financial statements', 'revenue', 'sales', 'profit', 'net income'] },

  { id: 'valuation.multiples', tab: 'valuation', chapter: 'multiples', label: 'Multiples over time', fund: { tab: 'overview', chapter: 'multiples' }, kinds: BOTH, topics: ['valuation', 'is it expensive', 'is it cheap', 'P/E', 'price to earnings', 'price earnings ratio', 'P/S', 'price to sales', 'P/FCF', 'EV/EBITDA', 'multiple', 'overpriced'] },
  { id: 'valuation.price-assumes', tab: 'valuation', chapter: 'price-assumes', label: 'What the price assumes', kinds: EQUITY, topics: ['intrinsic value', 'what is it worth', 'dcf', 'scenario', 'value per share', 'assumptions'] },

  { id: 'rankings.standings', tab: 'rankings', chapter: 'standings', label: 'Where it stands', kinds: EQUITY, topics: ['rankings', 'ranking', 'rank', 'standing', 'percentile', 'how does it rank', 'how is it ranked'] },

  { id: 'events.timeline', tab: 'events', chapter: 'timeline', label: 'Events on the price', fund: { tab: 'income', chapter: 'payout-dates' }, kinds: BOTH, topics: ['events', 'timeline', 'calendar', 'splits', 'stock split', 'ex-dividend date', 'dividend dates', 'what happened', 'payment date'] },
  { id: 'events.next-event', tab: 'events', chapter: 'next-event', label: 'Next earnings', kinds: EQUITY, topics: ['earnings date', 'next results', 'results date', 'when does it report', 'next report', 'upcoming', 'when are earnings'] },
  { id: 'events.reported-against-estimate', tab: 'events', chapter: 'reported-against-estimate', label: 'Reported against estimate', kinds: EQUITY, topics: ['earnings', 'eps', 'earnings per share', 'earnings surprise', 'estimates', 'analysts', 'beat or miss', 'quarterly results', 'last results'] },
  { id: 'events.falls', tab: 'events', chapter: 'falls', label: 'Falls of 20% or more', fund: { tab: 'overview', chapter: 'falls' }, kinds: BOTH, topics: ['market falls', 'crashes', 'market crash', 'bear markets', 'worst falls', 'crises'] },
  { id: 'events.returns', tab: 'events', chapter: 'returns', label: 'Returns by period', fund: { tab: 'overview', chapter: 'returns' }, kinds: BOTH, topics: ['return after inflation', 'real return', 'long term return', 'annual return', 'years of high inflation'] },
  { id: 'events.documents', tab: 'events', chapter: 'documents', label: 'Filings and documents', fund: { tab: 'overview', chapter: 'documents' }, kinds: BOTH, topics: ['filings', 'documents', 'sec filings', '10-K', '10-Q', '8-K', 'annual report', 'quarterly report', 'sec'] },

  { id: 'relationships.related-companies', tab: 'relationships', chapter: 'related-companies', label: 'Moves most with', fund: { tab: 'overview', chapter: 'related-companies' }, kinds: BOTH, topics: ['relationships', 'related companies', 'similar companies', 'correlation', 'moves with', 'atlas', 'peers', 'competitors', 'competition'] },

  { id: 'business.how-it-works', tab: 'business', chapter: 'how-it-works', label: 'How the business works', kinds: EQUITY, topics: ['business', 'what does it do', 'how it makes money', 'business model', 'description', 'about', 'profile', 'products', 'sector', 'industry', 'employees', 'headquarters', 'website'] },
  { id: 'business.what-it-holds', tab: 'holdings', chapter: 'all', label: 'What the fund holds', kinds: FUND, topics: ['holdings', 'top holdings', 'largest holdings', 'about', 'description', 'business', 'profile', 'issuer', 'positions', 'what is in it'] },
  { id: 'business.exposure', tab: 'exposure', chapter: 'exposure', label: 'Sector exposure', kinds: FUND, topics: ['sectors', 'sector weights', 'industries', 'allocation'] },
  { id: 'business.distributions-risk', tab: 'returns', chapter: 'risk', label: 'Distributions and risk', kinds: FUND, topics: ['fund terms'] },

  { id: 'ownership.who-owns', tab: 'ownership', chapter: 'who-owns', label: 'Who owns the shares', kinds: EQUITY, topics: ['who owns it', 'ownership', 'owners', 'shareholders', 'holders', 'institutions', 'institutional ownership', 'insider ownership', 'insiders'] },
  { id: 'ownership.insiders', tab: 'ownership', chapter: 'insiders', label: 'What insiders bought and sold', kinds: EQUITY, topics: ['insider trading', 'insider trades', 'insider buying', 'insider selling'] },
  { id: 'ownership.buybacks', tab: 'ownership', chapter: 'buybacks', label: 'Buybacks', kinds: EQUITY, topics: ['buyback', 'share repurchases', 'repurchased shares', 'buying back shares'] },
  { id: 'ownership.shares-outstanding', tab: 'ownership', chapter: 'shares-outstanding', label: 'Shares outstanding', kinds: EQUITY, topics: ['share count', 'number of shares', 'dilution', 'is it diluting', 'shares'] },
  { id: 'ownership.price-pays-for', tab: 'ownership', chapter: 'price-pays-for', label: 'What the price pays for', kinds: EQUITY, topics: ['enterprise value', 'capital structure', 'market value'] },
  { id: 'ownership.price-got-here', tab: 'ownership', chapter: 'price-got-here', label: 'How the price got here', kinds: EQUITY, topics: ['why did the price rise', 'why did the price fall', 'price by year', 'price change', 'why is it falling', 'why did it drop', 'why is it up', 'why is it down'] },

  { id: 'methodology.evidence', tab: 'methodology', chapter: 'evidence', label: 'Score, signal and technical readings', kinds: EQUITY, topics: ['methodology', 'score', 'research score', 'how the score works', 'what the score means', 'definitions'] },
  { id: 'methodology.relationships', tab: 'methodology', chapter: 'relationships', label: 'How relationships are measured', kinds: EQUITY, topics: ['relationship method', 'what correlation means'] },
  { id: 'methodology.data', tab: 'methodology', chapter: 'data', label: 'Data and timestamps', kinds: EQUITY, topics: ['data source', 'sources', 'where the data comes from', 'how fresh is the data'] },
  { id: 'methodology.coverage', tab: 'methodology', chapter: 'coverage', label: 'Coverage states', kinds: EQUITY, topics: ['coverage', 'missing data', 'being built'] },
  { id: 'methodology.limits', tab: 'methodology', chapter: 'limits', label: 'Limitations', kinds: EQUITY, topics: ['limits', 'caveats'] },
  { id: 'methodology.assets', tab: 'methodology', chapter: 'assets', label: 'Equities and funds', kinds: EQUITY, topics: ['etf or stock', 'how funds are read'] },
  { id: 'methodology.disclosures', tab: 'methodology', chapter: 'disclosures', label: 'Disclosures', kinds: EQUITY, topics: ['disclaimer', 'legal'] },
]
