import type { CompaniesIn, CompanyAsk, CompanyPage } from './country-companies'
import type { IndicatorSources } from './indicator'

/**
 * The listed property companies of a country: those of the real estate sector, which is all that an answer says of what a
 * company does. It has owners, developers, agents and funds of property, funds that lend on it too; builders of homes
 * and banks are of other sectors. Every word about them is here.
 */
export const PROPERTY_SECTOR = 'Real Estate'
export type PropertyCompanies = {
  /** All that are based in the country, and those of them without a known sector. */
  companies: number
  unplaced: number
  sources: IndicatorSources
  /** Null where none is of the sector. */
  opened: { ask: CompanyAsk; list: CompanyPage } | null
}
/** Null where the backend does not have the companies of the country, which says nothing of how many there are. */
export const propertyOf = (came: CompaniesIn | null): PropertyCompanies | null => came && {
  companies: came.companies, unplaced: came.sectors.find(({ name }) => name === null)?.companies ?? 0, sources: came.sources, opened: came.list.count ? { ask: came.opens, list: came.list } : null,
}

const many = (count: number) => count.toLocaleString('en-US')
/** Which companies these are, and what the list cannot say. */
export const propertyNote = ({ unplaced }: Pick<PropertyCompanies, 'unplaced'>, returns: boolean): string => [
  'Owners, developers, agents and property funds, some of which lend. Home builders and banks are in other sectors.',
  ...(returns ? ['Returns include dividends.'] : []),
  ...(unplaced ? [`${many(unplaced)} other ${unplaced === 1 ? 'company' : 'companies'} based here ${unplaced === 1 ? 'has' : 'have'} no known sector.`] : []),
].join(' ')
/** From a backend without the companies of the country: that says nothing of whether there are any. */
export const UNKNOWN_HERE = { reason: 'Not available', why: 'Which listed companies are based here is not known.' }
/** Why there is none: a company without a known sector could be one. */
export function whyNoProperty({ companies, unplaced }: Pick<PropertyCompanies, 'companies' | 'unplaced'>): string {
  if (!companies) return 'No listed company based here is known.'
  if (companies === 1) return `The one listed company based here ${unplaced ? 'has no known sector' : 'is in another sector'}.`
  return unplaced ? `None of the ${many(companies)} listed companies based here is known to be in real estate. ${many(unplaced)} ${unplaced === 1 ? 'has' : 'have'} no known sector.` : `All ${many(companies)} listed companies based here are in other sectors.`
}
