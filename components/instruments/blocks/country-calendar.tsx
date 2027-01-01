'use client'

import type { ReactNode } from 'react'
import Answered from '@/components/instruments/Answered'
import BiggestDaysChart from '@/components/instruments/country/BiggestDaysChart'
import InPlaceOf from '@/components/instruments/InPlaceOf'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import Placed, { type PlacedAt } from '@/components/instruments/Placed'
import RankedBars from '@/components/instruments/RankedBars'
import MissingValue from '@/components/ui/MissingValue'
import { DECISIONS_NOTE, WITHOUT_MARKET, type DecisionMoves, type MarketDaysAnswer } from '@/lib/instruments/countries'
import styles from './Country.module.css'
import type { At } from '@/components/instruments/blocks/country-tabs'

/** Two middle moves can differ by less than a tenth. */
const PRECISE = { kind: 'percent', decimals: 2 } as const

const Decisions = ({ market, counts, note, rows, largest }: Omit<DecisionMoves, 'sources'>) => (
  <InstrumentPanel title={market} meta={counts} note={note}>
    <h3 className={styles.heading}>Usual move in a day</h3>
    <RankedBars even ariaLabel="Usual move in a day" unit={PRECISE} rows={rows} />
    <h3 className={styles.heading}>Largest on decision days</h3>
    <RankedBars even ariaLabel="Largest on decision days" unit={PRECISE} signed="price" rows={largest} />
  </InstrumentPanel>
)
/** The moves of no market. */
const ROOM_DECISIONS = {
  market: 'Stock market', counts: 'Since Jan 27, 2021, without dividends, in US dollars', note: DECISIONS_NOTE,
  rows: ['Decision days', 'Other days'].map((name) => ({ key: name, name, basis: '40 days', value: 1 })), largest: [1, 2, 3, 4, 5].map((day) => ({ key: `${day}`, name: `Jan ${day}, 2021`, value: 1 })),
}
/** How far the market moves on the days its central bank decides, beside the other days, and the largest of those moves. */
export const DecisionsBlock = (at: PlacedAt<DecisionMoves>) => <Placed {...at} title="Moves on rate decisions" room={<Decisions {...ROOM_DECISIONS} />}>{(came) => <Decisions {...came} />}</Placed>

/** The market's best and worst days, each with what is known to have come out on it. The last block of its tab: one that comes late pushes nothing that is being read. */
export function DaysBlock({ days, waiting, ...at }: At & { days: Promise<MarketDaysAnswer>; waiting: ReactNode }) {
  const title = 'Largest daily moves'
  return (
    <Answered answer={days} ticker={at.name} {...at} name={title} limit="instrument" compact around={(inside) => <InPlaceOf place={waiting}>{inside}</InPlaceOf>}>
      {(came) => (!came ? waiting : 'missing' in came
        ? <InstrumentPanel><MissingValue variant="label" subject={title} reason={WITHOUT_MARKET[came.missing]} /></InstrumentPanel>
        : <InstrumentPanel title={came.market} meta={came.counts} note={came.notes.join(' ') || undefined}><BiggestDaysChart days={came} unit={came.unit} /></InstrumentPanel>)}
    </Answered>
  )
}
