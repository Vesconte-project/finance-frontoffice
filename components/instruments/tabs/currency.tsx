'use client'

import dynamic from 'next/dynamic'
import { ofTab } from './fetch-tab'

/** The blocks of a currency, in the code of the tab they are on: a page fetches that of the tab it draws (`fetchTab` fetches it ahead). */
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

/** Draws nothing: the frame of the page has it, so that this file runs first and the tab is on its way when React comes to it. */
export function TabCode() { return null }
