'use client'

import dynamic from 'next/dynamic'
import { ofTab } from './fetch-tab'
import { tabCode } from './tab-code'

/** The blocks of an index, in the code of the tab they are on: a page fetches that of the tab it draws (`fetchTab` fetches it ahead). */
export const FallsBlock = dynamic(ofTab('index', 'overview', () => import('./index-overview').then((tab) => tab.FallsBlock)))
export const ReturnsBlock = dynamic(ofTab('index', 'overview', () => import('./index-overview').then((tab) => tab.ReturnsBlock)))
export const StudyChapter = dynamic(ofTab('index', 'overview', () => import('./index-overview').then((tab) => tab.StudyChapter)))
export const InPoints = dynamic(ofTab('index', 'overview', () => import('./index-overview').then((tab) => tab.InPoints)))
export const LateLevels = dynamic(ofTab('index', 'overview', () => import('./index-overview').then((tab) => tab.LateLevels)))
export const LevelsBlock = dynamic(ofTab('index', 'overview', () => import('./index-overview').then((tab) => tab.LevelsBlock)))
export const OfShares = dynamic(ofTab('index', 'overview', () => import('./index-overview').then((tab) => tab.OfShares)))
export const WorldBlock = dynamic(ofTab('index', 'overview', () => import('./index-overview').then((tab) => tab.WorldBlock)))
export const LinksBlock = dynamic(ofTab('index', 'overview', () => import('./index-overview').then((tab) => tab.LinksBlock)))
export const SizeBlock = dynamic(ofTab('index', 'overview', () => import('./index-overview').then((tab) => tab.SizeBlock)))
export const ReturnPartsBlock = dynamic(ofTab('index', 'overview', () => import('./index-overview').then((tab) => tab.ReturnPartsBlock)))
export const DueEvents = dynamic(ofTab('index', 'overview', () => import('./index-overview').then((tab) => tab.DueEvents)))
export const RelatedChapter = dynamic(ofTab('index', 'overview', () => import('./index-overview').then((tab) => tab.RelatedChapter)))
export const PositionsChapter = dynamic(ofTab('index', 'overview', () => import('./index-overview').then((tab) => tab.PositionsChapter)))

export const AllBlock = dynamic(ofTab('index', 'members', () => import('./index-members').then((tab) => tab.AllBlock)))
export const ChangesBlock = dynamic(ofTab('index', 'members', () => import('./index-members').then((tab) => tab.ChangesBlock)))
export const ConcentrationBlock = dynamic(ofTab('index', 'members', () => import('./index-members').then((tab) => tab.ConcentrationBlock)))
export const PastBlock = dynamic(ofTab('index', 'members', () => import('./index-members').then((tab) => tab.PastBlock)))

/** For the frame of the page: what it has of the tab it is opened on. */
export const TabCode = tabCode('index', {
  overview: dynamic(ofTab('index', 'overview', () => import('./index-overview').then((tab) => tab.Here))),
  members: dynamic(ofTab('index', 'members', () => import('./index-members').then((tab) => tab.Here))),
})
