import 'server-only'
import { cookies } from 'next/headers'
import type { AccessFeatures, FeatureKey } from '../../feature-access'
import { FIXTURE_STATE_COOKIE, parseFixtureState } from './source'

/** What `access` in the preview cookie opens or closes: the Model Lab, the companies page, the picks and the atlas. */
const SITE_KEYS: readonly FeatureKey[] = ['atlas.pro', 'companies.figures', 'rankings.read', 'research.ai']
/** What `qa` opens or closes, apart from the others. */
const QA_KEYS: readonly FeatureKey[] = ['ai.connector', 'assistant.chat', 'assistant.jumps', 'model_lab.kept_models', 'model_lab.prepared_tests']

/** The features of a plan. The others ask for an account at most. */
const PLAN_KEYS: readonly FeatureKey[] = ['atlas.pro', 'model_lab.kept_models', 'model_lab.prepared_tests', 'rankings.read', 'research.ai']

const read = async () => parseFixtureState((await cookies()).get(FIXTURE_STATE_COOKIE)?.value)
const AUTHORIZED = { allowed: true, reason: 'authorized' }
/** The backend's answer for a feature that asks for no plan. */
const ANY_ACCOUNT = { allowed: true, reason: 'account_access' }

/**
 * The backend's answer on synthetic data, from the preview cookie: an account with the features
 * open or closed (left out of the answer), a reader with no session once they are released, or
 * `null` for an answer that cannot be read. With `plan=free` the features are open and the
 * account has no right to those of a plan, as a new account reads them once released.
 *
 * As in the backend's catalogue, a prepared test and a kept model are never open where the Model Lab is closed.
 */
export async function fixtureAccess(): Promise<{ features: AccessFeatures; session: null } | { released: ReadonlySet<string> } | null> {
  const { access, plan, qa } = await read()
  if (access === 'unreadable') return null
  const open = [...(access === 'closed' ? [] : SITE_KEYS), ...(qa === 'closed' ? [] : QA_KEYS)]
    .filter((key) => !key.startsWith('model_lab.') || access !== 'closed')
  if (access === 'signed-out') return { released: new Set(open) }
  const planned = plan === 'free' ? { allowed: false, reason: 'entitlement_required' } : AUTHORIZED
  return { features: Object.fromEntries(open.map((key) => [key, PLAN_KEYS.includes(key) ? planned : ANY_ACCOUNT])), session: null }
}

/**
 * The backend's list of released features on synthetic data. A reader with no session only ever
 * gets a released feature; for an account, `qa=open` is a feature open to that account and to few
 * others, and `qa=released` one that is open to everyone.
 */
export async function fixtureReleased(): Promise<ReadonlySet<string> | null> {
  const answer = await fixtureAccess()
  if (!answer) return null
  if ('released' in answer) return answer.released
  const { qa } = await read()
  return new Set(qa === 'released' ? QA_KEYS.filter((key) => key in answer.features) : [])
}
