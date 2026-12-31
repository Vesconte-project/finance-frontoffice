import 'server-only'
import { cache } from 'react'
import { ready, type Answer } from './answer'
import { listedOfKind } from './listed-funds'
import { countryOf, tiesOf } from './ties-source'
import { answered, ask, askAt, foundBy, inTime, reading, refused, unlessUnknown, unsupportedMoney, type Found } from './ask'
import { COUNTRIES_MONEY, FIGURE_KEYS, FIGURES, figuresOf, SECTORS, type CountriesMarket, type CountriesPair, type CountryMarket, type CountriesTable, type CountryLatest, type CountrySectors, type CountryStudy, type FigureKey, type RealSet, type YieldsByCountry } from './countries'
import type { CompaniesAbove } from './above-bonds'
import { FIRST_PAGE, askWords, type CompaniesIn, type CompanyAsk, type CompanyPage, type CountryCompanies, type ListSet, overviewOf, type MapRow } from './country-companies'
import { readCompaniesAbove, readCompaniesIn, readCompanyPage, readCountryCompanies } from './country-companies-reader'
import { NOBODY_AROUND, readCountriesMarket, readCountryMarket, readCountryRelated, UNPRICED } from './country-market-reader'
import { readCountriesPair, readCountriesTable, readCountryLatest, readCountrySectors, readCountryStudy, readYieldsByCountry } from './country-reader'
import { INSTRUMENT_KINDS } from './kinds'
import type { MarketRelated } from './markets'
import { PERIODS } from './moving-reader'
import { monthsBefore, today } from './rates-source'

/** Reads what the pages of countries draw: one request for each answer, however many blocks use it. */

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/
const KIND = 'country'

/** The figure a backend can be without: the site can be live before it. The rest is then asked for alone. */
const NEWEST: FigureKey = 'ten_year_yield'
const knownOf = <T,>(figures: readonly FigureKey[], asks: (figures: readonly FigureKey[]) => Promise<T>): Promise<T> => asks(figures).catch((error) => { if (figures.includes(NEWEST) && unsupportedMoney(error)) return asks(figures.filter((key) => key !== NEWEST)); throw error })

/** `figure` is null for the backend's own first one. */
const study = cache((id: string, figure: FigureKey | null) => reading<CountryStudy>(KIND, id, figure ? `study?line=${figure}` : 'study', readCountryStudy, { none: (error) => figure === NEWEST && unsupportedMoney(error) }))
/** A block of a page that was found: the backend having none of it is a block that did not load. */
const held = async <T,>(answer: Promise<Answer<T | null>>): Promise<Answer<T>> => { const came = await answer; return came.state === 'ready' && came.data === null ? { state: 'failed' } : came as Answer<T> }

export async function countryStudy(id: string, figure: FigureKey | null): Promise<Answer<CountryStudy>> {
  const came = await study(id, figure)
  if (figure !== NEWEST || came.state !== 'ready' || came.data) return held(Promise.resolve(came))
  // It can be chosen before the country has said which figures it has: this one it has not.
  const own = await held(study(id, null)), { label, title = label } = FIGURES[figure]
  return own.state === 'ready' ? ready({ ...own.data, figure, title, line: INSTRUMENT_KINDS.country.label, counts: '', note: null, value: null, change: null, view: null, sources: [], opens: null }) : own
}
export const countryLinks = tiesOf

const values = (query: string) => askAt(`/v1/instruments/values?${query}`, 'backend.country.values')
const ofOne = (id: string, query: string) => values(`instrument=${encodeURIComponent(id)}&${query}`)
export const countryLatest = cache((id: string): Promise<Answer<CountryLatest>> => answered(KIND, async () => readCountryLatest(await knownOf(FIGURE_KEYS, (figures) => ofOne(id, `figures=${figures.join(',')}&dates=${today()}`)))))
/** Null for a country with neither sector. */
export const countrySectors = cache((id: string): Promise<Answer<CountrySectors | null>> => answered(KIND, async () => readCountrySectors(await ofOne(id, `figures=${SECTORS.join(',')}&every=year`))))

/** The first year behind each figure of the table, and how many years are read for two measures: a trail, and a figure some years late. */
const SINCE = 2000, YEARS = 11
const ofAll = (figures: readonly FigureKey[], from: number) => values(`kind=country&figures=${figures.join(',')}&every=year&from=${from}-01-01`)
/** Every country, on one set of figures at a time. Null, as the next, when there is none of it. */
export const countriesTable = cache((set: RealSet): Promise<Answer<CountriesTable | null>> => answered(KIND, async () => { const [sent, listed] = await Promise.all([knownOf(figuresOf(set), (figures) => ofAll(figures, SINCE)).catch(unlessUnknown), listedOfKind(KIND)]); return sent === null ? null : readCountriesTable(sent, set, listed ?? []) }))
export const countriesPair = cache((x: FigureKey, y: FigureKey): Promise<Answer<CountriesPair | null>> => answered(KIND, async () => { const sent = await ofAll([x, y], Number(today().slice(0, 4)) - YEARS).catch(unlessUnknown); return sent === null ? null : readCountriesPair(sent, x, y) }))

/** A figure of a month comes weeks after it, and from one place months after another. */
const MONTHS_BACK = 5
const yields = cache((): Promise<Answer<{ sent: unknown } | null>> => answered(KIND, async () => {
  const sent = await values(`kind=country&figures=${NEWEST}&every=month&from=${monthsBefore(today(), MONTHS_BACK)}`).catch(unlessUnknown)
  return sent === null ? null : { sent }
}))
/** What each government pays for ten years, for the page of the bonds of one. Its country is not marked where several share the bonds, or where nobody can say. */
export const yieldsByCountry = cache(async (id: string): Promise<Answer<YieldsByCountry | null>> => {
  const [came, own] = await Promise.all([yields(), countryOf(id)])
  return came.state === 'ready' ? answered(KIND, async () => (came.data ? readYieldsByCountry(came.data.sent, own) : null)) : came
})
/** The figures two countries can be compared on: all, but the newest where the backend is known to be without it. */
export async function comparedFigures(): Promise<readonly FigureKey[]> {
  const came = await inTime(yields())
  return came?.state === 'ready' && !came.data ? FIGURE_KEYS.filter((key) => key !== NEWEST) : FIGURE_KEYS
}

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

/* ---------- Companies ---------- */

/**
 * The companies based in a country: one request for every block that is drawn from them, on both tabs. There is no past of them, so a page of another day says so.
 * `money` is null for dollars, which is also what they are in where the backend does not count in it. Null where there are none, and from a backend that does not know the question.
 */
export const countryCompanies = cache(async (id: string, on: string | null, money: string | null): Promise<Answer<CountryCompanies | null>> => (on ? { state: 'unkept', day: on } : answered(KIND, () => ofMarkets(money, null, async (counted) =>
  readCountryCompanies(await ask(id, `market-companies${counted ? `?currency=${counted}` : ''}`, 'backend.country.companies'), id, counted)))))
/** The same with only what the overview draws of each company, so that no more is sent to the browser. */
export async function companiesInBrief(...asked: Parameters<typeof countryCompanies>): Promise<Answer<CountryCompanies<MapRow> | null>> {
  const came = await countryCompanies(...asked)
  return came.state === 'ready' && came.data ? { ...came, data: overviewOf(came.data) } : came
}
/** A list of its own: of one sector, by its own name, or of those without one, and of those listed in the country; the country is counted in the same answer. Null from a backend that does not know the question. */
export const countryCompaniesIn = cache(async (id: string, on: string | null, money: string | null, sector: string | null, set: ListSet = 'based'): Promise<Answer<CompaniesIn | null>> => (on ? { state: 'unkept', day: on } : answered(KIND, () => ofMarkets(money, null, async (currency) => {
  const opens: CompanyAsk = { ...FIRST_PAGE, set, sector, currency }
  return readCompaniesIn(await ask(id, `market-companies?${askWords(opens)}`, 'backend.country.companies'), id, opens)
}))))
/** The companies beside one maturity of a government's bonds: one request for the blocks of both. Null as above. */
export const companiesAbove = cache(async (id: string, on: string | null, line: string): Promise<Answer<CompaniesAbove | null>> => (on ? { state: 'unkept', day: on } : answered(KIND, async () => {
  const sent = await ask(id, `market-companies?over=${line}&sort=dividendYield`, 'backend.yields.companies').catch(unlessUnknown)
  return sent === null ? null : readCompaniesAbove(sent, id, line)
})))
/** One page of their list, for the site's own route. Errors go out as they came. */
export const companyPage = async (id: string, asked: CompanyAsk): Promise<CompanyPage> => readCompanyPage(await ask(id, `market-companies?${askWords(asked)}`, 'backend.country.companies'), id, asked)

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
