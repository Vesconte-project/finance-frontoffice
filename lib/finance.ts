import { collectPricePages } from './full-history'
import { cache } from 'react'
import { normalizeAdjustedHistory } from './price-basis'
import { BackendDataError, fetchBackendJson, fetchBackendResponse } from './backend'
import {
  normalizeOhlcPayload,
  STOCK_DAILY_OHLC_CACHE_KEY,
  type MarketResolution,
  type OhlcLoadResult,
} from './ohlc-data'
import { getCachedTickerSummary, type TickerPageSummary } from './ticker-data'
import { currencyUnit, formatCompactMoney, formatMoney, normalizeMoneyValue } from './currency'
import { convertedClosesFromHistory, convertedOhlcFromRows, type ConvertedClose } from './display-currency'
import type { OhlcPoint as ConvertedBar } from './ohlc-data'
import { dividendText, isYearsDividend } from './dividend'
import { formatFullDay } from './format-date'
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

export interface PricePoint {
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
}

export interface TickerSectorWeight {
  sector: string
  weightPercent: number | null
}

export interface TickerFundamentals {
  about: string | null
  aboutSource?: string | null
  aboutFetchedAt?: string | null
  marketCap: string | null
  snapshot: TickerFinancialRow[]
  holdings: TickerHolding[]
  sectorWeights: TickerSectorWeight[]
  dividendRate: string | null
  dividendYield: string | null
  exDividendDate: string | null
  payoutRatio: string | null
  profile: TickerFinancialRow[]
  portfolio: TickerFinancialRow[]
  distributions: TickerFinancialRow[]
  risk: TickerFinancialRow[]
}

interface FormattedValue {
  raw?: number | string | null
  fmt?: string | null
  longFmt?: string | null
}


function normalizeTicker(ticker: string): string {
  return ticker.trim().toUpperCase()
}

function readFormattedValue(value: unknown): FormattedValue | null {
  if (!value || typeof value !== 'object') return null
  return value as FormattedValue
}

function getRawNumber(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value
  if (typeof value === 'string') {
    const parsed = Number(value.replace(/[$%,]/g, '').trim())
    if (Number.isFinite(parsed)) return parsed
  }
  const formattedValue = readFormattedValue(value)
  if (!formattedValue) return null
  const raw = formattedValue.raw
  if (typeof raw === 'number' && Number.isFinite(raw)) return raw
  if (typeof raw === 'string') {
    const parsed = Number(raw.replace(/[$%,]/g, '').trim())
    if (Number.isFinite(parsed)) return parsed
  }
  return null
}

function getDisplayValue(value: unknown): string | null {
  if (typeof value === 'string' && value.trim()) return value.trim()
  if (typeof value === 'number' && Number.isFinite(value)) return value.toLocaleString()
  const formattedValue = readFormattedValue(value)
  if (!formattedValue) return null
  if (typeof formattedValue.fmt === 'string' && formattedValue.fmt.trim()) return formattedValue.fmt.trim()
  if (typeof formattedValue.longFmt === 'string' && formattedValue.longFmt.trim()) {
    return formattedValue.longFmt.trim()
  }
  const raw = formattedValue.raw
  if (typeof raw === 'string' && raw.trim()) return raw.trim()
  if (typeof raw === 'number' && Number.isFinite(raw)) return raw.toLocaleString()
  return null
}

function formatUnixDateDisplay(rawSeconds: number | null): string | null {
  if (rawSeconds === null || !Number.isFinite(rawSeconds)) return null
  return formatFullDay(rawSeconds * 1000)
}

function formatCurrencyCompact(raw: number | null): string | null {
  if (raw === null || !Number.isFinite(raw)) return null
  if (raw >= 1e12) return `${(raw / 1e12).toFixed(2)}T`
  if (raw >= 1e9) return `${(raw / 1e9).toFixed(2)}B`
  if (raw >= 1e6) return `${(raw / 1e6).toFixed(2)}M`
  return raw.toLocaleString()
}

function formatDollarCompact(raw: number | null): string | null {
  const compact = formatCurrencyCompact(raw)
  if (!compact) return null
  return compact.startsWith('$') ? compact : `$${compact}`
}

function formatNumberCompact(raw: number | null): string | null {
  if (raw === null || !Number.isFinite(raw)) return null
  if (raw >= 1e12) return `${(raw / 1e12).toFixed(2)}T`
  if (raw >= 1e9) return `${(raw / 1e9).toFixed(2)}B`
  if (raw >= 1e6) return `${(raw / 1e6).toFixed(2)}M`
  if (raw >= 1e3) return `${(raw / 1e3).toFixed(2)}K`
  return raw.toLocaleString()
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
    dividendRate: null,
    dividendYield: null,
    exDividendDate: null,
    payoutRatio: null,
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
  if (
    fundamentals.dividendRate ||
    fundamentals.dividendYield ||
    fundamentals.exDividendDate ||
    fundamentals.payoutRatio
  ) {
    return true
  }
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

function formatBackendPercent(raw: number | null): string | null {
  if (raw === null || !Number.isFinite(raw)) return null
  return `${raw.toFixed(2)}%`
}

function formatBackendMoney(raw: number | null, currency: string | null): string | null {
  if (raw === null || !Number.isFinite(raw)) return null
  if (Math.abs(normalizeMoneyValue(raw, currency).value) < 1000) return formatMoney(raw, currency)
  return currencyUnit(currency)?.currency === 'USD' ? formatDollarCompact(raw) : formatCompactMoney(raw, currency)
}

function formatBackendDate(value: unknown): string | null {
  const direct = getString(value)
  if (direct) {
    return formatFullDay(direct) ?? direct
  }

  const numeric = getRawNumber(value)
  if (numeric === null) return null
  if (numeric > 10_000_000_000) return new Date(numeric).toISOString().slice(0, 10)
  return formatUnixDateDisplay(numeric)
}

/** `currencyOf` answers with the currency label of the amount that the pattern names. */
function formatBackendRowValue(label: string, value: unknown, currencyOf: (pattern: RegExp) => string | null): string | null {
  const raw = getRawNumber(value)
  return raw !== null && isYearsDividend(label)
    ? dividendText(raw, (paid) => writeBackendRowValue(label, paid, currencyOf))
    : writeBackendRowValue(label, value, currencyOf)
}

function writeBackendRowValue(label: string, value: unknown, currencyOf: (pattern: RegExp) => string | null): string | null {
  const display = getDisplayValue(value)
  const raw = getRawNumber(value)
  const normalized = label.toLowerCase()

  if (/date|inception/.test(normalized)) return formatBackendDate(value)
  if (/yield|ratio|return|distance|expense|turnover|percent|pct/.test(normalized)) {
    return display?.includes('%') ? display : formatBackendPercent(raw)
  }
  if (normalized === 'currency') return currencyUnit(display)?.currency ?? display
  const amount = normalized.match(/market cap|assets|dividend rate|annual dividend/)
  if (amount) return formatBackendMoney(raw, currencyOf(new RegExp(amount[0], 'i'))) ?? display
  if (/shares|holdings|exposures/.test(normalized)) {
    return raw !== null ? formatNumberCompact(raw) : display
  }
  if (/high|low|price|p\/e|pe|beta/.test(normalized)) {
    return raw !== null ? raw.toFixed(2) : display
  }

  return display
}

function parseBackendFinancialRows(value: unknown, currencyOf: (pattern: RegExp) => string | null): TickerFinancialRow[] {
  return asArray(value)
    .map((item): TickerFinancialRow | null => {
      const row = asRecord(item)
      if (!row) return null
      const label = getString(row.label) ?? getString(row.key)
      if (!label) return null
      const rowValue = formatBackendRowValue(label, row.value, currencyOf)
      if (!rowValue) return null
      return { label, value: rowValue }
    })
    .filter((row): row is TickerFinancialRow => row !== null)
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

function buildFallbackFundamentalsFromBackendSummary(
  summary: TickerPageSummary,
): TickerFundamentals {
  const fallback = emptyFundamentals()
  const rows = Array.isArray(summary.latestFundamentals) ? summary.latestFundamentals : []
  fallback.snapshot = rows
    .map((row) => {
      const label = typeof row?.metricLabel === 'string' && row.metricLabel.trim() ? row.metricLabel : null
      const valueDisplay = typeof row?.valueDisplay === 'string' && row.valueDisplay.trim() ? row.valueDisplay : null
      const valueNumber = typeof row?.valueNumber === 'number' && Number.isFinite(row.valueNumber) ? row.valueNumber : null
      // A metric with no figure is left out rather than drawn as a dash.
      if (!label || row.emptyReason) return null
      const value = formatBackendRowValue(label, valueDisplay ?? valueNumber, () => row.currency ?? null) ?? (valueNumber !== null ? String(valueNumber) : null)
      return value === null ? null : { label, value }
    })
    .filter((row): row is TickerFinancialRow => row !== null)
    .slice(0, 10)

  const capCurrency = marketCapCurrency(summary)
  const quoteMarketCapText =
    typeof summary.quote?.marketCapText === 'string' && summary.quote.marketCapText.trim()
      ? summary.quote.marketCapText
      : null
  fallback.marketCap =
    formatBackendMoney(getRawNumber(quoteMarketCapText), capCurrency) ??
    quoteMarketCapText ??
    formatBackendMoney(summary.fundamentalsSummary?.marketCap ?? null, capCurrency)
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

  // The profile names no currency: each amount is written in the one of its own row in the summary.
  const currencyOf = (pattern: RegExp) => amountCurrency(summary, pattern)
  const holdings = parseBackendHoldings(record.holdings)
  const sectorWeights = parseBackendSectorWeights(record.sectorWeights ?? record.sector_weights)
  const marketCap = formatBackendMoney(getRawNumber(firstBackendValue(record, ['marketCap', 'market_cap'])), marketCapCurrency(summary))
  const dividendRate = formatBackendRowValue('Dividend Rate', firstBackendValue(record, ['dividendRate', 'dividend_rate']), currencyOf)
  const dividendYield = formatBackendRowValue('Dividend Yield', firstBackendValue(record, ['dividendYield', 'dividend_yield']), currencyOf)
  const exDividendDate = formatBackendDate(firstBackendValue(record, ['exDividendDate', 'ex_dividend_date']))
  const payoutRatio = formatBackendPercent(getRawNumber(firstBackendValue(record, ['payoutRatio', 'payout_ratio'])))
  const profileRows = parseBackendFinancialRows(record.profile, currencyOf)
  const portfolioRows = parseBackendFinancialRows(record.portfolio, currencyOf)
  const distributions = parseBackendFinancialRows(record.distributions, currencyOf)
  const risk = parseBackendFinancialRows(record.risk, currencyOf)

  const fundamentals: TickerFundamentals = {
    aboutSource: getString(record.aboutSource),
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
    dividendRate,
    dividendYield,
    exDividendDate,
    payoutRatio,
    profile: ensureProfileIdentityRows(
      profileRows,
      ticker,
      summary?.quote?.name ?? null,
      marketCap
    ),
    portfolio: portfolioRows.length > 0 ? portfolioRows : buildPortfolioRows(holdings, sectorWeights),
    distributions,
    risk,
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
 * The full daily history as reported, each close beside the backend's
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
 * Daily closes for a research tab: in the display currency when one is chosen
 * (the backend's value of each day; days without a rate are left out), else as
 * reported. A currency the backend stopped listing falls back to reported closes.
 */
export async function getClosesIn(ticker: string, periodDays: number, currency: string | null): Promise<{ points: PricePoint[]; currency: string | null }> {
  if (!currency) return { points: await getHistoricalData(ticker, periodDays), currency: null }
  const { points, refused } = await getConvertedCloses(ticker, currency)
  const converted = points.flatMap((point) => (point.converted === null ? [] : [{ date: point.date, close: point.converted, price_basis: point.price_basis }]))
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
