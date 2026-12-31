'use client'

import dynamic from 'next/dynamic'
import { ofTab } from './fetch-tab'

/** The blocks of company credit, in the code of the tab they are on: a page fetches that of the tab it draws (`fetchTab` fetches it ahead). */
export const StudyChapter = dynamic(ofTab('credit', 'overview', () => import('./credit-overview').then((tab) => tab.StudyChapter)))
export const BreakdownBlock = dynamic(ofTab('credit', 'overview', () => import('./credit-overview').then((tab) => tab.BreakdownBlock)))
export const MonthsBlock = dynamic(ofTab('credit', 'overview', () => import('./credit-overview').then((tab) => tab.MonthsBlock)))

export const MaturitiesBlock = dynamic(ofTab('credit', 'refinancing', () => import('./credit-refinancing').then((tab) => tab.MaturitiesBlock)))
export const LendingBlock = dynamic(ofTab('credit', 'refinancing', () => import('./credit-refinancing').then((tab) => tab.LendingBlock)))

export const DebtProfitBlock = dynamic(ofTab('credit', 'companies', () => import('./credit-companies').then((tab) => tab.DebtProfitBlock)))
export const BondFundsBlock = dynamic(ofTab('credit', 'companies', () => import('./credit-companies').then((tab) => tab.BondFundsBlock)))

/** Draws nothing: the frame of the page has it, so that this file runs first and the tab is on its way when React comes to it. */
export function TabCode() { return null }
