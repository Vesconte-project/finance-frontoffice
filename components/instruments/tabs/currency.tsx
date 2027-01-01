'use client'

import dynamic from 'next/dynamic'
import { ofTab } from './fetch-tab'
import { tabCode } from './tab-code'

/** The blocks of a currency, in the code of the tab they are on: a page fetches that of the tab it draws (`fetchTab` fetches it ahead). */
export const FallsBlock = dynamic(ofTab('currency', 'overview', () => import('./currency-overview').then((tab) => tab.FallsBlock)))
export const ReturnsBlock = dynamic(ofTab('currency', 'overview', () => import('./currency-overview').then((tab) => tab.ReturnsBlock)))
export const ChangesBlock = dynamic(ofTab('currency', 'overview', () => import('./currency-overview').then((tab) => tab.ChangesBlock)))
export const LevelsBlock = dynamic(ofTab('currency', 'overview', () => import('./currency-overview').then((tab) => tab.LevelsBlock)))
export const RateChapter = dynamic(ofTab('currency', 'overview', () => import('./currency-overview').then((tab) => tab.RateChapter)))
export const RelatedChapter = dynamic(ofTab('currency', 'overview', () => import('./currency-overview').then((tab) => tab.RelatedChapter)))
export const SharesBlock = dynamic(ofTab('currency', 'overview', () => import('./currency-overview').then((tab) => tab.SharesBlock)))
export const UsersChapter = dynamic(ofTab('currency', 'overview', () => import('./currency-overview').then((tab) => tab.UsersChapter)))
export const FundReturnBlock = dynamic(ofTab('currency', 'overview', () => import('./currency-overview').then((tab) => tab.FundReturnBlock)))
export const PositionsChapter = dynamic(ofTab('currency', 'overview', () => import('./currency-overview').then((tab) => tab.PositionsChapter)))

export const AfterInflationBlock = dynamic(ofTab('currency', 'rates', () => import('./currency-rates').then((tab) => tab.AfterInflationBlock)))
export const PolicyRatesBlock = dynamic(ofTab('currency', 'rates', () => import('./currency-rates').then((tab) => tab.PolicyRatesBlock)))
export const YieldsBlock = dynamic(ofTab('currency', 'rates', () => import('./currency-rates').then((tab) => tab.YieldsBlock)))
export const DebtChapter = dynamic(ofTab('currency', 'rates', () => import('./currency-rates').then((tab) => tab.DebtChapter)))

/** For the frame of the page: what it has of the tab it is opened on. */
export const TabCode = tabCode('currency', {
  overview: dynamic(ofTab('currency', 'overview', () => import('./currency-overview').then((tab) => tab.Here))),
  rates: dynamic(ofTab('currency', 'rates', () => import('./currency-rates').then((tab) => tab.Here))),
})
