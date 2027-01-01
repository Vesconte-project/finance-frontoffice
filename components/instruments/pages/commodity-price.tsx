'use client'

import { Suspense, use, useState } from 'react'
import Answered from '@/components/instruments/Answered'
import { ChoiceControl } from '@/components/instruments/Choice'
import InRoomOf from '@/components/instruments/InRoomOf'
import InstrumentHero, { MovedLead, UnderRoom, type InstrumentHeroProps } from '@/components/instruments/InstrumentHero'
import { PRICES, REAL, TRADED } from '@/components/instruments/pages/commodity-tabs'
import { StudyChapter } from '@/components/instruments/pages/market-tabs'
import type { Answer } from '@/lib/instruments/answer'
import { earlyNote, type ByMonth } from '@/lib/instruments/markets'
import styles from './Market.module.css'

type Prices = typeof PRICES.options[number]['key']
type AfterInflation = { name: string; page: string; /** Null for one known to have no price by month. */ byMonth: Promise<Answer<ByMonth | null>> | null }

/** Offered once there is a line after inflation, or once it is known that its answer did not come. */
function Choice({ byMonth, prices, onChange }: { byMonth: Promise<Answer<ByMonth | null>>; prices: Prices; onChange: (prices: Prices) => void }) {
  const came = use(byMonth)
  return came.state === 'ready' && !came.data?.real?.line ? null : <div className={styles.prices}><ChoiceControl label={PRICES.label} options={PRICES.options} value={prices} onChange={onChange} /></div>
}

const AS_TRADED = 'As traded'

/**
 * The price as it is traded, or that of each month in the money of the last one, where decades can be told apart: beside it
 * the price as traded in the same months, in the same unit. The readings are of the price
 * as traded, and stay: they say so, and their day where the line has not come that far. Their words keep one room for both.
 */
function PriceHero({ name, page, byMonth, ...given }: InstrumentHeroProps & AfterInflation) {
  const [prices, setPrices] = useState<Prices>(TRADED)
  const actions = byMonth ? <Suspense><Choice byMonth={byMonth} prices={prices} onChange={setPrices} /></Suspense> : null
  const own = !byMonth ? given : { ...given, counted: <InRoomOf words={AS_TRADED}>{given.counted}</InRoomOf>, view: { ...given.view, measures: given.view.measures.map((one) => ({ ...one, room: one.asTraded })) } }
  // Chosen only once its answer is here.
  const came = byMonth && prices === REAL ? use(byMonth) : null
  if (!came) return <InstrumentHero {...own} inLine actions={actions} />
  if (came.state !== 'ready') return <InstrumentHero {...own} inLine actions={actions} instead={<Answered answer={came} name="Price after inflation" ticker={name} page={page} limit="instrument" compact>{() => null}</Answered>} />
  const line = came.data?.real?.line
  if (!line) return <InstrumentHero {...own} inLine actions={actions} />
  const ends = line.view.series[0].points.at(-1)?.date
  // The room of what is said under the price as traded is kept: the readings under it on a phone do not move.
  const said = ends && came.data ? earlyNote(came.data, ends) : null, traded = typeof given.note === 'string' ? given.note : undefined, note = said || traded ? <InRoomOf words={traded}>{said}</InRoomOf> : undefined
  const measures = given.view.measures.map((one) => {
    const day = one.points[one.points.length - 1].date
    return { ...one, ...(one.asTraded ? { name: one.asTraded, room: one.name } : {}), of: day === ends ? undefined : day }
  })
  return <InstrumentHero {...own} leadRoom={undefined} note={note} actions={actions} view={{ ...own.view, marks: undefined, next: undefined, measures, ...line.view }} context={line.context} about={line.about} counted={AS_TRADED} firstLeads defaultRange="All" />
}

/** What every price has over and under its chart, of no commodity. The goods that one by month is of are named only by its answer, in words of any length: they take their room from the chart. */
const PriceRoom = ({ monthly }: { monthly: boolean }) => (
  <>
    <MovedLead inLine value="+10.5%" says={['in 5 years', monthly ? 'average of the month' : 'front contract', 'in US dollars a tonne']} />
    <UnderRoom words={`Below the last high, ${monthly ? 'average of the month' : 'across front contracts'}, in US dollars a tonne`} />
  </>
)

/** The first chapter of a commodity. The line after inflation has an answer of its own, and holds nothing back. */
export function PriceChapter({ byMonth, monthly, ...study }: Omit<Parameters<typeof StudyChapter>[0], 'label' | 'room' | 'hero'> & Pick<AfterInflation, 'byMonth'> & { /** It is a price by month. */ monthly: boolean }) {
  return <StudyChapter {...study} label="Price" room={<div className={styles.priced} data-monthly={monthly || undefined}><PriceRoom monthly={monthly} /></div>} hero={(own) => <PriceHero {...own} leadRoom={<PriceRoom monthly={monthly} />} name={study.name} page={study.page} byMonth={byMonth} />} />
}
