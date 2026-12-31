import { daysWords, type CompaniesIn, type CompanyAsk, type CompanyPage } from './country-companies'
import type { IndicatorSources } from './indicator'
import type { InstrumentDate } from './view'

/**
 * The listed property companies of a country: those of the real estate sector, which is all that an answer says of what a
 * company does. It has owners, developers, agents and funds of property, funds that lend on it too; builders of homes
 * and banks are of other sectors. Every word about them is here.
 */
export const PROPERTY_SECTOR = 'Real Estate'
export type PropertyCompanies = {
  /** Nine in ten of the market values of the country are of this day or a later one. */
  on: InstrumentDate | null
  /** All that are based in the country, and those of them without a known sector. */
  companies: number
  unplaced: number
  sources: IndicatorSources
  /** Null where none is of the sector. */
  opened: { ask: CompanyAsk; list: CompanyPage } | null
}
export function propertyOf(came: CompaniesIn | null): PropertyCompanies {
  if (!came) return { on: null, companies: 0, unplaced: 0, sources: [], opened: null }
  const { on, companies, sectors, sources, opens, list } = came
  return { on, companies, unplaced: sectors.find(({ name }) => name === null)?.companies ?? 0, sources, opened: opens ? { ask: opens, list } : null }
}

const many = (count: number) => count.toLocaleString('en-US')
/** Which companies these are, and what the list cannot say. */
export const propertyNote = ({ on, unplaced }: Pick<PropertyCompanies, 'on' | 'unplaced'>): string => [
  'Owners, developers, agents and property funds, some of which lend. Home builders and banks are in other sectors. Returns include dividends.',
  ...(unplaced ? [`${many(unplaced)} other ${unplaced === 1 ? 'company' : 'companies'} based here ${unplaced === 1 ? 'has' : 'have'} no known sector.`] : []),
  ...(on ? [`${daysWords(on)}.`] : []),
].join(' ')
/** Why there is none: a company without a known sector could be one. */
export function whyNoProperty({ companies, unplaced }: Pick<PropertyCompanies, 'companies' | 'unplaced'>): string {
  if (!companies) return 'No listed company based here is known.'
  if (companies === 1) return `The one listed company based here ${unplaced ? 'has no known sector' : 'is in another sector'}.`
  return unplaced ? `None of the ${many(companies)} listed companies based here is known to be in real estate. ${many(unplaced)} ${unplaced === 1 ? 'has' : 'have'} no known sector.` : `All ${many(companies)} listed companies based here are in other sectors.`
}
