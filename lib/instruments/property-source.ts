import 'server-only'
import { cache } from 'react'
import type { Answer } from './answer'
import { ask } from './ask'
import { knownOn, lineOnceKnown, onDay } from './country-figures-source'
import { PROPERTY_LINES, readCommercialPrices, readHomePrices, readHomesAndIncomes, readLoanRates, readLoansAgreed } from './property-reader'

/**
 * Reads what the Property tab of a country draws, one request for each block, on the past day `known` when there is one.
 * Ready with null where none of the sources used here has it for the country. A backend that does not know the question is one that failed:
 * the block then says that it did not load, and never that there are no figures.
 */
const lineOf = <T,>(line: string, read: (payload: unknown, id: string) => T | null) => cache((id: string, known: string | null): Promise<Answer<T | null>> =>
  onDay('property', known, async () => read(await ask(id, `study?line=${line}${knownOn(known)}`, 'backend.property.study'), id)))

export const homePrices = lineOf(PROPERTY_LINES.prices, readHomePrices)
export const loanRates = lineOf(PROPERTY_LINES.rates, readLoanRates)
export const homesAndIncomes = lineOf(PROPERTY_LINES.incomes, readHomesAndIncomes)
export const loansAgreed = lineOf(PROPERTY_LINES.loans, readLoansAgreed)
export const commercialPrices = lineOnceKnown(PROPERTY_LINES.commercial, readCommercialPrices)
