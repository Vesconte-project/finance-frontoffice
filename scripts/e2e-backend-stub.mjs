/**
 * Deterministic fixture backend for browser QA.
 *
 * The market atlas page fetches its atlas server-side, so a Playwright
 * page.route() mock cannot reach it. This serves the weekly atlas endpoints
 * from repository-owned synthetic data, a homepage briefing, an empty Picks
 * ranking (or, with E2E_STUB_PICKS=ranked, a gated one), the free weekly ranking
 * (E2E_STUB_WEEKLY=empty or down for its other states), about 640 invented companies with
 * their figures (E2E_STUB_COMPANIES=five, six, down or limit), synthetic ticker pages,
 * a company page over its limit (QALIMIT), a failing converted summary (QAS in KRW),
 * a synthetic public calendar, and the AI tools and connections.
 * Browser QA needs no external backend infrastructure or credentials.
 *
 * Every other path answers 503, which is what the app already sees when no
 * backend is reachable. That keeps the unrelated specs on the behaviour they
 * were written against.
 */
import { createServer } from 'node:http'
import {
  atlasCompanyFixture,
  atlasOverviewFixture,
  atlasZoneFixture,
  MEMBERS,
  instrumentIndexFixture,
} from '../e2e/fixtures/market-atlas.mjs'
import { instrumentIndicatorFixture, instrumentIndicatorRows } from '../e2e/fixtures/instrument-indicators.mjs'
import { instrumentCountriesFixture, instrumentCountriesRows } from '../e2e/fixtures/instrument-countries.mjs'
import { insiderTradesFixture } from '../e2e/fixtures/insider-trades.mjs'
import { instrumentCompaniesFixture } from '../e2e/fixtures/instrument-companies.mjs'
import { instrumentMarketCompaniesFixture } from '../e2e/fixtures/instrument-market-companies.mjs'
import { AUCTION_STATES, setAuctions } from '../e2e/fixtures/instrument-auctions.mjs'
import { instrumentEventsFixture } from '../e2e/fixtures/instrument-events.mjs'
import { instrumentForecastsFixture } from '../e2e/fixtures/instrument-forecasts.mjs'
import { instrumentRatesFixture, instrumentRatesRows } from '../e2e/fixtures/instrument-rates.mjs'
import { instrumentYieldGapsFixture } from '../e2e/fixtures/instrument-yield-gaps.mjs'
import { instrumentBondFundsFixture } from '../e2e/fixtures/instrument-bond-funds.mjs'
import { instrumentCurrenciesFixture, instrumentCurrenciesRows } from '../e2e/fixtures/instrument-currencies.mjs'
import { instrumentMarketsFixture, instrumentMarketsRows } from '../e2e/fixtures/instrument-markets.mjs'
import { instrumentCommodityCompaniesFixture } from '../e2e/fixtures/instrument-commodity-companies.mjs'
import { instrumentCommoditiesFixture, instrumentCommoditiesRows } from '../e2e/fixtures/instrument-commodities.mjs'
import { instrumentLendingFixture, instrumentLendingRows } from '../e2e/fixtures/instrument-lending.mjs'
import { instrumentCompanyDebtFixture, instrumentCompanyDebtRows } from '../e2e/fixtures/instrument-company-debt.mjs'
import { instrumentProbabilitiesFixture, instrumentProbabilitiesRows } from '../e2e/fixtures/instrument-probabilities.mjs'
import { instrumentCommoditySupplyFixture, instrumentCommoditySupplyRows } from '../e2e/fixtures/instrument-commodity-supply.mjs'
import { instrumentBreaksFixture, instrumentBreaksRows } from '../e2e/fixtures/instrument-breaks.mjs'
import { instrumentRateBreaksFixture, instrumentRateBreaksRows } from '../e2e/fixtures/instrument-rate-breaks.mjs'
import { instrumentPropertyFixture, instrumentPropertyRows } from '../e2e/fixtures/instrument-property.mjs'
import { instrumentStudyLinesFixture, instrumentStudyLinesRows } from '../e2e/fixtures/instrument-study-lines.mjs'
import { instrumentTimesFixture } from '../e2e/fixtures/instrument-times.mjs'
import { instrumentListedRows } from '../e2e/fixtures/instrument-listed.mjs'
import { instrumentIndexFundsFixture, instrumentIndexFundsRows } from '../e2e/fixtures/instrument-index-funds.mjs'
import { instrumentFundFixture, instrumentFundRows } from '../e2e/fixtures/instrument-funds.mjs'
import {
  compareFixture,
  influenceFixture,
  movementFixture,
  setFixture,
  proCompanyFixture,
  proOverviewFixture,
  testFixture,
  themeFixture,
  themesFixture,
  weeksFixture,
} from '../e2e/fixtures/market-atlas-pro.mjs'
import { withManyRegions } from '../e2e/fixtures/atlas-many-regions.mjs'
import { aiConnectionsFixture, aiRefusal, aiToolAnswer, aiToolsFixture } from '../e2e/fixtures/ai-access.mjs'
import { calendarFails, calendarFixture } from '../e2e/fixtures/calendar.mjs'
import { canaryRankingFixture } from '../e2e/fixtures/picks-canary.mjs'
import { weeklyRankingFixture } from '../e2e/fixtures/picks-weekly.mjs'
import { companyFiguresFixture, companyHistoryFixture, companyOhlcFixture, companySummaryFixture, isFixtureCompany } from '../e2e/fixtures/companies.mjs'
import { annotateFixture, currenciesFixture, isListedCurrency, unsupportedCurrencyFixture } from '../e2e/fixtures/display-currency.mjs'
import {
  fixtureCurrency,
  isFixtureTicker,
  tickerCorporateActionsFixture,
  tickerDisclosuresFixture,
  tickerEventsFixture,
  tickerFinancialStatementsFixture,
  tickerHistoryFixture,
  tickerPricePageFixture,
  tickerMarketMetricsFixture,
  tickerOhlcFixture,
  tickerTechnicalSeriesFixture,
  tickerSummaryFixture,
  cutStatementWindow,
} from '../e2e/fixtures/ticker-page.mjs'
import {
  PERSONAL_ACCOUNT_ID,
  PERSONAL_ORGANIZATION_ACCOUNT_ID,
  PERSONAL_SCENARIOS,
  PERSONAL_TICKERS,
  PERSONAL_MORE_TICKERS,
  PERSONAL_WATCHED_TICKERS,
  PERSONAL_USER_ID,
  personalRun,
  personalScorecard,
} from '../e2e/fixtures/personal.mjs'
import { createRemovals, organizationOf, REMOVAL_STATES, THINGS } from '../e2e/fixtures/removals.mjs'

const HOST = '127.0.0.1'
const PORT = Number(process.env.E2E_BACKEND_STUB_PORT || 3101)
/** Answers that wait for a test to let them go (`held` of a fixture). */
const held = new Set()

function send(response, status, payload, headers = {}) {
  const body = JSON.stringify(payload)
  response.writeHead(status, {
    ...headers,
    'content-type': 'application/json',
    'cache-control': 'no-store',
    'content-length': Buffer.byteLength(body),
  })
  response.end(body)
}

async function readBody(request) {
  const parts = []
  for await (const part of request) parts.push(part)
  return JSON.parse(Buffer.concat(parts).toString() || '{}')
}

/** A refusal that says when to come back. */
function refuseFor(response, status, detail, seconds) {
  response.setHeader('retry-after', String(seconds))
  send(response, status, { detail })
}

/**
 * A fixture ticker read, annotated with converted amounts when the request
 * names a display currency (`?currency=`), as finance-backend does.
 */
function sendTickerRead(response, url, kind, ticker, payload, rowCap = 500) {
  if (payload && Array.isArray(payload.rows) && ['financial-statements','market-metrics','corporate-actions'].includes(kind)) {
    const page=Number(url.searchParams.get('page')||0)
    // The plan's row cap is the page size (finance-backend `market_row_limit`, `event_rows`).
    const limit=Math.min(rowCap,Number(url.searchParams.get('limit')||500))
    const rows=payload.rows.slice(page*limit,(page+1)*limit)
    payload={...payload,rows,count:rows.length,...(kind==='financial-statements'?{truncated:(page+1)*limit<payload.rows.length}:{})}
  }

  const target = url.searchParams.get('currency')
  if (target === null) {
    send(response, 200, payload)
    return
  }
  if (!isListedCurrency(target)) {
    send(response, 422, unsupportedCurrencyFixture())
    return
  }
  send(response, 200, annotateFixture(kind, payload, { listingCurrency: fixtureCurrency(ticker), target }))
}

// The personal area's scenario (e2e/fixtures/personal.mjs). The personal spec
// switches it before each page; nothing else reads these routes.
let personalScenario = 'several'
/** What the reader's list became since the scenario was chosen; null while it is as the scenario has it. */
let personalWatchlist = null

// What the signed-in account can open: `POST /__qa/account?plan=` with a key of ACCOUNT_PLANS, or
// `down` for an access read that fails. Starts at E2E_STUB_ACCOUNT, else Pro under
// E2E_STUB_TIER=pro, else Free.
let accountPlan = process.env.E2E_STUB_ACCOUNT || (process.env.E2E_STUB_TIER === 'pro' ? 'pro' : 'free')

/**
 * The plans finance-backend can answer, with each feature's reason as its own decision code gives
 * it (`AuthorizationStore._decision`): `plan` is `plan_key`, which still names a plan that ended;
 * `source` is who granted it; `reason` is the refusal of the paid features, absent while they are
 * open. `research.ai` is released to the internal plan only.
 */
const ACCOUNT_PLANS = {
  none: { plan: null, source: null, reason: 'entitlement_required' },
  free: { plan: 'free', source: 'admin', reason: 'entitlement_required' },
  pro: { plan: 'pro', source: 'stripe' },
  premium: { plan: 'premium', source: 'stripe' },
  internal: { plan: 'internal', source: 'admin' },
  // Paid through Stripe, never stamped with a plan name.
  unnamed: { plan: null, source: 'stripe' },
  // A canceled subscription, and one whose last confirmation is too old.
  lapsed: { plan: 'pro', source: 'stripe', reason: 'subscription_ineligible' },
  'billing-old': { plan: 'pro', source: 'stripe', reason: 'billing_stale' },
}
if (accountPlan !== 'down' && !Object.hasOwn(ACCOUNT_PLANS, accountPlan)) throw new Error(`E2E_STUB_ACCOUNT: unknown plan ${accountPlan}`)

/** `GET /v1/accounts/{id}/access` in full, as finance-backend `app/platform_access_api.py` declares it. */
function accountAccess(accountId, key) {
  const { plan, source, reason } = ACCOUNT_PLANS[key]
  const customer = source === 'stripe'
  const at = '2026-12-01T00:00:00Z'
  const feature = (refusal, reservation = false) => ({
    allowed: !refusal,
    reason: refusal ?? (customer || reservation ? 'authorized' : 'entitlement_active'),
    policy_version: '2026-12-04.1',
    requires_reservation: reservation,
    usage_metric: reservation ? 'research_units' : null,
    grant_source: source,
    verified_at: source ? at : null,
    plan_key: plan,
    catalog_version: 'plans.2026-12-04.1',
  })
  const internal = plan === 'internal'
  return {
    account_id: accountId,
    policy_version: '2026-12-04.1',
    can_manage_billing: true,
    features: {
      'atlas.pro': feature(reason),
      'rankings.read': feature(reason),
      'research.ai': feature(internal ? undefined : 'feature_internal', true),
    },
    commercial_sync: customer
      ? { status: key === 'billing-old' ? 'expired' : 'current', last_confirmed_at: at, operational_read_until: '2026-12-02T00:00:00Z' }
      : { status: 'not_confirmed', last_confirmed_at: null, operational_read_until: null },
    // No usage period is modelled, so the right alone never says a run would start.
    research_actions: { can_create: false, reason: internal ? 'Research usage policy is not configured unambiguously' : 'feature_internal' },
  }
}

// Deleting the signed-in account (e2e/fixtures/removals.mjs): `POST /__qa/removals?state=`, with an
// optional `eraseAfter=` for a date that moved. `off`, the start, is a backend without the table, so
// every spec that does not ask for this meets the page it was written against. The account holds
// nothing of the Lab here: the Lab's specs run on its own made-up worlds.
const removals = createRemovals('off', { kinds: ['account', ...THINGS] })

/** The backend's session routes: closed with the account. Every other read answers as to a visitor then. */
const SESSION_ROUTE = /^\/v1\/(?:watchlist|ai|ai-research|accounts|billing|analytics|model-lab|research|rankings)(?:\/|$)/

async function readJson(request) {
  const chunks = []
  for await (const chunk of request) chunks.push(chunk)
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'))
  } catch {
    return null
  }
}

/** `/v1/removals` itself, and what the rest of the backend answers while the account is closed. */
function handleRemovals(request, response, url, path) {
  if (path === '/__qa/removals' && request.method === 'POST') {
    const state = url.searchParams.get('state')
    if (!REMOVAL_STATES.includes(state)) return send(response, 422, { detail: 'unknown state' }), true
    removals.set(state, url.searchParams.get('eraseAfter') ?? undefined)
    return send(response, 200, { state }), true
  }
  const { authorization } = request.headers
  if (path === '/v1/removals' || path.startsWith('/v1/removals/')) {
    void readJson(request).then((body) => {
      const { status, body: said, headers } = removals.answer({ method: request.method, path, authorization, body }) ?? { status: 404, body: { detail: 'Not Found' } }
      send(response, status, said, headers)
    })
    return true
  }
  const refused = authorization && path !== '/v1/me' ? removals.refuses(authorization) : null
  if (!refused) return false
  if (SESSION_ROUTE.test(path)) return send(response, refused.status, refused.body), true
  delete request.headers.authorization
  return false
}

// Years of statements a reader gets, per ticker, when a QA run turns the plan window on
// (finance-backend cuts `/financial-statements` by `event_years`): `years` signed out,
// `signedInYears` with a session. Per ticker, so parallel specs on other tickers keep their history.
const statementWindowYears = new Map()

/**
 * The signed-in reader's account, watchlist and saved AI research. Only a
 * request carrying a session reaches them, as with the real backend; the
 * session itself is Clerk's, and the stub does not inspect it.
 */
function handlePersonal(request, response, url, path) {
  if (path === '/__qa/statement-window' && request.method === 'POST') {
    const ticker = String(url.searchParams.get('ticker') || '').toUpperCase()
    const years = Number(url.searchParams.get('years') || 0)
    // A signed-in request (any session) gets the free tier's years when given.
    const signedInYears = Number(url.searchParams.get('signedInYears') || 0)
    if (!ticker) return send(response, 422, { detail: 'ticker required' }), true
    // `served=0`: no historyWindow (an older backend); `earlier=0`: it says no earlier rows exist.
    const served = url.searchParams.get('served') !== '0'
    const earlier = url.searchParams.get('earlier') === '0' ? false : undefined
    // `failQuarterly=cash_flow`: that quarterly read fails (503), as a backend outage would;
    // `failQuarterly=revenue_growth_yoy`: only that line item's quarterly read fails.
    const failQuarterly = url.searchParams.get('failQuarterly') || undefined
    // `tier=free`: a request without a session reads as a free account (its years and row cap),
    // so a spec can check the free plan without creating a Clerk user.
    const asFree = url.searchParams.get('tier') === 'free'
    // `tier=pro`: the subscription's answer, every row with an unlimited historyWindow.
    const asPro = url.searchParams.get('tier') === 'pro'
    // `cut=0`: the window is served but the rows are not cut (a backend that failed to cut).
    const uncut = url.searchParams.get('cut') === '0'
    if (years > 0 || signedInYears > 0 || failQuarterly || asPro) statementWindowYears.set(ticker, { years, signedInYears, served, earlier, failQuarterly, asFree, asPro, uncut })
    else statementWindowYears.delete(ticker)
    return send(response, 200, { ticker, years, signedInYears }), true
  }
  if (path === '/__qa/personal' && request.method === 'POST') {
    const scenario = url.searchParams.get('scenario')
    if (!Object.hasOwn(PERSONAL_SCENARIOS, scenario)) return send(response, 422, { detail: 'unknown scenario' }), true
    personalScenario = scenario
    personalWatchlist = null
    return send(response, 200, { scenario }), true
  }
  if (path === '/__qa/account' && request.method === 'POST') {
    const plan = url.searchParams.get('plan')
    if (plan !== 'down' && !Object.hasOwn(ACCOUNT_PLANS, plan)) return send(response, 422, { detail: 'unknown plan' }), true
    accountPlan = plan
    return send(response, 200, { plan }), true
  }
  const personal = path === '/v1/me' || path === '/v1/watchlist' || path.startsWith('/v1/ai-research/runs')
  if (!personal) return false
  if (!request.headers.authorization) return send(response, 401, { detail: 'not_authenticated' }), true
  if (path === '/v1/me') {
    const refused = removals.shut(request.headers.authorization)
    if (refused) return send(response, refused.status, refused.body), true
    const organization = organizationOf(request.headers.authorization)
    return send(response, 200, { user: { id: PERSONAL_USER_ID }, accounts: [organization
      ? { id: PERSONAL_ORGANIZATION_ACCOUNT_ID, type: 'organization', status: 'active', role: 'member', clerk_organization_id: organization }
      : { id: PERSONAL_ACCOUNT_ID, type: 'personal', status: removals.status(), role: 'owner', clerk_organization_id: null }] }), true
  }
  const scenario = PERSONAL_SCENARIOS[personalScenario]
  if (path === '/v1/watchlist') {
    const tickers = personalWatchlist ?? scenario.watchlist
    if (!tickers) return send(response, 503, { detail: 'fixture_watchlist_unavailable' }), true
    if (request.method === 'GET') return send(response, 200, { tickers }), true
    readBody(request).then(({ ticker }) => {
      const others = tickers.filter((saved) => saved !== ticker)
      if (request.method === 'DELETE') personalWatchlist = others
      // The last one added first; one already on the list keeps its place.
      else if (others.length === tickers.length) personalWatchlist = [ticker, ...tickers]
      send(response, 200, { ok: true, ticker })
    })
    return true
  }
  if (path === '/v1/ai-research/runs' && request.method === 'GET') {
    if (!scenario.runs) return send(response, 503, { detail: 'fixture_research_unavailable' }), true
    const limit = Number(url.searchParams.get('limit') || 5)
    return send(response, 200, { runs: scenario.runs.slice(0, limit) }), true
  }
  const runRoute = path.match(/^\/v1\/ai-research\/runs\/([^/]+)$/)
  if (runRoute && request.method === 'GET') {
    const run = personalRun(personalScenario, decodeURIComponent(runRoute[1]))
    return run ? send(response, 200, { run }) : send(response, 404, { detail: 'not_found' }), true
  }
  return send(response, 405, { detail: 'method_not_allowed' }), true
}

// The AI tools and connections (e2e/fixtures/ai-access.mjs), for a request with a session.
// `POST /__qa/ai?scenario=` picks `on` (tools answer, one connection in each state), `all`
// (as `on`, with the tools that stay off until someone turns them on), `off`
// (tools stopped, connections still served), `closed`
// (closed to the account, blocking apart), `empty` (no connection), `stuck` (block and allow
// fail) or `down` (every read fails); choosing one also puts the connections back.
const AI_SCENARIOS = ['on', 'all', 'off', 'closed', 'empty', 'stuck', 'down']
let aiScenario = 'on'
let aiConnections = aiConnectionsFixture()

async function handleAi(request, response, url, path) {
  if (path === '/__qa/ai') {
    const scenario = url.searchParams.get('scenario')
    if (request.method !== 'POST' || !AI_SCENARIOS.includes(scenario)) return send(response, 422, { detail: 'unknown scenario' })
    aiScenario = scenario
    aiConnections = scenario === 'empty' ? [] : aiConnectionsFixture()
    return send(response, 200, { scenario })
  }
  const answer = ({ status, body, retryAfter }) => {
    if (retryAfter) response.setHeader('retry-after', String(retryAfter))
    send(response, status, body)
  }
  if (!request.headers.authorization) return send(response, 401, { detail: 'Invalid user session' })
  // The features are closed to this account; blocking a connection is never closed.
  if (aiScenario === 'closed' && !path.endsWith('/block')) return send(response, 404, { detail: 'Not Found' })
  if (aiScenario === 'off' && path.startsWith('/v1/ai/tools')) return answer(aiRefusal('ai_access_unavailable', 300))
  if (aiScenario === 'down') return answer(aiRefusal('ai_access_unavailable'))
  if (path === '/v1/ai/tools' && request.method === 'GET') return send(response, 200, aiToolsFixture(aiScenario === 'all'))
  if (path === '/v1/ai/connections' && request.method === 'GET') return send(response, 200, { connections: aiConnections })
  const change = path.match(/^\/v1\/ai\/connections\/([^/]+)\/(block|allow)$/)
  if (change && request.method === 'POST') {
    const found = aiConnections.find((item) => item.id === change[1])
    if (!found) return answer(aiRefusal('connection_not_found'))
    if (aiScenario === 'stuck') return answer(aiRefusal('internal_error'))
    const status = change[2] === 'block' ? 'blocked' : 'active'
    Object.assign(found, { status, blockedBy: status === 'blocked' ? 'user' : null })
    return send(response, 200, { status })
  }
  const tool = path.match(/^\/v1\/ai\/tools\/([^/]+)$/)
  if (tool && request.method === 'POST') {
    let raw = ''
    for await (const chunk of request) raw += chunk
    let input = null
    try { input = JSON.parse(raw) } catch { /* refused as invalid arguments */ }
    return answer(aiToolAnswer(decodeURIComponent(tool[1]), input, searchRows(), aiScenario === 'all'))
  }
  send(response, 405, { detail: 'method_not_allowed' })
}

/** Every row of the search list: the page's search and the AI's read the same one. */
const searchRows = () => [
  ...instrumentIndexFixture().items,
  ...[...PERSONAL_TICKERS, ...PERSONAL_MORE_TICKERS, ...PERSONAL_WATCHED_TICKERS, LATE_TICKER].map(({ symbol, name }) => ({ id: symbol, kind: 'company', name, exchange: 'FIXTURE', hasSignals: false })),
  ...instrumentFundRows(),
  ...instrumentIndexFundsRows(),
  ...instrumentIndicatorRows(),
  ...instrumentRatesRows(),
  ...instrumentCountriesRows(),
  ...instrumentCurrenciesRows(),
  ...instrumentMarketsRows(),
  ...instrumentCommoditiesRows(),
  ...instrumentCommoditySupplyRows(),
  ...instrumentStudyLinesRows(),
  ...instrumentPropertyRows(),
  ...instrumentBreaksRows(),
  ...instrumentRateBreaksRows(),
  ...instrumentLendingRows(),
  ...instrumentCompanyDebtRows(),
  ...instrumentProbabilitiesRows(),
  ...instrumentListedRows(),
]
/** A ticker with fixtures of its own, or a fund of the list. finance-backend answers for its events, filings, payouts and multiples with no rows where it has none, never with a 404. */
const isListing = (ticker) => isFixtureTicker(ticker) || searchRows().some(({ id, kind }) => kind === 'fund' && id === ticker)

// Reads per ticker, for request budgets (`GET /__qa/calls?ticker=QAQ` returns and clears that
// ticker's; `?instrument=` those of its /v1/instruments reads), as scripts/qa-ticker-backend.mjs keeps them. Per ticker, so parallel specs do not mix.
const tickerCalls = new Map()

const server = createServer((request, response) => {
  const url = new URL(request.url ?? '/', `http://${HOST}:${PORT}`)
  const path = url.pathname.replace(/\/+$/, '') || '/'

  // How the auctions of a government's bonds are answered from now on (e2e/fixtures/instrument-auctions.mjs).
  if (path === '/__qa/auctions' && request.method === 'POST') {
    const state = url.searchParams.get('state')
    if (!AUCTION_STATES.includes(state)) return send(response, 422, { detail: 'unknown state' })
    setAuctions(state)
    return send(response, 200, { state })
  }

  // A test that has seen the place of an answer lets it go.
  if (path === '/__qa/held' && request.method === 'POST') {
    const going = [...held].filter((one) => one.path.startsWith(`/v1/instruments/${url.searchParams.get('instrument')}/`))
    for (const one of going) one.go()
    return send(response, 200, { released: going.length })
  }
  if (path === '/__qa/calls') {
    const instrument = url.searchParams.get('instrument'), ticker = instrument === null ? String(url.searchParams.get('ticker') || '').toUpperCase() : `instrument ${instrument}`
    const calls = tickerCalls.get(ticker) ?? []
    tickerCalls.delete(ticker)
    return send(response, 200, calls)
  }
  const called = path.match(/^\/v1\/(tickers|instruments)\/([^/]+)\//)
  if (called) {
    const ticker = called[1] === 'tickers' ? decodeURIComponent(called[2]).toUpperCase() : `instrument ${decodeURIComponent(called[2])}`
    tickerCalls.set(ticker, [...(tickerCalls.get(ticker) ?? []), `${path}${url.search}`].slice(-500))
  }

  // Display currencies, synthetic (e2e/fixtures/display-currency.mjs).
  if (path === '/v1/currencies') {
    send(response, 200, currenciesFixture())
    return
  }

  if (handleRemovals(request, response, url, path)) return
  if (path === '/__qa/ai' || path.startsWith('/v1/ai/')) return void handleAi(request, response, url, path)
  if (handlePersonal(request, response, url, path)) return

  // A watched company's scorecard (e2e/fixtures/personal.mjs); other symbols stay unavailable.
  const scorecardRoute = path.match(/^\/v1\/tickers\/([^/]+)\/scorecard$/)
  const scorecardRead = scorecardRoute ? personalScorecard(decodeURIComponent(scorecardRoute[1]).toUpperCase()) : null
  if (scorecardRead) return send(response, scorecardRead.status, scorecardRead.body)

  if (path === '/health') {
    send(response, 200, { status: 'ok', fixture: true })
    return
  }

  if (path === '/v1/market/briefing' && request.method === 'GET' && !url.search) {
    const dates = { previousAsOf: '2026-11-18', asOf: '2026-11-19' }
    const evidence = { ...dates, knownAt: '2026-11-19T23:30:00Z', methodologyVersion: '1.0' }
    return send(response, 200, {
      scoreChanges: {
        ...dates,
        status: 'available',
        reason: null,
        source: 'feature_store.scorecard_daily',
        methodology: 'same-reading-comparable-snapshots-v1',
        items: [
          { ...evidence, ticker: 'QATEST', reading: 'income', previous: 68, next: 25 },
          { ...evidence, ticker: 'QADEMO.T', reading: 'shortTerm', previous: 51, next: 82 },
        ],
      },
      sectorMoves: { status: 'unavailable', reason: 'sector_benchmark_unavailable', items: [] },
    })
  }

  // Every page renders the header search, which loads this once. Serving it
  // keeps the browser console clean without weakening any assertion.
  if (path === '/v1/instruments/index') {
    send(response, 200, { ...instrumentIndexFixture(), items: searchRows() })
    return
  }

  // Invented events, forecasts, what companies depend on, funds, indicators, rates, countries, currencies, markets and commodities, whole (e2e/fixtures/instrument-*.mjs).
  const invented = instrumentTimesFixture(path, url.searchParams) ?? instrumentIndexFundsFixture(path, url.searchParams) ?? instrumentPropertyFixture(path, url.searchParams) ?? instrumentBreaksFixture(path, url.searchParams) ?? instrumentRateBreaksFixture(path, url.searchParams) ?? instrumentStudyLinesFixture(path, url.searchParams) ?? instrumentLendingFixture(path, url.searchParams) ?? instrumentCompanyDebtFixture(path, url.searchParams) ?? instrumentProbabilitiesFixture(path, url.searchParams) ?? instrumentBondFundsFixture(path) ?? instrumentCommodityCompaniesFixture(path) ?? instrumentYieldGapsFixture(path, url.searchParams) ?? instrumentCompaniesFixture(path, url.searchParams) ?? instrumentMarketCompaniesFixture(path, url.searchParams) ?? instrumentEventsFixture(path, url.searchParams) ?? instrumentForecastsFixture(path, url.searchParams) ?? instrumentCommoditySupplyFixture(path, url.searchParams) ?? instrumentCommoditiesFixture(path, url.searchParams) ?? instrumentIndicatorFixture(path, url.searchParams) ?? instrumentCountriesFixture(path, url.searchParams) ?? instrumentRatesFixture(path, url.searchParams) ?? instrumentCurrenciesFixture(path, url.searchParams) ?? instrumentMarketsFixture(path, url.searchParams) ?? instrumentFundFixture(path, url.searchParams)
  if (invented) {
    for (const [name, value] of Object.entries(invented.headers ?? {})) response.setHeader(name, value)
    const answer = () => send(response, invented.status, invented.body)
    if (!invented.held) return void setTimeout(answer, invented.delayMs ?? 0)
    const { ms, then } = invented.held, one = { path: decodeURIComponent(path), go: () => { if (held.delete(one)) { clearTimeout(last); setTimeout(answer, then) } } }, last = setTimeout(() => one.go(), ms)
    held.add(one)
    return
  }

  // The public calendar, for whatever range the page asks for.
  if (path === '/v1/calendar' && url.searchParams.get('startDate') && url.searchParams.get('endDate') && !url.searchParams.get('symbol')) {
    if (calendarFails(url.searchParams.get('startDate'))) {
      send(response, 503, { detail: 'fixture failure' })
      return
    }
    send(response, 200, calendarFixture(url.searchParams.get('startDate'), url.searchParams.get('endDate'), url.searchParams.get('category') || 'all'))
    return
  }

  // The weekly atlas: the map page, the calendar's region and "around" filters, panels.
  // A request with a session gets the free map; without one, the signed-out projection.
  // E2E_STUB_SIGNED_IN=1 answers every request as free, to look at the signed-in map without Clerk;
  // E2E_STUB_TIER=pro answers every request as a Pro reader (synthetic history, themes, tools).
  const tier = process.env.E2E_STUB_TIER === 'pro'
    ? 'pro'
    : Boolean(request.headers.authorization) || process.env.E2E_STUB_SIGNED_IN === '1' ? 'free' : 'signedOut'
  const signedIn = tier !== 'signedOut'
  const refuse = (detail) => send(response, 403, { detail })
  // Pro routes refuse alike: sign in first, then Pro.
  const proOnly = () => {
    if (tier === 'pro') return true
    refuse(signedIn ? 'pro_required' : 'sign_in_required')
    return false
  }
  if (path.startsWith('/v1/atlas')) {
    handleAtlas(request, response, url, path, { tier, signedIn, refuse, proOnly })
    return
  }

  // The free weekly ranking. Like the backend, it takes no parameters.
  if (path === '/v1/screener/rankings/weekly') {
    if (url.search) return send(response, 422, { detail: 'weekly_ranking_has_no_filters' })
    if (process.env.E2E_STUB_WEEKLY === 'down') return send(response, 503, { detail: 'weekly_ranking_unavailable' })
    return send(response, 200, weeklyRankingFixture(process.env.E2E_STUB_WEEKLY === 'empty' ? { rows: 0 } : {}))
  }

  // Every company with its figures. Like the backend, it takes no parameters.
  if (path === '/v1/screener/figures') {
    if (url.search) return send(response, 422, { detail: 'figures_have_no_filters' })
    const variant = process.env.E2E_STUB_COMPANIES
    if (variant === 'down') return refuseFor(response, 503, 'figures_unavailable', 30)
    if (variant === 'limit') return refuseFor(response, 429, 'market_limit_reached', 60)
    return send(response, 200, companyFiguresFixture({ figures: { five: 5, six: 6 }[variant] ?? 8 }))
  }
  const companyRoute = path.match(/^\/v1\/tickers\/([^/]+)\/(summary|history|ohlc)$/)
  if (companyRoute && isFixtureCompany(companyRoute[1])) {
    const [, symbol, read] = companyRoute
    if (read === 'ohlc') {
      response.setHeader('x-market-resolution', 'daily')
      return send(response, 200, companyOhlcFixture(symbol, Number(url.searchParams.get('period_days')) || undefined))
    }
    return send(response, 200, read === 'summary' ? companySummaryFixture(symbol, tickerSummaryFixture('QAS')) : companyHistoryFixture(symbol))
  }

  // E2E_STUB_PICKS=ranked: a published snapshot as an anonymous or free reader meets it,
  // through the summary that names no company (e2e/picks-gate.spec.ts). Long term has
  // ranked companies behind the gate, income has none (no company qualified), and short
  // term is missing, so its ranking fails. Off by default: the homepage reads the same
  // summary, and its specs are written against the unavailable one.
  if (process.env.E2E_STUB_PICKS === 'ranked' && path === '/v1/screener/rankings/summary') {
    send(response, 200, { asOf: '2026-11-28', readings: { longTerm: { ranked: 120 }, income: { ranked: 0 } } })
    return
  }

  // QAS in won: the converted summary fails while the plain one works, so a research tab
  // opened with ?currency=KRW fails on its own read under a working company header.
  if (path === '/v1/tickers/QAS/summary' && url.searchParams.get('currency') === 'KRW') {
    send(response, 503, { detail: 'Synthetic converted summary failure' })
    return
  }

  // QALIMIT: a company page over the reader's market budget, a 429 that frees up in three hours.
  if (path === '/v1/tickers/QALIMIT/summary') {
    const body = JSON.stringify({ detail: 'market_limit_reached' })
    response.writeHead(429, { 'content-type': 'application/json', 'cache-control': 'no-store', 'retry-after': '10800', 'content-length': Buffer.byteLength(body) })
    response.end(body)
    return
  }

  // E2E_STUB_PICKS=ranked: the full long-term ranking, as a Pro reader's request receives it,
  // with canary rows that a locked reader must never receive (e2e/picks-gate.spec.ts).
  if (process.env.E2E_STUB_PICKS === 'ranked' && path === '/v1/screener/rankings'
    && url.searchParams.get('reading') === 'longTerm') {
    send(response, 200, canaryRankingFixture())
    return
  }

  // What the signed-in account can open (`accountAccess`), for the account /v1/me names
  // (handlePersonal answers /v1/me). The billing portal is never modelled: it answers as
  // billing that is not configured.
  const accessRoute = path.match(/^\/v1\/accounts\/([^/]+)\/access$/)
  if (accessRoute || path === '/v1/billing/portal') {
    if (!request.headers.authorization) return send(response, 401, { detail: 'Invalid Clerk session' })
    if (path === '/v1/billing/portal') return send(response, 503, { detail: 'Billing unavailable or not configured' })
    if (accountPlan === 'down') return send(response, 503, { detail: 'Platform authorization is not configured' })
    return send(response, 200, accountAccess(decodeURIComponent(accessRoute[1]), accountPlan))
  }

  // Homepage reads all three rankings server-side. A successful empty fixture
  // keeps the smoke test focused on layout and unexpected console errors;
  // Picks data and entitlement behavior are tested separately.
  if (path === '/v1/screener/rankings' && ['longTerm', 'income', 'shortTerm'].includes(url.searchParams.get('reading'))) {
    send(response, 200, {
      asOf: null,
      reading: url.searchParams.get('reading'),
      filters: { minCoverage: 0, eligibility: null, includeNonCompanies: false, nonCompanyRule: null },
      items: [],
    })
    return
  }

  // A company's standing in each ranking; free on the ticker page.
  const readingsMatch = path.match(/^\/v1\/tickers\/([^/]+)\/readings$/)
  if (readingsMatch) {
    send(response, 200, {
      ticker: decodeURIComponent(readingsMatch[1]).toUpperCase(),
      asOf: '2026-10-03',
      readings: [
        { reading: 'longTerm', status: 'ranked', standing: { position: 42, universeSize: 684 }, absenceReason: null },
        { reading: 'income', status: 'ranked', standing: { position: 310, universeSize: 500 }, absenceReason: null },
        { reading: 'shortTerm', status: 'absent', standing: null, absenceReason: 'insufficient_coverage' },
      ],
    })
    return
  }

  // Synthetic ticker pages (QAS, QAM, QAL) for hero layout checks. Real symbols
  // stay unavailable, as before.
  const eventsRoute = path.match(/^\/v1\/tickers\/([^/]+)\/events$/)
  if (eventsRoute && isListing(decodeURIComponent(eventsRoute[1]))) {
    send(response, 200, tickerEventsFixture(decodeURIComponent(eventsRoute[1])))
    return
  }

  const scenarioRoute=path.match(/^\/v1\/tickers\/([^/]+)\/valuation-scenario$/)
  if (scenarioRoute && isFixtureTicker(decodeURIComponent(scenarioRoute[1]))) {
    const ticker=decodeURIComponent(scenarioRoute[1])
    if (url.searchParams.get('exitPe')==='99') return send(response,503,{available:false})
    const growth=Number(url.searchParams.get('growthPercent'))
    const pe=Number(url.searchParams.get('exitPe'))
    const rate=Number(url.searchParams.get('requiredReturnPercent'))
    const years=Number(url.searchParams.get('years'))
    const inputs=tickerSummaryFixture(ticker).earningsModelInputs
    if(!inputs) return send(response,200,{available:false})
    // Synthetic backend model response, never used in product calculations.
    const value=(g,p)=>inputs.eps*(1+g/100)**years*p/(1+rate/100)**years
    const growthAxis=[growth-4,growth-2,growth,growth+2,growth+4]
    const exitPeAxis=[pe-4,pe-2,pe,pe+2,pe+4]
    return send(response,200,{available:true,ticker,methodologyVersion:'terminal_earnings_scenario.v1',
      assumptions:{growthPercent:growth,exitPe:pe,requiredReturnPercent:rate,years},inputs,
      projectedPrice:inputs.eps*(1+growth/100)**years*pe,presentValue:value(growth,pe),differenceFraction:value(growth,pe)/inputs.price-1,
      growthAxis,exitPeAxis,grid:growthAxis.map(g=>exitPeAxis.map(p=>({value:value(g,p),differenceFraction:value(g,p)/inputs.price-1}))),
      methodLine:'Project trailing EPS at your growth rate, multiply by future P/E, then discount at your required return. Dividends are excluded.'})
  }

  const statementsRoute = path.match(/^\/v1\/tickers\/([^/]+)\/financial-statements$/)
  if (statementsRoute && isFixtureTicker(decodeURIComponent(statementsRoute[1]))) {
    const ticker = decodeURIComponent(statementsRoute[1])
    const whole = tickerFinancialStatementsFixture(ticker, url.searchParams.get('statementType'), url.searchParams.get('periodType'))
    // `lineItemId`: one line item only, filtered before the plan cut, as finance-backend does in SQL.
    const lineItemId = url.searchParams.get('lineItemId')
    const fixture = lineItemId ? { ...whole, rows: whole.rows.filter((row) => row.lineItemId === lineItemId) } : whole
    // Signed-out window only when a QA run turned it on, and only for a request without a session.
    const window = statementWindowYears.get(ticker.toUpperCase())
    if (window?.failQuarterly && url.searchParams.get('periodType') === 'quarterly' && [url.searchParams.get('statementType'), lineItemId].includes(window.failQuarterly)) {
      return send(response, 503, { error: 'fixture_backend_unavailable', path })
    }
    const signedIn = Boolean(request.headers.authorization) || Boolean(window?.asFree)
    // With a plan window on, the plan's row cap applies too (market_policy.json `event_rows`).
    const rowCap = window ? (signedIn ? 250 : 50) : 500
    if (window?.asPro) {
      sendTickerRead(response, url, 'financial-statements', ticker, { ...fixture, historyWindow: { tier: 'subscription', years: null, since: null, earlierPeriodsExist: false } }, 500)
      return
    }
    sendTickerRead(response, url, 'financial-statements', ticker, cutStatementWindow(fixture, (signedIn ? window?.signedInYears : window?.years) ?? 0, undefined,
      { served: window?.served, earlier: window?.earlier, tier: signedIn ? 'free' : 'anonymous', cut: !window?.uncut }), rowCap)
    return
  }

  const metricsRoute = path.match(/^\/v1\/tickers\/([^/]+)\/market-metrics$/)
  if (metricsRoute && isListing(decodeURIComponent(metricsRoute[1]))) {
    const ticker = decodeURIComponent(metricsRoute[1])
    sendTickerRead(response, url, 'market-metrics', ticker, tickerMarketMetricsFixture(ticker, url.searchParams.get('metric')))
    return
  }

  const disclosuresRoute = path.match(/^\/v1\/tickers\/([^/]+)\/disclosures$/)
  if (disclosuresRoute && isListing(decodeURIComponent(disclosuresRoute[1]))) {
    send(response, 200, tickerDisclosuresFixture(decodeURIComponent(disclosuresRoute[1])))
    return
  }

  const insidersRoute = path.match(/^\/v1\/tickers\/([^/]+)\/insider-trades$/)
  if (insidersRoute && isFixtureTicker(decodeURIComponent(insidersRoute[1]))) {
    send(response, 200, insiderTradesFixture(decodeURIComponent(insidersRoute[1]), Number(url.searchParams.get('limit') ?? 100)))
    return
  }

  const actionsRoute = path.match(/^\/v1\/tickers\/([^/]+)\/corporate-actions$/)
  if (actionsRoute && isListing(decodeURIComponent(actionsRoute[1]))) {
    const ticker = decodeURIComponent(actionsRoute[1])
    sendTickerRead(response, url, 'corporate-actions', ticker, tickerCorporateActionsFixture(ticker))
    return
  }

  // An atlas fixture company (FX…) has a summary, so its ticker pages render; the rest of its
  // ticker reads stay unavailable. Its identity comes from the atlas fixture, the shape from QAS.
  const atlasSummary = path.match(/^\/v1\/tickers\/([^/]+)\/summary$/)
  const atlasMember = atlasSummary && MEMBERS.find((member) => member.symbol === decodeURIComponent(atlasSummary[1]))
  if (atlasMember) {
    const base = JSON.parse(JSON.stringify(tickerSummaryFixture('QAS')).replaceAll('"QAS"', JSON.stringify(atlasMember.symbol)))
    send(response, 200, { ...base, quote: { ...base.quote, name: atlasMember.name } })
    return
  }

  // Nothing is said of most funds of the list but their lists and prices, and that they have no events, filings, payouts or multiples of their own.
  const silent = path.match(/^\/v1\/tickers\/([^/]+)\//)?.[1]
  if (silent && !isFixtureTicker(decodeURIComponent(silent)) && isListing(decodeURIComponent(silent))) {
    send(response, 404, { detail: 'not_found' })
    return
  }

  const tickerRoute = path.match(/^\/v1\/tickers\/([^/]+)\/(summary|ohlc|history|technical-series)$/)
  if (tickerRoute && isFixtureTicker(decodeURIComponent(tickerRoute[1]))) {
    const ticker = decodeURIComponent(tickerRoute[1])
    const periodDays = url.searchParams.get('period_days')
    if (tickerRoute[2] === 'summary' && ticker === 'QAWAIT') setTimeout(() => sendTickerRead(response, url, 'summary', ticker, tickerSummaryFixture(ticker)), SLOW_SUMMARY_MS)
    else if (tickerRoute[2] === 'summary') sendTickerRead(response, url, 'summary', ticker, tickerSummaryFixture(ticker))
    // Suspended listings without a readable history: one fails, one has none stored.
    else if (tickerRoute[2] === 'history' && ticker === 'QAPAUSEFAIL') send(response, 503, { error: 'fixture_history_unavailable', path })
    else if (tickerRoute[2] === 'history' && ['QAPAUSENONE', 'QAREMOVED'].includes(ticker)) sendTickerRead(response, url, 'history', ticker, [])
    else if (tickerRoute[2] === 'technical-series') sendTickerRead(response, url, 'technical-series', ticker, tickerTechnicalSeriesFixture(ticker))
    else if (['QA30', 'QANEW', 'QAHIST', 'QAREINST', 'QASLOW', 'QAFAIL', 'QARECOVER'].includes(ticker)) {
      const resource = tickerRoute[2]
      // The complete history (no daily window): QAFAIL's fails, QASLOW's arrives late (ENG-272).
      const complete = !(Number(periodDays) > 0 && Number(periodDays) <= 365)
      if (!complete && ticker === 'QARECOVER') {
        send(response, 503, { detail: 'Synthetic initial year failure' })
        return
      }
      if (complete && ticker === 'QAFAIL') {
        send(response, 503, { error: 'fixture_history_unavailable', path })
        return
      }
      if (complete && ticker === 'QASLOW' && !url.searchParams.get('endDate')) {
        setTimeout(() => servePricePage(response, url, ticker, resource, periodDays), SLOW_HISTORY_MS)
        return
      }
      const page = tickerPricePageFixture(ticker, resource, periodDays, url.searchParams.get('endDate') || undefined)
      response.setHeader('x-market-resolution', page.resolution)
      if (page.nextEnd) {
        response.setHeader('Link', `</v1/tickers/${ticker}/${resource}?endDate=${page.nextEnd}>; rel="next"`)
      }
      sendTickerRead(response, url, resource, ticker, page.rows)
    } else if (tickerRoute[2] === 'ohlc') {
      response.setHeader('x-market-resolution', Number(periodDays) > 0 && Number(periodDays) <= 365 ? 'daily' : 'weekly')
      sendTickerRead(response, url, 'ohlc', ticker, tickerOhlcFixture(ticker, periodDays))
    }
    else sendTickerRead(response, url, 'history', ticker, tickerHistoryFixture(ticker, periodDays))
    return
  }

  // Anything this fixture does not model stays unavailable on purpose.
  send(response, 503, { error: 'fixture_backend_unavailable', path })
})

const SLOW_HISTORY_MS = 6_000
const LATE_TICKER = { symbol: 'QAWAIT', name: 'Qa Late Summary Inc.' }
// About when the header is rising after the flight from the homepage (e2e/company-arrival.spec.ts).
const SLOW_SUMMARY_MS = 1_100

function servePricePage(response, url, ticker, resource, periodDays) {
  const page = tickerPricePageFixture(ticker, resource, periodDays, url.searchParams.get('endDate') || undefined)
  response.setHeader('x-market-resolution', page.resolution)
  if (page.nextEnd) response.setHeader('Link', `</v1/tickers/${ticker}/${resource}?endDate=${page.nextEnd}>; rel="next"`)
  sendTickerRead(response, url, resource, ticker, page.rows)
}

function handleAtlas(request, response, url, path, { tier, signedIn, refuse, proOnly }) {
  const asOf = url.searchParams.get('asOf')
  const lens = url.searchParams.get('lens')
  if (path === '/v1/atlas') {
    const level = Number.parseInt(url.searchParams.get('level') ?? '0', 10)
    const bbox = url.searchParams.get('bbox')
    if (!signedIn && (level > 1 || bbox || asOf || lens === 'total')) return refuse('sign_in_required')
    const box = bbox ? bbox.split(',').map(Number) : null
    // E2E_STUB_REGIONS=40: a week with 40 regions, for the region strip at real counts
    const regions = Number.parseInt(process.env.E2E_STUB_REGIONS ?? '0', 10)
    const many = (body) => (regions > 0 && !asOf ? withManyRegions(body, regions) : body)
    if (tier === 'pro') {
      const body = proOverviewFixture({ level, bbox: box, asOf, lens })
      return body ? send(response, 200, many(body)) : send(response, 404, { detail: `No weekly atlas for ${asOf}` })
    }
    if (asOf || lens === 'total') return refuse('pro_required')
    return send(response, 200, many(atlasOverviewFixture({ signedIn, level, bbox: box })))
  }
  if (path === '/v1/atlas/weeks') return proOnly() && send(response, 200, weeksFixture())
  if (path === '/v1/atlas/movement') {
    if (!proOnly()) return
    const body = movementFixture(url.searchParams.get('from'), url.searchParams.get('to'))
    return body ? send(response, 200, body) : send(response, 404, { detail: 'No such weeks' })
  }
  if (path === '/v1/atlas/themes') {
    if (!signedIn) return refuse('sign_in_required')
    return send(response, 200, themesFixture(tier))
  }
  const theme = path.match(/^\/v1\/atlas\/themes\/([^/]+)$/)
  if (theme) {
    if (!signedIn) return refuse('sign_in_required')
    const body = themeFixture(decodeURIComponent(theme[1]), tier)
    return body ? send(response, 200, body) : send(response, 404, { detail: 'No such theme' })
  }
  if (path === '/v1/atlas/set') return proOnly() && send(response, 200, setFixture(url.searchParams.get('members')))
  if (path === '/v1/atlas/influence') return proOnly() && send(response, 200, influenceFixture())
  if (path === '/v1/atlas/compare') {
    if (!proOnly()) return
    const body = compareFixture(url.searchParams.get('a'), url.searchParams.get('b'))
    return body ? send(response, 200, body) : send(response, 422, { detail: 'Pick two different sets.' })
  }
  if (path === '/v1/atlas/test') {
    if (!proOnly()) return
    const answer = testFixture({ from: url.searchParams.get('from'), to: url.searchParams.get('to'), testsRun: Number(url.searchParams.get('testsRun')) })
    return answer ? send(response, 200, answer) : send(response, 422, { detail: 'Pick two different sets.' })
  }
  const atlasCompany = path.match(/^\/v1\/atlas\/companies\/([^/]+)$/)
  if (atlasCompany) {
    const symbol = decodeURIComponent(atlasCompany[1]).toUpperCase()
    // FXLIMIT: a company read over the reader's budget, a 429 that frees up in three hours.
    if (symbol === 'FXLIMIT') {
      const body = JSON.stringify({ detail: 'market_limit_reached' })
      response.writeHead(429, { 'content-type': 'application/json', 'cache-control': 'no-store', 'retry-after': '10800', 'content-length': Buffer.byteLength(body) })
      response.end(body)
      return
    }
    if (tier !== 'pro' && lens === 'total') return refuse(signedIn ? 'pro_required' : 'sign_in_required')
    const { status, body } = tier === 'pro' ? proCompanyFixture(symbol, lens) : atlasCompanyFixture(symbol, signedIn)
    return send(response, status, body)
  }
  const atlasZone = path.match(/^\/v1\/atlas\/zones\/([^/]+)$/)
  if (atlasZone) {
    if (tier !== 'pro' && lens === 'total') return refuse(signedIn ? 'pro_required' : 'sign_in_required')
    const { status, body } = atlasZoneFixture(decodeURIComponent(atlasZone[1]), signedIn)
    return send(response, status, body)
  }
  send(response, 503, { error: 'fixture_backend_unavailable', path })
}

server.listen(PORT, HOST, () => {
  console.log(`[e2e-backend-stub] fixture backend listening on http://${HOST}:${PORT}`)
})

for (const signal of ['SIGTERM', 'SIGINT']) {
  process.on(signal, () => server.close(() => process.exit(0)))
}
