import 'server-only'
import { cache } from 'react'
import type { Answer } from './answer'
import { ask } from './ask'
import { knownOn, lineOnceKnown, onDay } from './country-figures-source'
import { PROPERTY_LINES, readAveragePrice, readCommercialPrices, readHomePrices, readHomesAndIncomes, readLoanRates, readLoansAgreed, readLoanTypes } from './property-reader'

/**
 * Reads what the Property tab of a country draws, one request for each block, on the past day `known` when there is one.
 * Ready with null where none of the sources used here has it for the country. The backend has long known the four lines of homes: one that does
 * not know the question is one that failed, and the block says that it did not load. Commercial property, the types of loans and the average price are newer, so each is ready with `NOT_YET` then.
 */
const lineOf = <T,>(line: string, read: (payload: unknown, id: string) => T | null) => cache((id: string, known: string | null): Promise<Answer<T | null>> =>
  onDay('property', known, async () => read(await ask(id, `study?line=${line}${knownOn(known)}`, 'backend.property.study'), id)))

export const homePrices = lineOf(PROPERTY_LINES.prices, readHomePrices)
export const loanRates = lineOf(PROPERTY_LINES.rates, readLoanRates)
export const homesAndIncomes = lineOf(PROPERTY_LINES.incomes, readHomesAndIncomes)
export const loansAgreed = lineOf(PROPERTY_LINES.loans, readLoansAgreed)
export const loanTypes = lineOnceKnown(PROPERTY_LINES.types, readLoanTypes)
export const averagePrice = lineOnceKnown(PROPERTY_LINES.average, readAveragePrice)
export const commercialPrices = lineOnceKnown(PROPERTY_LINES.commercial, readCommercialPrices)
