'use client'

import { Suspense, use, useState } from 'react'
import Answered from '@/components/instruments/Answered'
import { ChoiceControl } from '@/components/instruments/Choice'
import InstrumentHero, { type InstrumentHeroProps } from '@/components/instruments/InstrumentHero'
import { PRICES, REAL, TRADED } from '@/components/instruments/pages/commodity-tabs'
import { StudyChapter } from '@/components/instruments/pages/market-tabs'
import type { Answer } from '@/lib/instruments/answer'
import type { ByMonth } from '@/lib/instruments/markets'
import styles from './Market.module.css'

type Prices = typeof PRICES.options[number]['key']
type AfterInflation = { name: string; page: string; /** Null for one known to have no price by month. */ byMonth: Promise<Answer<ByMonth | null>> | null }

/** Offered once there is a line after inflation, or once it is known that its answer did not come. */
function Choice({ byMonth, prices, onChange }: { byMonth: Promise<Answer<ByMonth | null>>; prices: Prices; onChange: (prices: Prices) => void }) {
  const came = use(byMonth)
  return came.state === 'ready' && !came.data?.real?.line ? null : <div className={styles.prices}><ChoiceControl label={PRICES.label} options={PRICES.options} value={prices} onChange={onChange} /></div>
}

/**
 * The price as it is traded, or that of each month in the money of the last one, where decades can be told apart: beside it
 * the price as traded in the same months, in the same unit. The readings are of the price as traded, stay, and say so.
 */
function PriceHero({ name, page, byMonth, ...own }: InstrumentHeroProps & AfterInflation) {
  const [prices, setPrices] = useState<Prices>(TRADED)
  const actions = byMonth ? <Suspense><Choice byMonth={byMonth} prices={prices} onChange={setPrices} /></Suspense> : null
  // Chosen only once its answer is here.
  const came = byMonth && prices === REAL ? use(byMonth) : null
  if (!came) return <InstrumentHero {...own} actions={actions} />
  if (came.state !== 'ready') return <InstrumentHero {...own} actions={actions} instead={<Answered answer={came} name="Price after inflation" ticker={name} page={page} limit="instrument" compact>{() => null}</Answered>} />
  const line = came.data?.real?.line
  const measures = own.view.measures.map((one) => ({ ...one, name: one.asTraded ?? one.name }))
  return line ? <InstrumentHero {...own} actions={actions} view={{ ...own.view, marks: undefined, next: undefined, measures, ...line.view }} context={line.context} counted={['As traded', own.counted].filter(Boolean).join(', ')} firstLeads defaultRange="All" /> : <InstrumentHero {...own} actions={actions} />
}

/** The first chapter of a commodity. The line after inflation has an answer of its own, and holds nothing back. */
export function PriceChapter({ byMonth, ...study }: Omit<Parameters<typeof StudyChapter>[0], 'label' | 'priced' | 'hero'> & Pick<AfterInflation, 'byMonth'>) {
  return <StudyChapter {...study} label="Price" priced hero={(own) => <PriceHero {...own} name={study.name} page={study.page} byMonth={byMonth} />} />
}
