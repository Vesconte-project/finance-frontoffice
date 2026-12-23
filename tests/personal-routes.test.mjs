import assert from 'node:assert/strict'
import { createSign, generateKeyPairSync, randomUUID, randomBytes } from 'node:crypto'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { runInNewContext } from 'node:vm'
import ts from 'typescript'
import { constants, createAuthenticateRequest } from '@clerk/backend/internal'
import { notFound, redirect, unstable_rethrow } from 'next/navigation.js'
import * as React from 'react'
import * as JSXRuntime from 'react/jsx-runtime'
import { renderToStaticMarkup } from 'react-dom/server'

function load(file, imports, env, fetch) {
  const code = ts.transpileModule(readFileSync(file, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true, target: ts.ScriptTarget.ES2022 },
  }).outputText
  const exports = {}
  runInNewContext(code, { exports, process: { env }, fetch, AbortSignal, TextEncoder, TextDecoder,
    URL, URLSearchParams, Response, Request, ReadableStream, Date, SyntaxError,
    require(name) { assert.ok(Object.hasOwn(imports, name), `Unexpected import: ${name}`); return imports[name] },
  }, { filename: file })
  return exports
}

function setup(options = {}) {
  const account = randomUUID(), user = randomUUID(), runId = randomUUID()
  const token = randomBytes(32).toString('base64url')
  const env = { NEXT_PUBLIC_PLATFORM_API_ENABLED: 'true',
    BACKEND_BASE_URL: 'https://backend.example.invalid',
    PERPLEXITY_API_KEY: randomUUID(), ...options.env }
  const calls = [], logs = []
  const fetch = async (url, init) => {
    calls.push({ url, init })
    if (url === 'https://api.perplexity.ai/chat/completions') {
      assert.ok(calls.some(call => new URL(call.url).pathname === '/v1/ai-research/runs'))
      return new Response('data: [DONE]\n\n', { headers: { 'Content-Type': 'text/event-stream' } })
    }
    const parsed = new URL(url)
    assert.ok(parsed.pathname.startsWith('/v1/'), 'No legacy shared-secret fallback')
    assert.equal(init.headers.Authorization, 'Bearer '+token)
    assert.equal(init.headers['x-backend-shared-secret'], undefined)
    assert.equal(init.cache, 'no-store')
    assert.equal(init.redirect, 'error')
    if (parsed.pathname === '/v1/me' && options.meReject) return new Response('private-provider-body', { status: options.meReject })
    if (parsed.pathname === '/v1/me' && options.malformedMe) return new Response('private-invalid-json')
    if (parsed.pathname === '/v1/me' && options.invalidMe) return Response.json({ user: {}, accounts: [] })
    if (parsed.pathname === '/v1/me') return Response.json({ user: { id: user }, accounts: [{
      id: account, type: options.org ? 'organization' : 'personal', status: 'active', role: 'member',
      clerk_organization_id: options.wrongOrg ? 'org_wrong0001' : options.org || null }] })
    if (parsed.pathname === `/v1/accounts/${account}/access`) {
      if (options.accessReject) return new Response(null, { status: options.accessReject, headers: { 'Retry-After': '17' } })
      return Response.json({ account_id: account, policy_version: 'test', features: options.features ?? {} })
    }
    assert.equal(parsed.searchParams.get('account_id'), account)
    if (options.reject) return Response.json({ detail: 'private upstream text' },
      { status: options.reject, headers: { 'Retry-After': '17' } })
    if (init.body) {
      const body = JSON.parse(init.body)
      for (const key of ['userId', 'user_id', 'owner_user_id', 'anonymous_id', 'session_id']) assert.equal(body[key], undefined)
    }
    if (parsed.pathname === '/v1/ai-research/runs') return Response.json(init.method === 'GET' ? { runs: [] } : { runId })
    return Response.json(parsed.pathname === '/v1/watchlist' && init.method === 'GET' ? { tickers: ['SYNTH'] } : { ok: true })
  }
  const retryPolicy = load('lib/retry-policy.ts', {}, env, fetch)
  const platform = load('lib/platform-client.ts', { './retry-policy': retryPolicy }, env, fetch)
  const diagnostics = load('lib/platform-session-diagnostics.ts', { './platform-client': platform,
    './observability/vercel-log': { logServerEvent: (...args) => logs.push(args) } }, env, fetch)
  const session = load('lib/platform-server.ts', { 'server-only': {}, react: React, './platform-client': platform, './backend-origin': {backendOriginHeaders:async()=>({})},
    './platform-session-diagnostics': diagnostics, 'next/navigation': { unstable_rethrow },
    'next/headers': { headers: async () => new Headers({ 'x-clerk-auth-reason': options.authReason ?? '' }) },
    '@clerk/nextjs/server': { auth: async () => {
      if (options.frameworkRedirect) redirect('/sign-in')
      return ({ userId: options.anonymous ? null : 'user_synthetic001',
      orgId: options.org, getToken: async () => options.anonymous ? null : token }) } } }, env, fetch)
  // The real rule over a small table, so the cases do not depend on which page follows a feature today.
  const surfaces = { SURFACES: { '/open': 'public', '/own': 'account', '/admins': 'admin', '/gated': 'research.ai',
    '/api/model-lab/[...parts]': 'research.ai' },
    isFeature: surface => surface === 'research.ai' }
  const surface = load('lib/surface-access.ts', { 'server-only': {}, './platform-server': session, './platform-client': platform,
    './feature-access': load('lib/feature-access.ts', {}, env, fetch), './surfaces': surfaces,
    './model-lab/mode': { modelLabMode: () => 'backend' }, 'next/navigation': { notFound, unstable_rethrow } }, env, fetch)
  const personal = load('lib/personal-server.ts', { 'server-only': {}, './platform-server': session,
    './platform-client': platform }, env, fetch)
  const watchlist = load('lib/watchlist.ts', { 'server-only': {}, './personal-server': personal }, env, fetch)
  const research = load('lib/ai-research.ts', { 'server-only': {}, './personal-server': personal }, env, fetch)
  const next = { NextResponse: class extends Response { static json(body, init) { return Response.json(body, init) } } }
  const auth = { getViewerUserId: async () => options.anonymous ? null : 'user_synthetic001' }
  const imports = { 'next/server': next, '@/lib/auth': auth, '@/lib/personal-server': personal }
  const watch = load('app/api/watchlist/route.ts', { ...imports, '@/lib/watchlist': watchlist }, env, fetch)
  const ai = load('app/api/ai-analyst/route.ts', { ...imports, '@/lib/ai-research': research }, env, fetch)
  const feedback = load('app/api/ai-analyst/feedback/route.ts', { ...imports, '@/lib/ai-research': research }, env, fetch)
  const ingest = load('lib/analytics-ingest.ts', {}, env, fetch)
  const analytics = load('app/api/analytics/event/route.ts', { ...imports, '@/lib/analytics-ingest': ingest,
    '@/lib/observability/vercel-log': { logServerEvent: (...args) => logs.push(args), logTelemetryEvent: event => logs.push(event) } }, env, fetch)
  const opened = []
  const lab = load('app/api/model-lab/[...parts]/route.ts', { ...imports, '@/lib/surface-access': surface,
    '@/lib/model-lab/contract': load('lib/model-lab/contract.ts', {}, env, fetch),
    '@/lib/model-lab/server': { openModelLab: async session => { opened.push(session); return { source: {} } } },
    '@/lib/model-lab/bff': { handleModelLabRequest: async () => ({ status: 200, body: { ok: true } }) } }, env, fetch)
  const navigation = load('app/api/navigation/route.ts', { ...imports,
    '@/lib/navigation': { openFeatureLinks: () => surface.openLinks([{ label: 'Gated', href: '/gated' }]) } }, env, fetch)
  const relay = load('app/api/platform/[...parts]/route.ts', { ...imports, '@/lib/platform-client': platform,
    '@/lib/backend-origin': { backendOriginHeaders: async () => ({}) },
    '@clerk/nextjs/server': { auth: async () => ({ userId: 'user_synthetic001', getToken: async () => token }) } }, env, fetch)
  const request = body => new Request('https://example.invalid/api/test', { method: 'POST',
    headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
  return { calls, logs, account, runId, watch, watchlist, ai, feedback, analytics, research, request, session, surface, lab, opened, navigation, relay }
}

test('watchlist BFF uses the verified active account and sends no owner', async () => {
  const c = setup({ org: 'org_synthetic001' })
  assert.equal((await c.watch.POST(c.request({ ticker: 'synth' }))).status, 200)
  assert.equal((await c.watch.DELETE(c.request({ ticker: 'SYNTH' }))).status, 200)
  assert.deepEqual(Array.from(await c.watchlist.getUserWatchlistTickers()), ['SYNTH'])
  assert.equal(c.calls.filter(call => new URL(call.url).pathname === '/v1/watchlist').length, 3)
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

const aiBody = { ticker: 'SYNTH', signal: { direction: 'neutral' } }
test('anonymous AI never reserves or calls the provider', async () => {
  const c = setup({ anonymous: true })
  assert.equal((await c.ai.POST(c.request(aiBody))).status, 401)
  assert.equal(c.calls.length, 0)
})

test('AI authorization failure never calls the provider', async () => {
  for (const reject of [403, 429, 503]) {
    const c = setup({ reject })
    assert.equal((await c.ai.POST(c.request(aiBody))).status, reject)
    assert.ok(c.calls.every(call => new URL(call.url).host === 'backend.example.invalid'))
  }
})

test('AI creates an owner-free UUID run before generation and finalizes that run', async () => {
  const c = setup()
  const result = await c.ai.POST(c.request(aiBody))
  assert.equal(result.status, 200)
  assert.ok((await result.text()).includes(c.runId))
  const patch = c.calls.find(call => call.init.method === 'PATCH')
  assert.ok(patch)
  assert.equal(new URL(patch.url).pathname, '/v1/ai-research/runs/'+c.runId)
  assert.equal(JSON.parse(patch.init.body).runId, undefined)
})

test('feedback requires a concrete UUID run and preserves backend ownership denial', async () => {
  const c = setup({ reject: 404 })
  assert.equal((await c.feedback.POST(c.request({ category: 'quality' }))).status, 400)
  assert.equal((await c.feedback.POST(c.request({ runId: c.runId, category: 'quality' }))).status, 404)
  assert.equal((await c.feedback.POST(c.request({ runId: c.runId, category: 'quality', userId: randomUUID() }))).status, 400)
})

test('anonymous analytics stay in frontend telemetry and never reach the backend', async () => {
  const c = setup({ anonymous: true })
  assert.equal((await c.analytics.POST(c.request({ event_name: 'synthetic_click', pathname: '/' }))).status, 204)
  assert.equal(c.calls.length, 0)
  assert.equal(c.logs.length, 1)
  assert.equal(c.logs[0].viewerId, null)
})

test('authenticated analytics use /v1 and fail open only for frontend telemetry', async () => {
  for (const reject of [undefined, 503]) {
    const c = setup({ reject })
    assert.equal((await c.analytics.POST(c.request({ event_name: 'synthetic_click', pathname: '/dashboard',
      anonymous_id: 'frontend-only', session_id: 'frontend-only' }))).status, 204)
    assert.ok(c.calls.some(call => new URL(call.url).pathname === '/v1/analytics/events'))
    assert.equal(c.logs[0].eventName, 'synthetic_click')
  }
})

test('failed watchlist read renders an explicit unavailable state, without guessing membership', async () => {
  const c = setup({ reject: 503 })
  const chrome = load('lib/stock-ticker-chrome.ts', { 'server-only': {},
    '@/lib/listing-lifecycle': load('lib/listing-lifecycle.ts', {}),
    '@/lib/auth': { getViewerUserId: async () => 'user_synthetic001' },
    '@/lib/currency': { currencyForTicker: () => 'USD' },
    '@/lib/display-currency': { parseTrackedListings: () => null },
    '@/lib/stock-asset-kind': { resolveStockAsset: () => ({ badge: 'Equity' }) },
    '@/lib/ticker-data': { getTickerPageSummary: async () => null },
    '@/lib/ticker-identity-color': { tickerIdentityColor: () => '#000000' },
    '@/lib/watchlist': c.watchlist,
  }, {}, () => { throw Error('Unexpected request') })
  const data = await chrome.getStockTickerChromeData('SYNTH')
  assert.equal(data.watchlist.unavailable, true)
  const button = load('components/WatchlistButton.tsx', {
    'react': React, 'react/jsx-runtime': JSXRuntime, 'next/link': () => null,
    'lucide-react': { Loader2: () => null, RotateCcw: () => null, Star: () => null },
    '@/components/ui/Button': { buttonClass: () => '' }, '@/lib/utils': { cn: (...args) => args.join(' ') },
    '@/components/ui/Dialog': () => null, '@/components/ui/PromptPanel': () => null,
    '@/lib/state-copy': load('lib/state-copy.ts', { './statement-period': load('lib/statement-period.ts', {}) }),
  }, {}, () => { throw Error('Unavailable state must not mutate') })
  const html = renderToStaticMarkup(React.createElement(button.default,
    { ticker: data.ticker, ...data.watchlist }))
  assert.match(html, /disabled=""/)
  assert.match(html, /aria-label="Watchlist temporarily unavailable"/)
  assert.match(html, /role="status">Watchlist unavailable/)
  assert.ok(!html.includes('aria-pressed='))
})

test('anonymous telemetry ingress survives missing Clerk configuration', () => {
  let clerkCalls = 0
  const proxy = load('proxy.ts', {
    '@clerk/nextjs/server': { createRouteMatcher: () => () => false,
      clerkMiddleware: () => () => { clerkCalls++; return new Response(null, { status: 204 }) } },
    'next/server': { NextResponse: { next: () => new Response(null, { status: 204 }) } },
  }, {}, () => { throw Error('No upstream request') })
  assert.equal(proxy.default({ nextUrl: { pathname: '/api/analytics/event' }, headers: new Headers(), cookies: { getAll: () => [] } }).status, 204)
  assert.equal(clerkCalls, 0)
})


test('personal ticker filters support the V6 ticker alphabet through encoded query values', async () => {
  const c = setup()
  await c.research.getRecentAiResearchRuns({ ticker: '^SYNTH=F' })
  const call = c.calls.find(call => new URL(call.url).pathname === '/v1/ai-research/runs')
  assert.equal(new URL(call.url).searchParams.get('ticker'), '^SYNTH=F')
})


test('anonymous telemetry does not depend on Clerk even when the integration is configured', () => {
  let clerkCalls = 0
  const proxy = load('proxy.ts', {
    '@clerk/nextjs/server': { createRouteMatcher: () => () => false,
      clerkMiddleware: () => () => { clerkCalls++; return new Response(null, { status: 204 }) } },
    'next/server': { NextResponse: { next: () => new Response(null, { status: 204 }) } },
  }, { NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: randomUUID(), CLERK_SECRET_KEY: randomUUID() },
  () => { throw Error('No upstream request') })
  const request = { nextUrl: { pathname: '/api/analytics/event' }, headers: new Headers(), cookies: { getAll: () => [] } }
  assert.equal(proxy.default(request).status, 204)
  assert.equal(clerkCalls, 0)
  proxy.default({ ...request, cookies: { getAll: () => [{ name: '__session_fixture', value: randomUUID() }] } })
  assert.equal(clerkCalls, 1, 'A presented credential must be passed to the actual verifier')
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

test('a page with no feature is open without asking the Backend anything', async () => {
  for (const options of [{}, { anonymous: true }, { env: { NEXT_PUBLIC_PLATFORM_API_ENABLED: 'false' } }]) {
    const c = setup(options)
    for (const path of ['/open', '/own', '/admins']) assert.equal((await c.surface.surfaceAccess(path)).state, 'open')
    assert.equal(c.calls.length, 0)
  }
})

test('a page behind a feature opens only for an account whose access answer says so', async () => {
  const open = setup({ features: authorized })
  const access = await open.surface.surfaceAccess('/gated')
  assert.equal(access.state, 'open')
  // The caller goes on with the session the answer was read on, so the account is resolved once.
  assert.equal(access.session.account.id, open.account)
  assert.deepEqual(open.calls.map(call => new URL(call.url).pathname), ['/v1/me', `/v1/accounts/${open.account}/access`])
  for (const features of [{}, { 'research.ai': { allowed: false, reason: 'feature_internal' } },
    { 'research.ai': { allowed: false, reason: 'entitlement_required' } }]) {
    const closed = await setup({ features }).surface.surfaceAccess('/gated')
    assert.equal(closed.state, 'closed')
    assert.equal(closed.signedOut, false)
  }
})

test('no account to ask about is closed, and a failed read is unavailable, never open', async () => {
  const anonymous = setup({ anonymous: true, features: authorized })
  const signedOut = await anonymous.surface.surfaceAccess('/gated')
  assert.equal(signedOut.state, 'closed')
  assert.equal(signedOut.signedOut, true)
  assert.equal(anonymous.calls.length, 0)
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

test('the installed Clerk gives those reasons, under the header the site reads', async () => {
  assert.equal(constants.Headers.AuthReason, 'x-clerk-auth-reason')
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
  // No list without a reader: the caller keeps a list it gets, and this one would say "none".
  for (const authReason of ['', ...LAPSED])
    assert.equal(await setup({ anonymous: true, authReason }).surface.openLinks(links), 'signed-out', authReason)
  assert.equal(await setup({ accessReject: 503 }).surface.openLinks(links), 'unavailable')
  const ordinary = setup()
  assert.deepEqual(labels(await ordinary.surface.openLinks([links[1]])), ['own'])
  assert.equal(ordinary.calls.length, 0)
})

test('the navigation route names an entry only to an account it is open to', async () => {
  const read = async options => {
    const response = await setup(options).navigation.GET()
    assert.equal(response.headers.get('Cache-Control'), 'private, no-store')
    return [response.status, await response.text()]
  }
  assert.deepEqual(await read({ features: authorized }), [200, '{"links":[{"label":"Gated","href":"/gated"}]}'])
  assert.deepEqual(await read({}), [200, '{"links":[]}'])
  for (const authReason of ['', ...LAPSED]) assert.deepEqual(await read({ anonymous: true, authReason }), [401, '{"error":"unauthenticated"}'])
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
  for (const options of [{ anonymous: true }, ...LAPSED.map(authReason => ({ anonymous: true, authReason })), { meReject: 401 }]) {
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

test('the platform relay is not a way around the Model Lab route', async () => {
  const c = setup({ features: authorized })
  const request = { method: 'GET', headers: new Headers(), nextUrl: new URL('https://example.invalid/') }
  const relay = parts => c.relay.GET(request, { params: Promise.resolve({ parts }) })
  assert.equal((await relay(['model-lab', 'viewer'])).status, 404)
  assert.equal(c.calls.length, 0)
  assert.equal((await relay(['me'])).status, 200)
})
