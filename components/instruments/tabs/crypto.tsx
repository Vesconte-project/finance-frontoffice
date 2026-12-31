'use client'

import dynamic from 'next/dynamic'
import { ofTab } from './fetch-tab'

/** The blocks of a coin, in the code of the tab they are on: a page fetches that of the tab it draws (`fetchTab` fetches it ahead). */
export const StudyChapter = dynamic(ofTab('crypto', 'overview', () => import('./crypto-overview').then((tab) => tab.StudyChapter)))
export const LinksBlock = dynamic(ofTab('crypto', 'overview', () => import('./crypto-overview').then((tab) => tab.LinksBlock)))
export const MovesBlock = dynamic(ofTab('crypto', 'overview', () => import('./crypto-overview').then((tab) => tab.MovesBlock)))
export const PortfolioBlock = dynamic(ofTab('crypto', 'overview', () => import('./crypto-overview').then((tab) => tab.PortfolioBlock)))
export const YearsBlock = dynamic(ofTab('crypto', 'overview', () => import('./crypto-overview').then((tab) => tab.YearsBlock)))
export const RelatedChapter = dynamic(ofTab('crypto', 'overview', () => import('./crypto-overview').then((tab) => tab.RelatedChapter)))
export const PositionsChapter = dynamic(ofTab('crypto', 'overview', () => import('./crypto-overview').then((tab) => tab.PositionsChapter)))

export const CoinCompaniesBlock = dynamic(ofTab('crypto', 'funds-companies', () => import('./crypto-funds-companies').then((tab) => tab.CoinCompaniesBlock)))
export const CoinFundsBlock = dynamic(ofTab('crypto', 'funds-companies', () => import('./crypto-funds-companies').then((tab) => tab.CoinFundsBlock)))

/** Draws nothing: the frame of the page has it, so that this file runs first and the tab is on its way when React comes to it. */
export function TabCode() { return null }
