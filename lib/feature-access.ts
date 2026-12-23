/**
 * What the backend's access answer says about one feature, for the pages and routes
 * `lib/surfaces.ts` ties to it. The state of a feature lives only in the backend's
 * catalogue (finance-backend `app/platform_features.py`): moving it from `internal` to
 * `released` opens it here with no change on the site.
 */

/** The keys of the backend's feature catalogue, as `GET /v1/accounts/{id}/access` names them. */
export const FEATURE_KEYS = ['atlas.pro', 'rankings.read', 'research.ai'] as const
export type FeatureKey = (typeof FEATURE_KEYS)[number]

/** `unavailable`: the answer could not be read. It never opens anything. */
export type FeatureState = 'open' | 'closed' | 'unavailable'

type FeatureAnswer = Readonly<{ allowed?: unknown; reason?: unknown }>
export type AccessFeatures = Readonly<Record<string, FeatureAnswer | undefined>>

/**
 * Whether a feature is open to the account the answer is about; `null` is an answer that
 * could not be read. Open only when the answer says so. A backend that leaves a closed
 * feature out of the answer and one that names it `feature_internal` read the same: closed.
 */
export function featureState(access: Readonly<{ features: AccessFeatures }> | null, key: FeatureKey): FeatureState {
  if (!access) return 'unavailable'
  const answer = access.features[key]
  return answer?.allowed === true && answer.reason !== 'feature_internal' ? 'open' : 'closed'
}

/**
 * Whether an answer as received from the network can be read for a feature: it lists features,
 * and the one asked about is either left out (closed) or written as the contract says.
 */
export function featureReadable(access: Readonly<{ features?: unknown }>, key: FeatureKey): boolean {
  if (!access.features || typeof access.features !== 'object') return false
  const answer = (access.features as AccessFeatures)[key]
  return answer === undefined || typeof answer?.allowed === 'boolean'
}
