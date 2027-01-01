'use client'

import dynamic from 'next/dynamic'
import { ofTab } from './fetch-tab'
import { tabCode } from './tab-code'

/** The blocks of a country, in the code of the tab they are on: a page fetches that of the tab it draws (`fetchTab` fetches it ahead). */
export const FallsBlock = dynamic(ofTab('country', 'overview', () => import('./country-overview').then((tab) => tab.FallsBlock)))
export const ReturnsBlock = dynamic(ofTab('country', 'overview', () => import('./country-overview').then((tab) => tab.ReturnsBlock)))
export const ConnectedBlock = dynamic(ofTab('country', 'overview', () => import('./country-overview').then((tab) => tab.ConnectedBlock)))
export const StockMarketChapter = dynamic(ofTab('country', 'overview', () => import('./country-overview').then((tab) => tab.StockMarketChapter)))
export const CompanyReadings = dynamic(ofTab('country', 'overview', () => import('./country-overview').then((tab) => tab.CompanyReadings)))
export const MarketMapChapter = dynamic(ofTab('country', 'overview', () => import('./country-overview').then((tab) => tab.MarketMapChapter)))
export const SectorsBlock = dynamic(ofTab('country', 'overview', () => import('./country-overview').then((tab) => tab.SectorsBlock)))
export const StudyChapter = dynamic(ofTab('country', 'overview', () => import('./country-overview').then((tab) => tab.StudyChapter)))
export const RecentEvents = dynamic(ofTab('country', 'overview', () => import('./country-overview').then((tab) => tab.RecentEvents)))
export const RelatedChapter = dynamic(ofTab('country', 'overview', () => import('./country-overview').then((tab) => tab.RelatedChapter)))
export const ReturnPartsBlock = dynamic(ofTab('country', 'overview', () => import('./country-overview').then((tab) => tab.ReturnPartsBlock)))

export const AllCompaniesBlock = dynamic(ofTab('country', 'companies', () => import('./country-companies').then((tab) => tab.AllCompaniesBlock)))
export const ConcentrationBlock = dynamic(ofTab('country', 'companies', () => import('./country-companies').then((tab) => tab.ConcentrationBlock)))
export const MarketTilesBlock = dynamic(ofTab('country', 'companies', () => import('./country-companies').then((tab) => tab.MarketTilesBlock)))
export const ForeignCompaniesBlock = dynamic(ofTab('country', 'companies', () => import('./country-companies').then((tab) => tab.ForeignCompaniesBlock)))
export const OwnersBlock = dynamic(ofTab('country', 'companies', () => import('./country-companies').then((tab) => tab.OwnersBlock)))

export const RegionsChapter = dynamic(ofTab('country', 'property', () => import('./country-property').then((tab) => tab.RegionsChapter)))
export const HomePricesChapter = dynamic(ofTab('country', 'property', () => import('./country-property').then((tab) => tab.HomePricesChapter)))
export const HomesAndIncomesBlock = dynamic(ofTab('country', 'property', () => import('./country-property').then((tab) => tab.HomesAndIncomesBlock)))
export const LoanRatesBlock = dynamic(ofTab('country', 'property', () => import('./country-property').then((tab) => tab.LoanRatesBlock)))
export const LoansAgreedBlock = dynamic(ofTab('country', 'property', () => import('./country-property').then((tab) => tab.LoansAgreedBlock)))
export const LoanTypesBlock = dynamic(ofTab('country', 'property', () => import('./country-property').then((tab) => tab.LoanTypesBlock)))
export const AveragePriceBlock = dynamic(ofTab('country', 'property', () => import('./country-property').then((tab) => tab.AveragePriceBlock)))
export const BuyingChapter = dynamic(ofTab('country', 'property', () => import('./country-property').then((tab) => tab.BuyingChapter)))
export const LettingChapter = dynamic(ofTab('country', 'property', () => import('./country-property').then((tab) => tab.LettingChapter)))
export const HomeChoices = dynamic(ofTab('country', 'property', () => import('./country-property').then((tab) => tab.HomeChoices)))
export const CommercialPricesBlock = dynamic(ofTab('country', 'property', () => import('./country-property').then((tab) => tab.CommercialPricesBlock)))
export const CountryLineBlock = dynamic(ofTab('country', 'property', () => import('./country-property').then((tab) => tab.CountryLineBlock)))
export const OtherCountriesChapter = dynamic(ofTab('country', 'property', () => import('./country-property').then((tab) => tab.OtherCountriesChapter)))
export const PropertyCompaniesBlock = dynamic(ofTab('country', 'property', () => import('./country-property').then((tab) => tab.PropertyCompaniesBlock)))

export const CostOfLivingBlock = dynamic(ofTab('country', 'cost-of-living', () => import('./country-cost-of-living').then((tab) => tab.CountryLineBlock)))
export const CountryLineRoom = dynamic(ofTab('country', 'cost-of-living', () => import('./country-cost-of-living').then((tab) => tab.CountryLineRoom)))
export const CostInCountriesChapter = dynamic(ofTab('country', 'cost-of-living', () => import('./country-cost-of-living').then((tab) => tab.OtherCountriesChapter)))

export const DaysBlock = dynamic(ofTab('country', 'calendar', () => import('./country-calendar').then((tab) => tab.DaysBlock)))
export const DecisionsBlock = dynamic(ofTab('country', 'calendar', () => import('./country-calendar').then((tab) => tab.DecisionsBlock)))
export const AllEvents = dynamic(ofTab('country', 'calendar', () => import('./country-calendar').then((tab) => tab.AllEvents)))

/** For the frame of the page: what it has of the tab it is opened on. */
export const TabCode = tabCode('country', {
  overview: dynamic(ofTab('country', 'overview', () => import('./country-overview').then((tab) => tab.Here))),
  companies: dynamic(ofTab('country', 'companies', () => import('./country-companies').then((tab) => tab.Here))),
  property: dynamic(ofTab('country', 'property', () => import('./country-property').then((tab) => tab.Here))),
  'cost-of-living': dynamic(ofTab('country', 'cost-of-living', () => import('./country-cost-of-living').then((tab) => tab.Here))),
  calendar: dynamic(ofTab('country', 'calendar', () => import('./country-calendar').then((tab) => tab.Here))),
})
