import 'server-only'
import { cookies } from 'next/headers'
import { BackendSource } from './backend-source'
import { ModelLabError } from './contract'
import { FIXTURE_STATE_COOKIE, FixtureSource, fixtureWorldName, parseFixtureState, worldNamed, type FixtureState } from './fixtures/source'
import { modelLabMode, type ModelLabMode } from './mode'
import type { ModelLabSource } from './source'
import type { PlatformSession } from '../platform-server'

export type Opened = Readonly<{ mode: ModelLabMode; source: ModelLabSource; fixtureState: FixtureState | null }>

/**
 * The source for this request, on the session `lib/surface-access.ts` found open: the Lab has no
 * other way in, so without one there is nothing to read from.
 */
export async function openModelLab(session: PlatformSession | null): Promise<Opened> {
  const mode = modelLabMode()
  if (mode === 'fixtures') {
    const raw = (await cookies()).get(FIXTURE_STATE_COOKIE)?.value
    const state = parseFixtureState(raw)
    // `world=<name>` in the same cookie picks a world of its own (one per e2e spec); none, the shared one.
    return { mode, source: new FixtureSource(state, worldNamed(fixtureWorldName(raw))), fixtureState: state }
  }
  if (!session) throw new ModelLabError('unavailable')
  return { mode, source: BackendSource.open(session), fixtureState: null }
}
