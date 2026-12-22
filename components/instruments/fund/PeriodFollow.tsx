'use client'

import { createContext, useContext, useMemo, useState, type ComponentProps, type ReactNode } from 'react'
import InstrumentHero from '@/components/instruments/InstrumentHero'
import styles from './PeriodFollow.module.css'

type Followed = { period: string; setPeriod: (key: string) => void; follow: (range: string) => void }
const Context = createContext<Followed | null>(null)

/**
 * The period "Return breakdown" explains. Choosing a range in the first chapter moves it too;
 * the block's own control moves only the block.
 */
export default function PeriodFollow({ defaultPeriod, periods, children }: { defaultPeriod: string; periods: readonly string[]; children: ReactNode }) {
  const [period, setPeriod] = useState(defaultPeriod)
  const value = useMemo(() => ({ period, setPeriod, follow: (range: string) => { if (periods.includes(range)) setPeriod(range) } }), [period, periods])
  return <Context value={value}>{children}</Context>
}

export function usePeriodFollow(): Followed {
  const value = useContext(Context)
  if (!value) throw new Error('PeriodFollow is missing above this block')
  return value
}

/** The first chapter whose range the block below follows. */
export function FollowedHero(props: Omit<ComponentProps<typeof InstrumentHero>, 'onRange'>) {
  return <div className={styles.lines}><InstrumentHero {...props} onRange={usePeriodFollow().follow} /></div>
}
