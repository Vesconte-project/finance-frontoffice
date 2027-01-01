'use client'

import dynamic from 'next/dynamic'
import { ofTab } from './fetch-tab'
import { tabCode } from './tab-code'

/** The blocks of company credit, in the code of the tab they are on: a page fetches that of the tab it draws (`fetchTab` fetches it ahead). */
export const FallsBlock = dynamic(ofTab('credit', 'overview', () => import('./credit-overview').then((tab) => tab.FallsBlock)))
export const ReturnsBlock = dynamic(ofTab('credit', 'overview', () => import('./credit-overview').then((tab) => tab.ReturnsBlock)))
export const StudyChapter = dynamic(ofTab('credit', 'overview', () => import('./credit-overview').then((tab) => tab.StudyChapter)))
export const BreakdownBlock = dynamic(ofTab('credit', 'overview', () => import('./credit-overview').then((tab) => tab.BreakdownBlock)))
export const MonthsBlock = dynamic(ofTab('credit', 'overview', () => import('./credit-overview').then((tab) => tab.MonthsBlock)))

export const MaturitiesBlock = dynamic(ofTab('credit', 'refinancing', () => import('./credit-refinancing').then((tab) => tab.MaturitiesBlock)))
export const LendingBlock = dynamic(ofTab('credit', 'refinancing', () => import('./credit-refinancing').then((tab) => tab.LendingBlock)))

export const DebtProfitBlock = dynamic(ofTab('credit', 'companies', () => import('./credit-companies').then((tab) => tab.DebtProfitBlock)))
export const BondFundsBlock = dynamic(ofTab('credit', 'companies', () => import('./credit-companies').then((tab) => tab.BondFundsBlock)))

/** For the frame of the page: what it has of the tab it is opened on. */
export const TabCode = tabCode('credit', {
  overview: dynamic(ofTab('credit', 'overview', () => import('./credit-overview').then((tab) => tab.Here))),
  refinancing: dynamic(ofTab('credit', 'refinancing', () => import('./credit-refinancing').then((tab) => tab.Here))),
  companies: dynamic(ofTab('credit', 'companies', () => import('./credit-companies').then((tab) => tab.Here))),
})
