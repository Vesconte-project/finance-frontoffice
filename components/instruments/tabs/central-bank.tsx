'use client'

import dynamic from 'next/dynamic'
import { ofTab } from './fetch-tab'

/** The blocks of a central bank, in the code of the tab they are on: a page fetches that of the tab it draws (`fetchTab` fetches it ahead). */
export const CycleActions = dynamic(ofTab('central-bank', 'overview', () => import('./central-bank-overview').then((tab) => tab.CycleActions)))
export const CyclesBlock = dynamic(ofTab('central-bank', 'overview', () => import('./central-bank-overview').then((tab) => tab.CyclesBlock)))
export const MovesBlock = dynamic(ofTab('central-bank', 'overview', () => import('./central-bank-overview').then((tab) => tab.MovesBlock)))
export const RatesBlock = dynamic(ofTab('central-bank', 'overview', () => import('./central-bank-overview').then((tab) => tab.RatesBlock)))
export const SharesBlock = dynamic(ofTab('central-bank', 'overview', () => import('./central-bank-overview').then((tab) => tab.SharesBlock)))
export const StudyChapter = dynamic(ofTab('central-bank', 'overview', () => import('./central-bank-overview').then((tab) => tab.StudyChapter)))
export const NextMeeting = dynamic(ofTab('central-bank', 'overview', () => import('./central-bank-overview').then((tab) => tab.NextMeeting)))

export const BankDecisions = dynamic(ofTab('central-bank', 'rate-changes', () => import('./central-bank-rate-changes').then((tab) => tab.BankDecisions)))

export const RateHistory = dynamic(ofTab('central-bank', 'path', () => import('./central-bank-path').then((tab) => tab.RateHistory)))
export const RatePath = dynamic(ofTab('central-bank', 'path', () => import('./central-bank-path').then((tab) => tab.RatePath)))
export const RatePaths = dynamic(ofTab('central-bank', 'path', () => import('./central-bank-path').then((tab) => tab.RatePaths)))
export const RateProbabilities = dynamic(ofTab('central-bank', 'path', () => import('./central-bank-path').then((tab) => tab.RateProbabilities)))

/** Draws nothing: the frame of the page has it, so that this file runs first and the tab is on its way when React comes to it. */
export function TabCode() { return null }
