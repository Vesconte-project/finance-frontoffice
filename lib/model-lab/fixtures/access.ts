import 'server-only'
import { cookies } from 'next/headers'
import { FEATURE_KEYS, type AccessFeatures } from '../../feature-access'
import { FIXTURE_STATE_COOKIE, parseFixtureState } from './source'

/**
 * The backend's answer on synthetic data, from the preview cookie: an account with every feature
 * open or every feature closed (left out of the answer), a reader with no session once every
 * feature is released, or `null` for an answer that cannot be read. With `plan=free` the features
 * are open and the account has no right to them, as a new account reads them once released.
 */
export async function fixtureAccess(): Promise<{ features: AccessFeatures; session: null } | { released: ReadonlySet<string> } | null> {
  const { access, plan } = parseFixtureState((await cookies()).get(FIXTURE_STATE_COOKIE)?.value)
  if (access === 'unreadable') return null
  if (access === 'signed-out') return { released: new Set(FEATURE_KEYS) }
  if (access === 'closed') return { features: {}, session: null }
  const answer = plan === 'free' ? { allowed: false, reason: 'entitlement_required' } : { allowed: true, reason: 'authorized' }
  return { features: Object.fromEntries(FEATURE_KEYS.map((key) => [key, answer])), session: null }
}
