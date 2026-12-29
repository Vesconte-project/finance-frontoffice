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
  if (mode === 'fixtures') return { mode, ...(await fixtures()) }
  if (!session) throw new ModelLabError('unavailable')
  return { mode, source: BackendSource.open(session), fixtureState: null }
}

/** The made-up world this request reads, by its preview cookie. */
async function fixtures() {
  const raw = (await cookies()).get(FIXTURE_STATE_COOKIE)?.value
  const fixtureState = parseFixtureState(raw)
  // `world=<name>` in the same cookie picks a world of its own (one per e2e spec); none, the shared one.
  return { source: new FixtureSource(fixtureState, worldNamed(fixtureWorldName(raw))), fixtureState }
}

/** On fixtures, that world's own answer to a delete or an undo of the Lab; null for a request that is not the Lab's. */
export const answerFixtureRemoval = async (path: readonly string[], body: unknown) => (await fixtures()).source.answerRemoval(path, body)
