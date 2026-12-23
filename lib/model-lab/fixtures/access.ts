import 'server-only'
import { cookies } from 'next/headers'
import { FEATURE_KEYS, type AccessFeatures } from '../../feature-access'
import { FIXTURE_STATE_COOKIE, parseFixtureState } from './source'

/**
 * The access answer on synthetic data, from the preview cookie: every feature open, every
 * feature closed (left out of the answer), or `null` for an answer that cannot be read.
 */
export async function fixtureFeatures(): Promise<AccessFeatures | null> {
  const { access } = parseFixtureState((await cookies()).get(FIXTURE_STATE_COOKIE)?.value)
  if (access === 'unreadable') return null
  if (access === 'closed') return {}
  return Object.fromEntries(FEATURE_KEYS.map((key) => [key, { allowed: true, reason: 'authorized' }]))
}
