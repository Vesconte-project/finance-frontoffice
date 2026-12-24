import { createContext, useContext } from 'react'
import type { Catalogue } from '@/lib/companies/catalogue'
import type { FigureKey } from '@/lib/companies/contract'
import type { BoardActions } from './board'
import type { CompanyCards } from './company-cards'
import type { DrawnCloud } from './fly-clouds'
import type { Ink } from './ink'
import type { Signal } from './signal'

/** What every part of the page reads and no choice of the reader changes. */
export type Shared = {
  catalogue: Catalogue
  actions: BoardActions
  cards: CompanyCards
  ink: Ink
  /** The reader asked for less movement: everything changes at once. */
  still: boolean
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

export function useShared(): Shared {
  const shared = useContext(SharedContext)
  if (!shared) throw new Error('A part of the companies page was drawn outside it')
  return shared
}
