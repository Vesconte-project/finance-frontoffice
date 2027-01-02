import assert from 'node:assert/strict'
import { AsyncLocalStorage } from 'node:async_hooks'
import { createSign, generateKeyPairSync, randomUUID, randomBytes } from 'node:crypto'
import { readdirSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import test from 'node:test'
import { runInNewContext } from 'node:vm'
import ts from 'typescript'
import { constants, createAuthenticateRequest } from '@clerk/backend/internal'
import { notFound, redirect, unstable_rethrow } from 'next/navigation.js'
import * as React from 'react'
import * as JSXRuntime from 'react/jsx-runtime'
import { renderToStaticMarkup } from 'react-dom/server'

/** Each file is compiled once, however many tests load it. */
const compiled = new Map()
function codeOf(file) {
  if (!compiled.has(file)) compiled.set(file, ts.transpileModule(readFileSync(file, 'utf8'), { fileName: file,
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true, target: ts.ScriptTarget.ES2022 },
  }).outputText)
  return compiled.get(file)
}

function load(file, imports, env, fetch, globals = {}) {
  const exports = {}
  runInNewContext(codeOf(file), { exports, process: { env }, fetch, AbortSignal, AbortController, TextEncoder, TextDecoder,
    URL, URLSearchParams, Response, Request, Headers, ReadableStream, Date, SyntaxError, Buffer, setTimeout, clearTimeout, ...globals,
    require(name) { assert.ok(Object.hasOwn(imports, name), `Unexpected import: ${name}`); return imports[name] },
  }, { filename: file })
  return exports
}

// Compiled by `npm test` before this file runs.
const built = createRequire(import.meta.url)
const { standingRemoval } = built('../.test-build/lib/account/removals.js')
const { readRemovals } = built('../.test-build/lib/removals.js')
const ownPage = load('lib/own-page.ts', {}, {})
/** The Lab reads the backend, so its made-up worlds answer nothing here. */
const labMode = { modelLabMode: () => 'backend' }

/** The site's reading of the AI routes, over the platform client of a test. */
const toolsClient = platform => load('lib/assistant/tools-client.ts', { './tool-names': load('lib/assistant/tool-names.ts', {}),
  '../platform-client': platform, './unseen': load('lib/assistant/unseen.ts', {}), '../instruments/kinds': built('../.test-build/lib/instruments/kinds.js') }, {})

function setup(options = {}) {
  const account = randomUUID(), user = randomUUID(), runId = randomUUID()
  const token = randomBytes(32).toString('base64url')
  const env = { NEXT_PUBLIC_PLATFORM_API_ENABLED: 'true',
    BACKEND_BASE_URL: 'https://backend.example.invalid',
    CLERK_SECRET_KEY: randomUUID(), NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: randomUUID(), ...options.env }
  const calls = [], logs = []
  const fetch = async (url, init) => {
    calls.push({ url, init })
    const parsed = new URL(url)
    // The released features are asked for with no session. By default the backend is one without the route.
    if (parsed.pathname === '/v1/features') {
      assert.equal(new Headers(init.headers).get('Authorization'), null)
      return options.released ? options.released(init.signal) : Response.json({ detail: 'Not Found' }, { status: 404 })
    }
    assert.ok(parsed.pathname.startsWith('/v1/'), 'No legacy shared-secret fallback')
    assert.equal(init.headers.Authorization, 'Bearer '+token)
    assert.equal(init.headers['x-backend-shared-secret'], undefined)
    assert.equal(init.cache, 'no-store')
    assert.equal(init.redirect, 'error')
    if (parsed.pathname.endsWith('/access') && options.accessHangs) return new Promise(() => {})
    // An account the team locked, or that is gone: no session route answers, and none says which.
    if (['suspended', 'closed'].includes(options.status)) return Response.json({ detail: 'Account access is unavailable' }, { status: 403 })
    // A closed account (`app/platform_authorization.py`): /v1/me still names it to its own session,
    // and refuses a session in an organization, as every other session route refuses both.
    const closing = options.status === 'closing' || options.status === 'erasing'
    if (closing && (options.org || !['/v1/me', '/v1/removals'].includes(parsed.pathname) && !parsed.pathname.startsWith('/v1/removals/')))
      return Response.json({ detail: 'account_closing' }, { status: 403 })
    if (parsed.pathname.startsWith('/v1/removals')) return options.removals()
    if (parsed.pathname === '/v1/me' && options.meReject) return new Response('private-provider-body', { status: options.meReject })
    if (parsed.pathname === '/v1/me' && options.malformedMe) return new Response('private-invalid-json')
    if (parsed.pathname === '/v1/me' && options.invalidMe) return Response.json({ user: {}, accounts: [] })
    if (parsed.pathname === '/v1/me') return Response.json({ user: { id: user }, accounts: [{
      id: account, type: options.org ? 'organization' : 'personal', status: options.status ?? 'active', role: 'member',
      clerk_organization_id: options.wrongOrg ? 'org_wrong0001' : options.org || null }] })
    if (parsed.pathname === `/v1/accounts/${account}/access`) {
      if (options.accessReject) return new Response(null, { status: options.accessReject, headers: { 'Retry-After': '17' } })
      return Response.json({ account_id: account, policy_version: 'test', can_manage_billing: true,
        features: options.features ?? {}, commercial_sync: { status: 'current' } })
    }
    assert.equal(parsed.searchParams.get('account_id'), account)
    if (options.reject) return Response.json({ detail: 'private upstream text' },
      { status: options.reject, headers: { 'Retry-After': '17' } })
    if (parsed.pathname.includes('/files/')) return options.file(parsed.pathname)
    if (init.body) {
      const body = JSON.parse(init.body)
      for (const key of ['userId', 'user_id', 'owner_user_id', 'anonymous_id', 'session_id']) assert.equal(body[key], undefined)
    }
    if (parsed.pathname === '/v1/ai-research/runs') return Response.json({ runs: [{ id: runId }] })
    if (parsed.pathname === `/v1/ai-research/runs/${runId}`) return Response.json({ run: { id: runId } })
    if (parsed.pathname === '/v1/watchlist' && init.method !== 'GET') await options.held
    if (parsed.pathname === '/v1/watchlist' && init.method === 'GET') return Response.json('watchlist' in options ? options.watchlist : { tickers: ['SYNTH'] })
    return Response.json({ ok: true })
  }
  const retryPolicy = load('lib/retry-policy.ts', {}, env, fetch)
  const closing = load('lib/account/closing.ts', {}, env, fetch)
  const platform = load('lib/platform-client.ts', { './retry-policy': retryPolicy, './account/closing': closing, './assistant/tool-names': load('lib/assistant/tool-names.ts', {}, env, fetch) }, env, fetch)
  const diagnostics = load('lib/platform-session-diagnostics.ts', { './platform-client': platform,
    './observability/vercel-log': { logServerEvent: (...args) => logs.push(args) } }, env, fetch)
  const clerk = { auth: async () => {
    if (options.frameworkRedirect) redirect('/sign-in')
    // What Clerk does on a page that proxy.ts leaves out of its matcher.
    if (options.outsideProxy) throw Error('auth() was called but Clerk can\'t detect usage of clerkMiddleware()')
    return ({ userId: options.anonymous ? null : 'user_synthetic001',
      orgId: options.org, getToken: async () => options.anonymous || options.tokenless ? null : token }) } }
  const sent = { headers: async () => new Headers({ 'x-clerk-auth-reason': options.authReason ?? '',
    'x-clerk-clerk-url': options.address ?? 'https://example.invalid/gated' }) }
  const session = load('lib/platform-server.ts', { 'server-only': {}, react: React, './platform-client': platform, './account/closing': closing, './backend-origin': {backendOriginHeaders:async()=>({})},
    './platform-session-diagnostics': diagnostics, 'next/navigation': { unstable_rethrow },
    'next/headers': sent, '@clerk/nextjs/server': clerk }, env, fetch)
  const backend = load('lib/backend.ts', { 'server-only': {}, './backend-origin': { backendOriginHeaders: async () => ({}) },
    '@clerk/nextjs/server': clerk, './backend-request-log': load('lib/backend-request-log.ts', { 'server-only': {},
      'node:async_hooks': { AsyncLocalStorage } }, env, fetch) }, env, fetch)
  const released = load('lib/released-features.ts', { 'server-only': {}, './backend': backend,
    './observability/vercel-log': { logServerEvent: (...args) => logs.push(args) } }, env, fetch)
  const features = load('lib/feature-access.ts', {}, env, fetch)
  // The real rule over a small table, so the cases do not depend on which page follows a feature today.
  const surfaces = { SURFACES: { '/open': 'public', '/own': 'account', '/admins': 'admin', '/gated': 'research.ai',
    '/api/model-lab/[...parts]': 'research.ai', '/companies': 'companies.figures', '/api/companies/figures': 'companies.figures' },
    isFeature: surface => ['companies.figures', 'research.ai'].includes(surface) }
  const surface = load('lib/surface-access.ts', { 'server-only': {}, './platform-server': session, './platform-client': platform, './account/closing': closing,
    './feature-access': features, './surfaces': surfaces,
    './released-features': released, 'next/headers': sent,
    './model-lab/mode': { modelLabMode: () => 'backend' }, 'next/navigation': { notFound, redirect, unstable_rethrow } }, env, fetch)
  const personal = load('lib/personal-server.ts', { 'server-only': {}, './platform-server': session,
    './platform-client': platform }, env, fetch)
  const statement = load('lib/statement-period.ts', {}, env, fetch)
  const planModel = load('lib/account/plan-model.ts', { '../feature-access': features, '../model-lab/ia': { LAB_BASE: '/lab' }, '../statement-period': statement }, env, fetch)
  const billing = load('lib/billing.ts', { 'server-only': {}, './platform-client': platform, './platform-server': session, './account/plan-model': planModel,
    '@clerk/nextjs/server': { auth: async () => ({ userId: options.anonymous ? null : 'user_synthetic001' }) } }, env, fetch)
  const plan = load('lib/account-plan.ts', { 'server-only': {}, './platform-server': session, './account/plan-model': planModel, './feature-access': features,
    './model-lab/context': { labContext: async () => { throw Error('Lab closed') } }, './assistant/released': { assistantReleased: async () => options.assistant ?? false } }, env, fetch)
  const watchlist = load('lib/watchlist.ts', { 'server-only': {}, react: React, './personal-server': personal }, env, fetch)
  const research = load('lib/ai-research.ts', { 'server-only': {}, './personal-server': personal }, env, fetch)
  const next = { NextResponse: class extends Response { static json(body, init) { return Response.json(body, init) } } }
  const auth = { getViewerUserId: async () => options.anonymous ? null : 'user_synthetic001' }
  const imports = { 'next/server': next, '@/lib/auth': auth, '@/lib/personal-server': personal, '@/lib/own-page': ownPage }
  const watch = load('app/api/watchlist/route.ts', { ...imports, '@/lib/watchlist': watchlist }, env, fetch)
  const ingest = load('lib/analytics-ingest.ts', {}, env, fetch)
  const analytics = load('app/api/analytics/event/route.ts', { ...imports, '@/lib/account/closing': closing, '@/lib/analytics-ingest': ingest,
    '@/lib/measurement': { BROWSER_MEASUREMENT: options.measured ?? false },
    '@/lib/observability/vercel-log': { logTelemetryEvent: event => logs.push(event) } }, env, fetch)
  const opened = [], asked = []
  const lab = load('app/api/model-lab/[...parts]/route.ts', { '@/lib/model-lab/mode': labMode, '@/lib/file-answer': load('lib/file-answer.ts', { './platform-client': platform }), ...imports, '@/lib/surface-access': surface, '@/lib/account/closing': closing, '@/lib/platform-client': platform,
    '@/lib/model-lab/contract': load('lib/model-lab/contract.ts', {}, env, fetch),
    '@/lib/model-lab/server': { openModelLab: async session => { opened.push(session); return { source: {} } } },
    '@/lib/model-lab/bff': { handleModelLabRequest: async () => options.labAnswer ?? { status: 200, body: { ok: true } } },
    '@/lib/model-lab/question/passage': built('../.test-build/lib/model-lab/question/passage.js'),
    '@/lib/model-lab/question/server': { questionSend: async session => async (...call) => { asked.push([session, ...call]); return { ok: true } } } }, env, fetch)
  const companies = load('app/api/companies/figures/route.ts', { ...imports, '@/lib/surface-access': surface,
    '@/lib/company-figures-proxy': { proxyCompanyFigures: async () => Response.json({ figures: [] }) } }, env, fetch)
  const companiesPage = load('app/(app)/companies/page.tsx', { 'react/jsx-runtime': JSXRuntime, 'next/navigation': { unstable_rethrow },
    '@/components/companies/Companies': { default: () => null }, '@/components/header-menu/HeaderPlace': { default: () => null },
    '@/lib/navigation': { FEATURE_LINKS: {} }, '@/lib/surface-access': options.surface ?? surface }, env, fetch)
  // The two versions of the watchlist, each as one word, over the reads each one makes.
  const scorecards = [], shown = [], named = []
  const names = { getCalendarNames: async tickers => {
    named.push(Array.from(tickers))
    await options.names
    return Object.fromEntries(tickers.map(ticker => [ticker, `${ticker} Inc.`]))
  } }
  const drawn = word => ({ __esModule: true, default: props => { shown.push(props); return word } })
  const lists = { 'server-only': {}, '@/lib/watchlist': watchlist, './watchlist': watchlist, '@/lib/calendar-names': names, './calendar-names': names }
  const watchlistImports = { 'react/jsx-runtime': JSXRuntime, 'next/link': drawn('link'), '@/components/ui/Button': { buttonClass: () => '' },
    '@/components/ui/RetryButton': drawn('retry'), '@/components/ui/HeaderSearchButton': drawn('search'),
    '@/components/dashboard/CatalogPrompt': { __esModule: true, default: ({ id }) => id }, '@/components/dashboard/PersonalHead': drawn('scores '),
    '@/components/dashboard/WatchlistProfiles': drawn('roses'), '@/components/watched/Watchlist': drawn('figures'),
    '@/components/dashboard/Personal.module.css': { default: {} }, '@/lib/auth': auth,
    '@/lib/figures-open': load('lib/figures-open.ts', { 'server-only': {}, './surface-access': surface }, env, fetch),
    '@/lib/surface-access': surface, '@/lib/state-copy': { stateCopy: () => ({}) }, '@/lib/saved-companies': load('lib/saved-companies.ts', lists, env, fetch),
    '@/lib/watchlist-workspace': load('lib/watchlist-workspace.ts', { ...lists, '@/lib/scorecard-types': { normalizeScorecard: () => null },
      '@/lib/backend': { BackendDataError: Error, fetchBackendJson: async path => { scorecards.push(path) } } }, env, fetch) }
  const { default: watchlistPage } = load('app/(app)/dashboard/watchlist/page.tsx', watchlistImports, env, fetch)
  const navigation = load('app/api/navigation/route.ts', { ...imports,
    '@/lib/navigation': { openFeatureLinks: () => surface.openLinks([{ label: 'Gated', href: '/gated' }]) } }, env, fetch)
  const relay = load('app/api/platform/[...parts]/route.ts', { '@/lib/file-answer': load('lib/file-answer.ts', { './platform-client': platform }), ...imports, '@/lib/platform-client': platform, '@/lib/account/closing': closing, '@/lib/model-lab/mode': labMode,
    '@/lib/assistant/tools-client': toolsClient(platform),
    '@/lib/backend-origin': { backendOriginHeaders: async () => ({}) },
    '@clerk/nextjs/server': { auth: async () => ({ userId: 'user_synthetic001', getToken: async () => token }) } }, env, fetch)
  const request = body => new Request('https://example.invalid/api/test', { method: 'POST',
    headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
  const removals = load('lib/account-removals.ts', { 'server-only': {}, '@clerk/nextjs/server': clerk, 'next/navigation': { redirect, unstable_rethrow },
    './account/closing': closing, './platform-client': platform, './platform-server': session,
    // The one function it takes from there, which reads a list and nothing else.
    './account/removals': { standingRemoval }, './removals': { readRemovals } }, env, fetch)
  return { removals, platform, closing, calls, logs, account, runId, watch, watchlist, analytics, research, request, session, billing, plan, surface, lab, opened, asked, companies, companiesPage, navigation, relay, released,
    watchlistPage, scorecards, shown, named }
}

/** Account rights as the backend serves them: picks for a paid plan, AI research for internal accounts. */
const rights = (plan_key, paid, reason = paid ? 'authorized' : 'entitlement_required') => ({
  'rankings.read': { allowed: paid, reason, requires_reservation: false, plan_key },
  'research.ai': { allowed: false, reason: 'feature_internal', requires_reservation: true, plan_key },
})

test('the plan page lists AI research until every reader has the assistant', async () => {
  for (const assistant of [false, true]) {
    const { plan } = await setup({ features: rights('pro', true), assistant }).plan.loadAccountPlan()
    assert.equal(plan.rows.some(row => row.key === 'research'), !assistant)
  }
})

test('Pro on the site follows the account plan: export and plan page, both directions', async () => {
  const exporter = load('lib/ticker-export.ts', {}, {}, () => { throw Error('Unexpected request') })
  const page = async c => {
    const { key, inForce, rows } = (await c.plan.loadAccountPlan()).plan
    const { rankings, export: file, research } = Object.fromEntries(rows.map(row => [row.key, row.state]))
    return [key, inForce, rankings, file, research]
  }
  const exported = async c => {
    let read = false
    await exporter.exportTicker(new Request('https://example.invalid/export?dataset=prices'), 'SYNTH',
      { access: c.billing.getViewerAccess, listing: async () => ({ state: 'available', currency: 'USD' }), read: async () => { read = true; throw Error('No data here') } })
    return read
  }
  // A paid subscription with no named plan is Pro, and its name is not guessed.
  for (const [features, plan] of [[rights('pro', true), 'pro'], [rights(null, true), null]]) {
    const c = setup({ features }), viewer = await c.billing.getViewerAccess()
    assert.deepEqual([viewer.plan, viewer.isPro, viewer.lapsed], [plan, true, false])
    assert.equal(await exported(c), true)
    assert.deepEqual(await page(c), [plan, true, 'open', 'open', 'not-open'])
  }
  const openResearch = { ...rights('free', false), 'research.ai': { allowed: true, reason: 'authorized', requires_reservation: true, plan_key: 'free' } }
  for (const [features, plan, lapsed, state] of [
    [rights(null, false), 'free', false, 'plan'], [rights('pro', false, 'billing_stale'), 'pro', true, 'closed'], [openResearch, 'free', false, 'plan'],
  ]) {
    const c = setup({ features }), viewer = await c.billing.getViewerAccess()
    assert.deepEqual([viewer.plan, viewer.isPro, viewer.lapsed], [plan, false, lapsed])
    assert.equal(await exported(c), false)
    assert.deepEqual(await page(c), [plan, false, state, state, 'not-open'])
  }
})

test('watchlist BFF uses the verified active account and sends no owner', async () => {
  const c = setup({ org: 'org_synthetic001' })
  assert.equal((await c.watch.POST(c.request({ ticker: 'synth' }))).status, 200)
  assert.equal((await c.watch.DELETE(c.request({ ticker: 'SYNTH' }))).status, 200)
  assert.deepEqual(Array.from(await c.watchlist.getUserWatchlistTickers()), ['SYNTH'])
  assert.equal(c.calls.filter(call => new URL(call.url).pathname === '/v1/watchlist').length, 3)
})

test('a list of the watchlist is never dated after a change it can have missed', async () => {
  let c, madeAt
  for (const act of ['POST', 'DELETE']) {
    let letGo
    c = setup({ held: new Promise((resolve) => { letGo = resolve }) })
    const change = c.watch[act](c.request({ ticker: 'SYNTH' }))
    // Until the backend answers, a list can still be read without the change.
    await new Promise((resolve) => setTimeout(resolve, 5))
    const answered = new Date().toISOString()
    letGo()
    madeAt = (await (await change).json()).madeAt
    assert.ok(answered <= madeAt, [act, answered, madeAt].join())
  }
  let answer
  const names = { getCalendarNames: async () => ({}) }
  const { getSavedTickers } = load('lib/saved-companies.ts', { 'server-only': {}, './calendar-names': names,
    './watchlist': { getUserWatchlistTickers: () => new Promise((resolve) => { answer = resolve }) } })
  const read = getSavedTickers()
  // A change made while the list is on its way: it may have it or not.
  await new Promise((resolve) => setTimeout(resolve, 5))
  const later = await (await c.watch.POST(c.request({ ticker: 'SYNTH' }))).json()
  answer([' synth ', 'SYNTH', ''])
  const { tickers, readAt } = await read
  assert.deepEqual([...tickers], ['SYNTH'])
  assert.ok(madeAt <= readAt && readAt < later.madeAt, [madeAt, readAt, later.madeAt].join())
})

test('a watchlist answer without a list is a failed read, never an empty or missing one', async () => {
  for (const watchlist of [null, {}, { tickers: null }, { tickers: 'SYNTH' }, { tickers: ['SYNTH', null] }]) {
    await assert.rejects(setup({ watchlist }).watchlist.getUserWatchlistTickers(), /no list of tickers/, JSON.stringify(watchlist))
  }
  assert.equal((await setup({ watchlist: { tickers: [] } }).watchlist.getUserWatchlistTickers()).length, 0)
})

test('the header’s account button is recorded by a name of its own, never by the reader’s address', () => {
  const email = 'ada.marlow@example.com'
  const jsx = { 'react/jsx-runtime': JSXRuntime }
  const control = load('components/HeaderAccountControl.tsx', { ...jsx, 'next/link': () => null, 'lucide-react': { ChevronDown: () => null },
    '@clerk/nextjs': { useAuth: () => ({ isLoaded: true, isSignedIn: true }), useUser: () => ({ user: { primaryEmailAddress: { emailAddress: email }, firstName: 'Ada' } }) },
    '@/components/header-menu/HeaderMenuTrigger': load('components/header-menu/HeaderMenuTrigger.tsx', jsx) })
  const button = renderToStaticMarkup(React.createElement(control.default, { accountOpen: false, controls: 'menu', onToggleAccount: () => {} }))
  // A screen reader still hears whose menu it is; click capture takes this name first (lib/analytics.ts, `elementLabel`).
  assert.match(button, new RegExp(`aria-label="Account menu for ${email}"`))
  assert.match(button, /data-analytics-id="header_account_menu"/)
  assert.match(readFileSync(new URL('../lib/analytics.ts', import.meta.url), 'utf8'), /function elementLabel\(element: Element\): string \{\n  const explicit = element\.getAttribute\('data-analytics-id'\)\n  if \(explicit\) return/)
})

test('signed out, supplied owner and wrong organization cannot mutate watchlist', async () => {
  const anonymous = setup({ anonymous: true })
  assert.equal((await anonymous.watch.POST(anonymous.request({ ticker: 'SYNTH' }))).status, 401)
  assert.equal(anonymous.calls.length, 0)
  const forged = setup()
  assert.equal((await forged.watch.POST(forged.request({ ticker: 'SYNTH', userId: randomUUID() }))).status, 400)
  assert.equal(forged.calls.length, 0)
  const wrong = setup({ org: 'org_synthetic001', wrongOrg: true })
  assert.equal((await wrong.watch.POST(wrong.request({ ticker: 'SYNTH' }))).status, 404)
  assert.equal(wrong.calls.length, 1)
})

test('disabled platform is unavailable, with no fallback', async () => {
  const c = setup({ env: { NEXT_PUBLIC_PLATFORM_API_ENABLED: 'false' } })
  const result = await c.watch.POST(c.request({ ticker: 'SYNTH' }))
  assert.equal(result.status, 503)
  assert.equal(result.headers.get('Cache-Control'), 'private, no-store')
  assert.equal(c.calls.length, 0)
})

test('security denials preserve status and Retry-After without upstream details', async () => {
  for (const reject of [403, 404, 429, 503]) {
    const c = setup({ reject })
    const result = await c.watch.POST(c.request({ ticker: 'SYNTH' }))
    assert.equal(result.status, reject)
    assert.equal(result.headers.get('Retry-After'), '17')
    assert.ok(!(await result.text()).includes('private upstream text'))
  }
})

test('saved AI research is read for the signed-in account, and the site writes none', async () => {
  const c = setup()
  assert.equal((await c.research.getRecentAiResearchRuns())[0].id, c.runId)
  assert.equal((await c.research.getAiResearchRunById({ runId: c.runId })).id, c.runId)
  const reads = c.calls.length
  const { request } = await c.session.platformSession()
  for (const [path, method] of [['/ai-research/runs', 'POST'], ['/ai-research/feedback', 'POST'], [`/ai-research/runs/${c.runId}`, 'PATCH']])
    await assert.rejects(request(path, { method, body: {} }), error => error.status === 404)
  assert.deepEqual(c.calls.slice(reads).map(call => new URL(call.url).pathname), ['/v1/me'])
  const anonymous = setup({ anonymous: true })
  await assert.rejects(anonymous.research.getRecentAiResearchRuns(), error => error.status === 401)
  assert.equal(anonymous.calls.length, 0)
})

test('while measurement is off, usage events are refused and nothing is logged', async () => {
  const c = setup()
  assert.equal((await c.analytics.POST(c.request({ event_name: 'synthetic_click', pathname: '/' }))).status, 410)
  assert.equal(c.calls.length + c.logs.length, 0)
})

test('usage events are never tied to an account or sent to the backend, signed in or out', async () => {
  for (const anonymous of [true, false]) {
    const c = setup({ anonymous, measured: true })
    assert.equal((await c.analytics.POST(c.request({ event_name: 'synthetic_click', pathname: '/dashboard' }))).status, 204)
    assert.equal(c.calls.length, 0)
    assert.equal(c.logs[0].eventName, 'synthetic_click')
    assert.ok(!JSON.stringify(c.logs).includes('user_synthetic001'))
  }
})

/** The company page's header without its watchlist read. */
const CHROME = { 'server-only': {},
  '@/lib/listing-lifecycle': load('lib/listing-lifecycle.ts', { './format-date': load('lib/format-date.ts', {}), './missing-value': load('lib/missing-value.ts', {}) }),
  '@/lib/auth': { getViewerUserId: async () => 'user_synthetic001' },
  '@/lib/currency': { priceLabel: () => 'USD' },
  '@/lib/display-currency': { parseTrackedListings: () => null },
  '@/lib/figures-open': { figuresAreOpen: async () => false },
  '@/lib/stock-asset-kind': { resolveStockAsset: () => ({ badge: 'Equity' }) },
  '@/lib/ticker-data': { getTickerPageSummary: async () => null },
  '@/lib/ticker-identity-color': { tickerIdentityColor: () => '#000000' } }

test('failed watchlist read renders an explicit unavailable state, without guessing membership', async () => {
  const c = setup({ reject: 503 })
  const chrome = load('lib/stock-ticker-chrome.ts', { ...CHROME, '@/lib/watchlist': c.watchlist, '@/lib/platform-client': c.platform }, {},
    () => { throw Error('Unexpected request') })
  const data = await chrome.getStockTickerChromeData('SYNTH')
  assert.equal(data.watchlist.unavailable, true)
  const button = load('components/WatchlistButton.tsx', {
    'react': React, 'react/jsx-runtime': JSXRuntime, 'next/link': () => null,
    'lucide-react': { Loader2: () => null, RotateCcw: () => null, Star: () => null },
    '@/components/ui/Button': { buttonClass: () => '' }, '@/lib/utils': { cn: (...args) => args.join(' ') },
    '@/components/ui/Dialog': () => null, '@/components/ui/PromptPanel': () => null, '@/lib/account/closing': c.closing, '@/lib/watched/changes': {},
    '@/lib/state-copy': load('lib/state-copy.ts', { './statement-period': load('lib/statement-period.ts', {}) }),
  }, {}, () => { throw Error('Unavailable state must not mutate') })
  const html = renderToStaticMarkup(React.createElement(button.default,
    { ticker: data.ticker, ...data.watchlist }))
  assert.match(html, /disabled=""/)
  assert.match(html, /aria-label="Watchlist temporarily unavailable"/)
  assert.match(html, /role="status">Watchlist unavailable/)
  assert.ok(!html.includes('aria-pressed='))
})

test('personal ticker filters support the V6 ticker alphabet through encoded query values', async () => {
  const c = setup()
  await c.research.getRecentAiResearchRuns({ ticker: '^SYNTH=F' })
  const call = c.calls.find(call => new URL(call.url).pathname === '/v1/ai-research/runs')
  assert.equal(new URL(call.url).searchParams.get('ticker'), '^SYNTH=F')
})

test('an address is answered by its own name, capital letters included', () => {
  const proxy = load('proxy.ts', {
    '@clerk/nextjs/server': { createRouteMatcher: () => () => false, clerkMiddleware: () => () => 'session' },
    'next/server': { NextResponse: { next: ({ headers }) => headers['Content-Security-Policy'] } }, './lib/content-policy': { contentPolicy: () => 'policy' },
  }, {}, () => { throw Error('No upstream request') })
  const answer = (pathname) => proxy.default({ nextUrl: { pathname } })
  for (const pathname of ['/Assistant-Frame', '/ASSISTANT-CONNECT', '/assistant-framE']) assert.equal(answer(pathname), 'policy', pathname)
  for (const pathname of ['/', '/account', '/stocks/AAPL', '/api/stocks/AAPL']) assert.equal(answer(pathname), 'session', pathname)
})


test('actual platform session failures retain HTTP/JSON/contract phases and keep account data private', async () => {
  for (const [options, phase, status, failure] of [
    [{ meReject: 500 }, 'account_request', 500, 'platform_error'],
    [{ malformedMe: true }, 'account_response', null, 'invalid_json'],
    [{ invalidMe: true }, 'account_validation', 502, 'platform_error'],
  ]) {
    const c = setup(options)
    await assert.rejects(c.session.platformSession())
    assert.equal(c.logs.length, 1)
    const [event, fields, level] = c.logs[0]
    assert.equal(event, 'platform_session_failed')
    assert.equal(level, 'error')
    assert.deepEqual(Object.keys(fields).sort(), ['failure', 'phase', 'status'])
    assert.equal(fields.phase, phase)
    assert.equal(fields.status, status)
    assert.equal(fields.failure, failure)
    assert.ok(!JSON.stringify(c.logs).includes('private-'))
    assert.ok(!JSON.stringify(c.logs).includes(c.account))
  }
})

test('Next framework redirects propagate without being logged as platform failures', async () => {
  const c = setup({ frameworkRedirect: true })
  await assert.rejects(c.session.platformSession(), error => String(error.digest).startsWith('NEXT_REDIRECT;'))
  assert.equal(c.logs.length, 0)
  assert.equal(c.calls.length, 0)
})

const authorized = { 'research.ai': { allowed: true, reason: 'authorized' } }
/** What a new account reads of a released feature that needs a plan. */
const noPlan = { allowed: false, reason: 'entitlement_required' }

test('a page with no feature is open without asking the Backend anything', async () => {
  for (const options of [{}, { anonymous: true }, { env: { NEXT_PUBLIC_PLATFORM_API_ENABLED: 'false' } }]) {
    const c = setup(options)
    for (const path of ['/open', '/own', '/admins']) assert.equal((await c.surface.surfaceAccess(path)).state, 'open')
    assert.equal(c.calls.length, 0)
  }
})

test('a page behind a feature opens only for an account the feature is open to', async () => {
  const open = setup({ features: authorized })
  const access = await open.surface.surfaceAccess('/gated')
  assert.equal(access.state, 'open')
  // The caller goes on with the session the answer was read on, so the account is resolved once.
  assert.equal(access.session.account.id, open.account)
  assert.deepEqual(open.calls.map(call => new URL(call.url).pathname), ['/v1/me', `/v1/accounts/${open.account}/access`])
  for (const features of [{}, { 'research.ai': { allowed: false, reason: 'feature_internal' } },
    { 'research.ai': { allowed: false, reason: 'feature_qa' } }, { 'atlas.pro': noPlan }]) {
    const closed = await setup({ features }).surface.surfaceAccess('/gated')
    assert.equal(closed.state, 'closed')
    assert.equal(closed.signedOut, false)
  }
})

test('a released feature the account has no right to keeps its pages, its links and its API', async () => {
  for (const reason of ['entitlement_required', 'entitlement_expired', 'billing_stale', 'usage_policy_unconfigured']) {
    const c = setup({ features: { 'research.ai': { allowed: false, reason } } })
    assert.equal((await c.surface.surfaceAccess('/gated')).state, 'open', reason)
    // The page reads the plan on this session and says what it leaves out.
    assert.equal((await c.surface.requireSurface('/gated')).account.id, c.account, reason)
    assert.equal((await c.surface.surfaceMetadata('/gated', { title: 'Gated' })).title, 'Gated', reason)
    assert.equal(await (await c.navigation.GET()).text(), '{"links":[{"label":"Gated","href":"/gated"}]}', reason)
    // The backend, which decides what the account can do, gets the request.
    const context = { params: Promise.resolve({ parts: ['viewer'] }) }
    assert.equal((await c.lab.GET({ method: 'GET', headers: new Headers(), nextUrl: new URL('https://example.invalid/api/model-lab/viewer') }, context)).status, 200, reason)
    assert.equal(c.opened[0].account.id, c.account, reason)
  }
})

test('no account to ask about is closed, and a failed read is unavailable, never open', async () => {
  const anonymous = setup({ anonymous: true, features: authorized })
  const signedOut = await anonymous.surface.surfaceAccess('/gated')
  assert.equal(signedOut.state, 'closed')
  assert.equal(signedOut.signedOut, true)
  // No account is asked about: only whether the feature is released, which this backend cannot say.
  assert.deepEqual(anonymous.calls.map(call => new URL(call.url).pathname), ['/v1/features'])
  const unmapped = await setup({ org: 'org_synthetic001', wrongOrg: true, features: authorized }).surface.surfaceAccess('/gated')
  assert.equal(unmapped.state, 'closed')
  assert.equal(unmapped.signedOut, false)
  for (const options of [{ meReject: 500 }, { meReject: 401 }, { malformedMe: true }, { invalidMe: true }, { accessReject: 503 },
    { accessReject: 403 }, { features: { 'research.ai': { allowed: 'yes', reason: 'authorized' } } },
    { env: { NEXT_PUBLIC_PLATFORM_API_ENABLED: 'false' } }, { env: { NEXT_PUBLIC_PLATFORM_API_ENABLED: 'typo' } }]) {
    const down = await setup(options).surface.surfaceAccess('/gated')
    assert.equal(down.state, 'unavailable', JSON.stringify(options))
    // Only a session the Backend refuses asks for a new sign-in.
    assert.equal(down.signedOut, options.meReject === 401, JSON.stringify(options))
  }
  assert.equal((await setup({ accessReject: 503 }).surface.surfaceAccess('/gated')).retryAfter, 17)
})

const LAPSED = ['session-token-expired-refresh-non-eligible-no-refresh-cookie', 'session-token-iat-before-client-uat', 'client-uat-but-no-session-token']

test('a session token that lapsed is not an absent reader: the state is unavailable, not closed', async () => {
  for (const authReason of LAPSED) {
    const c = setup({ anonymous: true, authReason })
    const { state, signedOut } = await c.surface.surfaceAccess('/gated')
    assert.deepEqual([state, signedOut], ['unavailable', true], authReason)
    assert.equal(c.calls.length, 0)
    assert.equal(c.logs.length, 0)
    // The other personal routes still answer 401, as to any request with no reader.
    assert.equal((await c.watch.POST(c.request({ ticker: 'SYNTH' }))).status, 401)
  }
  for (const authReason of ['', 'session-token-and-uat-missing', 'session-token-but-no-client-uat', 'dev-browser-missing'])
    assert.equal((await setup({ anonymous: true, authReason }).surface.surfaceAccess('/gated')).state, 'closed', authReason)
})

test('the installed Clerk gives those reasons, under the headers the site reads', async () => {
  assert.equal(constants.Headers.AuthReason, 'x-clerk-auth-reason')
  // The address asked for, which the sign-in returns to.
  assert.equal(constants.Headers.ClerkUrl, 'x-clerk-clerk-url')
  const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 })
  const now = Math.floor(Date.now() / 1000)
  const token = (iat, exp) => {
    const parts = [{ alg: 'RS256', typ: 'JWT', kid: 'synthetic' }, { iss: 'https://clerk.example.invalid', sub: 'user_synthetic001',
      sid: 'sess_synthetic001', azp: 'https://example.invalid', iat, nbf: iat, exp }].map(part => Buffer.from(JSON.stringify(part)).toString('base64url'))
    return `${parts.join('.')}.${createSign('RSA-SHA256').update(parts.join('.')).sign(privateKey, 'base64url')}`
  }
  const { authenticateRequest } = createAuthenticateRequest({ options: { secretKey: `sk_live_${'synthetic'.repeat(4)}`,
    publishableKey: `pk_live_${Buffer.from('clerk.example.invalid$').toString('base64')}`, jwtKey: publicKey.export({ type: 'spki', format: 'pem' }) } })
  // What an open page sends when it asks for data: not a page load, so Clerk cannot renew the token.
  const reason = async cookie => (await authenticateRequest(new Request('https://example.invalid/lab', {
    headers: { cookie, 'sec-fetch-dest': 'empty' } }))).reason
  const reasons = [await reason(`__client_uat=${now - 600}; __session=${token(now - 120, now - 60)}`),
    await reason(`__client_uat=${now}; __session=${token(now - 120, now + 60)}`), await reason(`__client_uat=${now}`)]
  assert.deepEqual(reasons, LAPSED)
  // Signed out for good, Clerk sets its mark to 0.
  assert.equal(await reason('__client_uat=0'), 'session-token-and-uat-missing')
})

test('an access answer that failed is reported once with its step and status, never its body', async () => {
  for (const [options, phase, status, failure] of [
    [{ accessReject: 503 }, 'access_request', 503, 'platform_error'],
    [{ accessReject: 403 }, 'access_request', 403, 'platform_error'],
    [{ features: { 'research.ai': { allowed: 'yes', reason: 'authorized' } } }, 'access_response', 502, 'platform_error'],
  ]) {
    const c = setup(options)
    assert.equal((await c.surface.surfaceAccess('/gated')).state, 'unavailable')
    assert.equal(c.logs.length, 1)
    const [event, fields, level] = c.logs[0]
    assert.equal(event, 'platform_session_failed')
    assert.equal(level, 'error')
    assert.equal(JSON.stringify(fields), JSON.stringify({ phase, status, failure }))
  }
  // A closed feature is an answer, not a failure.
  const closed = setup()
  await closed.surface.surfaceAccess('/gated')
  assert.equal(closed.logs.length, 0)
})

/** What the backend's `GET /v1/features` answers when these features are released. */
const releases = (...features) => () => Response.json({ version: 'features.0123456789ab', digest: 'synthetic', features },
  { headers: { 'Cache-Control': 'public, max-age=60, must-revalidate' } })
const digest = async promise => { try { await promise; return 'open' } catch (error) { return error.digest } }
const NOT_FOUND = 'NEXT_HTTP_ERROR_FALLBACK;404'

test('released, a page behind a feature sends a visitor to sign in and back to the address asked for', async () => {
  for (const [address, back] of [['https://example.invalid/gated', '/gated'],
    ['https://example.invalid/gated/new?job=beat&step=2', '/gated/new?job=beat&step=2'],
    // Only the path is kept, so the way back never leaves the site.
    ['https://elsewhere.invalid/gated', '/gated']]) {
    const c = setup({ anonymous: true, address, released: releases('atlas.pro', 'research.ai') })
    assert.deepEqual({ ...await c.surface.surfaceAccess('/gated') }, { state: 'sign-in', signedOut: true })
    const signIn = `NEXT_REDIRECT;replace;/sign-in?redirect_url=${encodeURIComponent(back)};307;`
    assert.equal(await digest(c.surface.requireSurface('/gated')), signIn)
    // The title says nothing about the page before the reader signs in.
    assert.equal(await digest(c.surface.surfaceMetadata('/gated', { title: 'Gated' })), signIn)
  }
  // Without the address, the sign-in still opens.
  assert.equal(await digest(setup({ anonymous: true, address: '', released: releases('research.ai') }).surface.requireSurface('/gated')),
    'NEXT_REDIRECT;replace;/sign-in;307;')
})

test('the visitor a released page sent to sign in finds it on coming back, with or without a plan', async () => {
  const released = releases('research.ai')
  assert.match(await digest(setup({ anonymous: true, released }).surface.requireSurface('/gated')), /^NEXT_REDIRECT;replace;\/sign-in\?redirect_url=%2Fgated;/)
  for (const features of [authorized, { 'research.ai': noPlan }])
    assert.equal(await digest(setup({ features, released }).surface.requireSurface('/gated')), 'open')
})

test('a visitor gets the 404 for a feature the backend does not name, or when it cannot answer', async () => {
  const answered = ['a backend without the route', 'not released', 'nothing released', 'a similar name']
  for (const [name, released] of [
    ['a backend without the route', undefined],
    ['not released', releases('atlas.pro', 'rankings.read')],
    ['nothing released', releases()],
    ['a similar name', releases('research.ai.beta', 'RESEARCH.AI')],
    ['a failure', () => new Response(null, { status: 500 })],
    ['a refusal', () => new Response(null, { status: 429, headers: { 'Retry-After': '30' } })],
    ['no answer', () => { throw new TypeError('fetch failed') }],
    ['not JSON', () => new Response('<html>research.ai</html>')],
    ['an empty body', () => new Response('')],
    ['null', () => Response.json(null)],
    ['no list', () => Response.json({ features: 'research.ai' })],
    ['a list of something else', () => Response.json({ features: ['research.ai', { key: 'research.ai' }] })],
    ['states in the place of names', () => Response.json({ features: { 'research.ai': 'internal' } })],
  ]) {
    const c = setup({ anonymous: true, released })
    assert.deepEqual({ ...await c.surface.surfaceAccess('/gated') }, { state: 'closed', signedOut: true }, name)
    assert.equal(await digest(c.surface.requireSurface('/gated')), NOT_FOUND, name)
    assert.equal(await digest(c.surface.surfaceMetadata('/gated', { title: 'Gated' })), NOT_FOUND, name)
    // A menu keeps the list it gets. So only an answer gives one; after a failed read the menu asks again.
    const links = await c.surface.openLinks([{ href: '/gated' }, { href: '/own' }])
    if (answered.includes(name)) assert.deepEqual(Array.from(links, ({ href }) => href), ['/own'], name)
    else assert.equal(links, 'unavailable', name)
  }
})

test('an account is answered by its own access, never by the released features', async () => {
  const released = releases('research.ai')
  for (const [options, state] of [[{}, 'closed'], [{ features: { 'research.ai': noPlan } }, 'open'],
    [{ features: authorized }, 'open'], [{ org: 'org_synthetic001', wrongOrg: true }, 'closed'], [{ accessReject: 503 }, 'unavailable'],
    [{ meReject: 401 }, 'unavailable'], ...LAPSED.map(authReason => [{ anonymous: true, authReason }, 'unavailable'])]) {
    const c = setup({ ...options, released })
    assert.equal((await c.surface.surfaceAccess('/gated')).state, state, JSON.stringify(options))
    assert.ok(c.calls.every(call => new URL(call.url).pathname !== '/v1/features'), JSON.stringify(options))
  }
})

test('one answer about the released features serves every visitor for a minute, and a failed one for a moment', async t => {
  t.mock.timers.enable({ apis: ['Date'], now: 1_000_000 })
  let answer = releases('research.ai')
  const c = setup({ anonymous: true, released: () => answer() })
  const state = async () => (await c.surface.surfaceAccess('/gated')).state
  // Visitors who arrive together share one request.
  assert.deepEqual(await Promise.all([state(), state(), state()]), ['sign-in', 'sign-in', 'sign-in'])
  assert.equal(c.calls.length, 1)
  // Closed again in the backend, the site follows when the minute ends.
  answer = releases()
  t.mock.timers.tick(59_999)
  assert.equal(await state(), 'sign-in')
  assert.equal(c.calls.length, 1)
  t.mock.timers.tick(1)
  assert.equal(await state(), 'closed')
  assert.equal(c.calls.length, 2)
  answer = releases('research.ai')
  t.mock.timers.tick(60_000)
  assert.equal(await state(), 'sign-in')
  assert.equal(c.calls.length, 3)
  // An answer that stops coming closes the page: the last good one is not served in its place.
  answer = () => new Response(null, { status: 503 })
  t.mock.timers.tick(60_000)
  assert.equal(await state(), 'closed')
  assert.equal(await state(), 'closed')
  assert.equal(c.calls.length, 4)
  // It is asked for again after ten seconds.
  answer = releases('research.ai')
  t.mock.timers.tick(9_999)
  assert.equal(await state(), 'closed')
  assert.equal(c.calls.length, 4)
  t.mock.timers.tick(1)
  assert.equal(await state(), 'sign-in')
  // A 429 is about one visitor's own requests: the next visitor asks at once.
  answer = () => new Response(null, { status: 429 })
  t.mock.timers.tick(60_000)
  assert.equal(await state(), 'closed')
  answer = releases('research.ai')
  assert.equal(await state(), 'sign-in')
  assert.equal(c.calls.length, 7)
})

test('the released features are the same question whoever reads: no session is read or sent', async () => {
  for (const options of [{}, { tokenless: true }, { outsideProxy: true }, { anonymous: true }]) {
    const c = setup({ ...options, released: releases('research.ai') })
    // The answer to /v1/features fails the test when the request carries a session.
    assert.deepEqual([...await c.released.releasedFeatures()], ['research.ai'], JSON.stringify(options))
    assert.deepEqual(c.calls.map(call => new URL(call.url).pathname), ['/v1/features'])
    assert.equal(c.logs.length, 0)
  }
})

/** `openFeatures` as a plain list, in the order asked. */
const opened = async (c, ...keys) => [...await c.surface.openFeatures(keys)]
const paths = c => c.calls.map(call => new URL(call.url).pathname)
const anyAccount = { allowed: true, reason: 'account_access' }

test('released features are open to every reader, and the account is not asked', async () => {
  for (const options of [{}, { anonymous: true }, { accessReject: 503 }, { outsideProxy: true }, { anonymous: true, authReason: LAPSED[0] }]) {
    const c = setup({ ...options, released: releases('assistant.chat', 'assistant.jumps') })
    assert.deepEqual(await opened(c, 'assistant.jumps', 'assistant.chat'), ['assistant.jumps', 'assistant.chat'], JSON.stringify(options))
    assert.deepEqual(paths(c), ['/v1/features'])
  }
})

test('a feature that is not released is open only to an account whose own answer says so', async () => {
  const features = { 'assistant.jumps': anyAccount, 'model_lab.prepared_tests': noPlan, 'research.ai': { allowed: false, reason: 'feature_internal' } }
  const c = setup({ features, released: releases('atlas.pro') })
  // Without a right to run, a prepared test still opens; closed and left out are the same.
  assert.deepEqual(await opened(c, 'assistant.chat', 'assistant.jumps', 'model_lab.prepared_tests', 'research.ai'), ['assistant.jumps', 'model_lab.prepared_tests'])
  assert.deepEqual(paths(c), ['/v1/features', '/v1/me', `/v1/accounts/${c.account}/access`])
  // One released and one open to this account.
  assert.deepEqual(await opened(setup({ features: { 'assistant.chat': anyAccount }, released: releases('assistant.jumps') }), 'assistant.jumps', 'assistant.chat'),
    ['assistant.jumps', 'assistant.chat'])
  assert.deepEqual(await opened(setup({ anonymous: true, features, released: releases('atlas.pro') }), 'assistant.jumps'), [])
})

test('an answer that could not be read opens nothing, and takes nothing released away', async () => {
  const features = { 'assistant.chat': anyAccount, 'assistant.jumps': anyAccount }
  const down = () => new Response(null, { status: 503 })
  for (const options of [{ accessReject: 503 }, { meReject: 500 }, { meReject: 401 }, { malformedMe: true }, { outsideProxy: true }, { anonymous: true, authReason: LAPSED[0] }, { env: { NEXT_PUBLIC_PLATFORM_API_ENABLED: 'false' } }]) {
    assert.deepEqual(await opened(setup({ features, ...options, released: releases('assistant.jumps') }), 'assistant.jumps', 'assistant.chat'), ['assistant.jumps'], JSON.stringify(options))
    assert.deepEqual(await opened(setup({ features, ...options, released: down }), 'assistant.jumps', 'assistant.chat'), [], JSON.stringify(options))
  }
  assert.deepEqual(await opened(setup({ anonymous: true, features, released: down }), 'assistant.jumps'), [])
  // Without the released list, the account's own answer still counts.
  const account = setup({ features, released: down })
  assert.deepEqual(await opened(account, 'assistant.jumps'), ['assistant.jumps'])
  assert.equal(await account.surface.releasedToEveryone(), null)
})

test('a part already on screen is told whether every answer could be read', async () => {
  const read = async options => { const { open, read } = await setup(options).surface.readOpenFeatures(['assistant.jumps', 'assistant.chat']); return [[...open], read] }
  const jumps = releases('assistant.jumps'), down = () => new Response(null, { status: 503 })
  assert.deepEqual(await read({ released: releases('assistant.jumps', 'assistant.chat'), accessReject: 503 }), [['assistant.jumps', 'assistant.chat'], true])
  assert.deepEqual(await read({ features: { 'assistant.jumps': anyAccount } }), [['assistant.jumps'], true])
  assert.deepEqual(await read({ released: jumps, accessReject: 503 }), [['assistant.jumps'], false])
  assert.deepEqual(await read({ anonymous: true, released: jumps }), [['assistant.jumps'], true])
  assert.deepEqual(await read({ anonymous: true }), [[], true])
  assert.deepEqual(await read({ anonymous: true, released: down }), [[], false])
  assert.deepEqual(await read({ anonymous: true, authReason: LAPSED[0] }), [[], false])
})

test('a part of a page waits for the account no longer than it says, and keeps what is released', async () => {
  const ask = (c, limitMs) => Promise.race([c.surface.readOpenFeatures(['assistant.jumps', 'assistant.chat'], limitMs), new Promise(resolve => setTimeout(resolve, 2_000, null))])
  const seen = answer => answer && [[...answer.open], answer.read]
  assert.deepEqual(seen(await ask(setup({ accessHangs: true }), 20)), [[], false])
  assert.deepEqual(seen(await ask(setup({ accessHangs: true, released: releases('assistant.jumps') }), 20)), [['assistant.jumps'], false])
  assert.deepEqual(seen(await ask(setup({ features: { 'assistant.jumps': anyAccount } }), 1_000)), [['assistant.jumps'], true])
})

test('a slow backend holds a visitor for three seconds at most, then reads as a failed answer', async t => {
  const limits = []
  // The deadline passes at once: the request has to be one that it can stop.
  t.mock.method(AbortSignal, 'timeout', ms => { limits.push(ms); return AbortSignal.abort(new DOMException('Too slow', 'TimeoutError')) })
  const c = setup({ anonymous: true, released: signal => { signal.throwIfAborted(); return releases('research.ai')() } })
  assert.equal((await c.surface.surfaceAccess('/gated')).state, 'closed')
  assert.deepEqual(limits, [3_000])
  assert.equal(JSON.stringify(c.logs), JSON.stringify([['released_features_failed', { status: 503 }, 'warn']]))
})

test('a failed answer about the released features is reported with its status only', async () => {
  const c = setup({ anonymous: true, released: () => new Response('private upstream text', { status: 503 }) })
  await c.surface.surfaceAccess('/gated')
  assert.equal(JSON.stringify(c.logs), JSON.stringify([['released_features_failed', { status: 503 }, 'warn']]))
})

test('a framework redirect passes through the access read', async () => {
  const c = setup({ frameworkRedirect: true })
  await assert.rejects(c.surface.surfaceAccess('/gated'), error => String(error.digest).startsWith('NEXT_REDIRECT;'))
})

test('a page behind a feature opened with a lapsed session offers a retry, not the 404', async () => {
  for (const authReason of LAPSED) {
    const c = setup({ anonymous: true, authReason })
    await assert.rejects(c.surface.requireSurface('/gated'), error => error instanceof c.surface.SurfaceUnavailable, authReason)
  }
})

test('a page behind a feature is the site 404 when closed, says so when unreadable, and hands its session on when open', async () => {
  const open = setup({ features: authorized })
  assert.equal((await open.surface.requireSurface('/gated')).account.id, open.account)
  for (const options of [{}, { anonymous: true }]) {
    await assert.rejects(setup(options).surface.requireSurface('/gated'), error => error.digest === 'NEXT_HTTP_ERROR_FALLBACK;404')
  }
  const down = setup({ accessReject: 503 })
  await assert.rejects(down.surface.requireSurface('/gated'),
    error => error instanceof down.surface.SurfaceUnavailable && error.retryAfter === 17)
})

test('links behind a feature are listed only when open, with one read for all of them', async () => {
  const links = [{ href: '/gated', label: 'one' }, { href: '/own', label: 'own' }, { href: '/gated', label: 'two' }]
  const labels = list => Array.from(list, ({ label }) => label)
  const open = setup({ features: authorized })
  assert.deepEqual(labels(await open.surface.openLinks(links)), ['one', 'own', 'two'])
  assert.equal(open.calls.length, 2)
  assert.deepEqual(labels(await setup().surface.openLinks(links)), ['own'])
  // No list for a lapsed session: the caller keeps a list it gets, and this one would say "none".
  for (const authReason of LAPSED)
    assert.equal(await setup({ anonymous: true, authReason }).surface.openLinks(links), 'signed-out', authReason)
  assert.equal(await setup({ accessReject: 503 }).surface.openLinks(links), 'unavailable')
  // What needs no account is listed even for an account whose own answer opens nothing.
  const companies = { href: '/companies', label: 'companies' }
  for (const options of [{}, { org: 'org_known0001', wrongOrg: true }])
    assert.deepEqual(labels(await setup({ ...options, released: releases('companies.figures') }).surface.openLinks([...links, companies])), ['own', 'companies'])
  assert.deepEqual(labels(await setup().surface.openLinks([...links, companies])), ['own'])
  const ordinary = setup()
  assert.deepEqual(labels(await ordinary.surface.openLinks([links[1]])), ['own'])
  assert.equal(ordinary.calls.length, 0)
})

test('the navigation route names an entry only to a reader who can reach it', async () => {
  const read = async options => {
    const response = await setup(options).navigation.GET()
    assert.equal(response.headers.get('Cache-Control'), 'private, no-store')
    return [response.status, await response.text()]
  }
  assert.deepEqual(await read({ features: authorized }), [200, '{"links":[{"label":"Gated","href":"/gated"}]}'])
  assert.deepEqual(await read({}), [200, '{"links":[]}'])
  // A visitor gets it once the feature is released, and until then a list that names nothing.
  assert.deepEqual(await read({ anonymous: true, released: releases('research.ai') }), [200, '{"links":[{"label":"Gated","href":"/gated"}]}'])
  assert.deepEqual(await read({ anonymous: true, released: releases('atlas.pro') }), [200, '{"links":[]}'])
  assert.deepEqual(await read({ anonymous: true }), [200, '{"links":[]}'])
  // The browser keeps a 200: a failed read must not be one, or the links stay hidden for the rest of the visit.
  assert.deepEqual(await read({ anonymous: true, released: () => new Response(null, { status: 503 }) }), [503, '{"error":"unavailable"}'])
  for (const authReason of LAPSED) assert.deepEqual(await read({ anonymous: true, authReason }), [401, '{"error":"unauthenticated"}'])
  assert.deepEqual(await read({ accessReject: 503 }), [503, '{"error":"unavailable"}'])
})

test('the Model Lab route answers 404 outside its feature, before it reads the request', async () => {
  const context = { params: Promise.resolve({ parts: ['viewer'] }) }
  const unread = { method: 'POST', headers: new Headers(), nextUrl: new URL('https://example.invalid/api/model-lab/runs'),
    get body() { throw Error('The body was read') } }
  const closed = setup()
  const refused = await closed.lab.POST(unread, context)
  assert.equal(refused.status, 404)
  assert.equal(await refused.text(), '')
  assert.equal(refused.headers.get('Cache-Control'), 'private, no-store')
  assert.equal(closed.opened.length, 0)

  // A session that ended, lapsed or was refused asks the open page to sign in again.
  for (const options of [{ anonymous: true }, { anonymous: true, released: releases('research.ai') }, ...LAPSED.map(authReason => ({ anonymous: true, authReason })), { meReject: 401 }]) {
    const signedOut = await setup(options).lab.POST(unread, context)
    assert.equal(signedOut.status, 401, JSON.stringify(options))
    assert.deepEqual(await signedOut.json(), { error: 'unauthenticated' })
  }

  const down = setup({ accessReject: 503 })
  const unavailable = await down.lab.POST(unread, context)
  assert.equal(unavailable.status, 503)
  assert.equal(unavailable.headers.get('Retry-After'), '17')
  assert.equal((await unavailable.json()).error, 'unavailable')
  assert.equal(down.opened.length, 0)

  const open = setup({ features: authorized })
  const answer = await open.lab.GET({ method: 'GET', headers: new Headers(), nextUrl: unread.nextUrl }, context)
  assert.equal(answer.status, 200)
  // The Lab reads on the session the access answer came from: no second account read.
  assert.equal(open.opened[0].account.id, open.account)
  assert.equal(open.calls.length, 2)
})

test('where prepared tests are closed, their address answers as any other that does not exist, whatever is sent to it', async () => {
  const send = async (options, body, name = 'open') => {
    const context = { params: Promise.resolve({ parts: ['drafts', name] }) }
    const nextUrl = new URL(`https://example.invalid/api/model-lab/drafts/${name}`)
    const response = await setup({ ...options, features: { ...authorized, ...options.features } }).lab.POST(Object.assign(new Request(nextUrl, { method: 'POST', body }), { nextUrl }), context)
    return [response.status, (await response.json()).error]
  }
  const invalid = { status: 422, body: { error: 'invalid' }, retryAfter: null }
  const prepared = { features: { 'model_lab.prepared_tests': noPlan } }
  assert.deepEqual(await send({ labAnswer: invalid }, '{}'), [404, 'not-found'])
  assert.deepEqual(await send({ labAnswer: invalid, ...prepared }, '{}'), [422, 'invalid'])
  // A body that cannot be read is refused before the address counts.
  for (const body of ['{', 'x'.repeat(65_537)]) {
    for (const name of ['open', 'nope']) assert.deepEqual(await send({}, body, name), [422, 'invalid'], body.slice(0, 9))
    assert.deepEqual(await send(prepared, body), [422, 'invalid'], body.slice(0, 9))
  }
})

/** The access answer of an account the figures are open to before they are released. */
const figuresOpen = { features: { 'companies.figures': { allowed: true, reason: 'account_access' } } }

test('the figures of the companies are a 404 while closed, to a visitor as to an account', async () => {
  const read = async options => {
    const response = await setup(options).companies.GET()
    return [response.status, await response.text(), response.headers.get('Retry-After')]
  }
  for (const options of [{}, { anonymous: true }, { anonymous: true, released: releases('atlas.pro') }, { released: releases('research.ai') }]) {
    assert.deepEqual(await read(options), [404, '', null], JSON.stringify(options))
  }
  const signIn = [401, '{"error":"unauthenticated"}', null]
  for (const options of [...LAPSED.map(authReason => ({ anonymous: true, authReason })), { meReject: 401 }]) assert.deepEqual(await read(options), signIn)
  assert.deepEqual(await read({ accessReject: 503 }), [503, '{"error":"unavailable"}', '17'])
  assert.deepEqual(await read(figuresOpen), [200, '{"figures":[]}', null])
})

test('released, the companies are open to every reader, and nothing is asked about the reader', async () => {
  const released = releases('companies.figures', 'rankings.read')
  for (const options of [{}, figuresOpen, { anonymous: true }, { accessReject: 503 }, { meReject: 401 },
    ...LAPSED.map(authReason => ({ anonymous: true, authReason }))]) {
    const c = setup({ ...options, released })
    assert.deepEqual({ ...await c.surface.surfaceAccess('/companies') }, { state: 'open', session: null }, JSON.stringify(options))
    assert.equal((await c.companies.GET()).status, 200)
    assert.equal(await digest(c.surface.surfaceMetadata('/companies', { title: 'Companies' })), 'open')
    assert.ok(await c.companiesPage.default())
    assert.deepEqual(c.calls.map(call => new URL(call.url).pathname), ['/v1/features'], JSON.stringify(options))
  }
  // Every other feature still needs an account.
  assert.equal((await setup({ anonymous: true, released: releases('companies.figures', 'research.ai') }).surface.surfaceAccess('/gated')).state, 'sign-in')
})

test('when the released features cannot be read, a visitor is told so and not that the companies do not exist', async () => {
  const c = setup({ anonymous: true, released: () => new Response(null, { status: 500 }) })
  assert.deepEqual({ ...await c.surface.surfaceAccess('/companies') }, { state: 'unavailable', signedOut: false, retryAfter: null })
  assert.ok(await c.companiesPage.default())
  assert.equal((await c.companies.GET()).status, 503)
  assert.equal((await c.surface.surfaceAccess('/gated')).state, 'closed')
})

test('the page of the companies opens on its own failed state only when the access could not be read', async () => {
  const open = options => setup(options).companiesPage.default()
  assert.ok(await open(figuresOpen))
  assert.ok(await open({ accessReject: 503 }))
  await assert.rejects(open({}), error => error.digest === 'NEXT_HTTP_ERROR_FALLBACK;404')
  class SurfaceUnavailable extends Error {}
  const broken = { SurfaceUnavailable, surfaceMetadata: async () => ({}), requireSurface: async () => { throw new TypeError('a fault of ours') } }
  await assert.rejects(open({ surface: broken }), TypeError)
})

test('the answer that opens the companies opens their figures on the watchlist, and nothing of the scores is read or drawn', async () => {
  const words = async options => {
    const c = setup(options)
    return { ...c, page: renderToStaticMarkup(await c.watchlistPage()) }
  }
  const released = releases('companies.figures')
  for (const options of [figuresOpen, { released }, { released, accessReject: 503 }]) {
    const open = await words(options)
    assert.equal(open.page, 'figures', JSON.stringify(options))
    assert.deepEqual(open.scorecards, [])
    const [{ list, readAt }] = open.shown
    assert.deepEqual(JSON.parse(JSON.stringify(list)), [{ ticker: 'SYNTH', name: 'SYNTH Inc.' }])
    assert.ok(Number.isFinite(Date.parse(readAt)))
  }
  // Closed, or an answer that cannot be read: the list with its scores, as before.
  const unreadable = [{ accessReject: 503 }, { accessReject: 429 }]
  for (const options of [{}, { released: releases('rankings.read') }, { released: () => new Response(null, { status: 500 }) }, ...unreadable]) {
    const closed = await words(options)
    assert.match(closed.page, /^scores .*roses/, JSON.stringify(options))
    assert.doesNotMatch(closed.page, /figures/)
    assert.deepEqual(closed.scorecards, ['/v1/tickers/SYNTH/scorecard'])
  }
})

test('the answer about the figures is asked for beside the list, and one that takes too long was not read', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const c = setup({ released: () => new Promise(() => {}) })
  let page = null
  const done = c.watchlistPage().then(drawn => { page = drawn })
  for (let turn = 0; turn < 5; turn += 1) await new Promise(resolve => setImmediate(resolve))
  assert.ok(c.calls.some(call => new URL(call.url).pathname === '/v1/watchlist'))
  assert.equal(page, null)
  t.mock.timers.tick(1_499)
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(page, null)
  t.mock.timers.tick(1)
  await done
  assert.match(renderToStaticMarkup(page), /^scores .*roses/)
  // What stands there meanwhile waits for no answer, and is the same for both.
  const { default: shape } = load('app/(app)/dashboard/watchlist/loading.tsx', { 'react/jsx-runtime': JSXRuntime,
    '@/components/ui/Skeleton': { __esModule: true, default: () => 'part ' }, '@/components/dashboard/Personal.module.css': { default: {} } }, {})
  assert.match(renderToStaticMarkup(shape()), /aria-busy="true".*part/)
})

test('beside the answer about the figures only the list is read, and the scores do not wait for the names', async () => {
  const turns = async () => { for (let turn = 0; turn < 5; turn += 1) await new Promise(resolve => setImmediate(resolve)) }
  const lists = c => c.calls.filter(call => new URL(call.url).pathname === '/v1/watchlist').length
  let answer, bring
  const c = setup({ released: () => new Promise(resolve => { answer = resolve }), names: new Promise(resolve => { bring = resolve }) })
  const done = c.watchlistPage()
  await turns()
  assert.deepEqual([lists(c), c.named, c.scorecards], [1, [], []])
  answer(Response.json({ detail: 'Not Found' }, { status: 404 }))
  await turns()
  assert.deepEqual([lists(c), c.named, c.scorecards], [1, [['SYNTH']], ['/v1/tickers/SYNTH/scorecard']], 'together, while the names are still to come')
  bring()
  assert.match(renderToStaticMarkup(await done), /^scores .*roses/)
  assert.deepEqual([lists(c), c.named.length], [1, 1])

  const open = setup(figuresOpen)
  assert.equal(renderToStaticMarkup(await open.watchlistPage()), 'figures')
  assert.deepEqual([lists(open), open.named, open.scorecards], [1, [['SYNTH']], []])
})

test('a watchlist that cannot be read says so in both versions, and an empty one is not a failed one', async () => {
  const read = async options => renderToStaticMarkup(await setup(options).watchlistPage())
  for (const options of [{}, figuresOpen]) {
    assert.equal(await read({ ...options, reject: 503 }), 'watchlist.failed')
    assert.equal(await read({ ...options, anonymous: true }), 'watchlist.signed-out')
  }
  assert.equal(await read({ watchlist: { tickers: [] } }), 'watchlist.empty')
  assert.equal(await read({ ...figuresOpen, watchlist: { tickers: [] } }), 'figures')
  const repeated = setup({ ...figuresOpen, watchlist: { tickers: ['synth', 'SYNTH ', 'NEXT', ''] } })
  renderToStaticMarkup(await repeated.watchlistPage())
  assert.deepEqual(Array.from(repeated.shown[0].list, ({ ticker }) => ticker), ['SYNTH', 'NEXT'])
})

test('a question passes the same door: closed it does not exist, open it goes on with the session and without an account from the browser', async () => {
  const context = parts => ({ params: Promise.resolve({ parts }) })
  const at = path => new URL(`https://example.invalid/api/model-lab/question/${path}`)
  const closed = setup()
  const refused = await closed.lab.POST({ method: 'POST', headers: new Headers(), nextUrl: at('ask'), get body() { throw Error('The body was read') } }, context(['question', 'ask']))
  assert.equal(refused.status, 404)
  assert.equal(closed.asked.length, 0)

  const open = setup({ features: authorized })
  const answer = await open.lab.GET({ method: 'GET', headers: new Headers(), nextUrl: at('measures?q=coffee&account_id=other') }, context(['question', 'measures']))
  assert.equal(answer.status, 200)
  assert.equal(answer.headers.get('Cache-Control'), 'private, no-store')
  assert.equal(open.asked.length, 1)
  const [session, method, path, call] = open.asked[0]
  assert.ok(session)
  assert.deepEqual([method, path, { ...call.query }], ['GET', '/measures', { q: 'coffee' }])
  // Its own passage alone: today's routes have no PATCH.
  assert.equal((await open.lab.PATCH({ method: 'PATCH', headers: new Headers(), body: null, nextUrl: at('') }, context(['theses', 'x']))).status, 404)
})

test('the platform relay is not a way around the Model Lab route', async () => {
  const c = setup({ features: authorized })
  const request = { method: 'GET', headers: new Headers(), nextUrl: new URL('https://example.invalid/') }
  const relay = parts => c.relay.GET(request, { params: Promise.resolve({ parts }) })
  assert.equal((await relay(['model-lab', 'viewer'])).status, 404)
  assert.equal(c.calls.length, 0)
  assert.equal((await relay(['me'])).status, 200)
})

/* ---------- An account that waits to be deleted ---------- */

const CLOSING = 'NEXT_REDIRECT;replace;/account/closing;307;'
const inOrganization = { org: 'org_synthetic001', status: 'closing' }
/** The reader's own session, told by `/v1/me`, and one in an organization, told by every route's own 403. */
const closedSessions = [{ status: 'closing' }, inOrganization]

test('every page behind the session leads a closed account to where it can be kept, and no other', async () => {
  for (const options of closedSessions) {
    const c = setup({ ...options, features: authorized })
    assert.equal(await digest(c.surface.requireSurface('/gated')), CLOSING, JSON.stringify(options))
    assert.equal(await digest(c.surface.surfaceMetadata('/gated', { title: 'Gated' })), CLOSING)
    // The watchlist and the saved research read their own list, and leave in the same way.
    const refused = await c.watchlist.getUserWatchlistTickers().catch(error => error)
    assert.equal(await digest((async () => c.surface.leaveIfClosing(refused))()), CLOSING)
    // Not a fault of the platform: there is nothing to report.
    if (!options.org) assert.equal(c.logs.length, 0)
  }
  // Locked by the team: the backend refuses the session itself, so the page did not load. A failed read is not a closed account.
  const locked = setup({ status: 'suspended', features: authorized })
  await assert.rejects(locked.surface.requireSurface('/gated'), error => error instanceof locked.surface.SurfaceUnavailable)
  const c = setup({ reject: 503 })
  const failure = await c.watchlist.getUserWatchlistTickers().catch(error => error)
  assert.equal(await digest((async () => c.surface.leaveIfClosing(failure))()), 'open')
})

test('the menu of a closed account names nothing behind a feature, and the routes say why they refuse', async () => {
  for (const options of closedSessions) {
    const c = setup({ ...options, features: authorized })
    assert.equal(await (await c.navigation.GET()).text(), '{"links":[]}')
    const context = { params: Promise.resolve({ parts: ['viewer'] }) }
    for (const answer of [
      await c.lab.GET({ method: 'GET', headers: new Headers(), nextUrl: new URL('https://example.invalid/api/model-lab/viewer') }, context),
      await c.watch.POST(c.request({ ticker: 'SYNTH' })),
      await c.relay.GET({ method: 'GET', headers: new Headers(), nextUrl: new URL('https://example.invalid/') }, { params: Promise.resolve({ parts: ['ai', 'connections'] }) }),
    ]) {
      const body = await answer.json()
      assert.equal(answer.status, 403)
      // What the open page tests before it leaves.
      assert.equal(c.closing.saysAccountClosing(answer.status, body), true, JSON.stringify(body))
    }
    assert.equal(c.opened.length, 0)
  }
  // Any other refusal keeps its plain sentence, with nothing of the backend's text.
  const refused = await setup({ reject: 403 }).watch.POST(new Request('https://example.invalid/api/test', { method: 'POST',
    headers: { 'Content-Type': 'application/json' }, body: '{"ticker":"SYNTH"}' }))
  assert.deepEqual(Object.keys(await refused.json()), ['error'])
})

test('the market pages meet a closed account as a visitor', async () => {
  for (const options of closedSessions) {
    const c = setup({ ...options, features: authorized })
    const signedIn = { auth: async () => ({ userId: 'user_synthetic001' }) }
    const billing = load('lib/billing.ts', { 'server-only': {}, './account/plan-model': { isProAccess: () => true, planLapsed: () => false, planOf: () => ({ key: 'pro' }) },
      './platform-client': c.platform, './platform-server': c.session, '@clerk/nextjs/server': signedIn }, {})
    assert.deepEqual({ ...await billing.getViewerAccess() }, { userId: null, isSignedIn: false, plan: 'free', lapsed: false, isPro: false })
    const calendar = load('lib/calendar-focus.ts', { 'server-only': {}, '@/lib/auth': { getViewerUserId: async () => 'user_synthetic001' }, '@/lib/atlas': {},
      '@/lib/platform-client': c.platform, '@/lib/watchlist': c.watchlist }, {})
    assert.equal((await calendar.resolveCalendarFocus({ list: 'watchlist' }, true)).status, 'signed-out')
    // The star invites; it neither shows a company as unsaved nor says that a read failed.
    const chrome = load('lib/stock-ticker-chrome.ts', { ...CHROME, '@/lib/watchlist': c.watchlist, '@/lib/platform-client': c.platform }, {})
    assert.deepEqual({ ...(await chrome.getStockTickerChromeData('SYNTH')).watchlist }, { signedIn: false, initialInWatchlist: false, unavailable: false })
  }
  // Only a closed account: another refusal is still a failed read.
  const c = setup({ accessReject: 503 })
  const billing = load('lib/billing.ts', { 'server-only': {}, './account/plan-model': {}, './platform-client': c.platform, './platform-server': c.session,
    '@clerk/nextjs/server': { auth: async () => ({ userId: 'user_synthetic001' }) } }, {})
  await assert.rejects(billing.getViewerAccess(), error => error.status === 503)
})

test('the picks of a closed account are a visitor’s, never "your plan does not have it"', async () => {
  const picks = c => load('lib/picks-access.ts', { 'server-only': {}, react: React, 'next/navigation': { unstable_rethrow }, './billing': {}, './picks': {},
    './platform-server': c.session, './platform-client': c.platform, './picks-access-rules': {}, './picks-resolution': {} }, {})
  for (const options of closedSessions) {
    const [longTerm] = await picks(setup(options)).resolveVisiblePicks(['longTerm'])
    assert.deepEqual([longTerm.status, longTerm.tier], ['locked', 'anonymous'], JSON.stringify(options))
  }
})

test('a visit to the page of a closed account is never logged', async () => {
  const c = setup({ measured: true })
  assert.equal((await c.analytics.POST(c.request({ event_name: 'page_view', pathname: '/account/closing' }))).status, 204)
  assert.deepEqual(c.logs, [])
})

test('the relay passes on only what the page acts on, and flattens the rest', async () => {
  const id = randomUUID()
  const hint = { clerk_error: { type: 'forbidden', reason: 'reverification-error', metadata: { reverification: 'strict' } } }
  const FLAT = { error: 'Platform request refused or unavailable' }
  const relay = async (status, body, parts = ['removals'], headers = {}) => {
    const closing = load('lib/account/closing.ts', {})
    const platform = load('lib/platform-client.ts', { './retry-policy': load('lib/retry-policy.ts', {}), './account/closing': closing, './assistant/tool-names': load('lib/assistant/tool-names.ts', {}) }, {},
      async () => Response.json(body, { status, headers }))
    const route = load('app/api/platform/[...parts]/route.ts', { '@/lib/file-answer': load('lib/file-answer.ts', { './platform-client': platform }), 'next/server': { NextResponse: class extends Response { static json(value, init) { return Response.json(value, init) } } },
      '@/lib/own-page': ownPage, '@/lib/platform-client': platform, '@/lib/account/closing': closing, '@/lib/model-lab/mode': labMode, '@/lib/assistant/tools-client': toolsClient(platform), '@/lib/backend-origin': { backendOriginHeaders: async () => ({}) },
      '@clerk/nextjs/server': { auth: async () => ({ userId: 'user_synthetic001', getToken: async () => 'synthetic' }) } },
    { BACKEND_BASE_URL: 'https://backend.example.invalid' })
    const request = { method: 'POST', headers: new Headers(), nextUrl: new URL('https://example.invalid/'), body: null }
    const answer = await route.POST(request, { params: Promise.resolve({ parts }) })
    assert.equal(answer.headers.get('Cache-Control'), 'private, no-store')
    return [answer.status, await answer.json(), answer.headers.get('Retry-After')]
  }
  // At the top level and with nothing taken out: Clerk's window reads this body, not ours.
  assert.deepEqual(await relay(403, hint), [403, hint, null])
  for (const reason of ['team_member', 'organization', 'billing_record', 'run_active', 'thesis_run_active', 'run_model_proposed', 'thesis_model_proposed']) assert.deepEqual(await relay(409, { detail: { reason, note: 'private' } }), [409, { detail: { reason } }, null])
  for (const reason of ['erasing', 'parent_deleted']) assert.deepEqual(await relay(409, { detail: { reason } }, ['removals', id, 'undo']), [409, { detail: { reason } }, null])
  assert.deepEqual(await relay(403, { detail: { reason: 'read_only_role', role: 'private' } }), [403, { detail: { reason: 'read_only_role' } }, null])
  for (const detail of ['Account access is unavailable', 'User is unavailable']) assert.deepEqual(await relay(403, { detail }), [403, { detail }, null])
  assert.deepEqual(await relay(201, { id, state: 'waiting' }), [201, { id, state: 'waiting' }, null])
  for (const parts of [['removals'], ['watchlist'], ['removals', id, 'undo'], ['ai', 'tools', 'company_brief'], ['ai', 'connections', id, 'block']])
    assert.deepEqual(await relay(403, { detail: 'account_closing' }, parts), [403, { detail: 'account_closing' }, null])

  // An AI tool's refusal keeps its closed code, wait and reference.
  const refusal = { code: 'busy', retryAfter: 5, reference: 'ai_7Q2abc' }
  assert.deepEqual(await relay(429, { detail: { ...refusal, message: 'private' } }, ['ai', 'tools', 'company_brief']), [429, { detail: refusal }, null])

  assert.deepEqual(await relay(429, { detail: 'Too Many Requests' }, ['removals'], { 'Retry-After': '86400' }), [429, FLAT, '86400'])
  for (const [status, body, parts] of [
    [409, { detail: { reason: 'something_new' } }], [403, { detail: { reason: 'something_new' } }], [409, { detail: { reason: 'read_only_role' } }], [403, { detail: { reason: 'run_active' } }], [409, { detail: 'private upstream text' }], [403, { detail: 'private upstream text' }],
    [403, { clerk_error: { type: 'forbidden', reason: 'another' } }], [503, { detail: 'private upstream text' }], [404, { detail: 'No such request' }],
    // Every other route answers as it did.
    [403, hint, ['watchlist']], [409, { detail: { reason: 'erasing' } }, ['watchlist']], [403, { detail: 'User is unavailable' }, ['watchlist']],
    [429, { detail: refusal }, ['watchlist']], [503, { detail: 'private upstream text' }, ['ai', 'connections', id, 'allow']],
  ]) assert.deepEqual(await relay(status, body, parts), [status, FLAT, null], JSON.stringify([status, body, parts]))
})

test('a file is passed on as it comes, with what the backend says of it, and a refusal is a sentence', async () => {
  const id = randomUUID(), parts = ['artifacts', id, 'content']
  const relay = async (answer, userId = 'user_synthetic001') => {
    const closing = load('lib/account/closing.ts', {}), timers = []
    const platform = load('lib/platform-client.ts', { './retry-policy': load('lib/retry-policy.ts', {}), './account/closing': closing, './assistant/tool-names': load('lib/assistant/tool-names.ts', {}) }, {}, async (url, { signal }) => { timers.push(signal, String(url)); return answer() })
    const route = load('app/api/platform/[...parts]/route.ts', { '@/lib/file-answer': load('lib/file-answer.ts', { './platform-client': platform }), 'next/server': { NextResponse: class extends Response { static json(value, init) { return Response.json(value, init) } } },
      '@/lib/own-page': ownPage, '@/lib/platform-client': platform, '@/lib/account/closing': closing, '@/lib/model-lab/mode': labMode, '@/lib/assistant/tools-client': toolsClient(platform), '@/lib/backend-origin': { backendOriginHeaders: async () => ({}) },
      '@clerk/nextjs/server': { auth: async () => ({ userId, getToken: async () => 'synthetic' }) } }, { BACKEND_BASE_URL: 'https://backend.example.invalid' })
    return { response: await route.GET({ method: 'GET', headers: new Headers(), nextUrl: new URL(`https://example.invalid/?account_id=${id}`), body: null }, { params: Promise.resolve({ parts }) }), timers }
  }
  let read = 0, cut = false
  const body = () => new ReadableStream({ pull(controller) { read += 1; if (read === 3 && cut) controller.error(new Error('cut')); else if (read === 3) controller.close(); else controller.enqueue(new Uint8Array([read])) } }, { highWaterMark: 0 })
  const headers = { 'Content-Type': 'application/zip', 'Content-Length': '2', 'Content-Disposition': 'attachment; filename="run.zip"', 'X-Content-SHA256': 'ab', 'X-Private': 'no' }
  const { response, timers } = await relay(() => new Response(body(), { headers }))
  assert.equal(read, 0, 'nothing of it is read before the browser asks')
  assert.deepEqual([...Object.keys(headers)].map((name) => response.headers.get(name)), ['application/zip', '2', 'attachment; filename="run.zip"', 'ab', null])
  assert.equal(timers[1], `https://backend.example.invalid/v1/artifacts/${id}/content?account_id=${id}`)
  assert.deepEqual([...new Uint8Array(await response.arrayBuffer())], [1, 2])
  // A file that is cut on its way is an error here too, never a short file.
  read = 0; cut = true
  const half = await relay(() => new Response(body(), { headers }))
  await assert.rejects(half.response.arrayBuffer())
  for (const [status, wait, words] of [[410, null, 'This file is no longer kept.'], [409, null, 'This file is not there yet. It comes when the run ends with a result.'], [429, '5', 'You asked for too many files at once. Try again in 5 seconds.'], [503, '1', 'This file cannot be sent now. Try again in 1 second.'], [500, null, 'This file cannot be sent now. Try again in a minute.'], [404, null, 'This file does not exist.']]) {
    const { response: refused } = await relay(() => Response.json({ detail: 'private' }, { status, headers: wait ? { 'Retry-After': wait } : {} }))
    assert.deepEqual([refused.status, await refused.text(), refused.headers.get('Retry-After'), refused.headers.get('Content-Type')], [status, words, wait, 'text/plain; charset=utf-8'])
  }
  // Nobody is signed in: the tab that the link opened says so in words too, and the backend hears nothing.
  const nobody = await relay(() => assert.fail('asked'), null)
  assert.deepEqual([nobody.response.status, await nobody.response.text(), nobody.response.headers.get('X-Content-Type-Options')], [401, 'Sign in again to get this file.', 'nosniff'])
})

test('a file of a question is asked for the account of the session, and a link gets a file or a sentence', async () => {
  const id = randomUUID(), open = { features: authorized }
  const ask = async (options, name = 'cases.ndjson') => {
    const c = setup({ ...open, ...options }), parts = ['question', 'tests', id, 'files', name]
    const response = await c.lab.GET({ method: 'GET', headers: new Headers(), nextUrl: new URL(`https://example.invalid/api/model-lab/${parts.join('/')}?account_id=other`) }, { params: Promise.resolve({ parts }) })
    return { response, sent: c.calls.filter(({ url }) => String(url).includes('/files/')).map(({ url }) => String(url)), account: c.account }
  }
  const came = await ask({ file: () => new Response('{"a":1}\n', { headers: { 'Content-Type': 'application/x-ndjson', 'Content-Disposition': 'attachment; filename="cases.ndjson"', 'X-Private': 'no' } }) })
  // The account that the browser names is never sent on.
  assert.deepEqual(came.sent.map((url) => new URL(url).search), [`?account_id=${came.account}`])
  assert.deepEqual([came.response.status, await came.response.text(), ...['Content-Type', 'Content-Disposition', 'X-Content-Type-Options', 'X-Private'].map((name) => came.response.headers.get(name))],
    [200, '{"a":1}\n', 'application/x-ndjson', 'attachment; filename="cases.ndjson"', 'nosniff', null])
  const said = async (options, ...more) => { const { response, sent } = await ask(options, ...more); return [response.status, await response.text(), sent.length] }
  const refuses = (status, detail) => ({ file: () => Response.json({ detail }, { status }) })
  assert.deepEqual(await said(refuses(409, { reason: 'files_expired' })), [409, 'This file is no longer kept.', 1])
  assert.deepEqual(await said(refuses(409, { reason: 'source_withdrawn' })), [409, 'This file is not available: the source of its figures took back the right to share them.', 1])
  // A name that is no file, a reader without the feature and nobody at all: the backend hears nothing.
  for (const name of ['secrets.json', 'question.json?account_id=other&x=', 'question.json#x', 'question.json%3Fx'])
    assert.deepEqual(await said({}, name), [404, 'This file does not exist.', 0], name)
  assert.deepEqual(await said({ status: 'closing' }), [403, 'Your account is closed. Open the site to see until when you can keep it.', 0])
  const later = await ask({ accessReject: 503 })
  assert.deepEqual([later.response.status, later.response.headers.get('Retry-After'), later.sent.length], [503, '17', 0])
  assert.deepEqual(await said({ features: {} }), [404, 'This file does not exist.', 0])
  assert.deepEqual(await said({ anonymous: true }), [401, 'Sign in again to get this file.', 0])
})

test('on made-up data the Lab’s world answers for what it holds, and only the backend for the rest', async () => {
  const id = randomUUID()
  const relay = async (mode, userId, made, parts = ['removals'], body = { kind: 'run', id }, site = 'same-origin') => {
    const asked = [], sent = []
    const closing = load('lib/account/closing.ts', {})
    const platform = load('lib/platform-client.ts', { './retry-policy': load('lib/retry-policy.ts', {}), './account/closing': closing, './assistant/tool-names': load('lib/assistant/tool-names.ts', {}) }, {},
      async url => { sent.push(new URL(url).pathname); return Response.json({ from: 'backend' }) })
    const route = load('app/api/platform/[...parts]/route.ts', { '@/lib/file-answer': load('lib/file-answer.ts', { './platform-client': platform }), 'next/server': { NextResponse: class extends Response { static json(value, init) { return Response.json(value, init) } } },
      '@/lib/own-page': ownPage, '@/lib/platform-client': platform, '@/lib/account/closing': closing, '@/lib/assistant/tools-client': toolsClient(platform), '@/lib/backend-origin': { backendOriginHeaders: async () => ({}) },
      '@/lib/model-lab/mode': { modelLabMode: () => mode },
      '@/lib/model-lab/server': { answerFixtureRemoval: async (path, read) => { asked.push([Array.from(path), { ...read }]); return made() } },
      '@clerk/nextjs/server': { auth: async () => ({ userId, getToken: async () => (userId ? 'synthetic' : null) }) } },
    { BACKEND_BASE_URL: 'https://backend.example.invalid' }, undefined, { Buffer, Uint8Array })
    const request = new Request('https://example.invalid/', { method: 'POST', headers: { 'sec-fetch-site': site }, body: JSON.stringify(body) })
    const answer = await route.POST({ method: 'POST', headers: request.headers, nextUrl: new URL('https://example.invalid/'), body: request.body }, { params: Promise.resolve({ parts }) })
    return { status: answer.status, body: await answer.json(), asked, sent }
  }
  const deleted = () => Response.json({ id, state: 'waiting' }, { status: 201 })
  const none = () => null
  // No session is needed, and the backend hears nothing.
  assert.deepEqual(await relay('fixtures', null, deleted), { status: 201, body: { id, state: 'waiting' }, asked: [[[], { kind: 'run', id }]], sent: [] })
  // Its refusals go through the same closed list.
  assert.deepEqual((await relay('fixtures', null, () => Response.json({ detail: { reason: 'run_active', note: 'private' } }, { status: 409 }))).body, { detail: { reason: 'run_active' } })
  assert.deepEqual((await relay('fixtures', null, () => Response.json({ detail: { reason: 'new' } }, { status: 409 }))).body, { error: 'Platform request refused or unavailable' })
  // What that world does not hold is the backend's, for a session alone.
  assert.deepEqual((await relay('fixtures', 'user_synthetic001', none, ['removals'], { kind: 'account' })).sent, ['/v1/removals'])
  const nobody = await relay('fixtures', null, none, ['removals'], { kind: 'account' })
  assert.deepEqual([nobody.status, nobody.sent], [401, []])
  // Every other route, another origin, and the Lab on the backend never reach that world.
  for (const args of [['fixtures', null, deleted, ['watchlist']], ['fixtures', null, deleted, ['removals'], undefined, 'cross-site'], ['backend', null, deleted], ['backend', 'user_synthetic001', deleted]]) assert.deepEqual((await relay(...args)).asked, [], JSON.stringify(args))
  assert.equal((await relay('backend', null, deleted)).status, 401)
})

test('the relay changes nothing for a page of another origin', async () => {
  const c = setup()
  const send = (method, site) => c.relay[method]({ method, headers: new Headers(site ? { 'sec-fetch-site': site } : {}), nextUrl: new URL('https://example.invalid/'), body: null },
    { params: Promise.resolve({ parts: ['me'] }) })
  // A page on another host of our own domain sends the reader's cookies with it.
  for (const site of ['same-site', 'cross-site', 'none']) assert.equal((await send('POST', site)).status, 403, site)
  assert.equal(c.calls.length, 0)
  assert.equal((await send('GET', 'none')).status, 200)
  for (const site of ['same-origin', undefined]) {
    c.calls.length = 0
    await send('POST', site)
    assert.notEqual((await send('POST', site)).status, 403, site)
  }
})

test('the watchlist and the Lab change nothing for a page of another origin', async () => {
  const context = { params: Promise.resolve({ parts: ['viewer'] }) }, url = 'https://example.invalid/'
  const asked = (method, site) => Object.assign(new Request(url, { method, headers: site ? { 'sec-fetch-site': site } : {}, body: JSON.stringify({ ticker: 'SYNTH' }) }), { nextUrl: new URL(url) })
  const open = { features: authorized }
  for (const site of ['same-site', 'cross-site', 'none']) {
    const c = setup(open)
    for (const method of ['POST', 'DELETE']) assert.equal((await c.watch[method](asked(method, site))).status, 403, site)
    assert.equal(c.calls.length, 0)
    assert.deepEqual([(await c.lab.POST(asked('POST', site), context)).status, c.opened], [403, []], site)
  }
  for (const site of ['same-origin', undefined]) {
    const c = setup(open)
    for (const method of ['POST', 'DELETE']) assert.equal((await c.watch[method](asked(method, site))).status, 200, site)
    assert.equal((await c.lab.POST(asked('POST', site), context)).status, 200, site)
  }
})

test('every route that changes something asks whether one of our own pages sent the request', () => {
  // Stripe signs what it sends. Usage events change nothing of an account.
  const others = ['app/api/webhooks/stripe/route.ts', 'app/api/analytics/event/route.ts']
  const files = readdirSync('app', { recursive: true }).map(name => `app/${name}`).filter(name => /\/route\.tsx?$/.test(name))
  const changing = files.filter(name => /\b(POST|PUT|PATCH|DELETE)\b/.test(ts.transpileModule(readFileSync(name, 'utf8'), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022, removeComments: true } }).outputText.match(/export [^;=(]*/g)?.join(' ') ?? ''))
  for (const name of others) assert.ok(changing.includes(name), name)
  assert.ok(changing.length > others.length)
  assert.deepEqual(changing.filter(name => !others.includes(name) && !/if \(fromElsewhere\(request\)\)/.test(readFileSync(name, 'utf8'))), [])
})

const standing = state => ({ removals: [{ id: '00000000-0000-4000-8000-000000000002', kind: 'account', asked_at: '2026-12-24T08:00:00Z', erase_after: '2027-01-23T08:00:00Z', state }] })
const plain = async promise => ({ ...await promise })

test('the page offers the button only when the backend deletes accounts', async () => {
  const deletion = (removals, options = {}) => plain(setup({ removals, ...options }).removals.readDeletion())
  const HERE = { status: 'ready', value: 'here' }, SUPPORT = { status: 'ready', value: 'support' }, FAILED = { status: 'failed' }
  assert.deepEqual(await deletion(() => Response.json({ removals: [] })), HERE)
  // Before the database has the table, and before the backend has the route: the email, as today.
  assert.deepEqual(await deletion(() => Response.json({ detail: 'Deleting an account is not available yet' }, { status: 503 })), SUPPORT)
  assert.deepEqual(await deletion(() => Response.json({ detail: 'Not Found' }, { status: 404 })), SUPPORT)
  assert.deepEqual(await deletion(() => Response.json({ detail: 'Account access is unavailable' }, { status: 403 })), SUPPORT)
  assert.deepEqual(await deletion(undefined, { env: { NEXT_PUBLIC_PLATFORM_API_ENABLED: 'false' } }), SUPPORT)
  // Anything else did not load, and says so: never a state nobody read.
  for (const read of [() => new Response(null, { status: 500 }), () => new Response(null, { status: 429 }), () => Response.json({}), () => new Response('<html>'), () => { throw new TypeError('fetch failed') }])
    assert.deepEqual(await deletion(read), FAILED)
  for (const options of [{ meReject: 500 }, { status: 'closing', org: 'org_synthetic001' }, { org: 'org_synthetic001', wrongOrg: true }])
    assert.deepEqual(await deletion(() => Response.json({ removals: [] }), options), FAILED, JSON.stringify(options))
})

test('the closed account’s page shows what the account’s own status says, with the backend’s date', async t => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.UTC(2026, 11, 26) }) // between the day it was asked and the day it is erased
  const closing = (options, removals) => setup({ removals, ...options }).removals.readClosing()
  const waiting = () => Response.json(standing('waiting'))
  assert.deepEqual(await plain(closing({ status: 'closing' }, waiting)), { state: 'waiting', id: '00000000-0000-4000-8000-000000000002', eraseAfter: '2027-01-23T08:00:00Z' })
  assert.deepEqual(await plain(closing({ status: 'closing' }, () => Response.json(standing('erasing')))), { state: 'erasing' })
  // Past its date and not deleted yet: it can still be kept, and the sentence with the date would be false.
  const passed = { removals: [{ ...standing('waiting').removals[0], erase_after: '2026-01-23T08:00:00Z' }] }
  assert.deepEqual(await plain(closing({ status: 'closing' }, () => Response.json(passed))), { state: 'waiting', id: passed.removals[0].id, eraseAfter: null })
  assert.deepEqual(await plain(closing({ status: 'suspended' })), { state: 'locked' })
  // In an organization the backend says nothing about the reader's own account: the page changes session first.
  assert.deepEqual(await plain(closing(inOrganization, waiting)), { state: 'elsewhere' })
  // An open account has no such page, whatever still stands in its list, and an open organization neither.
  for (const options of [{}, { org: 'org_synthetic001' }])
    assert.equal(await digest(closing(options, waiting)), 'NEXT_REDIRECT;replace;/account;307;', JSON.stringify(options))
  // Closed, and the date cannot be read: no date is made up.
  for (const read of [() => new Response(null, { status: 503 }), () => Response.json({ removals: [] }), () => Response.json({})])
    assert.deepEqual(await plain(closing({ status: 'closing' }, read)), { state: 'failed' })
  assert.deepEqual(await plain(closing({ meReject: 500 })), { state: 'failed' })
})

/* The wiring: which page, press and answer leads a closed account to its own page. */

/** React's hooks for one drawing: a component is called, and its presses are made on what it returned. */
const once = { ...React, useState: value => [typeof value === 'function' ? value() : value, () => {}], useRef: current => ({ current }),
  useId: () => 'id', useMemo: make => make(), useCallback: act => act, useEffect: run => { run() } }
/** Every import of a file as nothing at all, except the ones that matter here. */
const inert = (file, real) => ({ ...Object.fromEntries([...readFileSync(file, 'utf8').matchAll(/ from '([^']+)'/g)]
  .map(([, name]) => [name, new Proxy({ __esModule: true }, { get: (target, key) => (key in target ? target[key] : () => null) })])),
react: once, 'react/jsx-runtime': JSXRuntime, ...real })
function find(node, matches) {
  if (Array.isArray(node)) return node.map(each => find(each, matches)).find(Boolean)
  if (!node?.props) return undefined
  return matches(node) ? node : find(node.props.children, matches)
}
const settled = () => new Promise(done => setTimeout(done, 5))
/** A browser window that writes down where it is sent. */
function browser(pathname = '/', marks = {}) {
  const went = []
  const window = { location: { pathname, assign: to => went.push(to) }, navigator: { onLine: true }, setTimeout: () => 0, clearTimeout: () => {},
    sessionStorage: { getItem: key => marks[key] ?? null, setItem: (key, value) => { marks[key] = value }, removeItem: key => { delete marks[key] } } }
  return { went, marks, window }
}
const SHUT = () => Response.json({ detail: 'account_closing' }, { status: 403 })

test('the account page, the watchlist and the saved research all lead a closed account to its own page', async () => {
  for (const options of closedSessions) {
    const c = setup(options)
    const seen = { '@/lib/surface-access': c.surface, '@/lib/platform-client': c.platform, '@/lib/platform-server': c.session,
      '@/lib/auth': { getViewerUserId: async () => 'user_synthetic001' }, 'next/navigation': { notFound }, '@/lib/ai-research': c.research,
      '@/lib/account-plan': { loadAccountPlan: async () => ({ ok: false }) }, '@/lib/ai-connections': { loadAccountAi: () => ({}) }, '@/lib/watchlist': { getUserWatchlistTickers: async () => [] } }
    const page = file => load(file, inert(file, seen), {}).default
    const label = JSON.stringify(options)
    // With its scores and with its figures.
    assert.equal(await digest(c.watchlistPage()), CLOSING, label)
    assert.equal(await digest(setup({ ...options, released: releases('companies.figures') }).watchlistPage()), CLOSING, label)
    assert.equal(await digest(page('app/(app)/dashboard/research/(saved)/page.tsx')()), CLOSING, label)
    assert.equal(await digest(page('app/(app)/dashboard/research/[id]/page.tsx')({ params: Promise.resolve({ id: c.runId }) })), CLOSING, label)
    const leaves = find(page('app/(app)/account/(house)/layout.tsx')({ children: null }), ({ type }) => type.name === 'LeaveIfClosing')
    assert.equal(await digest(leaves.type()), CLOSING, label)
  }
})

test('the first page after a sign-in asks once whether the account is closed, and no other page asks', async () => {
  const MARK = 'vesconte:after-sign-in'
  const me = status => () => Response.json({ accounts: [{ type: 'personal', status }] })
  for (const [pathname, marked, isSignedIn, answer, asks, goes] of [
    ['/markets', true, true, me('closing'), 1, true], ['/markets', true, true, SHUT, 1, true], ['/markets', true, true, me('active'), 1, false],
    ['/markets', true, true, () => new Response(null, { status: 503 }), 1, false],
    ['/markets', false, true, me('closing'), 0, false], ['/markets', true, false, me('closing'), 0, false], ['/account/closing', true, true, me('closing'), 0, false],
  ]) {
    const { window, went, marks } = browser(pathname, marked ? { [MARK]: '1' } : {})
    const asked = []
    const fetch = async path => { asked.push(path); return answer() }
    const file = 'components/auth/AfterSignIn.tsx'
    load(file, inert(file, { '@clerk/nextjs': { useAuth: () => ({ isSignedIn }) }, '@/lib/account/closing': load('lib/account/closing.ts', {}, {}, fetch, { window }) }), {}, fetch, { window }).AfterSignIn()
    await settled()
    const label = JSON.stringify([pathname, marked, isSignedIn, asks, goes])
    assert.deepEqual(asked, Array(asks).fill('/api/platform/me'), label)
    assert.deepEqual(went, goes ? ['/account/closing'] : [], label)
    // Gone before the question, so it never goes round.
    if (isSignedIn) assert.equal(marks[MARK], undefined, label)
  }
})

test('a press on a page opened before the account closed leaves for its own page: the star, the watchlist and the Model Lab', async () => {
  const { window, went } = browser()
  const closing = load('lib/account/closing.ts', {}, {}, null, { window })
  const file = 'components/WatchlistButton.tsx'
  const star = load(file, inert(file, { '@/lib/account/closing': closing, '@/lib/state-copy': { stateCopy: () => ({}) } }), {}, async () => SHUT()).default
  find(star({ ticker: 'SYNTH', initialInWatchlist: false, signedIn: true }), ({ type }) => type === 'button').props.onClick()
  await settled()
  assert.deepEqual(went, ['/account/closing'])

  const lab = load('lib/model-lab/client.ts', { '../account/closing': closing, './contract': load('lib/model-lab/contract.ts', {}) }, {}, async () => SHUT())
  void lab.labFetch('viewer')
  await settled()
  assert.deepEqual(went, ['/account/closing', '/account/closing'])

  const list = answer => load('components/watched/watch-api.ts', { '@/lib/account/closing': closing, '@/lib/retry-policy': {} }, {}, async () => answer).changeWatchlist('remove', 'SYNTH')
  void list(SHUT())
  await settled()
  assert.equal(went.length, 3)
  assert.equal(await list(new Response(null, { status: 503 })), null)
  assert.equal(await list(Response.json({ ok: true, madeAt: '2026-12-18T09:00:00.000Z' })), Date.UTC(2026, 11, 18, 9))
  const before = Date.now()
  assert.ok((await list(Response.json({ ok: true }))) >= before)
  assert.equal(went.length, 3)
})

test('the browser’s own calls leave for the closed account’s page: the assistant, and the AI room', async () => {
  const { window, went } = browser()
  const closing = load('lib/account/closing.ts', {}, {}, null, { window })
  const platform = load('lib/platform-client.ts', { './retry-policy': load('lib/retry-policy.ts', {}), './account/closing': closing, './assistant/tool-names': load('lib/assistant/tool-names.ts', {}) }, {})
  const { createToolsClient } = toolsClient(platform)
  const client = baseUrl => createToolsClient(platform.createPlatformClient({ baseUrl, getToken: async () => 'synthetic', fetcher: async () => SHUT() }))
  const id = randomUUID()
  for (const act of [each => each.list(), each => each.run('company_brief', { ticker: 'SYNTH' }), each => each.connectionsRead(), each => each.block(id), each => each.allow(id)]) {
    went.length = 0
    let answered = false
    act(client('same-origin')).finally(() => { answered = true }).catch(() => {})
    await settled()
    // The page goes, so there is nothing to say about the press.
    assert.deepEqual([went, answered], [['/account/closing'], false], String(act))
    // On the server it is a refusal, which the page that asked reads.
    await assert.rejects(act(client('https://backend.example.invalid')), error => error.status === 403, String(act))
    assert.equal(went.length, 1)
  }
})

test('nothing of the AI room is read for a closed account, and the assistant has what everyone has', async () => {
  for (const options of closedSessions) {
    const c = setup({ ...options, features: authorized })
    const { open, apps } = load('lib/ai-connections.ts', { 'server-only': {}, './auth': { getViewerUserId: async () => 'user_synthetic001' }, './assistant/tools-client': toolsClient(c.platform),
      './account/ai-apps': {}, './assistant/addresses': { chatFrameOrigin: () => null }, './platform-server': c.session, './surface-access': c.surface }, {}).loadAccountAi()
    assert.deepEqual(JSON.parse(JSON.stringify(await open)), { status: 'ready', value: { reader: 'user_synthetic001', apps: false, chat: null, preparedTests: false } })
    assert.equal(await apps, null)
    const { open: parts, read } = await c.surface.readOpenFeatures(['research.ai'])
    assert.deepEqual([parts.size, read], [0, true])
  }
})

test('the key of the reader’s AI leaves the browser with the account: deleted here, in another browser, and on signing out', async () => {
  const file = 'components/account/AccountContainer.tsx'
  const draw = async (name, props, clerk = {}, closes = true) => {
    const done = []
    const { window } = browser('/account')
    window.location.replace = to => done.push(to)
    window.addEventListener = window.removeEventListener = () => {}
    let service
    const user = { id: 'user_synthetic001' }
    const container = load(file, inert(file, { react: { ...once, useSyncExternalStore: (_subscribe, read) => read(), useTransition: () => [false, act => { void act() }] },
      'next/navigation': { useRouter: () => ({ refresh() {} }), usePathname: () => '/account' },
      '@clerk/nextjs': { useUser: () => ({ isLoaded: true, user }), useReverification: () => () => {}, useClerk: () => ({ status: 'ready', user, on() {}, off() {}, signOut: async () => { done.push('signed out') }, ...clerk }) },
      '@/lib/account/clerk-actions': { clerkAccount: made => { service = made; return { actions: {}, readDevices: async () => {} } }, signOut: ({ signOut }) => signOut() },
      '@/lib/account/clerk-model': { accountPerson: () => ({}), accountSignIn: () => null }, '@/lib/account/closing': { ACCOUNT_CLOSING_PATH: '/account/closing', accountCloses: async () => closes },
      '@/lib/account/ai-apps': { aiAppsOf: () => ({ subscribe() {}, read() {}, served() {}, look() {}, shown: () => () => {}, actions: {} }) },
      '@/lib/assistant/connection': { connectionHere: () => ({ status: 'none' }), disconnect: () => done.push('disconnected') } }), {}, null, { window, document: { addEventListener() {}, removeEventListener() {} } })
    const drawn = container[name] ?? container.default
    const tree = drawn(props)
    const signedIn = find(tree, ({ type }) => type.name === 'SignedIn')
    if (signedIn) signedIn.type(signedIn.props)
    await settled()
    return { done, tree, service: () => service }
  }
  const never = new Promise(() => {})
  const page = await draw('default', { plan: never, watchlist: never, deletion: never, aiOpen: never, aiApps: never })
  assert.deepEqual(page.done, [])
  page.service().deletion.leave()
  assert.deepEqual(page.done, ['disconnected', '/account/closing'])
  page.done.length = 0
  await page.service().signOut()
  assert.deepEqual(page.done, ['disconnected', 'signed out'])
  page.done.length = 0
  page.service().forgetKey()
  assert.deepEqual(page.done, ['disconnected'])

  // Back may draw the page of an account that was kept since: the account says whether it closes.
  for (const [state, gone, closes] of [['waiting', ['disconnected'], true], ['waiting', [], false], ['waiting', [], null], ['erasing', ['disconnected'], null], ['failed', []], ['locked', []], ['elsewhere', []]]) {
    const { done, tree } = await draw('ClosingContainer', { answer: { state, id: 'r', eraseAfter: null } }, { setActive: async () => {} }, closes)
    assert.deepEqual(done, gone, `${state} ${closes}`)
    done.length = 0
    await find(tree, ({ props }) => props.actions).props.actions.signOut()
    assert.deepEqual(done, ['disconnected', 'signed out'], state)
  }
})

test('the closed account’s page is read again each time it is drawn, and leaves an organization first', async () => {
  const draw = async answer => {
    const calls = []
    const router = { refresh: () => { calls.push('refresh') }, replace: to => calls.push(to) }
    const file = 'components/account/AccountContainer.tsx'
    load(file, inert(file, { 'next/navigation': { useRouter: () => router },
      '@/lib/account/closing': { accountCloses: async () => null }, '@clerk/nextjs': { useUser: () => ({ isLoaded: true, user: {} }), useClerk: () => ({ setActive: async to => { calls.push(to) } }) } }), {}, null, browser('/account/closing')).ClosingContainer({ answer })
    await settled()
    return calls
  }
  // Back draws the page as the browser kept it: only a new read knows that the account was kept.
  assert.deepEqual(await draw({ state: 'waiting', id: 'r', eraseAfter: null }), ['refresh'])
  const [read, left, again] = await draw({ state: 'elsewhere' })
  assert.deepEqual([read, { ...left }, again], ['refresh', { organization: null }, 'refresh'])
})

test('Keep my account asks nothing offline, and says that it did not go through', async () => {
  const file = 'components/account/AccountContainer.tsx'
  for (const [onLine, said, asks] of [[true, 'kept', 1], [false, 'failed', 0]]) {
    let asked = 0
    const { window } = browser('/account/closing')
    window.navigator = { onLine }
    const drawn = load(file, inert(file, { 'next/navigation': { useRouter: () => ({ refresh: () => {} }) }, '@clerk/nextjs': { useUser: () => ({ isLoaded: true, user: {} }), useClerk: () => ({}) },
      '@/lib/account/closing': { accountCloses: async () => null }, '@/lib/account/removals': { keepAccount: async () => { asked += 1; return 'kept' } } }), {}, null, { window }).ClosingContainer({ answer: { state: 'waiting', id: 'r', eraseAfter: null } })
    assert.equal(await find(drawn, ({ props }) => props.actions).props.actions.keep('r'), said)
    assert.equal(asked, asks)
  }
})

test('Keep my account asks once however often it is pressed, and an old page is read again', async () => {
  const asked = [], readAgain = []
  const file = 'components/account/closing/ClosingPage.tsx'
  const page = load(file, inert(file, { '@/lib/account/copy': built('../.test-build/lib/account/copy.js') }), {}).default({ home: '/account', answer: { state: 'waiting', id: 'r1', eraseAfter: null },
    actions: { keep: async id => { asked.push(id); return 'stale' }, readAgain: () => readAgain.push(true) } })
  const keep = find(page, ({ props }) => props.part === 'keep-account')
  keep.props.onPress()
  keep.props.onPress()
  await settled()
  assert.deepEqual([asked, readAgain], [['r1'], [true]])
})
