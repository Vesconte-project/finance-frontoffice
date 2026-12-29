import 'server-only'
import { cache } from 'react'
import type { ModelLabError, Viewer } from './contract'
import type { FixtureState } from './fixtures/source'
import { LAB_BASE } from './ia'
import { notOpenYet, type ModelLabMode } from './mode'
import type { LabRemovals } from './removals'
import { openModelLab } from './server'
import type { ModelLabSource } from './source'
import { toModelLabError } from './backend-source'
import { requireSurface } from '../surface-access'

export type LabContext = Readonly<{
  mode: ModelLabMode
  source: ModelLabSource
  viewer: Viewer
  fixtureState: FixtureState | null
}>

/**
 * One source and one viewer per request, shared by the layout and the page. All of the Lab and
 * the alerts inbox read through here, so they follow the Lab's feature: closed is the site's 404,
 * and a layout that catches an error lets that one through (`unstable_rethrow`).
 *
 * A page asks before it returns anything (`tests/surfaces.test.ts`). Next draws a page beside
 * its layout, not after it: what a page returned before asking would be sent, unseen, inside the
 * 404 of a reader it is closed to.
 */
export const labContext = cache(async (): Promise<LabContext> => {
  const opened = await openModelLab(await requireSurface(LAB_BASE))
  let viewer: Viewer
  try {
    viewer = await opened.source.viewer()
  } catch (error) {
    throw notOpenYet(toModelLabError(error))
  }
  return { mode: opened.mode, source: opened.source, viewer, fixtureState: opened.fixtureState }
})

/** What the Lab deleted and can delete, read once per request. No page waits for it: what it decides is drawn when it comes, or not at all. */
export const readLabRemovals = cache(async (): Promise<Loaded<LabRemovals>> => {
  const { source } = await labContext()
  return load(() => source.removals())
})

export type Loaded<T> = Readonly<{ ok: true; data: T }> | Readonly<{ ok: false; error: ModelLabError }>

/** Runs a read and turns a Model Lab failure into a value the page can show. */
export async function load<T>(read: () => Promise<T>): Promise<Loaded<T>> {
  try {
    return { ok: true, data: await read() }
  } catch (error) {
    return { ok: false, error: toModelLabError(error) }
  }
}
