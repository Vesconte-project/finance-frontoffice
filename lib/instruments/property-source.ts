import 'server-only'
import { cache } from 'react'
import type { Answer } from './answer'
import { answered, ask, askAt, notFound } from './ask'
import type { PricesByCountry } from './property'
import { PROPERTY_LINES, readHomePrices, readHomesAndIncomes, readLoanRates, readLoansAgreed, readPricesByCountry, TEN_YEARS } from './property-reader'
import { today } from './rates-source'

/**
 * Reads what the Property tab of a country draws, one request for each block, on the past day `known` when there is one.
 * Ready with null where none of the sources used here has it for the country. A backend that does not know the question is one that failed:
 * the block then says that it did not load, and never that there are no figures.
 */
const KIND = 'property'
const then = (known: string | null) => (known ? `&known_on=${encodeURIComponent(known)}` : '')
/** A past day before the first figures were read has none, and today has. */
const onDay = <T,>(known: string | null, read: () => Promise<T | null>): Promise<Answer<T | null>> => {
  let before = false
  return answered(KIND, () => read().catch((error) => { before = known !== null && notFound(error); throw error })).then((came) => (before ? { state: 'unkept', day: known! } : came))
}
const lineOf = <T,>(line: string, read: (payload: unknown, id: string) => T | null) => cache((id: string, known: string | null): Promise<Answer<T | null>> =>
  onDay(known, async () => read(await ask(id, `study?line=${line}${then(known)}`, 'backend.property.study'), id)))

export const homePrices = lineOf(PROPERTY_LINES.prices, readHomePrices)
export const loanRates = lineOf(PROPERTY_LINES.rates, readLoanRates)
export const homesAndIncomes = lineOf(PROPERTY_LINES.incomes, readHomesAndIncomes)
export const loansAgreed = lineOf(PROPERTY_LINES.loans, readLoansAgreed)
/** Asked for alone: beside another figure the backend says no quarter that all of them have. */
export const pricesByCountry = cache((known: string | null): Promise<Answer<PricesByCountry | null>> => onDay(known, async () =>
  readPricesByCountry(await askAt(`/v1/instruments/values?kind=country&figures=${TEN_YEARS}&dates=${known ?? today()}${then(known)}`, 'backend.property.values'))))
