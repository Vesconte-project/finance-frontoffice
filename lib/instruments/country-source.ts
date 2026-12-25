import 'server-only'
import { cache } from 'react'
import type { Answer } from './answer'
import { listedOfKind } from './listed-funds'
import { answered, ask, askAt, foundBy, inTime, notFound, reading, refused, unsupportedMoney, type Found } from './ask'
import { COUNTRIES_MONEY, FIGURE_KEYS, figuresOf, SECTORS, type CountriesMarket, type CountriesPair, type CountryMarket, type CountriesTable, type CountryLatest, type CountryLinks, type CountrySectors, type CountryStudy, type FigureKey, type RealSet } from './countries'
import { NOBODY_AROUND, readCountriesMarket, readCountryMarket, readCountryRelated, UNPRICED } from './country-market-reader'
import { readCountriesPair, readCountriesTable, readCountryLatest, readCountryLinks, readCountrySectors, readCountryStudy } from './country-reader'
import type { MarketRelated } from './markets'
import { PERIODS } from './moving-reader'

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

/** Null where the backend does not know the question, which is no failure: the site can be live before it. */
const unlessUnknown = (error: unknown): null => { if (notFound(error) || unsupportedMoney(error)) return null; throw error }

/** The first year behind each figure of the table, and how many years are read for two measures: a trail, and a figure some years late. */
const SINCE = 2000, YEARS = 11
const ofAll = (figures: readonly FigureKey[], from: number) => values(`kind=country&figures=${figures.join(',')}&every=year&from=${from}-01-01`)
/** Every country, on one set of figures at a time. Null, as the next, when there is none of it. */
export const countriesTable = cache((set: RealSet): Promise<Answer<CountriesTable | null>> => answered(KIND, async () => { const [sent, listed] = await Promise.all([ofAll(figuresOf(set), SINCE).catch(unlessUnknown), listedOfKind(KIND)]); return sent === null ? null : readCountriesTable(sent, set, listed ?? []) }))
export const countriesPair = cache((x: FigureKey, y: FigureKey): Promise<Answer<CountriesPair | null>> => answered(KIND, async () => { const sent = await ofAll([x, y], Number(today().slice(0, 4)) - YEARS).catch(unlessUnknown); return sent === null ? null : readCountriesPair(sent, x, y) }))

/* ---------- Stock markets ---------- */

/**
 * Read in the reader's money, or in the first one where the backend does not count in it: what is read says which.
 */
async function ofMarkets<T, Money extends string | null>(money: Money, first: Money, read: (money: Money) => Promise<T>): Promise<T | null> {
  try { return await read(money) } catch (error) { return money !== first && unsupportedMoney(error) ? read(first).catch(unlessUnknown) : unlessUnknown(error) }
}
/** The backend refuses to work out figures from prices that are not right. That is a market without figures now, and no failure. */
const priced = async <T,>(without: T, read: Promise<T>): Promise<T> => { try { return await read } catch (error) { if (refused(error)) return without; throw error } }
/** `money` is null for the one of the market itself. */
export const countryMarket = cache((id: string, money: string | null): Promise<Answer<CountryMarket | null>> => answered(KIND, () => priced(UNPRICED, ofMarkets(money, null, async (counted) =>
  readCountryMarket(await ask(id, `study?line=market${counted ? `&currency=${counted}` : ''}`, 'backend.country.market'), id, counted)))))
export const countryRelated = cache((id: string, money: string | null): Promise<Answer<MarketRelated | null>> => answered(KIND, () => priced(NOBODY_AROUND, ofMarkets(money, null, async (counted) =>
  readCountryRelated(await ask(id, `related${counted ? `?currency=${counted}` : ''}`, 'backend.country.related'), id, counted)))))
/** The change of every market, with the output and the people that size a country on the map. */
export const countriesMarket = cache((money: string): Promise<Answer<CountriesMarket | null>> => answered(KIND, () => ofMarkets(money, COUNTRIES_MONEY, async (counted) => {
  const [sent, listed] = await Promise.all([values(`kind=country&figures=${Object.keys(PERIODS).join(',')},output,population&dates=${today()}&currency=${counted}`), listedOfKind(KIND)])
  return readCountriesMarket(sent, counted, listed ?? [])
})))

/**
 * Whether the backend has countries at all: until it lists them, the page of all of them waits whole, and nothing is
 * asked. Where the list itself has not come, only an answer can say that there is none: after one that failed, each
 * block says that it did not load.
 */
export const hasCountries = cache(async (): Promise<boolean> => {
  const listed = await listedOfKind(KIND)
  if (listed) return listed.length > 0
  const table = await countriesTable('Economy')
  return table.state !== 'ready' || table.data !== null
})

/** The country of an address, or null when the backend does not know it. One without a figure is known. Throws when nobody can say. */
export const findCountry = cache(async (slug: string): Promise<Found<CountryStudy> | null> => {
  if (!SLUG.test(slug)) return null
  const id = `${KIND}:${slug}`, asked = study(id, null)
  return foundBy(id, asked, await inTime(asked))
})
