import 'server-only'

import { unstable_rethrow } from 'next/navigation'
import { getViewerAccess } from './billing'
import { getPickRanking, getPickRankingSummary, normalizePickRanking } from './picks'
import { platformAccess, platformEnabled } from './platform-server'
import { PlatformError } from './platform-client'
import { tierFor } from './picks-access-rules'
import { resolvePicksFor, type VisiblePicks } from './picks-resolution'
import type { PickReadingKey } from './picks-content'

/**
 * The single place that decides how much of a ranking a viewer actually receives.
 *
 * `server-only` is load-bearing, not decoration: importing this from a Client
 * Component is a build error, which is what stops a full list from ever being
 * serialised into an RSC payload by accident.
 *
 * The rule it enforces: rows a viewer is not entitled to must never reach the browser
 * in any form. Rendering twenty-five rows and hiding fifteen with CSS, or handing all
 * twenty-five to a component that maps only ten, both fail — the data is in the
 * payload either way. The cut happens here, before anything is passed to a component.
 */

export type { PickTier } from './picks-access-rules'
export { PICK_VISIBLE_LIMITS } from './picks-access-rules'
export type { VisiblePicks } from './picks-resolution'

/**
 * Resolve one ranking for the current viewer.
 *
 * The upstream read is cached and shared between viewers (see `getPickRanking`),
 * which is safe because it never leaves the server. The cut below is per request,
 * against the live session, and is never cached. Pages calling this must be dynamic:
 * a cached page would hand one viewer's HTML to the next.
 */
export async function resolveVisiblePicks(reading: PickReadingKey, options: { publicPage?: boolean } = {}): Promise<VisiblePicks> {
  return (await resolveVisiblePicksFor([reading], options))[0]!
}

/**
 * Several rankings for one viewer, asking once who they are. A refused account gets every
 * one of them locked before any ranking is requested; otherwise each ranking stands or fails
 * by itself.
 */
export async function resolveVisiblePicksFor(readings: readonly PickReadingKey[], options: { publicPage?: boolean } = {}): Promise<VisiblePicks[]> {
  if (platformEnabled() && !options.publicPage) {
    const refusal = (reading: PickReadingKey, error: unknown): VisiblePicks =>
      error instanceof PlatformError && [401, 403].includes(error.status)
        ? { status: 'locked', reading, tier: error.status === 401 ? 'anonymous' : 'free' }
        : { status: 'unavailable', reading, tier: 'anonymous' }
    let session: Awaited<ReturnType<typeof platformAccess>>
    try {
      session = await platformAccess()
    } catch (error) {
      unstable_rethrow(error)
      return readings.map((reading) => refusal(reading, error))
    }
    const { account, access, request } = session
    if (access.features['rankings.read']?.allowed !== true) return readings.map((reading) => ({ status: 'locked', reading, tier: 'free' }))
    return Promise.all(readings.map(async (reading): Promise<VisiblePicks> => {
      try {
        const response = await request(`/rankings?account_id=${account.id}&reading=${reading}&limit=25`)
        const ranking = normalizePickRanking(await response.json(), reading)
        if (!ranking) return { status: 'unavailable', reading, tier: 'pro' }
        // FastAPI has authorized this account's exact feature. No shared cache,
        // Clerk plan metadata or frontend tier arithmetic grants access here.
        return { status: 'ok', reading, tier: 'pro', asOf: ranking.asOf,
          filters: ranking.filters, items: ranking.items, lockedCount: 0, totalRanked: ranking.items.length }
      } catch (error) {
        return refusal(reading, error)
      }
    }))
  }
  const tier = tierFor(await getViewerAccess(options))
  return Promise.all(readings.map((reading) =>
    resolvePicksFor(reading, tier, { ranking: getPickRanking, summary: getPickRankingSummary })))
}
