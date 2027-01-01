import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { Script } from 'node:vm'
import ts from 'typescript'
import * as React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { moment } from '../e2e/fixtures/when.mjs'

/* Runs the company page's own tabs with the backend's answers in their place, and reads the figures they draw. */

const packages = createRequire(import.meta.url)
const DAY_MS = 86_400_000
const day = (offset) => new Date(Date.now() - offset * DAY_MS).toISOString().slice(0, 10)
const isWeekday = (date) => ![0, 6].includes(new Date(`${date}T00:00:00Z`).getUTCDay())
const SCORE = { hasScorecard: true, hasRealScorecard: true, readiness: 'scorecard_ready', source: 'v2_product_scorecards', overall: { score: 61, grade: 'B', label: 'Solid mix' }, axes: [] }

/**
 * What the backend answers for a listing whose quote and every close are `price`, in the unit of its
 * label `listing`. `market` labels the market value and `accounts` the reported figures, each on its
 * own row, as the backend sends them. Asked in another currency, a price carries its value at `rate`
 * and a company amount at `companyRate`, but the closes only when `closesConvert`. An amount without
 * a label is never converted. `more` changes the reported rows and the profile before they are sent.
 * `multiples` holds, by metric, the observations of a valuation multiple. Without `units` the answer is
 * one from before every row of the summary said its unit: only a derived row, as net cash, had one.
 */
function backend({ ticker, listing, market, accounts, price, dividend, rate, companyRate = rate, closesConvert, state, assetType = 'equity', more = (summary) => summary, multiples = {}, units = true }) {
  const bars = Array.from({ length: 800 }, (_, index) => day(800 - index)).filter(isWeekday)
  const exDate = bars.at(-30)
  const money = (field, value, label, into, by, price_basis = null) => {
    if (!into) return {}
    const converted = label && by ? { value: value * by, currency: into, rate: by, rateDate: null } : null
    return { money: { [field]: { value, currency: null, price_basis, converted, unconvertedReason: converted ? null : label ? 'no_rate' : 'currency_unknown' } } }
  }
  const rows = (list) => ({ available: true, reason: null, symbol: ticker, count: list.length, truncated: false, rows: list })
  const row = (metric, metricLabel, valueNumber, currency, into) => ({
    ticker, metric, metricLabel, valueNumber, valueDisplay: null, unit: (units || metric === 'net_cash') && valueNumber !== null ? 'amount' : null, currency, periodEnd: '2025-12-31', asOf: '2025-12-31',
    ...money('valueNumber', valueNumber, currency, into, companyRate),
  })
  const answers = {
    summary: (into) => more({
      ticker, lifecycle_state: state ?? 'active', suspension_reason: state ? 'provider_unavailable' : null,
      suspended_at: state ? `${day(3)}T12:00:00Z` : null, review_by: null, lifecycle_revision: 'synthetic',
      asset: { assetType, currency: listing, exchange: 'LSE', exchangeMic: null, region: null },
      quote: { ticker, name: 'Qa Quoted plc', price, change: price / 100, changePercent: 1, marketCapText: '5000000000', price_basis: 'raw', asOf: day(1), ...money('price', price, listing, into, rate, 'raw') },
      marketStats: null,
      coverage: { ticker, hasMarketData: true, hasPrices: true, hasFundamentals: true, firstPriceDate: bars[0], lastPriceDate: bars.at(-1) },
      // The block has the label of the accounts. It is not the one of a price, nor of an amount with a row of its own.
      fundamentalsSummary: { ticker, marketCap: 5e9, trailingPe: 11, currency: accounts, periodEnd: '2025-12-31', ...money('marketCap', 5e9, market, into, companyRate) },
      latestFundamentals: [
        row('market_cap', 'Market Cap', 5e9, market, into), row('net_cash', 'Net Cash', 2e9, accounts, into), row('revenue', 'Revenue', 7e9, accounts, into),
        row('total_assets', 'Total Assets', 6e9, accounts, into), row('dividend_rate', 'Dividend Rate', ...dividend, into), { ...row('payout_ratio_provenance', 'Payout Ratio Provenance', null, 'XXX'), valueDisplay: '{"validation_status": "reported"}' },
      ],
      nextEarnings: { ticker, earningsDate: day(-20), fiscalPeriod: null, epsEstimate: null, revenueEstimate: 4e9, asOf: null },
      earningsHistory: [1, 2].map((quarter) => ({
        ticker, earningsDate: day(90 * quarter), fiscalPeriod: `Q${quarter} 2025`, epsActual: 1, epsEstimate: 1, epsSurprisePct: 0, revenueActual: 4e9, revenueEstimate: 4e9, revenueSurprisePct: 0,
      })),
      scorecard: SCORE,
      profile: {
        ticker, about: 'A synthetic company.', marketCap: 5e9, totalAssets: 6e9, dividendRate: dividend[0], snapshot: [], holdings: [], sectorWeights: [], portfolio: [], risk: [],
        profile: [
          { key: 'currency', label: 'Currency', value: listing, unit: null },
          { key: 'total_assets', label: 'Total Assets', value: 6e9, unit: units ? 'amount' : null, ...money('value', 6e9, accounts, into, companyRate) },
        ],
        distributions: [{ key: 'dividend_rate', label: 'Dividend Rate', value: dividend[0], unit: units ? 'amount' : null }],
        ...money('marketCap', 5e9, market, into, companyRate),
      },
    }),
    history: (into) => bars.map((date) => ({ date, close: price, price_basis: 'adjusted', ...money('close', price, listing, into, closesConvert && rate, 'adjusted') })),
    ohlc: () => bars.map((date) => ({ date, open: price, high: price, low: price, close: price, volume: 10, price_basis: 'adjusted' })),
    'financial-statements': () => rows([
      { lineItemId: 'revenue', displayLabel: 'Revenue', source: 'reported', value: 7e9, currency: accounts, periodType: 'annual', fiscalYear: 2025, periodEnd: '2025-12-31' },
    ]),
    events: () => rows([{ domain: 'corporateActions', eventId: 'dividend', symbol: ticker, eventType: 'cash_dividend', title: 'Dividend', classification: 'declared', occursAt: exDate, occursAtRole: 'ex_date', knownAt: `${exDate}T00:00:00Z`, ...moment('ex_dividend', exDate, 'out') }]),
    'corporate-actions': () => rows([{ eventId: 'dividend', symbol: ticker, actionType: 'dividend', exDate, cashAmount: dividend[0], currency: dividend[1] }]),
    disclosures: () => rows([]),
    'market-metrics': (_, metric) => rows((multiples[metric] ?? []).map(([daysAgo, value, emptyReason]) => ({
      symbol: ticker, metric, value, currency: null, observationDate: day(daysAgo), knownAt: `${day(daysAgo)}T21:00:00Z`, dataQualityFlags: emptyReason ? { emptyReason } : {},
    }))),
  }
  class BackendDataError extends Error {
    constructor(context, message, status) { super(message); this.status = status }
  }
  const read = (url) => {
    if (url.startsWith('/v1/currencies')) return { available: true, reason: null, pivot: 'USD', currencies: [{ code: 'USD' }, { code: 'GBP' }] }
    const { pathname, searchParams } = new URL(url, 'https://backend.invalid')
    const answer = answers[pathname.split('/')[4]]
    if (!answer) throw new BackendDataError('test', `not answered: ${pathname}`, 404)
    return answer(searchParams.get('currency'), searchParams.get('metric'))
  }
  return {
    BackendDataError,
    fetchBackendJson: async (url) => read(url),
    fetchBackendResponse: async (url) => Response.json(read(url), { headers: { 'x-market-resolution': 'daily' } }),
  }
}

const scripts = new Map()

/** A module of the site, compiled once for every listing. */
function script(file) {
  if (!scripts.has(file)) {
    const { outputText } = ts.transpileModule(readFileSync(file, 'utf8'), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true, target: ts.ScriptTarget.ES2022 },
    })
    scripts.set(file, new Script(outputText, { filename: file }))
  }
  return scripts.get(file)
}

/** The site's own modules over those answers. A stand-in is only what needs a window, a session or another read. */
function site(answers) {
  const loaded = new Map()
  const standins = {
    'server-only': {},
    react: { ...React, cache: (read) => read },
    'next/headers': { headers: async () => new Headers() },
    'next/link': { default: ({ href, className, children }) => React.createElement('a', { href, className }, children) },
    'next/dynamic': { default: () => () => null },
    'next/navigation': { usePathname: () => '/', useRouter: () => ({}), useSearchParams: () => new URLSearchParams() },
    'lib/backend.ts': answers,
    'lib/surface-access.ts': { surfaceAccess: async () => ({ state: 'closed' }) },
    'lib/billing.ts': { getViewerAccess: async () => null },
    'lib/atlas.ts': { getAtlasCompany: async () => ({ status: 'unavailable' }) },
    'lib/auth.ts': { getViewerUserId: async () => null },
    'lib/watchlist.ts': { isTickerInWatchlist: async () => false },
    'lib/platform-client.ts': { isAccountClosing: () => false },
    'lib/read-client.ts': { browserRead: () => new Promise(() => {}) },
    'components/motion/ScrollRuntime.tsx': { useScrollRuntime: () => ({ runtime: {}, reducedMotion: true }) },
    'components/charts/ChartContainer.tsx': { default: ({ children }) => children({ width: 900, height: 320 }) },
    // The timeline writes the facts of the event a reader chooses, beside the next results; here, of every event.
    'components/stocks/events/EventTimeline.tsx': { default: ({ details, side }) => React.createElement('div', null, Object.values(details).flatMap(({ facts }) => facts).map(({ label, value }) => `[${label}: ${value}]`).join(''), side) },
  }
  const load = (file) => {
    if (Object.hasOwn(standins, file)) return { __esModule: true, ...standins[file] }
    if (loaded.has(file)) return loaded.get(file)
    const exports = {}
    loaded.set(file, exports)
    const require = (name) => {
      if (Object.hasOwn(standins, name)) return { __esModule: true, ...standins[name] }
      if (!/^(@|\.+)\//.test(name)) return packages(name)
      const base = name.startsWith('@/') ? name.slice(2) : path.join(path.dirname(file), name)
      if (base.endsWith('.module.css')) return new Proxy({}, { get: (_, key) => (key === '__esModule' ? undefined : String(key)) })
      if (base.endsWith('.json')) return JSON.parse(readFileSync(base, 'utf8'))
      return load([`${base}.tsx`, `${base}.ts`].find((candidate) => existsSync(candidate)) ?? assert.fail(`${file} imports ${name}`))
    }
    script(file).runInNewContext({ exports, require, crypto, URL, URLSearchParams, Headers, Response, Date, setTimeout, clearTimeout,
      console: { info() {}, warn() {}, error() {}, log() {} }, process: { env: { NODE_ENV: 'production' } } })
    return exports
  }
  return load
}

const text = (element) => renderToStaticMarkup(element).replace(/<[^>]*>/g, '|').replace(/\|+/g, '|').replaceAll('\u00a0', ' ').replaceAll('&lt;', '<')

/** The one value this pattern reads, however often it is written. */
function only(page, pattern) {
  const found = [...new Set([...page.matchAll(pattern)].map(([, value]) => value))]
  assert.equal(found.length, 1, `${pattern} reads ${JSON.stringify(found)}`)
  return found[0]
}

/** The whole text of each tab of a listing. */
const tabsOf = async (load, ticker, names, currency) => Promise.all(names.map(async (name) => text(await load(`components/instruments/pages/company-${name}.tsx`).default({
  ticker, searchParams: Promise.resolve(currency ? { currency } : {}),
}))))

const LONDON = { ticker: 'QAP', listing: 'GBp', market: 'GBP', accounts: 'GBP', price: 7500, dividend: [12.5, 'GBp'] }

/** Every figure the pages of one listing draw, by where it is read, and the whole text of the pages. */
export async function figures(over = {}, currency) {
  const listing = { ...LONDON, ...over }, { ticker } = listing
  const load = site(backend(listing))
  const chrome = await load('lib/stock-ticker-chrome.ts').getStockTickerChromeData(ticker)
  const header = text(React.createElement(load('components/stocks/StockTickerIdentity.tsx').default, chrome))
  const [overview, ownership, events, business, fundamentals] = await tabsOf(load, ticker, ['overview', 'ownership', 'events', 'business', 'fundamentals'], currency)
  const summary = await load('lib/ticker-data.ts').getTickerPageSummary(ticker)
  const card = load('lib/ranking-company.ts').rankingCompany(ticker, { summary, readings: null, history: null })
  const [price, move] = header.match(/\|QAP[^|]*\|([^|]+)\|.*?([+-][^|]*\d[^|]*)\|\(/)?.slice(1) ?? []
  return {
    prices: {
      header: price, move: move.trim(), card: card.price,
      overview: only(overview, /Last close, \|[^|]+\|([^|]+)/g),
      history: only(ownership, /→\|to\|([^|]+)/g),
    },
    quoted: header.match(/, quoted as \|([^|]+)/)?.[1] ?? null,
    market: { overview: only(overview, /Market cap\|([^|]+)/g), card: card.marketCap, shares: only(ownership, /Shares\|([^|]*\d[^|]*)/g) },
    accounts: {
      revenue: fundamentals.match(/\|Revenue\|([^|]*\dB[^|]*)/)?.[1] ?? null,
      netCash: only(overview, /Net cash\|([^|]+)/g),
      cashAndDebt: only(fundamentals, /Net cash\|([^|]+)/g),
      // On the timeline, in the card of the next results, and in the table of the reported quarters, after their earnings per share.
      revenueEstimate: only(events, /(?<=Revenue estimate(?:: |\|)|\|1\|\+0%\|)([^|\]]*\d[^|\]]*)/g),
      assets: only(business, /Total Assets\|([^|]+)/g),
    },
    dividend: only(events, /\[Amount per share: ([^\]]+)\]/g),
    currencyFact: business.match(/\|Currency\|([^|]+)/)?.[1] ?? null,
    pages: { header, overview, ownership, events, business, fundamentals },
  }
}

/** The whole text of some tabs of a listing. */
export async function pages(names, over = {}) {
  const listing = { ...LONDON, ...over }
  return tabsOf(site(backend(listing)), listing.ticker, names)
}

/** The whole text of what the source of a fund says of it, a part for each place of its page: what it is, what it pays and its risk. */
export async function fundParts(over = {}) {
  const listing = { ...LONDON, assetType: 'etf', ...over }, load = site(backend(listing))
  const about = load('lib/instruments/fund-about.ts').fundAboutOf(await load('lib/stock-research.ts').getStockResearchData(listing.ticker, null, 'fund'), 'ETF', null)
  const { FactRows, FigureRows } = load('components/instruments/fund/FundFacts.tsx')
  const drawn = (...rows) => text(React.createElement(React.Fragment, null, ...rows)), figures = (of) => React.createElement(FigureRows, { figures: of })
  return { facts: drawn(React.createElement(FactRows, about), figures(about.portfolio)), pays: drawn(figures(about.distributions)), risk: drawn(figures(about.risk)) }
}

/** The last close of a fund in its technicals, drawn from the answer of the site's own route. `given`: props besides. */
export async function fundClose(over = {}, given = {}) {
  const listing = { ...LONDON, assetType: 'etf', ...over }, load = site(backend(listing))
  const bars = JSON.parse(JSON.stringify(await load('lib/instruments/fund-parts.ts').fundPart('bars', listing.ticker, null)))
  const page = text(React.createElement(load('components/instruments/fund/FundTechnicals.tsx').default, { code: listing.ticker, bars, ...given }))
  return only(page, /Last close, \|[^|]+\|([^|]+)/g)
}

/** What a share of a fund pays in a year. */
export const fundDividend = async (dividend, units) => only((await fundParts({ dividend, units })).pays, /Dividend Rate\|([^|]+)/g)

/** The last close of a listing that is paused, and the note under its history. */
export async function pausedFigures(over = {}) {
  const listing = { ...LONDON, ...over, state: 'suspended' }, { ticker } = listing
  const load = site(backend(listing))
  const summary = await load('lib/ticker-data.ts').getTickerPageSummary(ticker)
  const page = text(await load('components/stocks/SuspendedStockHistory.tsx').default({
    ticker, summary, lifecycle: load('lib/listing-lifecycle.ts').lifecycleView(summary),
  }))
  return [page.match(/Last close\|([^|]+)/)[1], page.match(/Adjusted prices[^|]*/)[0]]
}
