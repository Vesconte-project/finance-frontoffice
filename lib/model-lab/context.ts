import 'server-only'
import { cache } from 'react'
import type { ModelLabError, Viewer } from './contract'
import type { FixtureState } from './fixtures/source'
import { notOpenYet, type ModelLabMode } from './mode'
import { openModelLab } from './server'
import type { ModelLabSource } from './source'
import { toModelLabError } from './backend-source'

export type LabContext = Readonly<{
  mode: ModelLabMode
  source: ModelLabSource
  viewer: Viewer
  fixtureState: FixtureState | null
}>

/** One source and one viewer per request, shared by the layout and the page. */
export const labContext = cache(async (): Promise<LabContext> => {
  const opened = await openModelLab()
  let viewer: Viewer
  try {
    viewer = await opened.source.viewer()
  } catch (error) {
    throw notOpenYet(toModelLabError(error))
  }
  return { mode: opened.mode, source: opened.source, viewer, fixtureState: opened.fixtureState }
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
