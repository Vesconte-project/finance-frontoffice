import 'server-only'
import { BackendDataError, fetchBackendJson } from './backend'
import { logServerEvent } from './observability/vercel-log'

/**
 * The features that are released: the backend's `GET /v1/features` (finance-backend
 * `app/platform_access_api.py`). It names only those, and says nothing of a closed one.
 *
 * The answer is the same for every reader and is asked for with no session, whoever is in front
 * of the page: one copy serves them all for as long as the backend says it holds (`max-age=60`).
 * It lives in the server's memory, not in Next's data cache, which would keep serving an old
 * answer after that minute. Each running copy of the site has its own, so for a minute after a
 * change two of them can disagree.
 *
 * A backend without the route (404) has released nothing. Any other answer that cannot be read is
 * `null`: it opens nothing either, but it is not an answer, so a menu does not keep it. Both hold
 * for a moment only, so visitors do not queue behind a backend that is down.
 */
const FRESH_MS = 60_000
const RETRY_MS = 10_000
const TIMEOUT_MS = 3_000

export type ReleasedFeatures = ReadonlySet<string>

type Answer = ReleasedFeatures | null

let kept: Readonly<{ features: Answer; until: number }> | null = null
let asking: Promise<Answer> | null = null

async function ask(): Promise<Answer> {
  try {
    const answer = await fetchBackendJson<{ features?: unknown } | null>('/v1/features', { context: 'backend.features', timeoutMs: TIMEOUT_MS, asVisitor: true })
    const named = answer?.features
    if (!Array.isArray(named) || !named.every((key) => typeof key === 'string')) throw new BackendDataError('backend.features', 'Not a list of features', 502)
    kept = { features: new Set(named), until: Date.now() + FRESH_MS }
    return kept.features
  } catch (error) {
    const status = error instanceof BackendDataError ? error.status : null
    const features = status === 404 ? new Set<string>() : null
    // A 429 counts the requests of one visitor: it is not an answer for the others.
    kept = status === 429 ? null : { features, until: Date.now() + RETRY_MS }
    logServerEvent('released_features_failed', { status }, 'warn')
    return features
  } finally {
    asking = null
  }
}

/** Never fails, and never keeps an older answer in the place of one that did not come. */
export async function releasedFeatures(): Promise<Answer> {
  if (kept && Date.now() < kept.until) return kept.features
  return asking ??= ask()
}
