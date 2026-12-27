import 'server-only'

import { currencyUnit, priceLabel } from '@/lib/currency'
import { localizeSummary } from '@/lib/display-currency'
import { writeDay, writeByUnit } from '@/lib/figure-unit'
import {
  figureIdentity,
  getTickerFundamentals,
  isGiven,
  type TickerFinancialRow,
  type TickerFundamentals,
} from '@/lib/finance'
import {
  getTickerPageSummary,
  type LatestFundamentalsRow,
  type TickerPageSummary,
} from '@/lib/ticker-data'
import { amountCurrency, currentEmptyReasonText } from '@/lib/statement-reading'
import { resolveStockAsset, type StockAssetKind } from '@/lib/stock-asset-kind'

export type ResearchAssetKind = StockAssetKind

export type ResearchMetric = {
  key: string
  label: string
  /** Null for a metric that has no figure now. */
  value: string | null
  /** Why it has none, in the reader's words. */
  reason: string | null
  period: string | null
  unit: string | null
}

export type ResearchTheme = {
  key: string
  label: string
  metrics: ResearchMetric[]
}

export type StockResearchData = {
  ticker: string
  name: string
  kind: ResearchAssetKind
  /**
   * The label of the listing's prices (`priceLabel`), letter for letter (GBp). It is the unit of
   * the reported prices and of nothing else: every company amount carries its own.
   */
  listingCurrency: string | null
  /**
   * The label of the revenue the company reports. Revenue estimates and actuals carry no label of
   * their own and the backend never converts them: they are written in this one.
   */
  revenueCurrency: string | null
  /** The display currency the page was asked for and shows, or null. */
  displayCurrency: string | null
  summary: TickerPageSummary
  fundamentals: TickerFundamentals
  description: string | null
  profileFacts: TickerFinancialRow[]
  identifiers: TickerFinancialRow[]
  themes: ResearchTheme[]
  coverageLabel: 'Available' | 'Partial coverage'
}

function normalizeLabel(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
}

// Acronyms arrive as snake_case keys that have been title-cased upstream, so
// the page showed `Eps` and `Ebitda`. Repaired word-wise rather than by
// rewriting whole labels, so a label the backend spells properly is untouched.
const ACRONYMS = new Map(
  ['eps', 'ebitda', 'ebit', 'roe', 'roa', 'roic', 'roce', 'pe', 'peg', 'ev', 'fcf', 'nav', 'aum', 'ttm', 'yoy', 'usd']
    .map((word) => [word, word.toUpperCase()]),
)

function repairLabel(value: string): string {
  return value
    .split(' ')
    .map((word) => ACRONYMS.get(word.toLowerCase()) ?? word)
    .join(' ')
}

/** A source that writes a dash for a missing figure: the figure is missing, not a value. */
const DASH_ONLY = /^\s*[—–-]\s*$/

/**
 * One metric for each row, also for a row without a figure: nothing else then speaks for that metric. A
 * number without a unit is not known to be anything, so its row says nothing and a field with a name can.
 * The only text here that a reader can use is a day.
 */
function latestMetrics(rows: LatestFundamentalsRow[], priceCurrency: string | null): ResearchMetric[] {
  const seen = new Set<string>()
  return rows.flatMap((row) => {
    const name = row.metric || row.metricLabel
    const key = normalizeLabel(name)
    const identity = figureIdentity(name)
    if (!key || seen.has(identity)) return []
    const number = row.emptyReason || row.valueNumber === null || !Number.isFinite(row.valueNumber) ? null : row.valueNumber
    const value = number === null ? writeDay(row.emptyReason ? null : row.valueDisplay)
      : writeByUnit(name, number, row.unit, { amount: row.currency ?? null, price: priceCurrency })
    if (number !== null && value === null) return []
    seen.add(identity)
    return [{
      key,
      label: repairLabel(row.metricLabel || row.metric),
      value,
      reason: currentEmptyReasonText(row.emptyReason),
      period: row.periodEnd,
      unit: row.unit,
    }]
  })
}

function appendFormattedRows(metrics: ResearchMetric[], rows: TickerFinancialRow[]): ResearchMetric[] {
  const seen = new Set(metrics.map((row) => figureIdentity(row.key)))
  const next = [...metrics]
  for (const row of rows) {
    const key = normalizeLabel(row.label)
    if (!key || isGiven(row, seen) || !row.value || DASH_ONLY.test(row.value)) continue
    seen.add(figureIdentity(row.label))
    next.push({ key, label: repairLabel(row.label), value: row.value, reason: null, period: null, unit: null })
  }
  return next
}

function buildThemes(
  kind: ResearchAssetKind,
  latestRows: LatestFundamentalsRow[],
  fundamentals: TickerFundamentals,
  priceCurrency: string | null,
): ResearchTheme[] {
  let metrics = latestMetrics(latestRows, priceCurrency)
  metrics = appendFormattedRows(metrics, fundamentals.snapshot)
  metrics = appendFormattedRows(metrics, fundamentals.portfolio)
  metrics = appendFormattedRows(metrics, fundamentals.distributions)
  metrics = appendFormattedRows(metrics, fundamentals.risk)
  metrics = appendFormattedRows(metrics, fundamentals.named)
  if (fundamentals.exDividendDate) metrics = appendFormattedRows(metrics, [{ label: 'Ex-dividend date', value: fundamentals.exDividendDate }])

  metrics = metrics.filter((metric) => {
    if (metric.value === null && metric.reason === null) return false
    const label = normalizeLabel(`${metric.key} ${metric.label}`)
    if (/(day high|day low|52w high|52w low|52 week|distance from|return 1d|return 1m|return 3m|return 1y|last price|volume)/.test(label)) {
      return false
    }
    if (kind === 'equity' && /(number of holdings|shares outstanding|beta)/.test(label)) return false
    return true
  })

  const definitions = kind === 'fund'
    ? [
        { key: 'portfolio', label: 'Portfolio', matcher: /(holding|portfolio|asset|fund family|category|inception)/i },
        { key: 'exposure', label: 'Exposure', matcher: /(sector|industry|geograph|country|exposure|concentration)/i },
        { key: 'valuation', label: 'Valuation', matcher: /(valuation|price.*book|price.*sales|\bp(?:\/| )?e\b|trailing pe|forward pe|multiple|market cap|net asset)/i },
        { key: 'distributions', label: 'Distributions', matcher: /(distribution|dividend|yield|payout|ex date)/i },
        { key: 'risk', label: 'Risk', matcher: /(risk|beta|volatility|drawdown|turnover|expense|duration)/i },
      ]
    : [
        { key: 'valuation', label: 'Valuation', matcher: /(market cap|enterprise|valuation|price.*book|price.*sales|\bp(?:\/| )?e\b|trailing pe|forward pe|multiple)/i },
        { key: 'growth', label: 'Growth', matcher: /(growth|revenue|sales|earnings|eps|net income|cash flow)/i },
        { key: 'profitability', label: 'Profitability', matcher: /(margin|profit|ebitda|operating income|return on|roe|roa)/i },
        { key: 'financial-health', label: 'Financial health', matcher: /(cash|debt|asset|liabilit|equity|liquidity|current ratio|quick ratio|solvency)/i },
        { key: 'shareholder-return', label: 'Shareholder return', matcher: /(dividend|distribution|yield|payout|ex date|buyback)/i },
      ]

  const claimed = new Set<string>()
  const themes = definitions.map((definition) => {
    const matching = metrics.filter((metric) => {
      if (claimed.has(metric.key) || !definition.matcher.test(`${metric.key} ${metric.label}`)) return false
      claimed.add(metric.key)
      return true
    })
    return { key: definition.key, label: definition.label, metrics: matching }
  })

  const other = metrics.filter((metric) => !claimed.has(metric.key))
  if (other.length > 0) themes.push({ key: 'other', label: kind === 'fund' ? 'Fund details' : 'Additional evidence', metrics: other })
  return themes
}

function splitProfileRows(rows: TickerFinancialRow[]): {
  profileFacts: TickerFinancialRow[]
  identifiers: TickerFinancialRow[]
} {
  const identity = /^(symbol|ticker|name|company name|market cap)$/i
  const identifier = /(isin|cusip|sedol|figi|lei|identifier)/i
  const profileFacts: TickerFinancialRow[] = []
  const identifiers: TickerFinancialRow[] = []
  for (const row of rows) {
    if (identity.test(row.label)) continue
    if (identifier.test(row.label)) identifiers.push(row)
    else profileFacts.push(row)
  }
  return { profileFacts, identifiers }
}

/** Total revenue only: a growth or a margin row is not an amount. */
const REVENUE_ROW = /^((latest|total) )?revenue( latest)?$/i

/**
 * The summary in the display currency when every amount it holds converts
 * (`localizeSummary`); otherwise as reported. Earnings stay as reported.
 */
async function summaryIn(ticker: string, displayCurrency: string | null) {
  const raw = displayCurrency ? await getTickerPageSummary(ticker, displayCurrency) : await getTickerPageSummary(ticker)
  // Read before conversion: a converted summary's rows carry the display currency.
  const listingCurrency = priceLabel(ticker, raw.asset?.currency)
  const revenueCurrency = amountCurrency(raw, REVENUE_ROW)
  const { summary, converted } = displayCurrency && displayCurrency !== currencyUnit(listingCurrency)?.currency
    ? localizeSummary(raw, displayCurrency)
    : { summary: raw, converted: false }
  return { summary, listingCurrency, revenueCurrency, displayCurrency: converted ? displayCurrency : null }
}

export async function getStockResearchData(tickerRaw: string, displayCurrency: string | null = null): Promise<StockResearchData> {
  const ticker = tickerRaw.trim().toUpperCase()
  const [{ summary, ...currencies }, fundamentals] = await Promise.all([
    summaryIn(ticker, displayCurrency),
    getTickerFundamentals(ticker),
  ])
  const name = summary.quote?.name?.trim() || ticker
  const kind = resolveStockAsset({
    assetType: summary.asset?.assetType,
    ticker,
    name,
    latestFundamentals: summary.latestFundamentals,
  }).kind
  const { profileFacts, identifiers } = splitProfileRows(fundamentals.profile)
  const hasProfileEvidence = Boolean(
    fundamentals.about ||
      profileFacts.length ||
      fundamentals.holdings.length ||
      fundamentals.sectorWeights.length,
  )

  return {
    ticker,
    name,
    kind,
    ...currencies,
    summary,
    fundamentals,
    description: fundamentals.about,
    profileFacts,
    identifiers,
    themes: buildThemes(kind, summary.latestFundamentals, fundamentals, currencies.listingCurrency),
    coverageLabel:
      summary.coverage.hasFundamentals && hasProfileEvidence && Boolean(fundamentals.about)
        ? 'Available'
        : 'Partial coverage',
  }
}


export type StockResearchIdentity = Pick<StockResearchData, 'ticker' | 'name' | 'kind' | 'listingCurrency' | 'revenueCurrency' | 'displayCurrency' | 'summary'>

export async function getStockResearchIdentity(tickerRaw: string, displayCurrency: string | null = null): Promise<StockResearchIdentity> {
  const ticker = tickerRaw.trim().toUpperCase()
  const { summary, ...currencies } = await summaryIn(ticker, displayCurrency)
  const name = summary.quote?.name?.trim() || ticker
  const kind = resolveStockAsset({ assetType: summary.asset?.assetType, ticker, name, latestFundamentals: summary.latestFundamentals }).kind
  return {
    ticker,
    summary,
    name,
    kind,
    ...currencies,
  }
}
