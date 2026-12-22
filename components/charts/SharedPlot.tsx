'use client'

import { createContext, useCallback, useContext, useId, useLayoutEffect, useMemo, useState, type ReactNode } from 'react'

const Shared = createContext<{ widest: number; report: (id: string, letters: number | null) => void } | null>(null)

/**
 * Charts one above the other on the same dates: they keep one width for their value labels, so
 * that a date stands at the same place in each, whatever their units.
 *
 * Usage: `<SharedPlot><SeriesChart … /><SeriesChart … /></SharedPlot>`
 */
export default function SharedPlot({ children }: { children: ReactNode }) {
  const [letters, setLetters] = useState<Readonly<Record<string, number>>>({})
  const report = useCallback((id: string, count: number | null) => setLetters((current) => {
    if (count === null ? !(id in current) : current[id] === count) return current
    const next = { ...current }
    if (count === null) delete next[id]
    else next[id] = count
    return next
  }), [])
  const widest = Math.max(0, ...Object.values(letters))
  const value = useMemo(() => ({ widest, report }), [widest, report])
  return <Shared.Provider value={value}>{children}</Shared.Provider>
}

/** The letters a chart keeps for its value labels: its own, or the most of the charts it stands with. */
export function useSharedLabels(letters: number): number {
  const shared = useContext(Shared), report = shared?.report, id = useId()
  useLayoutEffect(() => {
    report?.(id, letters)
    return () => report?.(id, null)
  }, [report, id, letters])
  return Math.max(letters, shared?.widest ?? 0)
}
