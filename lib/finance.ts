import { collectPricePages } from './full-history'
import { cache } from 'react'
import { barDays, normalizeAdjustedHistory, type BarDays } from './price-basis'
import { BackendDataError, fetchBackendJson, fetchBackendResponse } from './backend'
import {
  normalizeOhlcPayload,
  STOCK_DAILY_OHLC_CACHE_KEY,
  type MarketResolution,
  type OhlcLoadResult,
} from './ohlc-data'
import { getCachedTickerSummary, type TickerPageSummary } from './ticker-data'
import { currencyUnit, priceLabel } from './currency'
import { convertedClosesFromHistory, convertedOhlcFromRows, type ConvertedClose } from './display-currency'
import type { OhlcPoint as ConvertedBar } from './ohlc-data'
import { writeAmount, writeDay, writeByUnit, type FigureCurrency } from './figure-unit'
import { amountCurrency } from './statement-reading'
import { marketCapCurrency } from './ticker-page-stats'

const FUNDAMENTALS_FRESH_MS = 6 * 60 * 60 * 1000
/** `period_days` maximum for ticker history and OHLC in finance-backend OpenAPI. */
export const BACKEND_HISTORY_PERIOD_DAYS_MAX = 25_000

export interface StockQuote {
  ticker: string
  name: string
  price: number
  change: number
  changePercent: number
  marketCap: string
}

export interface PricePoint extends BarDays {
  price_basis: 'adjusted'
  date: string
  close: number
}

export type { OhlcLoadResult, OhlcPoint } from './ohlc-data'

export interface TickerHolding {
  symbol: string
  name: string
  weightPercent: number | null
}

export interface TickerFinancialRow {
  label: string
  value: string
  /** What else the reported rows call the same figure. */
  alias?: string
}

export interface TickerSectorWeight {
  sector: string
  weightPercent: number | null
}

export interface TickerFundamentals {
  about: string | null
  aboutSource?: string | null
  aboutSourceName?: string | null
  aboutFetchedAt?: string | null
  marketCap: string | null
  snapshot: TickerFinancialRow[]
  holdings: TickerHolding[]
  sectorWeights: TickerSectorWeight[]
  exDividendDate: string | null
  /** The figures that the profile sends as fields with a name (`NAMED_FIGURES`). */
  named: TickerFinancialRow[]
  profile: TickerFinancialRow[]
  portfolio: TickerFinancialRow[]
  distributions: TickerFinancialRow[]
  risk: TickerFinancialRow[]
}

/**
 * The fields of the profile whose unit the contract of finance-backend fixes, with the list of rows that each belongs to.
 * They speak for a figure that no row gives. A number without a unit is no figure (`lib/figure-unit.ts`).
 * The four returns are not here: a stored answer can hold 2.5 for a rise of 250%. They come only by their rows.
 * The dividend yield has one known limit. In an answer built before the rows had units, a yield above 200% is stored as 2.5
 * too, and reads 2.50% until the summary is built again. It stays here because every yield of at most 200% is right.
 */
const NAMED_FIGURES = [
  { list: 'profile', field: 'trailingPe', unit: 'multiple', label: 'Trailing P/E' },
  { list: 'profile', field: 'totalAssets', unit: 'amount', label: 'Total Assets' },
  { list: 'profile', field: 'sharesOutstanding', unit: 'shares', label: 'Shares Outstanding' },
  { list: 'profile', field: 'beta', unit: 'multiple', label: 'Beta', alias: 'Beta 3Y' },
  { list: 'distributions', field: 'dividendRate', unit: 'amount', label: 'Dividend Rate' },
  { list: 'distributions', field: 'dividendYield', unit: 'percent', label: 'Dividend Yield' },
  { list: 'distributions', field: 'payoutRatio', unit: 'percent', label: 'Payout Ratio' },
  { list: 'risk', field: 'distanceFrom52wHighPct', unit: 'percent', label: 'Distance From 52W High' },
  { list: 'risk', field: 'distanceFrom52wLowPct', unit: 'percent', label: 'Distance From 52W Low' },
] as const

function normalizeTicker(ticker: string): string {
  return ticker.trim().toUpperCase()
}

function getRawNumber(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value
  if (typeof value === 'string') {
    const parsed = Number(value.replace(/[$%,]/g, '').trim())
    if (Number.isFinite(parsed)) return parsed
  }
  return null
}

function getString(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  return trimmed ? trimmed : null
}

function emptyFundamentals(): TickerFundamentals {
  return {
    about: null,
    marketCap: null,
    snapshot: [],
    holdings: [],
    sectorWeights: [],
    exDividendDate: null,
    named: [],
    profile: [],
    portfolio: [],
    distributions: [],
    risk: [],
  }
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== 'object') return null
  return value as Record<string, unknown>
}

function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : []
}

function hasMeaningfulFundamentalsData(fundamentals: TickerFundamentals): boolean {
  if (fundamentals.about || fundamentals.marketCap) return true
  if (fundamentals.holdings.length > 0 || fundamentals.sectorWeights.length > 0) return true
  if (fundamentals.exDividendDate || fundamentals.named.length > 0) return true
  if (
    fundamentals.profile.length > 0 ||
    fundamentals.portfolio.length > 0 ||
    fundamentals.distributions.length > 0 ||
    fundamentals.risk.length > 0
  ) {
    return true
  }
  return fundamentals.snapshot.length > 0
}

function buildPortfolioRows(
  holdings: TickerHolding[],
  sectorWeights: TickerSectorWeight[]
): TickerFinancialRow[] {
  const rows: TickerFinancialRow[] = []
  rows.push({ label: 'Number of Holdings', value: holdings.length.toLocaleString() })

  const top10 = holdings
    .slice()
    .sort((a, b) => (b.weightPercent ?? -1) - (a.weightPercent ?? -1))
    .slice(0, 10)
  const top10Concentration = top10.reduce((acc, item) => acc + (item.weightPercent ?? 0), 0)
  if (top10.length > 0) {
    rows.push({ label: 'Top 10 Concentration', value: `${top10Concentration.toFixed(2)}%` })
    const topHolding = top10[0]
    if (topHolding && topHolding.weightPercent !== null) {
      rows.push({
        label: 'Largest Position',
        value: `${topHolding.symbol} (${topHolding.weightPercent.toFixed(2)}%)`,
      })
    }
  }

  if (sectorWeights.length > 0) {
    rows.push({ label: 'Sector Exposures Available', value: `${sectorWeights.length}` })
    const dominantSector = sectorWeights
      .slice()
      .sort((a, b) => (b.weightPercent ?? -1) - (a.weightPercent ?? -1))[0]
    if (dominantSector && dominantSector.weightPercent !== null) {
      rows.push({
        label: 'Largest Sector',
        value: `${dominantSector.sector} (${dominantSector.weightPercent.toFixed(2)}%)`,
      })
    }
  }
  return rows
}

/** The identity of a figure, whatever its name is written like: `trailing_pe` and `Trailing P/E` are one. */
export function figureIdentity(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, '')
}

/** Whether one of `given` is the figure of `row`. */
export function isGiven(row: TickerFinancialRow, given: ReadonlySet<string>): boolean {
  return given.has(figureIdentity(row.label)) || (row.alias !== undefined && given.has(figureIdentity(row.alias)))
}

/** The labels of the money of a figure. The profile names none: an amount has the one of its own row in the summary. */
function figureCurrency(summary: TickerPageSummary, ticker: string, label: string): FigureCurrency {
  return {
    amount: amountCurrency(summary, new RegExp(`^${label.replace(/[^\w ]/g, '\\$&')}$`, 'i')),
    price: priceLabel(ticker, summary.asset?.currency),
  }
}

function writeText(label: string, text: string): string {
  if (figureIdentity(label) === 'currency') return currencyUnit(text)?.currency ?? text
  return writeDay(text) ?? text
}

/** The rows of a list of the profile that a reader can have: the texts, and each number that says its unit. */
function parseBackendFinancialRows(value: unknown, currencyOf: (label: string) => FigureCurrency): TickerFinancialRow[] {
  return asArray(value).flatMap((item) => {
    const row = asRecord(item)
    const label = getString(row?.label) ?? getString(row?.key)
    if (!row || !label) return []
    const text = getString(row.value)
    const written = typeof row.value === 'number' && Number.isFinite(row.value)
      ? writeByUnit(label, row.value, getString(row.unit), currencyOf(label))
      : text && writeText(label, text)
    return written ? [{ label, value: written }] : []
  })
}

function parseBackendHoldings(value: unknown): TickerHolding[] {
  return asArray(value)
    .map((item): TickerHolding | null => {
      const row = asRecord(item)
      if (!row) return null
      const symbol = getString(row.symbol) ?? getString(row.ticker)
      const name = getString(row.name) ?? getString(row.companyName) ?? symbol
      if (!symbol && !name) return null
      const weight = getRawNumber(row.weightPercent ?? row.weight ?? row.weight_pct)
      return {
        symbol: symbol ?? name ?? 'Unknown',
        name: name ?? symbol ?? 'Unknown',
        weightPercent: weight !== null ? Number(weight.toFixed(4)) : null,
      }
    })
    .filter((row): row is TickerHolding => row !== null)
}

function parseBackendSectorWeights(value: unknown): TickerSectorWeight[] {
  return asArray(value)
    .map((item): TickerSectorWeight | null => {
      const row = asRecord(item)
      if (!row) return null
      const sector = getString(row.sector) ?? getString(row.name)
      if (!sector) return null
      const weight = getRawNumber(row.weightPercent ?? row.weight ?? row.weight_pct)
      return {
        sector,
        weightPercent: weight !== null ? Number(weight.toFixed(4)) : null,
      }
    })
    .filter((row): row is TickerSectorWeight => row !== null)
}

function firstBackendRecord(...values: unknown[]): Record<string, unknown> | null {
  for (const value of values) {
    const record = asRecord(value)
    if (record) return record
  }
  return null
}

function firstBackendValue(record: Record<string, unknown>, keys: string[]): unknown {
  for (const key of keys) {
    if (record[key] !== undefined && record[key] !== null) return record[key]
  }
  return null
}

function ensureProfileIdentityRows(
  profileRows: TickerFinancialRow[],
  ticker: string,
  name: string | null,
  marketCap: string | null
): TickerFinancialRow[] {
  const rows = [...profileRows]
  if (!rows.some((row) => row.label === 'Symbol')) rows.unshift({ label: 'Symbol', value: ticker })
  if (name && !rows.some((row) => row.label === 'Name')) rows.splice(1, 0, { label: 'Name', value: name })
  if (marketCap && !rows.some((row) => row.label === 'Market Cap')) {
    rows.push({ label: 'Market Cap', value: marketCap })
  }
  return rows
}

function formatMarketCap(value: number | null, currency: string | null): string | null {
  return value === null || !Number.isFinite(value) ? null : writeAmount(value, currency)
}

function buildFallbackFundamentalsFromBackendSummary(
  summary: TickerPageSummary,
): TickerFundamentals {
  const fallback = emptyFundamentals()
  const capCurrency = marketCapCurrency(summary)
  const quoteMarketCapText =
    typeof summary.quote?.marketCapText === 'string' && summary.quote.marketCapText.trim()
      ? summary.quote.marketCapText
      : null
  fallback.marketCap =
    formatMarketCap(getRawNumber(quoteMarketCapText), capCurrency) ??
    quoteMarketCapText ??
    formatMarketCap(summary.fundamentalsSummary?.marketCap ?? null, capCurrency)
  fallback.profile = ensureProfileIdentityRows(
    [],
    summary.ticker,
    summary.quote?.name ?? null,
    fallback.marketCap
  )
  return fallback
}

function normalizeBackendProfilePayload(
  payload: unknown,
  summary: TickerPageSummary,
  ticker: string,
): TickerFundamentals | null {
  const record = firstBackendRecord(
    payload,
    asRecord(payload)?.profilePayload,
    asRecord(payload)?.fundamentals,
    asRecord(payload)?.tickerProfile
  )
  if (!record) return null

  const currencyOf = (label: string) => figureCurrency(summary, ticker, label)
  const holdings = parseBackendHoldings(record.holdings)
  const sectorWeights = parseBackendSectorWeights(record.sectorWeights ?? record.sector_weights)
  const marketCap = formatMarketCap(getRawNumber(firstBackendValue(record, ['marketCap', 'market_cap'])), marketCapCurrency(summary))
  const fields = { ...asRecord(record.price), ...record }
  const named = NAMED_FIGURES.flatMap(({ list, field, unit, ...row }) => {
    const value = fields[field]
    const written = typeof value === 'number' && Number.isFinite(value) ? writeByUnit(row.label, value, unit, currencyOf(row.label)) : null
    return written ? [{ list, row: { ...row, value: written } }] : []
  })
  const rowsOf = (list: (typeof NAMED_FIGURES)[number]['list']) => {
    const rows = parseBackendFinancialRows(record[list], currencyOf)
    const given = new Set(rows.map((row) => figureIdentity(row.label)))
    return [...rows, ...named.filter((figure) => figure.list === list && !isGiven(figure.row, given)).map((figure) => figure.row)]
  }
  const portfolioRows = parseBackendFinancialRows(record.portfolio, currencyOf)

  const fundamentals: TickerFundamentals = {
    aboutSource: getString(record.aboutSource),
    aboutSourceName: getString(record.aboutSourceName),
    aboutFetchedAt: getString(record.aboutFetchedAt),
    about:
      getString(record.about) ??
      getString(record.description) ??
      getString(record.longBusinessSummary) ??
      null,
    marketCap:
      marketCap ??
      (typeof summary?.quote?.marketCapText === 'string' && summary.quote.marketCapText.trim()
        ? summary.quote.marketCapText
        : null),
    snapshot: parseBackendFinancialRows(record.snapshot, currencyOf),
    holdings,
    sectorWeights,
    exDividendDate: writeDay(getString(record.exDividendDate)),
    named: named.map((figure) => figure.row),
    profile: ensureProfileIdentityRows(
      rowsOf('profile'),
      ticker,
      summary?.quote?.name ?? null,
      marketCap
    ),
    portfolio: portfolioRows.length > 0 ? portfolioRows : buildPortfolioRows(holdings, sectorWeights),
    distributions: rowsOf('distributions'),
    risk: rowsOf('risk'),
  }

  return fundamentals
}

async function fetchBackendTickerProfile(ticker: string): Promise<unknown | null> {
  try {
    return await fetchBackendJson<unknown>(`/v1/tickers/${encodeURIComponent(ticker)}/profile`, {
      context: 'backend.tickers.profile',
      init: {
        cache: 'no-store',
        next: {
          revalidate: FUNDAMENTALS_FRESH_MS / 1000,
          tags: [`ticker-profile:${ticker}`],
        },
      },
    })
  } catch (error) {
    if (error instanceof BackendDataError) {
      if (error.status !== 404 && error.status !== 422) {
        console.warn(`Backend profile unavailable for ${ticker}; using summary fundamentals only.`)
      }
      return null
    }
    throw error
  }
}

async function loadQuote(tickerRaw: string): Promise<StockQuote | null> {
  const ticker = normalizeTicker(tickerRaw)
  const summary = await getCachedTickerSummary(ticker)
  const quote = summary?.quote
  if (!quote) return null
  const price = typeof quote.price === 'number' ? quote.price : null
  if (price === null) return null
  return {
    ticker,
    name: typeof quote.name === 'string' && quote.name.trim() ? quote.name : ticker,
    price,
    change: typeof quote.change === 'number' ? quote.change : 0,
    changePercent: typeof quote.changePercent === 'number' ? quote.changePercent : 0,
    marketCap: typeof quote.marketCapText === 'string' && quote.marketCapText.trim() ? quote.marketCapText : 'N/A',
  }
}

// Request-scoped memoization: period and currency are separate cache arguments.
// In particular the daily currency request supplies both reported and converted bars.
const allPriceSeries = cache(async (ticker: string, resource: 'history' | 'ohlc', days: number, currency?: string) => {
  let requestedStart: string | null = null
  const resolutions: MarketResolution[] = []
  const rows = await collectPricePages(async (endDate) => {
    const query = new URLSearchParams({ period_days: String(days >= BACKEND_HISTORY_PERIOD_DAYS_MAX ? 0 : days) })
    if (currency) query.set('currency', currency)
    if (endDate) query.set('endDate', endDate)
    if (requestedStart) query.set('startDate', requestedStart)
    const response = await fetchBackendResponse(`/v1/tickers/${encodeURIComponent(ticker)}/${resource}?${query}`, { context: `backend.tickers.${resource}` })
    if (!response.ok) throw new BackendDataError(`backend.tickers.${resource}`, 'History unavailable', response.status)
    const header = response.headers.get('x-market-resolution')
    resolutions.push(header === 'daily' || header === 'weekly' ? header : null)
    const rows: unknown = await response.json()
    if (!Array.isArray(rows)) throw new Error('price_history_page_invalid')
    const link = response.headers.get('link')
    const target = link?.match(/<([^>]+)>;\s*rel="next"/)
    let nextEnd: string | null = null
    if (target) {
      const parsed = new URL(target[1], 'https://internal.invalid')
      if (parsed.pathname !== `/v1/tickers/${encodeURIComponent(ticker)}/${resource}`) throw new Error('price_history_link_invalid')
      const start = parsed.searchParams.get('startDate')
      if (start && (!/^\d{4}-\d{2}-\d{2}$/.test(start) || (requestedStart && requestedStart !== start))) throw new Error('price_history_link_invalid')
      if (start) requestedStart = start
      nextEnd = parsed.searchParams.get('endDate')
      if (!nextEnd) throw new Error('price_history_link_invalid')
    }
    return { rows, nextEnd }
  })
  // A missing/unknown header or mixed page resolutions must never claim daily data.
  const resolution = resolutions.every(value => value === resolutions[0]) ? resolutions[0] : null
  return { rows, resolution }
})

async function allPriceRows(ticker: string, resource: 'history' | 'ohlc', days: number, currency?: string): Promise<unknown[]> {
  return (await allPriceSeries(ticker, resource, days, currency)).rows
}

async function loadHistorical(tickerRaw: string, periodDays: number): Promise<PricePoint[]> {
  const ticker = normalizeTicker(tickerRaw)
  const safeDays = Number.isFinite(periodDays) && periodDays > 0
    ? Math.max(30, Math.min(periodDays, BACKEND_HISTORY_PERIOD_DAYS_MAX))
    : 0
  const payload = await allPriceRows(ticker, 'history', safeDays)
  return normalizeAdjustedHistory(payload)
}

async function loadOhlc(
  tickerRaw: string,
  periodDays: number,
  coverageExpectsPrices: boolean,
  requestCurrency?: string
): Promise<OhlcLoadResult> {
  const ticker = normalizeTicker(tickerRaw)
  const safeDays = Number.isFinite(periodDays) && periodDays > 0
    ? Math.max(30, Math.min(periodDays, BACKEND_HISTORY_PERIOD_DAYS_MAX))
    : 0
  const series = await allPriceSeries(ticker, 'ohlc', safeDays, requestCurrency)
  return {
    ...normalizeOhlcPayload(series.rows, { coverageExpectsPrices }),
    ...(safeDays === 365 ? { cacheKey: STOCK_DAILY_OHLC_CACHE_KEY } : {}),
    resolution: series.resolution,
  }
}

async function loadTickerFundamentals(tickerRaw: string): Promise<TickerFundamentals> {
  const ticker = normalizeTicker(tickerRaw)
  const summary = await getCachedTickerSummary(ticker)
  if (!summary) {
    return emptyFundamentals()
  }
  const embeddedProfile = normalizeBackendProfilePayload(summary.profile, summary, ticker)
  if (embeddedProfile && hasMeaningfulFundamentalsData(embeddedProfile)) {
    return embeddedProfile
  }

  const remoteProfilePayload = await fetchBackendTickerProfile(ticker)
  const remoteProfile = normalizeBackendProfilePayload(remoteProfilePayload, summary, ticker)
  if (remoteProfile && hasMeaningfulFundamentalsData(remoteProfile)) {
    return remoteProfile
  }

  return buildFallbackFundamentalsFromBackendSummary(summary)
}

export const getStockQuote = cache(async (ticker: string): Promise<StockQuote | null> => loadQuote(ticker))

export const getHistoricalData = cache(async (ticker: string, periodDays: number = 30): Promise<PricePoint[]> =>
    loadHistorical(ticker, periodDays))

export const getOhlcData = cache(async (
    ticker: string,
    periodDays: number = 0,
    coverageExpectsPrices: boolean = false,
    requestCurrency?: string
  ): Promise<OhlcLoadResult> => loadOhlc(ticker, periodDays, coverageExpectsPrices, requestCurrency))

export const getTickerFundamentals = cache(async (ticker: string): Promise<TickerFundamentals> => loadTickerFundamentals(ticker))

/**
 * The full history as reported, each close beside the backend's
 * conversion into `currency` (null for a day without a rate). For the price
 * chart's "Show in {currency}" view; nothing is converted here. `refused` when
 * the backend no longer lists the currency.
 */
export const getConvertedCloses = cache(async (
    tickerRaw: string,
    currency: string,
  ): Promise<{ points: ConvertedClose[]; refused: boolean }> => {
  const ticker = normalizeTicker(tickerRaw)
  try {
    const payload = await allPriceRows(ticker, 'history', 0, currency)
    return { points: convertedClosesFromHistory(payload, currency), refused: false }
  } catch (error) {
    if (error instanceof BackendDataError && error.status === 422) return { points: [], refused: true }
    throw error
  }
})

/**
 * Closes for a research tab, one a week when it asks for more than a year: in the
 * display currency when one is chosen (the backend's value on the day of each close;
 * a close without a rate is left out), else as reported. A currency the backend
 * stopped listing falls back to reported closes.
 */
export async function getClosesIn(ticker: string, periodDays: number, currency: string | null): Promise<{ points: PricePoint[]; currency: string | null }> {
  if (!currency) return { points: await getHistoricalData(ticker, periodDays), currency: null }
  const { points, refused } = await getConvertedCloses(ticker, currency)
  const converted = points.flatMap((point) => (point.converted === null ? [] : [{ ...barDays(point), date: point.date, close: point.converted, price_basis: point.price_basis }]))
  if (refused || converted.length < 2) return { points: await getHistoricalData(ticker, periodDays), currency: null }
  const since = new Date(Date.now() - periodDays * 86_400_000).toISOString().slice(0, 10)
  return { points: periodDays <= 0 || periodDays >= BACKEND_HISTORY_PERIOD_DAYS_MAX ? converted : converted.filter((point) => point.date >= since), currency }
}

/**
 * Available bars for the requested window in the display currency (the backend's conversion of
 * each price at its day's rate), for the charts only: candles and the expanded
 * chart. Days without a converted close are left out. Empty when the currency
 * is no longer listed. The technical readings use the reported bars.
 */
export const getConvertedOhlc = cache(async (tickerRaw: string, currency: string, periodDays = 0): Promise<ConvertedBar[]> => {
  const ticker = normalizeTicker(tickerRaw)
  try {
    const payload = await allPriceRows(ticker, 'ohlc', periodDays, currency)
    return convertedOhlcFromRows(payload, currency)
  } catch (error) {
    if (error instanceof BackendDataError && error.status === 422) return []
    throw error
  }
})
