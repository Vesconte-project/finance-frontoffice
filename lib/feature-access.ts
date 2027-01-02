/**
 * What the backend's access answer says about one feature, for the pages and routes
 * `lib/surfaces.ts` ties to it and for the parts of a page that follow one (`openFeatures`). The
 * state of a feature lives only in the backend's catalogue (finance-backend
 * `app/platform_features.py`): moving it from `internal` to `released` opens it here with no
 * change on the site.
 */

/** The keys of the backend's feature catalogue, as `GET /v1/accounts/{id}/access` names them. */
export const FEATURE_KEYS = [
  'ai.connector', 'assistant.chat', 'assistant.jumps', 'atlas.pro', 'companies.figures', 'model_lab.kept_models', 'model_lab.prepared_tests', 'rankings.read', 'research.ai',
] as const
export type FeatureKey = (typeof FEATURE_KEYS)[number]

/**
 * The features that need no account once released (`access=PUBLIC` in the catalogue; the backend's
 * list of released features does not say which). Until then they are closed like any other.
 */
export const OPEN_WITHOUT_ACCOUNT: ReadonlySet<FeatureKey> = new Set<FeatureKey>(['assistant.jumps', 'companies.figures'])

/**
 * - `open`: the account may use it.
 * - `locked`: the feature is open, and the account has no right to it now: its plan, its billing
 *   or its quota. The pages exist and say what is missing; the backend refuses each paid request.
 * - `closed`: for this account the feature does not exist.
 * - `unavailable`: the answer could not be read. It never opens anything.
 */
export type FeatureState = 'open' | 'locked' | 'closed' | 'unavailable'

type FeatureAnswer = Readonly<{ allowed?: unknown; reason?: unknown }>
export type AccessFeatures = Readonly<Record<string, FeatureAnswer | undefined>>

/** The backend's reasons that close a feature whatever the account pays (`AccessDecision.closed`). */
const CLOSED: ReadonlySet<unknown> = new Set(['feature_qa', 'feature_internal'])

/**
 * What a feature is to the account the answer is about; `null` is an answer that could not be
 * read. The backend decides the feature's state before the account's plan. So a refusal for any
 * reason but those in `CLOSED` is about the account, and the feature itself is open. A backend
 * that leaves a closed feature out of the answer and one that names it with its reason read the
 * same: closed.
 */
export function featureState(access: Readonly<{ features: AccessFeatures }> | null, key: FeatureKey): FeatureState {
  if (!access) return 'unavailable'
  const answer = access.features[key]
  if (!answer || CLOSED.has(answer.reason)) return 'closed'
  if (answer.allowed === true) return 'open'
  return answer.allowed === false && typeof answer.reason === 'string' ? 'locked' : 'closed'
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
