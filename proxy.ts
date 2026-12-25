import { clerkMiddleware, createRouteMatcher } from '@clerk/nextjs/server'
import { NextResponse, type NextRequest, type NextFetchEvent } from 'next/server'
import { contentPolicy } from './lib/content-policy'

const isProtectedRoute = createRouteMatcher([
  '/dashboard(.*)',
  '/account(.*)',
  '/api/watchlist(.*)',
])

const sessionMiddleware = clerkMiddleware(async (auth, req) => {
  if (!process.env.CLERK_SECRET_KEY) return
  if (isProtectedRoute(req)) await auth.protect()
})

export default function proxy(request: NextRequest, event: NextFetchEvent) {
  // The names next.config.ts leaves out for their letter case.
  if (/^\/[^/]*[A-Z][^/]*$/.test(request.nextUrl.pathname))
    return NextResponse.next({ headers: { 'Content-Security-Policy': contentPolicy() } })
  // Credential presence only selects the verifier; it never establishes an owner.
  // Ordinary anonymous telemetry remains independent of Clerk availability.
  if (request.nextUrl.pathname === '/api/analytics/event') {
    const hasCredential = request.headers.has('authorization') || request.cookies.getAll().some(
      cookie => Boolean(cookie.value) && (cookie.name === '__session' || cookie.name.startsWith('__session_')))
    if (!hasCredential || !process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY || !process.env.CLERK_SECRET_KEY)
      return NextResponse.next()
  }
  return sessionMiddleware(request, event)
}

export const config = {
  // clerkMiddleware() has to run wherever server code calls auth(), or auth()
  // throws and lib/auth.ts degrades the viewer to signed out. Ticker pages read
  // the viewer through getViewerUserId() for the watchlist control, so they are
  // matched here. Matching only establishes the auth context; protection is
  // decided by isProtectedRoute above, which deliberately excludes /stocks so
  // ticker pages stay public.
  matcher: [
    // Market readers now forward an optional verified session through the BFF.
    // These entries establish context; they do not require login on public pages.
    '/',
    '/markets(.*)',
    '/api/stocks(.*)',
    '/api/tickers(.*)',
    '/api/instruments(.*)',
    '/api/atlas(.*)',
    '/api/calendar(.*)',
    '/api/market(.*)',
    // The ticker currency list is a market read like the others.
    '/api/currencies(.*)',
    '/dashboard(.*)',
    // The account page and its sections, signed in only.
    '/account(.*)',
    '/stocks(.*)',
    // The other instrument pages, by the place of their kind (lib/instruments/kinds.ts): public, and what they
    // read forwards an optional session, as on a ticker page.
    '/indices(.*)',
    '/countries(.*)',
    '/currencies(.*)',
    '/commodities(.*)',
    '/crypto(.*)',
    '/economy(.*)',
    '/central-banks(.*)',
    '/yields(.*)',
    '/credit(.*)',
    // The calendar reads the viewer to decide how much of it is open.
    '/calendar(.*)',
    // These account-aware paid lists call auth() but keep their locked view public.
    '/picks(.*)',
    // Every company with its figures follows its feature (lib/surface-access.ts).
    '/companies(.*)',
    '/api/companies(.*)',
    // Its way out asks whether the free weekly ranking has rows, a market read like the others.
    '/screener',
    '/sitemap.xml',
    '/api/watchlist(.*)',
    '/api/analytics/event',
    '/api/platform(.*)',
    // The Model Lab resolves the platform session with auth() on every page and
    // BFF call. Unmatched, auth() throws before /v1/model-lab/* is ever sent and
    // the viewer sees the generic upstream error. The pages follow
    // their feature (lib/surface-access.ts): signed out is their 404, or /sign-in
    // once the feature is released, so these entries establish context without
    // protecting.
    // `/lab` since the IA shell (lib/model-lab/ia.ts); `/models` only redirects there.
    // `/alerts` is the site inbox, read through the same Model Lab session.
    '/lab(.*)',
    '/alerts(.*)',
    '/models(.*)',
    '/api/model-lab(.*)',
    // The menu entries behind a feature: read from the access answer of the account, or for a
    // visitor from the released features.
    '/api/navigation',
    // Telemetry stays public; only an authenticated session may forward to /v1.
    // A name with a capital letter, for its policy alone.
    '/([^/]*[A-Z][^/]*)',
  ],
}
