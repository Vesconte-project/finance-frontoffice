'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { DISPLAY_CURRENCY_PARAM } from '@/lib/display-currency'
import { readChoice, yearReading, type Choice, type YearReading } from './money-data'

const YEAR_PARAM = 'year'
type Money = Choice & { reading: YearReading; choose: (next: Partial<Choice>) => void; touched: boolean }
const MoneyContext = createContext<Money | null>(null)

/** One currency and one year for the whole page. The address keeps them, with the same `currency` a company page reads. */
export default function MoneyChoice({ initial, children }: { initial: Choice; children: ReactNode }) {
  const [choice, setChoice] = useState(initial)
  const [touched, setTouched] = useState(false)

  const choose = useCallback((next: Partial<Choice>) => {
    setTouched(true)
    setChoice((now) => ({ ...now, ...next }))
  }, [])

  useEffect(() => {
    if (!touched) return
    const url = new URL(window.location.href)
    url.searchParams.set(DISPLAY_CURRENCY_PARAM, choice.currency)
    url.searchParams.set(YEAR_PARAM, String(choice.year))
    window.history.replaceState(window.history.state, '', url)
  }, [choice, touched])

  useEffect(() => {
    // Back and forward to an address of this page read it again.
    const onPop = () => {
      const params = new URLSearchParams(window.location.search)
      if (params.has(DISPLAY_CURRENCY_PARAM)) setChoice(readChoice(params.get(DISPLAY_CURRENCY_PARAM), params.get(YEAR_PARAM)))
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])

  const reading = useMemo(() => yearReading(choice), [choice])
  const value = useMemo(() => ({ ...choice, reading, choose, touched }), [choice, reading, choose, touched])
  return <MoneyContext value={value}>{children}</MoneyContext>
}

export function useMoney(): Money {
  const value = useContext(MoneyContext)
  if (!value) throw new Error('useMoney must be used within MoneyChoice')
  return value
}
