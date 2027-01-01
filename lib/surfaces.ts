import 'server-only'
import { FEATURE_KEYS, type FeatureKey } from './feature-access'

/**
 * Who each page and each local API route is for. One entry per `page.tsx` and per API
 * `route.ts` on disk: `tests/surfaces.test.ts` fails on a new file with no entry, on an entry
 * with no file, and on a menu, footer, home, ticker tab or sitemap link that leads to none.
 *
 * - `public`: answers without a session. It may show less to some readers, or a locked state.
 * - `account`: made for a signed-in reader, whatever the plan.
 * - `admin`: made for an administrator, whatever the feature; the page itself reads the role.
 * - `preview`: design review on example data, never on Vercel Production.
 * - `redirect`: an address that only leads to another one.
 * - a feature key: the page follows that feature of the backend's catalogue.
 *
 * It never holds whether a feature is open, only which one a page belongs to: the state is
 * the backend's, read through `lib/surface-access.ts`. A link has no class of its own; it
 * takes the one of the page it opens (`surfaceOf`), so the two cannot disagree.
 */
export type SurfaceClass = 'public' | 'account' | 'admin' | 'preview' | 'redirect'
export type Surface = SurfaceClass | FeatureKey

type SurfaceTable = Readonly<Record<`/${string}`, Surface>>

/** Every page, by its address with Next's own `[segment]` names. */
export const PAGE_SURFACES = {
  // Marketing and sign-in.
  '/': 'public',
  '/about': 'public',
  '/faq': 'public',
  '/legal': 'public',
  '/legal/[document]': 'public',
  '/pricing': 'public',
  '/product': 'public',
  '/pt/legal': 'public',
  '/pt/legal/[document]': 'public',
  '/how-it-works': 'redirect',
  '/method': 'redirect',
  '/methodology': 'redirect',
  '/performance': 'redirect',
  '/sources': 'public',
  '/sign-in/[[...sign-in]]': 'public',
  '/sign-up/[[...sign-up]]': 'public',

  // The market.
  '/calendar': 'public',
  '/calendar/[category]': 'public',
  '/markets': 'public',
  '/markets/network': 'public',
  '/picks/income': 'public',
  '/picks/long-term': 'public',
  '/picks/short-term': 'public',
  '/picks/weekly': 'public',
  '/screener': 'public',
  // Every company with its figures, in the order the reader makes.
  '/companies': 'companies.figures',

  // One company.
  '/stocks': 'redirect',
  '/stocks/[ticker]': 'public',
  '/stocks/[ticker]/ai-research': 'public',
  '/stocks/[ticker]/business': 'public',
  '/stocks/[ticker]/events': 'public',
  '/stocks/[ticker]/financials': 'public',
  '/stocks/[ticker]/financials/[statement]': 'redirect',
  '/stocks/[ticker]/fundamentals': 'public',
  '/stocks/[ticker]/holdings-dividends': 'redirect',
  '/stocks/[ticker]/indicators': 'redirect',
  '/stocks/[ticker]/methodology': 'public',
  '/stocks/[ticker]/ownership': 'public',
  '/stocks/[ticker]/performance': 'redirect',
  '/stocks/[ticker]/profile': 'redirect',
  '/stocks/[ticker]/rankings': 'public',
  '/stocks/[ticker]/relationships': 'public',
  '/stocks/[ticker]/signal-history': 'redirect',
  '/stocks/[ticker]/signals': 'redirect',
  '/stocks/[ticker]/valuation': 'public',

  // A fund, at its ticker: the tabs a company does not have.
  '/stocks/[ticker]/cost': 'public',
  '/stocks/[ticker]/exposure': 'public',
  '/stocks/[ticker]/holdings': 'public',
  '/stocks/[ticker]/income': 'public',
  '/stocks/[ticker]/returns': 'public',

  // Everything else a reader can look up, one place for each kind (`lib/instruments/kinds.ts`).
  '/central-banks/[slug]/[[...tab]]': 'public',
  '/commodities/[slug]/[[...tab]]': 'public',
  '/countries': 'public',
  '/countries/[slug]/[[...tab]]': 'public',
  '/credit/[slug]/[[...tab]]': 'public',
  '/crypto/[slug]/[[...tab]]': 'public',
  '/currencies/[slug]/[[...tab]]': 'public',
  '/economy/[slug]/[[...tab]]': 'public',
  '/indices/[slug]/[[...tab]]': 'public',
  '/yields/[slug]/[[...tab]]': 'public',

  // The reader's own pages.
  '/account/[[...rest]]': 'account',
  '/account/closing': 'account',
  '/dashboard': 'redirect',
  '/dashboard/ai-research/[id]': 'redirect',
  '/dashboard/alerts': 'redirect',
  // Saved AI research: the reader's own results, which stay readable after the feature closes.
  '/dashboard/research': 'account',
  '/dashboard/research/[id]': 'account',
  '/dashboard/watchlist': 'account',

  // The Model Lab, and the site inbox it fills. `/lab/review` also reads the administrator role.
  // `/dashboard/research/synthetic` runs the Lab's own jobs and lists them, not saved AI research.
  '/alerts': 'research.ai',
  '/dashboard/research/synthetic': 'research.ai',
  '/lab': 'research.ai',
  '/lab/compare': 'research.ai',
  '/lab/features': 'research.ai',
  '/lab/features/[id]': 'research.ai',
  '/lab/features/sets': 'research.ai',
  '/lab/models': 'research.ai',
  '/lab/models/[id]': 'research.ai',
  '/lab/models/panel': 'research.ai',
  '/lab/models/ratings': 'research.ai',
  '/lab/new': 'research.ai',
  '/lab/review': 'research.ai',
  '/lab/review/[id]': 'research.ai',
  '/lab/runs': 'research.ai',
  '/lab/runs/[id]': 'research.ai',
  '/lab/theses/[id]': 'research.ai',

  // Design review.
  '/qa/account': 'preview',
  '/qa/account/closing': 'preview',
  '/qa/account/house/[[...section]]': 'preview',
  '/qa/instruments': 'preview',
  '/qa/instruments/[kind]/[slug]/[[...tab]]': 'preview',
  '/qa/instruments/charts-a': 'preview',
  '/qa/instruments/charts-b': 'preview',
  '/qa/instruments/countries': 'preview',
  '/qa/plans': 'preview',
  '/qa/rankings': 'preview',
  '/qa/route-error': 'preview',
  '/qa/states': 'preview',
  '/qa/watchlist': 'preview',
} as const satisfies SurfaceTable

/** Every route handler, by its address: the local API, and the page that ends the login of the assistant's chat. */
export const API_SURFACES = {
  '/api/analytics/event': 'public',
  '/api/atlas': 'public',
  '/api/atlas/companies/[ticker]': 'public',
  '/api/atlas/compare': 'public',
  '/api/atlas/influence': 'public',
  '/api/atlas/movement': 'public',
  '/api/atlas/set': 'public',
  '/api/atlas/test': 'public',
  '/api/atlas/themes': 'public',
  '/api/atlas/themes/[themeId]': 'public',
  '/api/atlas/weeks': 'public',
  '/api/atlas/zones/[zoneId]': 'public',
  '/api/companies/figures': 'companies.figures',
  '/api/currencies': 'public',
  '/api/instruments/[id]/debt': 'public',
  '/api/instruments/[id]/market-companies': 'public',
  '/api/instruments/[id]/members': 'public',
  '/api/instruments/[id]/moved-with': 'public',
  '/api/instruments/[id]/national': 'public',
  '/api/instruments/[id]/yield-gap': 'public',
  '/api/instruments/[id]/places': 'public',
  '/api/instruments/[id]/place-line': 'public',
  '/api/model-lab/[...parts]': 'research.ai',
  // The menu entries that follow a feature, as they are for this account or for a visitor.
  '/api/navigation': 'public',
  '/api/platform/[...parts]': 'account',
  '/api/stocks/[ticker]/card': 'public',
  '/api/stocks/[ticker]/chart-events': 'public',
  '/api/stocks/[ticker]/export': 'account',
  '/api/stocks/[ticker]/history': 'public',
  '/api/stocks/[ticker]/quote': 'public',
  '/api/stocks/[ticker]/technical-series': 'public',
  '/api/stocks/[ticker]/valuation-scenario': 'public',
  '/api/stocks/[ticker]/year': 'public',
  '/api/tickers/index': 'public',
  '/api/watchlist': 'account',
  // Called by Stripe with no session; it checks Stripe's own signature.
  '/api/webhooks/stripe': 'public',
  // Ends the login of the reader's AI: the same page for everyone, with nothing of the reader in it.
  '/assistant-connect': 'public',
} as const satisfies SurfaceTable

export type SurfacePath = keyof typeof PAGE_SURFACES | keyof typeof API_SURFACES

export const SURFACES: Readonly<Record<SurfacePath, Surface>> = { ...PAGE_SURFACES, ...API_SURFACES }

export function isFeature(surface: Surface): surface is FeatureKey {
  return (FEATURE_KEYS as readonly string[]).includes(surface)
}

/** Next's order between two entries at the same place: a written segment, `[one]`, `[...many]`, `[[...any]]`. */
function rank(segment: string | undefined): number {
  if (segment === undefined) return 0
  if (segment.startsWith('[[...')) return 4
  if (segment.startsWith('[...')) return 3
  return segment.startsWith('[') ? 2 : 1
}

function matches(entry: readonly string[], path: readonly string[]): boolean {
  for (const [index, segment] of entry.entries()) {
    const kind = rank(segment)
    if (kind === 4) return true
    if (kind === 3) return path.length > index
    if (path[index] === undefined || (kind === 1 && path[index] !== segment)) return false
  }
  return path.length === entry.length
}

const segments = (path: string): string[] => path.split('/').filter(Boolean)

const ORDERED = Object.entries(SURFACES)
  .map(([path, surface]) => ({ surface, entry: segments(path) }))
  .sort((a, b) => {
    for (let i = 0; i < Math.max(a.entry.length, b.entry.length); i++) {
      const difference = rank(a.entry[i]) - rank(b.entry[i])
      if (difference !== 0) return difference
    }
    return 0
  })

/** The class of the page or route an address of this site opens, or `null` when nothing answers there. */
export function surfaceOf(href: string): Surface | null {
  const path = segments(href.split(/[?#]/)[0])
  return ORDERED.find(({ entry }) => matches(entry, path))?.surface ?? null
}
