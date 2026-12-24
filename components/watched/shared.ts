import { createContext, useContext, useEffect, useSyncExternalStore } from 'react'
import type { DrawnCloud } from '@/components/companies/fly-clouds'
import type { Ink, Paint } from '@/components/companies/ink'
import type { Signal } from '@/components/companies/signal'
import type { Slot } from '@/lib/companies/choice'
import type { FigureKey } from '@/lib/companies/contract'
import type { CompanyYears, YearRead } from '@/lib/watched/years'
import type { WatchActions } from './board'

/** The figures of every company: on their way, here, or not coming. */
export type FiguresHere = 'loading' | 'ready' | 'failed'

/** What every part of the watchlist reads and no choice of the reader changes. */
export type WatchShared = {
  actions: WatchActions
  years: CompanyYears
  /** The company under the pointer or in focus, by its place among all the companies: marked in every cloud. */
  pointed: Signal<number | null>
  /** The figure whose calculation stands beside the title, on a computer. */
  explained: Signal<FigureKey | null>
  /** Nothing answers to a resting pointer just after a press. */
  isHeld: () => boolean
  /** The figures' clouds as they are drawn now, for the ones that change place. */
  drawn: Map<FigureKey, DrawnCloud>
}

export const WatchContext = createContext<WatchShared | null>(null)

export function useWatch(): WatchShared {
  const shared = useContext(WatchContext)
  if (!shared) throw new Error('A part of the watchlist was drawn outside it')
  return shared
}

/** A company with no figures has no place among the others. */
export const NO_PLACE = -1

/** The price and year of a company. It is asked for once `near` the screen, and again when a card opens after a failure. */
export function useYear(ticker: string, near: boolean): YearRead {
  const { years } = useWatch()
  useEffect(() => {
    if (near) years.want(ticker)
  }, [near, ticker, years])
  return useSyncExternalStore(years.subscribe, () => years.read(ticker), () => years.read(ticker))
}

/* The others are quiet, so the reader's own companies are what is seen. */
export const quietPaint = (ink: Ink): Paint => ({ colour: ink.text, strength: ink.dark ? 0.34 : 0.26 })
export const railPaint = (ink: Ink, slot: Slot): Paint => ({ colour: ink.figure[slot], strength: ink.dark ? 0.5 : 0.42 })
export const crowdPaint = (ink: Ink, slot: Slot): Paint => ({ colour: ink.figure[slot], strength: ink.dark ? 0.46 : 0.4 })
