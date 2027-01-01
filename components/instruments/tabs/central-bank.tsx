'use client'

import dynamic from 'next/dynamic'
import { ofTab } from './fetch-tab'
import { tabCode } from './tab-code'

/** The blocks of a central bank, in the code of the tab they are on: a page fetches that of the tab it draws (`fetchTab` fetches it ahead). */
export const FallsBlock = dynamic(ofTab('central-bank', 'overview', () => import('./central-bank-overview').then((tab) => tab.FallsBlock)))
export const ReturnsBlock = dynamic(ofTab('central-bank', 'overview', () => import('./central-bank-overview').then((tab) => tab.ReturnsBlock)))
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

/** For the frame of the page: what it has of the tab it is opened on. */
export const TabCode = tabCode('central-bank', {
  overview: dynamic(ofTab('central-bank', 'overview', () => import('./central-bank-overview').then((tab) => tab.Here))),
  'rate-changes': dynamic(ofTab('central-bank', 'rate-changes', () => import('./central-bank-rate-changes').then((tab) => tab.Here))),
  path: dynamic(ofTab('central-bank', 'path', () => import('./central-bank-path').then((tab) => tab.Here))),
})
