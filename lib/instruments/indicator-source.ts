import 'server-only'
import { cache } from 'react'
import type { Answer } from './answer'
import type { CountryLinks } from './countries'
import { readCountryLinks } from './country-reader'
import { foundBy, inTime, reading, type Found } from './ask'
import { pastDays, TAB_FROM, type IndicatorReleases, type IndicatorStudy } from './indicator'
import { readIndicatorReleases, readIndicatorStudy } from './indicator-reader'

/** Reads what an indicator's page draws, one request for each answer however many blocks use it. */

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/

/** `on` is a past day. */
const readOn = <T,>(end: 'study' | 'releases', read: (payload: unknown, id: string) => T | null) => cache((id: string, on: string | null) => reading('indicator', id, on ? `${end}?known_on=${on}` : end, read))
const study = readOn<IndicatorStudy>('study', readIndicatorStudy)
const releases = readOn<IndicatorReleases>('releases', readIndicatorReleases)

/** A block of a page that was found. The backend having none of it is about the past day asked for; without one, it did not load. */
const held = async <T,>(read: (id: string, on: string | null) => Promise<Answer<T | null>>, id: string, on: string | null): Promise<Answer<T>> => {
  const came = await read(id, on)
  return came.state === 'ready' && came.data === null ? (on ? { state: 'unkept', day: on } : { state: 'failed' }) : came as Answer<T>
}
export const indicatorStudy = (id: string, on: string | null): Promise<Answer<IndicatorStudy>> => held(study, id, on)
export const indicatorReleases = (id: string, on: string | null): Promise<Answer<IndicatorReleases>> => held(releases, id, on)

/** The country its figures are of; none for one of many countries. The same on any past day. */
const links = cache((id: string) => reading<CountryLinks>('indicator', id, 'links', readCountryLinks))
export const indicatorLinks = (id: string): Promise<Answer<CountryLinks>> => held(links, id, null)

export type FoundIndicator = Found<IndicatorStudy> & {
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
  const id = `macro:${slug}`, asked = [study(id, null), releases(id, null)] as const
  const [first, list] = await Promise.all([inTime(asked[0]), inTime(asked[1])])
  const found = await foundBy(id, asked[0], first, list?.state === 'ready' ? list.data?.name : undefined)
  return found && { ...found, days: first && list ? daysOf([first, list]) : Promise.all(asked).then(daysOf), tab: list ? fills(list) : asked[1].then(fills) }
})
