'use client'

import dynamic from 'next/dynamic'
import { ofTab } from './fetch-tab'

/** The blocks of a commodity, in the code of the tab they are on: a page fetches that of the tab it draws (`fetchTab` fetches it ahead). */
export const PriceChapter = dynamic(ofTab('commodity', 'overview', () => import('./commodity-overview').then((tab) => tab.PriceChapter)))
export const DeliveriesChapter = dynamic(ofTab('commodity', 'overview', () => import('./commodity-overview').then((tab) => tab.DeliveriesChapter)))
export const FallsBlock = dynamic(ofTab('commodity', 'overview', () => import('./commodity-overview').then((tab) => tab.FallsBlock)))
export const PeriodsBlock = dynamic(ofTab('commodity', 'overview', () => import('./commodity-overview').then((tab) => tab.PeriodsBlock)))
export const QuartersBlock = dynamic(ofTab('commodity', 'overview', () => import('./commodity-overview').then((tab) => tab.QuartersBlock)))
export const RelatedChapter = dynamic(ofTab('commodity', 'overview', () => import('./commodity-overview').then((tab) => tab.RelatedChapter)))
export const PositionsChapter = dynamic(ofTab('commodity', 'overview', () => import('./commodity-overview').then((tab) => tab.PositionsChapter)))

export const BalanceBlock = dynamic(ofTab('commodity', 'supply-demand', () => import('./commodity-supply-demand').then((tab) => tab.BalanceBlock)))
export const ProducersBlock = dynamic(ofTab('commodity', 'supply-demand', () => import('./commodity-supply-demand').then((tab) => tab.ProducersBlock)))
export const StocksBlock = dynamic(ofTab('commodity', 'supply-demand', () => import('./commodity-supply-demand').then((tab) => tab.StocksBlock)))
export const SupplyCredit = dynamic(ofTab('commodity', 'supply-demand', () => import('./commodity-supply-demand').then((tab) => tab.SupplyCredit)))

export const SellersBlock = dynamic(ofTab('commodity', 'companies', () => import('./commodity-companies').then((tab) => tab.SellersBlock)))
export const CompaniesMovedBlock = dynamic(ofTab('commodity', 'companies', () => import('./commodity-companies').then((tab) => tab.CompaniesMovedBlock)))

export const CurrenciesBlock = dynamic(ofTab('commodity', 'economy', () => import('./commodity-economy').then((tab) => tab.CurrenciesBlock)))
export const ConsumerPricesBlock = dynamic(ofTab('commodity', 'economy', () => import('./commodity-economy').then((tab) => tab.ConsumerPricesBlock)))
export const InflationPartBlock = dynamic(ofTab('commodity', 'economy', () => import('./commodity-economy').then((tab) => tab.InflationPartBlock)))
export const NetExportsBlock = dynamic(ofTab('commodity', 'economy', () => import('./commodity-economy').then((tab) => tab.NetExportsBlock)))
export const TradeCredit = dynamic(ofTab('commodity', 'economy', () => import('./commodity-economy').then((tab) => tab.TradeCredit)))

/** Draws nothing: the frame of the page has it, so that this file runs first and the tab is on its way when React comes to it. */
export function TabCode() { return null }
