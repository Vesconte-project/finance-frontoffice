'use client'

import { createContext, useContext, useMemo, useState, type ReactNode } from 'react'
import { letPastView, opensHeld, pastView, sharedView, UNCHANGED, type HomeChanges, type HomeCosts } from '@/lib/instruments/home-costs'

type Choices = {
  changes: HomeChanges
  change: (changes: HomeChanges) => void
  /** For how many years a home of the past is kept; null until the reader chooses. */
  held: number | null
  hold: (years: number) => void
}
const Context = createContext<Choices | null>(null)

/**
 * What the reader changed of buying and of letting a home, for both chapters of the tab. It is kept nowhere else: it
 * goes when the reader leaves the tab.
 *
 * Usage: `<HomeChoices><BeingBuiltTab …/></HomeChoices>`
 */
export function HomeChoices({ children }: { children: ReactNode }) {
  const [changes, change] = useState<HomeChanges>(UNCHANGED), [held, hold] = useState<number | null>(null)
  return <Context.Provider value={useMemo(() => ({ changes, change, held, hold }), [changes, held])}>{children}</Context.Provider>
}

const still = () => {}
/** Outside `HomeChoices`, as in the place of a block that waits, nothing is changed. */
const NONE: Choices = { changes: UNCHANGED, change: still, held: null, hold: still }
export const useChoices = () => useContext(Context) ?? NONE
export function useHome(costs: HomeCosts) {
  const { changes } = useChoices()
  return useMemo(() => sharedView(costs, changes), [costs, changes])
}
/** The same years, let. */
export function useLetPast(costs: HomeCosts) {
  const { changes, held } = useChoices(), years = held ?? opensHeld(costs)
  return useMemo(() => letPastView(costs, changes, years), [costs, changes, years])
}
export function usePast(costs: HomeCosts, chosen: number | null) {
  const { changes, held } = useChoices(), years = held ?? opensHeld(costs)
  return useMemo(() => pastView(costs, changes, years, chosen), [costs, changes, years, chosen])
}
