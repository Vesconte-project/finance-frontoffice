import { BeingBuiltTab } from '@/components/instruments/BeingBuiltPage'
import { AveragePriceBlock, BuyingChapter, CommercialPricesBlock, CountryLineBlock, HomeChoices, HomePricesChapter, HomesAndIncomesBlock, LettingChapter, LoanRatesBlock, LoanTypesBlock, LoansAgreedBlock, OtherCountriesChapter, PropertyCompaniesBlock, RegionsChapter } from '@/components/instruments/tabs/country'
import { mapAnswer } from '@/lib/instruments/answer'
import { BEING_BUILT } from '@/lib/instruments/being-built'
import type { CountryTab } from '@/lib/instruments/countries'
import { PROPERTY_MEASURES } from '@/lib/instruments/country-figures'
import { comparedCountries, countryLine } from '@/lib/instruments/country-figures-source'
import { countryCompaniesIn } from '@/lib/instruments/country-source'
import { inHand } from '@/lib/instruments/events-source'
import { homeCosts } from '@/lib/instruments/home-costs-source'
import { PROPERTY_SECTOR, propertyOf } from '@/lib/instruments/property-companies'
import { averagePrice, commercialPrices, homePrices, homesAndIncomes, loanRates, loansAgreed, loanTypes } from '@/lib/instruments/property-source'
import { countryRegions } from '@/lib/instruments/regions-source'
import type { TabView } from '@/lib/instruments/page'
import { carryViewParams, withViewParam, type ViewParam } from '@/lib/view-params'

/** Each block names its own source, so the tab has no line of them at its foot. */
export default async function CountryProperty({ id, name, page, known, money, companies, view }: CountryTab & { /** The address of its tab of companies. */ companies: string; view: TabView }) {
  const prices = homePrices(id, known), rates = loanRates(id, known), incomes = homesAndIncomes(id, known), loans = loansAgreed(id, known), types = loanTypes(id, known)
  const average = averagePrice(id, known), commercial = commercialPrices(id, known), investment = countryLine('public_investment', id, known), taxes = countryLine('property_taxes', id, known), countries = comparedCountries(PROPERTY_MEASURES, known), regions = countryRegions(id, known), homes = homeCosts(id, known)
  const firms = countryCompaniesIn(id, known, money, PROPERTY_SECTOR).then((came) => mapAnswer(came, propertyOf)), full = `${withViewParam(carryViewParams(companies, { get: (param) => view[param as ViewParam] ?? null }), 'sector', PROPERTY_SECTOR)}#list`
  const at = { name, page }, after = { ...at, first: prices }
  const [pricesHere, ratesHere, incomesHere, loansHere, typesHere, averageHere] = await Promise.all([inHand(prices), inHand(rates), inHand(incomes), inHand(loans), inHand(types), inHand(average)])
  const [commercialHere, investmentHere, taxesHere, countriesHere, regionsHere, firmsHere, homesHere] = await Promise.all([inHand(commercial), inHand(investment), inHand(taxes), inHand(countries), inHand(regions), inHand(firms), inHand(homes)])
  return (
    <HomeChoices key={id}>
      <BeingBuiltTab
        tab={BEING_BUILT.country.property} name={name}
        real={{
          prices: { whole: () => <HomePricesChapter {...at} prices={pricesHere ?? prices} /> },
          rates: { blocks: { 'Loan rates': () => <LoanRatesBlock {...after} rates={ratesHere ?? rates} /> } },
          incomes: { blocks: { 'Prices and incomes': () => <HomesAndIncomesBlock {...after} incomes={incomesHere ?? incomes} /> } },
          average: { blocks: { 'Average price': (waiting) => <AveragePriceBlock {...after} id={id} average={averageHere ?? average} waiting={waiting} /> } },
          types: { blocks: { 'Loan types': (waiting) => <LoanTypesBlock {...after} id={id} types={typesHere ?? types} waiting={waiting} /> } },
          loans: { blocks: { 'New home loans': () => <LoansAgreedBlock {...after} loans={loansHere ?? loans} /> } },
          regions: { whole: (_, waiting) => <RegionsChapter {...after} id={id} known={known} regions={regionsHere ?? regions} waiting={waiting} /> },
          commercial: { blocks: { 'Offices, shops and industry': (waiting) => <CommercialPricesBlock {...after} prices={commercialHere ?? commercial} waiting={waiting} /> } },
          investment: { blocks: { 'Public investment': (waiting) => <CountryLineBlock {...after} figure="public_investment" line={investmentHere ?? investment} waiting={waiting} /> } },
          taxes: { blocks: { 'Property taxes': (waiting) => <CountryLineBlock {...after} figure="property_taxes" line={taxesHere ?? taxes} waiting={waiting} /> } },
          others: { whole: (_, waiting) => <OtherCountriesChapter {...after} id={id} tab="property" measures={PROPERTY_MEASURES} compared={countriesHere ?? countries} waiting={waiting} /> },
          companies: { blocks: { 'Property companies': () => <PropertyCompaniesBlock {...after} id={id} full={full} companies={firms} here={firmsHere} /> } },
          buying: { whole: (_, waiting) => <BuyingChapter {...after} costs={homesHere ?? homes} waiting={waiting} /> },
          letting: { whole: (_, waiting) => <LettingChapter {...after} costs={homesHere ?? homes} waiting={waiting} /> },
        }}
      />
    </HomeChoices>
  )
}
