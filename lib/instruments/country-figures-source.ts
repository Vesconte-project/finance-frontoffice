import 'server-only'
import { cache } from 'react'
import type { Answer } from './answer'
import { answered, ask, askAt, notFound, unsupportedMoney } from './ask'
import { comparedOf, NOT_YET, onOneScale, type ByCountry, type Compared, type CountryFigure, type CountryLine, type Known, type LineFigure } from './country-figures'
import { readByCountry, readCountryLine } from './country-figures-reader'
import { today } from './rates-source'

/**
 * Asks for the figures of a country, one request for each, on the past day `known` when there is one. Ready with null where
 * none of the sources has it for the country, and with `NOT_YET` where the backend does not know the figure: its block then
 * keeps saying what it will show, and one that failed says that it did not load.
 */
export const knownOn = (known: string | null) => (known ? `&known_on=${encodeURIComponent(known)}` : '')
/** A past day before the first figures were read has none, and today has. */
export const onDay = <T,>(kind: string, known: string | null, read: () => Promise<T>): Promise<Answer<T>> => {
  let before = false
  return answered(kind, () => read().catch((error) => { before = known !== null && notFound(error); throw error })).then((came) => (before ? { state: 'unkept', day: known! } : came))
}
const onceKnown = <T,>(known: string | null, read: () => Promise<T | null>): Promise<Answer<Known<T>>> =>
  onDay<Known<T>>('country-figures', known, () => read().catch((error) => { if (unsupportedMoney(error)) return NOT_YET; throw error }))

type ReadLine<T> = (payload: unknown, id: string) => T | null
const askLine = <T,>(line: string, read: ReadLine<T>, id: string, known: string | null) => onceKnown(known, async () => read(await ask(id, `study?line=${line}${knownOn(known)}`, 'backend.country.study'), id))
/** A line of `/study` that a backend can be without. */
export const lineOnceKnown = <T,>(line: string, read: ReadLine<T>) => cache((id: string, known: string | null) => askLine(line, read, id, known))

export const countryLine = cache((figure: LineFigure, id: string, known: string | null): Promise<Answer<Known<CountryLine>>> =>
  askLine(figure, (payload, of) => readCountryLine(figure, payload, of), id, known))

/** What homes and companies pay for electricity, on one scale. */
export const electricityOf = cache((id: string, known: string | null) => {
  const both = Promise.all([countryLine('electricity_homes', id, known), countryLine('electricity_companies', id, known)]).then(onOneScale)
  return { homes: both.then(([homes]) => homes), companies: both.then(([, companies]) => companies) }
})

/** One figure in each question: beside one of another rhythm the backend says no period that all countries have. */
const byCountry = cache((figure: CountryFigure, known: string | null): Promise<Answer<Known<ByCountry>>> =>
  onceKnown(known, async () => readByCountry(figure, await askAt(`/v1/instruments/values?kind=country&figures=${figure}&dates=${known ?? today()}${knownOn(known)}`, 'backend.country.values'))))
/** The measures that the backend answers. */
export const comparedCountries = async (figures: readonly CountryFigure[], known: string | null): Promise<Answer<Known<Compared>>> =>
  comparedOf(await Promise.all(figures.map(async (figure) => ({ figure, answer: await byCountry(figure, known) }))))
