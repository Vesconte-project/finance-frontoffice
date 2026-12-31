'use client'

import type { ReactNode } from 'react'
import FallsChart from '@/components/charts/FallsChart'
import Answered from '@/components/instruments/Answered'
import InPlaceOf from '@/components/instruments/InPlaceOf'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import FallsBeside from '@/components/instruments/times/FallsBeside'
import ReturnsByPeriod from '@/components/instruments/times/ReturnsByPeriod'
import MissingValue from '@/components/ui/MissingValue'
import type { Answer } from '@/lib/instruments/answer'
import { JOINED } from '@/lib/instruments/markets'
import { FALLS_TITLE, fallsDrawn, fallsMeta, fallsNone, fallsSaid, fundNote, noInflation, periodsNone, periodsWords, RETURNS_TITLE, type LineOf, type Times } from '@/lib/instruments/times'
import styles from './Times.module.css'

type Block = {
  name: string
  page: string
  /** The page's first answer: what stops both is said by it alone. */
  first?: Promise<Answer<unknown>>
  limit?: 'company' | 'instrument'
  times: Promise<Answer<Times | null>>
  /** The same, when it was here as the page was laid out: it is then as tall as it is. Late, it keeps the room of a usual one. */
  here: Answer<Times | null> | null
  /** What says what the block will show, while the backend does not know the question. */
  waiting: ReactNode
}

/** One of the two blocks: both are of one answer. */
function Of({ title, room, times, here, waiting, name, page, first, limit = 'instrument', children }: Block & { title: string; room: string; children: (times: Times) => ReactNode }) {
  return (
    <Answered answer={here ?? times} name={title} ticker={name} page={page} first={first} limit={limit} compact around={(inside) => (here ? inside : <InPlaceOf place={<div className={room} />}>{inside}</InPlaceOf>)}>
      {(data) => {
        const drawn = data ? children(data) : waiting
        return here ? drawn : <InPlaceOf place={<div className={room} />}><div>{drawn}</div></InPlaceOf>
      }}
    </Answered>
  )
}
/** A step from one contract to the next is in the line, and nobody earned it. */
const joinedNote = (rows: readonly (LineOf | null)[]) => (rows.some((row) => row?.basis === 'front_contract') ? JOINED : undefined)
const notes = (...all: readonly (string | null | undefined)[]) => all.filter(Boolean).join(' ') || undefined
const Without = ({ title, reason }: { title: string; reason: string }) => <InstrumentPanel><MissingValue variant="label" subject={title} reason={reason} /></InstrumentPanel>

/** Every fall of shares of 20% or more: an index's own, or the home or the world's with what the instrument did over the same dates. `own`: known to be of the first kind, for its room. */
export function FallsBlock({ own = false, ...block }: Block & { own?: boolean }) {
  return (
    <Of {...block} title={FALLS_TITLE} room={own ? styles.ownRoom : styles.besideRoom}>
      {({ id, kind, currency, falls }) => {
        const { missing, list, of } = falls
        if (missing || !list) return <Without title={FALLS_TITLE} reason={fallsNone(falls, kind)} />
        return (
          <InstrumentPanel meta={fallsMeta({ ...falls, list }, { id, name: block.name, currency })} note={notes(fundNote(list, 'falls'), joinedNote(falls.rows.map(({ own }) => own)))}>
            <div className={styles.body}>
              <p className={styles.said}>{fallsSaid(falls, list)}</p>
              {of === 'own' ? <FallsChart ariaLabel={`${list.index.name}, below the last high`} data={fallsDrawn(falls)} /> : <FallsBeside falls={falls} list={list} name={block.name} />}
            </div>
          </InstrumentPanel>
        )
      }}
    </Of>
  )
}

/** 1, 3 and 10 years and since the first one, then the years of high inflation, on one scale. `title`: that of its chapter. */
export function ReturnsBlock({ title = RETURNS_TITLE, ...block }: Block & { title?: string }) {
  return (
    <Of {...block} title={title} room={styles.returnsRoom}>
      {({ id, kind, currency, falls, periods }) => {
        const { measure, missing } = periods
        if (missing || !measure) return <Without title={title} reason={periodsNone(missing ?? 'no_value', falls.missing, kind)} />
        // The periods of a country are those of the index whose falls it has.
        const own = falls.of === 'own' ? falls.list : null, { meta } = periodsWords({ ...periods, measure }, { kind, currency, of: own && own.index.id !== id ? own.index.name : null })
        return <InstrumentPanel meta={meta || undefined} note={notes(fundNote(own, 'returns'), noInflation(periods), joinedNote([...periods.today, ...periods.runs]))}><ReturnsByPeriod periods={periods} measure={measure} kind={kind} currency={currency} label={title} /></InstrumentPanel>
      }}
    </Of>
  )
}
