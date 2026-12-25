import 'server-only'
import { cache } from 'react'
import type { Answer } from './answer'
import { listedOfKind } from './listed-funds'
import { WITHOUT_FIGURES } from './without-figures'
import { answered, askAt, foundBy, inTime, reading, type Found } from './ask'
import { FIGURE_KEYS, figuresOf, SECTORS, type CountriesPair, type CountriesTable, type CountryLatest, type CountryLinks, type CountrySectors, type CountryStudy, type FigureKey, type RealSet } from './countries'
import { readCountriesPair, readCountriesTable, readCountryLatest, readCountryLinks, readCountrySectors, readCountryStudy } from './country-reader'

/** Reads what the pages of countries draw: one request for each answer, however many blocks use it. */

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/
const KIND = 'country'

/** `figure` is null for the backend's own first one. */
const study = cache((id: string, figure: FigureKey | null) => reading<CountryStudy>(KIND, id, figure ? `study?line=${figure}` : 'study', readCountryStudy))
const links = cache((id: string) => reading<CountryLinks>(KIND, id, 'links', readCountryLinks))
/** A block of a page that was found: the backend having none of it is a block that did not load. */
const held = async <T,>(answer: Promise<Answer<T | null>>): Promise<Answer<T>> => { const came = await answer; return came.state === 'ready' && came.data === null ? { state: 'failed' } : came as Answer<T> }

export const countryStudy = (id: string, figure: FigureKey | null): Promise<Answer<CountryStudy>> => held(study(id, figure))
export const countryLinks = (id: string): Promise<Answer<CountryLinks>> => held(links(id))

const values = (query: string) => askAt(`/v1/instruments/values?${query}`, 'backend.country.values')
const ofOne = (id: string, query: string) => values(`instrument=${encodeURIComponent(id)}&${query}`)
const today = () => new Date().toISOString().slice(0, 10)
export const countryLatest = cache((id: string): Promise<Answer<CountryLatest>> => answered(KIND, async () => readCountryLatest(await ofOne(id, `figures=${FIGURE_KEYS.join(',')}&dates=${today()}`))))
/** Null for a country with neither sector. */
export const countrySectors = cache((id: string): Promise<Answer<CountrySectors | null>> => answered(KIND, async () => readCountrySectors(await ofOne(id, `figures=${SECTORS.join(',')}&every=year`))))

/** The first year behind each figure of the table, and how many years are read for two measures: a trail, and a figure some years late. */
const SINCE = 2000, YEARS = 11
const ofAll = (figures: readonly FigureKey[], from: number) => values(`kind=country&figures=${figures.join(',')}&every=year&from=${from}-01-01`)
/** Every country, on one set of figures at a time. Null, as the next, when there is none of it. */
export const countriesTable = cache((set: RealSet): Promise<Answer<CountriesTable | null>> => answered(KIND, async () => { const [sent, listed] = await Promise.all([ofAll(figuresOf(set), SINCE), listedOfKind(KIND)]); return readCountriesTable(sent, set, listed ?? []) }))
export const countriesPair = cache((x: FigureKey, y: FigureKey): Promise<Answer<CountriesPair | null>> => answered(KIND, async () => readCountriesPair(await ofAll([x, y], Number(today().slice(0, 4)) - YEARS), x, y)))

/**
 * Whether the backend has countries at all: until it lists them, the page of all of them waits whole, and nothing is
 * asked. Where the list itself has not come, the table it is about to draw says so.
 */
export const hasCountries = cache(async (set: RealSet): Promise<boolean> => {
  const listed = await listedOfKind(KIND)
  if (listed) return listed.length > 0
  const table = await countriesTable(set)
  return table.state === 'ready' ? table.data !== null : table.state !== 'failed'
})

/**
 * The country of an address, or null when the backend does not know it: a page of ours that waits (`WITHOUT_FIGURES`)
 * is one also when nothing can be read. One without a figure is known.
 */
export const findCountry = cache(async (slug: string): Promise<Found<CountryStudy> | null> => {
  if (!SLUG.test(slug)) return null
  const id = `${KIND}:${slug}`, asked = study(id, null)
  return foundBy(id, asked, await inTime(asked)).catch((error) => { if (WITHOUT_FIGURES.some((row) => row.id === id)) return null; throw error })
})
