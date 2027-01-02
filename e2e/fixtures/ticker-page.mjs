/**
 * Synthetic ticker-page fixtures for browser QA.
 *
 * These symbols do not exist on any exchange and every value is invented. They
 * exist so layout checks can exercise the ticker hero with names of very
 * different lengths: the hero must adapt to whatever name the registry
 * supplies, from a few letters to a long legal name.
 */
import { moment } from './when.mjs'

const FIXTURE_TICKERS = {
  QASUSP: { name: 'Qa Suspended Company', price: 42, change: 0, changePercent: 0, marketCapText: '1000000000' },
  // Suspended listings whose dates move with the clock, so the review stays ahead
  // (pauseFixtureDates). FAIL's history does not load; NONE has no stored history.
  QAPAUSE: { name: 'Qa Paused Pharma A/S', price: 642.1, change: 0, changePercent: 0, marketCapText: '2100000000000', exchange: 'CPH', currency: 'DKK' },
  QAPAUSEFAIL: { name: 'Qa Paused History Failed Inc.', price: 42, change: 0, changePercent: 0, marketCapText: '1000000000' },
  QAPAUSENONE: { name: 'Qa Paused No History Inc.', price: 42, change: 0, changePercent: 0, marketCapText: '1000000000' },
  // Listings that are not tracked any more (registry inactive, removed): history only.
  // ENDED's history stops on ENDED_LAST_SESSION; REMOVED has none stored.
  QAENDED: { name: 'Qa Retired Holdings Inc.', price: 18.4, change: 0, changePercent: 0, marketCapText: '310000000' },
  QAREMOVED: { name: 'Qa Removed Listing Corp.', price: 7.2, change: 0, changePercent: 0, marketCapText: '90000000' },
  // A second kind of shares: its ticker has a dot.
  'QA.B': { name: 'Qa Second Shares Inc.', price: 42, change: 0, changePercent: 0, marketCapText: '1000000000' },
  // Limited coverage: a long price history, two of five dimensions scored, no fundamentals.
  QAPART: { name: 'Qa Partial Coverage Ltd.', price: 23.9, change: 0.31, changePercent: 1.31, marketCapText: '2400000000' },
  QAHIST: {name:'Qa Full Price History Inc.',price:42,change:0,changePercent:0,marketCapText: '1000000000'},
  QANEW: {name:'Qa Newly Listed Inc.',price:42,change:0,changePercent:0,marketCapText: '1000000000'},
  // Ten years of prices, a long gap, and trading again for the last ~100 days: it is not new.
  QAREINST: {name:'Qa Reinstated Inc.',price:42,change:0,changePercent:0,marketCapText: '1000000000'},
  QA30: {name:'Qa Thirty Five Years Inc.',price:40,change:0,changePercent:0,marketCapText: '1000000000'},
  // ENG-272: the complete history streams after the page. QASLOW's arrives late, QAFAIL's never.
  QASLOW: {name:'Qa Slow History Inc.',price:42,change:0,changePercent:0,marketCapText: '1000000000'},
  // Its summary arrives late, and the overview's title waits for it (e2e/page-titles.spec.ts).
  QAWAIT: {name:'Qa Late Summary Inc.',price:42,change:0,changePercent:0,marketCapText: '1000000000'},
  QARECOVER: {name:'Qa Recovered History Inc.',price:42,change:0,changePercent:0,marketCapText: '1000000000'},
  QAFAIL: {name:'Qa Failed History Inc.',price:42,change:0,changePercent:0,marketCapText: '1000000000'},
  // Fundamentals by year and by quarter: a foreign private issuer (20-F) that reports years only.
  QAF: { name: 'Qa Foreign Filer plc', price: 58.2, change: 0.4, changePercent: 0.69, marketCapText: '62000000000' },
  // Fundamentals by year and by quarter: fifteen fiscal years with quarters, free cash flow negative in some quarters.
  QAQ: { name: 'Qa Fifteen Years of Quarters Inc.', price: 212.4, change: 1.1, changePercent: 0.52, marketCapText: '1200000000000' },
  // The same company for the one spec that cuts its history and counts its reads (fundamentals-periods.spec.ts), so that no other reads it meanwhile.
  QAQP: { name: 'Qa Fifteen Years of Quarters Inc.', price: 212.4, change: 1.1, changePercent: 0.52, marketCapText: '1200000000000' },
  // Revenue growth edge cases: a base of zero, a short fiscal year, a change of reporting currency.
  QAGX: { name: 'Qa Growth Edge Cases plc', price: 12.6, change: 0.1, changePercent: 0.8, marketCapText: '3400000000' },
  QAFLC: { name: 'Qa Large Companies ETF', price: 135.55, change: 0.57, changePercent: 0.42, marketCapText: null, assetType: 'etf' },
  QAFLB: { name: 'Qa Long Bonds ETF', price: 92.4, change: 0.12, changePercent: 0.13, marketCapText: null, assetType: 'etf' },
  // In the search list, with no list of holdings: its page says what its source does of them (instrument-funds.mjs).
  QAFNL: { name: 'Qa Unlisted Holdings ETF', price: 41.2, change: 0.1, changePercent: 0.24, marketCapText: null, assetType: 'etf' },
  // A fund whose prices are in pence: what its page reads bar by bar is as the exchange quotes it.
  QAFGB: { name: 'Qa Pence Fund ETF', price: 7500, change: 120, changePercent: 1.63, marketCapText: null, assetType: 'etf', exchange: 'LSE', currency: 'GBp', region: 'GB' },
  QAFILED: { name: 'Qa Filing Fund ETF', price: 41.2, change: 0.1, changePercent: 0.24, marketCapText: null, assetType: 'etf' },
  QAS: { name: 'Qa Short Inc.', price: 341.07, change: 2.41, changePercent: 0.71, marketCapText: '4980000000000' },
  QAM: { name: 'Quality Assurance Micro Devices, Inc.', price: 630.63, change: -4.12, changePercent: -0.65, marketCapText: '1030000000000' },
  QAL: {
    name: 'Quality Assurance Northern Atlantic Semiconductor Manufacturing Company Limited',
    price: 1284.5,
    change: 12.3,
    changePercent: 0.97,
    marketCapText: '812400000000',
    // The longest exchange label the site renders.
    exchange: 'NYQ',
  },
  // A fund on the company pages' own route, by the registry's type.
  QAFUND: { name: 'Qa World Shares', price: 128.4, change: -0.62, changePercent: -0.48, marketCapText: '14200000000', assetType: 'etf' },
  // A fund that pays more than it earns, with every dividend figure of its source.
  QAYIELD: { name: 'Qa High Income Fund', price: 8.67, change: 0.04, changePercent: 0.46, marketCapText: '1300000000', assetType: 'etf' },
  // A won-listed company for the display-currency checks (lib/display-currency.ts).
  QAK: {
    name: 'Qa Korea Electronics Co., Ltd.',
    price: 75000,
    change: 1200,
    changePercent: 1.63,
    marketCapText: '447700000000000',
    exchange: 'KSC',
    currency: 'KRW',
    region: 'KR',
  },
  // A London company quoted in pence that reports in dollars.
  QAP: { name: 'Qa Pence Quoted plc', price: 7500, change: 120, changePercent: 1.63, marketCapText: '5000000000', exchange: 'LSE', currency: 'GBp', region: 'GB' },
}

// A coherent current snapshot for the long-history/model fixtures only. QANEW ends with its quote, on
// LAST_DATE: four months that moved with the clock would hold a 1 January, and so the year to date, from January to April.
function modelCaptureTime() {
  const day = new Date()
  day.setUTCDate(day.getUTCDate()-1)
  while ([0,6].includes(day.getUTCDay())) day.setUTCDate(day.getUTCDate()-1)
  day.setUTCHours(22,0,0,0)
  return day
}

const PAUSED_FIXTURES = ['QAPAUSE', 'QAPAUSEFAIL', 'QAPAUSENONE']

/** True for the fixture listings that are suspended. */
const SEC_SOURCE = { source: 'sec_edgar', sourceName: 'US Securities and Exchange Commission (SEC)' }

export function isSuspendedFixture(ticker) {
  return ticker === 'QASUSP' || PAUSED_FIXTURES.includes(ticker)
}

/**
 * Dates for the moving suspended fixtures: the last session two weekdays before
 * the pause, the pause 20 days ago and the review 10 days ahead, all UTC.
 */
export function pauseFixtureDates() {
  const day = (offset) => {
    const date = new Date()
    date.setUTCHours(12, 0, 0, 0)
    date.setUTCDate(date.getUTCDate() + offset)
    return date
  }
  const suspendedAt = day(-20)
  const lastSession = new Date(suspendedAt)
  let weekdays = 0
  while (weekdays < 2) {
    lastSession.setUTCDate(lastSession.getUTCDate() - 1)
    if (![0, 6].includes(lastSession.getUTCDay())) weekdays += 1
  }
  return { lastSession, suspendedAt, reviewBy: day(10) }
}

/** QAENDED's last session (a Friday), long before the clock: it is not refreshed. */
export const ENDED_LAST_SESSION = '2026-07-31'

function suspensionFields(ticker) {
  if (ticker === 'QAENDED') return { lifecycle_state: 'inactive', suspension_reason: null, suspended_at: null, review_by: null }
  if (ticker === 'QAREMOVED') return { lifecycle_state: 'removed', suspension_reason: null, suspended_at: null, review_by: null }
  if (ticker === 'QASUSP') {
    return { lifecycle_state: 'suspended', suspension_reason: 'invalid_source_data', suspended_at: '2026-09-23T12:00:00Z', review_by: '2026-11-12T12:00:00Z' }
  }
  if (PAUSED_FIXTURES.includes(ticker)) {
    const { suspendedAt, reviewBy } = pauseFixtureDates()
    return { lifecycle_state: 'suspended', suspension_reason: 'provider_unavailable', suspended_at: suspendedAt.toISOString(), review_by: reviewBy.toISOString() }
  }
  return { lifecycle_state: 'active', suspension_reason: null, suspended_at: null, review_by: null }
}

/** The label a fixture ticker is quoted in. */
export function fixtureCurrency(ticker) {
  return FIXTURE_TICKERS[ticker]?.currency ?? 'USD'
}

const LAST_DATE = Date.UTC(2026, 8, 30)
const DAY_MS = 24 * 60 * 60 * 1000

export function isFixtureTicker(ticker) {
  return Object.hasOwn(FIXTURE_TICKERS, ticker)
}

/** Deterministic weekday closes ending at the fixture's quoted price. */
function closes(ticker, periodDays) {
  const { price } = FIXTURE_TICKERS[ticker]
  const first = { QA30: Date.UTC(1991, 4, 22), QAHIST: Date.UTC(2000, 0, 3) }[ticker]
  const requestedDays = Math.max(30, Number(periodDays) || (first ? Math.floor((modelCaptureTime().getTime() - first) / DAY_MS) : 3650))
  const days = ticker === 'QANEW' ? Math.min(requestedDays, 120) : requestedDays
  const rows = []
  for (let offset = days; offset >= 0; offset -= 1) {
    const end = ['QA30', 'QAHIST', 'QAREINST'].includes(ticker) ? modelCaptureTime().getTime()
      : PAUSED_FIXTURES.includes(ticker) ? pauseFixtureDates().lastSession.getTime()
        : ticker === 'QAENDED' ? Date.parse(`${ENDED_LAST_SESSION}T00:00:00Z`) : LAST_DATE
    // A reinstated listing has no sessions through its long suspension.
    if (ticker === 'QAREINST' && offset > 100 && offset < 1000) continue
    const time = end - offset * DAY_MS
    const weekday = new Date(time).getUTCDay()
    if (weekday === 0 || weekday === 6) continue
    const wave = Math.sin(offset / 9) * 0.04 + Math.sin(offset / 37) * 0.07
    const drift = offset / days * 0.18
    rows.push({ price_basis: 'adjusted', date: new Date(time).toISOString().slice(0, 10), close: Number((price * (1 + wave - drift)).toFixed(2)) })
  }
  rows[rows.length - 1].close = price
  return rows
}

export function tickerHistoryFixture(ticker, periodDays) {
  return closes(ticker, periodDays)
}

export function tickerOhlcFixture(ticker, periodDays) {
  return closes(ticker, periodDays).map(({ date, close }) => ({
    price_basis: 'adjusted',
    date,
    open: close,
    high: Number((close * 1.01).toFixed(2)),
    low: Number((close * 0.99).toFixed(2)),
    close,
    volume: 1_000_000,
  }))
}

/** Contiguous backward pages, matching the backend's weekly/600 contract.
 * Preserve the entire fixture, including 1991. A bar has the day of its first
 * session and the close of its last one; the final bar ends with the latest
 * quoted session.
 */
export function tickerPricePageFixture(ticker, resource, periodDays, endDate = '9999-12-31') {
  const rows = resource === 'ohlc' ? tickerOhlcFixture(ticker, periodDays) : tickerHistoryFixture(ticker, periodDays)
  if (Number(periodDays) > 0 && Number(periodDays) <= 365) return { rows: [...rows].reverse(), nextEnd: null, resolution: 'daily' }
  const weekly = rows.flatMap((row, i) => {
    if ((rows.length - 1 - i) % 5 !== 0) return []
    const first = rows[Math.max(0, i - 4)].date
    return first <= endDate ? [{ ...row, date: first, firstDay: first, lastDay: row.date }] : []
  })
  const page = weekly.slice(-600)
  const nextEnd = weekly.length > 600
    ? new Date(Date.parse(`${page[0].date}T00:00:00Z`) - DAY_MS).toISOString().slice(0, 10)
    : null
  return { rows: page, nextEnd, resolution: 'weekly' }
}

/** Invented technical values; stale is the default browser-fixture state. */
export function tickerTechnicalSeriesFixture(ticker, { ready = false } = {}) {
  const rows = closes(ticker, 3650)
  const definitions = [
    ['sma_20', 'moving_average', { kind: 'simple', window: 20 }, 'price'],
    ['sma_50', 'moving_average', { kind: 'simple', window: 50 }, 'price'],
    ['sma_200', 'moving_average', { kind: 'simple', window: 200 }, 'price'],
    ['bb_20_2', 'band', { window: 20, stdDev: 2 }, 'price'],
    ['rsi_14', 'oscillator', { period: 14 }, 'index_0_100'],
  ]
  return {
    ticker,
    asOf: rows.at(-1).date,
    methodologyVersion: 'feature_store.technical_features_daily/adjusted-v2',
    price_basis: 'adjusted',
    availability_status: ready ? 'ready' : 'stale',
    unavailable_reason: ready ? null : 'adjusted_price_history_stale',
    series: definitions.map(([key, family, params, unit]) => ({
      key, family, params, unit, price_basis: 'adjusted',
      points: rows.map(({ date, close }, index) => ({
        date, price_basis: 'adjusted',
        value: ready ? (unit === 'price' ? close * 0.99 : 45 + index % 10) : null,
        ...(key === 'bb_20_2' ? { upper: ready ? close * 1.02 : null, lower: ready ? close * 0.96 : null } : {}),
      })),
    })),
  }
}

/**
 * The coverage's price span. The short and the not-tracked fixtures report their own
 * history's first and last day, so the page's dates agree with the chart; the others
 * keep the long default. REMOVED has no stored prices.
 */
function coverageDates(ticker, asOfDate) {
  if (ticker === 'QAREMOVED') return { priceRows: 0, firstPriceDate: null, lastPriceDate: null }
  if (['QANEW', 'QAENDED'].includes(ticker)) {
    const rows = closes(ticker, 0)
    return { priceRows: rows.length, firstPriceDate: rows[0].date, lastPriceDate: rows.at(-1).date }
  }
  return { priceRows: 2500, firstPriceDate: '2016-09-30', lastPriceDate: asOfDate }
}

export function tickerSummaryFixture(ticker) {
  const fixture = FIXTURE_TICKERS[ticker]
  const asOf = (ticker==='QA30'?modelCaptureTime():new Date(LAST_DATE)).toISOString()
  const asOfDate = asOf.slice(0, 10)
  const observedAt = new Date().toISOString()
  // Still in the backend summary. No page may show it or send it to the browser (no-analyst-ratings.spec.ts).
  const analystConsensus = ticker === 'QAS' ? {
    version:'analyst_consensus.v1',symbol:ticker,source:'yahoo_finance',sourceName:'Yahoo Finance',observedAt,providerAsOf:null,
    currency:'USD',targets:{low:401.37,median:402.91,mean:411.53,high:483.29},analystOpinionCount:12,
    recommendation:'buy',referencePrice:{value:320,currency:'USD',asOf:observedAt},medianUpside:.25,
  } : null
  return {
    ticker, analystConsensus,
    ...suspensionFields(ticker),
    lifecycle_revision: 'synthetic-lifecycle-revision',
    asset: { assetType: fixture.assetType ?? 'equity', currency: fixtureCurrency(ticker), exchange: fixture.exchange ?? 'NASDAQ', exchangeMic: null, region: fixture.region ?? 'US' },
    quote: {
      price_basis: 'raw',
      ticker,
      name: fixture.name,
      price: fixture.price,
      change: fixture.change,
      changePercent: fixture.changePercent,
      marketCapText: fixture.marketCapText,
      asOf,
    },
    ownershipSnapshot: ['QAS', 'QAM', 'QAK'].includes(ticker) ? {
      symbol: ticker, ...(ticker === 'QAM' ? SEC_SOURCE : { source: 'yahoo_finance', sourceName: 'Yahoo Finance' }), unit: 'fraction', providerAsOf: null,
      observedAt: new Date(Date.now() - (ticker === 'QAK' ? 15 * DAY_MS : 60_000)).toISOString(),
      institutionsFraction: ticker === 'QAM' ? null : .9,
      insidersFraction: ticker === 'QAM' ? 0 : .2,
    } : null,
    earningsModelInputs: ticker==='QA30'||ticker==='QASUSP'?{
      version:'earnings_model_inputs.v1',symbol:ticker,...SEC_SOURCE,currency:'USD',eps:2,
      epsBasis:'provider_trailing_eps',observedAt:modelCaptureTime().toISOString(),
      price:fixture.price,priceDate:modelCaptureTime().toISOString().slice(0,10),priceBasis:'raw',
    }:null,
    marketStats: null,
    coverage: {
      ticker,
      hasMarketData: true,
      hasPrices: ticker !== 'QAREMOVED',
      ...coverageDates(ticker, asOfDate),
      technicalRows: null,
      hasTechnicals: false,
      hasFundamentals: false,
      hasEarnings: true,
      hasSignals: false,
      hasScorecard: false,
      marketDataLastDate: asOfDate,
      fundamentalsLastDate: null,
      nextEarningsDate: '2026-11-03',
      source: 'coverage_table',
      updatedAt: asOf,
    },
    fundamentalsSummary: null,
    latestFundamentals: tickerLatestFundamentalsFixture(ticker),
    nextEarnings: {
      ticker,
      earningsDate: ticker === 'QAS' ? nextQasResults().day
        : ticker === 'QAM' ? '2000-01-01' : '2026-11-03',
      // Those of the others have passed, so none of theirs is still to come.
      ...(ticker === 'QAS' ? nextQasResults().said : { resultId: `${ticker}-next`, ...moment('results', ticker === 'QAM' ? '2000-01-01' : '2026-11-03', 'due') }),
      epsEstimate: null,
      revenueEstimate: null,
      fiscalPeriod: ticker === 'QAS' ? '2027Q1' : null,
      asOf,
    },
    earningsHistory: ticker === 'QAS' ? [
      { ticker, earningsDate: '2026-07-30', daySourceName: 'Yahoo Finance', figuresSourceName: 'Yahoo Finance', ...qasResults('2026-07-30', '2026Q3'), fiscalPeriod: '2026Q3', epsActual: 2, epsEstimate: 1.8,
        epsSurprisePct: null, revenueActual: null, revenueEstimate: null, revenueSurprisePct: null },
      { ticker, earningsDate: '2026-04-30', daySourceName: 'US Securities and Exchange Commission (SEC)', figuresSourceName: 'Yahoo Finance', ...qasResults('2026-04-30', '2026Q2'), fiscalPeriod: '2026Q2', epsActual: 1.5, epsEstimate: 1.4,
        epsSurprisePct: null, revenueActual: null, revenueEstimate: null, revenueSurprisePct: null },
      // No estimate this quarter: the table shows the missing-value mark with its reason.
      { ticker, earningsDate: '2026-01-29', ...qasResults('2026-01-29', '2026Q1'), fiscalPeriod: '2026Q1', epsActual: 1.3, epsEstimate: null,
        epsSurprisePct: null, revenueActual: null, revenueEstimate: null, revenueSurprisePct: null },
    ] : [],
    ...(['QAS', 'QAM'].includes(ticker) ? { profile: {
      ticker, about: 'A synthetic company description for browser QA.',
      ...(ticker === 'QAS' ? { aboutSource: 'yahoo_finance', aboutSourceName: 'Yahoo Finance' } : { aboutSource: 'data_ops', aboutSourceName: null }), aboutFetchedAt: '2026-10-30T23:55:00Z',
      returns: {}, price: {}, snapshot: [], holdings: [], sectorWeights: [],
      profile: ticker === 'QAM' ? [{ label: 'Country', value: 'US' }] : [], portfolio: [], distributions: [], risk: [],
    } } : {}),
    // Of a country and listed in another. The others are as an older backend sends them.
    ...(ticker === 'QAM' ? { homeCountry: countryFixture('QN', 'qa-north', 'Qa North'), listedCountry: countryFixture('US', 'qa-south', 'Qa South') } : {}),
    ...(FUND_PROFILES[ticker] ? { profile: { ticker, aboutSource: 'yahoo_finance', aboutSourceName: 'Yahoo Finance', aboutFetchedAt: '2026-10-30T23:55:00Z', returns: {}, price: {}, snapshot: [], holdings: [], sectorWeights: [], profile: [], portfolio: [], distributions: [], risk: [], ...FUND_PROFILES[ticker] } } : {}),
    componentMissingInputs: [],
    ...(ticker === 'QAPART' ? { scorecard: partialScorecardFixture() } : {}),
    // A newly listed company's score is not built yet (as in e2e/fixtures/personal.mjs).
    ...(ticker === 'QANEW' ? { scorecard: pendingScorecardFixture() } : {}),
    ...listingsFixture(ticker),
  }
}

const countryFixture = (code, slug, name) => ({ code, page: { id: `country:${slug}`, kind: 'country', name, hasPage: true } })

/** What the source of a fund says of it. QAFNL's whole list is not held, so its largest holdings and its sectors are these. */
const FUND_PROFILES = {
  QAFLC: { about: 'An invented fund that holds the largest companies of an invented market, each by its size.', profile: [{ label: 'Fund family', value: 'Qa Funds' }, { label: 'Category', value: 'Large Blend' }] },
  QAFNL: {
    about: 'An invented fund whose holdings are not in any filing that is read. It buys shares of companies of every size.',
    profile: [{ label: 'Fund family', value: 'Qa Funds' }, { label: 'Website', value: 'https://funds.example.test' }],
    holdings: [['QAS', 'Qa Short Inc.', 7.25], ['QAM', 'Quality Assurance Micro Devices, Inc.', 5.5], ['QAQ', 'Qa Fifteen Years of Quarters Inc.', null]].map(([symbol, name, weightPercent]) => ({ symbol, name, weightPercent })),
    sectorWeights: [['Technology', 41.2], ['Healthcare', 18.75], ['Energy', 3.1]].map(([sector, weightPercent]) => ({ sector, weightPercent })),
  },
}

const SCORE_LABELS = { value: 'Value', potential: 'Potential', health: 'Health', income: 'Income', momentum: 'Momentum' }

function pendingScorecardFixture() {
  return {
    asOf: null, readiness: 'pending_build', buildStatus: 'pending_build', missingInputs: [], buildReadiness: 'unknown', buildMissingInputs: [],
    hasPrices: true, hasTechnicals: false, hasScorecard: false,
    overall: { score: null, grade: '', label: 'Pending' },
    axes: Object.entries(SCORE_LABELS).map(([key, label]) => ({ key, label, score: null, available: false })),
  }
}

/** Limited coverage: a materialized scorecard with two of its five dimensions observed. */
function partialScorecardFixture() {
  const scores = { value: 57, potential: null, health: null, income: null, momentum: 44 }
  const labels = SCORE_LABELS
  return {
    asOf: '2026-11-27', readiness: 'scorecard_ready', buildStatus: 'scorecard_ready', materializationReadiness: 'scorecard_ready',
    buildReadiness: 'partial', buildMissingInputs: ['fundamentals', 'latest_fundamentals'], missingInputs: [],
    hasPrices: true, hasTechnicals: true, hasScorecard: true,
    overall: { score: 51, grade: 'C+', label: 'Mixed' },
    axes: Object.entries(scores).map(([key, score]) => ({ key, label: labels[key], score, available: score !== null })),
  }
}

/**
 * The summary's `listings` block (finance-backend Entity Layer), synthetic:
 * QAK has two tracked listings (its primary won listing and a dollar one), QAS
 * is not resolved (unavailable, no items), QAM is its only tracked listing,
 * and QAL has no block at all, as an older backend would send.
 */
function listingsFixture(ticker) {
  if (ticker === 'QAK') {
    return {
      listings: {
        available: true,
        reason: null,
        items: [
          { symbol: 'QAK', exchange: 'KSC', exchangeMic: 'XKRX', country: 'KR', currency: 'KRW', isPrimary: true, isCurrent: true },
          { symbol: 'QAKY', exchange: null, exchangeMic: 'OTCM', country: 'US', currency: 'USD', isPrimary: false, isCurrent: false },
        ],
      },
    }
  }
  if (ticker === 'QAS') return { listings: { available: false, reason: 'symbol_absent', items: [] } }
  if (ticker === 'QAM') {
    return {
      listings: {
        available: true,
        reason: null,
        items: [{ symbol: 'QAM', exchange: 'NMS', exchangeMic: 'XNAS', country: 'US', currency: 'USD', isPrimary: true, isCurrent: true }],
      },
    }
  }
  return {}
}

/** The results of a fiscal quarter of QAS, out on a day after its market closed. */
const qasResults = (day, period) => ({ resultId: `qas-${period}`, ...moment('results', day, 'out', { hour: '16:30', place: 'America/New_York', knownOn: day, session: afterClose(day), ...(period === '2026Q3' ? { plan: { before: '2026-07-28', beforeIs: 'expected' } } : {}) }) })
/** The session after its close, and the move that it made. */
const afterClose = (day) => ({ partFrom: 'after_close', partTo: 'after_close', before: day, first: daysAfter(day, 1), last: daysAfter(day, 1), move: { from: 100, to: 90, percent: -10 } })
const daysAfter = (day, days) => new Date(Date.parse(day) + days * DAY_MS).toISOString().slice(0, 10)
/** The next ones, always two days ahead of the clock. */
function nextQasResults() {
  const day = new Date(Date.now() + 2 * DAY_MS).toISOString().slice(0, 10)
  return { day, said: { resultId: 'qas-2027Q1', ...moment('results', day, 'to_come', {
    hour: '16:30', place: 'America/New_York', session: { ...afterClose(day), move: null }, plan: { before: daysAfter(day, -7), beforeIs: 'expected', beforePassed: true, changedOn: daysAfter(day, -4) },
    dueBy: { day: daysAfter(day, 5), periodEnd: daysAfter(day, -35), count: 40, unit: 'days', state: 'to_come', daysLeft: 7 },
  }) } }
}
/** The fiscal quarter that many before 2026Q3. */
const quarterBefore = (count) => `${2026 - Math.floor((count + 1) / 4)}Q${3 - count >= 1 ? 3 - count : 4 - ((count - 3) % 4)}`

/**
 * Company events for the Events tab and the expanded chart's Events layer. Invented,
 * deterministic, and only for QAS: three years of quarterly results, on the days of
 * `earningsHistory`, with the dividends of `tickerCorporateActionsFixture` 7 to 11 days
 * after them (close enough to stack; some fall on a weekend, which no real ex-dividend
 * day does), and a results date that was revised (the later revision must win). QAM and
 * QAL report no events.
 */
export function tickerEventsFixture(ticker) {
  const rows = []
  if (ticker === 'QAS') {
    const day = (offset) => new Date(LAST_DATE - offset * DAY_MS).toISOString().slice(0, 10)
    const results = (eventId, period, status, occursAt, knownAt, said) => rows.push({
      domain: 'earningsEvents', eventId, symbol: 'QAS', eventType: 'earnings', title: `Earnings ${period} ${status}`, classification: 'calendar_event',
      occursAt, occursAtRole: 'report_date', knownAt: `${knownAt}T00:00:00Z`,
      source: 'fixture', primarySource: 'fixture', sourceMetadata: null, dataQualityFlags: null, confidence: null, ...said,
    })
    const next = nextQasResults()
    results('qas-earnings-next', '2027Q1', 'scheduled', next.day, day(0), next.said)
    // A day that passed without a figure.
    results('qas-earnings-due', '2026Q4', 'estimated', '2026-11-17', day(0), { resultId: 'qas-2026Q4', ...moment('results', '2026-11-17', 'due') })
    for (let quarter = 0; quarter < 12; quarter += 1) {
      const occursAt = day(62 + quarter * 91), period = quarterBefore(quarter)
      results(`qas-earnings-${quarter}`, period, 'reported', occursAt, occursAt, qasResults(occursAt, period))
    }
    for (const { eventId, exDate, knownAt } of tickerCorporateActionsFixture(ticker).rows.slice(0, 12)) {
      rows.push({
        domain: 'corporateActions', eventId, symbol: 'QAS', eventType: 'dividend',
        title: 'dividend ex-date', classification: 'calendar_event',
        occursAt: exDate, occursAtRole: 'ex_date', knownAt,
        source: 'fixture', primarySource: 'fixture', sourceMetadata: null, dataQualityFlags: null, confidence: null, ...moment('ex_dividend', exDate, 'out'),
      })
    }
    // An earlier reading of the latest results, with the day that they had then.
    results('qas-earnings-0-before', '2026Q3', 'scheduled', day(75), day(120), { resultId: 'qas-2026Q3', ...moment('results', day(75), 'due') })
  }
  // A suspended and a not-tracked listing keep the events that happened until their last
  // session, and none after it: nothing is scheduled for a listing that is not refreshed.
  const closedAnchor = ticker === 'QASUSP' ? Date.parse('2026-09-22T00:00:00Z')
    : ticker === 'QAENDED' ? Date.parse(`${ENDED_LAST_SESSION}T00:00:00Z`) : null
  if (closedAnchor !== null) {
    const day = (offset) => new Date(closedAnchor - offset * DAY_MS).toISOString().slice(0, 10)
    for (let quarter = 0; quarter < 8; quarter += 1) {
      const offset = 40 + quarter * 91
      rows.push({
        domain: 'earningsEvents', eventId: `${ticker}-earnings-${quarter}`, symbol: ticker, eventType: 'earnings',
        title: `${ticker} quarterly results (fixture ${8 - quarter})`, classification: 'scheduled',
        occursAt: day(offset), occursAtRole: 'event_date', knownAt: `${day(offset + 30)}T00:00:00Z`,
        source: 'fixture', primarySource: 'fixture', sourceMetadata: null, dataQualityFlags: null, confidence: null, resultId: `${ticker}-${quarter}`, ...moment('results', day(offset), 'out'),
      })
      rows.push({
        domain: 'corporateActions', eventId: `${ticker}-dividend-${quarter}`, symbol: ticker, eventType: 'cash_dividend',
        title: `${ticker} quarterly dividend (fixture)`, classification: 'declared',
        occursAt: day(offset + 1), occursAtRole: 'ex_date', knownAt: `${day(offset + 20)}T00:00:00Z`,
        source: 'fixture', primarySource: 'fixture', sourceMetadata: null, dataQualityFlags: null, confidence: null, ...moment('ex_dividend', day(offset + 1), 'out'),
      })
    }
  }
  return {
    available: true, reason: null, symbol: ticker, count: rows.length,
    snapshotMode: 'latest', isPointInTime: false, startDate: null, endDate: null, unavailableDomains: [], rows,
  }
}

/**
 * Annual income statements for the Fundamentals and Financials tabs. Invented.
 * QAS reports ten clean years; QAM reports four, with a loss in 2024 and no
 * gross profit for 2023 (the flow must keep a thin line and say what is
 * missing); QAL reports none.
 */
const incomeYears = (firstYear, base) => Array.from({ length: 10 }, (_, index) => {
    const year = firstYear + index
    const revenue = base * 1.09 ** index
    return { year, revenue, gross_profit: revenue * 0.44, operating_income: revenue * 0.3, net_income: revenue * 0.24,
      cost_of_revenue: revenue * 0.56, operating_expenses: revenue * 0.14, income_tax_expense: revenue * 0.06,
      research_and_development: revenue * .06, selling_general_and_administrative: revenue * .08,
      general_and_administrative: revenue * .03, selling_and_marketing: revenue * .05,
      interest_expense: 2e9, non_operating_interest_expense: 1.5e9, interest_income: 1e9,
      research_and_development_share_of_revenue: .06, selling_general_and_administrative_share_of_revenue: .08,
      research_and_development_growth_yoy: .09, selling_general_and_administrative_growth_yoy: .09,
      revenue_share_of_revenue: 1, gross_profit_share_of_revenue: .44, operating_income_share_of_revenue: .3,
      net_income_share_of_revenue: .24, cost_of_revenue_share_of_revenue: .56,
      operating_expenses_share_of_revenue: .14, income_tax_expense_share_of_revenue: .06,
      ...(index > 0 ? { revenue_growth_yoy:.09, gross_profit_growth_yoy:.09, operating_income_growth_yoy:.09,
        net_income_growth_yoy:.09, cost_of_revenue_growth_yoy:.09, operating_expenses_growth_yoy:.09, income_tax_expense_growth_yoy:.09 } : {}),
    }
  })

const STATEMENT_FIXTURES = {
  QAS: incomeYears(2016, 180e9),
  // A suspended and a not-tracked listing report up to their last filing: ten years, then nothing.
  QASUSP: incomeYears(2015, 4e9),
  QAENDED: incomeYears(2015, 0.9e9),
  QAM: [
    { year: 2022, revenue: 42e9, gross_profit: 21e9, operating_income: null, net_income: 4.4e9,
      stock_based_compensation_expense: 200e6 },
    { year: 2023, revenue: 45e9, gross_profit: null, operating_income: 3.2e9, net_income: 1.9e9 },
    { year: 2024, revenue: 39e9, gross_profit: 15e9, operating_income: -2.4e9, net_income: -3.1e9 },
    { year: 2025, revenue: 47e9, gross_profit: 22e9, operating_income: 5.3e9, net_income: 3.8e9,
      research_and_development: 0, general_and_administrative: 700e6, selling_and_marketing: 500e6,
      income_tax_expense: -100e6, interest_expense: 0, non_operating_interest_expense: 50e6,
      interest_income: 250e6, net_interest_income: 1.2e9,
      // SEC components named beside the lines they belong to (spec 3.1, 3.4).
      stock_based_compensation_expense: 400e6, restructuring_charges: 120e6, investment_interest_income: 90e6 },
  ],
  QAL: [],
  // Won amounts: ten years, so the earliest ones fall before the fixture's first KRW rate.
  QAK: Array.from({ length: 10 }, (_, index) => {
    const year = 2016 + index
    const revenue = 200e12 * 1.06 ** index
    return { year, revenue, gross_profit: revenue * 0.38, operating_income: revenue * 0.12, net_income: revenue * 0.09 }
  }),
}

STATEMENT_FIXTURES.QAF = incomeYears(2016, 9e9)
STATEMENT_FIXTURES.QA30 = Array.from({length:35},(_,i)=>({...STATEMENT_FIXTURES.QAS[i%10],year:1991+i}))

const LINE_LABELS = {
  stock_based_compensation_expense: 'Stock Based Compensation Expense',
  restructuring_charges: 'Restructuring Charges',
  investment_interest_income: 'Investment Interest Income',
  research_and_development: 'Research And Development',
  selling_general_and_administrative: 'Selling General And Administrative',
  general_and_administrative: 'General And Administrative',
  selling_and_marketing: 'Selling And Marketing',
  interest_expense: 'Interest Expense',
  non_operating_interest_expense: 'Non Operating Interest Expense',
  interest_income: 'Interest Income',
  net_interest_income: 'Net Interest Income',
  research_and_development_share_of_revenue: 'Research And Development Share Of Revenue',
  selling_general_and_administrative_share_of_revenue: 'Selling General And Administrative Share Of Revenue',
  research_and_development_growth_yoy: 'Research And Development Growth YoY',
  selling_general_and_administrative_growth_yoy: 'Selling General And Administrative Growth YoY',
  cost_of_revenue: 'Cost Of Revenue', operating_expenses: 'Operating Expenses', income_tax_expense: 'Income Tax Expense',
  revenue_share_of_revenue: 'Revenue Share Of Revenue', gross_profit_share_of_revenue: 'Gross Profit Share Of Revenue',
  operating_income_share_of_revenue: 'Operating Income Share Of Revenue', net_income_share_of_revenue: 'Net Income Share Of Revenue',
  cost_of_revenue_share_of_revenue: 'Cost Of Revenue Share Of Revenue', operating_expenses_share_of_revenue: 'Operating Expenses Share Of Revenue',
  income_tax_expense_share_of_revenue: 'Income Tax Expense Share Of Revenue', revenue_growth_yoy: 'Revenue Growth YoY',
  gross_profit_growth_yoy: 'Gross Profit Growth YoY', operating_income_growth_yoy: 'Operating Income Growth YoY',
  net_income_growth_yoy: 'Net Income Growth YoY', cost_of_revenue_growth_yoy: 'Cost Of Revenue Growth YoY',
  operating_expenses_growth_yoy: 'Operating Expenses Growth YoY', income_tax_expense_growth_yoy: 'Income Tax Expense Growth YoY',
  revenue: 'Total Revenue',
  gross_profit: 'Gross Profit',
  operating_income: 'Operating Income',
  net_income: 'Net Income',
}

/** Annual capital facts are invented independently from the income fixture. */
function capitalStatementRows(ticker,statementType) {
  if (!['QAS','QAM','QAF'].includes(ticker)) return []
  const currency=ticker==='QAM'?'EUR':'USD'
  const periods=ticker==='QAS'?[2022,2023,2024,2025]:ticker==='QAF'?[2021,2022,2023,2024,2025]:[2025]
  return [...periods].reverse().flatMap(year=>{
    const make=(id,value,derived=false)=>({symbol:ticker,statementType,lineItemId:id,displayLabel:id,value,currency,
      periodType:'annual',fiscalYear:year,fiscalQuarter:null,periodEnd:`${year}-09-30`,knownAt:`${year}-11-01`,
      source:derived?'derived_reported_statements':'fixture',sourceUpdatedAt:null,ingestedAt:null,
      methodologyVersion:derived?'capital_financials.v1':'fixture',dataQualityFlags:{synthetic:true,...(id==='net_cash'?{inputValues:{cash_and_equivalents:50e9,total_debt:80e9},inputKnownAt:{cash_and_equivalents:`${year}-11-01`,total_debt:`${year}-11-01`}}:{})}})
    // QAS's debt carries the provenance of our composed definition (backend #113), with leases beside it.
    const debt=ticker==='QAS'
      ?{...make('total_debt',80e9),definitionId:'sec_selection.total_debt.v1',accession:`0000000000-${String(year).slice(-2)}-000001`,
        composition:[{lineItemId:'long_term_debt_including_current',concept:'us-gaap:LongTermDebt'},{lineItemId:'commercial_paper',concept:'us-gaap:CommercialPaper'}]}
      :make('total_debt',80e9)
    // QAS's debt maturities, all from that year's filing (spec 3.8); year 3 is not reported.
    const due=(id,value)=>({...make(id,value),accession:`0000000000-${String(year).slice(-2)}-000001`})
    const maturities=ticker==='QAS'?[due('debt_maturity_next_12_months',6e9),due('debt_maturity_year_2',9e9),
      due('debt_maturity_year_4',7e9),due('debt_maturity_year_5',8e9),due('debt_maturity_after_year_5',45e9)]:[]
    if (statementType==='balance_sheet') return [...maturities,make('cash_and_equivalents',50e9),debt,
      make('net_cash',-30e9,true),...(ticker==='QAS'?[{...make('shares_outstanding',12e9+(year-2022)*1e9),currency:null,definitionId:'sec_selection.shares_outstanding.v1'},make('operating_lease_liability',11e9)]:[make('shares_issued',30e9)]),
      ...(ticker==='QAS'&&year===2022?[{...make('total_debt',null),fiscalYear:2021,periodEnd:'2021-09-30',emptyReason:'definition_changed'}]:[])]
    // QAS's free cash flow is our filing definition: its lines come from the same filing (spec 3.2, 3.3).
    const filing=(id,value,extra={})=>({...make(id,value),accession:`0000000000-${String(year).slice(-2)}-000001`,...extra})
    const cashForOwners=ticker==='QAS'?[
      filing('free_cash_flow',70e9,{definitionId:'sec_selection.free_cash_flow.v1',composition:[
        {lineItemId:'operating_cash_flow',concept:'us-gaap:NetCashProvidedByUsedInOperatingActivities'},
        {lineItemId:'capital_expenditure',concept:'us-gaap:PaymentsToAcquirePropertyPlantAndEquipment'},
        {lineItemId:'capitalized_software_payments',concept:'us-gaap:PaymentsToDevelopSoftware'}]}),
      filing('operating_cash_flow',100e9),filing('capital_expenditure',-25e9),filing('capitalized_software_payments',-5e9),
      filing('reinvestment_total',-30e9),make('stock_based_compensation',9e9)]:[]
    if (statementType==='cash_flow') return [...cashForOwners,make('dividends_paid',-12e9),make('dividends_paid_amount',12e9,true),
      ...(ticker==='QAS'?[make('share_repurchases',-20e9),make('share_repurchases_amount',20e9,true),{...make('shares_repurchased',1.2e8),currency:null}]
        :[make('share_repurchases',-20e9),make('share_repurchases_amount',20e9,true),make('net_common_stock_issuance',-12e9),
          // In the income statement's currency, so it sits on the same year as the interest expense.
          {...make('interest_paid',-60e6),currency:fixtureCurrency(ticker)}])]
    return []
  })
}

/**
 * Quarterly statements (QAS only; QAF files
 * a 20-F and reports years only). Fiscal years end Sep 30, as the annual rows do:
 * Q1 ends Dec 31, Q4 Sep 30. Q4 flows are worked out from the annual report
 * (feature-store `derived: annual_minus_q1_q2_q3`); cash-flow Q2/Q3 from
 * year-to-date totals (`ytd_q2_minus_q1`, `ytd_q3_minus_ytd_q2`). FY2026 has
 * Q1-Q3 only: its 10-K is not out. Invented.
 */
const QUARTER_ENDS = { Q1: '12-31', Q2: '03-31', Q3: '06-30', Q4: '09-30' }
const SEASON = { Q1: 0.22, Q2: 0.24, Q3: 0.25, Q4: 0.29 }
function quarterEnd(fiscalYear, quarter) {
  return `${quarter === 'Q1' ? fiscalYear - 1 : fiscalYear}-${QUARTER_ENDS[quarter]}`
}
function quarterlyPeriods(firstYear) {
  const out = []
  for (let year = firstYear; year <= 2026; year += 1) for (const quarter of ['Q1', 'Q2', 'Q3', 'Q4']) {
    if (year === 2026 && quarter === 'Q4') continue
    out.push({ year, quarter, periodEnd: quarterEnd(year, quarter) })
  }
  return out
}
function quarterRow(ticker, statementType, lineItemId, value, period, flags = {}, extra = {}) {
  return {
    symbol: ticker, statementType, lineItemId, displayLabel: LINE_LABELS[lineItemId] ?? lineItemId, value,
    currency: /share_of_revenue/.test(lineItemId) ? null : fixtureCurrency(ticker),
    periodType: 'quarterly', fiscalYear: period.year, fiscalQuarter: period.quarter, periodEnd: period.periodEnd,
    knownAt: `${period.periodEnd}T00:00:00Z`, source: 'fixture', sourceUpdatedAt: null, ingestedAt: null,
    methodologyVersion: 'fixture', dataQualityFlags: { periodCalendar: 'fiscal', ...flags }, ...extra,
  }
}
function quarterlyStatementRows(ticker, statementType) {
  if (ticker !== 'QAS') return []
  const rows = []
  if (!statementType || statementType === 'income_statement') {
    for (const period of quarterlyPeriods(2016)) {
      const annualRevenue = 180e9 * 1.09 ** (period.year - 2016)
      const derived = period.quarter === 'Q4' ? { derived: 'annual_minus_q1_q2_q3' } : {}
      const revenue = annualRevenue * SEASON[period.quarter]
      const margin = 0.3 + ({ Q1: -0.03, Q2: -0.01, Q3: 0.01, Q4: 0.03 })[period.quarter]
      rows.push(quarterRow(ticker, 'income_statement', 'revenue', revenue, period, derived))
      rows.push(quarterRow(ticker, 'income_statement', 'operating_income', revenue * margin, period, derived))
      rows.push({ ...quarterRow(ticker, 'income_statement', 'operating_income_share_of_revenue', margin, period), source: 'derived_reported_statements' })
    }
  }
  if (statementType === 'cash_flow') {
    for (const period of quarterlyPeriods(2022)) {
      const derived = { Q2: 'ytd_q2_minus_q1', Q3: 'ytd_q3_minus_ytd_q2', Q4: 'annual_minus_q1_q2_q3' }[period.quarter]
      const flags = derived ? { derived } : {}
      const fcf = 70e9 * ({ Q1: 0.2, Q2: 0.24, Q3: 0.26, Q4: 0.3 })[period.quarter]
      rows.push(quarterRow(ticker, 'cash_flow', 'free_cash_flow', fcf, period, flags, { definitionId: 'sec_selection.free_cash_flow.v1' }))
      rows.push(quarterRow(ticker, 'cash_flow', 'operating_cash_flow', fcf * 1.4, period, flags))
      rows.push({ ...quarterRow(ticker, 'cash_flow', 'dividends_paid_amount', 3e9, period, flags), source: 'derived_reported_statements' })
    }
  }
  if (statementType === 'balance_sheet') {
    quarterlyPeriods(2022).forEach((period, index) => {
      const cash = 40e9 + index * 0.9e9 + (period.quarter === 'Q1' ? -4e9 : 0)
      const debt = 82e9 - index * 0.35e9
      const known = period.periodEnd
      rows.push(quarterRow(ticker, 'balance_sheet', 'cash_and_equivalents', cash, period, {}, { knownAt: known }))
      rows.push(quarterRow(ticker, 'balance_sheet', 'total_debt', debt, period, {}, { knownAt: known }))
      rows.push({ ...quarterRow(ticker, 'balance_sheet', 'net_cash', cash - debt, period,
        { inputValues: { cash_and_equivalents: cash, total_debt: debt }, inputKnownAt: { cash_and_equivalents: known, total_debt: known } }), source: 'derived_reported_statements' })
    })
  }
  return rows.sort((left, right) => right.periodEnd.localeCompare(left.periodEnd))
}

/**
 * The plan's statement window, as finance-backend applies it to the
 * financial-statements route (`market_policy.json`, `tiers.<tier>.event_years`,
 * cut on `period_end` in SQL). The stub applies it only when a QA run asks for it
 * (`POST /__qa/statement-window?years=2`), so every other spec keeps full history, and says
 * where it cut in `historyWindow` unless asked not to.
 */
export function cutStatementWindow(payload, years, today = new Date().toISOString().slice(0, 10), options = {}) {
  if (!years || !payload?.rows) return payload
  const since = `${Number(today.slice(0, 4)) - years}${today.slice(4, 10)}`
  const rows = payload.rows.filter((row) => row.periodEnd >= since)
  // As finance-backend 84ddf72 says where it cut (README "Plan History Window"); `earlier: false`
  // states that no earlier rows exist (a probe on another filter), `served: false` leaves it out.
  const earlierPeriodsExist = options.earlier === false ? false : payload.rows.some((row) => row.periodEnd < since)
  const historyWindow = options.served === false ? {} : { historyWindow: { tier: options.tier ?? 'anonymous', years, since, earlierPeriodsExist } }
  // `cut: false`: says where the cut is but sends every row, as a backend that failed to cut would.
  const sent = options.cut === false ? payload.rows : rows
  return { ...payload, rows: sent, count: sent.length, ...historyWindow }
}

/**
 * QAQ's latest full fiscal year, moving with the clock so the plan-window cut (taken from
 * today's date) always leaves its recent quarters: the next year's Q3 (ending Jun 30) is the
 * latest quarter that has ended. FY2025 until Jun 30, 2027.
 */
export function qaqLastYear(today = new Date().toISOString().slice(0, 10)) {
  const year = Number(today.slice(0, 4))
  return today.slice(5) >= '06-30' ? year - 1 : year - 2
}

/**
 * QAQ: fifteen fiscal years (FY2011-FY2025 at qaqLastYear 2025; years end Sep 30) and the next
 * year's Q1-Q3, every statement in both periods. Values are drawn for the FY2011-FY2026 base
 * and the years shifted by the clock, so the shape never changes. Annual flows are the sum of their quarters; Q4 is worked out from the
 * annual report, cash-flow Q2/Q3 from year-to-date totals. Free cash flow quarters
 * are irregular, a few below zero; FY2020 is negative. Revenue growth is served per year and per
 * quarter (`qaqQuarterGrowth`). Invented.
 */
function qaqRows(statementType, periodType) {
  const rows = []
  const shift = qaqLastYear() - 2025
  // `period` is in base years; the row carries the shifted fiscal year and period end.
  const endOf = (base) => (base.quarter ? quarterEnd(base.year + shift, base.quarter) : `${base.year + shift}-09-30`)
  const add = (base, statement, lineItemId, value, extra = {}) => {
    const year = base.year + shift
    const periodEnd = endOf(base)
    rows.push({
      symbol: 'QAQ', statementType: statement, lineItemId, displayLabel: LINE_LABELS[lineItemId] ?? lineItemId, value,
      currency: /share_of_revenue|growth_yoy/.test(lineItemId) ? null : 'USD',
      periodType: base.quarter ? 'quarterly' : 'annual', fiscalYear: year, fiscalQuarter: base.quarter ?? null,
      periodEnd, knownAt: `${periodEnd}T00:00:00Z`, source: 'fixture', sourceUpdatedAt: null, ingestedAt: null,
    methodologyVersion: 'fixture', dataQualityFlags: { periodCalendar: 'fiscal', ...(extra.flags ?? {}) }, ...(extra.row ?? {}),
    })
  }
  const season = { Q1: 0.23, Q2: 0.24, Q3: 0.25, Q4: 0.28 }
  // Growth in phases (fast, slow, a fall, a rebound, steady) so a steady-rate view has something to show.
  const yearGrowth = { 2012: 0.16, 2013: 0.15, 2014: 0.13, 2015: 0.12, 2016: 0.05, 2017: 0.04, 2018: 0.03, 2019: 0.04, 2020: -0.06, 2021: 0.14, 2022: 0.12, 2023: 0.05, 2024: 0.06, 2025: 0.05, 2026: 0.04 }
  const level = (year) => { let out = 1; for (let y = 2012; y <= year; y += 1) out *= 1 + (yearGrowth[y] ?? 0); return out }
  const revenueOf = (year, quarter) => 40e9 * level(year) * season[quarter] * (1 + 0.02 * Math.sin(year * 1.7 + quarter.charCodeAt(1)))
  // Free cash flow: discrete quarters, as the feature store publishes them (10-Q year-to-date
  // spans are de-accumulated upstream: Q2 = ytd(Q2) - Q1, Q3 = ytd(Q3) - ytd(Q2)). So no
  // quarter builds on the one before: a mild seasonal dip in Q1 (working capital), an
  // irregular wobble, a few negative quarters, and FY2020 (a build-out) negative as a whole.
  const wobble = (year, quarter) => Math.sin(year * 2.3 + quarter.charCodeAt(1) * 1.9) * 0.06
  const fcfMargin = (year, quarter) => {
    if (year === 2020) return { Q1: -0.12, Q2: -0.22, Q3: -0.05, Q4: 0.08 }[quarter]
    if (quarter === 'Q1' && [2013, 2017, 2023].includes(year)) return -0.04
    return 0.2 + { Q1: -0.06, Q2: 0.03, Q3: -0.01, Q4: 0.04 }[quarter] + wobble(year, quarter)
  }
  const fcfOf = (year, quarter) => revenueOf(year, quarter) * fcfMargin(year, quarter)
  const quarters = []
  for (let year = 2011; year <= 2026; year += 1) for (const quarter of ['Q1', 'Q2', 'Q3', 'Q4']) {
    if (year === 2026 && quarter === 'Q4') continue
    quarters.push({ year, quarter, periodEnd: quarterEnd(year, quarter) })
  }
  const statement = statementType ?? 'income_statement'
  if (periodType === 'quarterly') {
    for (const period of quarters) {
      const q4 = period.quarter === 'Q4' ? { derived: 'annual_minus_q1_q2_q3' } : {}
      if (statement === 'income_statement') {
        add(period, statement, 'revenue', revenueOf(period.year, period.quarter), { flags: q4 })
        // The other income lines a real quarter carries (about 19 rows per quarter with growth), so a
        // whole quarterly income read would meet the plan's row cap; the page reads revenue alone.
        const r = revenueOf(period.year, period.quarter)
        for (const [id, share] of QAQ_OTHER_INCOME_LINES) {
          const ratio = /share_of_revenue/.test(id)
          add(period, statement, id, ratio ? share : share * r, ratio ? { row: { source: 'derived_reported_statements' } } : {})
        }
        const growth = qaqQuarterGrowth(period, revenueOf)
        if (growth) add(period, statement, 'revenue_growth_yoy', growth.value, { flags: growth.flags, row: { source: 'derived_reported_statements', methodologyVersion: 'financial_ratios.quarterly_growth.v1' } })
      }
      if (statement === 'cash_flow') {
        const flags = { Q2: { derived: 'ytd_q2_minus_q1' }, Q3: { derived: 'ytd_q3_minus_ytd_q2' }, Q4: q4 }[period.quarter] ?? {}
        add(period, statement, 'free_cash_flow', fcfOf(period.year, period.quarter), { flags, row: { definitionId: 'sec_selection.free_cash_flow.v1' } })
        add(period, statement, 'dividends_paid_amount', 1e9 + (period.year - 2011) * 0.1e9, { flags, row: { source: 'derived_reported_statements' } })
      }
      if (statement === 'balance_sheet') {
        const i = (period.year - 2011) * 4 + Number(period.quarter[1])
        const cash = 20e9 + i * 0.5e9 + (period.quarter === 'Q1' ? -3e9 : 0)
        const debt = 30e9 + i * 0.2e9
        const known = endOf(period)
        add(period, statement, 'cash_and_equivalents', cash, { row: { knownAt: known } })
        add(period, statement, 'total_debt', debt, { row: { knownAt: known } })
        add(period, statement, 'net_cash', cash - debt, { flags: { inputValues: { cash_and_equivalents: cash, total_debt: debt }, inputKnownAt: { cash_and_equivalents: known, total_debt: known } }, row: { source: 'derived_reported_statements' } })
      }
    }
    // An unlabelled quarter's growth row, as the feature store publishes it: the page skips it.
    if (statement === 'income_statement') add({ year: 2025, periodEnd: '' }, statement, 'revenue_growth_yoy', 0.5, { row: { periodType: 'quarterly', fiscalQuarter: null, periodEnd: `${2025 + shift}-08-15`, source: 'derived_reported_statements' } })
  } else {
    for (let year = 2011; year <= 2025; year += 1) {
      const period = { year, periodEnd: `${year}-09-30` }
      const sum = (of) => ['Q1', 'Q2', 'Q3', 'Q4'].reduce((acc, quarter) => acc + of(year, quarter), 0)
      if (statement === 'income_statement') {
        add(period, statement, 'revenue', sum(revenueOf))
        add(period, statement, 'operating_income', sum(revenueOf) * 0.28)
        add(period, statement, 'operating_income_share_of_revenue', 0.26 + 0.004 * (year - 2011), { row: { source: 'derived_reported_statements' } })
        if (year === 2011) add(period, statement, 'revenue_growth_yoy', null, { flags: { growthReason: 'first', priceCase: 'none', inflationReason: 'no-growth', paceReason: 'too-few' }, row: { source: 'derived_reported_statements' } })
        else {
          const growth = sum(revenueOf) / ['Q1', 'Q2', 'Q3', 'Q4'].reduce((acc, quarter) => acc + revenueOf(year - 1, quarter), 0) - 1
          add(period, statement, 'revenue_growth_yoy', growth, { flags: qaqPrices(year, growth), row: { source: 'derived_reported_statements' } })
        }
      }
      if (statement === 'cash_flow') {
        add(period, statement, 'free_cash_flow', sum(fcfOf), { row: { definitionId: 'sec_selection.free_cash_flow.v1' } })
        add(period, statement, 'dividends_paid_amount', (1e9 + (year - 2011) * 0.1e9) * 4, { row: { source: 'derived_reported_statements' } })
      }
      if (statement === 'balance_sheet') {
        const i = (year - 2011) * 4 + 4
        const cash = 20e9 + i * 0.5e9
        const debt = 30e9 + i * 0.2e9
        const known = endOf(period)
        add(period, statement, 'cash_and_equivalents', cash, { row: { knownAt: known } })
        add(period, statement, 'total_debt', debt, { row: { knownAt: known } })
        add(period, statement, 'net_cash', cash - debt, { flags: { inputValues: { cash_and_equivalents: cash, total_debt: debt }, inputKnownAt: { cash_and_equivalents: known, total_debt: known } }, row: { source: 'derived_reported_statements' } })
      }
    }
  }
  return rows.sort((left, right) => right.periodEnd.localeCompare(left.periodEnd))
}

const QAQ_OTHER_INCOME_LINES = [
  ['cost_of_revenue', 0.55], ['gross_profit', 0.45], ['operating_expenses', 0.17], ['operating_income', 0.28],
  ['research_and_development', 0.08], ['selling_general_and_administrative', 0.09], ['interest_expense', 0.01],
  ['income_tax_expense', 0.05], ['net_income', 0.22], ['ebitda', 0.33],
  ['gross_profit_share_of_revenue', 0.45], ['operating_income_share_of_revenue', 0.28], ['net_income_share_of_revenue', 0.22],
  ['cost_of_revenue_share_of_revenue', 0.55], ['operating_expenses_share_of_revenue', 0.17], ['income_tax_expense_share_of_revenue', 0.05],
  ['research_and_development_share_of_revenue', 0.08],
]

/**
 * QAQ's revenue growth per quarter on the same quarter a year earlier, shaped as the feature store
 * serves it (`financial_ratios.quarterly_growth.v1`, docs/financial-ratios-lot3.md "Quarterly
 * growth"), in base years: FY2011 has nothing a year back (`first`); base FY2025 Q4 compares a
 * 14-week quarter with a 13-week one (`periodDaysDiffer`); FY2025 Q2 is a `definition` gap; FY2024
 * Q3 has no growth row at all (the page reads it as not published). Every other quarter is an
 * ordinary value. Invented.
 */
function qaqQuarterGrowth(period, revenueOf) {
  const prior = { ...period, year: period.year - 1 }
  const compared = { comparedPeriodEnd: quarterEnd(prior.year + qaqLastYear() - 2025, prior.quarter) }
  if (period.year === 2011) return { value: null, flags: { growthReason: 'first', paceReason: 'too-few' } }
  if (period.year === 2024 && period.quarter === 'Q3') return null
  if (period.year === 2025 && period.quarter === 'Q2') return { value: null, flags: { ...compared, growthReason: 'definition', paceReason: 'not-comparable' } }
  const value = revenueOf(period.year, period.quarter) / revenueOf(prior.year, prior.quarter) - 1
  const derived = period.quarter === 'Q4' ? { derivedQuarters: ['annual_minus_q1_q2_q3'] } : {}
  const longer = period.year === 2025 && period.quarter === 'Q4' ? { periodDaysDiffer: [98, 91] } : {}
  // As the feature store judges it: the base-2025 Q2 gap sits in every later quarter's window of eight.
  const pace = period.year < 2013 ? { paceReason: 'too-few' } : period.year >= 2025 ? { paceReason: 'not-comparable' } : { pace: 'Steady' }
  return { value, flags: { unit: 'fraction', basis: 'quarterly', ...compared, ...derived, ...longer, ...pace } }
}

/**
 * QAQ's served inflation per base fiscal year (finance-feature-store P6, `financial_ratios.inflation.v2`),
 * and the flags the feature store derives from it: `afterInflation` = (1 + g) / (1 + i) − 1 and the
 * price case. FY2018 and FY2020 grow below inflation (FY2020 shrinks); the pace word (P7) is served
 * from the seventh growth year. Invented.
 */
const QAQ_INFLATION = { 2012: 0.021, 2013: 0.015, 2014: 0.016, 2015: 0.001, 2016: 0.013, 2017: 0.021, 2018: 0.045, 2019: 0.018, 2020: 0.012, 2021: 0.047, 2022: 0.08, 2023: 0.041, 2024: 0.029, 2025: 0.027 }
function qaqPrices(baseYear, growth) {
  const inflation = QAQ_INFLATION[baseYear]
  const priceCase = Math.abs(growth - inflation) < 0.005 ? 'in-line' : growth > inflation ? 'above' : 'below'
  const pace = baseYear < 2018 ? { paceReason: 'too-few' } : { pace: baseYear >= 2023 ? 'Growing slower' : 'Steady' }
  // One month between them has no price index, so both years compare the other eleven.
  const inflationMonthsUsed = baseYear === 2016 || baseYear === 2017 ? 11 : 12
  return { inflation, inflationMonthsUsed, afterInflation: (1 + growth) / (1 + inflation) - 1, priceCase, ...pace }
}

/**
 * The typed growth fields finance-backend serves on every statement row (#229, ENG-395,
 * `app/financial_statements.py` `_growth_fields`), lifted here from the feature store's
 * `dataQualityFlags` the same way: an absent field is null; a growth row without a value or
 * reason, an annual growth row without `afterInflation` or reason, and a revenue growth row
 * without a pace word or reason get `not-published` (a row built before the field).
 */
function servedFields(row) {
  const flags = row.dataQualityFlags && typeof row.dataQualityFlags === 'object' ? row.dataQualityFlags : {}
  const growthRow = row.lineItemId.endsWith('_growth_yoy')
  const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null)
  const change = flags.currencyChange
  const out = {
    growthReason: flags.growthReason ?? null,
    periodMonths: flags.periodMonths ?? null,
    fiscalTransition: flags.fiscalTransition ?? null,
    currencyChange: change ? { fromCurrency: change.from, toCurrency: change.to, firstPeriodEnd: change.firstPeriodEnd, earlierPeriods: change.earlierPeriods ?? null, firstFiscalYear: change.firstFiscalYear ?? null } : null,
    periodDaysDiffer: flags.periodDaysDiffer ?? null,
    inflation: num(flags.inflation),
    inflationMonthsUsed: flags.inflationMonthsUsed ?? null,
    afterInflation: num(flags.afterInflation),
    priceCase: flags.priceCase ?? null,
    inflationReason: flags.inflationReason ?? null,
    pace: flags.pace ?? null,
    paceReason: flags.paceReason ?? null,
    paceFrom: flags.paceFrom ?? null,
  }
  if (growthRow && row.value === null && out.growthReason === null) out.growthReason = 'not-published'
  if (growthRow && row.periodType === 'annual' && out.afterInflation === null && out.inflationReason === null) out.inflationReason = 'not-published'
  if (row.lineItemId === 'revenue_growth_yoy' && out.pace === null && out.paceReason === null) out.paceReason = 'not-published'
  return { ...row, ...out }
}

export function tickerFinancialStatementsFixture(ticker, statementType, periodType = null) {
  const payload = statementsPayload(ticker, statementType, periodType)
  return { ...payload, rows: payload.rows.map(servedFields) }
}

function statementsPayload(ticker, statementType, periodType) {
  if (ticker === 'QAGX') {
    const rows = periodType === 'quarterly' ? [] : growthEdgeRows(statementType ?? 'income_statement')
    return { available: true, reason: rows.length ? null : 'no_financial_statement_rows', symbol: ticker, latestOnly: true, limit: 500, truncated: false, count: rows.length, rows }
  }
  if (ticker === 'QAQ' || ticker === 'QAQP') {
    const rows = qaqRows(statementType, periodType === 'quarterly' ? 'quarterly' : 'annual').map((row) => ({ ...row, symbol: ticker }))
    return { available: true, reason: rows.length ? null : 'no_financial_statement_rows', symbol: ticker, latestOnly: true, limit: 500, truncated: false, count: rows.length, rows }
  }
  if (periodType === 'quarterly') {
    const rows = quarterlyStatementRows(ticker, statementType)
    return { available: true, reason: rows.length ? null : 'no_financial_statement_rows', symbol: ticker, latestOnly: true, limit: 500, truncated: false, count: rows.length, rows }
  }
  const years = STATEMENT_FIXTURES[ticker] ?? []
  const rows = statementType && statementType !== 'income_statement'
    ? capitalStatementRows(ticker,statementType)
    : [...years].reverse().flatMap((entry) => Object.keys(LINE_LABELS).flatMap((lineItemId) => (
      entry[lineItemId] === null || entry[lineItemId] === undefined ? [] : [{
        symbol: ticker,
        statementType: 'income_statement',
        lineItemId,
        displayLabel: LINE_LABELS[lineItemId],
        value: entry[lineItemId],
        currency: /share_of_revenue|growth_yoy/.test(lineItemId) ? null : fixtureCurrency(ticker),
        periodType: 'annual',
        fiscalYear: entry.year,
        fiscalQuarter: null,
        periodEnd: `${entry.year}-09-30`,
        knownAt: `${entry.year}-11-01T00:00:00Z`,
        source: 'fixture',
        sourceUpdatedAt: null,
        ingestedAt: null,
        methodologyVersion: 'fixture',
        dataQualityFlags: {},
      }]
    )))
  return {
    available: true,
    reason: rows.length ? null : 'no_financial_statement_rows',
    symbol: ticker,
    latestOnly: true,
    limit: 500,
    truncated: false,
    count: rows.length,
    rows,
  }
}

/** Quarterly dividends per share for QAS since 2017, rising once a year. Invented. */
export function tickerCorporateActionsFixture(ticker) {
  const rows = []
  if (ticker === 'QAS') {
    for (let year = 2017; year <= 2026; year += 1) {
      for (const month of ['02', '05', '08', '11']) {
        const exDate = `${year}-${month}-09`
        if (exDate > '2026-09-30') continue
        const amount = Number((0.12 * 1.06 ** (year - 2017)).toFixed(3))
        rows.push({
          eventId: `qas-dividend-${exDate}`,
          symbol: 'QAS',
          actionType: 'dividend',
          exDate,
          paymentDate: null,
          cashAmount: amount,
          adjustedCashAmount: amount,
          frequency: 'quarterly',
          currency: 'USD',
          knownAt: `${exDate}T00:00:00Z`,
          source: 'fixture',
          methodologyVersion: 'fixture',
        })
      }
    }
  }
  if (ticker === 'QAK') {
    for (let year = 2017; year <= 2026; year += 1) {
      for (const month of ['03', '06', '09', '12']) {
        const exDate = `${year}-${month}-27`
        if (exDate > '2026-09-30') continue
        rows.push({
          eventId: `qak-dividend-${exDate}`, symbol: 'QAK', actionType: 'dividend', exDate, paymentDate: null,
          cashAmount: 361, adjustedCashAmount: 361, frequency: 'quarterly', currency: 'KRW',
          knownAt: `${exDate}T00:00:00Z`, source: 'fixture', methodologyVersion: 'fixture',
        })
      }
    }
  }
  rows.reverse()
  return {
    available: true,
    reason: rows.length ? null : 'no_corporate_action_event_observations',
    symbol: ticker,
    count: rows.length,
    rows,
  }
}

/** The unit that finance-feature-store gives each of these figures. A figure that is not here has none, and no page writes it. */
const FIGURE_UNITS = {
  operating_margin: 'fraction', net_margin: 'fraction', dividend_yield: 'fraction', payout_ratio: 'fraction',
  market_cap: 'amount', net_cash: 'amount', dividend_rate: 'amount', trailing_annual_dividend_rate: 'amount',
  expense_ratio: 'fraction', total_assets: 'amount', beta_3y: 'ratio', turnover_rate: 'fraction',
}

/** Latest fundamentals for the summary: the figures the Overview and Fundamentals share. */
export function tickerLatestFundamentalsFixture(ticker) {
  const rows = {
    QAS: [['operating_margin', 'Operating Margin', 0.302], ['net_margin', 'Net Margin', 0.241], ['net_cash', 'Net Cash', 42e9]],
    QAM: [['operating_margin', 'Operating Margin', 0.113], ['net_cash', 'Net Cash', -12.5e9]],
    QAK: [['operating_margin', 'Operating Margin', 0.121], ['net_cash', 'Net Cash', 82e12]],
    QAP: [['operating_margin', 'Operating Margin', 0.214], ['net_cash', 'Net Cash', 2e9]],
    // It paid nothing in the last year, and its source gives no payout ratio now.
    QAFUND: [['dividend_rate', 'Dividend Rate', 0], ['dividend_yield', 'Dividend Yield', 0], ['payout_ratio', 'Payout Ratio', null, 'not_in_reply']],
    QAFLC: [['total_assets', 'Total Assets', 41e9], ['dividend_yield', 'Dividend Yield', 0.013], ['beta_3y', 'Beta 3y', 1.02], ['expense_ratio', 'Expense Ratio', 0.0009]],
    QAFNL: [['total_assets', 'Total Assets', 2.1e9], ['dividend_rate', 'Dividend Rate', 0.62], ['dividend_yield', 'Dividend Yield', 0.015], ['beta_3y', 'Beta 3y', 0.94], ['turnover_rate', 'Turnover Rate', 0.21]],
    QAYIELD: [['dividend_rate', 'Dividend Rate', 1.04], ['dividend_yield', 'Dividend Yield', 0.12], ['payout_ratio', 'Payout Ratio', 2.5],
      ['trailing_annual_dividend_yield', 'Trailing Annual Dividend Yield', 0.12], ['trailing_annual_dividend_rate', 'Trailing Annual Dividend Rate', 1.04]],
  }[ticker] ?? []
  // The quote's market cap is this row's value. A price in pence has its company worth pounds.
  const marketCap = ['market_cap', 'Market Cap', Number(FIXTURE_TICKERS[ticker].marketCapText)]
  const currencies = { QAM: { net_cash: 'EUR' }, QAP: { market_cap: 'GBP', operating_margin: 'USD', net_cash: 'USD' } }[ticker]
  return [marketCap, ...rows].map(([metric, metricLabel, valueNumber, emptyReason = null]) => ({
    ticker,
    metric,
    metricLabel,
    valueNumber,
    valueDisplay: null,
    unit: FIGURE_UNITS[metric] ?? null,
    currency: currencies?.[metric] ?? fixtureCurrency(ticker),
    periodEnd: metric === 'net_cash' ? '2026-06-30' : '2025-09-30',
    asOf: metric === 'net_cash' ? '2026-09-30' : '2025-11-01',
    emptyReason,
  }))
}

/**
 * Reported valuation multiples (ticker-research-views-prd-78 phase 4), invented. QAS has three years of
 * weekly P/E and ten weeks of P/S; QAL none. QAM has ten weeks of P/E; its P/FCF has no value on its
 * newest day and its P/S stopped forty days ago, each with a past chart: P/FCF rose to its highest value
 * (`fall` below zero) and P/S fell to its lowest. Rows come newest first, as the read model orders them,
 * with one day revised. They end today, for a value to be one of today.
 */
export function tickerMarketMetricsFixture(ticker, metric) {
  const today = Math.floor(Date.now() / DAY_MS) * DAY_MS
  const plans = {
    QAS: { trailing_pe: { weeks: 156, base: 24, swing: 6 }, price_to_sales: { weeks: 10, base: 6.4, swing: 0.6 }, price_to_free_cash_flow: { weeks:1,base:30,swing:0 }, enterprise_value_to_ebitda: { weeks:1,base:20,swing:0 } },
    QAM: {
      trailing_pe: { weeks: 10, base: 31, swing: 4 }, price_to_sales: { weeks: 60, base: 9, swing: 1.4, fall: 0.4, end: today - 40 * DAY_MS },
      price_to_free_cash_flow: { weeks: 60, base: 44, swing: 1, fall: -0.5, end: today - DAY_MS, missing: 'not_in_reply' },
    },
    // Paused and not-tracked listings: multiples that stop at the last session (2026-09-23; ENDED_LAST_SESSION).
    QASUSP: { trailing_pe: { weeks: 60, base: 22, swing: 3, end: Date.UTC(2026, 8, 23) } },
    QAENDED: { trailing_pe: { weeks: 60, base: 14, swing: 2, end: Date.parse(`${ENDED_LAST_SESSION}T00:00:00Z`) } },
  }
  const plan = plans[ticker]?.[metric]
  const rows = []
  if (plan) {
    for (let week = 0; week < plan.weeks; week += 1) {
      const date = new Date((plan.end ?? today) - week * 7 * DAY_MS).toISOString().slice(0, 10)
      const value = Number((plan.base + plan.swing * Math.sin(week / 9) + (week % 5) * 0.15 + week * (plan.fall ?? 0)).toFixed(2))
      rows.push({
        symbol: ticker, metric, value, currency: null, observationDate: date,
        knownAt: `${date}T21:00:00Z`, source: 'fixture', sourceUpdatedAt: null, ingestedAt: null,
        methodologyVersion: 'fixture', dataQualityFlags: {},
      })
    }
    // An earlier, superseded reading of the latest day: the later one must win.
    rows.push({ ...rows[0], value: rows[0].value - 3, knownAt: `${rows[0].observationDate}T12:00:00Z` })
    if (plan.missing) {
      const date = new Date(today).toISOString().slice(0, 10)
      rows.unshift({ ...rows[0], value: null, observationDate: date, knownAt: `${date}T21:00:00Z`, dataQualityFlags: { emptyReason: plan.missing } })
    }
  }
  return { available: true, reason: rows.length ? null : 'no_market_metric_observations', symbol: ticker, count: rows.length, rows }
}

/** Disclosures: only QAS, a company, and QAFILED, a fund, have filed something. */
export function tickerDisclosuresFixture(ticker) {
  if (ticker === 'QAFILED') {
    const rows = [{ eventId: 'filing-1', symbol: ticker, domain: 'filings', eventType: 'filing', title: 'Annual report', occursAt: '2026-10-30', documentType: 'N-CSR', documentUrl: 'https://www.sec.gov/Archives/edgar/data/1/000000000026000001/report.htm' }]
    return { available: true, reason: null, symbol: ticker, count: 1, snapshotMode: 'latest', isPointInTime: false, unavailableDomains: [], rows }
  }
  const filing = (id, documentType, day, hour, title = 'SEC filing') => ({
    domain: 'filings', eventId: `${ticker}-filing-${id}`, symbol: ticker, eventType: 'filing', title, classification: 'issuer_disclosure', occursAt: day, occursAtRole: 'filing_date',
    knownAt: `${day}T00:00:00Z`, source: 'fixture', primarySource: 'fixture', sourceMetadata: null, dataQualityFlags: null, confidence: null, documentType,
    documentUrl: `https://www.sec.gov/fixture/${id}`, quote: null, ...moment('filing', day, 'out', { hour, place: 'America/New_York', knownOn: day }),
  })
  // Newest first. Forms of one kind have one title, and the current report of an evening is the one of the results of that day.
  const rows = ticker === 'QAS' ? [
    filing('late', 'NT 10-Q', '2026-08-14', '17:20'), filing('q3', '10-Q', '2026-08-03', '16:45'),
    filing('results', '8-K', '2026-07-30', '16:32'), filing('insider', '4', '2026-05-06', '18:01', 'FORM 4'), filing('q2', '10-Q', '2026-05-04', '16:45'),
  ] : []
  return { available: true, reason: null, symbol: ticker, count: rows.length, snapshotMode: 'latest', isPointInTime: false, unavailableDomains: [], rows }
}

/**
 * Revenue growth edge cases (QAGX, FY2004-FY2025, invented), shaped as finance-feature-store
 * serves them since main 1d9e0e8 (docs/financial-ratios-lot3.md "Growth reasons",
 * docs/statement-sources.md "Period lengths" and "Reporting-currency eras"):
 * - every published (EUR) revenue row carries `periodMonths`; the 9-month FY2015, after a change
 *   of year end, is in the earlier currency, so no published row names its length: its growth
 *   row says `transition` and FY2016's `after-transition`;
 * - reporting currency USD to EUR from FY2020: amounts are published only in EUR, so FY2004-FY2019
 *   revenue is not published; their growth is, flagged `earlierCurrency`; FY2020's revenue row
 *   carries `currencyChange` and its growth row is empty with `growthReason: currency`;
 * - revenue zero in FY2008, so FY2009's growth row is empty (`negative-base`);
 * - +180% in FY2011 (an acquisition, clipped).
 * - the price index is incomplete (`inflationReason: index-missing`): nothing is adjusted and the
 *   pace word is withheld (`no-prices`).
 * Every growth row without a value carries exactly one `growthReason`.
 */
function growthEdgeRows(statementType) {
  if (statementType !== 'income_statement') return []
  const revenue = { 2004: 1.0, 2005: 1.08, 2006: 1.15, 2007: 1.21, 2008: 0, 2009: 0.9, 2010: 0.97, 2011: 2.72, 2012: 2.9, 2013: 3.05,
    2014: 3.2, 2015: 2.5, 2016: 3.42, 2017: 3.6, 2018: 3.76, 2019: 3.9, 2020: 3.6, 2021: 3.85, 2022: 4.2, 2023: 4.4, 2024: 4.55, 2025: 4.7 }
  const endOf = (year) => (year === 2015 ? '2015-09-30' : year < 2015 ? `${year}-12-31` : `${year}-09-30`)
  const rows = []
  for (let year = 2004; year <= 2025; year += 1) {
    const eur = year >= 2020
    const periodEnd = endOf(year)
    const base = { symbol: 'QAGX', statementType: 'income_statement', periodType: 'annual', fiscalYear: year, fiscalQuarter: null, periodEnd,
      knownAt: `${year + 1}-02-15T00:00:00Z`, sourceUpdatedAt: null, ingestedAt: null, methodologyVersion: 'fixture' }
    const months = year === 2004 ? null : year === 2015 ? 9 : 12
    if (eur) {
      const flags = { periodMonths: months, ...(year === 2020 ? { currencyChange: { from: 'USD', to: 'EUR', firstPeriodEnd: periodEnd, firstFiscalYear: 2020, earlierPeriods: 16 } } : {}) }
      rows.push({ ...base, lineItemId: 'revenue', displayLabel: LINE_LABELS.revenue ?? 'Revenue', value: revenue[year] * 1e9, currency: 'EUR', source: 'fixture', dataQualityFlags: flags })
    }
    const before = revenue[year - 1]
    const growth = { ...base, lineItemId: 'revenue_growth_yoy', displayLabel: 'Revenue growth', currency: null, source: 'derived_reported_statements' }
    const era = eur ? {} : { earlierCurrency: 'USD' }
    // The price index is not complete yet (`index-missing`), so no year is adjusted and no pace word is served.
    const prices = { priceCase: 'none', paceReason: year < 2010 ? 'too-few' : 'no-prices' }
    const empty = (growthReason, emptyReason) => rows.push({ ...growth, value: null, ...(emptyReason ? { emptyReason } : {}), dataQualityFlags: { growthReason, ...era, ...prices, inflationReason: 'no-growth', ...(emptyReason ? { emptyReason } : {}) } })
    if (before === undefined) empty('first')
    else if (year === 2015) empty('transition')
    else if (year === 2016) empty('after-transition')
    else if (year === 2020) empty('currency')
    else if (before === 0) empty('negative-base', 'nonpositive_comparison_base')
    else rows.push({ ...growth, value: revenue[year] / before - 1, dataQualityFlags: { ...era, ...prices, inflationReason: 'index-missing' } })
  }
  return rows.sort((left, right) => right.periodEnd.localeCompare(left.periodEnd))
}
