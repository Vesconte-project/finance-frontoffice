'use client'

import { Suspense, use, useState } from 'react'
import Answered from '@/components/instruments/Answered'
import { ChoiceControl } from '@/components/instruments/Choice'
import InRoomOf from '@/components/instruments/InRoomOf'
import InstrumentHero, { MovedLead, type InstrumentHeroProps } from '@/components/instruments/InstrumentHero'
import { StudyChapter } from '@/components/instruments/pages/market-tabs'
import type { Answer } from '@/lib/instruments/answer'
import { earlyNote, monthSays, type ByMonth, type MarketLine } from '@/lib/instruments/markets'
import styles from './Market.module.css'

const TRADED = 'traded', REAL = 'real'
const PRICES = { label: 'Prices', options: [{ key: TRADED, label: 'As traded' }, { key: REAL, label: 'After inflation' }] } as const
type Prices = typeof PRICES.options[number]['key']
type AfterInflation = { name: string; page: string; /** Null for one known to have no price by month. */ byMonth: Promise<Answer<ByMonth | null>> | null }

/** Offered once there is a line after inflation, or once it is known that its answer did not come. */
function Choice({ byMonth, prices, onChange }: { byMonth: Promise<Answer<ByMonth | null>>; prices: Prices; onChange: (prices: Prices) => void }) {
  const came = use(byMonth)
  return came.state === 'ready' && !came.data?.line ? null : <div className={styles.prices}><ChoiceControl label={PRICES.label} options={PRICES.options} value={prices} onChange={onChange} /></div>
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
  const line = came.data?.line
  if (!line) return <InstrumentHero {...own} inLine actions={actions} />
  const ends = line.view.series[0].points.at(-1)?.date
  // The room of what is said under the price as traded is kept: the readings under it on a phone do not move.
  const said = ends && came.data ? earlyNote(came.data, ends) : null, traded = typeof given.note === 'string' ? given.note : undefined, note = said || traded ? <InRoomOf words={traded}>{said}</InRoomOf> : undefined
  const measures = given.view.measures.map((one) => {
    const day = one.points[one.points.length - 1].date
    return { ...one, ...(one.asTraded ? { name: one.asTraded, room: one.name } : {}), of: day === ends ? undefined : day }
  })
  return <InstrumentHero {...own} note={note} actions={actions} view={{ ...own.view, marks: undefined, next: undefined, measures, ...line.view }} context={line.context} about={line.about} counted={AS_TRADED} firstLeads />
}

/** The place of a price that is on its way: what will be said of it, as far as `line` is known. Its unit is not: those of goods that are said are farm animals, most often sold by the hundredweight. */
function PriceRoom({ name, line, monthly }: { name: string; line: MarketLine | null; monthly: boolean }) {
  const { says, about } = monthly ? monthSays(name, line?.title ?? name, line?.month) : { says: 'front contract', about: undefined }
  return <div className={styles.priced} data-monthly={monthly || undefined}><MovedLead inLine value="+10.5%" says={['since Jan 2, 1986', says, `in US dollars a ${about ? 'hundredweight' : 'tonne'}`]} about={about} /></div>
}

/** The first chapter of a commodity. The line after inflation has an answer of its own, and holds nothing back. */
export function PriceChapter({ byMonth, line, monthly, ...study }: Omit<Parameters<typeof StudyChapter>[0], 'label' | 'room' | 'hero'> & Pick<AfterInflation, 'byMonth'> & { /** The line that is asked for, null while the commodity has not said which it has. */ line: MarketLine | null; /** It is a price by month. */ monthly: boolean }) {
  return <StudyChapter {...study} label="Price" room={<PriceRoom name={study.name} line={line} monthly={monthly} />} hero={(own) => <PriceHero {...own} name={study.name} page={study.page} byMonth={byMonth} />} />
}
