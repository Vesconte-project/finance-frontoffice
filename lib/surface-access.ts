import 'server-only'
import type { Metadata } from 'next'
import { notFound, unstable_rethrow } from 'next/navigation'
import { featureState, type AccessFeatures } from './feature-access'
import { modelLabMode } from './model-lab/mode'
import { PlatformError } from './platform-client'
import { NoActiveAccount, platformAccess, platformEnabled, type PlatformSession } from './platform-server'
import { isFeature, SURFACES, type SurfacePath } from './surfaces'

/**
 * Whether the current reader may open a page or route, as far as its feature goes.
 *
 * - `open`: with the Backend session the answer was read on, so the caller reads its data
 *   on the same one. `null` when there is none: a page with no feature, or synthetic data.
 * - `closed`: the page does not exist for this reader.
 * - `unavailable`: the answer could not be read. The page says so and opens nothing.
 *
 * `signedOut` says the request came without a session that counts, so an API answers 401. When
 * closed there is no reader. When unavailable the session lapsed or was refused: the reader may
 * be back on the next try, so nothing says the page is not theirs.
 */
export type SurfaceAccess =
  | Readonly<{ state: 'open'; session: PlatformSession | null }>
  | Readonly<{ state: 'closed'; signedOut: boolean }>
  | Readonly<{ state: 'unavailable'; signedOut: boolean; retryAfter: number | null }>

type AccessRead = Readonly<{ features: AccessFeatures; session: PlatformSession | null }>
type NoAccess = Exclude<SurfaceAccess, { state: 'open' }>

/** The answer behind a page could not be read: thrown by `requireSurface`, shown by the page's own frame. */
export class SurfaceUnavailable extends Error {
  constructor(readonly retryAfter: number | null) {
    super('The access answer could not be read')
  }
}

async function readAccess(): Promise<AccessRead | NoAccess> {
  if (modelLabMode() === 'fixtures') {
    // Design review and browser QA have no account: the preview cookie stands in for the answer.
    const { fixtureFeatures } = await import('./model-lab/fixtures/access')
    const features = await fixtureFeatures()
    return features ? { features, session: null } : { state: 'unavailable', signedOut: false, retryAfter: null }
  }
  try {
    if (!platformEnabled()) return { state: 'unavailable', signedOut: false, retryAfter: null }
    const { access, ...session } = await platformAccess()
    return { features: access.features, session }
  } catch (error) {
    unstable_rethrow(error)
    const signedOut = error instanceof PlatformError && error.status === 401
    if (error instanceof NoActiveAccount) return { state: 'closed', signedOut }
    return { state: 'unavailable', signedOut, retryAfter: error instanceof PlatformError ? error.retryAfter : null }
  }
}

/**
 * The state of the feature a page or route belongs to, for the current reader. A page with
 * no feature is open without a request: its own session, plan and role checks decide the rest.
 */
export async function surfaceAccess(path: SurfacePath): Promise<SurfaceAccess> {
  const surface = SURFACES[path]
  if (!isFeature(surface)) return { state: 'open', session: null }
  const read = await readAccess()
  if ('state' in read) return read
  return featureState(read, surface) === 'open'
    ? { state: 'open', session: read.session }
    : { state: 'closed', signedOut: false }
}

/**
 * The one call a page or layout behind a feature makes before it reads anything. Closed ends in
 * the site's 404, as an address with no page does; call it above any `loading.tsx`, so the
 * status is a real 404 and not a 200 already sent. Unreadable throws `SurfaceUnavailable`.
 */
export async function requireSurface(path: SurfacePath): Promise<PlatformSession | null> {
  const access = await surfaceAccess(path)
  if (access.state === 'closed') notFound()
  if (access.state === 'unavailable') throw new SurfaceUnavailable(access.retryAfter)
  return access.session
}

/**
 * The metadata of a page behind a feature. Next reads it apart from the page and its layout:
 * without asking here too, the 404 of a closed page would carry the closed page's title.
 */
export async function surfaceMetadata(path: SurfacePath, metadata: Metadata): Promise<Metadata> {
  if ((await surfaceAccess(path)).state === 'closed') notFound()
  return metadata
}

/**
 * The links whose page is open to the current reader, with one read for all of them. With no
 * reader, or an answer that could not be read, there is no list: it says which, and an empty
 * one always means that an account was asked about.
 */
export async function openLinks<T extends Readonly<{ href: SurfacePath }>>(links: readonly T[]): Promise<readonly T[] | 'signed-out' | 'unavailable'> {
  if (!links.some(({ href }) => isFeature(SURFACES[href]))) return links
  const read = await readAccess()
  if ('state' in read && read.signedOut) return 'signed-out'
  if ('state' in read && read.state === 'unavailable') return 'unavailable'
  return links.filter(({ href }) => {
    const surface = SURFACES[href]
    return !isFeature(surface) || (!('state' in read) && featureState(read, surface) === 'open')
  })
}
