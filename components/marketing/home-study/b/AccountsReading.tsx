'use client'

import { createContext, useCallback, useContext, useMemo, useState, type PointerEvent, type ReactNode } from 'react'
import { LAST, type LineKey } from './accounts'

type Reading = {
  /** Index of the year that was chosen, and of the one on show: the chosen one unless another is being pointed at. */
  picked: number
  shown: number
  line: LineKey
  /** The line under the mouse, anywhere it appears. */
  near: LineKey | null
  setYear: (year: number) => void
  preview: (year: number | null) => void
  setLine: (line: LineKey) => void
  setNear: (line: LineKey | null) => void
}

const Context = createContext<Reading | null>(null)

/** The year and the line being read, shared by the record, the readings and the filing. */
export function AccountsReading({ children }: { children: ReactNode }) {
  const [picked, setPicked] = useState(LAST)
  const [peek, setPeek] = useState<number | null>(null)
  const [line, setChosen] = useState<LineKey>('net')
  const [near, setNear] = useState<LineKey | null>(null)

  const setYear = useCallback((year: number) => {
    setPicked(year)
    setPeek(null)
  }, [])
  /** Choosing a line of a year that is only on show keeps that year too. */
  const setLine = useCallback((next: LineKey) => {
    setChosen(next)
    if (peek !== null) setYear(peek)
  }, [peek, setYear])

  const value = useMemo(
    () => ({ picked, shown: peek ?? picked, line, near: near === line ? null : near, setYear, preview: setPeek, setLine, setNear }),
    [picked, peek, line, near, setYear, setLine],
  )
  return <Context.Provider value={value}>{children}</Context.Provider>
}

export function useAccountsReading(): Reading {
  const value = useContext(Context)
  if (!value) throw new Error('useAccountsReading needs AccountsReading')
  return value
}

/** A mouse that moved, not one that lies still while the page scrolls under it. */
export const pointed = (event: PointerEvent): boolean => event.pointerType === 'mouse' && (event.movementX !== 0 || event.movementY !== 0)
