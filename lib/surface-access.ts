import 'server-only'
import { unstable_rethrow } from 'next/navigation'
import { featureState } from './feature-access'
import { PlatformError } from './platform-client'
import { NoActiveAccount, platformAccess, platformEnabled, type PlatformAccess, type PlatformSession } from './platform-server'
import { isFeature, SURFACES, type SurfacePath } from './surfaces'

/**
 * Whether the current reader may open a page or route, as far as its feature goes.
 *
 * - `open`: with the Backend session the answer was read on, so the caller reads its data
 *   on the same one. `null` for a page with no feature: nothing was asked.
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

type AccessRead = Readonly<{ access: PlatformAccess; session: PlatformSession }>

async function readAccess(): Promise<AccessRead | SurfaceAccess> {
  try {
    if (!platformEnabled()) return { state: 'unavailable', signedOut: false, retryAfter: null }
    const { access, ...session } = await platformAccess()
    return { access, session }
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
  return featureState(read.access, surface) === 'open'
    ? { state: 'open', session: read.session }
    : { state: 'closed', signedOut: false }
}
