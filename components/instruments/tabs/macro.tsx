'use client'

import dynamic from 'next/dynamic'
import { ofTab } from './fetch-tab'
import { tabCode } from './tab-code'

/** The blocks of an indicator, in the code of the tab they are on: a page fetches that of the tab it draws (`fetchTab` fetches it ahead). */
export const Overview = dynamic(ofTab('macro', 'overview', () => import('./macro-overview').then((tab) => tab.Overview)))

export const ForecastsTab = dynamic(ofTab('macro', 'expected', () => import('./macro-expected').then((tab) => tab.ForecastsTab)))

export const Releases = dynamic(ofTab('macro', 'releases', () => import('./macro-releases').then((tab) => tab.Releases)))

/** For the frame of the page: what it has of the tab it is opened on. */
export const TabCode = tabCode('macro', {
  overview: dynamic(ofTab('macro', 'overview', () => import('./macro-overview').then((tab) => tab.Here))),
  expected: dynamic(ofTab('macro', 'expected', () => import('./macro-expected').then((tab) => tab.Here))),
  releases: dynamic(ofTab('macro', 'releases', () => import('./macro-releases').then((tab) => tab.Here))),
})
