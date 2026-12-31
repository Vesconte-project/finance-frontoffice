'use client'

import dynamic from 'next/dynamic'
import { ofTab } from './fetch-tab'

/**
 * The tabs of a fund, each fetched when it is drawn (`fetchTab` fetches it ahead). A fund and a company share an address, so without
 * this every company page would load what draws a fund. Only a client file splits: a server one leaves the parts in the
 * route's first load, and `import()` has to be written inside `dynamic()`, or the page is sent without its preloads.
 */
export const Overview = dynamic(ofTab('fund', 'overview', () => import('../pages/fund-overview').then((tab) => tab.Overview)))
export const Holdings = dynamic(ofTab('fund', 'holdings', () => import('../pages/fund-holdings').then((tab) => tab.Holdings)))
export const Exposure = dynamic(ofTab('fund', 'exposure', () => import('../pages/fund-exposure').then((tab) => tab.Exposure)))
export const Income = dynamic(ofTab('fund', 'income', () => import('../pages/fund-income').then((tab) => tab.Income)))
