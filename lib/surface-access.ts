import 'server-only'
import type { Metadata } from 'next'
import { headers } from 'next/headers'
import { notFound, redirect, unstable_rethrow } from 'next/navigation'
import { ACCOUNT_CLOSING_PATH } from './account/closing'
import { featureState, OPEN_WITHOUT_ACCOUNT, type AccessFeatures, type FeatureKey } from './feature-access'
import { modelLabMode } from './model-lab/mode'
import { isAccountClosing, PlatformError } from './platform-client'
import { NoActiveAccount, platformAccess, platformEnabled, type PlatformSession } from './platform-server'
import { releasedFeatures, type ReleasedFeatures } from './released-features'
import { isFeature, SURFACES, type SurfacePath } from './surfaces'

/**
 * Whether the current reader may open a page or route, as far as its feature goes. For an
 * account the answer is its own access; for a reader with no session, whether the feature is
 * released. Both are the backend's. A feature that needs no account (`OPEN_WITHOUT_ACCOUNT`) is
 * open to every reader once released, whatever their session.
 *
 * - `open`: with the Backend session the answer was read on, so the caller reads its data
 *   on the same one. `null` when there is none: a page with no feature or no need of an account,
 *   or synthetic data.
 *   It says nothing about the plan: an account that has no right to an open feature (`locked`
 *   in `lib/feature-access.ts`) gets the page too, and the page says what its plan leaves out.
 * - `sign-in`: the feature is released and there is no reader yet, so the page is one that needs
 *   an account.
 * - `closed`: the page does not exist for this reader. With `closing`, their account is closed and
 *   waits to be deleted: a page sends them where they can still keep it, an API says so.
 * - `unavailable`: the answer could not be read. The page says so and opens nothing.
 *
 * `signedOut` says the request came without a session that counts, so an API answers 401. When
 * closed there is no reader. When unavailable the session lapsed or was refused: the reader may
 * be back on the next try, so nothing says the page is not theirs.
 */
export type SurfaceAccess =
  | Readonly<{ state: 'open'; session: PlatformSession | null }>
  | Readonly<{ state: 'sign-in'; signedOut: true }>
  | Readonly<{ state: 'closed'; signedOut: boolean; closing?: true }>
  | Readonly<{ state: 'unavailable'; signedOut: boolean; retryAfter: number | null }>

type AccountRead = Readonly<{ features: AccessFeatures; session: PlatformSession | null }>
/** `null`: the list could not be read. A page stays closed; a menu asks again. */
type VisitorRead = Readonly<{ released: ReleasedFeatures | null }>
type NoAccess = Extract<SurfaceAccess, { state: 'closed' | 'unavailable' }>
type AccessRead = AccountRead | VisitorRead | NoAccess

/** The answer behind a page could not be read: thrown by `requireSurface`, shown by the page's own frame. */
export class SurfaceUnavailable extends Error {
  constructor(readonly retryAfter: number | null) {
    super('The access answer could not be read')
  }
}

/** First in the `catch` of a signed-in page: a closed account is not a failed read. It throws Next's redirect, or does nothing. */
export function leaveIfClosing(error: unknown): void {
  if (isAccountClosing(error)) redirect(ACCOUNT_CLOSING_PATH)
}

async function readAccess(): Promise<AccessRead> {
  if (modelLabMode() === 'fixtures') {
    // Design review and browser QA have no account: the preview cookie stands in for the answer.
    const { fixtureAccess } = await import('./model-lab/fixtures/access')
    return (await fixtureAccess()) ?? { state: 'unavailable', signedOut: false, retryAfter: null }
  }
  try {
    if (!platformEnabled()) return { state: 'unavailable', signedOut: false, retryAfter: null }
    const { access, ...session } = await platformAccess()
    return { features: access.features, session }
  } catch (error) {
    unstable_rethrow(error)
    if (isAccountClosing(error)) return { state: 'closed', signedOut: false, closing: true }
    const signedOut = error instanceof PlatformError && error.status === 401
    if (error instanceof NoActiveAccount) return signedOut ? { released: await releasedFeatures() } : { state: 'closed', signedOut }
    return { state: 'unavailable', signedOut, retryAfter: error instanceof PlatformError ? error.retryAfter : null }
  }
}

/** The one place where an answer becomes a state: the pages, their titles, the routes and the menus all use it. */
function stateOf(read: AccessRead, feature: FeatureKey): SurfaceAccess {
  if ('state' in read) return read
  if ('released' in read) {
    const everyone = OPEN_WITHOUT_ACCOUNT.has(feature)
    // The visitor may be in front of a page that is open to all: the site does not say that it does not
    // exist. An unreadable list does not tell a page not released yet from one that is.
    if (!read.released && everyone) return { state: 'unavailable', signedOut: false, retryAfter: null }
    if (!read.released?.has(feature)) return { state: 'closed', signedOut: true }
    return everyone ? { state: 'open', session: null } : { state: 'sign-in', signedOut: true }
  }
  return featureState(read, feature) === 'closed' ? { state: 'closed', signedOut: false } : { state: 'open', session: read.session }
}

/** Released, a feature that needs no account asks nothing about the reader: a lapsed session does not close it. */
async function openToEveryone(feature: FeatureKey): Promise<boolean> {
  // Synthetic data has its own list of released features, in its access answer.
  return OPEN_WITHOUT_ACCOUNT.has(feature) && modelLabMode() !== 'fixtures' && !!(await releasedFeatures())?.has(feature)
}

/**
 * The state of the feature a page or route belongs to, for the current reader. A page with
 * no feature is open without a request: its own session, plan and role checks decide the rest.
 */
export async function surfaceAccess(path: SurfacePath): Promise<SurfaceAccess> {
  const surface = SURFACES[path]
  if (!isFeature(surface) || await openToEveryone(surface)) return { state: 'open', session: null }
  return stateOf(await readAccess(), surface)
}

/** Clerk's own copy of the address asked for (`constants.Headers.ClerkUrl`), written by `proxy.ts` on every page behind a feature. */
const REQUESTED = 'x-clerk-clerk-url'

/**
 * The site's sign-in, and back to the page asked for, with its filters (Clerk honours
 * `redirect_url`, as in the site's other links to it). Only the path is taken: the way back never
 * leaves the site.
 */
async function toSignIn(): Promise<never> {
  const requested = (await headers()).get(REQUESTED) ?? ''
  if (!URL.canParse(requested)) redirect('/sign-in')
  const { pathname, search } = new URL(requested)
  redirect(`/sign-in?redirect_url=${encodeURIComponent(pathname + search)}`)
}

function noPage({ closing }: Extract<SurfaceAccess, { state: 'closed' }>): never {
  if (closing) redirect(ACCOUNT_CLOSING_PATH)
  notFound()
}

/**
 * The one call a page or layout behind a feature makes before it reads anything. Closed ends in
 * the site's 404, as an address with no page does; call it above any `loading.tsx`, so the
 * status is a real 404 and not a 200 already sent. An account that waits to be deleted goes to its
 * own page instead. A released page with no reader goes to sign in, as every page that needs an
 * account does. Unreadable throws `SurfaceUnavailable`.
 */
export async function requireSurface(path: SurfacePath): Promise<PlatformSession | null> {
  const access = await surfaceAccess(path)
  if (access.state === 'closed') return noPage(access)
  if (access.state === 'sign-in') return toSignIn()
  if (access.state === 'unavailable') throw new SurfaceUnavailable(access.retryAfter)
  return access.session
}

/**
 * The metadata of a page behind a feature. Next reads it apart from the page and its layout:
 * without asking here too, the 404 of a closed page would carry the closed page's title.
 */
export async function surfaceMetadata(path: SurfacePath, metadata: Metadata): Promise<Metadata> {
  const access = await surfaceAccess(path)
  if (access.state === 'closed') return noPage(access)
  if (access.state === 'sign-in') return toSignIn()
  return metadata
}

/**
 * The links whose page the current reader can reach, with one read for all of them: open to the
 * account, or, with no session, released. When the answer could not be read there is no list, for
 * an account or a visitor: it says whether the session lapsed or the read failed. That holds for a
 * page that needs no account too: a browser keeps the list, and a part of it would hide the rest.
 */
export async function openLinks<T extends Readonly<{ href: SurfacePath }>>(links: readonly T[]): Promise<readonly T[] | 'signed-out' | 'unavailable'> {
  if (!links.some(({ href }) => isFeature(SURFACES[href]))) return links
  const read = await readAccess()
  if ('state' in read && read.state === 'unavailable') return read.signedOut ? 'signed-out' : 'unavailable'
  if ('released' in read && !read.released) return 'unavailable'
  const reached = await Promise.all(links.map(async ({ href }) => {
    const surface = SURFACES[href]
    return !isFeature(surface) || await openToEveryone(surface) || ['open', 'sign-in'].includes(stateOf(read, surface).state)
  }))
  return links.filter((_, index) => reached[index])
}
