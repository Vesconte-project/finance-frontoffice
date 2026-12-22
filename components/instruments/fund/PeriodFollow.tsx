'use client'

import { createContext, useContext, useMemo, useState, type ReactNode } from 'react'

type Followed = { range: string; setRange: (key: string) => void; period: string; setPeriod: (key: string) => void }
const Context = createContext<Followed | null>(null)

/**
 * The range of an overview's main chart, and the period "What moved it" explains. Choosing a
 * range moves both; the block's own control moves only the block, which starts at one day.
 */
export default function PeriodFollow({ defaultRange, periods, children }: { defaultRange: string; periods: readonly string[]; children: ReactNode }) {
  const [range, setOwn] = useState(defaultRange)
  const [period, setPeriod] = useState(periods.includes(defaultRange) ? defaultRange : '1Y')
  const value = useMemo(() => ({
    range, period, setPeriod,
    setRange: (key: string) => {
      setOwn(key)
      if (periods.includes(key)) setPeriod(key)
    },
  }), [range, period, periods])
  return <Context value={value}>{children}</Context>
}

export function usePeriodFollow(): Followed {
  const value = useContext(Context)
  if (!value) throw new Error('PeriodFollow is missing above this block')
  return value
}
