import 'server-only'
import { cache } from 'react'
import type { Answer } from './answer'
import { answered, ask, BAND_MS, later, notFound } from './ask'
import { pastDays, TAB_FROM, type IndicatorReleases, type IndicatorStudy } from './indicator'
import { readIndicatorReleases, readIndicatorStudy } from './indicator-reader'
import { listedInstrument } from './listed-funds'

/** Reads what an indicator's page draws, one request for each answer however many blocks use it. */

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/

/** Null for an id the backend does not know, which is no error: it has no page. `on` is a past day. */
const reading = <T,>(end: 'study' | 'releases', read: (payload: unknown, id: string) => T | null) => cache((id: string, on: string | null): Promise<Answer<T | null>> => answered('indicator', async () => {
  let payload: unknown
  try {
    payload = await ask(id, on ? `${end}?known_on=${on}` : end, `backend.indicator.${end}`)
  } catch (error) {
    if (notFound(error)) return null
    throw error
  }
  return read(payload, id)
}))
const study = reading<IndicatorStudy>('study', readIndicatorStudy)
const releases = reading<IndicatorReleases>('releases', readIndicatorReleases)

/** A block of a page that was found. The backend having none of it is about the past day asked for; without one, it did not load. */
const held = async <T,>(read: (id: string, on: string | null) => Promise<Answer<T | null>>, id: string, on: string | null): Promise<Answer<T>> => {
  const came = await read(id, on)
  return came.state === 'ready' && came.data === null ? (on ? { state: 'unkept', day: on } : { state: 'failed' }) : came as Answer<T>
}
export const indicatorStudy = (id: string, on: string | null): Promise<Answer<IndicatorStudy>> => held(study, id, on)
export const indicatorReleases = (id: string, on: string | null): Promise<Answer<IndicatorReleases>> => held(releases, id, on)

export type FoundIndicator = {
  id: string
  name: string
  /** What the band says; null while its figures have not come. */
  study: IndicatorStudy | null
  /** The past days its page offers. Not known until both answers come, and none without them: a day in the address holds all the same. */
  days: readonly string[] | Promise<readonly string[]>
  /** Whether its releases fill a tab of their own. Not known until they come: the tab is there when they do not load. */
  tab: boolean | Promise<boolean>
}

type Came = readonly [Answer<IndicatorStudy | null>, Answer<IndicatorReleases | null>]
const daysOf = ([figures, list]: Came) => (figures.state === 'ready' && figures.data && list.state === 'ready' && list.data ? pastDays(figures.data, list.data) : [])
const fills = (answer: Answer<IndicatorReleases | null>) => (answer.state === 'ready' ? (answer.data?.rows.length ?? 0) >= TAB_FROM : true)

/** The indicator of an address, or null when the backend has none of it. The band waits a little for its figures. */
export const findIndicator = cache(async (slug: string): Promise<FoundIndicator | null> => {
  if (!SLUG.test(slug)) return null
  const id = `macro:${slug}`, asked = [study(id, null), releases(id, null)] as const, wait = later(BAND_MS).then(() => null)
  const [first, list] = await Promise.all([Promise.race([asked[0], wait]), Promise.race([asked[1], wait])])
  const found = (figures: IndicatorStudy | null, name: string): FoundIndicator => ({ id, name, study: figures, days: first && list ? daysOf([first, list]) : Promise.all(asked).then(daysOf), tab: list ? fills(list) : asked[1].then(fills) })
  if (first?.state === 'ready') return first.data && found(first.data, first.data.name)
  // Its figures did not come, or not yet. It has its page all the same when something else knows its name.
  const name = (list?.state === 'ready' ? list.data?.name : null) ?? (await listedInstrument(id))?.name
  if (name) return found(null, name)
  const late = await asked[0]
  if (late.state === 'ready') return late.data && found(late.data, late.data.name)
  // Nobody can say whether there is such a page: it is not one that does not exist.
  throw new Error('The indicator could not be read')
})
