/**
 * Synthetic ticker-page fixtures for browser QA.
 *
 * These symbols do not exist on any exchange and every value is invented. They
 * exist so layout checks can exercise the ticker hero with names of very
 * different lengths: the hero must adapt to whatever name the registry
 * supplies, from a few letters to a long legal name.
 */

const FIXTURE_TICKERS = {
  QASUSP: { name: 'Qa Suspended Company', price: 42, change: 0, changePercent: 0, marketCapText: '$1B' },
  // Suspended listings whose dates move with the clock, so the review stays ahead
  // (pauseFixtureDates). FAIL's history does not load; NONE has no stored history.
  QAPAUSE: { name: 'Qa Paused Pharma A/S', price: 642.1, change: 0, changePercent: 0, marketCapText: 'DKK 2.1T', exchange: 'CPH', currency: 'DKK' },
  QAPAUSEFAIL: { name: 'Qa Paused History Failed Inc.', price: 42, change: 0, changePercent: 0, marketCapText: '$1B' },
  QAPAUSENONE: { name: 'Qa Paused No History Inc.', price: 42, change: 0, changePercent: 0, marketCapText: '$1B' },
  // Listings that are not tracked any more (registry inactive, removed): history only.
  // ENDED's history stops on ENDED_LAST_SESSION; REMOVED has none stored.
  QAENDED: { name: 'Qa Retired Holdings Inc.', price: 18.4, change: 0, changePercent: 0, marketCapText: '$310M' },
  QAREMOVED: { name: 'Qa Removed Listing Corp.', price: 7.2, change: 0, changePercent: 0, marketCapText: '$90M' },
  // Limited coverage: a long price history, two of five dimensions scored, no fundamentals.
  QAPART: { name: 'Qa Partial Coverage Ltd.', price: 23.9, change: 0.31, changePercent: 1.31, marketCapText: '$2.4B' },
  QAHIST: {name:'Qa Full Price History Inc.',price:42,change:0,changePercent:0,marketCapText:'$1B'},
  QANEW: {name:'Qa Newly Listed Inc.',price:42,change:0,changePercent:0,marketCapText:'$1B'},
  // Ten years of prices, a long gap, and trading again for the last ~100 days: it is not new.
  QAREINST: {name:'Qa Reinstated Inc.',price:42,change:0,changePercent:0,marketCapText:'$1B'},
  QA30: {name:'Qa Thirty Five Years Inc.',price:40,change:0,changePercent:0,marketCapText:'$1B'},
  // ENG-272: the complete history streams after the page. QASLOW's arrives late, QAFAIL's never.
  QASLOW: {name:'Qa Slow History Inc.',price:42,change:0,changePercent:0,marketCapText:'$1B'},
  QARECOVER: {name:'Qa Recovered History Inc.',price:42,change:0,changePercent:0,marketCapText:'$1B'},
  QAFAIL: {name:'Qa Failed History Inc.',price:42,change:0,changePercent:0,marketCapText:'$1B'},
  // Quarterly design exploration: a foreign private issuer (20-F) that reports years only.
  QAF: { name: 'Qa Foreign Filer plc', price: 58.2, change: 0.4, changePercent: 0.69, marketCapText: '$62B' },
  // Quarterly exploration round 2: fifteen fiscal years with quarters, free cash flow negative in some quarters.
  QAQ: { name: 'Qa Fifteen Years of Quarters Inc.', price: 212.4, change: 1.1, changePercent: 0.52, marketCapText: '$1.2T' },
  // Quarterly exploration round 6: growth over a long history with a change of reporting currency, and a short one.
  QAG35: { name: 'Qa Thirty Five Years of Growth SE', price: 88.1, change: 0.3, changePercent: 0.34, marketCapText: '$41B' },
  QAGX: { name: 'Qa Growth Edge Cases plc', price: 12.6, change: 0.1, changePercent: 0.8, marketCapText: '$3.4B' },
  QAG3: { name: 'Qa Three Years Inc.', price: 23.4, change: -0.2, changePercent: -0.85, marketCapText: '$2.1B' },
  QAGI: { name: 'Qa Prices Both Ways KK', price: 31.2, change: 0.1, changePercent: 0.32, marketCapText: '$6.2B' },
  QAGT: { name: 'Qa High Inflation AS', price: 4.4, change: 0.05, changePercent: 1.1, marketCapText: '$0.9B' },
  QAS: { name: 'Qa Short Inc.', price: 341.07, change: 2.41, changePercent: 0.71, marketCapText: '$4.98T' },
  QAM: { name: 'Quality Assurance Micro Devices, Inc.', price: 630.63, change: -4.12, changePercent: -0.65, marketCapText: '$1.03T' },
  QAL: {
    name: 'Quality Assurance Northern Atlantic Semiconductor Manufacturing Company Limited',
    price: 1284.5,
    change: 12.3,
    changePercent: 0.97,
    marketCapText: '$812.4B',
    // The longest exchange label the site renders.
    exchange: 'NYQ',
  },
  // A won-listed company for the display-currency checks (lib/display-currency.ts).
  QAK: {
    name: 'Qa Korea Electronics Co., Ltd.',
    price: 75000,
    change: 1200,
    changePercent: 1.63,
    marketCapText: '₩447.7T',
    exchange: 'KSC',
    currency: 'KRW',
  },
}

// A coherent current snapshot for the long-history/model fixture only.
function modelCaptureTime() {
  const day = new Date()
  day.setUTCDate(day.getUTCDate()-1)
  while ([0,6].includes(day.getUTCDay())) day.setUTCDate(day.getUTCDate()-1)
  day.setUTCHours(22,0,0,0)
  return day
}

const PAUSED_FIXTURES = ['QAPAUSE', 'QAPAUSEFAIL', 'QAPAUSENONE']

/** True for the fixture listings that are suspended. */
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

/** The listing currency of a fixture ticker. */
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
  const requestedDays = Math.max(30, Number(periodDays) || (ticker==='QA30'?13_000:ticker==='QAHIST'?Math.floor((modelCaptureTime().getTime()-Date.UTC(2000,0,3))/DAY_MS):3650))
  const days = ticker === 'QANEW' ? Math.min(requestedDays, 120) : requestedDays
  const rows = []
  for (let offset = days; offset >= 0; offset -= 1) {
    const end = ['QA30', 'QANEW', 'QAHIST', 'QAREINST'].includes(ticker) ? modelCaptureTime().getTime()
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
 * Preserve the entire fixture, including 1991. Anchor weeks at the latest
 * close so the final row is also the latest quoted session.
 */
export function tickerPricePageFixture(ticker, resource, periodDays, endDate = '9999-12-31') {
  const rows = resource === 'ohlc' ? tickerOhlcFixture(ticker, periodDays) : tickerHistoryFixture(ticker, periodDays)
  if (Number(periodDays) > 0 && Number(periodDays) <= 365) return { rows: [...rows].reverse(), nextEnd: null, resolution: 'daily' }
  const weekly = rows.filter((_, i) => (rows.length - 1 - i) % 5 === 0)
    .filter(row => row.date <= endDate)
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
  const analystConsensus = ticker === 'QAS' ? {
    version:'analyst_consensus.v1',symbol:ticker,source:'yahoo_finance',observedAt,providerAsOf:null,
    currency:'USD',targets:{low:300,median:400,mean:410,high:480},analystOpinionCount:12,
    recommendation:'buy',referencePrice:{value:320,currency:'USD',asOf:observedAt},medianUpside:.25,
  } : ticker === 'QAM' ? {
    version:'analyst_consensus.v1',symbol:ticker,source:'yahoo_finance',observedAt,providerAsOf:null,
    currency:'EUR',targets:{low:75,median:null,mean:100,high:120},analystOpinionCount:null,
    recommendation:null,referencePrice:null,medianUpside:null,
  } : null
  return {
    ticker, analystConsensus,
    ...suspensionFields(ticker),
    lifecycle_revision: 'synthetic-lifecycle-revision',
    asset: { assetType: 'equity', currency: fixtureCurrency(ticker), exchange: fixture.exchange ?? 'NASDAQ', exchangeMic: null, region: fixture.currency === 'KRW' ? 'KR' : 'US' },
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
      symbol: ticker, source: 'yahoo_finance', unit: 'fraction', providerAsOf: null,
      observedAt: new Date(Date.now() - (ticker === 'QAK' ? 15 * DAY_MS : 60_000)).toISOString(),
      institutionsFraction: ticker === 'QAM' ? null : .9,
      insidersFraction: ticker === 'QAM' ? 0 : .2,
    } : null,
    earningsModelInputs: ticker==='QA30'||ticker==='QASUSP'?{
      version:'earnings_model_inputs.v1',symbol:ticker,source:'yahoo_finance',currency:'USD',eps:2,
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
      earningsDate: ticker === 'QAS' ? new Date(Date.now() + 2 * DAY_MS).toISOString().slice(0, 10)
        : ticker === 'QAM' ? '2000-01-01' : '2026-11-03',
      earningsTime: null,
      epsEstimate: null,
      revenueEstimate: null,
      fiscalPeriod: null,
      asOf,
    },
    earningsHistory: ticker === 'QAS' ? [
      { ticker, earningsDate: '2026-07-30', fiscalPeriod: '2026Q3', epsActual: 2, epsEstimate: 1.8,
        epsSurprisePct: null, revenueActual: null, revenueEstimate: null, revenueSurprisePct: null },
      { ticker, earningsDate: '2026-04-30', fiscalPeriod: '2026Q2', epsActual: 1.5, epsEstimate: 1.4,
        epsSurprisePct: null, revenueActual: null, revenueEstimate: null, revenueSurprisePct: null },
      // No estimate this quarter: the table shows the missing-value mark with its reason.
      { ticker, earningsDate: '2026-01-29', fiscalPeriod: '2026Q1', epsActual: 1.3, epsEstimate: null,
        epsSurprisePct: null, revenueActual: null, revenueEstimate: null, revenueSurprisePct: null },
    ] : [],
    ...(['QAS', 'QAM'].includes(ticker) ? { profile: {
      ticker, about: 'A synthetic company description for browser QA.',
      aboutSource: ticker === 'QAS' ? 'yahoo_finance' : 'data_ops', aboutFetchedAt: '2026-10-30T23:55:00Z',
      returns: {}, price: {}, snapshot: [], holdings: [], sectorWeights: [],
      profile: [], portfolio: [], distributions: [], risk: [],
    } } : {}),
    componentMissingInputs: [],
    ...(ticker === 'QAPART' ? { scorecard: partialScorecardFixture() } : {}),
    // A newly listed company's score is not built yet (as in e2e/fixtures/personal.mjs).
    ...(ticker === 'QANEW' ? { scorecard: pendingScorecardFixture() } : {}),
    ...listingsFixture(ticker),
  }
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

/**
 * Company events for the expanded chart's Events layer. Invented, deterministic,
 * and only for QAS: quarterly results and dividends over three years, two events
 * a day apart (they must stack), and a results date that was revised (the later
 * revision must win). QAM and QAL report no events.
 */
export function tickerEventsFixture(ticker) {
  const rows = []
  if (ticker === 'QAS') {
    const day = (offset) => new Date(LAST_DATE - offset * DAY_MS).toISOString().slice(0, 10)
    for (let quarter = 0; quarter < 12; quarter += 1) {
      const offset = 68 + quarter * 91
      rows.push({
        domain: 'earningsEvents', eventId: `qas-earnings-${quarter}`, symbol: 'QAS', eventType: 'earnings',
        title: `QAS quarterly results (fixture ${12 - quarter})`, classification: 'scheduled',
        occursAt: day(offset), occursAtRole: 'event_date', knownAt: `${day(offset + 30)}T00:00:00Z`,
        source: 'fixture', primarySource: 'fixture', sourceMetadata: null, dataQualityFlags: null, confidence: null,
      })
      rows.push({
        domain: 'corporateActions', eventId: `qas-dividend-${quarter}`, symbol: 'QAS', eventType: 'cash_dividend',
        title: 'QAS quarterly dividend (fixture)', classification: 'declared',
        occursAt: day(offset + 1), occursAtRole: 'ex_date', knownAt: `${day(offset + 20)}T00:00:00Z`,
        source: 'fixture', primarySource: 'fixture', sourceMetadata: null, dataQualityFlags: null, confidence: null,
      })
    }
    // An earlier, superseded date for the latest results.
    rows.push({
      domain: 'earningsEvents', eventId: 'qas-earnings-0', symbol: 'QAS', eventType: 'earnings',
      title: 'QAS quarterly results (fixture 12)', classification: 'scheduled',
      occursAt: day(75), occursAtRole: 'event_date', knownAt: `${day(120)}T00:00:00Z`,
      source: 'fixture', primarySource: 'fixture', sourceMetadata: null, dataQualityFlags: null, confidence: null,
    })
    rows.push({
      domain: 'investorEvents', eventId: 'qas-meeting', symbol: 'QAS', eventType: 'shareholder_meeting',
      title: 'QAS annual shareholder meeting (fixture)', classification: 'scheduled',
      occursAt: day(150), occursAtRole: 'event_date', knownAt: `${day(200)}T00:00:00Z`,
      source: 'fixture', primarySource: 'fixture', sourceMetadata: null, dataQualityFlags: null, confidence: null,
    })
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
        source: 'fixture', primarySource: 'fixture', sourceMetadata: null, dataQualityFlags: null, confidence: null,
      })
      rows.push({
        domain: 'corporateActions', eventId: `${ticker}-dividend-${quarter}`, symbol: ticker, eventType: 'cash_dividend',
        title: `${ticker} quarterly dividend (fixture)`, classification: 'declared',
        occursAt: day(offset + 1), occursAtRole: 'ex_date', knownAt: `${day(offset + 20)}T00:00:00Z`,
        source: 'fixture', primarySource: 'fixture', sourceMetadata: null, dataQualityFlags: null, confidence: null,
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
 * Quarterly statements for the quarterly design exploration (QAS only; QAF files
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
 * (`POST /__qa/statement-window?years=2`), so every other spec keeps full history.
 */
export function cutStatementWindow(payload, years) {
  if (!years || !payload?.rows) return payload
  const since = `${2026 - years}-09-30`
  const rows = payload.rows.filter((row) => row.periodEnd >= since)
  return { ...payload, rows, count: rows.length }
}

/**
 * QAQ: FY2011-FY2025 (years end Sep 30) and FY2026 Q1-Q3, every statement in both
 * periods. Annual flows are the sum of their quarters; Q4 is worked out from the
 * annual report, cash-flow Q2/Q3 from year-to-date totals. Free cash flow quarters
 * are irregular, a few below zero; FY2020 is negative. Quarterly `revenue_growth_yoy` stands for the
 * backend series proposed in round 2 (not served today: feature-store
 * `financial_ratios.py` publishes growth and shares of revenue for annual
 * periods only). Invented.
 */
function qaqRows(statementType, periodType) {
  const rows = []
  const add = (period, statement, lineItemId, value, extra = {}) => rows.push({
    symbol: 'QAQ', statementType: statement, lineItemId, displayLabel: LINE_LABELS[lineItemId] ?? lineItemId, value,
    currency: /share_of_revenue|growth_yoy/.test(lineItemId) ? null : 'USD',
    periodType: period.quarter ? 'quarterly' : 'annual', fiscalYear: period.year, fiscalQuarter: period.quarter ?? null,
    periodEnd: period.periodEnd, knownAt: `${period.periodEnd}T00:00:00Z`, source: 'fixture', sourceUpdatedAt: null, ingestedAt: null,
    methodologyVersion: 'fixture', dataQualityFlags: { periodCalendar: 'fiscal', ...(extra.flags ?? {}) }, ...(extra.row ?? {}),
  })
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
        if (period.year > 2011) add(period, statement, 'revenue_growth_yoy', revenueOf(period.year, period.quarter) / revenueOf(period.year - 1, period.quarter) - 1, { row: { source: 'derived_reported_statements' } })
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
        const known = period.periodEnd
        add(period, statement, 'cash_and_equivalents', cash, { row: { knownAt: known } })
        add(period, statement, 'total_debt', debt, { row: { knownAt: known } })
        add(period, statement, 'net_cash', cash - debt, { flags: { inputValues: { cash_and_equivalents: cash, total_debt: debt }, inputKnownAt: { cash_and_equivalents: known, total_debt: known } }, row: { source: 'derived_reported_statements' } })
      }
    }
  } else {
    for (let year = 2011; year <= 2025; year += 1) {
      const period = { year, periodEnd: `${year}-09-30` }
      const sum = (of) => ['Q1', 'Q2', 'Q3', 'Q4'].reduce((acc, quarter) => acc + of(year, quarter), 0)
      if (statement === 'income_statement') {
        add(period, statement, 'revenue', sum(revenueOf))
        add(period, statement, 'operating_income', sum(revenueOf) * 0.28)
        add(period, statement, 'operating_income_share_of_revenue', 0.26 + 0.004 * (year - 2011), { row: { source: 'derived_reported_statements' } })
        if (year > 2011) add(period, statement, 'revenue_growth_yoy', sum(revenueOf) / ['Q1', 'Q2', 'Q3', 'Q4'].reduce((acc, quarter) => acc + revenueOf(year - 1, quarter), 0) - 1, { row: { source: 'derived_reported_statements' } })
      }
      if (statement === 'cash_flow') {
        add(period, statement, 'free_cash_flow', sum(fcfOf), { row: { definitionId: 'sec_selection.free_cash_flow.v1' } })
        add(period, statement, 'dividends_paid_amount', (1e9 + (year - 2011) * 0.1e9) * 4, { row: { source: 'derived_reported_statements' } })
      }
      if (statement === 'balance_sheet') {
        const i = (year - 2011) * 4 + 4
        const cash = 20e9 + i * 0.5e9
        const debt = 30e9 + i * 0.2e9
        const known = period.periodEnd
        add(period, statement, 'cash_and_equivalents', cash, { row: { knownAt: known } })
        add(period, statement, 'total_debt', debt, { row: { knownAt: known } })
        add(period, statement, 'net_cash', cash - debt, { flags: { inputValues: { cash_and_equivalents: cash, total_debt: debt }, inputKnownAt: { cash_and_equivalents: known, total_debt: known } }, row: { source: 'derived_reported_statements' } })
      }
    }
  }
  return rows.sort((left, right) => right.periodEnd.localeCompare(left.periodEnd))
}

export function tickerFinancialStatementsFixture(ticker, statementType, periodType = null) {
  if (ticker === 'QAG35' || ticker === 'QAG3' || ticker === 'QAGX' || ticker === 'QAGI' || ticker === 'QAGT') {
    const rows = periodType === 'quarterly' ? [] : ticker === 'QAGX' ? growthEdgeRows(statementType ?? 'income_statement')
      : ticker === 'QAGI' || ticker === 'QAGT' ? growthPriceRows(ticker, statementType ?? 'income_statement') : growthHistoryRows(ticker, statementType ?? 'income_statement')
    return { available: true, reason: rows.length ? null : 'no_financial_statement_rows', symbol: ticker, latestOnly: true, limit: 500, truncated: false, count: rows.length, rows }
  }
  if (ticker === 'QAQ') {
    const rows = qaqRows(statementType, periodType === 'quarterly' ? 'quarterly' : 'annual')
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

/** Latest fundamentals for the summary: the figures the Overview and Fundamentals share. */
export function tickerLatestFundamentalsFixture(ticker) {
  const rows = {
    QAS: [['operating_margin', 'Operating Margin', 0.302], ['net_margin', 'Net Margin', 0.241], ['net_cash', 'Net Cash', 42e9]],
    QAM: [['operating_margin', 'Operating Margin', 0.113], ['net_cash', 'Net Cash', -12.5e9]],
    QAK: [['operating_margin', 'Operating Margin', 0.121], ['net_cash', 'Net Cash', 82e12]],
  }[ticker] ?? []
  return rows.map(([metric, metricLabel, valueNumber]) => ({
    ticker,
    metric,
    metricLabel,
    valueNumber,
    valueDisplay: null,
    unit: null,
    currency: ticker === 'QAM' && metric === 'net_cash' ? 'EUR' : fixtureCurrency(ticker),
    periodEnd: metric === 'net_cash' ? '2026-06-30' : '2025-09-30',
    asOf: metric === 'net_cash' ? '2026-09-30' : '2025-11-01',
  }))
}

/**
 * Valuation multiples from market metrics. Invented. QAS reports three years of
 * weekly P/E and ten weeks of P/S; QAM ten weeks of P/E; QAL none. Rows come
 * newest first, as the read model orders them, with one day revised.
 */
export function tickerMarketMetricsFixture(ticker, metric) {
  const plans = {
    QAS: { trailing_pe: { weeks: 156, base: 24, swing: 6 }, price_to_sales: { weeks: 10, base: 6.4, swing: 0.6 }, price_to_free_cash_flow: { weeks:1,base:30,swing:0 }, enterprise_value_to_ebitda: { weeks:1,base:20,swing:0 } },
    QAM: { trailing_pe: { weeks: 10, base: 31, swing: 4 } },
    // Paused and not-tracked listings: multiples that stop at the last session (2026-09-23; ENDED_LAST_SESSION).
    QASUSP: { trailing_pe: { weeks: 60, base: 22, swing: 3, end: Date.UTC(2026, 8, 23) } },
    QAENDED: { trailing_pe: { weeks: 60, base: 14, swing: 2, end: Date.parse(`${ENDED_LAST_SESSION}T00:00:00Z`) } },
  }
  const plan = plans[ticker]?.[metric]
  const rows = []
  if (ticker === 'QAM' && metric === 'price_to_free_cash_flow') {
    rows.push({symbol:ticker,metric,value:null,currency:null,observationDate:'2026-09-30',knownAt:'2026-09-30'},
      {symbol:ticker,metric,value:20,currency:null,observationDate:'2026-09-29',knownAt:'2026-09-29'})
  }
  if (plan) {
    for (let week = 0; week < plan.weeks; week += 1) {
      const date = new Date((plan.end ?? LAST_DATE) - week * 7 * DAY_MS).toISOString().slice(0, 10)
      const value = Number((plan.base + plan.swing * Math.sin(week / 9) + (week % 5) * 0.15).toFixed(2))
      rows.push({
        symbol: ticker, metric, value, currency: null, observationDate: date,
        knownAt: `${date}T21:00:00Z`, source: 'fixture', sourceUpdatedAt: null, ingestedAt: null,
        methodologyVersion: 'fixture', dataQualityFlags: {},
      })
    }
    // An earlier, superseded reading of the latest day: the later one must win.
    if (rows.length) rows.push({ ...rows[0], value: rows[0].value - 3, knownAt: `${rows[0].observationDate}T12:00:00Z` })
  }
  return { available: true, reason: rows.length ? null : 'no_market_metric_observations', symbol: ticker, count: rows.length, rows }
}

/**
 * Equity capital events. Invented. QAS reports quarterly buyback executions
 * since 2019 and one shelf registration with an executed amount, which is not
 * a buyback and must be left out. QAM and QAL report none.
 */
export function tickerEquityCapitalEventsFixture(ticker) {
  const rows = []
  if (ticker === 'QAS') {
    for (let year = 2019; year <= 2026; year += 1) {
      for (const [start, end] of [['01-01', '03-31'], ['04-01', '06-30'], ['07-01', '09-30'], ['10-01', '12-31']]) {
        const periodEnd = `${year}-${end}`
        if (periodEnd > '2026-09-30') continue
        const averagePrice = Number((150 + (year - 2019) * 22 + Number(end.slice(0, 2)) * 0.8).toFixed(2))
        const shares = Math.round((22e6 - (year - 2019) * 1.2e6))
        rows.push({
          eventId: `qas-buyback-${periodEnd}`, eventFamily: 'capital_return', eventType: 'share_repurchase', eventSubtype: 'open_market',
          programName: null, announcementDate: null, filingDate: null, effectiveDate: null,
          periodStart: `${year}-${start}`, periodEnd, amountExecuted: Math.round(shares * averagePrice),
          shareCountExecuted: shares, averagePrice, currency: 'USD', knownAt: `${periodEnd}T00:00:00Z`, source: 'fixture',
        })
      }
    }
    rows.push({
      eventId: 'qas-shelf-2024', eventFamily: 'capital_raise', eventType: 'shelf_registration', eventSubtype: null,
      programName: null, announcementDate: '2024-02-01', filingDate: '2024-02-01', effectiveDate: null,
      periodStart: null, periodEnd: null, amountExecuted: 3e9, shareCountExecuted: null, averagePrice: null,
      currency: 'USD', knownAt: '2024-02-01T00:00:00Z', source: 'fixture',
    })
  }
  rows.reverse()
  return { available: true, reason: rows.length ? null : 'no_equity_capital_event_observations', symbol: ticker, count: rows.length, rows }
}

/** Disclosures for QAS: one invented guidance update, for the Events layer. */
export function tickerDisclosuresFixture(ticker) {
  const rows = ticker === 'QAS' ? [{
    domain: 'guidance', eventId: 'qas-guidance-2026-05', symbol: 'QAS', eventType: 'revenue_guidance',
    title: 'Full-year revenue outlook', classification: 'candidate', occursAt: '2026-05-04T00:00:00Z',
    occursAtRole: 'observed_at', knownAt: '2026-05-04T00:00:00Z', source: 'fixture', primarySource: null,
    sourceMetadata: {}, dataQualityFlags: {}, confidence: 'high',
  }] : []
  return { available: true, reason: null, symbol: ticker, count: rows.length, snapshotMode: 'latest', isPointInTime: false, unavailableDomains: [], rows }
}

/**
 * Round 6 (growth without a table): QAG35 reports FY1991-FY2025 and moves its reporting
 * currency from USD to EUR in FY2019 (the first EUR year carries the proposed
 * `reportingCurrencyChange` flag, and no growth row across the change, as the pipeline
 * returns none); QAG3 has FY2023-FY2025 only. Revenue and revenue growth only. Invented.
 */
function growthHistoryRows(ticker, statementType) {
  if (statementType !== 'income_statement') return []
  const growth = ticker === 'QAG3'
    ? { 2024: 0.18, 2025: 0.12 }
    : { 1992: 0.19, 1993: 0.17, 1994: 0.2, 1995: 0.16, 1996: 0.14, 1997: 0.15, 1998: 0.12, 1999: 0.13, 2000: 0.08, 2001: -0.05, 2002: 0.01,
        2003: 0.07, 2004: 0.1, 2005: 0.09, 2006: 0.11, 2007: 0.08, 2008: 0.03, 2009: -0.08, 2010: 0.07, 2011: 0.06, 2012: 0.05,
        2013: 0.06, 2014: 0.05, 2015: 0.04, 2016: 0.03, 2017: 0.05, 2018: 0.04, 2019: 0.03, 2020: -0.04, 2021: 0.11, 2022: 0.09,
        2023: 0.05, 2024: 0.04, 2025: 0.03 }
  const first = ticker === 'QAG3' ? 2023 : 1991
  const rows = []
  let level = ticker === 'QAG3' ? 1.2e9 : 3e9
  for (let year = first; year <= 2025; year += 1) {
    if (year > first) level *= 1 + growth[year]
    const eur = ticker === 'QAG35' && year >= 2019
    const currency = eur ? 'EUR' : 'USD'
    const periodEnd = `${year}-12-31`
    const base = { symbol: ticker, statementType: 'income_statement', periodType: 'annual', fiscalYear: year, fiscalQuarter: null, periodEnd,
      knownAt: `${year + 1}-02-15T00:00:00Z`, sourceUpdatedAt: null, ingestedAt: null, methodologyVersion: 'fixture' }
    rows.push({ ...base, lineItemId: 'revenue', displayLabel: LINE_LABELS.revenue ?? 'Revenue', value: eur ? level * 0.89 : level, currency, source: 'fixture',
      dataQualityFlags: year === 2019 && eur ? { reportingCurrencyChange: { from: 'USD', to: 'EUR', firstPeriodEnd: periodEnd } } : {} })
    const changed = ticker === 'QAG35' && year === 2019
    if (year > first && !changed) rows.push({ ...base, lineItemId: 'revenue_growth_yoy', displayLabel: 'Revenue growth', value: growth[year], currency: null, source: 'derived_reported_statements', dataQualityFlags: {} })
  }
  return rows.sort((left, right) => right.periodEnd.localeCompare(left.periodEnd))
}

/**
 * Round 7 edge cases (QAGX, FY2004-FY2025, invented): revenue zero in FY2008 (round 12: a
 * fall cannot exceed 100%), so FY2009 has no meaningful growth; +180% in FY2011 (an
 * acquisition); a 9-month transition year FY2015 (the `fiscalTransition` flag, proposed),
 * so FY2015 and FY2016 have no growth; reporting currency USD to EUR from FY2020.
 */
function growthEdgeRows(statementType) {
  if (statementType !== 'income_statement') return []
  // Round 12: revenue cannot fall more than 100%; FY2008 is zero (a business wound down and
  // restarted), so FY2008 reads -100% and FY2009 has no meaningful growth.
  const revenue = { 2004: 1.0, 2005: 1.08, 2006: 1.15, 2007: 1.21, 2008: 0, 2009: 0.9, 2010: 0.97, 2011: 2.72, 2012: 2.9, 2013: 3.05,
    2014: 3.2, 2015: 2.5, 2016: 3.42, 2017: 3.6, 2018: 3.76, 2019: 3.9, 2020: 3.6, 2021: 3.85, 2022: 4.2, 2023: 4.4, 2024: 4.55, 2025: 4.7 }
  const rows = []
  for (let year = 2004; year <= 2025; year += 1) {
    const eur = year >= 2020
    const periodEnd = year === 2015 ? '2015-09-30' : year < 2015 ? `${year}-12-31` : `${year}-09-30`
    const base = { symbol: 'QAGX', statementType: 'income_statement', periodType: 'annual', fiscalYear: year, fiscalQuarter: null, periodEnd,
      knownAt: `${year + 1}-02-15T00:00:00Z`, sourceUpdatedAt: null, ingestedAt: null, methodologyVersion: 'fixture' }
    const flags = year === 2015 ? { fiscalTransition: { months: 9, previousYearEnd: '12-31', newYearEnd: '09-30' } } : year === 2020 ? { reportingCurrencyChange: { from: 'USD', to: 'EUR', firstPeriodEnd: periodEnd } } : {}
    rows.push({ ...base, lineItemId: 'revenue', displayLabel: LINE_LABELS.revenue ?? 'Revenue', value: revenue[year] * 1e9, currency: eur ? 'EUR' : 'USD', source: 'fixture', dataQualityFlags: flags })
    const before = revenue[year - 1]
    // As the pipeline does today: growth needs a positive prior year, the same currency and a prior year end 350-380 days earlier.
    const comparable = before !== undefined && before > 0 && year !== 2015 && year !== 2020
    if (comparable) rows.push({ ...base, lineItemId: 'revenue_growth_yoy', displayLabel: 'Revenue growth', value: revenue[year] / before - 1, currency: null, source: 'derived_reported_statements', dataQualityFlags: {} })
  }
  return rows.sort((left, right) => right.periodEnd.localeCompare(left.periodEnd))
}

/**
 * Round 12 price cases (invented revenue, rounded real price changes in the fixture CPI):
 * QAGI reports in JPY, FY2004-FY2025: deflation with positive growth (FY2010), deflation with
 * negative growth above the price fall (FY2009) and below it (FY2021), negative growth with
 * positive inflation (FY2022), growth below inflation (FY2023), in line (FY2018).
 * QAGT reports in TRY, FY2016-FY2025: inflation above 10% every year, so nothing is adjusted.
 */
function growthPriceRows(ticker, statementType) {
  if (statementType !== 'income_statement') return []
  const growth = ticker === 'QAGI'
    ? { 2005: 0.03, 2006: 0.04, 2007: 0.035, 2008: 0.02, 2009: -0.008, 2010: 0.025, 2011: 0.03, 2012: 0.02, 2013: 0.04, 2014: 0.05, 2015: 0.03,
        2016: 0.02, 2017: 0.025, 2018: 0.013, 2019: 0.03, 2020: 0.01, 2021: -0.03, 2022: -0.02, 2023: 0.015, 2024: 0.045, 2025: 0.04 }
    : { 2017: 0.21, 2018: 0.25, 2019: 0.18, 2020: 0.2, 2021: 0.31, 2022: 0.85, 2023: 0.6, 2024: 0.52, 2025: 0.3 }
  const first = ticker === 'QAGI' ? 2004 : 2016
  const currency = ticker === 'QAGI' ? 'JPY' : 'TRY'
  let level = ticker === 'QAGI' ? 800e9 : 9e9
  const rows = []
  for (let year = first; year <= 2025; year += 1) {
    if (year > first) level *= 1 + growth[year]
    const periodEnd = `${year}-03-31`
    const base = { symbol: ticker, statementType: 'income_statement', periodType: 'annual', fiscalYear: year, fiscalQuarter: null, periodEnd,
      knownAt: `${year}-05-15T00:00:00Z`, sourceUpdatedAt: null, ingestedAt: null, methodologyVersion: 'fixture' }
    rows.push({ ...base, lineItemId: 'revenue', displayLabel: LINE_LABELS.revenue ?? 'Revenue', value: level, currency, source: 'fixture', dataQualityFlags: {} })
    if (year > first) rows.push({ ...base, lineItemId: 'revenue_growth_yoy', displayLabel: 'Revenue growth', value: growth[year], currency: null, source: 'derived_reported_statements', dataQualityFlags: {} })
  }
  return rows.sort((left, right) => right.periodEnd.localeCompare(left.periodEnd))
}
