'use client'

import dynamic from 'next/dynamic'
import { ofTab } from './fetch-tab'
import { tabCode } from './tab-code'

/**
 * The tabs of a fund, each fetched when it is drawn (`fetchTab` fetches it ahead). Only a client file splits: a server one leaves the parts in the
 * route's first load, and `import()` has to be written inside `dynamic()`, or the page is sent without its preloads.
 */
export const Overview = dynamic(ofTab('fund', 'overview', () => import('./fund-overview').then((tab) => tab.Overview)))
export const Holdings = dynamic(ofTab('fund', 'holdings', () => import('./fund-holdings').then((tab) => tab.Holdings)))
export const Exposure = dynamic(ofTab('fund', 'exposure', () => import('./fund-exposure').then((tab) => tab.Exposure)))
export const Returns = dynamic(ofTab('fund', 'returns', () => import('./fund-returns').then((tab) => tab.Returns)))
export const Income = dynamic(ofTab('fund', 'income', () => import('./fund-income').then((tab) => tab.Income)))

/** For the frame of the page: what it has of the tab it is opened on. */
export const TabCode = tabCode({
  overview: dynamic(ofTab('fund', 'overview', () => import('./fund-overview').then((tab) => tab.Here))),
  holdings: dynamic(ofTab('fund', 'holdings', () => import('./fund-holdings').then((tab) => tab.Here))),
  exposure: dynamic(ofTab('fund', 'exposure', () => import('./fund-exposure').then((tab) => tab.Here))),
  returns: dynamic(ofTab('fund', 'returns', () => import('./fund-returns').then((tab) => tab.Here))),
  income: dynamic(ofTab('fund', 'income', () => import('./fund-income').then((tab) => tab.Here))),
})
