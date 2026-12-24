import { createContext, useContext } from 'react'
import type { Catalogue } from '@/lib/companies/catalogue'
import type { FigureKey } from '@/lib/companies/contract'
import type { BoardActions } from './board'
import type { CompanyCards } from './company-cards'
import type { DrawnCloud } from './fly-clouds'
import type { Ink } from './ink'
import type { Signal } from './signal'

/** What a drawing of the figures needs, on this page and on the watchlist. */
export type Drawing = {
  catalogue: Catalogue
  ink: Ink
  /** The reader asked for less movement: everything changes at once. */
  still: boolean
}

/** What every part of the page reads and no choice of the reader changes. */
export type Shared = Drawing & {
  actions: BoardActions
  cards: CompanyCards
  /** The company under the pointer or in focus, by its place in the list: marked in every cloud and in the field of dots. */
  pointed: Signal<number | null>
  /** The figure whose calculation stands beside the title, on a computer. */
  explained: Signal<FigureKey | null>
  /** Nothing answers to a resting pointer just after a press. */
  isHeld: () => boolean
  /** The figures' clouds as they are drawn now, for the ones that change place. */
  drawn: Map<FigureKey, DrawnCloud>
}

export const SharedContext = createContext<Shared | null>(null)
/** For a page that draws the figures and has no board of its own ranking. */
export const DrawingContext = createContext<Drawing | null>(null)

export function useDrawing(): Drawing {
  const board = useContext(SharedContext)
  const drawing = useContext(DrawingContext) ?? board
  if (!drawing) throw new Error('A figure was drawn outside a page of figures')
  return drawing
}

export function useShared(): Shared {
  const shared = useContext(SharedContext)
  if (!shared) throw new Error('A part of the companies page was drawn outside it')
  return shared
}
