'use client'

import dynamic from 'next/dynamic'
import { ofTab } from './fetch-tab'
import { tabCode } from './tab-code'

/** The blocks of government bonds, in the code of the tab they are on: a page fetches that of the tab it draws (`fetchTab` fetches it ahead). */
export const FallsBlock = dynamic(ofTab('yields', 'overview', () => import('./yields-overview').then((tab) => tab.FallsBlock)))
export const ReturnsBlock = dynamic(ofTab('yields', 'overview', () => import('./yields-overview').then((tab) => tab.ReturnsBlock)))
export const ChangesBlock = dynamic(ofTab('yields', 'overview', () => import('./yields-overview').then((tab) => tab.ChangesBlock)))
export const CountriesBlock = dynamic(ofTab('yields', 'overview', () => import('./yields-overview').then((tab) => tab.CountriesBlock)))
export const DailyBlock = dynamic(ofTab('yields', 'overview', () => import('./yields-overview').then((tab) => tab.DailyBlock)))
export const InterestBlock = dynamic(ofTab('yields', 'overview', () => import('./yields-overview').then((tab) => tab.InterestBlock)))
export const MonthActions = dynamic(ofTab('yields', 'overview', () => import('./yields-overview').then((tab) => tab.MonthActions)))
export const StudyChapter = dynamic(ofTab('yields', 'overview', () => import('./yields-overview').then((tab) => tab.StudyChapter)))
export const GapBlock = dynamic(ofTab('yields', 'overview', () => import('./yields-overview').then((tab) => tab.GapBlock)))
export const RelatedBonds = dynamic(ofTab('yields', 'overview', () => import('./yields-overview').then((tab) => tab.RelatedBonds)))
export const MonthEvents = dynamic(ofTab('yields', 'overview', () => import('./yields-overview').then((tab) => tab.MonthEvents)))
export const PositionsChapter = dynamic(ofTab('yields', 'overview', () => import('./yields-overview').then((tab) => tab.PositionsChapter)))

export const BreakEvenBlock = dynamic(ofTab('yields', 'curve', () => import('./yields-curve').then((tab) => tab.BreakEvenBlock)))
export const CurveBlock = dynamic(ofTab('yields', 'curve', () => import('./yields-curve').then((tab) => tab.CurveBlock)))
export const FieldActions = dynamic(ofTab('yields', 'curve', () => import('./yields-curve').then((tab) => tab.FieldActions)))
export const FieldBlock = dynamic(ofTab('yields', 'curve', () => import('./yields-curve').then((tab) => tab.FieldBlock)))
export const ImpliedBlock = dynamic(ofTab('yields', 'curve', () => import('./yields-curve').then((tab) => tab.ImpliedBlock)))
export const MaturitiesBlock = dynamic(ofTab('yields', 'curve', () => import('./yields-curve').then((tab) => tab.MaturitiesBlock)))
export const PriceBlock = dynamic(ofTab('yields', 'curve', () => import('./yields-curve').then((tab) => tab.PriceBlock)))

export const CorrelationBlock = dynamic(ofTab('yields', 'stocks', () => import('./yields-stocks').then((tab) => tab.CorrelationBlock)))
export const BondFundsBlock = dynamic(ofTab('yields', 'stocks', () => import('./yields-stocks').then((tab) => tab.BondFundsBlock)))
export const AboveBondsBlock = dynamic(ofTab('yields', 'stocks', () => import('./yields-stocks').then((tab) => tab.AboveBondsBlock)))
export const HigherYieldsBlock = dynamic(ofTab('yields', 'stocks', () => import('./yields-stocks').then((tab) => tab.HigherYieldsBlock)))
export const ProfitYieldsBlock = dynamic(ofTab('yields', 'stocks', () => import('./yields-stocks').then((tab) => tab.ProfitYieldsBlock)))

/** For the frame of the page: what it has of the tab it is opened on. */
export const TabCode = tabCode('yields', {
  overview: dynamic(ofTab('yields', 'overview', () => import('./yields-overview').then((tab) => tab.Here))),
  curve: dynamic(ofTab('yields', 'curve', () => import('./yields-curve').then((tab) => tab.Here))),
  stocks: dynamic(ofTab('yields', 'stocks', () => import('./yields-stocks').then((tab) => tab.Here))),
})
